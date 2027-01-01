import { AssistantServiceError } from "./assistantService";
import { recordPlayback, recordSamples } from "./recordingStore";
import { splitForSpeech } from "./speechPieces";
import type { LanguageCode } from "../types";

const REALTIME_STT_URL = "wss://api.elevenlabs.io/v1/speech-to-text/realtime";
const SAMPLE_RATE = 16000;
/** Pause after which the citizen's sentence counts as finished. Shorter answers sooner, but may cut them off. */
const END_OF_TURN_SILENCE_SECS = 0.7;
/** People pause between their name, address and pincode. */
const DETAILS_SILENCE_SECS = 1.1;
/** The full sentence is mostly there well before it counts as finished: after this much quiet it is likely complete. */
const LIKELY_DONE_QUIET_MS = 300;
/** And the text has not changed for this long. */
const LIKELY_DONE_STABLE_MS = 200;
/** Quieter than this part of their loudest moment: not speaking. */
const QUIET_PART = 0.2;
/** ElevenLabs tokens last 15 minutes. */
const TOKEN_MAX_AGE_MS = 10 * 60 * 1000;
/** Stop listening (and stop using credits) when nobody speaks. */
const NO_SPEECH_TIMEOUT_MS = 20000;
/** After a manual stop, how long to wait for the final transcript. */
const FINAL_TRANSCRIPT_WAIT_MS = 2000;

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
// Listening: microphone -> 16 kHz PCM -> ElevenLabs realtime speech-to-text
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
  modelId: string;
}
let prepared: { session: Promise<SttSession | null>; at: number } | null = null;

const requestSttSession = async (): Promise<SttSession> => (await postJson("/api/stt-token")).json();

/** Call while Gargee is speaking, so that listening starts without waiting for the server. */
export function prepareListening(_givingDetails?: boolean): void {
  if (prepared && Date.now() - prepared.at < TOKEN_MAX_AGE_MS) return;
  prepared = { session: requestSttSession().catch(() => null), at: Date.now() };
}

/** Each token works once. */
async function takeSttSession(): Promise<SttSession> {
  const ready = prepared;
  prepared = null;
  const session = ready && Date.now() - ready.at < TOKEN_MAX_AGE_MS ? await ready.session : null;
  return session ?? requestSttSession();
}

export function startVoiceRecognition(options: StartRecognitionOptions): RecognitionSession {
  let done = false;
  let stopping = false;
  let latestText = "";
  let latestTextAt = 0;
  let loudest = 0;
  let lastLoudAt = 0;
  let likelyGiven = false;
  let stream: MediaStream | null = null;
  let audioCtx: AudioContext | null = null;
  let socket: WebSocket | null = null;
  let finalTimer = 0;
  // Audio recorded while the connection is still opening, so first words are not lost
  const waiting: Int16Array[] = [];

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

  const sendAudio = (samples: Int16Array, commit = false) => {
    socket?.send(
      JSON.stringify({
        message_type: "input_audio_chunk",
        audio_base_64: toBase64(samples),
        commit,
        sample_rate: SAMPLE_RATE,
      }),
    );
  };

  const checkLikelyDone = (volume: number) => {
    const now = performance.now();
    loudest = Math.max(loudest, volume);
    if (volume > loudest * QUIET_PART) lastLoudAt = now;
    if (likelyGiven || !latestText) return;
    if (now - lastLoudAt < LIKELY_DONE_QUIET_MS || now - latestTextAt < LIKELY_DONE_STABLE_MS) return;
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
      if (socket?.readyState === WebSocket.OPEN) sendAudio(event.data);
      else waiting.push(event.data);
    };
    audioCtx.createMediaStreamSource(stream).connect(recorder);
  };

  const openSocket = async () => {
    const { token, modelId } = await takeSttSession();
    if (done) return;

    // No language_code: ElevenLabs detects Assamese, Bengali, Hindi or English by itself
    const query = new URLSearchParams({
      model_id: modelId,
      token,
      audio_format: `pcm_${SAMPLE_RATE}`,
      commit_strategy: "vad",
      vad_silence_threshold_secs: String(options.givingDetails ? DETAILS_SILENCE_SECS : END_OF_TURN_SILENCE_SECS),
    });
    socket = new WebSocket(`${REALTIME_STT_URL}?${query}`);
    socket.onopen = () => {
      for (const samples of waiting.splice(0)) sendAudio(samples);
    };
    socket.onmessage = (event) => {
      const message = JSON.parse(event.data);
      if (message.message_type === "partial_transcript") {
        const text = cleanTranscript(message.text);
        if (text) {
          if (text !== latestText) latestTextAt = performance.now();
          latestText = text;
          options.onInterim(text);
        }
      } else if (message.message_type === "committed_transcript") {
        const text = cleanTranscript(message.text);
        if (text || stopping) finish(text || latestText);
      } else if (message.error) {
        console.error("Speech-to-text error:", message.message_type, message.error);
        if (latestText) finish(latestText);
        else fail("service_failed");
      }
    };
    socket.onclose = () => {
      if (latestText) finish(latestText);
      else fail("service_failed");
    };
  };

  Promise.all([openMicrophone(), openSocket()]).catch((err) => {
    if (!done) console.error("Could not start listening:", err);
    fail("service_failed");
  });

  return {
    stop: () => {
      if (done || stopping) return;
      if (!latestText || socket?.readyState !== WebSocket.OPEN) {
        finish(latestText);
        return;
      }
      stopping = true;
      sendAudio(new Int16Array(SAMPLE_RATE / 10), true);
      finalTimer = window.setTimeout(() => finish(latestText), FINAL_TRANSCRIPT_WAIT_MS);
    },
    abort: cleanup,
  };
}

