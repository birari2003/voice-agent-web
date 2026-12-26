import { TranslationBundle } from "../data/translations";

interface FooterProps {
  t: TranslationBundle;
}

export function Footer({ t }: FooterProps) {
  return (
    <footer className="relative z-30 mt-auto w-full">
      {/* Gentle sweeping curved white wave edge matching reference footer */}
      <svg
        viewBox="0 0 1440 62"
        preserveAspectRatio="none"
        aria-hidden="true"
        className="pointer-events-none block h-8 w-full sm:h-11 lg:h-12"
      >
        <path
          d="M0 44C230 10 470 60 760 28C1040 -4 1260 -8 1440 12V62H0V44Z"
          fill="rgba(255,255,255,0.94)"
        />
        <path
          d="M0 50C250 18 490 64 780 34C1060 6 1280 2 1440 18"
          stroke="rgba(101,184,255,0.48)"
          strokeWidth="2.2"
          fill="none"
        />
      </svg>

      <div className="bg-white/94 backdrop-blur-md">
        <div className="mx-auto flex max-w-[1440px] flex-col items-start justify-between gap-3 px-5 pb-3.5 pt-0.5 sm:flex-row sm:items-end sm:px-8 lg:px-10">
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
            <p className="text-[12.5px] font-bold tracking-wide text-[#0E2668] sm:text-[13.5px]">
              {t.footerLine}
            </p>
            <span className="text-[10.5px] font-medium text-[#0E2668]/45">
              {t.footerDemoNote}
            </span>
          </div>

          <div className="flex items-end gap-4 self-end sm:gap-5">
            {/* Detailed fine-line Assam heritage architecture skyline */}
            <svg
              width="250"
              height="44"
              viewBox="0 0 250 44"
              fill="none"
              aria-hidden="true"
              className="hidden h-10 w-auto text-[#0E2668]/78 md:block"
            >
              <path d="M2 42H248" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
              {/* Left pavilion */}
              <path d="M16 42V28H46V42M20 28V22L31 15L42 22V28M26 42V33C26 30 36 30 36 33V42" stroke="currentColor" strokeWidth="1.25" strokeLinecap="round" strokeLinejoin="round" />
              {/* Arch colonnade */}
              <path d="M52 42V29H82V42M57 42V35C57 32 63 32 63 35V42M67 42V35C67 32 73 32 73 35V42M55 29C57 21 77 21 79 29M67 22V17" stroke="currentColor" strokeWidth="1.25" strokeLinecap="round" strokeLinejoin="round" />
              {/* Central Rang Ghar inspired grand dome */}
              <path d="M88 42V23H134V42M94 23C94 12 128 12 128 23M111 13V6M98 42V32C98 28 106 28 106 32V42M116 42V32C116 28 124 28 124 32V42M88 26H134" stroke="currentColor" strokeWidth="1.35" strokeLinecap="round" strokeLinejoin="round" />
              {/* Right arched wing */}
              <path d="M140 42V27H170V42M145 27C147 19 163 19 165 27M155 20V14M146 42V34C146 31 152 31 152 34V42M158 42V34C158 31 164 31 164 34V42" stroke="currentColor" strokeWidth="1.25" strokeLinecap="round" strokeLinejoin="round" />
              {/* Sivadol shikhara tower */}
              <path d="M178 42V25H200V42M180 25L189 4L198 25M183 18H195M185 12H193M189 4V2M185 42V34C185 31 193 31 193 34V42" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
              {/* Side gate */}
              <path d="M206 42V30H234V42M210 30C212 24 228 24 230 30M215 42V35H225V42" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>

            <div className="-rotate-2 pb-0.5 text-right">
              <p
                style={{ fontFamily: "var(--font-script)" }}
                className="text-[26px] font-bold leading-[0.82] text-[#0E2668]"
              >
                {t.footerTaglineTop}
              </p>
              <p
                style={{ fontFamily: "var(--font-script)" }}
                className="text-[19px] font-bold leading-tight text-[#0E2668]"
              >
                {t.footerTaglineBottom}
              </p>
              <svg width="118" height="8" viewBox="0 0 118 8" fill="none" aria-hidden="true" className="ml-auto -mt-0.5">
                <path d="M2 6C36 2 76 1 116 3" stroke="url(#assamRibbonV2)" strokeWidth="2.5" strokeLinecap="round" />
                <defs>
                  <linearGradient id="assamRibbonV2" x1="2" y1="5" x2="116" y2="3" gradientUnits="userSpaceOnUse">
                    <stop stopColor="#16B981" />
                    <stop offset="0.52" stopColor="#F59E0B" />
                    <stop offset="1" stopColor="#155EEF" />
                  </linearGradient>
                </defs>
              </svg>
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
}
