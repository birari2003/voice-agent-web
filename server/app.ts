import express from "express";
import { pipeline, Readable } from "node:stream";
// import { createRealtimeSttSession, hasElevenLabsKey } from "./elevenlabs.ts"; // ELEVENLABS
import { createLiveSttSession, hasGeminiKey, prepareVoice } from "./gemini.ts"; // GEMINI
import { ServiceError } from "./errors.ts";
import { askGroq, type Draft, hasGroqKey, isLanguage } from "./groq.ts";
// import { firstAudio } from "./speech.ts"; // ELEVENLABS
import { handleSpeech, MAX_MESSAGE_LENGTH } from "./speech.ts";

function isObjectRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

/** The API routes, shared by the local server and the Netlify Function. */
export const app = express();
app.use(express.json({ limit: "1mb" }));

const text = (value: unknown, max: number): string =>
  typeof value === "string" ? value.trim().slice(0, max) : "";

function sendError(res: express.Response, err: unknown): void {
  if (err instanceof ServiceError) {
    res.status(err.status).json({ error: err.message, code: err.code });
    return;
  }
  console.error("Unexpected error:", err);
  res.status(500).json({
    error: "Something went wrong. Please try again in a moment.",
    code: "SERVER_ERROR",
  });
}

app.get("/api/health", (_req, res) => {
  const defaultLanguage = process.env.DEFAULT_LANGUAGE?.trim();
  res.json({
    ok: true,
    hasGroqKey: hasGroqKey(),
    // hasElevenLabsKey: hasElevenLabsKey(), // ELEVENLABS
    hasGeminiKey: hasGeminiKey(), // GEMINI
    defaultLanguage: isLanguage(defaultLanguage) ? defaultLanguage : "en",
  });
});

// Ears: temporary token for live speech-to-text
app.post("/api/stt-token", async (req, res) => {
  try {
    // res.json(await createRealtimeSttSession()); // ELEVENLABS
    res.json(await createLiveSttSession(req.body?.givingDetails === true)); // GEMINI
  } catch (err) {
    sendError(res, err);
  }
});

// Voice: text to spoken audio
app.post("/api/tts", async (req, res) => {
  const response = await handleSpeech(req.body);
  res.status(response.status).type(response.headers.get("content-type")!);
  const audio = Readable.fromWeb(response.body as Parameters<typeof Readable.fromWeb>[0]);
  // Closing the page or interrupting Gargee also stops the generation
  pipeline(audio, res, () => {});
});

// Brain: understands the citizen and decides what to say
app.post("/api/assistant", async (req, res) => {
  const body = isObjectRecord(req.body) ? req.body : {};
  const message = typeof body.message === "string" ? body.message.trim() : "";

  if (!message) {
    res.status(400).json({ error: "Please enter or speak a message.", code: "EMPTY_MESSAGE" });
    return;
  }
  if (message.length > MAX_MESSAGE_LENGTH) {
    res.status(400).json({
      error: `Message is too long. Please keep it under ${MAX_MESSAGE_LENGTH} characters.`,
      code: "MESSAGE_TOO_LONG",
    });
    return;
  }

  const history = (Array.isArray(body.history) ? body.history : [])
    .filter(isObjectRecord)
    .map((entry) => ({
      role: entry.role === "assistant" ? ("assistant" as const) : ("user" as const),
      content: text(entry.text, 800),
    }))
    .filter((entry) => entry.content)
    .slice(-40);

  const draft = isObjectRecord(body.pendingComplaint) ? body.pendingComplaint : null;
  const pendingComplaint: Draft | null = draft && {
    category: text(draft.category, 100),
    locality: text(draft.locality, 200),
    district: text(draft.district, 100),
    summary: text(draft.summary, 500),
    citizenName: text(draft.citizenName, 100),
    address: text(draft.address, 300),
    pincode: text(draft.pincode, 6),
  };

  const caller = isObjectRecord(body.citizen) ? body.citizen : null;
  const citizen = caller && {
    citizenName: text(caller.citizenName, 100),
    locality: text(caller.locality, 200),
    pincode: text(caller.pincode, 6),
  };

  const complaints = (Array.isArray(body.complaints) ? body.complaints : [])
    .filter(isObjectRecord)
    .slice(0, 50)
    .map((item) => ({
      id: text(item.id, 40),
      category: text(item.category, 100),
      location: text(item.location, 200),
      district: text(item.district, 100),
      summary: text(item.summary, 200),
      status: text(item.status, 40),
      registeredOn: text(item.createdAt, 40),
      registeredNow: item.registeredNow === true ? "yes" : "",
      citizenName: text(item.citizenName, 100),
      pincode: text(item.pincode, 6),
    }));

  try {
    prepareVoice(); // GEMINI
    const startedAt = Date.now();
    const reply = await askGroq({
      message,
      language: isLanguage(body.language) ? body.language : "en",
      spoken: isLanguage(body.spoken) ? body.spoken : undefined,
      spokenOnRequest: body.spokenOnRequest === true,
      history,
      pendingComplaint,
      citizen,
      complaints,
    });
    console.log(`Answer ${Date.now() - startedAt} ms`);
    // res.json({ ...reply, audio: body.speak === true ? await firstAudio(reply) : undefined }); // ELEVENLABS
    res.json(reply); // GEMINI: the voice is streamed by /api/tts, which starts sooner
  } catch (err) {
    sendError(res, err);
  }
});
