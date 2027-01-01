/** How much of the Groq and ElevenLabs limits is left: for the terminal and the /admin/ap-limit page. */

/** Gemini does not tell what is left, so its use is counted here since the server started. */
const geminiUse = { since: Date.now(), listening: 0, voice: 0, failed: 0, lastFailure: null as null | { model: string; at: number } };

export function countGemini(what: "listening" | "voice" | "failed", model = ""): void {
  geminiUse[what] += 1;
  if (what === "failed") geminiUse.lastFailure = { model, at: Date.now() };
  console.log(
    `[Limit] Gemini since start: ${geminiUse.voice} voice replies, ${geminiUse.listening} listening sessions, ${geminiUse.failed} failed (Google does not tell what is left)`,
  );
}

interface Amount {
  remaining: number;
  limit: number;
  /** When it is full again, in ms since 1970 */
  fullAt: number | null;
}

interface GroqLimits {
  requests: Amount | null;
  tokens: Amount | null;
  checkedAt: number;
}

type ElevenLabsLimits = { checkedAt: number } & (
  | { status: "ok"; credits: Amount }
  | { status: "no_key" | "no_permission" | "error" }
);

const groqLimits = new Map<string, GroqLimits>();
let elevenLabs: ElevenLabsLimits | null = null;
/** The page refreshes often; ElevenLabs is asked less often. */
const ELEVENLABS_MAX_AGE_MS = 20_000;
let checkingElevenLabs = false;

const left = ({ remaining, limit }: Amount) =>
  `${Math.max(0, Math.round((remaining / limit) * 100))}% left (${remaining.toLocaleString("en-IN")} of ${limit.toLocaleString("en-IN")})`;

/** Groq writes times as "1h26m24s", "7.66s" or "690ms". */
function durationMs(text: string | null): number | null {
  const units: Record<string, number> = { d: 86_400_000, h: 3_600_000, m: 60_000, s: 1000, ms: 1 };
  const parts = [...(text ?? "").matchAll(/([\d.]+)(ms|d|h|m|s)/g)];
  return parts.length ? parts.reduce((sum, [, n, unit]) => sum + Number(n) * units[unit], 0) : null;
}

/** Groq sends its limits along with every answer. Each model has its own. */
export function logGroqLimits(model: string, headers: Headers): void {
  const now = Date.now();
  const amount = (name: "requests" | "tokens"): Amount | null => {
    const limit = Number(headers.get(`x-ratelimit-limit-${name}`));
    const remaining = headers.get(`x-ratelimit-remaining-${name}`);
    if (!limit || remaining === null) return null;
    const wait = durationMs(headers.get(`x-ratelimit-reset-${name}`));
    return { remaining: Number(remaining), limit, fullAt: wait === null ? null : now + wait };
  };
  const requests = amount("requests");
  const tokens = amount("tokens");
  if (requests || tokens) groqLimits.set(model, { requests, tokens, checkedAt: now });
  console.log(
    `[Limit] Groq ${model}: requests today ${requests ? left(requests) : "unknown"}, tokens this minute ${tokens ? left(tokens) : "unknown"}`,
  );
}

/** ElevenLabs has to be asked. It costs no credits. */
async function checkElevenLabs(apiKey: string): Promise<ElevenLabsLimits> {
  const checkedAt = Date.now();
  if (!apiKey) return { status: "no_key", checkedAt };
  try {
    const response = await fetch("https://api.elevenlabs.io/v1/user/subscription", {
      headers: { "xi-api-key": apiKey },
      signal: AbortSignal.timeout(5000),
    });
    if (response.status === 401 || response.status === 403) return { status: "no_permission", checkedAt };
    if (!response.ok) throw new Error(`status ${response.status}`);
    const plan = (await response.json()) as {
      character_count: number;
      character_limit: number;
      next_character_count_reset_unix?: number;
    };
    const reset = plan.next_character_count_reset_unix;
    return {
      status: "ok",
      checkedAt,
      credits: {
        remaining: Math.max(0, plan.character_limit - plan.character_count),
        limit: plan.character_limit,
        fullAt: reset ? reset * 1000 : null,
      },
    };
  } catch (err) {
    console.log("[Limit] ElevenLabs: could not check:", (err as Error).message);
    return { status: "error", checkedAt };
  }
}

/** After a new voice was made. The citizen does not wait for it. */
export async function logElevenLabsLimit(apiKey: string): Promise<void> {
  // Already said so; the page checks again when it is open
  if (elevenLabs?.status === "no_permission") return;
  elevenLabs = await checkElevenLabs(apiKey);
  if (elevenLabs.status === "no_permission") {
    console.log("[Limit] ElevenLabs: unknown. Allow User > Read (user_read) for this API key on elevenlabs.io.");
  } else if (elevenLabs.status === "ok") {
    const { credits } = elevenLabs;
    const renews = credits.fullAt
      ? `, renews ${new Date(credits.fullAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "Asia/Kolkata" })}`
      : "";
    console.log(`[Limit] ElevenLabs: credits ${left(credits)}${renews}`);
  }
}

/** For the page. Groq is not asked, as that would use up a request: these are the numbers of its last answer. */
export function currentLimits(models: { main: string; backup: string }, voice: { elevenLabsKey: string } | "gemini") {
  // It can take seconds, so the page gets the new numbers with its next refresh
  if (voice !== "gemini" && !checkingElevenLabs && (!elevenLabs || Date.now() - elevenLabs.checkedAt > ELEVENLABS_MAX_AGE_MS)) {
    checkingElevenLabs = true;
    void checkElevenLabs(voice.elevenLabsKey).then((result) => {
      elevenLabs = result;
      checkingElevenLabs = false;
    });
  }
  return {
    groq: [
      { role: "main", model: models.main, limits: groqLimits.get(models.main) ?? null },
      { role: "backup", model: models.backup, limits: groqLimits.get(models.backup) ?? null },
    ],
    ...(voice === "gemini" ? { gemini: geminiUse } : { elevenLabs }),
  };
}
