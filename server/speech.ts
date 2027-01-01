import { ServiceError } from "./errors.ts";
import { splitForSpeech } from "../src/services/speechPieces.ts";
import { hasElevenLabsKey, synthesizeSpeech } from "./elevenlabs.ts";
import { streamSpeech } from "./gemini.ts"; // GEMINI
import { type AssistantReply, isLanguage } from "./groq.ts";

export const MAX_MESSAGE_LENGTH = 2000;
/** If the voice takes longer, the reply goes out without it and the browser asks for it. */
const MAX_VOICE_WAIT_MS = 4000;

/** For ElevenLabs: the start of the reply as audio. Sent along with the text, it saves the browser a second request. */
export async function firstAudio({ reply, language }: AssistantReply): Promise<string | undefined> {
  const [piece] = splitForSpeech(reply);
  if (!piece || !hasElevenLabsKey()) return undefined;
  let timer: NodeJS.Timeout | undefined;
  const tooLate = new Promise<undefined>((resolve) => {
    timer = setTimeout(() => resolve(undefined), MAX_VOICE_WAIT_MS);
  });
  const voice = synthesizeSpeech(piece, language).then(
    (audio) => audio.toString("base64"),
    () => undefined, // already logged; the browser asks again and shows the error
  );
  const audio = await Promise.race([voice, tooLate]);
  clearTimeout(timer);
  return audio;
}

/** Answers /api/tts, for both the local server and the streaming Netlify Function. */
export async function handleSpeech(body: unknown): Promise<Response> {
  const { text, language } = (body ?? {}) as { text?: unknown; language?: unknown };
  const speech = typeof text === "string" ? text.trim().slice(0, MAX_MESSAGE_LENGTH) : "";
  if (!speech) {
    return Response.json(
      { error: "There is no text to speak.", code: "EMPTY_MESSAGE" },
      { status: 400 },
    );
  }
  try {
    const startedAt = Date.now();
    const replyLanguage = isLanguage(language) ? language : undefined;
    // const audio = new Uint8Array(await synthesizeSpeech(speech, replyLanguage)); // ELEVENLABS
    // const contentType = "audio/mpeg"; // ELEVENLABS
    const audio = await streamSpeech(speech, replyLanguage); // GEMINI
    const contentType = "audio/l16"; // GEMINI
    console.log(`Voice ${Date.now() - startedAt} ms`);
    return new Response(audio, {
      headers: { "Content-Type": contentType, "Cache-Control": "no-store" },
    });
  } catch (err) {
    if (err instanceof ServiceError) {
      return Response.json({ error: err.message, code: err.code }, { status: err.status });
    }
    console.error("Unexpected error:", err);
    return Response.json(
      { error: "Something went wrong. Please try again in a moment.", code: "SERVER_ERROR" },
      { status: 500 },
    );
  }
}
