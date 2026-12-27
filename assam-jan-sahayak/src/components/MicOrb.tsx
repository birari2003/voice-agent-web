import { AudioLines, Loader2, Mic, Square } from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import { VoiceState } from "../types";

const TONES = {
  gamosa: { halo: "bg-[#D3263C]/25", ready: "bg-[#D3263C]", busy: "bg-[#12382B]" },
  tomato: { halo: "bg-[#FF7A5C]/50", ready: "bg-[#D93A20]", busy: "bg-[#59607E]" },
};

interface MicOrbProps {
  voiceState: VoiceState;
  volumeLevel: number;
  label: string;
  onClick: () => void;
  size: "sm" | "lg";
  tone?: keyof typeof TONES;
}

export function MicOrb({ voiceState, volumeLevel, label, onClick, size, tone = "gamosa" }: MicOrbProps) {
  const isListening = voiceState === "listening";
  const isProcessing = voiceState === "processing";
  const isSpeaking = voiceState === "speaking";
  const large = size === "lg";
  const iconSize = large ? "h-8 w-8" : "h-5 w-5";

  return (
    <span className={`relative flex shrink-0 ${large ? "h-20 w-20" : "h-11 w-11"}`}>
      <motion.span
        aria-hidden="true"
        className={`absolute inset-0 rounded-full ${TONES[tone].halo}`}
        animate={{ scale: isListening ? 1.15 + volumeLevel * 0.55 : 1 }}
        transition={{ type: "spring", stiffness: 260, damping: 18 }}
      />
      <motion.button
        type="button"
        onClick={onClick}
        disabled={isProcessing}
        aria-label={label}
        whileHover={{ scale: 1.06 }}
        whileTap={{ scale: 0.92 }}
        transition={{ type: "spring", stiffness: 320, damping: 28 }}
        className={`relative flex h-full w-full items-center justify-center rounded-full text-white shadow-[0_10px_24px_-6px_rgba(150,20,40,0.55)] disabled:cursor-wait ${
          isProcessing ? TONES[tone].busy : TONES[tone].ready
        }`}
      >
        <AnimatePresence mode="wait" initial={false}>
          <motion.span
            key={voiceState}
            initial={{ scale: 0.4, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.4, opacity: 0 }}
            transition={{ duration: 0.12 }}
          >
            {isProcessing ? (
              <Loader2 className={`${iconSize} animate-spin`} />
            ) : isListening ? (
              <Square className={`${large ? "h-6 w-6" : "h-4 w-4"} fill-current`} />
            ) : isSpeaking ? (
              <AudioLines className={iconSize} />
            ) : (
              <Mic className={iconSize} />
            )}
          </motion.span>
        </AnimatePresence>
      </motion.button>
    </span>
  );
}
