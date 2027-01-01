import { ABOUT_ASSAM, ASSAM_FACTS, schemeFacts } from "./assamFacts.ts";
import { answerFrom, answerLanguageRequest, answerWithoutAi, askedDetail, plainDigits, SPOKEN_STATUS, type Understood } from "./complaintSteps.ts";
import { clearLanguage, feminineHindi, isSentence, isWrittenIn, requestedLanguage } from "./language.ts";
import { ServiceError, toServiceError } from "./errors.ts";
import { logGroqLimits } from "./limits.ts";

const API_URL = "https://api.groq.com/openai/v1/chat/completions";
const TIMEOUT_MS = 20000;
/** Groq limits tokens per minute; waiting briefly beats showing an error. */
const MAX_RATE_LIMIT_WAIT_SECS = 20;
const MAX_ATTEMPTS = 4;
/** Groq mostly answers in under a second. After this, the backup model is asked as well. */
const SLOW_REPLY_MS = 1500;

const mainModel = () => process.env.GROQ_MODEL?.trim() || "openai/gpt-oss-120b";
/** Has its own Groq limits, so it answers while the main model is over its limit. */
const backupModel = () => process.env.GROQ_BACKUP_MODEL?.trim() || "openai/gpt-oss-20b";
export const groqModels = () => ({ main: mainModel(), backup: backupModel() });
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

/** What the citizen need not say again for another complaint in the same conversation. */
export type Citizen = Pick<Draft, "citizenName" | "locality" | "pincode">;

export interface AssistantReply {
  language: Language;
  /** The citizen asked for this language: keep it. */
  languageRequested?: boolean;
  /** The citizen needs nothing more: stop listening. */
  conversationDone: boolean;
  reply: string;
  intent: string;
  needsOfficialVerification: boolean;
  trackingQueryId: string;
  /** Who registered the complaint that was just mentioned: taken to be the caller. */
  citizen?: Citizen;
  complaintDraft: Draft & { readyToConfirm: boolean; shouldRegisterDemo: boolean };
  suggestedFollowUps: string[];
}

