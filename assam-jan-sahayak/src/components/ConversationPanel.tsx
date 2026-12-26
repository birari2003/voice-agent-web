import { FormEvent, useEffect, useRef } from "react";
import { AudioLines, Send } from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import { TranslationBundle } from "../data/translations";
import { ChatMessageItem, VoiceState } from "../types";
import { ChatMessage } from "./ChatMessage";
import { MicrophoneButton } from "./MicrophoneButton";
import { VoiceVisualizer } from "./VoiceVisualizer";

interface ConversationPanelProps {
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
  onTrackComplaint: (id: string) => void;
  t: TranslationBundle;
  inputRef: React.RefObject<HTMLInputElement | null>;
}

function RedPhoneHangupIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-4.5 w-4.5 shrink-0" fill="none" aria-hidden="true">
      <path
        d="M4.2 14.4C3.5 13.7 3.7 12.5 4.6 12C9.2 9.4 14.8 9.4 19.4 12C20.3 12.5 20.5 13.7 19.8 14.4L18.2 16C17.6 16.6 16.6 16.6 16 16L14.5 14.6C14.2 14.3 14.1 13.9 14.2 13.5L14.4 12.7C12.8 12.2 11.2 12.2 9.6 12.7L9.8 13.5C9.9 13.9 9.8 14.3 9.5 14.6L8 16C7.4 16.6 6.4 16.6 5.8 16L4.2 14.4Z"
        fill="#E11D48"
      />
    </svg>
  );
}

/** Subtle Assamese Gamosa-inspired geometric hairline divider */
function GamosaAccentLine() {
  return (
    <div
      aria-hidden="true"
      className="flex h-[3px] w-full items-center gap-[2px] overflow-hidden opacity-75"
    >
      <span className="h-full flex-1 bg-gradient-to-r from-[#155EEF]/40 via-[#65B8FF]/60 to-[#E11D48]/35" />
      <span className="h-[3px] w-[3px] shrink-0 rotate-45 bg-[#E11D48]" />
      <span className="h-[3px] w-[3px] shrink-0 rotate-45 bg-[#E11D48]/70" />
      <span className="h-[3px] w-[3px] shrink-0 rotate-45 bg-[#E11D48]" />
      <span className="h-full w-24 shrink-0 bg-gradient-to-r from-[#E11D48]/40 via-[#4F46E5]/50 to-[#38BDF8]/40" />
    </div>
  );
}

