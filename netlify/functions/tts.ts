import { handleSpeech } from "../../server/speech.ts";

/** Separate from api.ts because only this kind of function can stream its answer. */
export default async (req: Request): Promise<Response> => {
  if (req.method !== "POST") return new Response("Method not allowed", { status: 405 });
  return handleSpeech(await req.json().catch(() => null));
};
