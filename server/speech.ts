import { ServiceError } from "./errors.ts";
// import { synthesizeSpeech } from "./elevenlabs.ts"; // ELEVENLABS
import { streamSpeech } from "./gemini.ts"; // GEMINI
import { isLanguage } from "./groq.ts";

export const MAX_MESSAGE_LENGTH = 2000;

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
    const replyLanguage = isLanguage(language) ? language : undefined;
    // const audio = new Uint8Array(await synthesizeSpeech(speech, replyLanguage)); // ELEVENLABS
    // const contentType = "audio/mpeg"; // ELEVENLABS
    const audio = await streamSpeech(speech, replyLanguage); // GEMINI
    const contentType = "audio/l16"; // GEMINI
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
