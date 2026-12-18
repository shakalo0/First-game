import { Code2, Home, Play, RotateCcw, Settings } from 'lucide-react';
import type { GameState, RunSummary } from '../game/types';

interface StatusModalsProps {
  state: GameState;
  summary: RunSummary | null;
  onResume: () => void;
  onRestart: () => void;
  onOpenSettings: () => void;
  onBackToTitle: () => void;
  onOpenRustCode: () => void;
}

export function StatusModals({
  state,
  summary,
  onResume,
  onRestart,
  onOpenSettings,
  onBackToTitle,
  onOpenRustCode,
}: StatusModalsProps) {
  if (state === 'paused') {
    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="pause-modal-title"
        className="fixed inset-0 z-30 flex items-center justify-center bg-[#0B0D11]/82 p-4"
      >
        <div className="w-full max-w-md rounded-lg border border-[#384152] bg-[#161A21] p-7 shadow-2xl">
          <h2
            id="pause-modal-title"
            className="font-display text-2xl font-bold tracking-tight text-[#F1EDE4]"
          >
            ПАУЗА
          </h2>
          <p className="mt-1.5 text-sm text-[#9BA3B4]">
            Бой приостановлен. Нажмите Esc или «Продолжить», чтобы вернуться к обороне башни.
          </p>

          <div className="mt-6 flex flex-col gap-2.5">
            <button
              type="button"
              onClick={onResume}
              className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-md bg-[#E05A2B] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#C94B20] whitespace-nowrap"
            >
              <Play className="h-4 w-4 fill-current" aria-hidden="true" />
              <span>Продолжить</span>
            </button>

            <button
              type="button"
              onClick={onRestart}
              className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-md border border-[#384152] bg-[#1F242E] px-5 py-2.5 text-sm font-semibold text-[#F1EDE4] transition-colors hover:bg-[#2A313E] whitespace-nowrap"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              <span>Начать заново</span>
            </button>

            <button
              type="button"
              onClick={onOpenSettings}
              className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-md border border-[#384152] bg-[#1A202B] px-5 py-2.5 text-sm font-semibold text-[#F1EDE4] transition-colors hover:bg-[#242C3A] whitespace-nowrap"
            >
              <Settings className="h-4 w-4 text-[#38BDF8]" aria-hidden="true" />
              <span>Настройки</span>
            </button>

            <button
              type="button"
              onClick={onOpenRustCode}
              className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-md border border-[#384152] bg-[#181C23] px-5 py-2.5 text-sm font-semibold text-[#E5E0D5] transition-colors hover:bg-[#212731] whitespace-nowrap"
            >
              <Code2 className="h-4 w-4 text-[#F59E0B]" aria-hidden="true" />
              <span>Код на Rust (macroquad)</span>
            </button>

            <button
              type="button"
              onClick={onBackToTitle}
              className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-md px-5 py-2 text-sm font-medium text-[#9BA3B4] transition-colors hover:text-[#F1EDE4] whitespace-nowrap"
            >
              <Home className="h-4 w-4" aria-hidden="true" />
              <span>В главное меню</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (state === 'gameover' && summary) {
    const kicker =
      summary.reason === 'victory'
        ? 'ПОРТАЛ ЗАПЕЧАТАН'
        : summary.reason === 'tower_destroyed'
          ? 'ЩИТ БАШНИ РАЗРУШЕН'
          : 'СТРАЖ ПОВЕРЖЕН';
    const heading =
      summary.reason === 'victory'
        ? 'ПОБЕДА!'
        : summary.reason === 'tower_destroyed'
          ? 'БАШНЯ ПАЛА'
          : 'ВЫ ПОГИБЛИ';

    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="gameover-modal-title"
        className="fixed inset-0 z-30 flex items-center justify-center bg-[#0B0D11]/85 p-4"
      >
        <div className="w-full max-w-md rounded-lg border border-[#384152] bg-[#161A21] p-7 shadow-2xl">
          <p className="text-xs font-semibold tracking-wider text-[#F59E0B]">
            {kicker}
          </p>
          <h2
            id="gameover-modal-title"
            className="font-display mt-1 text-2xl font-extrabold tracking-tight text-[#F1EDE4] sm:text-3xl"
          >
            {heading}
          </h2>

          {/* 3 Tabular Stat Tiles */}
          <div className="mt-5 grid grid-cols-3 gap-3 border-y border-[#2A303C] py-4">
            <div>
              <div className="text-[11px] font-semibold text-[#9BA3B4]">СЧЁТ</div>
              <div className="font-display mt-0.5 text-xl font-bold tabular-nums text-[#F59E0B]">
                {summary.score}
              </div>
            </div>
            <div>
              <div className="text-[11px] font-semibold text-[#9BA3B4]">РЕКОРД</div>
              <div className="font-display mt-0.5 text-xl font-bold tabular-nums text-[#F1EDE4]">
                {summary.bestScore}
              </div>
            </div>
            <div>
              <div className="text-[11px] font-semibold text-[#9BA3B4]">
                {summary.victory ? 'БАШНЯ' : 'ВОЛНА'}
              </div>
              <div className="font-display mt-0.5 text-xl font-bold tabular-nums text-[#F1EDE4]">
                {summary.victory
                  ? `${summary.towerHpPct}%`
                  : `${summary.wave}/${summary.maxWaves}`}
              </div>
            </div>
          </div>

          <div className="mt-3 flex items-center justify-between text-xs text-[#9BA3B4]">
            <span>Уничтожено монстров: {summary.kills}</span>
            <span className="tabular-nums">Время: {summary.elapsedSec}с</span>
          </div>

          <div className="mt-6 flex flex-col gap-2.5 sm:flex-row">
            <button
              type="button"
              data-start="true"
              onClick={onRestart}
              className="inline-flex min-h-[44px] flex-1 cursor-pointer items-center justify-center gap-2 rounded-md bg-[#E05A2B] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#C94B20] whitespace-nowrap"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              <span>Играть снова</span>
            </button>

            <button
              type="button"
              onClick={onBackToTitle}
              className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-md border border-[#384152] bg-[#1F242E] px-5 py-2.5 text-sm font-semibold text-[#E5E0D5] transition-colors hover:bg-[#2A313E] whitespace-nowrap"
            >
              <Home className="h-4 w-4" aria-hidden="true" />
              <span>В меню</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  return null;
}