// ---------------------------------------------------------------------------
// Speaking: ElevenLabs text-to-speech, sentence by sentence
// ---------------------------------------------------------------------------

let playbackCtx: AudioContext | null = null;
let stopCurrentSpeech: (() => void) | null = null;

/** Browsers only allow sound after a tap, so call this from the click handler. */
export function unlockAudio(): void {
  playbackCtx ??= new AudioContext();
  if (playbackCtx.state === "suspended") void playbackCtx.resume();
}

/** Resolves true when everything was spoken, false when it was stopped. Throws if speech fails. */
export async function speakAssistantText(
  text: string,
  record = false,
  language?: LanguageCode,
  /** The first piece as base64 MP3, when it came along with the reply */
  firstAudio?: string,
): Promise<boolean> {
  stopAssistantSpeech();
  unlockAudio();
  const ctx = playbackCtx!;
  const controller = new AbortController();
  const { signal } = controller;
  const stop = () => controller.abort();
  stopCurrentSpeech = stop;

  const load = async (piece: string) => {
    const response = await postJson("/api/tts", { text: piece, language }, signal);
    return ctx.decodeAudioData(await response.arrayBuffer());
  };
  const loadFirst = async (piece: string) => {
    if (firstAudio) {
      try {
        return await ctx.decodeAudioData(Uint8Array.from(atob(firstAudio), (c) => c.charCodeAt(0)).buffer);
      } catch (err) {
        console.error("Could not play the audio sent with the reply:", err);
      }
    }
    return load(piece);
  };
  const play = (buffer: AudioBuffer) =>
    new Promise<void>((resolve) => {
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.connect(ctx.destination);
      const startedAt = ctx.currentTime;
      source.onended = () => {
        if (record) recordPlayback(buffer, ctx.currentTime - startedAt);
        resolve();
      };
      signal.addEventListener("abort", () => source.stop(), { once: true });
      source.start();
    });

  try {
    const pieces = splitForSpeech(text);
    let next = pieces.length ? loadFirst(pieces[0]) : null;
    for (let i = 0; next; i += 1) {
      const buffer = await next;
      if (signal.aborted) return false;
      next = i + 1 < pieces.length ? load(pieces[i + 1]) : null;
      next?.catch(() => {}); // handled when awaited in the next round
      await play(buffer);
      if (signal.aborted) return false;
    }
    return true;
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
