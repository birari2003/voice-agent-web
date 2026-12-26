import { Globe, Palette } from "lucide-react";
import { motion } from "framer-motion";
import { LANGUAGE_OPTIONS, TranslationBundle } from "../data/translations";
import { LanguageCode } from "../types";
import { getCategoryIconBg, ServiceIcon } from "./ServiceIcon";

interface HeaderProps {
  language: LanguageCode;
  onLanguageChange: (lang: LanguageCode) => void;
  onSelectPrefill: (question: string) => void;
  onToggleTheme: () => void;
  t: TranslationBundle;
}

export function BrandLogoMark() {
  return (
    <svg
      width="38"
      height="38"
      viewBox="0 0 42 42"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className="shrink-0 drop-shadow-[0_4px_10px_rgba(21,94,239,0.22)]"
    >
      <path
        d="M21 5C16.2 10.2 13.5 15.2 13.5 20.6C13.5 24.9 16.9 28.4 21 28.4C25.1 28.4 28.5 24.9 28.5 20.6C28.5 15.2 25.8 10.2 21 5Z"
        fill="url(#ajs_flame_v3)"
      />
      <path
        d="M5.5 16C9.2 16.8 15 19.6 18.6 25.2C20.5 28.2 21.1 32 20.6 36.2C13.6 35.4 7.4 29.8 5.9 22.8C5.3 20.2 5.2 18 5.5 16Z"
        fill="url(#ajs_green_v3)"
      />
      <path
        d="M36.5 16C32.8 16.8 27 19.6 23.4 25.2C21.5 28.2 20.9 32 21.4 36.2C28.4 35.4 34.6 29.8 36.1 22.8C36.7 20.2 36.8 18 36.5 16Z"
        fill="url(#ajs_blue_v3)"
      />
      <path
        d="M11 26.5C15.5 24 21.2 24.8 26.5 28.8C24.5 32.5 20.8 35.4 16.5 35.6C13.8 33.4 11.9 30.2 11 26.5Z"
        fill="#16A34A"
        fillOpacity="0.65"
      />
      <circle cx="21" cy="20.2" r="3.2" fill="#FFFFFF" fillOpacity="0.94" />
      <defs>
        <linearGradient id="ajs_flame_v3" x1="21" y1="5" x2="21" y2="28.4" gradientUnits="userSpaceOnUse">
          <stop stopColor="#FF7A00" />
          <stop offset="1" stopColor="#F59E0B" />
        </linearGradient>
        <linearGradient id="ajs_green_v3" x1="5.5" y1="16" x2="20.6" y2="36.2" gradientUnits="userSpaceOnUse">
          <stop stopColor="#4ADE80" />
          <stop offset="1" stopColor="#059669" />
        </linearGradient>
        <linearGradient id="ajs_blue_v3" x1="36.5" y1="16" x2="21.4" y2="36.2" gradientUnits="userSpaceOnUse">
          <stop stopColor="#38BDF8" />
          <stop offset="1" stopColor="#155EEF" />
        </linearGradient>
      </defs>
    </svg>
  );
}

