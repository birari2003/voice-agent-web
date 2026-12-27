import { FormEvent, lazy, Suspense, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  AudioLines,
  ChevronRight,
  Info,
  MapPin,
  Palette,
  PhoneCall,
  PhoneOff,
  RotateCcw,
  Search,
  Send,
  ShieldAlert,
  Volume2,
  VolumeX,
} from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import { EMERGENCY_NUMBERS } from "../data/demoData";
import { LANGUAGE_OPTIONS, TranslationBundle } from "../data/translations";
import { ChatMessageItem, ComplaintRecord, LanguageCode, VoiceState } from "../types";
import { ComplaintConfirmation } from "./ComplaintConfirmation";
import { BrandLogoMark } from "./Header";
import { MicOrb } from "./MicOrb";
import { getCategoryIconBg, ServiceIcon } from "./ServiceIcon";

// Three.js is large, so it is only downloaded when this theme is used
const TeaGardenScene = lazy(() => import("./TeaGardenScene"));

const MASCOT_URL = "/assets/aistudio/Friendly_Assamese_Robot_Mascot_f96ec44e.png";
const SPRING = { type: "spring", stiffness: 320, damping: 28 } as const;

type FilterBucket = "all" | "submitted" | "progress" | "resolved";

/** Also used by TownLayout */
export interface HeritageLayoutProps {
  language: LanguageCode;
  onLanguageChange: (lang: LanguageCode) => void;
  onToggleTheme: () => void;
  onSelectPrefill: (question: string) => void;
  messages: ChatMessageItem[];
  inputValue: string;
  onInputChange: (val: string) => void;
  onSendMessage: (text: string, viaVoice?: boolean) => void;
  voiceState: VoiceState;
  interimTranscript: string;
  volumeLevel: number;
  voiceSupported: boolean;
  speakingMessageId: string | null;
  sessionEnded: boolean;
  onMicClick: () => void;
  onEndConversation: () => void;
  onReplayMessage: (msg: ChatMessageItem) => void;
  onStopSpeaking: () => void;
  complaints: ComplaintRecord[];
  highlightedComplaintId: string;
  onSelectComplaintId: (id: string) => void;
  onTrackComplaint: (id: string) => void;
  t: TranslationBundle;
  inputRef: React.RefObject<HTMLInputElement | null>;
  rightPanelRef: React.RefObject<HTMLDivElement | null>;
}

function getBucket(status: ComplaintRecord["status"]): Exclude<FilterBucket, "all"> {
  if (status === "Resolved (Demo)") return "resolved";
  if (status === "Demo Submitted") return "submitted";
  return "progress";
}

function Avatar() {
  return (
    <span className="h-9 w-9 shrink-0 overflow-hidden rounded-full bg-[#CFEBD6]">
      <img
        src={MASCOT_URL}
        alt=""
        referrerPolicy="no-referrer"
        className="h-full w-full translate-y-0.5 scale-125 object-cover object-top"
      />
    </span>
  );
}

/** Four steps from registered to resolved */
function StatusSteps({ record }: { record: ComplaintRecord }) {
  return (
    <span aria-hidden="true" className="mt-2.5 flex gap-1">
      {record.timeline.map((step, idx) => (
        <span key={step.label} className="h-1.5 flex-1 overflow-hidden rounded-full bg-[#E3EFE6]">
          {step.completed && (
            <motion.span
              initial={{ scaleX: 0 }}
              animate={{ scaleX: 1 }}
              transition={{ delay: 0.25 + idx * 0.12, duration: 0.35, ease: "easeOut" }}
              className="block h-full origin-left rounded-full bg-[#2C9A55]"
            />
          )}
        </span>
      ))}
    </span>
  );
}

