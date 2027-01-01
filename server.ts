import "dotenv/config";
import express from "express";
import path from "node:path";
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import { app } from "./server/app.ts";
// import { elevenLabsKey } from "./server/elevenlabs.ts"; // ELEVENLABS
import { groqModels } from "./server/groq.ts";
import { currentLimits } from "./server/limits.ts";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === "production";

// For /admin/ap-limit. Only here and not in app.ts: there is no login, so it must not be public on Netlify.
app.get("/api/admin/limits", (_req, res) => {
  // res.json(currentLimits(groqModels(), { elevenLabsKey: elevenLabsKey() })); // ELEVENLABS
  res.json(currentLimits(groqModels(), "gemini")); // GEMINI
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
