import "dotenv/config";
import express from "express";
import path from "node:path";
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import {
  createRealtimeSttSession,
  hasElevenLabsKey,
  synthesizeSpeech,
} from "./server/elevenlabs.ts";
import { ServiceError } from "./server/errors.ts";
import { askGroq, type Draft, hasGroqKey, isLanguage } from "./server/groq.ts";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === "production";

function isObjectRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

const app = express();
app.use(express.json({ limit: "1mb" }));

const MAX_MESSAGE_LENGTH = 2000;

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
    hasElevenLabsKey: hasElevenLabsKey(),
    defaultLanguage: isLanguage(defaultLanguage) ? defaultLanguage : "en",
  });
});

// Ears: temporary token for live speech-to-text
app.post("/api/stt-token", async (_req, res) => {
  try {
    res.json(await createRealtimeSttSession());
  } catch (err) {
    sendError(res, err);
  }
});

// Voice: text to spoken audio
app.post("/api/tts", async (req, res) => {
  const speech = text(req.body?.text, MAX_MESSAGE_LENGTH);
  if (!speech) {
    res.status(400).json({ error: "There is no text to speak.", code: "EMPTY_MESSAGE" });
    return;
  }
  try {
    res.type("audio/mpeg").send(await synthesizeSpeech(speech, isLanguage(req.body?.language) ? req.body.language : undefined));
  } catch (err) {
    sendError(res, err);
  }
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
    .slice(-12);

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

  const complaints = (Array.isArray(body.complaints) ? body.complaints : [])
    .filter(isObjectRecord)
    .slice(0, 15)
    .map((item) => ({
      id: text(item.id, 40),
      category: text(item.category, 100),
      location: text(item.location, 200),
      district: text(item.district, 100),
      summary: text(item.summary, 200),
      status: text(item.status, 40),
      registeredOn: text(item.createdAt, 40),
    }));

  try {
    res.json(
      await askGroq({
        message,
        language: isLanguage(body.language) ? body.language : "en",
        history,
        pendingComplaint,
        complaints,
      }),
    );
  } catch (err) {
    sendError(res, err);
  }
});

async function startServer() {
  if (!isProduction) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, "dist");
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get("*", (_req, res) => {
        res.sendFile(path.join(distDir, "index.html"));
      });
    }
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Guwahati Jan Sahayak server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
