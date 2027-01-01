import { AssistantServiceError } from "./assistantService";
import { recordPlayback, recordSamples } from "./recordingStore";
import type { LanguageCode } from "../types";

const LIVE_STT_URL =
  "wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContentConstrained";
const SAMPLE_RATE = 16000;
/** Gemini is sometimes overloaded; what was said is then sent again over a new connection. */
const MAX_STT_CONNECTIONS = 3;
/** Stop listening (and stop using quota) when nobody speaks. */
const NO_SPEECH_TIMEOUT_MS = 20000;
/** After a manual stop, how long to wait for the final transcript. */
const FINAL_TRANSCRIPT_WAIT_MS = 2000;
/** After this much quiet, a text that ends like a sentence is likely complete, well before Gemini says so. */
const LIKELY_DONE_QUIET_MS = 300;
/** Gemini ends a whole sentence with one of these; without it, the last word is often still missing. */
const SENTENCE_END = /[.?!।]$/;
/** Quieter than this part of their loudest moment: not speaking. */
const QUIET_PART = 0.2;
/** A Gemini token must be used within a minute. */
const TOKEN_MAX_AGE_MS = 45_000;

export type VoiceErrorCode = "mic_blocked" | "service_failed";

export interface RecognitionSession {
  /** Finish now and send what was heard. */
  stop: () => void;
  /** Discard everything. No further callbacks fire. */
  abort: () => void;
}

export interface StartRecognitionOptions {
  /** The citizen is giving their name, address or pincode: allow longer pauses. */
  givingDetails?: boolean;
  onInterim: (text: string) => void;
  /** Called at most once, before onResult: probably the finished sentence, so the answer can be prepared. */
  onLikelyResult?: (text: string) => void;
  onVolume: (level: number) => void;
  /** Called once with the finished sentence, or "" when nothing was said. */
  onResult: (text: string) => void;
  onError: (code: VoiceErrorCode) => void;
}

export function isVoiceInputSupported(): boolean {
  return (
    typeof window !== "undefined" &&
    Boolean(navigator.mediaDevices?.getUserMedia) &&
    "AudioWorkletNode" in window
  );
}

async function postJson(url: string, body?: unknown, signal?: AbortSignal): Promise<Response> {
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body ?? {}),
    signal,
  });
  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    throw new AssistantServiceError(data.error || "Voice service error", response.status, data.code);
  }
  return response;
}

// ---------------------------------------------------------------------------
// Listening: microphone -> 16 kHz PCM -> Gemini live transcription
// ---------------------------------------------------------------------------

/** Converts microphone audio to 16 kHz 16-bit PCM in 100 ms chunks. */
const RECORDER_WORKLET = `
class PcmRecorder extends AudioWorkletProcessor {
  constructor() {
    super();
    this.ratio = sampleRate / ${SAMPLE_RATE};
    this.sum = 0; this.count = 0; this.pos = 0;
    this.chunk = new Int16Array(${SAMPLE_RATE / 10}); this.filled = 0;
  }
  process(inputs) {
    const input = inputs[0][0];
    if (!input) return true;
    for (let i = 0; i < input.length; i++) {
      this.sum += input[i]; this.count++; this.pos++;
      if (this.pos >= this.ratio) {
        this.pos -= this.ratio;
        const v = Math.max(-1, Math.min(1, this.sum / this.count));
        this.sum = 0; this.count = 0;
        this.chunk[this.filled++] = v * 32767;
        if (this.filled === this.chunk.length) {
          this.port.postMessage(this.chunk.slice());
          this.filled = 0;
        }
      }
    }
    return true;
  }
}
registerProcessor("pcm-recorder", PcmRecorder);
`;

function toBase64(samples: Int16Array): string {
  const bytes = new Uint8Array(samples.buffer, samples.byteOffset, samples.byteLength);
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

function volumeOf(samples: Int16Array): number {
  let sum = 0;
  for (const s of samples) sum += (s / 32768) ** 2;
  return Math.min(1, Math.sqrt(sum / samples.length) * 6);
}

/** Speech-to-text marks sounds as "(music)" or "[laughter]"; those are not speech. */
function cleanTranscript(text: unknown): string {
  return typeof text === "string" ? text.replace(/\([^)]*\)|\[[^\]]*\]/g, "").trim() : "";
}

interface SttSession {
  token: string;
  setup: unknown;
}
let prepared: { session: Promise<SttSession | null>; givingDetails: boolean; at: number } | null = null;

const requestSttSession = async (givingDetails: boolean): Promise<SttSession> =>
  (await postJson("/api/stt-token", { givingDetails })).json();

/** Call while Gargee is speaking, so that listening starts without waiting for the server. */
export function prepareListening(givingDetails = false): void {
  prepared = {
    session: requestSttSession(givingDetails).catch(() => null),
    givingDetails,
    at: Date.now(),
  };
}

