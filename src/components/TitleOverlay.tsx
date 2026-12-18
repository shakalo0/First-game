import { Code2, Play } from 'lucide-react';

interface TitleOverlayProps {
  bestScore: number;
  onStart: () => void;
  onOpenRustCode: () => void;
}

export function TitleOverlay({ bestScore, onStart, onOpenRustCode }: TitleOverlayProps) {
  return (
    <div
      className="fixed inset-0 z-20 flex flex-col justify-between p-6 sm:p-10"
      style={{
        background:
          'radial-gradient(circle at 50% 44%, rgba(13, 16, 21, 0.52) 0%, rgba(13, 16, 21, 0.88) 78%)',
      }}
    >
      {/* Top safe spacer with optional best record as plain unboxed text */}
      <div className="flex items-center justify-between text-xs text-[#9BA3B4]">
        <span>От 1-го лица · Three.js 3D · Rust macroquad</span>
        {bestScore > 0 && (
          <span className="tabular-nums text-[#D8CFC0]">
            Лучший счёт: {bestScore}
          </span>
        )}
      </div>

      {/* Centered Emblem & Primary Start Lockup */}
      <div className="mx-auto flex max-w-xl flex-col items-center text-center">
        {/* Custom SVG Tower & Portal Crest */}
        <svg
          viewBox="0 0 96 96"
          className="mb-5 h-20 w-20 sm:h-24 sm:w-24"
          aria-hidden="true"
        >
          <polygon
            points="48,4 86,26 86,70 48,92 10,70 10,26"
            fill="#1A1F28"
            stroke="#E05A2B"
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
          {/* Bastion Tower Silhouette */}
          <polygon
            points="40,74 42,36 54,36 56,74"
            fill="#334155"
            stroke="#0B0D11"
            strokeWidth="2"
          />
          <polygon
            points="38,36 48,22 58,36"
            fill="#E05A2B"
            stroke="#0B0D11"
            strokeWidth="2"
          />
          <circle cx="48" cy="46" r="5" fill="#38BDF8" />
        </svg>

        <h1
          className="font-display text-3xl font-extrabold tracking-tight text-[#F1EDE4] sm:text-5xl"
          style={{ textWrap: 'balance' }}
        >
          СТРАЖ БАШНИ 3D
        </h1>

        <p className="mt-3 max-w-md text-sm leading-relaxed text-[#B6BECA] sm:text-base">
          Защищайте башню от 1-го лица: начните с ножа, зарабатывайте золото и покупайте пистолет,
          автомат, улучшения оружия и защиту башни в магазине. Монстры наступают из портала и с
          каждой волной становятся сильнее.
        </p>

        <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            data-start="true"
            onClick={onStart}
            className="inline-flex min-h-[44px] cursor-pointer items-center gap-2.5 rounded-md bg-[#E05A2B] px-6 py-2.5 text-sm font-semibold text-[#FFFFFF] transition-colors hover:bg-[#C94B20] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F59E0B] whitespace-nowrap shrink-0"
          >
            <Play className="h-4 w-4 fill-current" aria-hidden="true" />
            <span>Начать оборону</span>
          </button>

          <button
            type="button"
            onClick={onOpenRustCode}
            className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-md border border-[#384152] bg-[#181C23] px-5 py-2.5 text-sm font-semibold text-[#E5E0D5] transition-colors hover:border-[#525E75] hover:bg-[#212731] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F59E0B] whitespace-nowrap shrink-0"
          >
            <Code2 className="h-4 w-4 text-[#F59E0B]" aria-hidden="true" />
            <span>Код на Rust (macroquad)</span>
          </button>
        </div>
      </div>

      {/* Single flat borderless inline control hint */}
      <div className="text-center text-xs tracking-wide text-[#9BA3B4]">
        WASD Движение · Мышь Обзор · ЛКМ Атака · B Магазин · 1/2/3 Оружие · R Перезарядка
      </div>
    </div>
  );
}
