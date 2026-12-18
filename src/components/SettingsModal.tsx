import { RotateCcw, SlidersHorizontal, Volume2, VolumeX, X } from 'lucide-react';
import { DEFAULT_SETTINGS } from '../game/rules';
import type { CrosshairColor, GameSettings } from '../game/types';

interface SettingsModalProps {
  open: boolean;
  settings: GameSettings;
  onChange: (next: GameSettings) => void;
  onClose: () => void;
}

const CROSSHAIR_SWATCHES: { color: CrosshairColor; label: string }[] = [
  { color: '#F1EDE4', label: 'Слоновая кость' },
  { color: '#38BDF8', label: 'Лазурный' },
  { color: '#10B981', label: 'Изумрудный' },
  { color: '#F59E0B', label: 'Янтарный' },
  { color: '#EF4444', label: 'Алый' },
];

export function SettingsModal({ open, settings, onChange, onClose }: SettingsModalProps) {
  if (!open) return null;

  const update = <K extends keyof GameSettings>(key: K, value: GameSettings[K]) => {
    onChange({ ...settings, [key]: value });
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-modal-title"
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#090B10]/90 p-3 sm:p-6"
    >
      <div className="flex max-h-[92vh] w-full max-w-lg flex-col overflow-hidden rounded-lg border border-[#384152] bg-[#141820] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between gap-4 border-b border-[#262C38] px-5 py-4">
          <div className="flex items-center gap-2.5">
            <SlidersHorizontal className="h-5 w-5 text-[#F59E0B]" aria-hidden="true" />
            <div>
              <h2
                id="settings-modal-title"
                className="font-display text-xl font-bold tracking-tight text-[#F1EDE4]"
              >
                НАСТРОЙКИ
              </h2>
              <p className="text-xs text-[#9BA3B4]">
                Управление, камера, звук и внешний вид прицела
              </p>
            </div>
          </div>

          <button
            type="button"
            aria-label="Закрыть настройки"
            data-testid="settings-close"
            onClick={onClose}
            className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-md border border-[#384152] bg-[#1C212C] text-[#CBD5E1] transition-colors hover:border-[#E05A2B] hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-5 overflow-y-auto p-5">
          {/* Mouse Sensitivity */}
          <div className="rounded-md border border-[#262C38] bg-[#10141B] p-4">
            <div className="mb-2 flex items-center justify-between">
              <label htmlFor="setting-sensitivity" className="text-sm font-semibold text-[#F1EDE4]">
                Чувствительность мыши
              </label>
              <span
                data-testid="settings-sensitivity-value"
                className="font-mono-code text-sm font-bold tabular-nums text-[#38BDF8]"
              >
                {settings.sensitivity.toFixed(1)}×
              </span>
            </div>
            <input
              id="setting-sensitivity"
              type="range"
              min={0.4}
              max={2.2}
              step={0.1}
              value={settings.sensitivity}
              onChange={(e) => update('sensitivity', Number(e.target.value))}
              className="h-2 w-full cursor-pointer appearance-none rounded-sm bg-[#262C38] accent-[#E05A2B]"
            />
            <div className="mt-1.5 flex justify-between text-[11px] text-[#9BA3B4]">
              <span>Медленно (0.4)</span>
              <span>Быстро (2.2)</span>
            </div>
          </div>

          {/* Field of View */}
          <div className="rounded-md border border-[#262C38] bg-[#10141B] p-4">
            <div className="mb-2 flex items-center justify-between">
              <label htmlFor="setting-fov" className="text-sm font-semibold text-[#F1EDE4]">
                Угол обзора (FOV)
              </label>
              <span
                data-testid="settings-fov-value"
                className="font-mono-code text-sm font-bold tabular-nums text-[#38BDF8]"
              >
                {settings.fov}°
              </span>
            </div>
            <input
              id="setting-fov"
              type="range"
              min={60}
              max={90}
              step={1}
              value={settings.fov}
              onChange={(e) => update('fov', Number(e.target.value))}
              className="h-2 w-full cursor-pointer appearance-none rounded-sm bg-[#262C38] accent-[#E05A2B]"
            />
            <div className="mt-1.5 flex justify-between text-[11px] text-[#9BA3B4]">
              <span>Узкий (60°)</span>
              <span>Широкий (90°)</span>
            </div>
          </div>

          {/* Audio Volume & Mute */}
          <div className="rounded-md border border-[#262C38] bg-[#10141B] p-4">
            <div className="mb-2 flex items-center justify-between gap-3">
              <label htmlFor="setting-volume" className="text-sm font-semibold text-[#F1EDE4]">
                Громкость эффектов
              </label>
              <div className="flex items-center gap-2">
                <span className="font-mono-code text-sm font-bold tabular-nums text-[#F59E0B]">
                  {settings.muted ? '0%' : `${Math.round(settings.volume * 100)}%`}
                </span>
                <button
                  type="button"
                  data-testid="settings-mute-toggle"
                  aria-label={settings.muted ? 'Включить звук' : 'Выключить звук'}
                  onClick={() => update('muted', !settings.muted)}
                  className={`flex h-9 w-9 cursor-pointer items-center justify-center rounded-md border transition-colors ${
                    settings.muted
                      ? 'border-[#EF4444] bg-[#2C1618] text-[#FCA5A5]'
                      : 'border-[#384152] bg-[#1A202B] text-[#E5E0D5] hover:border-[#F59E0B]'
                  }`}
                >
                  {settings.muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
                </button>
              </div>
            </div>
            <input
              id="setting-volume"
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={settings.volume}
              onChange={(e) => {
                const v = Number(e.target.value);
                onChange({ ...settings, volume: v, muted: v === 0 ? true : false });
              }}
              className="h-2 w-full cursor-pointer appearance-none rounded-sm bg-[#262C38] accent-[#F59E0B]"
            />
          </div>

          {/* Crosshair Color */}
          <div className="rounded-md border border-[#262C38] bg-[#10141B] p-4">
            <div className="mb-3 flex items-center justify-between">
              <span className="text-sm font-semibold text-[#F1EDE4]">Цвет прицела</span>
              {/* Mini live preview */}
              <div className="relative h-8 w-8 rounded-xs border border-[#2B3240] bg-[#0B0E14]">
                <span
                  className="absolute left-1/2 top-1/2 h-1 w-1 -translate-x-1/2 -translate-y-1/2 rounded-full"
                  style={{ backgroundColor: settings.crosshairColor }}
                />
                <span
                  className="absolute left-1/2 top-1 h-1.5 w-0.5 -translate-x-1/2"
                  style={{ backgroundColor: settings.crosshairColor }}
                />
                <span
                  className="absolute bottom-1 left-1/2 h-1.5 w-0.5 -translate-x-1/2"
                  style={{ backgroundColor: settings.crosshairColor }}
                />
                <span
                  className="absolute left-1 top-1/2 h-0.5 w-1.5 -translate-y-1/2"
                  style={{ backgroundColor: settings.crosshairColor }}
                />
                <span
                  className="absolute right-1 top-1/2 h-0.5 w-1.5 -translate-y-1/2"
                  style={{ backgroundColor: settings.crosshairColor }}
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              {CROSSHAIR_SWATCHES.map((sw) => {
                const active = settings.crosshairColor === sw.color;
                return (
                  <button
                    key={sw.color}
                    type="button"
                    aria-label={`Цвет прицела: ${sw.label}`}
                    onClick={() => update('crosshairColor', sw.color)}
                    className={`flex min-h-[40px] cursor-pointer items-center gap-2 rounded-md border px-3 py-1.5 text-xs font-semibold transition-colors ${
                      active
                        ? 'border-[#E05A2B] bg-[#1F2430] text-white'
                        : 'border-[#2E3646] bg-[#161B24] text-[#9BA3B4] hover:border-[#525E75] hover:text-[#F1EDE4]'
                    }`}
                  >
                    <span
                      className="h-3.5 w-3.5 rounded-full border border-black/40"
                      style={{ backgroundColor: sw.color }}
                    />
                    <span>{sw.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between gap-3 border-t border-[#262C38] bg-[#11141B] px-5 py-3">
          <button
            type="button"
            onClick={() => onChange({ ...DEFAULT_SETTINGS })}
            className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-md border border-[#384152] bg-[#181D27] px-3.5 py-2 text-xs font-semibold text-[#CBD5E1] transition-colors hover:border-[#64748B] hover:text-white"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Сбросить</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="inline-flex min-h-[44px] cursor-pointer items-center justify-center rounded-md bg-[#E05A2B] px-5 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#C94B20]"
          >
            Готово
          </button>
        </div>
      </div>
    </div>
  );
}
