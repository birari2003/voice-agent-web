import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  AudioLines,
  CheckCircle2,
  ChevronDown,
  Clock,
  FileText,
  Globe,
  Info,
  MapPin,
  MessageSquare,
  Mic,
  PhoneCall,
  PhoneOff,
  RotateCcw,
  Search,
  Send,
  ShieldAlert,
  Sparkles,
  Square,
  Trash2,
  User,
  Volume2,
  VolumeX,
} from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import { EMERGENCY_NUMBERS } from "../data/demoData";
import { LANGUAGE_OPTIONS, TranslationBundle } from "../data/translations";
import { ChatMessageItem, ComplaintRecord, LanguageCode, VoiceState } from "../types";
import { ComplaintConfirmation } from "./ComplaintConfirmation";
import { BrandLogoMark } from "./Header";
import { ServiceIcon } from "./ServiceIcon";

type FilterBucket = "all" | "submitted" | "progress" | "resolved";

interface HeritageLayoutProps {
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
  selectedComplaintId: string;
  highlightedComplaintId: string;
  onSelectComplaintId: (id: string) => void;
  onTrackComplaint: (id: string) => void;
  onFollowUpComplaint: (record: ComplaintRecord) => void;
  onDeleteDemo: (id: string) => void;
  t: TranslationBundle;
  inputRef: React.RefObject<HTMLInputElement | null>;
  rightPanelRef: React.RefObject<HTMLDivElement | null>;
}

const AURORA_BARS = [
  0.22, 0.36, 0.52, 0.32, 0.62, 0.78, 0.48, 0.88, 0.66, 0.96,
  0.76, 0.54, 0.92, 1, 0.82, 0.68, 0.94, 0.72, 0.5, 0.86,
  0.64, 0.42, 0.74, 0.58, 0.38, 0.52, 0.34, 0.26, 0.44, 0.3,
  0.48, 0.32, 0.24, 0.36,
];

function getBucket(status: ComplaintRecord["status"]): Exclude<FilterBucket, "all"> {
  if (status === "Resolved (Demo)") return "resolved";
  if (status === "Demo Submitted") return "submitted";
  return "progress";
}

function getNeonRail(status: ComplaintRecord["status"]): string {
  if (status === "Resolved (Demo)") return "border-l-[#2DD4BF]";
  if (status === "Demo Submitted") return "border-l-[#38BDF8]";
  return "border-l-[#F59E0B]";
}

function getStatusAccent(status: ComplaintRecord["status"]): string {
  if (status === "Resolved (Demo)") return "text-[#2DD4BF]";
  if (status === "Demo Submitted") return "text-[#38BDF8]";
  return "text-[#FBBF24]";
}

