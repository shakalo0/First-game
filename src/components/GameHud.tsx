import {
  Clock,
  Coins,
  Pause,
  RotateCcw,
  Shield,
  ShoppingBag,
  User,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import { WEAPON_SPECS, formatTimerMMSS } from '../game/rules';
import type { CrosshairColor, HudSnapshot, WeaponId } from '../game/types';

interface GameHudProps {
  hud: HudSnapshot;
  muted: boolean;
  crosshairColor: CrosshairColor;
  onToggleMute: () => void;
  onTogglePause: () => void;
  onOpenShop: () => void;
  onStartNextWaveEarly: () => void;
  onRestart: () => void;
  onSelectWeapon: (weapon: WeaponId) => void;
}

const WEAPON_ORDER: WeaponId[] = ['knife', 'pistol', 'rifle'];

export function GameHud({
  hud,
  muted,
  crosshairColor,
  onToggleMute,
  onTogglePause,
  onOpenShop,
  onStartNextWaveEarly,
  onRestart,
  onSelectWeapon,
}: GameHudProps) {
  const towerPct = Math.max(0, Math.min(100, (hud.towerHp / hud.towerMaxHp) * 100));
  const playerPct = Math.max(0, Math.min(100, (hud.playerHp / hud.playerMaxHp) * 100));
  const isCritical = hud.playerHp <= 25 || hud.towerHp <= 25;

  return (
    <div className="pointer-events-none fixed inset-0 z-10 select-none">
      {/* Peripheral critical HP/Tower vignette */}
      {isCritical && (
        <div
          className="fixed inset-0"
          style={{
            background:
              'radial-gradient(circle at 50% 50%, rgba(220, 38, 38, 0) 58%, rgba(185, 28, 28, 0.34) 100%)',
          }}
        />
      )}

      {/* Center First-Person Crosshair + Hitmarker */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2"
      >
        <div className="relative h-8 w-8">
          <span
            className="absolute left-1/2 top-1/2 h-1 w-1 -translate-x-1/2 -translate-y-1/2 rounded-full shadow-[0_0_4px_rgba(0,0,0,0.9)]"
            style={{ backgroundColor: crosshairColor }}
          />
          <span
            className="absolute left-1/2 top-0.5 h-2 w-0.5 -translate-x-1/2 opacity-90"
            style={{ backgroundColor: crosshairColor }}
          />
          <span
            className="absolute bottom-0.5 left-1/2 h-2 w-0.5 -translate-x-1/2 opacity-90"
            style={{ backgroundColor: crosshairColor }}
          />
          <span
            className="absolute left-0.5 top-1/2 h-0.5 w-2 -translate-y-1/2 opacity-90"
            style={{ backgroundColor: crosshairColor }}
          />
          <span
            className="absolute right-0.5 top-1/2 h-0.5 w-2 -translate-y-1/2 opacity-90"
            style={{ backgroundColor: crosshairColor }}
          />

          {hud.hitMarkerActive && (
            <>
              <span className="absolute left-1 top-1 h-2.5 w-0.5 rotate-45 bg-[#F59E0B]" />
              <span className="absolute right-1 top-1 h-2.5 w-0.5 -rotate-45 bg-[#F59E0B]" />
              <span className="absolute bottom-1 left-1 h-2.5 w-0.5 -rotate-45 bg-[#F59E0B]" />
              <span className="absolute bottom-1 right-1 h-2.5 w-0.5 rotate-45 bg-[#F59E0B]" />
            </>
          )}
        </div>
      </div>

      {/* Top Perimeter HUD */}
      <div className="flex items-start justify-between gap-2 px-3 pt-2.5 sm:gap-3 sm:px-6 sm:pt-4">
        {/* Top-Left: Tower HP + Player Armor HP + Gold */}
        <div className="flex flex-col gap-1.5 sm:gap-2">
          {/* Tower Integrity */}
          <div className="flex items-center gap-1.5 sm:gap-2">
            <Shield className="h-4 w-4 shrink-0 text-[#38BDF8]" aria-hidden="true" />
            <div className="flex flex-col gap-0.5">
              <div className="flex items-baseline justify-between gap-2 sm:gap-3">
                <span className="hud-text-stroke text-[10px] font-bold tracking-wider text-[#BAE6FD] sm:text-[11px]">
                  БАШНЯ{hud.towerDefenseLevel > 1 ? ` · УР.${hud.towerDefenseLevel}` : ''}
                </span>
                <span
                  data-testid="hud-tower-hp"
                  className="hud-text-stroke font-mono-code text-[11px] font-bold tabular-nums text-[#F1EDE4] sm:text-xs"
                >
                  {hud.towerHp}/{hud.towerMaxHp}
                </span>
              </div>
              <div className="h-2 w-28 overflow-hidden rounded-xs border border-[#0B0D11] bg-[#161B24] sm:h-2.5 sm:w-44">
                <div
                  className="h-full transition-transform duration-100"
                  style={{
                    width: '100%',
                    transform: `scaleX(${towerPct / 100})`,
                    transformOrigin: 'left',
                    backgroundColor: towerPct > 35 ? '#38BDF8' : '#EF4444',
                  }}
                />
              </div>
            </div>
          </div>

          {/* Player Health */}
          <div className="flex items-center gap-1.5 sm:gap-2">
            <User className="h-4 w-4 shrink-0 text-[#E05A2B]" aria-hidden="true" />
            <div className="flex flex-col gap-0.5">
              <div className="flex items-baseline justify-between gap-2 sm:gap-3">
                <span className="hud-text-stroke text-[10px] font-bold tracking-wider text-[#FDBA74] sm:text-[11px]">
                  СТРАЖ
                </span>
                <span
                  data-testid="hud-player-hp"
                  className="hud-text-stroke font-mono-code text-[11px] font-bold tabular-nums text-[#F1EDE4] sm:text-xs"
                >
                  {hud.playerHp}/{hud.playerMaxHp}
                </span>
              </div>
              <div className="h-1.5 w-28 overflow-hidden rounded-xs border border-[#0B0D11] bg-[#161B24] sm:h-2 sm:w-44">
                <div
                  className="h-full transition-transform duration-100"
                  style={{
                    width: '100%',
                    transform: `scaleX(${playerPct / 100})`,
                    transformOrigin: 'left',
                    backgroundColor: playerPct > 35 ? '#E05A2B' : '#EF4444',
                  }}
                />
              </div>
            </div>
          </div>

          {/* Gold Counter */}
          <div className="flex items-center gap-1.5 pt-0.5 sm:gap-2">
            <Coins className="h-4 w-4 shrink-0 text-[#F59E0B]" aria-hidden="true" />
            <span className="hud-text-stroke text-[10px] font-bold tracking-wider text-[#FDE68A] sm:text-[11px]">
              ЗОЛОТО
            </span>
            <span
              data-testid="hud-gold"
              className="hud-text-stroke font-mono-code text-xs font-bold tabular-nums text-[#FDE68A] sm:text-sm"
            >
              {hud.gold}
            </span>
          </div>
        </div>

        {/* Top-Center: Boss Bar, Intermission Timer + Start Early, or Banner */}
        <div className="flex flex-col items-center">
          {hud.wavePhase === 'prep' ? (
            <div className="pointer-events-auto fixed left-1/2 top-24 flex -translate-x-1/2 flex-col items-center gap-1.5 rounded-md border border-[#38BDF8]/55 bg-[#0F1724]/92 px-3 py-2 text-center shadow-lg md:static md:translate-x-0">
              <div className="flex items-center gap-1.5 text-[11px] font-bold tracking-wide text-[#BAE6FD]">
                <Clock className="h-3.5 w-3.5 text-[#38BDF8]" aria-hidden="true" />
                <span>ВОЛНА {hud.nextWave} ЧЕРЕЗ</span>
                <span
                  data-testid="hud-prep-timer"
                  className="font-mono-code text-xs font-extrabold tabular-nums text-[#FDE68A]"
                >
                  {formatTimerMMSS(hud.prepTimer)}
                </span>
              </div>
              <button
                type="button"
                tabIndex={-1}
                data-testid="hud-start-wave-early"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onStartNextWaveEarly();
                }}
                className="inline-flex min-h-[36px] cursor-pointer items-center justify-center gap-1.5 rounded-sm bg-[#E05A2B] px-3 py-1 text-[11px] font-bold text-white transition-colors hover:bg-[#C94B20] whitespace-nowrap"
              >
                <Zap className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                <span>
                  Начать волну [G]
                  {hud.earlyStartBonus > 0 ? ` · +${hud.earlyStartBonus} зол.` : ''}
                </span>
              </button>
            </div>
          ) : hud.bossHpRatio !== null ? (
            <div className="hidden flex-col items-center gap-1 md:flex">
              <span className="hud-text-stroke text-xs font-bold tracking-wider text-[#F472B6]">
                ЛОРД ПОРТАЛА
              </span>
              <div className="h-3 w-64 overflow-hidden rounded-xs border border-[#0B0D11] bg-[#181C23]">
                <div
                  className="h-full bg-[#D946EF] transition-transform duration-100"
                  style={{
                    width: '100%',
                    transform: `scaleX(${hud.bossHpRatio})`,
                    transformOrigin: 'left',
                  }}
                />
              </div>
            </div>
          ) : (
            hud.bannerText && (
              <div className="hud-text-stroke hidden font-display text-sm font-bold tracking-wide text-[#F1EDE4] md:block">
                {hud.bannerText}
              </div>
            )
          )}
        </div>

        {/* Top-Right: Wave, Enemies, Score & Controls (including Shop) */}
        <div className="flex flex-col-reverse items-end gap-1.5 sm:flex-row sm:items-center sm:gap-4">
          <div className="flex items-baseline gap-2.5 sm:gap-4">
            <div className="flex items-baseline gap-1">
              <span className="hud-text-stroke text-[10px] font-semibold text-[#9BA3B4] sm:text-[11px]">
                ВОЛНА
              </span>
              <span
                data-testid="hud-wave"
                className="hud-text-stroke font-display text-sm font-bold tabular-nums text-[#F1EDE4] sm:text-xl"
              >
                {hud.wave}/{hud.maxWaves}
              </span>
            </div>

            <div className="hidden items-baseline gap-1.5 sm:flex">
              <span className="hud-text-stroke text-[11px] font-semibold text-[#9BA3B4]">
                ВРАГИ
              </span>
              <span
                data-testid="hud-enemies"
                className="hud-text-stroke font-mono-code text-sm font-bold tabular-nums text-[#E5E0D5]"
              >
                {hud.monstersRemaining}
              </span>
            </div>

            <div className="flex items-baseline gap-1">
              <span className="hud-text-stroke text-[10px] font-semibold text-[#9BA3B4] sm:text-[11px]">
                СЧЁТ
              </span>
              <span
                data-testid="hud-score"
                className="hud-text-stroke font-display text-sm font-bold tabular-nums text-[#F59E0B] sm:text-xl"
              >
                {hud.score}
              </span>
            </div>
          </div>

          <div className="pointer-events-auto flex items-center gap-1.5">
            <button
              type="button"
              tabIndex={-1}
              data-testid="hud-open-shop"
              aria-label="Магазин (B)"
              title="Магазин (B)"
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenShop();
              }}
              className="flex h-11 cursor-pointer items-center justify-center gap-1.5 rounded-md border border-[#8A5A1E] bg-[#1E1A12]/95 px-2.5 text-xs font-semibold text-[#FDE68A] transition-colors hover:border-[#F59E0B] hover:text-white sm:px-3"
            >
              <ShoppingBag className="h-4 w-4 text-[#F59E0B]" />
              <span className="hidden sm:inline">Магазин [B]</span>
            </button>

            <button
              type="button"
              tabIndex={-1}
              aria-label={muted ? 'Включить звук (M)' : 'Выключить звук (M)'}
              title={muted ? 'Включить звук (M)' : 'Выключить звук (M)'}
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleMute();
              }}
              className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-md border border-[#384152] bg-[#161A21]/92 text-[#E5E0D5] transition-colors hover:border-[#E05A2B] hover:text-white"
            >
              {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
            </button>

            <button
              type="button"
              tabIndex={-1}
              aria-label="Пауза (Esc)"
              title="Пауза (Esc)"
              onClick={(e) => {
                e.currentTarget.blur();
                onTogglePause();
              }}
              className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-md border border-[#384152] bg-[#161A21]/92 text-[#E5E0D5] transition-colors hover:border-[#E05A2B] hover:text-white"
            >
              <Pause className="h-4 w-4" />
            </button>

            <button
              type="button"
              tabIndex={-1}
              aria-label="Начать заново"
              title="Начать заново"
              onClick={(e) => {
                e.currentTarget.blur();
                onRestart();
              }}
              className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-md border border-[#384152] bg-[#161A21]/92 text-[#E5E0D5] transition-colors hover:border-[#E05A2B] hover:text-white"
            >
              <RotateCcw className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Bottom Center Weapon Dock + Reload / Out-of-Ammo + Aim Hint */}
      <div className="fixed bottom-4 left-1/2 flex -translate-x-1/2 flex-col items-center gap-2">
        {hud.reloading && (
          <div className="flex flex-col items-center gap-1">
            <span className="hud-text-stroke font-mono-code text-xs font-bold tracking-wider text-[#F59E0B]">
              ПЕРЕЗАРЯДКА...
            </span>
            <div className="h-1.5 w-36 overflow-hidden rounded-xs border border-[#0B0D11] bg-[#161A21]">
              <div
                className="h-full bg-[#F59E0B]"
                style={{
                  width: '100%',
                  transform: `scaleX(${hud.reloadProgress})`,
                  transformOrigin: 'left',
                }}
              />
            </div>
          </div>
        )}

        {!hud.reloading && hud.outOfAmmo && (
          <div className="hud-text-stroke font-mono-code text-xs font-bold tracking-wide text-[#F87171]">
            НЕТ ПАТРОНОВ · МАГАЗИН [B]
          </div>
        )}

        <div className="pointer-events-auto flex items-stretch gap-2">
          {WEAPON_ORDER.map((id) => {
            const spec = WEAPON_SPECS[id];
            const unlocked = hud.unlockedWeapons.includes(id);
            const active = hud.activeWeapon === id;
            const ammoSlot = hud.weaponAmmonMap[id];
            const level = hud.weaponLevels[id];
            return (
              <button
                key={id}
                type="button"
                tabIndex={-1}
                disabled={!unlocked}
                data-testid={`weapon-slot-${id}`}
                onClick={(e) => {
                  e.currentTarget.blur();
                  if (unlocked) onSelectWeapon(id);
                }}
                className={`flex min-h-[44px] min-w-[98px] flex-col justify-between rounded-md border px-2.5 py-1.5 text-left transition-colors sm:min-w-[128px] sm:px-3 ${
                  active
                    ? 'border-[#E05A2B] bg-[#1A202B]/95 text-[#F1EDE4]'
                    : unlocked
                      ? 'cursor-pointer border-[#343C4C] bg-[#13171F]/88 text-[#CBD5E1] hover:border-[#64748B]'
                      : 'cursor-not-allowed border-[#242A36] bg-[#11141B]/70 text-[#64748B]'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-[10px] font-bold whitespace-nowrap sm:text-[11px]">
                  <span className="font-mono-code text-[#F59E0B]">[{spec.slot}]</span>
                  <span className="font-mono-code tabular-nums">
                    {!unlocked
                      ? `${spec.shopCost} зол.`
                      : spec.magSize === 0
                        ? '∞'
                        : `${ammoSlot.mag}/${ammoSlot.reserve}`}
                  </span>
                </div>
                <div className="mt-0.5 flex items-baseline justify-between gap-1.5 text-xs font-semibold tracking-wide whitespace-nowrap">
                  <span>{spec.name}</span>
                  {unlocked && level > 1 && (
                    <span className="font-mono-code text-[10px] text-[#38BDF8]">
                      Ур.{level}
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>

        {!hud.pointerLocked && (
          <div className="hud-text-stroke hidden text-[11px] font-medium text-[#CBD5E1] sm:block">
            Клик по полю — захват мыши · B Магазин · 1/2/3 Оружие · R Перезарядка
          </div>
        )}
      </div>
    </div>
  );
}
