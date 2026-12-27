import { FormEvent } from "react";
import { AlertTriangle, PhoneOff, Send } from "lucide-react";
import { TranslationBundle } from "../data/translations";
import { ChatMessageItem, VoiceState } from "../types";
import { MicrophoneButton } from "./MicrophoneButton";
import { VoiceVisualizer } from "./VoiceVisualizer";

export interface VoiceDockProps {
  messages: ChatMessageItem[];
  inputValue: string;
  onInputChange: (val: string) => void;
  onSendMessage: (text: string, viaVoice?: boolean) => void;
  voiceState: VoiceState;
  volumeLevel: number;
  voiceSupported: boolean;
  sessionEnded: boolean;
  onMicClick: () => void;
  onEndConversation: () => void;
  t: TranslationBundle;
  inputRef: React.RefObject<HTMLInputElement | null>;
}

/** Mic, text input and status. The conversation itself is heard, not shown. */
export function VoiceDock({
  messages,
  inputValue,
  onInputChange,
  onSendMessage,
  voiceState,
  volumeLevel,
  voiceSupported,
  sessionEnded,
  onMicClick,
  onEndConversation,
  t,
  inputRef,
}: VoiceDockProps) {
  const isListening = voiceState === "listening";
  const isSpeaking = voiceState === "speaking";
  const isProcessing = voiceState === "processing";
  const inConversation = voiceState !== "idle" || messages.some((m) => m.role === "user");

  const statusText = isListening
    ? t.statusListening
    : isProcessing
      ? t.statusProcessing
      : isSpeaking
        ? t.statusSpeaking
        : sessionEnded
          ? t.statusEnded
          : t.statusActive;

  // Without a chat thread, a problem has to be shown here
  const lastMessage = messages.at(-1);
  const error = voiceState === "idle" && lastMessage?.isError ? lastMessage : undefined;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const cleaned = inputValue.trim();
    if (!cleaned || isProcessing) return;
    onSendMessage(cleaned, false);
  };

  return (
    <section
      aria-label="Guwahati Jan Sahayak Voice Assistant"
      className="glass-panel w-full rounded-[28px] px-3 pb-2.5 pt-2.5 sm:px-4"
    >
      <div className="flex min-h-7 items-center justify-between gap-3 px-1">
        <div role="status" className="flex min-w-0 items-center gap-2">
          <span
            aria-hidden="true"
            className={`h-2 w-2 shrink-0 rounded-full ${
              isListening ? "bg-[#7C3AED]" : isProcessing ? "bg-amber-400" : "bg-[#10B981]"
            }`}
          />
          <span className="truncate text-[13px] font-bold text-[#0E2668]">{statusText}</span>
        </div>

        {inConversation && (
          <button
            type="button"
            onClick={onEndConversation}
            className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-[#E11D48]/20 bg-white/85 px-3 py-1 text-[11.5px] font-bold text-[#BE123C] transition hover:bg-[#FFF1F2]"
          >
            <PhoneOff className="h-3.5 w-3.5" aria-hidden="true" />
            {t.endConversation}
          </button>
        )}
      </div>

      {error && (
        <div
          role="alert"
          className="mt-1.5 flex items-start gap-2 rounded-2xl border border-amber-300/70 bg-amber-50 px-3 py-2 text-[12.5px] font-medium leading-snug text-[#0E2668]"
        >
          <AlertTriangle className="mt-px h-4 w-4 shrink-0 text-amber-600" aria-hidden="true" />
          <p className="chat-scroll max-h-24 min-w-0 flex-1 overflow-y-auto whitespace-pre-line">{error.text}</p>
          {error.retryPrompt && (
            <button
              type="button"
              onClick={() => onSendMessage(error.retryPrompt ?? "", false)}
              className="shrink-0 font-bold text-[#155EEF] hover:underline"
            >
              {t.retryLabel}
            </button>
          )}
        </div>
      )}

      <div className="flex items-center gap-2.5">
        <div className="min-w-0 flex-1">
          <div className="px-2 pb-1">
            <VoiceVisualizer voiceState={voiceState} volumeLevel={volumeLevel} barCount={40} />
          </div>
          <form
            onSubmit={handleSubmit}
            className="flex min-w-0 items-center gap-2 rounded-full border border-[#DCEBFF] bg-white/90 py-1 pl-4 pr-1 transition focus-within:border-[#65B8FF] focus-within:bg-white"
          >
            <input
              ref={inputRef}
              type="text"
              value={inputValue}
              onChange={(e) => onInputChange(e.target.value)}
              placeholder={t.typePlaceholder}
              className="h-9 min-w-0 flex-1 text-ellipsis bg-transparent text-[13px] font-medium text-[#0E2668] placeholder-[#0E2668]/55 focus:outline-none"
            />
            <button
              type="submit"
              disabled={!inputValue.trim() || isProcessing}
              aria-label={t.sendLabel}
              className="inline-flex h-8.5 shrink-0 items-center gap-1.5 rounded-full bg-gradient-to-r from-[#1D4ED8] to-[#4F46E5] px-3.5 text-xs font-bold text-white shadow-sm shadow-[#155EEF]/25 transition hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-45"
            >
              <Send className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{t.sendLabel}</span>
            </button>
          </form>
        </div>

        <MicrophoneButton
          size="lg"
          voiceState={voiceState}
          onClick={onMicClick}
          ariaLabel={
            isListening ? "Stop listening" : isSpeaking ? "Stop speaking" : t.tapToSpeakLine1
          }
        />
      </div>

      <p className="mt-1 px-1 text-[11px] font-medium text-[#0E2668]/70">
        {voiceSupported ? t.recordingNote : t.voiceUnavailable}
      </p>
    </section>
  );
}
