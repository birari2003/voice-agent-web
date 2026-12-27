import serverless from "serverless-http";
import { app } from "../../server/app.ts";

/** Runs the Express API on Netlify. netlify.toml sends /api/* here. */
export const handler = serverless(app, {
  // /.netlify/functions/api/tts and /api/tts both reach the /api/tts route
  basePath: "/.netlify/functions",
  // Speech is binary, so it must be base64-encoded on its way out
  binary: ["audio/*"],
});