/** Each token works once, and only for the pause length it was made for. */
async function takeSttSession(givingDetails: boolean): Promise<SttSession> {
  const ready = prepared;
  prepared = null;
  const usable = ready && ready.givingDetails === givingDetails && Date.now() - ready.at < TOKEN_MAX_AGE_MS;
  return (usable ? await ready.session : null) ?? requestSttSession(givingDetails);
}

export function startVoiceRecognition(options: StartRecognitionOptions): RecognitionSession {
  let done = false;
  let stopping = false;
  let latestText = "";
  let loudest = 0;
  let lastLoudAt = 0;
  let likelyGiven = false;
  let stream: MediaStream | null = null;
  let audioCtx: AudioContext | null = null;
  let socket: WebSocket | null = null;
  let finalTimer = 0;
  let ready = false;
  let connections = 0;
  // Everything said so far: sent once connected, and again after a lost connection
  const spoken: Int16Array[] = [];

  const cleanup = () => {
    done = true;
    window.clearTimeout(silenceTimer);
    window.clearTimeout(finalTimer);
    stream?.getTracks().forEach((track) => track.stop());
    if (audioCtx && audioCtx.state !== "closed") void audioCtx.close();
    socket?.close();
  };
  const finish = (text: string) => {
    if (done) return;
    cleanup();
    options.onResult(text);
  };
  const fail = (code: VoiceErrorCode) => {
    if (done) return;
    cleanup();
    options.onError(code);
  };

  const silenceTimer = window.setTimeout(() => {
    if (!latestText) finish("");
  }, NO_SPEECH_TIMEOUT_MS);

  const send = (message: unknown) => socket?.send(JSON.stringify(message));
  const sendAudio = (samples: Int16Array) =>
    send({
      realtimeInput: {
        audio: { data: toBase64(samples), mimeType: `audio/pcm;rate=${SAMPLE_RATE}` },
      },
    });

  const checkLikelyDone = (volume: number) => {
    const now = performance.now();
    loudest = Math.max(loudest, volume);
    if (volume > loudest * QUIET_PART) lastLoudAt = now;
    if (likelyGiven || !SENTENCE_END.test(latestText) || now - lastLoudAt < LIKELY_DONE_QUIET_MS) return;
    likelyGiven = true;
    options.onLikelyResult?.(latestText);
  };

  const openMicrophone = async () => {
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      });
    } catch {
      fail("mic_blocked");
      return;
    }
    if (done) {
      stream.getTracks().forEach((track) => track.stop());
      return;
    }
    audioCtx = new AudioContext();
    const moduleUrl = URL.createObjectURL(
      new Blob([RECORDER_WORKLET], { type: "application/javascript" }),
    );
    await audioCtx.audioWorklet.addModule(moduleUrl);
    URL.revokeObjectURL(moduleUrl);
    if (done) return;

    const recorder = new AudioWorkletNode(audioCtx, "pcm-recorder", { numberOfOutputs: 0 });
    recorder.port.onmessage = (event: MessageEvent<Int16Array>) => {
      if (done || stopping) return;
      const volume = volumeOf(event.data);
      options.onVolume(volume);
      checkLikelyDone(volume);
      recordSamples(event.data);
      spoken.push(event.data);
      if (ready) sendAudio(event.data);
    };
    audioCtx.createMediaStreamSource(stream).connect(recorder);
  };

  const openSocket = async () => {
    connections += 1;
    const { token, setup } = await takeSttSession(Boolean(options.givingDetails));
    if (done) return;

    socket = new WebSocket(`${LIVE_STT_URL}?access_token=${encodeURIComponent(token)}`);
    socket.binaryType = "arraybuffer";
    socket.onopen = () => send({ setup });
    socket.onmessage = (event) => {
      if (done) return;
      const { setupComplete, serverContent } = JSON.parse(
        typeof event.data === "string" ? event.data : new TextDecoder().decode(event.data),
      );
      if (setupComplete) {
        ready = true;
        spoken.forEach(sendAudio);
        if (stopping) send({ realtimeInput: { audioStreamEnd: true } });
      }
      const interim = cleanTranscript(serverContent?.interimInputTranscription?.text);
      if (interim) {
        latestText = interim;
        options.onInterim(interim);
      }
      if (serverContent?.inputTranscription) {
        const text = cleanTranscript(serverContent.inputTranscription.text);
        if (text || stopping) finish(text || latestText);
      }
    };
    socket.onclose = (event) => {
      if (done) return;
      ready = false;
      console.warn("Speech-to-text connection closed:", event.code, event.reason);
      if (connections < MAX_STT_CONNECTIONS) openSocket().catch(socketFailed);
      else socketFailed();
    };
  };
  const socketFailed = () => {
    if (latestText) finish(latestText);
    else fail("service_failed");
  };

  Promise.all([openMicrophone(), openSocket()]).catch((err) => {
    if (!done) console.error("Could not start listening:", err);
    fail("service_failed");
  });

  return {
    stop: () => {
      if (done || stopping) return;
      if (!latestText) {
        finish(latestText);
        return;
      }
      stopping = true;
      if (ready) send({ realtimeInput: { audioStreamEnd: true } });
      finalTimer = window.setTimeout(() => finish(latestText), FINAL_TRANSCRIPT_WAIT_MS);
    },
    abort: cleanup,
  };
}

