import serverless from "serverless-http";
import { app } from "../../server/app.ts";

/** Runs the Express API on Netlify. netlify.toml sends /api/* here. */
export const handler = serverless(app, {
  // /.netlify/functions/api/health and /api/health both reach the /api/health route
  basePath: "/.netlify/functions",
});
