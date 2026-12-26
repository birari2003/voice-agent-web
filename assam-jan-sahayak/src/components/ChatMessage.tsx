import { AlertTriangle, AudioLines, Info, PhoneCall, RotateCcw, User, Volume2, VolumeX } from "lucide-react";
import { motion } from "framer-motion";
import { EMERGENCY_NUMBERS } from "../data/demoData";
import { TranslationBundle } from "../data/translations";
import { ChatMessageItem } from "../types";
import { ComplaintConfirmation } from "./ComplaintConfirmation";

interface ChatMessageProps {
  message: ChatMessageItem;
  t: TranslationBundle;
  isSpeakingThis: boolean;
  onReplay: (message: ChatMessageItem) => void;
  onStopSpeaking: () => void;
  onTrackComplaint: (id: string) => void;
  onRetry?: (prompt: string) => void;
}

export function ChatMessage({
  message,
  t,
  isSpeakingThis,
  onReplay,
  onStopSpeaking,
  onTrackComplaint,
  onRetry,
}: ChatMessageProps) {
  const isUser = message.role === "user";

  if (isUser) {
    return (
      <motion.div
        initial={{ opacity: 0, y: 8, x: 8 }}
        animate={{ opacity: 1, y: 0, x: 0 }}
        transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
        className="flex items-start justify-end gap-2.5"
      >
        <div className="relative max-w-[82%] rounded-[18px] rounded-tr-md border border-[#93C5FD]/55 bg-gradient-to-br from-[#C8E1FF] via-[#BFDCFF] to-[#CCE3FF] px-3.5 py-2 pr-8 text-[13px] font-semibold leading-[1.36] text-[#0E2668] shadow-[0_5px_14px_-6px_rgba(21,94,239,0.18)] sm:px-4 sm:py-2 sm:pr-8 sm:text-[13.5px]">
          <p>{message.text}</p>
          {message.viaVoice && (
            <AudioLines
              aria-label="Voice input"
              className="absolute bottom-2 right-2.5 h-3.5 w-3.5 text-[#1D4ED8]/80"
            />
          )}
        </div>
        <span
          aria-hidden="true"
          className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#3B82F6] to-[#1D4ED8] text-white shadow-[0_5px_12px_-3px_rgba(29,78,216,0.42)] ring-2 ring-white sm:h-8 sm:w-8"
        >
          <User className="h-4 w-4 fill-white/95" />
        </span>
      </motion.div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 8, x: -8 }}
      animate={{ opacity: 1, y: 0, x: 0 }}
      transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
      className="flex items-start justify-start gap-2.5 sm:gap-3"
    >
      {/* Clean cropped glowing smiling robot avatar matching vivid royal-blue/violet halo */}
      <span className="relative mt-0.5 h-9 w-9 shrink-0 overflow-hidden rounded-full border-2 border-white bg-gradient-to-br from-[#2563EB] via-[#3B4BF5] to-[#6D28D9] shadow-[0_6px_16px_-4px_rgba(59,75,245,0.42)]">
        <img
          src="/assets/aistudio/Friendly_Assamese_Robot_Mascot_f96ec44e.png"
          alt="Assam Sahayak"
          referrerPolicy="no-referrer"
          className="h-[78px] w-[78px] max-w-none -translate-x-[19px] -translate-y-[7px] object-contain"
        />
      </span>

      <div
        className={`relative max-w-[86%] rounded-[20px] border px-3.5 py-2 text-[13px] leading-[1.4] shadow-[0_8px_20px_-10px_rgba(14,38,104,0.14)] sm:px-4 sm:py-2.5 sm:text-[13.5px] ${
          message.isError
            ? "border-rose-200 bg-rose-50/95 text-rose-900"
            : message.intent === "emergency"
              ? "border-amber-300 bg-amber-50/95 text-[#0E2668]"
              : "border-white/95 bg-white/96 text-[#0E2668]"
        }`}
      >
        {/* Crisp speech bubble tail pointing left to the robot avatar */}
        {!message.isError && message.intent !== "emergency" && (
          <span
            aria-hidden="true"
            className="absolute -left-[6px] top-4 h-3 w-3 rotate-45 rounded-bl-[2px] border-b border-l border-white/95 bg-white/96"
          />
        )}
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1 space-y-1.5">
            {message.isError ? (
              <p className="flex items-start gap-2 font-medium">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                <span>{message.text}</span>
              </p>
            ) : (
              <p className="font-medium text-[#0E2668]">{message.text}</p>
            )}
          </div>

          {!message.isError && (
            <button
              type="button"
              onClick={() => (isSpeakingThis ? onStopSpeaking() : onReplay(message))}
              aria-label={isSpeakingThis ? t.stopAudio : t.replayAudio}
              title={isSpeakingThis ? t.stopAudio : t.replayAudio}
              className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full transition ${
                isSpeakingThis
                  ? "bg-[#155EEF] text-white"
                  : "bg-[#0E2668]/6 text-[#0E2668]/70 hover:bg-[#155EEF]/12 hover:text-[#155EEF]"
              }`}
            >
              {isSpeakingThis ? (
                <VolumeX className="h-3.5 w-3.5" />
              ) : (
                <Volume2 className="h-3.5 w-3.5" />
              )}
            </button>
          )}
        </div>

        {/* Emergency Helpline Numbers */}
        {message.intent === "emergency" && (
          <div className="mt-3 rounded-xl border border-amber-300/70 bg-white/90 p-3">
            <p className="flex items-center gap-1.5 text-xs font-bold text-amber-800">
              <PhoneCall className="h-3.5 w-3.5" />
              <span>{t.emergencyTitle}</span>
            </p>
            <p className="mt-0.5 text-[11px] text-[#0E2668]/70">{t.emergencySubtitle}</p>
            <div className="mt-2 grid grid-cols-2 gap-2">
              {EMERGENCY_NUMBERS.map((em) => (
                <a
                  key={em.number}
                  href={`tel:${em.number}`}
                  className="flex items-center justify-between rounded-lg border border-amber-200 bg-amber-50/70 px-2.5 py-1.5 text-xs font-bold text-[#0E2668] transition hover:bg-amber-100"
                >
                  <span>{em.label}</span>
                  <span className="tabular-nums text-amber-700">{em.number}</span>
                </a>
              ))}
            </div>
          </div>
        )}

        {/* Official portal verification notice */}
        {message.needsOfficialVerification && !message.isError && (
          <p className="mt-2.5 flex items-start gap-1.5 border-t border-[#0E2668]/10 pt-2 text-[11.5px] font-medium text-[#0E2668]/65">
            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#155EEF]" />
            <span>{t.verifyNotice}</span>
          </p>
        )}

        {/* Track Complaint link */}
        {message.trackingQueryId && (
          <button
            type="button"
            onClick={() => onTrackComplaint(message.trackingQueryId || "")}
            className="mt-2.5 inline-flex items-center gap-1.5 rounded-xl bg-[#155EEF]/10 px-3 py-1.5 text-xs font-bold text-[#155EEF] transition hover:bg-[#155EEF]/18"
          >
            <span>
              {t.trackMyComplaint}: {message.trackingQueryId}
            </span>
          </button>
        )}

        {/* Embedded Demo Complaint Confirmation */}
        {message.complaintCard && (
          <ComplaintConfirmation
            record={message.complaintCard}
            t={t}
            onTrackComplaint={onTrackComplaint}
          />
        )}

        {/* Retry button on API error */}
        {message.isError && message.retryPrompt && onRetry && (
          <button
            type="button"
            onClick={() => onRetry(message.retryPrompt!)}
            className="mt-2.5 inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-rose-700"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>{t.retryLabel}</span>
          </button>
        )}
      </div>
    </motion.div>
  );
}
