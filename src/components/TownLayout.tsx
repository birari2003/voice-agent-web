import { FormEvent, lazy, Suspense, useEffect, useMemo, useRef, useState } from "react";
import {
  Check,
  ClipboardCheck,
  Hand,
  Loader2,
  type LucideIcon,
  MapPin,
  Palette,
  PhoneOff,
  Search,
  Send,
  Siren,
  Truck,
} from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import { LANGUAGE_OPTIONS } from "../data/translations";
import { ComplaintRecord } from "../types";
import { ChatMessage } from "./ChatMessage";
import { BrandLogoMark } from "./Header";
import type { HeritageLayoutProps } from "./HeritageLayout";
import { MicOrb } from "./MicOrb";
import { getCategoryIconBg, normalizeCategoryKey, ServiceIcon } from "./ServiceIcon";
import type { SpotId, SpotState, SpotStates } from "./TownScene";

const TownScene = lazy(() => import("./TownScene"));

const SPRING = { type: "spring", stiffness: 320, damping: 28 } as const;
type Step = Exclude<SpotState, "ok">;

const STEP_OF: Record<ComplaintRecord["status"], Step> = {
  "Demo Submitted": "submitted",
  "Under Review (Demo)": "review",
  "Assigned (Demo)": "assigned",
  "Resolved (Demo)": "resolved",
};
const STEP_STYLE: Record<Step, { icon: LucideIcon; color: string }> = {
  submitted: { icon: Siren, color: "bg-[#D93A20]" },
  review: { icon: Search, color: "bg-[#8A5A00]" },
  assigned: { icon: Truck, color: "bg-[#3D5BB8]" },
  resolved: { icon: Check, color: "bg-[#1C8048]" },
};
/** How long the camera stays at a place */
const VISIT_SECONDS = 4;
const STEPS = Object.keys(STEP_STYLE) as Step[];

/**
 * "Fix-it Town": complaints are visible problems in a small 3D town, and
 * travel along four stations until they are solved.
 */