// ---------------------------------------------------------------------------
// Speaking: Gemini text-to-speech, played while it is still being generated
// ---------------------------------------------------------------------------

const SPEECH_SAMPLE_RATE = 24000;
/** Audio is played in pieces of this length. */
const PIECE_SAMPLES = SPEECH_SAMPLE_RATE / 5;
/** Head start before playing, so a slow network does not cause gaps. */
const HEAD_START_SECS = 0.4;

/** Gargee repeats many sentences, such as "Please tell me your name.": kept, they start at once and cost nothing. */
const spokenBefore = new Map<string, Float32Array<ArrayBuffer>[]>();
const MAX_SPOKEN_BEFORE = 60;

let playbackCtx: AudioContext | null = null;
let stopCurrentSpeech: (() => void) | null = null;

/** Browsers only allow sound after a tap, so call this from the click handler. */
export function unlockAudio(): void {
  // Same rate as the speech, so the pieces join without clicks
  playbackCtx ??= new AudioContext({ sampleRate: SPEECH_SAMPLE_RATE });
  if (playbackCtx.state === "suspended") void playbackCtx.resume();
}

/** Cuts a stream of 16-bit PCM into pieces of PIECE_SAMPLES; the last one may be shorter. */
async function* readPieces(body: ReadableStream<Uint8Array>): AsyncGenerator<Float32Array<ArrayBuffer>> {
  const reader = body.getReader();
  const piece = new Uint8Array(PIECE_SAMPLES * 2);
  let filled = 0;
  const samples = () => {
    const view = new DataView(piece.buffer);
    return Float32Array.from({ length: filled >> 1 }, (_, i) => view.getInt16(i * 2, true) / 32768);
  };
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    for (let pos = 0; pos < value.length; ) {
      const part = value.subarray(pos, pos + piece.length - filled);
      piece.set(part, filled);
      filled += part.length;
      pos += part.length;
      if (filled === piece.length) {
        yield samples();
        filled = 0;
      }
    }
  }
  if (filled > 1) yield samples();
}

/** Resolves true when everything was spoken, false when it was stopped. Throws if speech fails. */
export async function speakAssistantText(
  text: string,
  record = false,
  language?: LanguageCode,
  /** Only ElevenLabs sends audio along with the reply */
  _firstAudio?: string,
): Promise<boolean> {
  stopAssistantSpeech();
  unlockAudio();
  const ctx = playbackCtx!;
  const controller = new AbortController();
  const { signal } = controller;
  const stop = () => controller.abort();
  stopCurrentSpeech = stop;

  let playAt = 0;
  let lastPiece: Promise<void> = Promise.resolve();
  const play = (samples: Float32Array<ArrayBuffer>) => {
    const buffer = ctx.createBuffer(1, samples.length, SPEECH_SAMPLE_RATE);
    buffer.copyToChannel(samples, 0);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(ctx.destination);
    // First piece, or the audio arrived too late: build up a head start (again)
    if (playAt < ctx.currentTime) playAt = ctx.currentTime + HEAD_START_SECS;
    const startsAt = playAt;
    playAt += buffer.duration;
    lastPiece = new Promise((resolve) => {
      source.onended = () => {
        if (record) recordPlayback(buffer, ctx.currentTime - startsAt);
        resolve();
      };
    });
    signal.addEventListener("abort", () => source.stop(), { once: true });
    source.start(startsAt);
  };

  try {
    const key = `${language}|${text}`;
    const kept = spokenBefore.get(key);
    if (kept) {
      playAt = ctx.currentTime; // all there, so no head start is needed
      kept.forEach(play);
    } else {
      // One request for the whole reply: the free tier allows only a few per minute
      const response = await postJson("/api/tts", { text, language }, signal);
      const pieces: Float32Array<ArrayBuffer>[] = [];
      for await (const samples of readPieces(response.body!)) {
        if (signal.aborted) return false;
        pieces.push(samples);
        play(samples);
      }
      // Sentences with numbers are about one complaint and hardly repeat
      if (pieces.length && !/\p{N}/u.test(text)) {
        if (spokenBefore.size >= MAX_SPOKEN_BEFORE) spokenBefore.delete(spokenBefore.keys().next().value!);
        spokenBefore.set(key, pieces);
      }
    }
    await lastPiece;
    return !signal.aborted;
  } catch (err) {
    if (signal.aborted) return false;
    controller.abort();
    throw err;
  } finally {
    if (stopCurrentSpeech === stop) stopCurrentSpeech = null;
  }
}

export function stopAssistantSpeech(): void {
  stopCurrentSpeech?.();
  stopCurrentSpeech = null;
}
