import type { CSSProperties } from "react";
import { VoiceState } from "../types";

interface VoiceVisualizerProps {
  voiceState: VoiceState;
  volumeLevel: number;
  barCount?: number;
}

function buildProfiles(count: number) {
  const center = (count - 1) / 2;
  return Array.from({ length: count }, (_, idx) => {
    const normDist = count > 1 ? Math.abs(idx - center) / center : 0;
    const bell = Math.exp(-Math.pow(normDist * 1.9, 2));
    const detail = 0.45 + 0.55 * Math.abs(Math.sin(idx * 1.65 + 0.4) * Math.cos(idx * 0.65));
    const height = Math.max(0.1, Math.min(1, 0.14 + bell * 0.86 * detail + (idx % 3 === 0 ? bell * 0.16 : 0)));
    return { height: Number(height.toFixed(2)), normDist };
  });
}

const DEFAULT_PROFILES = buildProfiles(28);

export function VoiceVisualizer({ voiceState, volumeLevel, barCount }: VoiceVisualizerProps) {
  const isListening = voiceState === "listening";
  const isSpeaking = voiceState === "speaking";
  const isProcessing = voiceState === "processing";
  const profiles = barCount && barCount !== 28 ? buildProfiles(barCount) : DEFAULT_PROFILES;

  return (
    <div
      aria-hidden="true"
      className="flex h-8 w-full items-center justify-center gap-[2.5px] sm:h-9 sm:gap-[3px]"
    >
      {profiles.map(({ height, normDist }, i) => {
        const isCore = normDist < 0.25;
        const barColor = isCore
          ? "from-[#7C3AED] via-[#5B21F6] to-[#3B82F6]"
          : normDist < 0.6
            ? "from-[#3B4BF5] via-[#2563EB] to-[#38BDF8]"
            : "from-[#60A5FA]/85 to-[#93C5FD]/55";

        const restScale = normDist > 0.84 ? 0.14 : Math.max(0.18, height * 0.82);
        const liveScale = Math.max(0.16, Math.min(1, height * (0.48 + volumeLevel * 1.2)));

        const style = {
          "--bar-min": String(Math.max(0.16, Number((restScale * 0.35).toFixed(2)))),
          "--bar-max": String(Math.min(1, Number((height * 1.04).toFixed(2)))),
          "--bar-dur": `${(0.68 + (i % 5) * 0.09).toFixed(2)}s`,
          animationDelay: isProcessing
            ? `${(i * 0.03).toFixed(2)}s`
            : `${((i % 7) * 0.05).toFixed(2)}s`,
          transform: isListening ? `scaleY(${liveScale})` : !isSpeaking && !isProcessing ? `scaleY(${restScale})` : undefined,
          opacity: normDist > 0.82 && !isListening && !isSpeaking && !isProcessing ? 0.55 : 0.95,
        } as CSSProperties;

        const animClass = isSpeaking
          ? "animate-eq-speak"
          : isProcessing
            ? "animate-eq-process"
            : "transition-transform duration-150 ease-out";

        return (
          <span
            key={i}
            style={style}
            className={`h-7 w-[2.5px] origin-center rounded-full bg-gradient-to-b sm:h-8 ${barColor} ${animClass}`}
          />
        );
      })}
    </div>
  );
}