function getShortcutGlow(id: string): string {
  switch (id) {
    case "garbage":
      return "from-[#10B981]/30 to-[#065F46]/40 text-[#6EE7B7] border-[#10B981]/35";
    case "electricity":
      return "from-[#F59E0B]/30 to-[#B45309]/40 text-[#FCD34D] border-[#F59E0B]/35";
    case "road":
      return "from-[#38BDF8]/30 to-[#1D4ED8]/40 text-[#7DD3FC] border-[#38BDF8]/35";
    case "water":
      return "from-[#2DD4BF]/30 to-[#0F766E]/40 text-[#5EEAD4] border-[#2DD4BF]/35";
    case "schemes":
      return "from-[#F43F5E]/30 to-[#9F1239]/40 text-[#FDA4AF] border-[#F43F5E]/35";
    default:
      return "from-[#A78BFA]/30 to-[#5B21B6]/40 text-[#DDD6FE] border-[#A78BFA]/35";
  }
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
  selectedComplaintId,
  highlightedComplaintId,
  onSelectComplaintId,
  onTrackComplaint,
  onFollowUpComplaint,
  onDeleteDemo,
  t,
  inputRef,
  rightPanelRef,
}: HeritageLayoutProps) {
  const [filter, setFilter] = useState<FilterBucket>("all");
  const [query, setQuery] = useState("");
  const scrollEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    scrollEndRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, interimTranscript, voiceState]);

  const counts = useMemo(() => {
    const out = { all: complaints.length, submitted: 0, progress: 0, resolved: 0 };
    for (const c of complaints) out[getBucket(c.status)] += 1;
    return out;
  }, [complaints]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return complaints.filter((item) => {
      const bucketOk = filter === "all" || getBucket(item.status) === filter;
      const textOk =
        !q ||
        item.id.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        item.location.toLowerCase().includes(q) ||
        item.district.toLowerCase().includes(q) ||
        item.summary.toLowerCase().includes(q);
      return bucketOk && textOk;
    });
  }, [complaints, filter, query]);

  const shortcuts = [
    { id: "garbage", label: t.serviceGarbageShort, prefill: t.prefillGarbage },
    { id: "electricity", label: t.serviceElectricityShort, prefill: t.prefillElectricity },
    { id: "road", label: t.serviceRoadShort, prefill: t.prefillRoad },
    { id: "water", label: t.serviceWaterShort, prefill: t.prefillWater },
    { id: "schemes", label: t.serviceSchemesShort, prefill: t.prefillSchemes },
    { id: "more", label: t.serviceMoreShort, prefill: t.prefillMore },
  ];

  const filterTabs: Array<{ id: FilterBucket; label: string; count: number }> = [
    { id: "all", label: t.filterAll, count: counts.all },
    { id: "submitted", label: t.filterSubmitted, count: counts.submitted },
    { id: "progress", label: t.filterProgress, count: counts.progress },
    { id: "resolved", label: t.filterResolved, count: counts.resolved },
  ];

  const isListening = voiceState === "listening";
  const isSpeaking = voiceState === "speaking";
  const isProcessing = voiceState === "processing";

  const statusText = isListening
    ? t.statusListening
    : isProcessing
      ? t.statusProcessing
      : isSpeaking
        ? t.statusSpeaking
        : sessionEnded
          ? t.statusEnded
          : t.statusActive;

  const lastAssistant = [...messages].reverse().find((m) => m.role === "assistant" && !m.isError);
  const followUps =
    voiceState === "idle" && lastAssistant?.suggestedFollowUps?.length
      ? lastAssistant.suggestedFollowUps
      : [];

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const cleaned = inputValue.trim();
    if (!cleaned || isProcessing) return;
    onSendMessage(cleaned, false);
  };

  return (
    <div className="aurora-canvas relative flex min-h-screen w-full flex-col overflow-x-clip text-[#F8FAFC]">
      {/* Moody Twilight Brahmaputra Backdrop + Drifting Aurora Light Blooms */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
        <img
          src="/assets/aistudio/Assam_River_Valley_Panorama_74313250.png"
          alt=""
          referrerPolicy="no-referrer"
          className="h-full w-full scale-105 object-cover object-[50%_55%] opacity-[0.14] mix-blend-luminosity"
        />
        <div className="aurora-grid absolute inset-0" />
        <div className="animate-aurora-float absolute -left-24 -top-24 h-[420px] w-[420px] rounded-full bg-[#F59E0B]/16 blur-[110px]" />
        <div className="animate-aurora-float-slow absolute -right-20 top-12 h-[440px] w-[440px] rounded-full bg-[#14B8A6]/18 blur-[115px]" />
        <div className="animate-aurora-float absolute bottom-[-120px] left-[38%] h-[380px] w-[380px] rounded-full bg-[#E11D48]/14 blur-[110px]" />
      </div>

      {/* 1. FLOATING MIDNIGHT GLASS MASTHEAD */}
      <motion.header
        initial={{ opacity: 0, y: -14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
        className="relative z-40 w-full px-4 pt-3 sm:px-6 lg:px-8"
      >
        <div className="obsidian-panel mx-auto flex max-w-[1480px] flex-wrap items-center justify-between gap-3 rounded-2xl px-4 py-2.5 sm:px-5">
          {/* Glowing Brand Mark */}
          <div className="flex shrink-0 items-center gap-3">
            <div className="relative flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-[#F59E0B]/25 via-[#14B8A6]/20 to-[#E11D48]/25 ring-1 ring-white/15">
              <BrandLogoMark />
            </div>
            <div className="leading-tight">
              <span className="block whitespace-nowrap text-base font-extrabold tracking-tight text-white sm:text-[17px]">
                {t.brandName}
              </span>
              <span className="block whitespace-nowrap bg-gradient-to-r from-[#FCD34D] via-[#FB7185] to-[#5EEAD4] bg-clip-text text-[10.5px] font-bold tracking-wider text-transparent">
                {t.heroSubtitle}
              </span>
            </div>
          </div>

          {/* Right: Sliding Language Pill + Glowing Theme Switch */}
          <div className="flex shrink-0 items-center gap-2.5">
            <nav
              aria-label="Language Selector"
              className="flex items-center gap-0.5 rounded-xl border border-white/10 bg-[#070B14]/70 p-1"
            >
              <Globe className="ml-2 mr-1 hidden h-3.5 w-3.5 text-[#FBBF24] sm:block" aria-hidden="true" />
              {LANGUAGE_OPTIONS.map((opt) => {
                const active = opt.code === language;
                return (
                  <button
                    key={opt.code}
                    type="button"
                    onClick={() => onLanguageChange(opt.code)}
                    aria-pressed={active}
                    className={`relative shrink-0 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-xs font-bold transition-colors sm:px-3.5 sm:text-[12.5px] ${
                      active ? "text-[#070B14]" : "text-slate-300 hover:text-white"
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="auroraLangPill"
                        transition={{ type: "spring", stiffness: 480, damping: 34 }}
                        className="absolute inset-0 rounded-lg bg-gradient-to-r from-[#FDE68A] via-[#FBBF24] to-[#FB923C] shadow-[0_0_16px_rgba(251,191,36,0.45)]"
                      />
                    )}
                    <span className="relative z-10">{opt.native}</span>
                  </button>
                );
              })}
            </nav>

            <button
              type="button"
              onClick={onToggleTheme}
              aria-label="Switch back to Sky Glass theme and layout"
              title="Switch back to Sky Glass theme & layout"
              className="group relative inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap overflow-hidden rounded-xl border border-[#FBBF24]/50 bg-gradient-to-r from-[#F59E0B]/20 via-[#E11D48]/20 to-[#14B8A6]/20 px-3.5 py-2 text-xs font-bold text-[#FEF3C7] shadow-[0_0_18px_-4px_rgba(245,158,11,0.45)] transition hover:border-[#FDE68A] hover:brightness-125"
            >
              <Sparkles className="h-3.5 w-3.5 text-[#FCD34D] transition-transform duration-300 group-hover:rotate-12" aria-hidden="true" />
              <span className="hidden sm:inline">Theme</span>
            </button>
          </div>
        </div>
      </motion.header>

      {/* 2. SPOTLIGHT HERO + HOLOGRAPHIC MASCOT + LIVE BENTO TELEMETRY */}
      <section className="relative z-20 mx-auto w-full max-w-[1480px] px-4 pt-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 items-center gap-4 lg:grid-cols-12">
          {/* Left: Dramatic Headline + Holographic Mascot Spotlight */}
          <motion.div
            initial={{ opacity: 0, x: -16 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ type: "spring", stiffness: 260, damping: 24, delay: 0.05 }}
            className="obsidian-panel relative flex items-center gap-4 overflow-hidden rounded-2xl px-5 py-3.5 lg:col-span-7"
          >
            {/* Subtle diagonal shimmer beam */}
            <div
              aria-hidden="true"
              className="animate-beam-slide absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-[#F59E0B] via-[#FB7185] via-55% to-[#2DD4BF]"
            />

            {/* Luminous Mascot Spotlight Arch */}
            <div className="relative flex h-[92px] w-[92px] shrink-0 items-end justify-center overflow-hidden rounded-2xl border border-[#FBBF24]/30 bg-gradient-to-b from-[#1E293B] via-[#0F172A] to-[#070B14] shadow-[0_0_28px_-6px_rgba(245,158,11,0.45)] sm:h-[104px] sm:w-[104px]">
              <span
                aria-hidden="true"
                className="animate-ring-breathe pointer-events-none absolute inset-1.5 rounded-xl border border-[#2DD4BF]/35"
              />
              <div
                aria-hidden="true"
                className={`pointer-events-none absolute bottom-2 h-16 w-16 rounded-full blur-xl transition-colors duration-500 ${
                  isListening
                    ? "bg-[#FB7185]/60"
                    : isSpeaking
                      ? "bg-[#FBBF24]/60"
                      : "bg-[#2DD4BF]/45"
                }`}
              />
              <img
                src="/assets/aistudio/Friendly_Assamese_Robot_Mascot_f96ec44e.png"
                alt="Assam Jan Sahayak assistant"
                referrerPolicy="no-referrer"
                className={`relative z-10 h-[96%] w-[96%] object-contain object-bottom drop-shadow-[0_6px_14px_rgba(0,0,0,0.6)] ${
                  isSpeaking ? "animate-float-speaking" : "animate-float-soft"
                }`}
              />
            </div>

            <div className="min-w-0 flex-1">
              <h1 className="text-[clamp(1.45rem,2.45vw,2.2rem)] font-extrabold italic leading-[1.06] tracking-[-0.03em] text-white">
                <span>{t.heroLine1} </span>
                <span className="whitespace-nowrap">
                  <span className="inline-block bg-gradient-to-r from-[#FDE68A] via-[#FB7185] to-[#2DD4BF] bg-clip-text pr-3 text-transparent">
                    {t.heroLine2Lead} {t.heroLine2Accent}
                  </span>
                </span>
              </h1>
              <p className="mt-1.5 text-xs font-medium text-slate-300 sm:text-[13.5px]">
                {t.heroSupport}
              </p>
              <p className="mt-1.5 inline-flex items-center gap-1.5 text-[11px] font-semibold italic text-[#FCD34D]">
                <Sparkles className="h-3 w-3 shrink-0" aria-hidden="true" />
                <span className="truncate">
                  {isListening
                    ? t.statusListening
                    : isProcessing
                      ? t.statusProcessing
                      : isSpeaking
                        ? t.statusSpeaking
                        : t.mascotBubble}
                </span>
              </p>
            </div>
          </motion.div>

          {/* Right: 4 Animated Live Bento Telemetry Cards */}
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:col-span-5">
            {[
              { label: t.filterAll, val: counts.all, accent: "from-[#FBBF24] to-[#FB923C]", num: "text-[#FEF3C7]" },
              { label: t.filterSubmitted, val: counts.submitted, accent: "from-[#38BDF8] to-[#6366F1]", num: "text-[#BAE6FD]" },
              { label: t.filterProgress, val: counts.progress, accent: "from-[#FB7185] to-[#F59E0B]", num: "text-[#FECDD3]" },
              { label: t.filterResolved, val: counts.resolved, accent: "from-[#2DD4BF] to-[#10B981]", num: "text-[#99F6E4]" },
            ].map((stat, idx) => (
              <motion.div
                key={stat.label}
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ type: "spring", stiffness: 300, damping: 24, delay: 0.1 + idx * 0.05 }}
                className="obsidian-panel relative overflow-hidden rounded-2xl px-3.5 py-3 text-center transition-transform duration-200 hover:-translate-y-0.5"
              >
                <span
                  aria-hidden="true"
                  className={`absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r ${stat.accent}`}
                />
                <p className={`text-2xl font-extrabold leading-none tabular-nums ${stat.num}`}>
                  {stat.val}
                </p>
                <p className="mt-1.5 truncate text-[10.5px] font-bold uppercase tracking-wider text-slate-400">
                  {stat.label}
                </p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* 3. GLOWING QUICK-ASK SERVICE DOCK */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, delay: 0.16 }}
        className="relative z-20 mx-auto mt-3.5 w-full max-w-[1480px] px-4 sm:px-6 lg:px-8"
      >
        <div className="obsidian-panel flex items-center gap-2 overflow-x-auto rounded-2xl px-3 py-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          <span className="shrink-0 whitespace-nowrap pl-1 pr-1 text-[11px] font-extrabold uppercase tracking-wider text-[#FBBF24]">
            {t.quickHeadingShort}
          </span>
          {shortcuts.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectPrefill(item.prefill)}
              className="group flex shrink-0 items-center gap-2 whitespace-nowrap rounded-xl border border-white/10 bg-white/[0.04] py-1.5 pl-1.5 pr-3.5 text-xs font-bold text-slate-200 transition duration-150 hover:-translate-y-0.5 hover:border-[#FBBF24]/50 hover:bg-white/[0.09] hover:text-white"
            >
              <span
                className={`flex h-6 w-6 items-center justify-center rounded-lg border bg-gradient-to-br transition-transform duration-150 group-hover:scale-110 ${getShortcutGlow(item.id)}`}
              >
                <ServiceIcon category={item.id} sizeClass="h-3.5 w-3.5" />
              </span>
              <span>{item.label}</span>
            </button>
          ))}
        </div>
      </motion.div>

      {/* 4. FLIPPED MIDNIGHT BENTO WORKSPACE: LEFT = Voice & AI Command Stage, RIGHT = Complaints Vault */}
      <main className="relative z-20 mx-auto flex w-full max-w-[1480px] flex-1 flex-col px-4 py-4 sm:px-6 lg:px-8">
        <div className="grid flex-1 grid-cols-1 items-stretch gap-5 lg:grid-cols-12">
          {/* RIGHT: COMPLAINTS VAULT (lg:col-span-4) */}
          <motion.div
            ref={rightPanelRef}
            initial={{ opacity: 0, x: 18 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ type: "spring", stiffness: 250, damping: 26, delay: 0.18 }}
            className="order-2 flex flex-col lg:col-span-4"
          >
            <section
              aria-label={t.complaintsHeading}
              className="obsidian-panel flex h-full max-h-[630px] flex-col overflow-hidden rounded-2xl"
            >
              {/* Header */}
              <div className="flex items-center justify-between gap-2 border-b border-white/10 px-4 py-3.5">
                <div>
                  <h2 className="text-[15px] font-extrabold tracking-tight text-white">
                    {t.complaintsHeading}
                  </h2>
                  <p className="text-[11px] font-medium text-slate-400">
                    {counts.all} {t.complaintsSub.toLowerCase()}
                  </p>
                </div>
                <span className="text-[11px] font-extrabold tabular-nums text-[#2DD4BF]">
                  {counts.resolved}/{counts.all} {t.filterResolved}
                </span>
              </div>

              {/* Recessed Search + Sliding layoutId Filter Track */}
              <div className="border-b border-white/10 px-3.5 pb-3 pt-3">
                <div className="relative">
                  <Search
                    className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
                    aria-hidden="true"
                  />
                  <input
                    type="text"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder={t.complaintsSearchPlaceholder}
                    className="h-9 w-full rounded-xl border border-white/10 bg-[#070B14]/70 pl-9 pr-3 text-xs font-medium text-white placeholder-slate-500 transition focus:border-[#FBBF24]/60 focus:outline-none"
                  />
                </div>

                <div className="mt-2.5 flex items-center gap-0.5 overflow-x-auto rounded-xl bg-[#070B14]/70 p-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                  {filterTabs.map((tab) => {
                    const active = filter === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setFilter(tab.id)}
                        className={`relative flex-1 shrink-0 whitespace-nowrap rounded-lg px-2 py-1.5 text-[10.5px] font-bold transition-colors ${
                          active ? "text-[#070B14]" : "text-slate-400 hover:text-white"
                        }`}
                      >
                        {active && (
                          <motion.span
                            layoutId="auroraFilterPill"
                            transition={{ type: "spring", stiffness: 460, damping: 34 }}
                            className="absolute inset-0 rounded-lg bg-gradient-to-r from-[#FDE68A] to-[#F59E0B] shadow-[0_0_12px_rgba(245,158,11,0.35)]"
                          />
                        )}
                        <span className="relative z-10">
                          {tab.label} <span className="tabular-nums opacity-75">{tab.count}</span>
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Glowing Cards List */}
              <div className="obsidian-scroll flex-1 space-y-2.5 overflow-y-auto p-3">
                {filtered.length === 0 ? (
                  <div className="obsidian-card flex flex-col items-center justify-center rounded-xl border-dashed px-4 py-10 text-center">
                    <FileText className="h-6 w-6 text-slate-500" />
                    <p className="mt-2 text-xs font-semibold text-slate-400">
                      {t.noComplaintsMatch}
                    </p>
                  </div>
                ) : (
                  filtered.map((item) => {
                    const expanded = selectedComplaintId === item.id;
                    const isHighlighted = highlightedComplaintId === item.id;
                    return (
                      <motion.div
                        key={item.id}
                        layout="position"
                        className={`obsidian-card overflow-hidden rounded-xl border-l-[3px] transition ${getNeonRail(item.status)} ${
                          isHighlighted
                            ? "ring-1 ring-[#2DD4BF] shadow-[0_0_20px_-6px_rgba(45,212,191,0.5)]"
                            : expanded
                              ? "border-white/20"
                              : "hover:border-white/20"
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => onSelectComplaintId(expanded ? "" : item.id)}
                          aria-expanded={expanded}
                          className="flex w-full items-start justify-between gap-2.5 p-3 text-left"
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2">
                              <span className="truncate text-xs font-extrabold tabular-nums text-[#FDE68A]">
                                {item.id}
                              </span>
                              <span className={`shrink-0 text-[10px] font-bold ${getStatusAccent(item.status)}`}>
                                {item.status}
                              </span>
                            </div>
                            <p className="mt-0.5 truncate text-[13px] font-bold text-white">
                              {item.category}
                            </p>
                            <p className="mt-0.5 flex items-center gap-1 truncate text-[11px] text-slate-400">
                              <MapPin className="h-3 w-3 shrink-0 text-[#FB7185]" />
                              <span className="truncate">
                                {item.location}
                                {item.district ? `, ${item.district}` : ""}
                              </span>
                            </p>
                          </div>
                          <ChevronDown
                            className={`mt-1 h-4 w-4 shrink-0 text-slate-400 transition-transform ${
                              expanded ? "rotate-180 text-[#FBBF24]" : ""
                            }`}
                          />
                        </button>

                        <AnimatePresence initial={false}>
                          {expanded && (
                            <motion.div
                              initial={{ opacity: 0, height: 0 }}
                              animate={{ opacity: 1, height: "auto" }}
                              exit={{ opacity: 0, height: 0 }}
                              transition={{ duration: 0.22, ease: "easeOut" }}
                              className="overflow-hidden border-t border-white/10 bg-[#070B14]/55"
                            >
                              <div className="px-3.5 pb-3 pt-2.5">
                                <p className="text-[11.5px] leading-relaxed text-slate-300">
                                  {item.summary}
                                </p>
                                <ol className="mt-2.5 space-y-2">
                                  {item.timeline.map((step, idx) => (
                                    <li key={step.label} className="relative flex gap-2">
                                      {idx < item.timeline.length - 1 && (
                                        <span
                                          aria-hidden="true"
                                          className={`absolute left-[8px] top-4 h-[calc(100%-2px)] w-[1.5px] ${
                                            step.completed ? "bg-[#2DD4BF]/55" : "bg-white/10"
                                          }`}
                                        />
                                      )}
                                      <span
                                        className={`relative z-10 mt-0.5 flex h-[17px] w-[17px] shrink-0 items-center justify-center rounded-full ${
                                          step.completed
                                            ? "bg-[#14B8A6] text-[#070B14] shadow-[0_0_8px_rgba(45,212,191,0.5)]"
                                            : "border border-white/20 bg-[#0F172A] text-slate-500"
                                        }`}
                                      >
                                        {step.completed ? (
                                          <CheckCircle2 className="h-2.5 w-2.5" />
                                        ) : (
                                          <Clock className="h-2.5 w-2.5" />
                                        )}
                                      </span>
                                      <div className="min-w-0 flex-1">
                                        <div className="flex items-baseline justify-between gap-2">
                                          <span className={`text-[11px] font-bold ${step.completed ? "text-white" : "text-slate-500"}`}>
                                            {step.label}
                                          </span>
                                          <span className="shrink-0 text-[10px] tabular-nums text-slate-500">
                                            {step.date}
                                          </span>
                                        </div>
                                        {step.note && (
                                          <p className="text-[10.5px] text-slate-400">{step.note}</p>
                                        )}
                                      </div>
                                    </li>
                                  ))}
                                </ol>
                                <div className="mt-2.5 flex items-center justify-between gap-2">
                                  <button
                                    type="button"
                                    onClick={() => onFollowUpComplaint(item)}
                                    className="inline-flex items-center gap-1 rounded-lg bg-gradient-to-r from-[#F59E0B] to-[#FB7185] px-2.5 py-1 text-[11px] font-bold text-[#070B14] transition hover:brightness-110"
                                  >
                                    <MessageSquare className="h-3 w-3" />
                                    <span>{t.followUpInChat}</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => onDeleteDemo(item.id)}
                                    className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold text-slate-400 transition hover:bg-rose-500/15 hover:text-rose-300"
                                  >
                                    <Trash2 className="h-3 w-3" />
                                    <span>{t.removeDemo}</span>
                                  </button>
                                </div>
                              </div>
                            </motion.div>
                          )}
                        </AnimatePresence>
                      </motion.div>
                    );
                  })
                )}
              </div>

              <p className="flex items-start gap-1.5 border-t border-white/10 bg-[#070B14]/45 px-3.5 py-2 text-[10.5px] leading-snug text-slate-400">
                <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#FBBF24]" />
                <span>{t.complaintFootNote}</span>
              </p>
            </section>
          </motion.div>

          {/* LEFT: SHOWSTOPPER VOICE & AI COMMAND STAGE (lg:col-span-8) */}
          <motion.div
            initial={{ opacity: 0, x: -18 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ type: "spring", stiffness: 250, damping: 26, delay: 0.22 }}
            className="order-1 flex min-h-0 flex-col lg:col-span-8"
          >
            <section
              aria-label="Assam Jan Sahayak Voice Assistant"
              className="obsidian-panel relative flex h-full max-h-[630px] flex-1 flex-col overflow-hidden rounded-2xl"
            >
              {/* Flowing Luminous Top Energy Beam */}
              <div
                aria-hidden="true"
                className="animate-beam-slide h-[3px] w-full bg-gradient-to-r from-[#2DD4BF] via-[#FBBF24] via-55% to-[#FB7185]"
              />

              {/* Status Bar */}
              <div className="flex items-center justify-between gap-3 border-b border-white/10 bg-white/[0.02] px-4 py-2.5 sm:px-5">
                <div className="flex min-w-0 items-center gap-2.5">
                  <span className="relative flex h-2.5 w-2.5 shrink-0">
                    <span
                      aria-hidden="true"
                      className={`animate-ring-ripple absolute inline-flex h-full w-full rounded-full ${
                        isListening ? "bg-[#FB7185]" : isProcessing ? "bg-[#FBBF24]" : "bg-[#2DD4BF]"
                      }`}
                    />
                    <span
                      className={`relative inline-flex h-2.5 w-2.5 rounded-full ${
                        isListening ? "bg-[#FB7185]" : isProcessing ? "bg-[#FBBF24]" : "bg-[#2DD4BF]"
                      }`}
                    />
                  </span>
                  <AudioLines className="h-4 w-4 shrink-0 text-[#FBBF24]" />
                  <span className="truncate text-xs font-bold tracking-wide text-white sm:text-[13px]">
                    {statusText}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={onEndConversation}
                  className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-rose-400/35 bg-rose-500/15 px-3 py-1 text-[11px] font-bold text-rose-200 transition hover:bg-rose-500/30 hover:text-white"
                >
                  <PhoneOff className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">{t.endConversation}</span>
                </button>
              </div>

              {/* Generous Full-Width Transcript Stream */}
              <div className="obsidian-scroll flex min-h-[360px] flex-1 flex-col gap-3 overflow-y-auto px-4 py-4 sm:px-6">
                {messages.map((msg) => {
                  const isUser = msg.role === "user";
                  if (isUser) {
                    return (
                      <motion.div
                        key={msg.id}
                        initial={{ opacity: 0, y: 10, x: 10 }}
                        animate={{ opacity: 1, y: 0, x: 0 }}
                        transition={{ type: "spring", stiffness: 320, damping: 28 }}
                        className="flex items-start justify-end gap-2.5"
                      >
                        <div className="max-w-[78%] rounded-2xl rounded-tr-xs border border-[#FBBF24]/30 bg-gradient-to-br from-[#F59E0B]/20 via-[#FB7185]/14 to-[#1E293B]/70 px-4 py-2.5 text-[13.5px] font-semibold leading-snug text-white shadow-[0_6px_18px_-8px_rgba(245,158,11,0.3)]">
                          <p>{msg.text}</p>
                          <div className="mt-1 flex items-center justify-end gap-1.5 text-[10px] text-[#FDE68A]/75">
                            {msg.viaVoice && <AudioLines className="h-3 w-3" />}
                            <span>{msg.timestamp}</span>
                          </div>
                        </div>
                        <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#F59E0B] to-[#E11D48] text-[#070B14] shadow-[0_0_12px_rgba(245,158,11,0.4)]">
                          <User className="h-4 w-4" />
                        </span>
                      </motion.div>
                    );
                  }

                  const speakingThis = speakingMessageId === msg.id;
                  return (
                    <motion.div
                      key={msg.id}
                      initial={{ opacity: 0, y: 10, x: -10 }}
                      animate={{ opacity: 1, y: 0, x: 0 }}
                      transition={{ type: "spring", stiffness: 300, damping: 26 }}
                      className="flex items-start justify-start gap-2.5"
                    >
                      <span className="mt-0.5 h-9 w-9 shrink-0 overflow-hidden rounded-xl border border-[#2DD4BF]/40 bg-gradient-to-br from-[#0F766E] to-[#0F172A] shadow-[0_0_16px_-4px_rgba(45,212,191,0.5)]">
                        <img
                          src="/assets/aistudio/Friendly_Assamese_Robot_Mascot_f96ec44e.png"
                          alt="Assam Sahayak"
                          referrerPolicy="no-referrer"
                          className="h-full w-full scale-125 object-cover object-top"
                        />
                      </span>
                      <div
                        className={`obsidian-card relative max-w-[82%] overflow-hidden rounded-2xl border-l-[3px] px-4 py-2.5 text-[13.5px] leading-relaxed ${
                          msg.isError
                            ? "border-rose-400/40 border-l-rose-500 text-rose-200"
                            : msg.intent === "emergency"
                              ? "border-amber-400/40 border-l-amber-400 text-white"
                              : "border-l-[#2DD4BF] text-slate-100"
                        }`}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0 flex-1">
                            {msg.isError ? (
                              <p className="flex items-start gap-2 font-medium">
                                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
                                <span>{msg.text}</span>
                              </p>
                            ) : (
                              <p className="font-medium">{msg.text}</p>
                            )}
                          </div>
                          {!msg.isError && (
                            <button
                              type="button"
                              onClick={() => (speakingThis ? onStopSpeaking() : onReplayMessage(msg))}
                              aria-label={speakingThis ? t.stopAudio : t.replayAudio}
                              className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border transition ${
                                speakingThis
                                  ? "border-[#2DD4BF] bg-[#2DD4BF] text-[#070B14] shadow-[0_0_12px_rgba(45,212,191,0.5)]"
                                  : "border-white/15 bg-white/5 text-slate-300 hover:border-[#FBBF24]/50 hover:text-[#FDE68A]"
                              }`}
                            >
                              {speakingThis ? (
                                <VolumeX className="h-3.5 w-3.5" />
                              ) : (
                                <Volume2 className="h-3.5 w-3.5" />
                              )}
                            </button>
                          )}
                        </div>

                        {msg.intent === "emergency" && (
                          <div className="mt-2.5 rounded-xl border border-amber-400/35 bg-[#070B14]/70 p-2.5">
                            <p className="flex items-center gap-1.5 text-xs font-bold text-amber-300">
                              <PhoneCall className="h-3.5 w-3.5" />
                              <span>{t.emergencyTitle}</span>
                            </p>
                            <div className="mt-1.5 grid grid-cols-2 gap-1.5">
                              {EMERGENCY_NUMBERS.map((em) => (
                                <a
                                  key={em.number}
                                  href={`tel:${em.number}`}
                                  className="flex items-center justify-between rounded-lg border border-amber-400/25 bg-amber-500/10 px-2.5 py-1 text-xs font-bold text-white transition hover:bg-amber-500/20"
                                >
                                  <span>{em.label}</span>
                                  <span className="tabular-nums text-amber-300">{em.number}</span>
                                </a>
                              ))}
                            </div>
                          </div>
                        )}

                        {msg.needsOfficialVerification && !msg.isError && (
                          <p className="mt-2 flex items-start gap-1.5 border-t border-white/10 pt-1.5 text-[11px] font-medium text-slate-400">
                            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#FBBF24]" />
                            <span>{t.verifyNotice}</span>
                          </p>
                        )}

                        {msg.trackingQueryId && (
                          <button
                            type="button"
                            onClick={() => onTrackComplaint(msg.trackingQueryId || "")}
                            className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-[#2DD4BF]/15 px-2.5 py-1 text-xs font-bold text-[#5EEAD4] transition hover:bg-[#2DD4BF]/25"
                          >
                            {t.trackMyComplaint}: {msg.trackingQueryId}
                          </button>
                        )}

                        {msg.complaintCard && (
                          <div className="mt-2 rounded-xl bg-white/95 p-1 text-[#0E2668]">
                            <ComplaintConfirmation
                              record={msg.complaintCard}
                              t={t}
                              onTrackComplaint={onTrackComplaint}
                            />
                          </div>
                        )}

                        {msg.isError && msg.retryPrompt && (
                          <button
                            type="button"
                            onClick={() => onSendMessage(msg.retryPrompt!, false)}
                            className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-rose-500 px-3 py-1 text-xs font-bold text-white hover:bg-rose-400"
                          >
                            <RotateCcw className="h-3.5 w-3.5" />
                            <span>{t.retryLabel}</span>
                          </button>
                        )}
                      </div>
                    </motion.div>
                  );
                })}

                <AnimatePresence>
                  {isListening && (
                    <motion.div
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0 }}
                      className="flex justify-end"
                    >
                      <div className="max-w-[78%] rounded-2xl rounded-tr-xs border border-dashed border-[#FB7185]/60 bg-[#FB7185]/12 px-4 py-2 text-[13px] font-medium italic text-[#FECDD3]">
                        {interimTranscript || t.statusListening}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>

                <AnimatePresence>
                  {isProcessing && (
                    <motion.div
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0 }}
                      className="flex items-center gap-2.5"
                    >
                      <span className="h-9 w-9 shrink-0 overflow-hidden rounded-xl border border-[#2DD4BF]/40 bg-[#0F766E]">
                        <img
                          src="/assets/aistudio/Friendly_Assamese_Robot_Mascot_f96ec44e.png"
                          alt=""
                          referrerPolicy="no-referrer"
                          className="h-full w-full scale-125 object-cover object-top"
                        />
                      </span>
                      <div className="obsidian-card flex items-center gap-1.5 rounded-2xl px-4 py-2.5">
                        <span style={{ animationDelay: "0s" }} className="animate-dot-bounce h-2 w-2 rounded-full bg-[#2DD4BF]" />
                        <span style={{ animationDelay: "0.14s" }} className="animate-dot-bounce h-2 w-2 rounded-full bg-[#FBBF24]" />
                        <span style={{ animationDelay: "0.28s" }} className="animate-dot-bounce h-2 w-2 rounded-full bg-[#FB7185]" />
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>

                <div ref={scrollEndRef} />
              </div>

              {/* Follow-up Suggestions */}
              {followUps.length > 0 && (
                <div className="flex flex-wrap gap-1.5 border-t border-white/10 px-4 py-2 sm:px-5">
                  {followUps.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => onSendMessage(prompt, false)}
                      className="rounded-lg border border-white/12 bg-white/[0.04] px-2.5 py-1 text-[11px] font-bold text-[#FDE68A] transition hover:border-[#FBBF24]/50 hover:bg-[#F59E0B]/15"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              )}

              {/* SHOWSTOPPER COMMAND DOCK */}
              <div className="border-t border-white/10 bg-[#070B14]/65 px-4 pb-3 pt-2 sm:px-5">
                {/* Multi-color Aurora Equalizer Ribbon */}
                <div aria-hidden="true" className="mb-2 flex h-6 items-center justify-center gap-[3px]">
                  {AURORA_BARS.map((peak, idx) => {
                    const color =
                      idx % 3 === 0
                        ? "bg-gradient-to-t from-[#14B8A6] to-[#5EEAD4]"
                        : idx % 3 === 1
                          ? "bg-gradient-to-t from-[#F59E0B] to-[#FDE68A]"
                          : "bg-gradient-to-t from-[#E11D48] to-[#FDA4AF]";
                    return (
                      <span
                        key={idx}
                        style={
                          isListening
                            ? {
                                transform: `scaleY(${Math.max(0.18, Math.min(1, peak * (0.28 + volumeLevel * 1.4)))})`,
                              }
                            : isSpeaking
                              ? ({
                                  "--bar-min": String(Math.max(0.2, peak * 0.24)),
                                  "--bar-max": String(Math.max(0.45, peak)),
                                  "--bar-dur": `${(0.72 + (idx % 4) * 0.14).toFixed(2)}s`,
                                  animationDelay: `${(idx * 0.03).toFixed(2)}s`,
                                } as React.CSSProperties)
                              : isProcessing
                                ? { animationDelay: `${(idx * 0.04).toFixed(2)}s` }
                                : { transform: `scaleY(${Math.max(0.18, peak * 0.42)})` }
                        }
                        className={`block h-5 w-[3px] origin-center rounded-full transition-transform duration-100 ${color} ${
                          isSpeaking
                            ? "animate-eq-speak opacity-100"
                            : isProcessing
                              ? "animate-eq-process"
                              : isListening
                                ? "opacity-100"
                                : "opacity-55"
                        }`}
                      />
                    );
                  })}
                </div>

                <div className="flex items-center gap-2.5">
                  <form
                    onSubmit={handleSubmit}
                    className="flex min-w-0 flex-1 items-center gap-2 rounded-2xl border border-white/12 bg-[#111827]/90 py-1.5 pl-4 pr-1.5 shadow-inner focus-within:border-[#FBBF24]/60 focus-within:shadow-[0_0_20px_-6px_rgba(251,191,36,0.35)]"
                  >
                    <input
                      ref={inputRef}
                      type="text"
                      value={inputValue}
                      onChange={(e) => onInputChange(e.target.value)}
                      placeholder={t.typePlaceholder}
                      className="h-9 min-w-0 flex-1 bg-transparent text-[13.5px] font-medium text-white placeholder-slate-400 focus:outline-none"
                    />
                    <button
                      type="submit"
                      disabled={!inputValue.trim() || isProcessing}
                      aria-label={t.sendLabel}
                      className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#F59E0B] via-[#FB7185] to-[#E11D48] px-4 text-xs font-extrabold text-[#070B14] shadow-[0_0_20px_-4px_rgba(251,113,133,0.55)] transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <Send className="h-3.5 w-3.5" />
                      <span className="hidden sm:inline">{t.sendLabel}</span>
                    </button>
                  </form>

                  {/* Hero Glowing Microphone Orb */}
                  <div className="relative flex h-13 w-13 shrink-0 items-center justify-center">
                    <span
                      aria-hidden="true"
                      className={`pointer-events-none absolute inset-0 rounded-full border border-[#2DD4BF]/45 ${
                        isListening || isSpeaking ? "animate-ring-ripple border-[#FB7185]/80" : "animate-ring-breathe"
                      }`}
                    />
                    {(isListening || isSpeaking) && (
                      <span
                        aria-hidden="true"
                        style={{ animationDelay: "0.45s" }}
                        className="animate-ring-ripple pointer-events-none absolute inset-0 rounded-full border border-[#FBBF24]/70"
                      />
                    )}
                    <button
                      type="button"
                      onClick={onMicClick}
                      disabled={isProcessing}
                      aria-label={
                        isListening
                          ? "Stop listening"
                          : isSpeaking
                            ? "Stop speaking"
                            : t.tapToSpeakLine1
                      }
                      className={`relative z-10 flex h-12 w-12 items-center justify-center rounded-full text-white transition active:scale-95 ${
                        isListening
                          ? "bg-gradient-to-br from-[#FB7185] to-[#E11D48] shadow-[0_0_28px_rgba(244,63,94,0.75)]"
                          : isSpeaking
                            ? "bg-gradient-to-br from-[#FDE68A] to-[#F59E0B] text-[#070B14] shadow-[0_0_28px_rgba(245,158,11,0.75)]"
                            : isProcessing
                              ? "cursor-wait bg-slate-600/80"
                              : "bg-gradient-to-br from-[#14B8A6] via-[#0EA5E9] to-[#6366F1] shadow-[0_0_24px_rgba(20,184,166,0.65)] hover:brightness-110"
                      }`}
                    >
                      {isSpeaking ? (
                        <Square className="h-4.5 w-4.5 fill-current" />
                      ) : (
                        <Mic className="h-5 w-5" />
                      )}
                    </button>
                  </div>
                </div>

                {!voiceSupported && (
                  <p className="mt-1.5 text-center text-[11px] font-medium text-slate-400">
                    {t.voiceUnavailable}
                  </p>
                )}
              </div>
            </section>
          </motion.div>
        </div>
      </main>

      {/* 5. ATMOSPHERIC MIDNIGHT FOOTER */}
      <footer className="relative z-20 mt-auto w-full border-t border-white/10 bg-[#070B14]/80 backdrop-blur-md">
        <div
          aria-hidden="true"
          className="h-[1px] w-full bg-gradient-to-r from-transparent via-[#FBBF24]/55 to-transparent"
        />
        <div className="mx-auto flex max-w-[1480px] flex-col items-start justify-between gap-2 px-4 py-3 sm:flex-row sm:items-center sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
            <p className="text-xs font-bold tracking-wide text-slate-200 sm:text-[13px]">
              {t.footerLine}
            </p>
            <span className="text-[10.5px] font-medium text-slate-500">
              {t.footerDemoNote}
            </span>
          </div>

          <div className="flex items-center gap-4">
            <svg
              width="200"
              height="34"
              viewBox="0 0 250 44"
              fill="none"
              aria-hidden="true"
              className="hidden h-7 w-auto text-[#FBBF24]/55 md:block"
            >
              <path d="M2 42H248" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
              <path d="M16 42V28H46V42M20 28V22L31 15L42 22V28M26 42V33C26 30 36 30 36 33V42" stroke="currentColor" strokeWidth="1.25" strokeLinecap="round" strokeLinejoin="round" />
              <path d="M88 42V23H134V42M94 23C94 12 128 12 128 23M111 13V6M98 42V32C98 28 106 28 106 32V42M116 42V32C116 28 124 28 124 32V42M88 26H134" stroke="currentColor" strokeWidth="1.35" strokeLinecap="round" strokeLinejoin="round" />
              <path d="M178 42V25H200V42M180 25L189 4L198 25M183 18H195M185 12H193M189 4V2M185 42V34C185 31 193 31 193 34V42" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            <p
              style={{ fontFamily: "var(--font-script)" }}
              className="whitespace-nowrap bg-gradient-to-r from-[#FDE68A] via-[#FB7185] to-[#5EEAD4] bg-clip-text text-[22px] font-bold leading-none text-transparent pr-1"
            >
              {t.footerTaglineTop} {t.footerTaglineBottom}
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}