export function HeritageLayout({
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
  const [filter, setFilter] = useState<FilterBucket>("all");
  const [query, setQuery] = useState("");
  const [sceneReady, setSceneReady] = useState(false);
  const [burst, setBurst] = useState(0);
  const anchorRef = useRef<HTMLSpanElement>(null);
  const threadRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    threadRef.current?.scrollTo({ top: threadRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, interimTranscript, voiceState]);

  const counts = useMemo(() => {
    const out = { all: complaints.length, submitted: 0, progress: 0, resolved: 0 };
    for (const c of complaints) out[getBucket(c.status)] += 1;
    return out;
  }, [complaints]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return complaints.filter(
      (item) =>
        (filter === "all" || getBucket(item.status) === filter) &&
        [item.id, item.category, item.location, item.district, item.summary].some((text) =>
          text.toLowerCase().includes(q),
        ),
    );
  }, [complaints, filter, query]);

  const topics = [
    { id: "garbage", label: t.serviceGarbageShort, prefill: t.prefillGarbage },
    { id: "electricity", label: t.serviceElectricityShort, prefill: t.prefillElectricity },
    { id: "road", label: t.serviceRoadShort, prefill: t.prefillRoad },
    { id: "water", label: t.serviceWaterShort, prefill: t.prefillWater },
    { id: "schemes", label: t.serviceSchemesShort, prefill: t.prefillSchemes },
    { id: "more", label: t.serviceMoreShort, prefill: t.prefillMore },
  ];
  const filterTabs: Array<{ id: FilterBucket; label: string }> = [
    { id: "all", label: t.filterAll },
    { id: "submitted", label: t.filterSubmitted },
    { id: "progress", label: t.filterProgress },
    { id: "resolved", label: t.filterResolved },
  ];

  const isListening = voiceState === "listening";
  const isProcessing = voiceState === "processing";
  const statusText = {
    listening: t.statusListening,
    processing: t.statusProcessing,
    speaking: t.statusSpeaking,
    idle: sessionEnded ? t.statusEnded : t.statusActive,
  }[voiceState];

  const lastAssistant = [...messages].reverse().find((m) => m.role === "assistant" && !m.isError);
  const followUps = (voiceState === "idle" && lastAssistant?.suggestedFollowUps) || [];

  const handleMic = () => {
    setBurst((n) => n + 1);
    onMicClick();
  };
  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const cleaned = inputValue.trim();
    if (cleaned && !isProcessing) onSendMessage(cleaned, false);
  };

  const mic = { voiceState, volumeLevel, label: t.tapToSpeakLine1, onClick: handleMic };

  return (
    <div className="garden-sky relative min-h-dvh text-[#12382B]">
      <Suspense fallback={null}>
        <TeaGardenScene
          voiceState={voiceState}
          volumeLevel={volumeLevel}
          anchorRef={anchorRef}
          burst={burst}
          onReady={() => setSceneReady(true)}
        />
      </Suspense>

      <div className="relative z-10 mx-auto flex min-h-dvh max-w-[1560px] flex-col px-4 pb-4 sm:px-6 lg:h-dvh lg:min-h-[640px]">
        <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-3">
          <div className="flex items-center gap-2.5">
            <BrandLogoMark />
            <span className="font-display text-xl font-bold leading-none">{t.brandName}</span>
          </div>
          <div className="flex items-center gap-2">
            <nav aria-label="Language" className="flex rounded-full bg-white p-1 shadow-sm">
              {LANGUAGE_OPTIONS.map((opt) => {
                const active = opt.code === language;
                return (
                  <button
                    key={opt.code}
                    type="button"
                    onClick={() => onLanguageChange(opt.code)}
                    aria-pressed={active}
                    className={`relative rounded-full px-3 py-1.5 text-[13px] font-bold transition-colors sm:px-4 ${
                      active ? "text-white" : "hover:bg-[#EAF5EC]"
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="gardenLanguage"
                        transition={SPRING}
                        className="absolute inset-0 rounded-full bg-[#1B7F4E]"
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
              className="flex h-10 w-10 items-center justify-center rounded-full bg-white shadow-sm"
            >
              <Palette className="h-[18px] w-[18px] text-[#1B7F4E]" />
            </motion.button>
          </div>
        </header>

        <main className="grid min-h-0 flex-1 grid-cols-1 gap-4 lg:grid-cols-[minmax(250px,0.82fr)_minmax(0,1.45fr)_minmax(280px,0.95fr)] lg:gap-5">
          {/* Gargee in her tea garden */}
          <section aria-label="Gargee" className="flex min-h-0 flex-col items-center text-center">
            <motion.div
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ ...SPRING, delay: 0.05 }}
              className="pt-2 lg:pt-4"
            >
              <h1 className="font-display text-[clamp(2rem,3vw,3rem)] font-bold leading-[1.05] text-balance">
                {t.heroLine1} {t.heroLine2Lead} {t.heroLine2Accent}
              </h1>
              <p className="mx-auto mt-1.5 max-w-[30ch] text-[15px] font-medium leading-snug text-balance">
                {t.heroSupport}
              </p>
            </motion.div>

            <button
              type="button"
              tabIndex={-1}
              aria-hidden="true"
              onClick={handleMic}
              disabled={isProcessing}
              className="my-3 flex min-h-0 w-full flex-1 cursor-pointer items-center justify-center max-lg:h-[300px] max-lg:flex-none"
            >
              <span ref={anchorRef} className="flex aspect-[2/3] h-full max-h-[430px] items-center">
                <img
                  src={MASCOT_URL}
                  alt=""
                  referrerPolicy="no-referrer"
                  className={`h-full w-full object-contain transition-opacity ${sceneReady ? "opacity-0" : ""}`}
                />
              </span>
            </button>

            <motion.div
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ ...SPRING, delay: 0.15 }}
              className="flex w-full max-w-[350px] items-center gap-4 rounded-[28px] bg-white p-3 text-left shadow-[0_16px_40px_-16px_rgba(18,56,43,0.4)]"
            >
              <MicOrb {...mic} size="lg" />
              <div className="min-w-0 flex-1" aria-live="polite">
                <p className="font-display text-xl font-bold leading-tight">
                  {voiceState === "idle" ? t.tapToSpeakLine1 : statusText}
                </p>
                {voiceState === "idle" ? (
                  <p className="mt-0.5 text-[13px] font-medium leading-snug text-[#4B6B5D]">
                    English, অসমীয়া, हिन्दी
                  </p>
                ) : (
                  <button
                    type="button"
                    onClick={onEndConversation}
                    className="mt-1.5 inline-flex items-center gap-1.5 text-[13px] font-bold text-[#B01B30] hover:underline"
                  >
                    <PhoneOff className="h-3.5 w-3.5" />
                    {t.endConversation}
                  </button>
                )}
              </div>
            </motion.div>
          </section>

          {/* Topics and conversation */}
          <div className="flex min-h-0 flex-col gap-3">
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-6 lg:max-xl:gap-1.5">
              {topics.map((topic, idx) => (
                <motion.button
                  key={topic.id}
                  type="button"
                  onClick={() => onSelectPrefill(topic.prefill)}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  whileHover={{ y: -5 }}
                  whileTap={{ scale: 0.94 }}
                  transition={{ ...SPRING, delay: idx * 0.04 }}
                  className="flex flex-col items-center gap-1 rounded-2xl bg-white py-2.5 text-[13px] font-bold lg:max-xl:text-xs lg:max-xl:tracking-tight shadow-[0_8px_22px_-14px_rgba(18,56,43,0.5)]"
                >
                  <span
                    className={`flex h-9 w-9 items-center justify-center rounded-xl ${getCategoryIconBg(topic.id)}`}
                  >
                    <ServiceIcon category={topic.id} sizeClass="h-5 w-5" />
                  </span>
                  <span className="max-w-full truncate">{topic.label}</span>
                </motion.button>
              ))}
            </div>

            <section
              aria-label="Guwahati Jan Sahayak Voice Assistant"
              className="flex min-h-[460px] flex-1 flex-col overflow-hidden rounded-[28px] bg-white shadow-[0_24px_60px_-28px_rgba(18,56,43,0.5)] max-lg:h-[70dvh] lg:min-h-0"
            >
              <div className="flex items-center gap-3 bg-[#1B7F4E] px-4 py-2.5 text-white">
                <Avatar />
                <p className="min-w-0 flex-1 truncate text-[15px] font-bold">{statusText}</p>
                <button
                  type="button"
                  onClick={onEndConversation}
                  aria-label={t.endConversation}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-[13px] font-bold text-[#B01B30] transition hover:bg-[#FFEDEF]"
                >
                  <PhoneOff className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">{t.endConversation}</span>
                </button>
              </div>

              <div
                ref={threadRef}
                className="garden-scroll flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto overscroll-contain bg-[#F4FAF3] px-4 py-4"
              >
                {messages.map((msg) => {
                  if (msg.role === "user") {
                    return (
                      <motion.div
                        key={msg.id}
                        initial={{ opacity: 0, scale: 0.85, y: 16 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        transition={SPRING}
                        className="max-w-[80%] origin-bottom-right self-end rounded-[20px] rounded-br-md bg-[#FFE29A] px-4 py-2.5 text-[15px] font-medium leading-snug"
                      >
                        {msg.text}
                        <span className="mt-1 flex items-center justify-end gap-1 text-xs text-[#6B5414]">
                          {msg.viaVoice && <AudioLines className="h-3 w-3" />}
                          {msg.timestamp}
                        </span>
                      </motion.div>
                    );
                  }

                  const speakingThis = speakingMessageId === msg.id;
                  return (
                    <motion.div
                      key={msg.id}
                      initial={{ opacity: 0, scale: 0.85, y: 16 }}
                      animate={{ opacity: 1, scale: 1, y: 0 }}
                      transition={SPRING}
                      className="flex max-w-[90%] origin-bottom-left items-end gap-2 self-start"
                    >
                      <Avatar />
                      <div
                        className={`min-w-0 rounded-[20px] rounded-bl-md border px-4 py-2.5 text-[15px] leading-snug ${
                          msg.isError
                            ? "border-[#F3B7BF] bg-[#FFF1F2] text-[#8E1527]"
                            : msg.intent === "emergency"
                              ? "border-[#F4B740] bg-[#FFF8E3]"
                              : "border-[#D9E8DC] bg-white"
                        }`}
                      >
                        <div className="flex items-start gap-3">
                          {msg.isError && <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />}
                          <p className="min-w-0 flex-1 font-medium">{msg.text}</p>
                          {!msg.isError && (
                            <button
                              type="button"
                              onClick={() => (speakingThis ? onStopSpeaking() : onReplayMessage(msg))}
                              aria-label={speakingThis ? t.stopAudio : t.replayAudio}
                              className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full transition ${
                                speakingThis
                                  ? "bg-[#1B7F4E] text-white"
                                  : "bg-[#EAF5EC] text-[#1B7F4E] hover:bg-[#D3EAD8]"
                              }`}
                            >
                              {speakingThis ? (
                                <VolumeX className="h-4 w-4" />
                              ) : (
                                <Volume2 className="h-4 w-4" />
                              )}
                            </button>
                          )}
                        </div>

                        {msg.intent === "emergency" && (
                          <div className="mt-2.5">
                            <p className="flex items-center gap-1.5 text-[13px] font-bold text-[#8A5A00]">
                              <PhoneCall className="h-3.5 w-3.5" />
                              {t.emergencyTitle}
                            </p>
                            <div className="mt-1.5 grid grid-cols-2 gap-1.5">
                              {EMERGENCY_NUMBERS.map((em) => (
                                <a
                                  key={em.number}
                                  href={`tel:${em.number}`}
                                  className="flex items-center justify-between gap-2 rounded-xl bg-white px-3 py-2 text-[13px] font-bold hover:bg-[#FFE9B0]"
                                >
                                  {em.label}
                                  <span className="tabular-nums text-[#B01B30]">{em.number}</span>
                                </a>
                              ))}
                            </div>
                          </div>
                        )}

                        {msg.needsOfficialVerification && !msg.isError && (
                          <p className="mt-2 flex items-start gap-1.5 text-[13px] text-[#4B6B5D]">
                            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                            {t.verifyNotice}
                          </p>
                        )}

                        {msg.trackingQueryId && (
                          <button
                            type="button"
                            onClick={() => onTrackComplaint(msg.trackingQueryId || "")}
                            className="mt-2 rounded-full bg-[#EAF5EC] px-3 py-1.5 text-[13px] font-bold text-[#1B7F4E] hover:bg-[#D3EAD8]"
                          >
                            {t.trackMyComplaint}: {msg.trackingQueryId}
                          </button>
                        )}

                        {msg.complaintCard && (
                          <ComplaintConfirmation
                            record={msg.complaintCard}
                            t={t}
                            onTrackComplaint={onTrackComplaint}
                          />
                        )}

                        {msg.isError && msg.retryPrompt && (
                          <button
                            type="button"
                            onClick={() => onSendMessage(msg.retryPrompt!, false)}
                            className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-[#D3263C] px-3.5 py-1.5 text-[13px] font-bold text-white hover:bg-[#B01B30]"
                          >
                            <RotateCcw className="h-3.5 w-3.5" />
                            {t.retryLabel}
                          </button>
                        )}
                      </div>
                    </motion.div>
                  );
                })}

                <AnimatePresence>
                  {isListening && (
                    <motion.p
                      key="interim"
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0 }}
                      className="max-w-[80%] self-end rounded-[20px] rounded-br-md border-2 border-dashed border-[#E9B949] bg-[#FFF8E3] px-4 py-2 text-[15px] font-medium"
                    >
                      {interimTranscript || t.statusListening}
                    </motion.p>
                  )}
                  {isProcessing && (
                    <motion.div
                      key="thinking"
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0 }}
                      className="flex items-end gap-2 self-start"
                    >
                      <Avatar />
                      <span className="flex gap-1.5 rounded-[20px] rounded-bl-md border border-[#D9E8DC] bg-white px-4 py-3.5">
                        {["#1B7F4E", "#F4B740", "#D3263C"].map((color, i) => (
                          <motion.span
                            key={color}
                            animate={{ y: [0, -6, 0] }}
                            transition={{ duration: 0.7, repeat: Infinity, delay: i * 0.12 }}
                            style={{ backgroundColor: color }}
                            className="h-2 w-2 rounded-full"
                          />
                        ))}
                      </span>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              <div className="border-t border-[#D9E8DC] px-3 pb-2.5 pt-2.5 sm:px-4">
                {followUps.length > 0 && (
                  <div className="mb-2.5 flex flex-wrap gap-2">
                    {followUps.map((prompt, idx) => (
                      <motion.button
                        key={prompt}
                        type="button"
                        onClick={() => onSendMessage(prompt, false)}
                        initial={{ opacity: 0, scale: 0.8 }}
                        animate={{ opacity: 1, scale: 1 }}
                        whileHover={{ y: -2 }}
                        transition={{ ...SPRING, delay: idx * 0.06 }}
                        className="rounded-full border border-[#B9D9C0] px-3 py-1.5 text-[13px] font-bold text-[#1B7F4E] hover:bg-[#EAF5EC]"
                      >
                        {prompt}
                      </motion.button>
                    ))}
                  </div>
                )}
                <div className="flex items-center gap-2">
                  <form
                    onSubmit={handleSubmit}
                    className="flex min-w-0 flex-1 items-center rounded-full border-2 border-[#CFE3D4] bg-white p-1 pl-4 transition-colors focus-within:border-[#1B7F4E]"
                  >
                    <input
                      ref={inputRef}
                      type="text"
                      value={inputValue}
                      onChange={(e) => onInputChange(e.target.value)}
                      placeholder={t.typePlaceholder}
                      aria-label={t.typePlaceholder}
                      className="h-9 min-w-0 flex-1 bg-transparent text-base placeholder-[#6B8578] focus:outline-none"
                    />
                    <motion.button
                      type="submit"
                      disabled={!inputValue.trim() || isProcessing}
                      whileTap={{ scale: 0.92 }}
                      className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full bg-[#1B7F4E] px-4 text-[13px] font-bold text-white transition-colors hover:bg-[#156540] disabled:cursor-not-allowed disabled:bg-[#A9C9B4]"
                    >
                      <Send className="h-4 w-4" />
                      {t.sendLabel}
                    </motion.button>
                  </form>
                  <span className="lg:hidden">
                    <MicOrb {...mic} size="sm" />
                  </span>
                </div>
                <p className="mt-2 text-center text-xs text-[#4B6B5D]">
                  {voiceSupported ? t.recordingNote : t.voiceUnavailable}
                </p>
              </div>
            </section>
          </div>

          {/* Registered complaints */}
          <motion.div
            ref={rightPanelRef}
            initial={{ opacity: 0, x: 30 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ ...SPRING, delay: 0.1 }}
            className="flex min-h-0 flex-col max-lg:h-[640px]"
          >
            <section
              aria-label={t.complaintsHeading}
              className="flex min-h-0 flex-1 flex-col rounded-[28px] bg-white shadow-[0_24px_60px_-28px_rgba(18,56,43,0.5)]"
            >
              <div className="px-4 pt-4">
                <h2 className="font-display text-2xl font-bold leading-tight">{t.complaintsHeading}</h2>
                <label className="relative mt-3 block">
                  <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#4B6B5D]" />
                  <input
                    type="search"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder={t.complaintsSearchPlaceholder}
                    aria-label={t.complaintsSearchPlaceholder}
                    className="h-10 w-full rounded-full bg-[#F0F7F1] pl-10 pr-4 text-sm placeholder-[#5C7768] focus:bg-white focus:outline-2 focus:outline-[#1B7F4E]"
                  />
                </label>
                <div className="mt-3 grid grid-cols-4 gap-1">
                  {filterTabs.map((tab) => {
                    const active = filter === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setFilter(tab.id)}
                        aria-pressed={active}
                        className="relative min-w-0 rounded-2xl py-1.5 text-center"
                      >
                        {active && (
                          <motion.span
                            layoutId="gardenFilter"
                            transition={SPRING}
                            className="absolute inset-0 rounded-2xl bg-[#FFE29A]"
                          />
                        )}
                        <span className="relative block font-display text-xl font-bold leading-none tabular-nums">
                          {counts[tab.id]}
                        </span>
                        <span className="relative block truncate text-xs font-semibold lg:max-xl:text-[11px] lg:max-xl:tracking-tight">{tab.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="garden-scroll mt-2 min-h-0 flex-1 space-y-2.5 overflow-y-auto overscroll-contain px-4 py-2">
                <AnimatePresence mode="popLayout" initial={false}>
                  {filtered.map((item) => (
                    <motion.button
                      key={item.id}
                      id={`complaint-${item.id}`}
                      layout
                      initial={{ opacity: 0, scale: 0.85 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.85 }}
                      whileHover={{ y: -3 }}
                      whileTap={{ scale: 0.98 }}
                      transition={SPRING}
                      type="button"
                      onClick={() => onSelectComplaintId(item.id)}
                      aria-haspopup="dialog"
                      className={`block w-full rounded-2xl border-2 p-3 text-left ${
                        highlightedComplaintId === item.id
                          ? "border-[#F4B740] bg-[#FFF8E3]"
                          : "border-[#E3EFE6] bg-white hover:border-[#9FCFAC]"
                      }`}
                    >
                      <span className="flex items-center gap-3">
                        <span
                          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${getCategoryIconBg(item.category)}`}
                        >
                          <ServiceIcon category={item.category} sizeClass="h-6 w-6" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[15px] font-bold">{item.category}</span>
                          <span className="block truncate text-[13px] font-semibold tabular-nums text-[#1B7F4E]">
                            {item.id}
                          </span>
                        </span>
                        <ChevronRight className="h-4 w-4 shrink-0 text-[#4B6B5D] lg:max-xl:hidden" />
                      </span>
                      <StatusSteps record={item} />
                      <span className="mt-2 flex items-center justify-between gap-3 text-[13px] text-[#4B6B5D]">
                        <span className="flex min-w-0 items-center gap-1">
                          <MapPin className="h-3.5 w-3.5 shrink-0" />
                          <span className="truncate">{item.location}</span>
                        </span>
                        <span className="shrink-0 font-bold text-[#12382B]">{item.status}</span>
                      </span>
                    </motion.button>
                  ))}
                </AnimatePresence>
                {filtered.length === 0 && (
                  <p className="px-4 py-10 text-center text-sm text-[#4B6B5D]">{t.noComplaintsMatch}</p>
                )}
              </div>

              <p className="flex items-start gap-1.5 border-t border-[#D9E8DC] px-4 py-2.5 text-xs leading-snug text-[#4B6B5D]">
                <ShieldAlert className="mt-px h-3.5 w-3.5 shrink-0 text-[#B8800B]" />
                {t.complaintFootNote}
              </p>
            </section>
          </motion.div>
        </main>
      </div>
    </div>
  );
}
