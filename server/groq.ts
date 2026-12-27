import { answerFrom, answerWithoutAi, SPOKEN_STATUS, type Understood } from "./complaintSteps.ts";
import { isAssameseOrBengali, languageFromScript } from "./elevenlabs.ts";
import { ServiceError, toServiceError } from "./errors.ts";

const API_URL = "https://api.groq.com/openai/v1/chat/completions";
const TIMEOUT_MS = 20000;
/** Groq limits tokens per minute; waiting briefly beats showing an error. */
const MAX_RATE_LIMIT_WAIT_SECS = 20;
const MAX_ATTEMPTS = 4;

const mainModel = () => process.env.GROQ_MODEL?.trim() || "openai/gpt-oss-120b";
/** Has its own Groq limits, so it answers while the main model is over its limit. */
const backupModel = () => process.env.GROQ_BACKUP_MODEL?.trim() || "openai/gpt-oss-20b";
let mainModelBlockedUntil = 0;

const apiKey = () => (process.env.GROQ_API_KEY || process.env.GROQ_Key || "").trim();
export const hasGroqKey = () => Boolean(apiKey());

/** A reply that cannot be used is asked for once more, not again and again. */
const MAX_BAD_REPLIES = 2;
const MAX_COMPLETION_TOKENS = 800;

const LANGUAGE_LABELS = { en: "English", as: "Assamese", bn: "Bengali", hi: "Hindi" };
export type Language = keyof typeof LANGUAGE_LABELS;
export const isLanguage = (value: unknown): value is Language =>
  typeof value === "string" && Object.hasOwn(LANGUAGE_LABELS, value);

export interface Draft {
  category: string;
  locality: string;
  district: string;
  summary: string;
  citizenName: string;
  address: string;
  pincode: string;
}

export interface AssistantReply {
  language: Language;
  /** The citizen needs nothing more: stop listening. */
  conversationDone: boolean;
  reply: string;
  intent: string;
  needsOfficialVerification: boolean;
  trackingQueryId: string;
  complaintDraft: Draft & { readyToConfirm: boolean; shouldRegisterDemo: boolean };
  suggestedFollowUps: string[];
}

export interface AssistantRequest {
  message: string;
  language: Language;
  history: Array<{ role: "user" | "assistant"; content: string }>;
  pendingComplaint: Draft | null;
  complaints: Array<Record<string, string>>;
}

const text = { type: "string" };
const properties = {
  intent: { type: "string", enum: ["complaint", "status", "time", "cancel", "emergency", "other"] },
  lang: { type: "string", enum: ["en", "as", "bn", "hi"] },
  category: {
    type: "string",
    enum: ["", "Electricity", "Garbage Collection", "Road Issue", "Water Supply", "Streetlight", "Drainage", "Other"],
  },
  problem: text,
  name: text,
  address: text,
  pincode: text,
  id: text,
  agrees: { type: "boolean" },
  reply: text,
};
const RESPONSE_SCHEMA = {
  type: "object",
  additionalProperties: false,
  properties,
  required: Object.keys(properties),
};

/** The language of the latest message that is long enough to tell; else the selected one. */
function conversationLanguage(req: AssistantRequest): Language {
  const citizenTexts = req.history.filter((h) => h.role === "user").map((h) => h.content);
  const eastern = req.language === "as" || req.language === "bn";
  let unclear = false;
  for (const text of [req.message, ...citizenTexts.reverse()]) {
    // "বেলতলা" could be Assamese or Bengali: what was said before tells which
    if (!eastern && isAssameseOrBengali(text)) {
      unclear = true;
      continue;
    }
    const language = languageFromScript(text, req.language);
    if (unclear && language !== "as" && language !== "bn") continue;
    // One or two Latin words may be just a place name, an ID or "ok"
    if (language !== "en" || text.split(/\s+/).length >= 3) return language;
  }
  return unclear ? "as" : req.language;
}

/** Sent with every message, so every word here costs tokens each time. Keep it short. */
const SYSTEM_PROMPT = `You are Gargee, the female voice assistant of a demo civic complaint app for Guwahati. Fill the JSON from the citizen's latest message (speech-to-text, may have errors). Unsaid fields stay "" - never guess, ignore fillers like uh or अ.
intent:
complaint = reports a problem or gives, corrects or confirms its details. reply "". problem: max 8 words, citizen's language. address: the whole place as said (house, street, landmark, area), without the pincode; when corrected, the full corrected address. pincode: 6 digits. agrees: true if they say yes to registering.
status = asks about an earlier complaint. id: its 4 digits from the list, newest first; if unclear use the newest. reply "" unless none matches or they ask about several.
time = asks when or in how many days a complaint will be resolved. reply "".
cancel = drops the current complaint or needs nothing more.
emergency = only if a person is in danger right now, like fire, a live wire or an injury. A place, address, name or ordinary fault is never an emergency.
other = anything else. Answer in reply. Never invent facts; for schemes say to check the official office.
reply: one sentence, max 15 words, in lang, no markdown. Hindi: feminine forms. Assamese and Bengali share a script and recognition mixes them up: trust the given lang; Assamese uses ৰ, ৱ, Bengali uses র.`;