export function ConversationPanel({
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
  onTrackComplaint,
  t,
  inputRef,
}: ConversationPanelProps) {
  const scrollEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    scrollEndRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, interimTranscript, voiceState]);

  const statusText =
    voiceState === "listening"
      ? t.statusListening
      : voiceState === "processing"
        ? t.statusProcessing
        : voiceState === "speaking"
          ? t.statusSpeaking
          : sessionEnded
            ? t.statusEnded
            : t.statusActive;

  const isListening = voiceState === "listening";
  const isSpeaking = voiceState === "speaking";
  const isProcessing = voiceState === "processing";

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
    <motion.section
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, delay: 0.08, ease: "easeOut" }}
      aria-label="Assam Jan Sahayak Voice Assistant"
      className="relative z-20 flex h-full w-full flex-col"
    >
      {/* Full-width Luminous Studio Glass Panel utilizing the entire left column */}
      <div className="glass-panel relative flex flex-1 flex-col overflow-hidden rounded-[32px] sm:rounded-[36px]">
        {/* Top Integrated Status Bar */}
        <div className="flex items-center justify-between gap-3 bg-gradient-to-r from-[#0A2264] via-[#1545C4] to-[#1D4ED8] px-4 py-2 text-white sm:px-5">
          <div className="flex min-w-0 items-center gap-2.5">
            <AudioLines className="h-4 w-4 shrink-0 text-[#7DD3FC]" />
            <span className="truncate text-xs font-bold tracking-wide sm:text-[13px]">
              {statusText}
            </span>
            <span
              aria-hidden="true"
              className={`h-2 w-2 shrink-0 rounded-full ${
                isListening
                  ? "bg-[#38BDF8] shadow-[0_0_8px_#38BDF8]"
                  : isProcessing
                    ? "bg-amber-300 shadow-[0_0_8px_#FCD34D]"
                    : "bg-[#10B981] shadow-[0_0_8px_#34D399]"
              }`}
            />
          </div>

          <button
            type="button"
            onClick={onEndConversation}
            className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-white/30 bg-white/12 px-2.5 py-1 text-[11px] font-bold text-white backdrop-blur-sm transition hover:bg-white/22"
          >
            <RedPhoneHangupIcon />
            <span className="hidden sm:inline">{t.endConversation}</span>
          </button>
        </div>

        {/* Subtle cultural Gamosa geometric diamond accent bar */}
        <GamosaAccentLine />

        {/* Full-Width Conversation Stage: Spacious Chat Thread + Sleek Command Dock */}
        <div className="flex min-h-0 flex-1 flex-col bg-gradient-to-b from-white/60 to-[#F0F7FF]/70 px-3.5 pb-3 pt-3 sm:px-5 sm:pb-4 sm:pt-3.5">
          {/* Spacious Scrollable Message Thread sized for 2–3 exchanges without scrolling */}
          <div className="chat-scroll flex max-h-[455px] min-h-[340px] flex-1 flex-col gap-2.5 overflow-y-auto px-1 pb-2 sm:min-h-[390px]">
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

            {/* Live Speech Transcript Bubble while listening */}
            <AnimatePresence>
              {isListening && (
                <motion.div
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 4 }}
                  className="flex items-end justify-end gap-2.5"
                >
                  <div className="max-w-[82%] rounded-[18px] rounded-tr-md border border-dashed border-[#155EEF]/55 bg-[#E8F2FF]/95 px-4 py-2 text-[13px] font-medium italic text-[#155EEF]">
                    {interimTranscript || t.statusListening}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Processing typing dots */}
            <AnimatePresence>
              {isProcessing && (
                <motion.div
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  className="flex items-center gap-2.5"
                >
                  <span className="relative h-9 w-9 shrink-0 overflow-hidden rounded-full border-2 border-white bg-[#2563EB]">
                    <img
                      src="/assets/aistudio/Friendly_Assamese_Robot_Mascot_f96ec44e.png"
                      alt=""
                      referrerPolicy="no-referrer"
                      className="h-[78px] w-[78px] max-w-none -translate-x-[19px] -translate-y-[7px] object-contain"
                    />
                  </span>
                  <div className="flex items-center gap-1.5 rounded-2xl border border-white/90 bg-white/95 px-4 py-2 shadow-sm">
                    <span style={{ animationDelay: "0s" }} className="animate-dot-bounce h-2 w-2 rounded-full bg-[#155EEF]" />
                    <span style={{ animationDelay: "0.14s" }} className="animate-dot-bounce h-2 w-2 rounded-full bg-[#3B82F6]" />
                    <span style={{ animationDelay: "0.28s" }} className="animate-dot-bounce h-2 w-2 rounded-full bg-[#4F46E5]" />
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            <div ref={scrollEndRef} />
          </div>

          {/* Dynamic Follow-up Chips */}
          {followUps.length > 0 && (
            <div className="mt-1.5 flex flex-wrap gap-1.5 px-0.5">
              {followUps.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => onSendMessage(prompt, false)}
                  className="rounded-full border border-[#155EEF]/20 bg-white/85 px-2.5 py-0.5 text-[11px] font-semibold text-[#155EEF] transition hover:border-[#155EEF]/45 hover:bg-white"
                >
                  {prompt}
                </button>
              ))}
            </div>
          )}

          {/* Compact Unified Voice & Text Command Dock */}
          <div className="mt-2 rounded-[24px] border border-white/95 bg-white/88 px-2.5 pb-2 pt-1.5 shadow-[0_10px_24px_-12px_rgba(14,38,104,0.18),inset_0_1px_0_rgba(255,255,255,1)] backdrop-blur-md">
            {/* Slim live equalizer ribbon */}
            <div className="px-2 pb-0.5">
              <VoiceVisualizer voiceState={voiceState} volumeLevel={volumeLevel} barCount={40} />
            </div>

            <div className="flex items-center gap-2">
              {/* Inline Text Input + Send button */}
              <form
                onSubmit={handleSubmit}
                className="flex min-w-0 flex-1 items-center gap-2 rounded-full border border-[#DCEBFF] bg-[#F4F8FF]/90 py-1 pl-4 pr-1 transition focus-within:border-[#65B8FF] focus-within:bg-white"
              >
                <input
                  ref={inputRef}
                  type="text"
                  value={inputValue}
                  onChange={(e) => onInputChange(e.target.value)}
                  placeholder={t.typePlaceholder}
                  className="h-8.5 min-w-0 flex-1 bg-transparent text-[13px] font-medium text-[#0E2668] placeholder-[#0E2668]/45 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={!inputValue.trim() || isProcessing}
                  aria-label={t.sendLabel}
                  className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full bg-gradient-to-r from-[#1D4ED8] to-[#4F46E5] px-3.5 text-xs font-bold text-white shadow-sm shadow-[#155EEF]/25 transition hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-45"
                >
                  <Send className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">{t.sendLabel}</span>
                </button>
              </form>

              {/* Signature Circular Glowing Microphone Orb */}
              <MicrophoneButton
                size="md"
                voiceState={voiceState}
                onClick={onMicClick}
                ariaLabel={
                  isListening
                    ? "Stop listening"
                    : isSpeaking
                      ? "Stop speaking"
                      : t.tapToSpeakLine1
                }
              />
            </div>
          </div>

          {!voiceSupported && (
            <p className="mt-1 text-center text-[11px] font-medium text-[#0E2668]/65">
              {t.voiceUnavailable}
            </p>
          )}
        </div>
      </div>
    </motion.section>
  );
}