export function TownLayout({
  language,
  onLanguageChange,
  onToggleTheme,
  onSelectPrefill,
  messages,
  inputValue,
  onInputChange,
  onSendMessage,
  voiceState,
  interimTranscript,
  volumeLevel,
  voiceSupported,
  speakingMessageId,
  sessionEnded,
  onMicClick,
  onEndConversation,
  onReplayMessage,
  onStopSpeaking,
  complaints,
  highlightedComplaintId,
  onSelectComplaintId,
  onTrackComplaint,
  t,
  inputRef,
  rightPanelRef,
}: HeritageLayoutProps) {
  const [query, setQuery] = useState("");
  const [focus, setFocus] = useState<{ id: SpotId | null; key: number; seconds: number }>({
    id: null,
    key: 0,
    seconds: VISIT_SECONDS,
  });
  const [visiting, setVisiting] = useState(false);
  const labelsRef = useRef<Partial<Record<SpotId, HTMLElement | null>>>({});
  const threadRef = useRef<HTMLDivElement>(null);

  const flyTo = (id: SpotId) => setFocus((prev) => ({ ...prev, id, key: prev.key + 1 }));

  // The headline steps aside while the camera is close to the houses
  useEffect(() => {
    if (!focus.key) return undefined;
    setVisiting(true);
    const timer = window.setTimeout(() => setVisiting(false), VISIT_SECONDS * 1000 + 500);
    return () => window.clearTimeout(timer);
  }, [focus.key]);

  useEffect(() => {
    threadRef.current?.scrollTo({ top: threadRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, interimTranscript, voiceState]);

  // The newest complaint about each problem decides how that place looks
  const spots = useMemo(() => {
    const states: SpotStates = {
      garbage: "ok",
      electricity: "ok",
      road: "ok",
      water: "ok",
      schemes: "ok",
      more: "ok",
    };
    for (const item of [...complaints].reverse()) {
      states[normalizeCategoryKey(item.category) as SpotId] = STEP_OF[item.status];
    }
    return states;
  }, [complaints]);

  // Visit a place when its complaint is registered, tracked or moves to the next step
  const highlighted = complaints.find((item) => item.id === highlightedComplaintId);
  const visit = highlighted && `${highlighted.id} ${highlighted.status}`;
  const visitSpot = highlighted && (normalizeCategoryKey(highlighted.category) as SpotId);
  useEffect(() => {
    if (visit && visitSpot) flyTo(visitSpot);
  }, [visit, visitSpot]);

  const stepLabel: Record<Step, string> = {
    submitted: t.filterSubmitted,
    review: t.stepReview,
    assigned: t.stepAssigned,
    resolved: t.filterResolved,
  };
  const places: Array<{ id: SpotId; label: string; prefill: string }> = [
    { id: "garbage", label: t.serviceGarbageShort, prefill: t.prefillGarbage },
    { id: "electricity", label: t.serviceElectricityShort, prefill: t.prefillElectricity },
    { id: "road", label: t.serviceRoadShort, prefill: t.prefillRoad },
    { id: "water", label: t.serviceWaterShort, prefill: t.prefillWater },
    { id: "schemes", label: t.serviceSchemesShort, prefill: t.prefillSchemes },
    { id: "more", label: t.serviceMoreShort, prefill: t.prefillMore },
  ];

  const q = query.trim().toLowerCase();
  const found = complaints.filter((item) =>
    [item.id, item.category, item.location, item.district, item.summary].some((text) =>
      text.toLowerCase().includes(q),
    ),
  );

  const isListening = voiceState === "listening";
  const isProcessing = voiceState === "processing";
  const statusText = {
    listening: t.statusListening,
    processing: t.statusProcessing,
    speaking: t.statusSpeaking,
    idle: sessionEnded ? t.statusEnded : t.tapToSpeakLine1,
  }[voiceState];
  const lastAssistant = [...messages].reverse().find((m) => m.role === "assistant" && !m.isError);
  const followUps = (voiceState === "idle" && lastAssistant?.suggestedFollowUps) || [];

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const cleaned = inputValue.trim();
    if (cleaned && !isProcessing) onSendMessage(cleaned, false);
  };

  return (
    <div className="min-h-dvh bg-[#FFC83D] text-[#1D2547]">
      <div className="mx-auto grid max-w-[1680px] grid-cols-1 gap-x-5 px-4 pb-4 sm:px-6 lg:h-dvh lg:min-h-[660px] lg:grid-cols-[minmax(0,1fr)_minmax(320px,390px)] lg:grid-rows-[auto_minmax(0,1fr)_auto]">
        <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-3 lg:col-span-2">
          <div className="flex items-center gap-2.5">
            <span className="rounded-xl bg-white p-1">
              <BrandLogoMark />
            </span>
            <span className="font-display text-xl font-bold leading-none">{t.brandName}</span>
          </div>
          <div className="flex items-center gap-2">
            <nav aria-label="Language" className="flex rounded-2xl bg-white p-1">
              {LANGUAGE_OPTIONS.map((opt) => {
                const active = opt.code === language;
                return (
                  <button
                    key={opt.code}
                    type="button"
                    onClick={() => onLanguageChange(opt.code)}
                    aria-pressed={active}
                    className={`relative rounded-xl px-3 py-1.5 text-[13px] font-bold transition-colors sm:px-4 ${
                      active ? "text-white" : "hover:bg-[#FFF1CC]"
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="townLanguage"
                        transition={SPRING}
                        className="absolute inset-0 rounded-xl bg-[#1D2547]"
                      />
                    )}
                    <span className="relative">{opt.native}</span>
                  </button>
                );
              })}
            </nav>
            <motion.button
              type="button"
              onClick={onToggleTheme}
              aria-label="Switch theme"
              whileHover={{ rotate: 25 }}
              whileTap={{ scale: 0.9 }}
              className="flex h-10 w-10 items-center justify-center rounded-2xl bg-white"
            >
              <Palette className="h-[18px] w-[18px]" />
            </motion.button>
          </div>
        </header>

        {/* The town */}
        <section aria-label={t.townHint} className="relative min-h-0 max-lg:h-[62dvh] max-lg:min-h-[430px]">
          <Suspense
            fallback={
              <span className="absolute inset-0 flex items-center justify-center">
                <Loader2 className="h-8 w-8 animate-spin" />
              </span>
            }
          >
            <TownScene
              voiceState={voiceState}
              volumeLevel={volumeLevel}
              spots={spots}
              focus={focus}
              labels={labelsRef}
            />
          </Suspense>
          <motion.div animate={{ opacity: visiting ? 0 : 1 }} className="pointer-events-none relative">
            <h1 className="font-display text-[clamp(1.75rem,3.2vw,3.1rem)] font-bold leading-[1.02]">
              {t.heroLine1}
              <br />
              {t.heroLine2Lead} {t.heroLine2Accent}
            </h1>
            <p className="mt-1 flex max-w-[24ch] items-start gap-1.5 text-balance text-[15px] font-semibold leading-snug">
              <Hand className="mt-0.5 h-4 w-4 shrink-0" />
              {t.townHint}
            </p>
          </motion.div>

          {places.map(({ id, label, prefill }) => {
            const state = spots[id];
            const style = state === "ok" ? null : STEP_STYLE[state];
            return (
              <div
                key={id}
                ref={(element) => {
                  labelsRef.current[id] = element;
                }}
                className="absolute left-0 top-0 hover:z-10 focus-within:z-10"
              >
                <motion.button
                  type="button"
                  onClick={() => {
                    flyTo(id);
                    onSelectPrefill(prefill);
                  }}
                  whileHover={{ scale: 1.1, y: -3 }}
                  whileTap={{ scale: 0.94 }}
                  transition={SPRING}
                  aria-label={state === "ok" ? label : `${label}: ${stepLabel[state]}`}
                  className="relative isolate flex origin-bottom items-center gap-1.5 whitespace-nowrap rounded-2xl bg-white p-1 text-left sm:pr-2.5 shadow-[0_8px_18px_-8px_rgba(29,37,71,0.6)] after:absolute after:-bottom-1 after:-z-10 after:left-1/2 after:h-3 after:w-3 after:-translate-x-1/2 after:rotate-45 after:bg-white"
                >
                  <span
                    className={`flex h-8 w-8 items-center justify-center rounded-xl ${getCategoryIconBg(id)}`}
                  >
                    <ServiceIcon category={id} sizeClass="h-5 w-5" />
                  </span>
                  <span className="hidden text-[13px] font-bold leading-tight sm:block">
                    {label}
                    {state !== "ok" && (
                      <span className="block text-xs font-semibold text-[#5A6180]">{stepLabel[state]}</span>
                    )}
                  </span>
                  {style && (
                    <motion.span
                      key={state}
                      initial={{ scale: 0 }}
                      animate={{ scale: 1 }}
                      transition={SPRING}
                      className={`absolute -right-2 -top-2 flex h-5.5 w-5.5 items-center justify-center rounded-full text-white ring-2 ring-white ${style.color}`}
                    >
                      <style.icon className="h-3 w-3" />
                    </motion.span>
                  )}
                </motion.button>
              </div>
            );
          })}
        </section>

        {/* Conversation: free speech bubbles beside the town */}
        <section
          aria-label="Guwahati Jan Sahayak Voice Assistant"
          className="flex min-h-0 flex-col max-lg:mt-3 max-lg:max-h-[80dvh] lg:row-span-2"
        >
          <div
            ref={threadRef}
            className="town-scroll flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto overscroll-contain pb-3 pr-1.5"
          >
            <span className="hidden flex-1 lg:block" />
            {messages.map((msg) => (
              <ChatMessage
                key={msg.id}
                message={msg}
                t={t}
                isSpeakingThis={speakingMessageId === msg.id}
                onReplay={onReplayMessage}
                onStopSpeaking={onStopSpeaking}
                onTrackComplaint={onTrackComplaint}
                onRetry={(prompt) => onSendMessage(prompt, false)}
              />
            ))}
            {isListening && (
              <motion.p
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="max-w-[82%] self-end rounded-[18px] rounded-tr-md border-2 border-dashed border-[#1D2547] bg-[#FFF1CC] px-4 py-2 text-sm font-semibold"
              >
                {interimTranscript || t.statusListening}
              </motion.p>
            )}
            {followUps.length > 0 && (
              <div className="flex flex-wrap justify-end gap-2">
                {followUps.map((prompt, idx) => (
                  <motion.button
                    key={prompt}
                    type="button"
                    onClick={() => onSendMessage(prompt, false)}
                    initial={{ opacity: 0, scale: 0.8 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ ...SPRING, delay: idx * 0.06 }}
                    className="rounded-2xl border-2 border-[#1D2547] px-3 py-1.5 text-[13px] font-bold transition-colors hover:bg-[#1D2547] hover:text-white"
                  >
                    {prompt}
                  </motion.button>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-[28px] bg-[#1D2547] p-3 text-white">
            <div className="flex items-center gap-3">
              <MicOrb
                voiceState={voiceState}
                volumeLevel={volumeLevel}
                label={t.tapToSpeakLine1}
                onClick={() => {
                  flyTo("more");
                  onMicClick();
                }}
                size="lg"
                tone="tomato"
              />
              <div className="min-w-0 flex-1">
                <p aria-live="polite" className="font-display text-xl font-bold leading-tight">
                  {statusText}
                </p>
                <button
                  type="button"
                  onClick={onEndConversation}
                  className="mt-1 inline-flex items-center gap-1.5 text-[13px] font-bold text-[#FFB9AC] hover:text-white"
                >
                  <PhoneOff className="h-3.5 w-3.5" />
                  {t.endConversation}
                </button>
              </div>
            </div>
            <form
              onSubmit={handleSubmit}
              className="mt-3 flex items-center rounded-2xl bg-white p-1 pl-4 text-[#1D2547] focus-within:ring-3 focus-within:ring-[#FFC83D]"
            >
              <input
                ref={inputRef}
                type="text"
                value={inputValue}
                onChange={(e) => onInputChange(e.target.value)}
                placeholder={t.typePlaceholder}
                aria-label={t.typePlaceholder}
                className="h-10 min-w-0 flex-1 bg-transparent text-base placeholder-[#646B89] focus:outline-none"
              />
              <button
                type="submit"
                disabled={!inputValue.trim() || isProcessing}
                aria-label={t.sendLabel}
                className="flex h-10 w-12 shrink-0 items-center justify-center rounded-xl bg-[#D93A20] text-white transition hover:bg-[#B82D16] disabled:bg-[#C9CCDA]"
              >
                <Send className="h-4 w-4" />
              </button>
            </form>
            <p className="mt-2 text-center text-xs text-[#C9CFEA]">
              {voiceSupported ? t.recordingNote : t.voiceUnavailable}
            </p>
          </div>
        </section>

        {/* The repair line: four stations from reported to solved */}
        <section
          ref={rightPanelRef}
          aria-label={t.complaintsHeading}
          className="mt-3 rounded-[28px] bg-white p-4 lg:col-start-1 lg:row-start-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
            <h2 className="font-display text-xl font-bold leading-tight">{t.complaintsHeading}</h2>
            <label className="relative w-full sm:w-64">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#5A6180]" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t.complaintsSearchPlaceholder}
                aria-label={t.complaintsSearchPlaceholder}
                className="h-9 w-full rounded-xl bg-[#F3F4F9] pl-9 pr-3 text-sm placeholder-[#5A6180] focus:outline-2 focus:outline-[#1D2547]"
              />
            </label>
          </div>

          <div className="relative mt-3 grid grid-cols-1 gap-4 sm:grid-cols-4 sm:gap-3">
            {/* Track with a van driving towards "solved" */}
            <span
              aria-hidden="true"
              className="absolute left-4 right-0 top-[15px] hidden h-1 rounded-full bg-[#E3E5EF] sm:block"
            >
              <motion.span
                className="absolute -top-3 text-[#D93A20]"
                animate={{ left: ["0%", "94%"], opacity: [0, 1, 1, 0] }}
                transition={{ duration: 9, repeat: Infinity, ease: "linear", times: [0, 0.06, 0.94, 1] }}
              >
                <Truck className="h-5 w-5 fill-white" />
              </motion.span>
            </span>

            {STEPS.map((step) => {
              const { icon: Icon, color } = STEP_STYLE[step];
              const items = found.filter((item) => STEP_OF[item.status] === step);
              return (
                <div key={step} className="min-w-0">
                  <p className="relative inline-flex max-w-full items-center gap-2 bg-white pr-2 text-sm font-bold sm:max-xl:flex-col sm:max-xl:items-start sm:max-xl:gap-1 sm:max-xl:bg-transparent sm:max-xl:text-[13px]">
                    <span
                      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-white ${color}`}
                    >
                      <Icon className="h-4 w-4" />
                    </span>
                    <span className="flex max-w-full gap-1.5">
                      <span className="truncate">{stepLabel[step]}</span>
                      <span className="tabular-nums text-[#5A6180]">{items.length}</span>
                    </span>
                  </p>
                  <div className="town-scroll mt-2 flex flex-col gap-2 overflow-y-auto sm:h-[104px]">
                    <AnimatePresence mode="popLayout" initial={false}>
                      {items.map((item) => (
                        <motion.button
                          key={item.id}
                          id={`complaint-${item.id}`}
                          layoutId={`town-${item.id}`}
                          initial={{ opacity: 0, scale: 0.8 }}
                          animate={{ opacity: 1, scale: 1 }}
                          exit={{ opacity: 0, scale: 0.8 }}
                          whileTap={{ scale: 0.97 }}
                          transition={SPRING}
                          type="button"
                          onClick={() => {
                            flyTo(normalizeCategoryKey(item.category) as SpotId);
                            onSelectComplaintId(item.id);
                          }}
                          aria-haspopup="dialog"
                          className={`flex w-full shrink-0 items-center gap-2 rounded-xl p-1.5 text-left transition-colors ${
                            highlightedComplaintId === item.id
                              ? "bg-[#FFE08A]"
                              : "bg-[#F3F4F9] hover:bg-[#FFF1CC]"
                          }`}
                        >
                          <span
                            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${getCategoryIconBg(item.category)}`}
                          >
                            <ServiceIcon category={item.category} sizeClass="h-5 w-5" />
                          </span>
                          <span className="min-w-0 flex-1 leading-tight">
                            <span className="block text-xs font-bold tabular-nums">{item.id}</span>
                            <span className="mt-0.5 flex items-center gap-0.5 text-xs text-[#5A6180]">
                              <MapPin className="h-3 w-3 shrink-0" />
                              <span className="truncate">{item.location}</span>
                            </span>
                          </span>
                        </motion.button>
                      ))}
                    </AnimatePresence>
                  </div>
                </div>
              );
            })}
          </div>
          <p className="mt-2 flex items-center gap-1.5 text-xs text-[#5A6180]">
            <ClipboardCheck className="h-3.5 w-3.5 shrink-0" />
            {t.complaintFootNote}
          </p>
        </section>
      </div>
    </div>
  );
}
