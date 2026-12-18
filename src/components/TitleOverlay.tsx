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
      ? `Перерыв перед волной ${Math.min(MAX_WAVES, savedRun.wave + 1)} · ${savedRun.gold} зол.`
      : `Волна ${savedRun.wave}/${MAX_WAVES} · ${savedRun.gold} зол.`
    : 'Нет сохранённой игры';

  return (
    <div
      className="fixed inset-0 z-20 flex flex-col justify-between p-6 sm:p-10"
      style={{
        background:
          'radial-gradient(circle at 50% 42%, rgba(11, 14, 20, 0.42) 0%, rgba(11, 14, 20, 0.88) 80%)',
      }}
    >
      {/* Top Bar */}
      <div className="flex items-center justify-between gap-4 text-xs text-[#9BA3B4]">
        <span>Оборона башни от 1-го лица · Warhammer Dark Fantasy</span>
        {bestScore > 0 && (
          <span className="tabular-nums text-[#FDE68A]">
            Рекорд: {bestScore}
          </span>
        )}
      </div>

      {/* Centered Emblem & Main Menu Actions */}
      <div className="mx-auto flex w-full max-w-md flex-col items-center text-center">
        {/* Custom SVG Bastion & Warp Portal Crest */}
        <svg
          viewBox="0 0 96 96"
          className="mb-4 h-20 w-20 sm:h-24 sm:w-24"
          aria-hidden="true"
        >
          <polygon
            points="48,4 86,26 86,70 48,92 10,70 10,26"
            fill="#161A22"
            stroke="#C8963E"
            strokeWidth="3"
          />
          <circle
            cx="48"
            cy="46"
            r="22"
            fill="none"
            stroke="#C026D3"
            strokeWidth="3"
            opacity="0.85"
          />
          <polygon
            points="40,74 42,36 54,36 56,74"
            fill="#334155"
            stroke="#0B0D11"
            strokeWidth="2"
          />
          <polygon
            points="38,36 48,22 58,36"
            fill="#B91C1C"
            stroke="#C8963E"
            strokeWidth="1.5"
          />
          <circle cx="48" cy="46" r="5" fill="#38BDF8" />
        </svg>

        <h1
          className="font-display text-3xl font-extrabold tracking-tight text-[#F1EDE4] sm:text-5xl"
          style={{ textWrap: 'balance' }}
        >
          СТРАЖ БАШНИ 3D
        </h1>

        <p className="mt-2.5 max-w-sm text-sm leading-relaxed text-[#B6BECA]">
          Держите оборону против орд Варпа, закупайте арсенал в перерывах между волнами и
          укрепляйте башню.
        </p>

        {/* Primary Menu Stack */}
        <div className="mt-7 flex w-full flex-col gap-3">
          <button
            type="button"
            data-start="true"
            data-testid="menu-new-game"
            onClick={onNewGame}
            className="inline-flex min-h-[50px] w-full cursor-pointer items-center justify-center gap-2.5 rounded-md bg-[#E05A2B] px-6 py-3 text-base font-bold text-[#FFFFFF] transition-colors hover:bg-[#C94B20] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F59E0B]"
          >
            <Play className="h-4 w-4 fill-current" aria-hidden="true" />
            <span>Создать новую игру</span>
          </button>

          <button
            type="button"
            data-testid="menu-continue"
            disabled={!savedRun}
            onClick={onContinue}
            className="flex min-h-[52px] w-full cursor-pointer flex-col items-center justify-center rounded-md border border-[#C8963E]/65 bg-[#1B1914] px-6 py-2.5 text-[#FDE68A] transition-colors hover:border-[#F59E0B] hover:bg-[#242018] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F59E0B] disabled:cursor-not-allowed disabled:border-[#2A303C] disabled:bg-[#14171F]/80 disabled:text-[#64748B]"
          >
            <span className="inline-flex items-center gap-2 text-sm font-bold">
              <RotateCw className="h-4 w-4" aria-hidden="true" />
              <span>Продолжить</span>
            </span>
            <span className="font-mono-code mt-0.5 text-[11px] font-medium tabular-nums opacity-85">
              {continueSubtitle}
            </span>
          </button>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <button
              type="button"
              data-testid="menu-settings"
              onClick={onOpenSettings}
              className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-md border border-[#384152] bg-[#181C24] px-4 py-2.5 text-sm font-semibold text-[#E5E0D5] transition-colors hover:border-[#525E75] hover:bg-[#212731] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F59E0B] whitespace-nowrap"
            >
              <Settings className="h-4 w-4 text-[#38BDF8]" aria-hidden="true" />
              <span>Настройки</span>
            </button>

            <button
              type="button"
              data-testid="menu-rust-code"
              onClick={onOpenRustCode}
              className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-md border border-[#2F3747] bg-[#141820] px-4 py-2.5 text-sm font-semibold text-[#CBD5E1] transition-colors hover:border-[#525E75] hover:bg-[#1D232E] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F59E0B] whitespace-nowrap"
            >
              <Code2 className="h-4 w-4 text-[#F59E0B]" aria-hidden="true" />
              <span>Код на Rust</span>
            </button>
          </div>
        </div>
      </div>

      {/* Inline Controls Hint */}
      <div className="text-center text-xs tracking-wide text-[#9BA3B4]">
        WASD Движение · Мышь Обзор · ЛКМ Атака · B Магазин · G Старт волны · R Перезарядка
      </div>
    </div>
  );
}