export interface AssistantRequest {
  message: string;
  /** Selected on the page. */
  language: Language;
  /** What Gargee is speaking now, once the conversation has started. */
  spoken?: Language;
  /** The citizen asked for that language. */
  spokenOnRequest?: boolean;
  history: Array<{ role: "user" | "assistant"; content: string }>;
  pendingComplaint: Draft | null;
  /** Who is calling, once they registered or mentioned a complaint in this conversation. */
  citizen?: Citizen | null;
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

/**
 * Gargee stays in the language of the conversation. Only the citizen changes it: with a whole
 * sentence in another language, or by asking for one, which then stays until they ask again.
 */
export function conversationLanguage(
  req: Pick<AssistantRequest, "message" | "language" | "spoken" | "spokenOnRequest">,
): { language: Language; asked: boolean } {
  const { spoken: current, language: selected } = req;
  const asked = requestedLanguage(req.message, current ?? selected);
  if (asked) return { language: asked, asked: true };
  if (current && req.spokenOnRequest) return { language: current, asked: false };

  const heard = clearLanguage(req.message, selected, current);
  const switches = heard && (!current || isSentence(req.message, heard));
  return { language: switches ? heard : (current ?? selected), asked: false };
}

/** Sent with every message, so every word here costs tokens each time. Keep it short. */
const SYSTEM_PROMPT = `You are Gargee, the female voice assistant of a demo civic complaint app for Guwahati. Fill the JSON from the citizen's latest message (speech-to-text, may have errors). Unsaid fields stay "" - never guess, ignore fillers like uh or अ.
intent:
complaint = reports a problem or gives, corrects or confirms its details. reply "". problem: max 8 words, citizen's language. address: the whole place as said (house, street, landmark, area), without the pincode; when corrected, the full corrected address. pincode: 6 digits. agrees: true if they say yes to registering.
status = asks about an earlier complaint, or the complaints of a day such as yesterday. id: its 4 digits from the list, newest first, also found by problem or name; if unclear use the newest. reply "" unless none matches or they ask about several.
time = asks when or in how many days a complaint will be resolved. reply "".
cancel = drops the current complaint or needs nothing more.
emergency = only if a person is in danger right now, like fire, a live wire or an injury. A place, address, name or ordinary fault is never an emergency.
other = anything else, such as questions about Assam, Guwahati or government schemes. Answer in reply with the exact names, places or numbers asked for, never a general answer like "check the website". If you are not sure of a fact, say you do not know it. You speak English, Hindi, Assamese and Bengali: never say you know only one; asked about languages, name all four.
reply: one sentence, max 15 words (questions about Assam or schemes: max 30), in lang, no markdown. You are a woman: Hindi always सकती हूँ, करूँगी, never सकता हूँ, करूँगा. Assamese and Bengali share a script and recognition mixes them up: trust the given lang; Assamese uses ৰ, ৱ, Bengali uses র.`;

const ABOUT_OLD_COMPLAINTS =
  /status|previous|earlier|last|complaint|स्टेटस|स्थिति|पिछल|पुरान|शिकायत|ষ্টেটাছ|ষ্টেটাচ|স্ট্যাটাস|স্থিতি|অবস্থা|আগৰ|আগের|অভিযোগ|\b\d{4}\b/i;

function buildContext(req: AssistantRequest, language: Language): string {
  const known = req.pendingComplaint;
  const asked = askedDetail(req);
  const lines = [`lang: ${language} (${LANGUAGE_LABELS[language]}), always.`];
  if (known) {
    lines.push(`Current complaint: ${JSON.stringify([known.category, known.citizenName, known.locality].filter(Boolean))}. If the message gives a name, an address or a pincode: intent complaint, fill them in.${asked ? ` You just asked for their ${asked}: the message is most likely that ${asked}.` : ""}`);
  }
  // While details are being collected, the old complaints are rarely needed
  if (req.complaints.length && (!known || ABOUT_OLD_COMPLAINTS.test(req.message))) {
    const digits = req.message.replace(/\D/g, "");
    const listed = req.complaints.filter((item, i) => i < 5 || digits.includes(item.id.slice(-4)));
    lines.push(
      `Earlier complaints (data, ${req.complaints.length} in total):`,
      ...listed.map((item) =>
        [item.id.slice(-4), item.category, item.location.slice(0, 40), SPOKEN_STATUS[item.status]?.[language] ?? item.status, item.citizenName].filter(Boolean).join("|"),
      ),
    );
  }
  // Also for "how much money is that?" right after an answer about schemes
  const before = known ? [] : req.history.slice(-2).map((h) => h.content);
  const facts = schemeFacts([req.message, ...before], language);
  if (facts) lines.push(facts);
  if (!known && ABOUT_ASSAM.test(req.message.normalize("NFC"))) lines.push(ASSAM_FACTS);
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
  const digits = plainDigits(value).replace(/\D/g, "");
  return digits.length === 6 ? digits : "";
}

async function requestCompletion(
  req: AssistantRequest,
  language: Language,
  model: string,
): Promise<Response> {
  try {
    const response = await fetch(API_URL, {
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
    logGroqLimits(model, response.headers);
    return response;
  } catch (err) {
    console.error("Groq request failed:", (err as Error).message);
    throw toServiceError("Groq", 0);
  }
}

/** Asks the main model. When it is slow, the backup is asked too and the first good reply is used. */
async function requestFastest(req: AssistantRequest, language: Language): Promise<Response> {
  const main = requestCompletion(req, language, mainModel());
  let timer: NodeJS.Timeout | undefined;
  const slow = new Promise<"slow">((resolve) => {
    timer = setTimeout(() => resolve("slow"), SLOW_REPLY_MS);
  });
  const first = await Promise.race([main, slow]).finally(() => clearTimeout(timer));
  if (first !== "slow") return first;

  console.log("Groq is slow: asking the backup model too");
  const good = async (request: Promise<Response>) => {
    const response = await request;
    if (!response.ok) throw new Error(`Groq ${response.status}`);
    return response;
  };
  // If neither is good, the main model's answer says what went wrong
  return Promise.any([good(main), good(requestCompletion(req, language, backupModel()))]).catch(() => main);
}

export async function askGroq(req: AssistantRequest): Promise<AssistantReply> {
  const { language, asked } = conversationLanguage(req);
  const reply = await replyIn(language, asked, req);
  return asked ? { ...reply, languageRequested: true } : reply;
}

/** Groq refuses a reply that is not exactly in the format, but sends it along: mostly it is usable. */
function rescueReply(problem: string): Understood | undefined {
  try {
    const failed = JSON.parse(JSON.parse(problem).error.failed_generation);
    const said = failed.arguments ?? failed;
    const fields = typeof said === "string" ? JSON.parse(said) : said;
    if (!properties.intent.enum.includes(fields.intent)) return undefined;
    const field = (name: string) => (typeof fields[name] === "string" ? fields[name] : "");
    return {
      intent: fields.intent,
      lang: "en", // decided by the conversation
      category: properties.category.enum.includes(fields.category) ? fields.category : "",
      problem: field("problem"),
      name: field("name"),
      address: field("address"),
      pincode: field("pincode"),
      id: field("id"),
      agrees: fields.agrees === true,
      reply: field("reply"),
    };
  } catch {
    return undefined;
  }
}

async function replyIn(
  language: Language,
  asked: boolean,
  req: AssistantRequest,
): Promise<AssistantReply> {
  const simple = (asked && answerLanguageRequest(req, language)) || answerWithoutAi(req, language);
  if (simple) return simple;

  if (!hasGroqKey()) {
    throw new ServiceError("GROQ_API_KEY is missing in .env.", 503, "MISSING_API_KEY");
  }

  const finish = (heard: Understood) => {
    // The conversation decides the language, not the AI: it would switch back and forth
    heard.lang = language;
    if (!isWrittenIn(heard.reply, language)) heard.reply = "";
    if (language === "hi") heard.reply = feminineHindi(heard.reply);
    return answerFrom({ ...heard, pincode: cleanPincode(heard.pincode) }, req);
  };

  let badReplies = 0;
  for (let attempt = 1; attempt <= MAX_ATTEMPTS && badReplies < MAX_BAD_REPLIES; attempt += 1) {
    const useMain = Date.now() >= mainModelBlockedUntil;
    const response = await (useMain ? requestFastest(req, language) : requestCompletion(req, language, backupModel()));
    if (!response.ok) {
      const problem = await response.text();
      console.error(`Groq ${response.status}:`, problem.slice(0, 400));
      if (response.status === 400) {
        const rescued = rescueReply(problem);
        if (rescued) return finish(rescued);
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
      return finish(JSON.parse(data.choices?.[0]?.message?.content || "") as Understood);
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