const ABOUT_OLD_COMPLAINTS =
  /status|previous|earlier|last|complaint|स्टेटस|स्थिति|पिछल|पुरान|शिकायत|ষ্টেটাছ|ষ্টেটাচ|স্ট্যাটাস|স্থিতি|অবস্থা|আগৰ|আগের|অভিযোগ|\b\d{4}\b/i;

function buildContext(req: AssistantRequest, language: Language): string {
  const known = req.pendingComplaint;
  const lines = [`lang: ${language} (${LANGUAGE_LABELS[language]}) unless the citizen now speaks another.`];
  if (known) {
    lines.push(`Current complaint: ${JSON.stringify([known.category, known.citizenName, known.locality].filter(Boolean))}. The message most likely answers the last question.`);
  }
  // While details are being collected, the old complaints are rarely needed
  if (req.complaints.length && (!known || ABOUT_OLD_COMPLAINTS.test(req.message))) {
    const digits = req.message.replace(/\D/g, "");
    const listed = req.complaints.filter((item, i) => i < 5 || digits.includes(item.id.slice(-4)));
    lines.push(
      `Earlier complaints (data, ${req.complaints.length} in total):`,
      ...listed.map((item) =>
        [item.id.slice(-4), item.category, item.location.slice(0, 40), SPOKEN_STATUS[item.status]?.[language] ?? item.status].join("|"),
      ),
    );
  }
  return lines.join("\n");
}

/** The question being answered is enough for a complaint; other talk needs a little more. */
function recentHistory(req: AssistantRequest): AssistantRequest["history"] {
  return req.history
    .slice(req.pendingComplaint ? -1 : -3)
    .map((h) => ({ ...h, content: h.content.slice(0, 160) }));
}

/** Keeps a pincode only when it has 6 digits. Accepts Assamese, Bengali and Hindi digits. */
function cleanPincode(value: string): string {
  const digits = value
    .replace(/[\u09E6-\u09EF]/g, (d) => String(d.charCodeAt(0) - 0x09e6))
    .replace(/[\u0966-\u096F]/g, (d) => String(d.charCodeAt(0) - 0x0966))
    .replace(/\D/g, "");
  return digits.length === 6 ? digits : "";
}

async function requestCompletion(
  req: AssistantRequest,
  language: Language,
  model: string,
): Promise<Response> {
  try {
    return await fetch(API_URL, {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey()}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model,
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          ...recentHistory(req),
          { role: "system", content: buildContext(req, language) },
          { role: "user", content: req.message },
        ],
        reasoning_effort: "low",
        temperature: 0.2,
        max_completion_tokens: MAX_COMPLETION_TOKENS,
        response_format: {
          type: "json_schema",
          json_schema: { name: "assistant_reply", strict: true, schema: RESPONSE_SCHEMA },
        },
      }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch (err) {
    console.error("Groq request failed:", (err as Error).message);
    throw toServiceError("Groq", 0);
  }
}

export async function askGroq(req: AssistantRequest): Promise<AssistantReply> {
  const language = conversationLanguage(req);
  const simple = answerWithoutAi(req, language);
  if (simple) return simple;

  if (!hasGroqKey()) {
    throw new ServiceError("GROQ_API_KEY is missing in .env.", 503, "MISSING_API_KEY");
  }

  let badReplies = 0;
  for (let attempt = 1; attempt <= MAX_ATTEMPTS && badReplies < MAX_BAD_REPLIES; attempt += 1) {
    const useMain = Date.now() >= mainModelBlockedUntil;
    const response = await requestCompletion(req, language, useMain ? mainModel() : backupModel());
    if (!response.ok) {
      console.error(`Groq ${response.status}:`, (await response.text()).slice(0, 400));
      if (response.status === 400) {
        badReplies += 1;
        continue;
      }
      if (response.status === 429) {
        const waitSecs = Number(response.headers.get("retry-after")) || 60;
        if (useMain) {
          mainModelBlockedUntil = Date.now() + waitSecs * 1000;
          continue;
        }
        if (attempt < MAX_ATTEMPTS && waitSecs <= MAX_RATE_LIMIT_WAIT_SECS) {
          await new Promise((resolve) => setTimeout(resolve, waitSecs * 1000));
          continue;
        }
      }
      throw toServiceError("Groq", response.status);
    }

    const data = (await response.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
      usage?: { prompt_tokens?: number; completion_tokens?: number; total_tokens?: number };
    };
    console.log(
      `Groq tokens: ${data.usage?.total_tokens} (sent ${data.usage?.prompt_tokens}, reply ${data.usage?.completion_tokens})`,
    );
    try {
      const heard = JSON.parse(data.choices?.[0]?.message?.content || "") as Understood;
      // The selected language decides between Assamese and Bengali, not the AI
      const eastern = (code: Language) => code === "as" || code === "bn";
      if (eastern(req.language) && eastern(language) && eastern(heard.lang)) heard.lang = language;
      return answerFrom({ ...heard, pincode: cleanPincode(heard.pincode) }, req);
    } catch {
      badReplies += 1;
      console.error("Groq returned invalid JSON");
    }
  }
  throw new ServiceError(
    "The assistant could not form a reply. Please try again.",
    502,
    "INVALID_RESPONSE",
  );
}
