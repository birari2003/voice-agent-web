import { motion } from "framer-motion";
import { TranslationBundle } from "../data/translations";

interface HeroSectionProps {
  t: TranslationBundle;
}

export function HeroSection({ t }: HeroSectionProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, ease: "easeOut" }}
      className="relative z-20"
    >
      <h1 className="text-[clamp(1.8rem,2.6vw,2.45rem)] font-extrabold italic leading-[1.06] tracking-[-0.03em] text-[#0E2668]">
        <span>{t.heroLine1} </span>
        <span className="whitespace-nowrap">
          <span>{t.heroLine2Lead} </span>
          <span className="inline-block bg-gradient-to-r from-[#1D4ED8] via-[#3446F0] to-[#4F3FF2] bg-clip-text pr-3 text-transparent">
            {t.heroLine2Accent}
          </span>
        </span>
      </h1>

      <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-0.5">
        <p className="text-[13.5px] font-extrabold tracking-tight text-[#0E2668] sm:text-[15px]">
          {t.heroSubtitle}
        </p>
        <span aria-hidden="true" className="hidden text-[#0E2668]/30 sm:inline">•</span>
        <p className="text-xs font-semibold text-[#0E2668]/78 sm:text-[13px]">
          {t.heroSupport}
        </p>
      </div>

      {/* Subtle royal-blue curved accent stroke */}
      <svg
        viewBox="0 0 180 12"
        fill="none"
        className="mt-1 h-2 w-28 sm:w-36"
        aria-hidden="true"
      >
        <motion.path
          d="M3 9.5C50 3.5 110 2 177 3.5"
          stroke="url(#heroUnderlineGradCompact)"
          strokeWidth="3"
          strokeLinecap="round"
          initial={{ pathLength: 0, opacity: 0.4 }}
          animate={{ pathLength: 1, opacity: 1 }}
          transition={{ duration: 0.75, delay: 0.16, ease: "easeOut" }}
        />
        <defs>
          <linearGradient id="heroUnderlineGradCompact" x1="3" y1="6" x2="177" y2="4" gradientUnits="userSpaceOnUse">
            <stop stopColor="#60A5FA" />
            <stop offset="0.55" stopColor="#2563EB" />
            <stop offset="1" stopColor="#4F46E5" />
          </linearGradient>
        </defs>
      </svg>
    </motion.div>
  );
}
