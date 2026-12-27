import { motion } from "framer-motion";
import { VoiceDock, VoiceDockProps } from "./VoiceDock";

/** The Guwahati map, with Gargee standing in its empty lower-left corner beside the mic. */
export function MapStage(props: VoiceDockProps) {
  const { voiceState, t } = props;
  const active = voiceState === "listening" || voiceState === "speaking";

  return (
    <div className="relative flex flex-1 flex-col justify-between gap-3 lg:gap-6">
      <motion.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: "easeOut" }}
        className="relative ml-auto w-full lg:w-[94%]"
      >
        <img
          src="/assets/aistudio/Guwahati_Map.webp"
          alt="Map of Guwahati showing Kamakhya Temple, the Brahmaputra River, Assam State Museum, Umananda Temple and Fancy Bazaar"
          width={1649}
          height={874}
          className="h-auto w-full drop-shadow-[0_18px_22px_rgba(14,38,104,0.28)]"
        />
        {/* The city pin pulses while Gargee listens or speaks */}
        {active && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute left-[50.6%] top-[34.6%] w-[9%] -translate-x-1/2 -translate-y-1/2"
          >
            <span
              className={`block aspect-square w-full animate-ping rounded-full border-[3px] motion-reduce:animate-none ${
                voiceState === "listening" ? "border-[#7C3AED]" : "border-white"
              }`}
            />
          </span>
        )}
      </motion.div>

      {/* --shift moves Gargee and her greeting left, further where the screen has room */}
      <div className="relative z-10 [--shift:clamp(16px,calc((100vw-1480px)/2),72px)] lg:pl-[176px] xl:pl-[204px]">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-2 left-[calc(var(--shift)*-1)] z-10 hidden w-[160px] lg:block xl:w-[186px]"
        >
          <img
            src="/assets/aistudio/Gargee_Mascot.webp"
            alt=""
            width={632}
            height={1100}
            className={`h-auto w-full object-contain drop-shadow-[0_14px_20px_rgba(14,38,104,0.26)] ${
              voiceState === "speaking" ? "animate-float-speaking" : "animate-float-soft"
            }`}
          />
        </div>

        {/* Greeting, beside Gargee's head */}
        {voiceState === "idle" && (
          <p className="absolute bottom-full left-[calc(188px-var(--shift))] mb-3 hidden w-[140px] rounded-[16px] rounded-bl-sm bg-white/95 px-3 py-2 text-[11px] font-semibold leading-snug text-[#0E2668] shadow-[0_8px_18px_-8px_rgba(14,38,104,0.35)] xl:block">
            {t.mascotBubble}
          </p>
        )}

        <VoiceDock {...props} />
      </div>
    </div>
  );
}
