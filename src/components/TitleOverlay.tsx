import { Code2, Play, RotateCw, Settings } from 'lucide-react';
import { MAX_WAVES } from '../game/rules';
import type { SavedRunState } from '../game/types';

interface TitleOverlayProps {
  bestScore: number;
  savedRun: SavedRunState | null;
  onNewGame: () => void;
  onContinue: () => void;
  onOpenSettings: () => void;
  onOpenRustCode: () => void;
}

export function TitleOverlay({
  bestScore,
  savedRun,
  onNewGame,
  onContinue,
  onOpenSettings,
  onOpenRustCode,
}: TitleOverlayProps) {
  const continueSubtitle = savedRun
    ? savedRun.wavePhase === 'prep'
      ? `Перерыв · волна ${Math.min(MAX_WAVES, savedRun.wave + 1)} · ${savedRun.gold} зол.`
      : `Волна ${savedRun.wave}/${MAX_WAVES} · ${savedRun.gold} зол.`
    : 'Нет сохранённой игры';

  return (
    <div
      className="fixed inset-0 z-20 flex flex-col justify-between p-6 sm:p-10 lg:p-14"
      style={{
        background:
          'linear-gradient(92deg, rgba(8, 10, 16, 0.94) 0%, rgba(9, 12, 19, 0.78) 38%, rgba(9, 12, 19, 0.16) 72%, rgba(9, 12, 19, 0.34) 100%)',
      }}
    >
      {/* Subtle Top Readout Row */}
      <div className="flex items-center justify-between gap-4 text-xs tracking-wide text-[#9AA4B6]">
        <span>Оборона башни от 1-го лица · Warhammer Dark Fantasy</span>
        {bestScore > 0 && (
          <span className="font-mono-code tabular-nums text-[#FDE68A]">
            Рекорд · {bestScore}
          </span>
        )}
      </div>

      {/* Asymmetric Left-Third Hero Title Lockup (exposes live 3D Bastion & Portal on right) */}
      <div className="my-auto flex w-full max-w-lg flex-col items-start text-left">
        {/* Bespoke Bastion & Warp Crest */}
        <div className="mb-5 flex items-center gap-3.5">
          <svg
            viewBox="0 0 80 80"
            className="h-14 w-14 shrink-0 sm:h-16 sm:w-16"
            aria-hidden="true"
          >
            <polygon
              points="40,3 73,21 73,59 40,77 7,59 7,21"
              fill="#121620"
              stroke="#C8963E"
              strokeWidth="2.5"
            />
            <polygon
              points="40,9 67,24 67,56 40,71 13,56 13,24"
              fill="none"
              stroke="#C8963E"
              strokeWidth="0.9"
              opacity="0.45"
            />
            <circle
              cx="40"
              cy="39"
              r="18"
              fill="none"
              stroke="#C026D3"
              strokeWidth="2.5"
              opacity="0.88"
            />
            <polygon
              points="33,62 35,31 45,31 47,62"
              fill="#334155"
              stroke="#090C12"
              strokeWidth="1.5"
            />
            <polygon
              points="31,31 40,18 49,31"
              fill="#B91C1C"
              stroke="#D4A24B"
              strokeWidth="1.2"
            />
            <circle cx="40" cy="39" r="4.2" fill="#38BDF8" />
          </svg>

          <div className="h-px w-16 bg-[#C8963E]/65 sm:w-24" aria-hidden="true" />
        </div>

        <h1
          className="font-display text-4xl font-extrabold leading-[1.06] tracking-tight text-[#F3EFE6] sm:text-5xl lg:text-[3.6rem]"
          style={{
            textWrap: 'balance',
            textShadow: '0 6px 28px rgba(0, 0, 0, 0.65)',
          }}
        >
          Страж Башни 3D
        </h1>

        <p className="mt-4 max-w-md text-sm leading-relaxed text-[#BCC5D3] sm:text-[15px]">
          Удержите бастион перед ордами Варпа: сражайтесь с ножом, пистолетом и автоматом,
          укрепляйте защиту и закупайте арсенал в перерывах между волнами.
        </p>

        {/* Clean Single-Elevation Menu Action Stack */}
        <div className="mt-8 flex w-full max-w-sm flex-col gap-3">
          <button
            type="button"
            data-start="true"
            data-testid="menu-new-game"
            onClick={onNewGame}
            className="inline-flex min-h-[54px] w-full cursor-pointer items-center justify-between rounded-md border border-[#F59E0B]/45 bg-[#D95326] px-6 py-3 text-base font-bold text-white shadow-lg transition-all duration-150 hover:bg-[#C2451C] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F59E0B] active:translate-y-px"
          >
            <span className="inline-flex items-center gap-2.5 whitespace-nowrap">
              <Play className="h-4 w-4 fill-current" aria-hidden="true" />
              <span>Создать новую игру</span>
            </span>
            <span className="font-mono-code text-[11px] font-semibold tracking-wider text-white/80">
              Enter
            </span>
          </button>

          <button
            type="button"
            data-testid="menu-continue"
            disabled={!savedRun}
            onClick={onContinue}
            className="flex min-h-[56px] w-full cursor-pointer flex-col items-start justify-center rounded-md border border-[#C8963E]/55 bg-[#151820]/92 px-5 py-2.5 text-left transition-all duration-150 hover:border-[#EAB308] hover:bg-[#1E2028] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F59E0B] disabled:cursor-not-allowed disabled:border-[#252B36] disabled:bg-[#10131A]/80 disabled:text-[#64748B]"
          >
            <span className="inline-flex w-full items-center justify-between text-sm font-bold text-[#FDE68A] disabled:text-[#64748B]">
              <span className="inline-flex items-center gap-2 whitespace-nowrap">
                <RotateCw className="h-4 w-4" aria-hidden="true" />
                <span>Продолжить</span>
              </span>
              {savedRun && (
                <span className="font-mono-code text-[11px] font-medium text-[#D4A24B]">
                  Сохранение
                </span>
              )}
            </span>
            <span className="font-mono-code mt-0.5 text-[11px] font-medium tabular-nums text-[#9AA4B6]">
              {continueSubtitle}
            </span>
          </button>

          <div className="grid grid-cols-2 gap-2.5 pt-0.5">
            <button
              type="button"
              data-testid="menu-settings"
              onClick={onOpenSettings}
              className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-md border border-[#2F3747] bg-[#131720]/92 px-4 py-2.5 text-sm font-semibold text-[#E5E0D5] transition-colors duration-150 hover:border-[#4B5870] hover:bg-[#1C2230] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F59E0B] whitespace-nowrap"
            >
              <Settings className="h-4 w-4 text-[#38BDF8]" aria-hidden="true" />
              <span>Настройки</span>
            </button>

            <button
              type="button"
              data-testid="menu-rust-code"
              onClick={onOpenRustCode}
              className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-md border border-[#2F3747] bg-[#131720]/92 px-4 py-2.5 text-sm font-semibold text-[#CBD5E1] transition-colors duration-150 hover:border-[#C8963E]/60 hover:bg-[#1C2230] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F59E0B] whitespace-nowrap"
            >
              <Code2 className="h-4 w-4 text-[#F59E0B]" aria-hidden="true" />
              <span>Код на Rust</span>
            </button>
          </div>
        </div>
      </div>

      {/* Single Clean Controls Line */}
      <div className="flex flex-wrap items-center justify-between gap-3 text-xs tracking-wide text-[#9AA4B6]">
        <span>
          WASD Движение · Мышь Обзор · ЛКМ Атака · B Магазин · G Старт волны · R Перезарядка
        </span>
      </div>
    </div>
  );
}
