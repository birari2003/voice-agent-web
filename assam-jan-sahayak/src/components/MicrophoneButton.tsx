import { Loader2, Mic, Square } from "lucide-react";
import { VoiceState } from "../types";

interface MicrophoneButtonProps {
  voiceState: VoiceState;
  onClick: () => void;
  ariaLabel: string;
  size?: "md" | "lg";
}

export function MicrophoneButton({
  voiceState,
  onClick,
  ariaLabel,
  size = "lg",
}: MicrophoneButtonProps) {
  const isListening = voiceState === "listening";
  const isProcessing = voiceState === "processing";
  const isSpeaking = voiceState === "speaking";

  const wrapperSize = size === "md" ? "h-[78px] w-[78px]" : "h-[100px] w-[100px] sm:h-[112px] sm:w-[112px]";
  const innerInset = size === "md" ? "inset-[7px]" : "inset-[9px]";
  const btnSize = size === "md" ? "h-[54px] w-[54px]" : "h-[64px] w-[64px] sm:h-[74px] sm:w-[74px]";
  const iconSize = size === "md" ? "h-6 w-6" : "h-7 w-7 sm:h-8 sm:w-8";

  return (
    <div className={`relative flex shrink-0 items-center justify-center ${wrapperSize}`}>
      {/* Outer ring */}
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 rounded-full border-[1.5px] border-[#818CF8]/45 bg-[#C7D2FE]/12 ${
          isListening ? "animate-ring-ripple" : "animate-ring-breathe"
        }`}
      />

      {/* Second concentric ring */}
      <span
        aria-hidden="true"
        style={{ animationDelay: "0.22s" }}
        className={`pointer-events-none absolute ${innerInset} rounded-full border-[2px] border-[#6366F1]/38 bg-gradient-to-br from-[#A5B4FC]/28 to-[#60A5FA]/18 ${
          isListening || isSpeaking ? "animate-ring-ripple" : "animate-ring-breathe"
        }`}
      />

      {/* Core vivid violet-cobalt button */}
      <button
        type="button"
        onClick={onClick}
        aria-label={ariaLabel}
        className={`relative z-10 flex items-center justify-center rounded-full text-white shadow-[0_12px_26px_-4px_rgba(79,70,229,0.58),inset_0_2px_4px_rgba(255,255,255,0.38)] ring-[4px] ring-white/95 transition-transform duration-150 hover:scale-105 active:scale-95 focus-visible:outline-offset-4 ${btnSize} ${
          isListening
            ? "scale-105 bg-gradient-to-br from-[#7C3AED] via-[#5B21F6] to-[#2563EB]"
            : isSpeaking
              ? "bg-gradient-to-br from-[#2563EB] to-[#4F46E5]"
              : isProcessing
                ? "bg-gradient-to-br from-[#0E2668] to-[#3B4BF5]"
                : "bg-gradient-to-br from-[#6D28D9] via-[#4F46E5] to-[#3B4BF5]"
        }`}
      >
        {isProcessing ? (
          <Loader2 className={`${iconSize} animate-spin`} />
        ) : isSpeaking ? (
          <Square className={`${size === "md" ? "h-5 w-5" : "h-6 w-6"} fill-white`} />
        ) : (
          <Mic className={iconSize} strokeWidth={2.3} />
        )}
      </button>
    </div>
  );
}