export function Header({
  language,
  onLanguageChange,
  onSelectPrefill,
  onToggleTheme,
  t,
}: HeaderProps) {
  const shortcuts = [
    { id: "garbage", label: t.serviceGarbageShort, prefill: t.prefillGarbage },
    { id: "electricity", label: t.serviceElectricityShort, prefill: t.prefillElectricity },
    { id: "road", label: t.serviceRoadShort, prefill: t.prefillRoad },
    { id: "water", label: t.serviceWaterShort, prefill: t.prefillWater },
    { id: "schemes", label: t.serviceSchemesShort, prefill: t.prefillSchemes },
    { id: "more", label: t.serviceMoreShort, prefill: t.prefillMore },
  ];

  return (
    <header className="relative z-40 w-full">
      <div className="mx-auto flex max-w-[1440px] flex-col gap-2.5 px-4 py-3 sm:px-6 lg:px-8 xl:flex-row xl:items-center xl:justify-between xl:gap-4 xl:py-3.5">
        {/* Top Row on mobile/tablet: Brand + Language Bar */}
        <div className="flex items-center justify-between gap-3 xl:contents">
          {/* Left: Brand Lockup */}
          <div className="flex shrink-0 items-center gap-2.5 xl:order-1">
            <BrandLogoMark />
            <span className="leading-[1.06]">
              {language === "en" ? (
                <>
                  <span className="block whitespace-nowrap text-[17px] font-extrabold tracking-tight text-[#0E2668] sm:text-[19px]">
                    Assam
                  </span>
                  <span className="block whitespace-nowrap text-[15px] font-extrabold tracking-tight text-[#0E2668] sm:text-[17px]">
                    Jan Sahayak
                  </span>
                </>
              ) : (
                <span className="block whitespace-nowrap text-base font-extrabold tracking-tight text-[#0E2668] sm:text-lg">
                  {t.brandName}
                </span>
              )}
            </span>
          </div>

          {/* Right: Language Segmented Navbar + Top-Right Theme & Layout Toggle */}
          <div className="flex shrink-0 items-center gap-2 xl:order-3">
            <nav
              aria-label="Language Selector"
              className="glass-nav flex shrink-0 items-center gap-1 rounded-full p-1"
            >
              <Globe className="ml-2 mr-0.5 hidden h-4 w-4 shrink-0 text-[#155EEF] sm:block" aria-hidden="true" />
              {LANGUAGE_OPTIONS.map((opt) => {
                const active = opt.code === language;
                return (
                  <button
                    key={opt.code}
                    type="button"
                    onClick={() => onLanguageChange(opt.code)}
                    aria-pressed={active}
                    className={`relative shrink-0 whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-bold transition-colors sm:px-4 sm:text-[13px] ${
                      active
                        ? "text-[#155EEF]"
                        : "text-[#0E2668]/80 hover:text-[#155EEF]"
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="activeLangPill"
                        transition={{ type: "spring", stiffness: 460, damping: 34 }}
                        className="absolute inset-0 rounded-full bg-gradient-to-b from-white to-[#EEF5FF] shadow-[0_3px_10px_rgba(21,94,239,0.16)]"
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
              aria-label="Switch theme and layout"
              title="Switch to Heritage Editorial theme & layout"
              className="glass-nav inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-2 text-xs font-bold text-[#0E2668] transition hover:bg-white/90 hover:text-[#155EEF]"
            >
              <Palette className="h-4 w-4 text-[#155EEF]" aria-hidden="true" />
              <span className="hidden sm:inline">Theme</span>
            </button>
          </div>
        </div>

        {/* Center: Minimized Horizontal Quick-Ask Strip right beside the Assam Jan Sahayak logo */}
        <div
          aria-label="Quick Service Shortcuts"
          className="glass-card-soft flex items-center gap-1.5 overflow-x-auto rounded-full px-2.5 py-1.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden xl:order-2 xl:mx-2 xl:min-w-0"
        >
          <span className="hidden shrink-0 whitespace-nowrap pl-1.5 pr-1 text-[11.5px] font-bold text-[#0E2668]/60 sm:inline">
            {t.quickHeadingShort}
          </span>
          {shortcuts.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectPrefill(item.prefill)}
              className="group flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-white/85 bg-white/75 py-1 pl-1 pr-3 text-xs font-bold text-[#0E2668] shadow-[0_2px_6px_rgba(14,38,104,0.06)] transition-all duration-150 hover:-translate-y-0.5 hover:border-[#65B8FF] hover:bg-white hover:text-[#155EEF] hover:shadow-md hover:shadow-[#155EEF]/10 active:translate-y-0"
            >
              <span
                className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full transition-transform duration-150 group-hover:scale-105 ${getCategoryIconBg(item.id)}`}
              >
                <ServiceIcon category={item.id} sizeClass="h-4 w-4" />
              </span>
              <span>{item.label}</span>
            </button>
          ))}
        </div>
      </div>
    </header>
  );
}
