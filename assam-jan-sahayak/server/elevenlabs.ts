import { ServiceError, toServiceError } from "./errors.ts";

const API_BASE = "https://api.elevenlabs.io/v1";

/** The live (websocket) variants have their own model ids. */
const REALTIME_STT_MODELS: Record<string, string> = {
  scribe_v3: "scribe_v3_live",
  scribe_v2: "scribe_v2_realtime",
};

const apiKey = () => process.env.ELEVENLABS_API_KEY?.trim() || "";
const timeoutMs = () => Number(process.env.ELEVENLABS_TIMEOUT_MS) || 30000;

export const hasElevenLabsKey = () => Boolean(apiKey());

/** Picks the spoken language from the script, so the voice always matches the text. */
export function languageFromScript(text: string): "as" | "hi" | "en" {
  const bengaliAssamese = text.match(/[\u0980-\u09FF]/g)?.length ?? 0;
  const devanagari = text.match(/[\u0900-\u0963\u0966-\u097F]/g)?.length ?? 0;
  if (!bengaliAssamese && !devanagari) return "en";
  return bengaliAssamese >= devanagari ? "as" : "hi";
}

async function post(path: string, body?: unknown): Promise<Response> {
  if (!apiKey()) {
    throw new ServiceError("ELEVENLABS_API_KEY is missing in .env.", 503, "MISSING_API_KEY");
  }
  let response: Response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      method: "POST",
      headers: { "xi-api-key": apiKey(), "Content-Type": "application/json" },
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

export async function synthesizeSpeech(text: string): Promise<Buffer> {
  const voiceId = process.env.ELEVENLABS_VOICE_ID?.trim() || "EXAVITQu4vr4xnSDxMaL";
  const response = await post(
    `/text-to-speech/${encodeURIComponent(voiceId)}/stream?output_format=mp3_44100_128`,
    {
      text: speakableIds(text),
      model_id: process.env.ELEVENLABS_TTS_MODEL?.trim() || "eleven_v4_turbo",
      language_code: languageFromScript(text),
    },
  );
  return Buffer.from(await response.arrayBuffer());
}
