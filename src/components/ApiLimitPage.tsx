import { useEffect, useState } from "react";

interface Amount {
  remaining: number;
  limit: number;
  fullAt: number | null;
}

interface Limits {
  groq: Array<{
    role: "main" | "backup";
    model: string;
    limits: { requests: Amount | null; tokens: Amount | null; checkedAt: number } | null;
  }>;
  /** Sent when Gemini is the voice, otherwise elevenLabs is */
  gemini?: {
    since: number;
    listening: number;
    voice: number;
    failed: number;
    lastFailure: { model: string; at: number } | null;
  };
  elevenLabs?: {
    status: "ok" | "no_key" | "no_permission" | "error";
    credits?: Amount;
    checkedAt: number;
  } | null;
}

const REFRESH_MS = 5000;

const time = (at: number) =>
  new Date(at).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit", second: "2-digit" });
const dayAndTime = (at: number) =>
  new Date(at).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });

const ELEVENLABS_PROBLEM = {
  no_key: "ELEVENLABS_API_KEY is missing in .env.",
  no_permission:
    "This API key may not read its usage. On elevenlabs.io, open the key's settings and allow User → Read (user_read). This page then updates by itself.",
  error: "Could not reach ElevenLabs. Trying again.",
};

function LimitBar({ label, amount, now }: { label: string; amount: Amount; now: number }) {
  // Filled up again since Groq's last answer
  const refilled = amount.fullAt !== null && amount.fullAt <= now;
  const remaining = refilled ? amount.limit : amount.remaining;
  const percent = Math.max(0, Math.min(100, Math.round((remaining / amount.limit) * 100)));
  const color = percent > 50 ? "bg-emerald-600" : percent > 20 ? "bg-amber-500" : "bg-red-600";
  return (
    <div className="mt-5">
      <div className="flex items-baseline justify-between gap-4">
        <span className="text-sm font-medium text-slate-600">{label}</span>
        <span className="text-2xl font-bold tabular-nums text-deep-navy">{percent}% left</span>
      </div>
      <div
        role="progressbar"
        aria-label={label}
        aria-valuenow={percent}
        aria-valuemin={0}
        aria-valuemax={100}
        className="mt-2 h-2.5 overflow-hidden rounded-full bg-slate-200"
      >
        <div className={`h-full rounded-full ${color}`} style={{ width: `${percent}%` }} />
      </div>
      <p className="mt-1.5 text-sm tabular-nums text-slate-600">
        {remaining.toLocaleString("en-IN")} of {amount.limit.toLocaleString("en-IN")}
        {amount.fullAt !== null && !refilled && `, full again ${dayAndTime(amount.fullAt)}`}
      </p>
    </div>
  );
}

/** /admin/ap-limit: how much of the API limits is left. Only on the local server. */
export default function ApiLimitPage() {
  const [limits, setLimits] = useState<Limits | null>(null);
  const [failed, setFailed] = useState(false);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    document.title = "API limits | Guwahati Jan Sahayak";
    let timer = 0;
    let closed = false;
    const refresh = async () => {
      try {
        const response = await fetch("/api/admin/limits");
        if (!response.ok) throw new Error(String(response.status));
        const data = (await response.json()) as Limits;
        if (closed) return;
        setLimits(data);
        setFailed(false);
      } catch {
        if (closed) return;
        setFailed(true);
      }
      setNow(Date.now());
      timer = window.setTimeout(refresh, REFRESH_MS);
    };
    void refresh();
    return () => {
      closed = true;
      window.clearTimeout(timer);
    };
  }, []);

  const card = "rounded-2xl border border-slate-200 bg-white p-6";
  return (
    <main className="mx-auto min-h-screen max-w-5xl px-5 py-10 text-deep-navy">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <h1 className="text-3xl font-bold">API limits</h1>
        <a href="/" className="font-medium text-primary-blue underline-offset-4 hover:underline">
          Back to the app
        </a>
      </div>
      {failed && (
        <p role="alert" className="mt-5 rounded-xl bg-red-50 px-4 py-3 text-red-800">
          Could not get the limits. Is the local server running and restarted? Trying again every 5 seconds.
        </p>
      )}
      {!limits && !failed && <p className="mt-6 text-slate-600">Loading…</p>}
      {limits && (
        <div className="mt-7 grid gap-5 md:grid-cols-3">
          {limits.groq.map(({ role, model, limits: groq }) => (
            <section key={role} className={card}>
              <h2 className="text-lg font-bold">Groq, {role} model</h2>
              <p className="text-sm break-all text-slate-600">{model}</p>
              {groq?.requests && <LimitBar label="Requests today" amount={groq.requests} now={now} />}
              {groq?.tokens && <LimitBar label="Tokens this minute" amount={groq.tokens} now={now} />}
              <p className="mt-5 text-sm text-slate-600">
                {groq
                  ? `From Groq's answer at ${time(groq.checkedAt)}`
                  : role === "main"
                    ? "Not known yet. Ask Gargee a question and the numbers appear here."
                    : "Not known yet. The backup is used only when the main model is slow or over its limit."}
              </p>
            </section>
          ))}
          {limits.gemini ? (
            <section className={card}>
              <h2 className="text-lg font-bold">Gemini</h2>
              <p className="text-sm text-slate-600">Voice and listening</p>
              <dl className="mt-5 space-y-2 tabular-nums">
                {[
                  ["Voice replies", limits.gemini.voice],
                  ["Listening sessions", limits.gemini.listening],
                  ["Failed voice tries", limits.gemini.failed],
                ].map(([label, count]) => (
                  <div key={label} className="flex items-baseline justify-between gap-4">
                    <dt className="text-sm font-medium text-slate-600">{label}</dt>
                    <dd className="text-2xl font-bold">{count}</dd>
                  </div>
                ))}
              </dl>
              {limits.gemini.lastFailure && (
                <p className="mt-4 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900">
                  {limits.gemini.lastFailure.model} failed at {time(limits.gemini.lastFailure.at)}. The terminal shows why.
                </p>
              )}
              <p className="mt-5 text-sm text-slate-600">
                Counted since the server started at {time(limits.gemini.since)}. Google does not tell this app how much
                is left; see{" "}
                <a href="https://aistudio.google.com" target="_blank" rel="noreferrer" className="text-primary-blue underline">
                  Google AI Studio
                </a>
                .
              </p>
            </section>
          ) : (
            <section className={card}>
              <h2 className="text-lg font-bold">ElevenLabs</h2>
              <p className="text-sm text-slate-600">Voice and listening</p>
              {!limits.elevenLabs ? (
                <p className="mt-5 text-sm text-slate-600">Checking…</p>
              ) : limits.elevenLabs.status === "ok" && limits.elevenLabs.credits ? (
                <LimitBar label="Credits" amount={limits.elevenLabs.credits} now={now} />
              ) : (
                <p className="mt-5 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900">
                  {limits.elevenLabs.status !== "ok" && ELEVENLABS_PROBLEM[limits.elevenLabs.status]}
                </p>
              )}
              {limits.elevenLabs && (
                <p className="mt-5 text-sm text-slate-600">Checked at {time(limits.elevenLabs.checkedAt)}</p>
              )}
            </section>
          )}
        </div>
      )}
    </main>
  );
}
