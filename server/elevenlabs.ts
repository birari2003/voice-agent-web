import { ServiceError, toServiceError } from "./errors.ts";
import { logElevenLabsLimit } from "./limits.ts";

const API_BASE = "https://api.elevenlabs.io/v1";

/** The live (websocket) variants have their own model ids. */
const REALTIME_STT_MODELS: Record<string, string> = {
  scribe_v3: "scribe_v3_live",
  scribe_v2: "scribe_v2_realtime",
};

export const elevenLabsKey = () => process.env.ELEVENLABS_API_KEY?.trim() || "";
const timeoutMs = () => Number(process.env.ELEVENLABS_TIMEOUT_MS) || 30000;

export const hasElevenLabsKey = () => Boolean(elevenLabsKey());

export type SpokenLanguage = "en" | "as" | "bn" | "hi";

/** Assamese and Bengali share a script; only these letters tell them apart. */
const ASSAMESE_LETTERS = /[\u09F0\u09F1]/; // ৰ ৱ
const BENGALI_LETTERS = /\u09B0/; // র
const isEastern = (language?: string) => language === "as" || language === "bn";

/** True for text like "বেলতলা", which could be Assamese or Bengali. */
export const isAssameseOrBengali = (text: string) =>
  /[\u0980-\u09FF]/.test(text) && !ASSAMESE_LETTERS.test(text) && !BENGALI_LETTERS.test(text);

/** The language of a text by its script. `selected` decides where Assamese and Bengali look the same. */
export function languageFromScript(text: string, selected?: SpokenLanguage): SpokenLanguage {
  const eastern = text.match(/[\u0980-\u09FF]/g)?.length ?? 0;
  const devanagari = text.match(/[\u0900-\u0963\u0966-\u097F]/g)?.length ?? 0;
  if (!eastern && !devanagari) return "en";
  if (devanagari > eastern) return "hi";
  if (ASSAMESE_LETTERS.test(text)) return "as";
  // Speech recognition often writes Assamese with Bengali letters
  if (isEastern(selected)) return selected!;
  return BENGALI_LETTERS.test(text) ? "bn" : "as";
}

async function post(path: string, body?: unknown): Promise<Response> {
  if (!elevenLabsKey()) {
    throw new ServiceError("ELEVENLABS_API_KEY is missing in .env.", 503, "MISSING_API_KEY");
  }
  let response: Response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      method: "POST",
      headers: { "xi-api-key": elevenLabsKey(), "Content-Type": "application/json" },
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(timeoutMs()),
    });
  } catch (err) {
    console.error("ElevenLabs request failed:", (err as Error).message);
    throw toServiceError("ElevenLabs", 0);
  }
  if (!response.ok) {
    console.error(`ElevenLabs ${response.status}:`, (await response.text()).slice(0, 400));
    throw toServiceError("ElevenLabs", response.status);
  }
  return response;
}

/**
 * The browser streams microphone audio straight to ElevenLabs. It gets a
 * short-lived single-use token, so the real API key never leaves this server.
 */
export async function createRealtimeSttSession(): Promise<{ token: string; modelId: string }> {
  const response = await post("/single-use-token/realtime_scribe");
  const { token } = (await response.json()) as { token: string };
  const model = process.env.ELEVENLABS_STT_MODEL?.trim() || "scribe_v3";
  return { token, modelId: REALTIME_STT_MODELS[model] || model };
}

/** Reads complaint numbers digit by digit: DEMO-AS-2026-1042 -> "DEMO A S 2 0 2 6, 1 0 4 2". */
function speakableIds(text: string): string {
  return text.replace(/\bDEMO-AS-(\d{4})-(\d+)/g, (_match, year: string, serial: string) => {
    const spell = (digits: string) => digits.split("").join(" ");
    return `DEMO A S ${spell(year)}, ${spell(serial)}`;
  });
}

/** Gargee repeats many sentences, such as "What is your name?": their audio is made only once. */
const spokenBefore = new Map<string, Buffer>();
const MAX_SPOKEN_BEFORE = 100;
/** Being made now: asking for the same sentence again waits for it instead of paying twice. */
const beingMade = new Map<string, Promise<Buffer>>();

/** `replyLanguage` picks between Assamese and Bengali pronunciation. */
export async function synthesizeSpeech(text: string, replyLanguage?: SpokenLanguage): Promise<Buffer> {
  const script = languageFromScript(text);
  const language = isEastern(script) && isEastern(replyLanguage) ? replyLanguage : script;
  const voiceId = process.env.ELEVENLABS_VOICE_ID?.trim() || "EXAVITQu4vr4xnSDxMaL";
  const model = process.env.ELEVENLABS_TTS_MODEL?.trim() || "eleven_v4_turbo";
  const key = [voiceId, model, language, text].join("|");
  const ready = spokenBefore.get(key);
  if (ready) return ready;
  const running = beingMade.get(key);
  if (running) return running;
  const made = makeSpeech(text, voiceId, model, language, key).finally(() => beingMade.delete(key));
  beingMade.set(key, made);
  return made;
}

async function makeSpeech(
  text: string,
  voiceId: string,
  model: string,
  language: SpokenLanguage,
  key: string,
): Promise<Buffer> {
  const response = await post(
    `/text-to-speech/${encodeURIComponent(voiceId)}/stream?output_format=mp3_44100_128`,
    {
      text: speakableIds(text),
      model_id: model,
      language_code: language,
    },
  );
  const audio = Buffer.from(await response.arrayBuffer());
  void logElevenLabsLimit(elevenLabsKey());
  // Sentences with numbers are about one citizen's complaint and hardly repeat
  if (!/\p{N}/u.test(text)) {
    if (spokenBefore.size >= MAX_SPOKEN_BEFORE) spokenBefore.delete(spokenBefore.keys().next().value!);
    spokenBefore.set(key, audio);
  }
  return audio;
}
