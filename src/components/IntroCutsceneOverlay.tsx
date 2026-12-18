import { FastForward } from 'lucide-react';

interface IntroCutsceneOverlayProps {
  progress: number;
  onSkip: () => void;
}

function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value));
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

export function IntroCutsceneOverlay({ progress, onSkip }: IntroCutsceneOverlayProps) {
  const p = clamp01(progress);

  // Smooth cinema letterbox bars in (0..0.04) and out (0.89..1.0)
  const barsFactor = smoothstep(0.0, 0.04, p) * (1 - smoothstep(0.89, 1.0, p));

  // Greeting fades in quickly (0.01..0.11), holds crisply across the flythrough (0.11..0.78),
  // and exits gracefully before landing in 1st-person control
  const titleIn = smoothstep(0.01, 0.11, p);
  const titleOut = 1 - smoothstep(0.78, 0.91, p);
  const titleOpacity = titleIn * titleOut;
  const titleShiftY = (1 - titleIn) * 14 - (1 - titleOut) * 10;

  const subIn = smoothstep(0.09, 0.21, p);
  const subOpacity = subIn * titleOut;

  return (
    <div
      data-testid="intro-cutscene"
      className="fixed inset-0 z-30 flex flex-col justify-between overflow-hidden select-none"
    >
      {/* Subtle top-sky atmospheric gradient so title gleams over the stars while leaving the portal clear */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'linear-gradient(180deg, rgba(6, 8, 14, 0.55) 0%, rgba(6, 8, 14, 0.34) 38%, rgba(6, 8, 14, 0.04) 70%, rgba(6, 8, 14, 0.28) 100%)',
          opacity: Math.max(0.32, titleOpacity),
        }}
      />

      {/* Top Cinema Letterbox Bar */}
      <div
        className="relative z-10 h-[9vh] min-h-[44px] max-h-[84px] w-full bg-[#06080E]"
        style={{
          transform: `translateY(${(barsFactor - 1) * 100}%)`,
        }}
      />

      {/* Upper-Center Greeting Lockup (keeps Bastion & Warp Portal completely clear below) */}
      <div className="pointer-events-none relative z-10 flex flex-1 flex-col items-center justify-start px-5 pt-[6vh] text-center sm:px-8 sm:pt-[7vh]">
        <div
          className="flex max-w-4xl flex-col items-center"
          style={{
            opacity: titleOpacity,
            transform: `translateY(${titleShiftY}px)`,
          }}
        >
          {/* Antique-gold flourish kicker */}
          <div className="mb-3 flex items-center gap-3 sm:mb-4 sm:gap-4">
            <span className="h-px w-8 bg-gradient-to-r from-transparent to-[#C8963E] sm:w-20" />
            <span className="h-2 w-2 rotate-45 border border-[#EAB308] bg-[#16120B]" />
            <span className="text-[10px] font-bold tracking-[0.26em] text-[#E5C178] uppercase sm:text-xs">
              Железный Бастион
            </span>
            <span className="h-2 w-2 rotate-45 border border-[#EAB308] bg-[#16120B]" />
            <span className="h-px w-8 bg-gradient-to-l from-transparent to-[#C8963E] sm:w-20" />
          </div>

          <h1
            data-testid="cutscene-title"
            className="font-display text-[1.9rem] font-extrabold leading-[1.12] tracking-tight text-[#F7F3EA] sm:text-5xl lg:text-[3.5rem]"
            style={{
              textWrap: 'balance',
              textShadow:
                '0 4px 26px rgba(0, 0, 0, 0.9), 0 0 38px rgba(200, 150, 62, 0.3)',
            }}
          >
            Добро пожаловать, воин
          </h1>

          <p
            className="mt-3 max-w-lg text-xs font-medium tracking-wide text-[#D4DCE8] sm:mt-4 sm:text-base"
            style={{
              opacity: subOpacity,
              textShadow: '0 2px 14px rgba(0, 0, 0, 0.95)',
            }}
          >
            Портал Варпа пробудился. Удержите башню любой ценой.
          </p>
        </div>
      </div>

      {/* Bottom Cinema Letterbox Bar with Progress Line & Skip Control */}
      <div
        className="relative z-10 flex h-[9vh] min-h-[54px] max-h-[84px] w-full items-center justify-between bg-[#06080E] px-5 sm:px-8"
        style={{
          transform: `translateY(${(1 - barsFactor) * 100}%)`,
        }}
      >
        {/* Cutscene Progress Hairline */}
        <div className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-[#1A2030]">
          <div
            className="h-full bg-gradient-to-r from-[#C8963E] via-[#F59E0B] to-[#D95326]"
            style={{ width: `${Math.round(p * 1000) / 10}%` }}
          />
        </div>

        <span className="hidden text-xs font-medium tracking-wider text-[#8C96A8] sm:inline">
          Вступительная сцена · Волна 1
        </span>

        <button
          type="button"
          data-testid="cutscene-skip"
          onClick={onSkip}
          className="ml-auto inline-flex min-h-[42px] cursor-pointer items-center gap-2 rounded-md border border-[#343D4F] bg-[#121721] px-4 py-2 text-xs font-bold tracking-wide text-[#E5E0D5] transition-colors hover:border-[#C8963E] hover:bg-[#1B202C] hover:text-[#FDE68A] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F59E0B]"
        >
          <FastForward className="h-3.5 w-3.5 text-[#F59E0B]" aria-hidden="true" />
          <span>Пропустить</span>
          <span className="hidden font-mono-code text-[10px] font-normal text-[#8C96A8] sm:inline">
            Enter / Esc
          </span>
        </button>
      </div>
    </div>
  );
}
