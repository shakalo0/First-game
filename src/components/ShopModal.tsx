import { useState } from 'react';
import {
  ArrowUpCircle,
  Clock,
  Coins,
  Crosshair,
  HeartPlus,
  Play,
  Shield,
  ShieldPlus,
  Swords,
  Wrench,
  X,
  Zap,
} from 'lucide-react';
import {
  MAX_TOWER_DEFENSE_LEVEL,
  MAX_WEAPON_LEVEL,
  SHOP_HEAL_AMOUNT,
  SHOP_HEAL_COST,
  SHOP_TOWER_AMOUNT,
  SHOP_TOWER_COST,
  WEAPON_SPECS,
  formatTimerMMSS,
  getEffectiveWeaponStats,
  getTowerDefenseStats,
  getTowerDefenseUpgradeCost,
  getWeaponUpgradeCost,
} from '../game/rules';
import type { HudSnapshot, ShopItemId } from '../game/types';

interface ShopModalProps {
  open: boolean;
  hud: HudSnapshot;
  onBuy: (item: ShopItemId) => void;
  onStartNextWave: () => void;
  onClose: () => void;
}

type ShopTab = 'all' | 'weapons' | 'upgrades' | 'defense';

const TABS: { id: ShopTab; label: string }[] = [
  { id: 'all', label: 'Все' },
  { id: 'weapons', label: 'Оружие и патроны' },
  { id: 'upgrades', label: 'Улучшения' },
  { id: 'defense', label: 'Оборона' },
];

function LevelPips({ level, max, color = '#38BDF8' }: { level: number; max: number; color?: string }) {
  return (
    <div className="flex items-center gap-1" aria-label={`Уровень ${level} из ${max}`}>
      {Array.from({ length: max }).map((_, i) => (
        <span
          key={i}
          className="h-1.5 w-4 rounded-xs transition-colors"
          style={{
            backgroundColor: i < level ? color : '#262C38',
          }}
        />
      ))}
    </div>
  );
}

export function ShopModal({ open, hud, onBuy, onStartNextWave, onClose }: ShopModalProps) {
  const [tab, setTab] = useState<ShopTab>('all');

  if (!open) return null;

  const isPrep = hud.wavePhase === 'prep';
  const hasPistol = hud.unlockedWeapons.includes('pistol');
  const hasRifle = hud.unlockedWeapons.includes('rifle');

  const knifeLv = hud.weaponLevels.knife;
  const pistolLv = hud.weaponLevels.pistol;
  const rifleLv = hud.weaponLevels.rifle;

  const knifeCur = getEffectiveWeaponStats('knife', knifeLv);
  const knifeNext = knifeLv < MAX_WEAPON_LEVEL ? getEffectiveWeaponStats('knife', knifeLv + 1) : null;
  const knifeUpgradeCost = getWeaponUpgradeCost('knife', knifeLv);

  const pistolCur = getEffectiveWeaponStats('pistol', pistolLv);
  const pistolNext = pistolLv < MAX_WEAPON_LEVEL ? getEffectiveWeaponStats('pistol', pistolLv + 1) : null;
  const pistolUpgradeCost = getWeaponUpgradeCost('pistol', pistolLv);

  const rifleCur = getEffectiveWeaponStats('rifle', rifleLv);
  const rifleNext = rifleLv < MAX_WEAPON_LEVEL ? getEffectiveWeaponStats('rifle', rifleLv + 1) : null;
  const rifleUpgradeCost = getWeaponUpgradeCost('rifle', rifleLv);

  const pistolAmmo = hud.weaponAmmonMap.pistol;
  const rifleAmmo = hud.weaponAmmonMap.rifle;

  const curTowerDef = getTowerDefenseStats(hud.towerDefenseLevel);
  const nextTowerDef =
    hud.towerDefenseLevel < MAX_TOWER_DEFENSE_LEVEL
      ? getTowerDefenseStats(hud.towerDefenseLevel + 1)
      : null;
  const towerUpgradeCost = getTowerDefenseUpgradeCost(hud.towerDefenseLevel);

  const showWeapons = tab === 'all' || tab === 'weapons';
  const showUpgrades = tab === 'all' || tab === 'upgrades';
  const showDefense = tab === 'all' || tab === 'defense';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="shop-modal-title"
      className="fixed inset-0 z-30 flex items-center justify-center bg-[#080A0F]/90 p-2 sm:p-5"
    >
      <div className="flex max-h-[94vh] w-full max-w-4xl flex-col overflow-hidden rounded-lg border border-[#3A4356] bg-[#11151D] shadow-2xl">
        {/* Top Armory Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#252B37] bg-[#151A24] px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-md border border-[#C8963E]/60 bg-[#221B11]">
              <Swords className="h-5 w-5 text-[#F59E0B]" aria-hidden="true" />
            </div>
            <div>
              <h2
                id="shop-modal-title"
                className="font-display text-lg font-extrabold tracking-tight text-[#F1EDE4] sm:text-2xl"
              >
                ОРУЖЕЙНАЯ БАСТИОНА
              </h2>
              <p className="text-[11px] text-[#9BA3B4] sm:text-xs">
                Волна {hud.wave}/{hud.maxWaves} · {isPrep ? 'Перерыв на подготовку' : 'Бой активен'} · Клавиша B
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            {isPrep && (
              <div className="flex items-center gap-1.5 rounded-md border border-[#0284C7]/60 bg-[#0D1E2E] px-2.5 py-1.5 text-xs font-semibold text-[#7DD3FC]">
                <Clock className="h-3.5 w-3.5 text-[#38BDF8]" aria-hidden="true" />
                <span className="font-mono-code tabular-nums">{formatTimerMMSS(hud.prepTimer)}</span>
              </div>
            )}

            <div className="flex items-center gap-1.5 rounded-md border border-[#C8963E]/70 bg-[#201A10] px-3 py-1.5">
              <Coins className="h-4 w-4 text-[#F59E0B]" aria-hidden="true" />
              <span
                data-testid="shop-gold"
                className="font-mono-code text-sm font-bold tabular-nums text-[#FDE68A]"
              >
                {hud.gold}
              </span>
            </div>

            <button
              type="button"
              aria-label="Закрыть магазин"
              onClick={onClose}
              className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-md border border-[#384152] bg-[#1C212C] text-[#CBD5E1] transition-colors hover:border-[#E05A2B] hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Status Bar + Category Tabs */}
        <div className="border-b border-[#252B37] bg-[#12161F] px-4 py-2.5 sm:px-6">
          <div className="mb-2.5 grid grid-cols-2 gap-2 text-xs sm:grid-cols-4">
            <div className="flex items-center justify-between rounded-sm border border-[#232936] bg-[#0D1118] px-2.5 py-1.5">
              <span className="text-[#9BA3B4]">Башня</span>
              <span className="font-mono-code font-bold tabular-nums text-[#38BDF8]">
                {hud.towerHp}/{hud.towerMaxHp}
              </span>
            </div>
            <div className="flex items-center justify-between rounded-sm border border-[#232936] bg-[#0D1118] px-2.5 py-1.5">
              <span className="text-[#9BA3B4]">Броня</span>
              <span className="font-mono-code font-bold tabular-nums text-[#7DD3FC]">
                Ур.{hud.towerDefenseLevel} ({hud.towerArmorPct}%)
              </span>
            </div>
            <div className="flex items-center justify-between rounded-sm border border-[#232936] bg-[#0D1118] px-2.5 py-1.5">
              <span className="text-[#9BA3B4]">Страж</span>
              <span className="font-mono-code font-bold tabular-nums text-[#FDBA74]">
                {hud.playerHp}/{hud.playerMaxHp}
              </span>
            </div>
            <div className="flex items-center justify-between rounded-sm border border-[#232936] bg-[#0D1118] px-2.5 py-1.5">
              <span className="text-[#9BA3B4]">Патроны</span>
              <span className="font-mono-code font-bold tabular-nums text-[#F1EDE4]">
                {hasPistol ? `${pistolAmmo.mag}+${pistolAmmo.reserve}` : '—'} /{' '}
                {hasRifle ? `${rifleAmmo.mag}+${rifleAmmo.reserve}` : '—'}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Категории магазина">
            {TABS.map((item) => {
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  data-testid={`shop-tab-${item.id}`}
                  onClick={() => setTab(item.id)}
                  className={`min-h-[38px] cursor-pointer rounded-md border px-3 py-1.5 text-xs font-bold transition-colors whitespace-nowrap ${
                    active
                      ? 'border-[#C8963E] bg-[#241E14] text-[#FDE68A]'
                      : 'border-[#2B3240] bg-[#161B24] text-[#9BA3B4] hover:border-[#4B5568] hover:text-[#F1EDE4]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-5 overflow-y-auto p-4 sm:p-6">
          {/* WEAPONS & AMMO */}
          {showWeapons && (
            <section>
              <div className="mb-2.5 flex items-center gap-2 text-[11px] font-bold tracking-wider text-[#9BA3B4]">
                <Crosshair className="h-3.5 w-3.5 text-[#E05A2B]" aria-hidden="true" />
                <span>АРСЕНАЛ И БОЕПРИПАСЫ</span>
              </div>

              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {/* Pistol Acquisition / Ammo Card */}
                <div className="flex flex-col justify-between rounded-md border border-[#2F3747] bg-[#171C26] p-4">
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="font-display text-base font-bold text-[#F1EDE4]">
                          [2] Болт-пистолет
                        </div>
                        <p className="mt-0.5 text-xs text-[#9BA3B4]">
                          {hasPistol ? `В обойме ${pistolAmmo.mag} · в запасе ${pistolAmmo.reserve}` : 'Точный полуавтоматический бой'}
                        </p>
                      </div>
                      <span
                        className={`rounded-sm border px-2 py-0.5 font-mono-code text-[11px] font-bold ${
                          hasPistol
                            ? 'border-[#10B981]/50 bg-[#0D211B] text-[#6EE7B7]'
                            : 'border-[#C8963E]/60 bg-[#211A10] text-[#FDE68A]'
                        }`}
                      >
                        {hasPistol ? 'КУПЛЕНО' : `${WEAPON_SPECS.pistol.shopCost} зол.`}
                      </span>
                    </div>

                    <div className="mt-3 grid grid-cols-3 gap-2 rounded-sm bg-[#10141C] p-2 text-center text-[11px]">
                      <div>
                        <div className="text-[#9BA3B4]">Урон</div>
                        <div className="font-mono-code font-bold tabular-nums text-[#F1EDE4]">{pistolCur.damage}</div>
                      </div>
                      <div>
                        <div className="text-[#9BA3B4]">Обойма</div>
                        <div className="font-mono-code font-bold tabular-nums text-[#F1EDE4]">{pistolCur.magSize}</div>
                      </div>
                      <div>
                        <div className="text-[#9BA3B4]">Перезаряд</div>
                        <div className="font-mono-code font-bold tabular-nums text-[#F1EDE4]">{pistolCur.reloadTime}с</div>
                      </div>
                    </div>
                  </div>

                  {!hasPistol ? (
                    <button
                      type="button"
                      data-testid="shop-buy-pistol"
                      disabled={hud.gold < WEAPON_SPECS.pistol.shopCost}
                      onClick={() => onBuy('buy_pistol')}
                      className="mt-3 inline-flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-2 rounded-md bg-[#E05A2B] px-3 py-2 text-xs font-bold text-white transition-colors hover:bg-[#C94B20] disabled:cursor-not-allowed disabled:bg-[#232936] disabled:text-[#64748B]"
                    >
                      <Crosshair className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>
                        {hud.gold < WEAPON_SPECS.pistol.shopCost
                          ? `Не хватает ${WEAPON_SPECS.pistol.shopCost - hud.gold} зол.`
                          : `Купить пистолет · ${WEAPON_SPECS.pistol.shopCost} зол.`}
                      </span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      data-testid="shop-ammo-pistol"
                      disabled={hud.gold < WEAPON_SPECS.pistol.ammoPackCost}
                      onClick={() => onBuy('ammo_pistol')}
                      className="mt-3 inline-flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-1.5 rounded-md border border-[#C8963E]/65 bg-[#221C13] px-3 py-2 text-xs font-bold text-[#FDE68A] transition-colors hover:border-[#F59E0B] hover:bg-[#2B2317] disabled:cursor-not-allowed disabled:border-[#242A36] disabled:bg-[#191E28] disabled:text-[#64748B]"
                    >
                      <span>+{WEAPON_SPECS.pistol.ammoPackAmount} патронов</span>
                      <span className="font-mono-code">· {WEAPON_SPECS.pistol.ammoPackCost} зол.</span>
                    </button>
                  )}
                </div>

                {/* Rifle Acquisition / Ammo Card */}
                <div className="flex flex-col justify-between rounded-md border border-[#2F3747] bg-[#171C26] p-4">
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="font-display text-base font-bold text-[#F1EDE4]">
                          [3] Штурмовой автомат
                        </div>
                        <p className="mt-0.5 text-xs text-[#9BA3B4]">
                          {hasRifle ? `В обойме ${rifleAmmo.mag} · в запасе ${rifleAmmo.reserve}` : 'Высокая скорострельность против орд'}
                        </p>
                      </div>
                      <span
                        className={`rounded-sm border px-2 py-0.5 font-mono-code text-[11px] font-bold ${
                          hasRifle
                            ? 'border-[#10B981]/50 bg-[#0D211B] text-[#6EE7B7]'
                            : 'border-[#C8963E]/60 bg-[#211A10] text-[#FDE68A]'
                        }`}
                      >
                        {hasRifle ? 'КУПЛЕНО' : `${WEAPON_SPECS.rifle.shopCost} зол.`}
                      </span>
                    </div>

                    <div className="mt-3 grid grid-cols-3 gap-2 rounded-sm bg-[#10141C] p-2 text-center text-[11px]">
                      <div>
                        <div className="text-[#9BA3B4]">Урон</div>
                        <div className="font-mono-code font-bold tabular-nums text-[#F1EDE4]">{rifleCur.damage}</div>
                      </div>
                      <div>
                        <div className="text-[#9BA3B4]">Обойма</div>
                        <div className="font-mono-code font-bold tabular-nums text-[#F1EDE4]">{rifleCur.magSize}</div>
                      </div>
                      <div>
                        <div className="text-[#9BA3B4]">Перезаряд</div>
                        <div className="font-mono-code font-bold tabular-nums text-[#F1EDE4]">{rifleCur.reloadTime}с</div>
                      </div>
                    </div>
                  </div>

                  {!hasRifle ? (
                    <button
                      type="button"
                      data-testid="shop-buy-rifle"
                      disabled={hud.gold < WEAPON_SPECS.rifle.shopCost}
                      onClick={() => onBuy('buy_rifle')}
                      className="mt-3 inline-flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-2 rounded-md bg-[#E05A2B] px-3 py-2 text-xs font-bold text-white transition-colors hover:bg-[#C94B20] disabled:cursor-not-allowed disabled:bg-[#232936] disabled:text-[#64748B]"
                    >
                      <Crosshair className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>
                        {hud.gold < WEAPON_SPECS.rifle.shopCost
                          ? `Не хватает ${WEAPON_SPECS.rifle.shopCost - hud.gold} зол.`
                          : `Купить автомат · ${WEAPON_SPECS.rifle.shopCost} зол.`}
                      </span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      data-testid="shop-ammo-rifle"
                      disabled={hud.gold < WEAPON_SPECS.rifle.ammoPackCost}
                      onClick={() => onBuy('ammo_rifle')}
                      className="mt-3 inline-flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-1.5 rounded-md border border-[#C8963E]/65 bg-[#221C13] px-3 py-2 text-xs font-bold text-[#FDE68A] transition-colors hover:border-[#F59E0B] hover:bg-[#2B2317] disabled:cursor-not-allowed disabled:border-[#242A36] disabled:bg-[#191E28] disabled:text-[#64748B]"
                    >
                      <span>+{WEAPON_SPECS.rifle.ammoPackAmount} патронов</span>
                      <span className="font-mono-code">· {WEAPON_SPECS.rifle.ammoPackCost} зол.</span>
                    </button>
                  )}
                </div>
              </div>
            </section>
          )}

          {/* WEAPON UPGRADES */}
          {showUpgrades && (
            <section>
              <div className="mb-2.5 flex items-center gap-2 text-[11px] font-bold tracking-wider text-[#9BA3B4]">
                <Wrench className="h-3.5 w-3.5 text-[#38BDF8]" aria-hidden="true" />
                <span>МОДЕРНИЗАЦИЯ ОРУЖИЯ (УР. 1–{MAX_WEAPON_LEVEL})</span>
              </div>

              <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                {/* Knife Upgrade */}
                <div className="flex flex-col justify-between rounded-md border border-[#2B3240] bg-[#161B25] p-3.5">
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-display text-sm font-bold text-[#F1EDE4]">[1] Нож</span>
                      <span className="font-mono-code text-xs font-bold tabular-nums text-[#38BDF8]">
                        Ур. {knifeLv}/{MAX_WEAPON_LEVEL}
                      </span>
                    </div>
                    <div className="mt-2">
                      <LevelPips level={knifeLv} max={MAX_WEAPON_LEVEL} />
                    </div>
                    <div className="mt-2.5 space-y-1 text-xs text-[#9BA3B4]">
                      <div className="flex justify-between">
                        <span>Урон</span>
                        <span className="font-mono-code font-bold tabular-nums text-[#F1EDE4]">
                          {knifeCur.damage}
                          {knifeNext && <span className="text-[#34D399]"> → {knifeNext.damage}</span>}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span>Дальность</span>
                        <span className="font-mono-code font-bold tabular-nums text-[#F1EDE4]">
                          {knifeCur.range}м
                          {knifeNext && <span className="text-[#34D399]"> → {knifeNext.range}м</span>}
                        </span>
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    data-testid="shop-upgrade-knife"
                    disabled={knifeUpgradeCost === null || hud.gold < knifeUpgradeCost}
                    onClick={() => onBuy('upgrade_knife')}
                    className="mt-3 inline-flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-1.5 rounded-md border border-[#3E495E] bg-[#1F2736] px-3 py-2 text-xs font-bold text-[#F1EDE4] transition-colors hover:border-[#38BDF8] hover:bg-[#283247] disabled:cursor-not-allowed disabled:border-[#242A36] disabled:bg-[#161B24] disabled:text-[#64748B]"
                  >
                    <ArrowUpCircle className="h-3.5 w-3.5 text-[#38BDF8]" aria-hidden="true" />
                    <span>
                      {knifeUpgradeCost === null ? 'Макс. уровень' : `Улучшить · ${knifeUpgradeCost} зол.`}
                    </span>
                  </button>
                </div>

                {/* Pistol Upgrade */}
                <div className="flex flex-col justify-between rounded-md border border-[#2B3240] bg-[#161B25] p-3.5">
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-display text-sm font-bold text-[#F1EDE4]">[2] Пистолет</span>
                      <span className="font-mono-code text-xs font-bold tabular-nums text-[#38BDF8]">
                        Ур. {pistolLv}/{MAX_WEAPON_LEVEL}
                      </span>
                    </div>
                    <div className="mt-2">
                      <LevelPips level={hasPistol ? pistolLv : 0} max={MAX_WEAPON_LEVEL} />
                    </div>
                    <div className="mt-2.5 space-y-1 text-xs text-[#9BA3B4]">
                      <div className="flex justify-between">
                        <span>Урон</span>
                        <span className="font-mono-code font-bold tabular-nums text-[#F1EDE4]">
                          {pistolCur.damage}
                          {pistolNext && <span className="text-[#34D399]"> → {pistolNext.damage}</span>}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span>Обойма</span>
                        <span className="font-mono-code font-bold tabular-nums text-[#F1EDE4]">
                          {pistolCur.magSize}
                          {pistolNext && <span className="text-[#34D399]"> → {pistolNext.magSize}</span>}
                        </span>
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    data-testid="shop-upgrade-pistol"
                    disabled={!hasPistol || pistolUpgradeCost === null || hud.gold < pistolUpgradeCost}
                    onClick={() => onBuy('upgrade_pistol')}
                    className="mt-3 inline-flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-1.5 rounded-md border border-[#3E495E] bg-[#1F2736] px-3 py-2 text-xs font-bold text-[#F1EDE4] transition-colors hover:border-[#38BDF8] hover:bg-[#283247] disabled:cursor-not-allowed disabled:border-[#242A36] disabled:bg-[#161B24] disabled:text-[#64748B]"
                  >
                    <ArrowUpCircle className="h-3.5 w-3.5 text-[#38BDF8]" aria-hidden="true" />
                    <span>
                      {!hasPistol
                        ? 'Сначала купите'
                        : pistolUpgradeCost === null
                          ? 'Макс. уровень'
                          : `Улучшить · ${pistolUpgradeCost} зол.`}
                    </span>
                  </button>
                </div>

                {/* Rifle Upgrade */}
                <div className="flex flex-col justify-between rounded-md border border-[#2B3240] bg-[#161B25] p-3.5">
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-display text-sm font-bold text-[#F1EDE4]">[3] Автомат</span>
                      <span className="font-mono-code text-xs font-bold tabular-nums text-[#38BDF8]">
                        Ур. {rifleLv}/{MAX_WEAPON_LEVEL}
                      </span>
                    </div>
                    <div className="mt-2">
                      <LevelPips level={hasRifle ? rifleLv : 0} max={MAX_WEAPON_LEVEL} />
                    </div>
                    <div className="mt-2.5 space-y-1 text-xs text-[#9BA3B4]">
                      <div className="flex justify-between">
                        <span>Урон</span>
                        <span className="font-mono-code font-bold tabular-nums text-[#F1EDE4]">
                          {rifleCur.damage}
                          {rifleNext && <span className="text-[#34D399]"> → {rifleNext.damage}</span>}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span>Обойма</span>
                        <span className="font-mono-code font-bold tabular-nums text-[#F1EDE4]">
                          {rifleCur.magSize}
                          {rifleNext && <span className="text-[#34D399]"> → {rifleNext.magSize}</span>}
                        </span>
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    data-testid="shop-upgrade-rifle"
                    disabled={!hasRifle || rifleUpgradeCost === null || hud.gold < rifleUpgradeCost}
                    onClick={() => onBuy('upgrade_rifle')}
                    className="mt-3 inline-flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-1.5 rounded-md border border-[#3E495E] bg-[#1F2736] px-3 py-2 text-xs font-bold text-[#F1EDE4] transition-colors hover:border-[#38BDF8] hover:bg-[#283247] disabled:cursor-not-allowed disabled:border-[#242A36] disabled:bg-[#161B24] disabled:text-[#64748B]"
                  >
                    <ArrowUpCircle className="h-3.5 w-3.5 text-[#38BDF8]" aria-hidden="true" />
                    <span>
                      {!hasRifle
                        ? 'Сначала купите'
                        : rifleUpgradeCost === null
                          ? 'Макс. уровень'
                          : `Улучшить · ${rifleUpgradeCost} зол.`}
                    </span>
                  </button>
                </div>
              </div>
            </section>
          )}

          {/* TOWER DEFENSE & REPAIRS */}
          {showDefense && (
            <section>
              <div className="mb-2.5 flex items-center gap-2 text-[11px] font-bold tracking-wider text-[#9BA3B4]">
                <Shield className="h-3.5 w-3.5 text-[#38BDF8]" aria-hidden="true" />
                <span>УКРЕПЛЕНИЕ БАШНИ И ПОЛЕВОЙ РЕМОНТ</span>
              </div>

              <div className="mb-3 flex flex-col justify-between gap-4 rounded-md border border-[#244361] bg-[#121D2B] p-4 sm:flex-row sm:items-center">
                <div className="flex-1">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <Shield className="h-4 w-4 text-[#38BDF8]" aria-hidden="true" />
                    <span className="font-display text-base font-bold text-[#F1EDE4]">
                      Защита и авто-турель Башни
                    </span>
                    <LevelPips level={hud.towerDefenseLevel} max={MAX_TOWER_DEFENSE_LEVEL} color="#38BDF8" />
                  </div>
                  <div className="mt-2 grid grid-cols-3 gap-2 text-xs sm:max-w-md">
                    <div className="rounded-sm bg-[#0C141E] px-2.5 py-1.5">
                      <div className="text-[10px] text-[#9BA3B4]">Макс. HP</div>
                      <div className="font-mono-code font-bold tabular-nums text-[#F1EDE4]">
                        {curTowerDef.maxHp}
                        {nextTowerDef && <span className="text-[#34D399]"> → {nextTowerDef.maxHp}</span>}
                      </div>
                    </div>
                    <div className="rounded-sm bg-[#0C141E] px-2.5 py-1.5">
                      <div className="text-[10px] text-[#9BA3B4]">Броня</div>
                      <div className="font-mono-code font-bold tabular-nums text-[#F1EDE4]">
                        {Math.round(curTowerDef.armorReduction * 100)}%
                        {nextTowerDef && (
                          <span className="text-[#34D399]"> → {Math.round(nextTowerDef.armorReduction * 100)}%</span>
                        )}
                      </div>
                    </div>
                    <div className="rounded-sm bg-[#0C141E] px-2.5 py-1.5">
                      <div className="text-[10px] text-[#9BA3B4]">Турель</div>
                      <div className="font-mono-code font-bold tabular-nums text-[#38BDF8]">
                        {curTowerDef.turretDamage}
                        {nextTowerDef && <span className="text-[#34D399]"> → {nextTowerDef.turretDamage}</span>}
                      </div>
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  data-testid="shop-upgrade-tower"
                  disabled={towerUpgradeCost === null || hud.gold < towerUpgradeCost}
                  onClick={() => onBuy('upgrade_tower_defense')}
                  className="inline-flex min-h-[46px] shrink-0 cursor-pointer items-center justify-center gap-2 rounded-md bg-[#0284C7] px-5 py-2.5 text-xs font-bold text-white transition-colors hover:bg-[#0369A1] disabled:cursor-not-allowed disabled:bg-[#232936] disabled:text-[#64748B]"
                >
                  <ArrowUpCircle className="h-4 w-4" aria-hidden="true" />
                  <span>
                    {towerUpgradeCost === null ? 'Макс. защита' : `Улучшить · ${towerUpgradeCost} зол.`}
                  </span>
                </button>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <button
                  type="button"
                  data-testid="shop-heal-player"
                  disabled={hud.playerHp >= hud.playerMaxHp || hud.gold < SHOP_HEAL_COST}
                  onClick={() => onBuy('heal_player')}
                  className="flex min-h-[50px] cursor-pointer items-center justify-between gap-3 rounded-md border border-[#2B3240] bg-[#161B25] px-4 py-2.5 text-left transition-colors hover:border-[#10B981] disabled:cursor-not-allowed disabled:opacity-55"
                >
                  <span className="flex items-center gap-2 text-xs font-bold text-[#F1EDE4]">
                    <HeartPlus className="h-4 w-4 text-[#10B981]" aria-hidden="true" />
                    <span>Аптечка Стража (+{SHOP_HEAL_AMOUNT} HP)</span>
                  </span>
                  <span className="font-mono-code text-xs font-bold tabular-nums text-[#F59E0B]">
                    {hud.playerHp >= hud.playerMaxHp ? 'Полн.' : `${SHOP_HEAL_COST} зол.`}
                  </span>
                </button>

                <button
                  type="button"
                  data-testid="shop-repair-tower"
                  disabled={hud.towerHp >= hud.towerMaxHp || hud.gold < SHOP_TOWER_COST}
                  onClick={() => onBuy('repair_tower')}
                  className="flex min-h-[50px] cursor-pointer items-center justify-between gap-3 rounded-md border border-[#2B3240] bg-[#161B25] px-4 py-2.5 text-left transition-colors hover:border-[#38BDF8] disabled:cursor-not-allowed disabled:opacity-55"
                >
                  <span className="flex items-center gap-2 text-xs font-bold text-[#F1EDE4]">
                    <ShieldPlus className="h-4 w-4 text-[#38BDF8]" aria-hidden="true" />
                    <span>Ремонт Башни (+{SHOP_TOWER_AMOUNT} HP)</span>
                  </span>
                  <span className="font-mono-code text-xs font-bold tabular-nums text-[#F59E0B]">
                    {hud.towerHp >= hud.towerMaxHp ? 'Полн.' : `${SHOP_TOWER_COST} зол.`}
                  </span>
                </button>
              </div>
            </section>
          )}
        </div>

        {/* Footer Actions */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#252B37] bg-[#141922] px-4 py-3 sm:px-6">
          {isPrep ? (
            <button
              type="button"
              data-testid="shop-start-wave-early"
              onClick={onStartNextWave}
              className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-md border border-[#F59E0B]/80 bg-[#2A200E] px-4 py-2 text-xs font-bold text-[#FDE68A] transition-colors hover:bg-[#3A2B11] sm:text-sm"
            >
              <Zap className="h-4 w-4 text-[#F59E0B]" aria-hidden="true" />
              <span>
                Начать волну {hud.nextWave} заранее
                {hud.earlyStartBonus > 0 ? ` (+${hud.earlyStartBonus} зол.)` : ''}
              </span>
            </button>
          ) : (
            <span className="hidden text-xs text-[#9BA3B4] sm:inline">
              Оружие покупается только в магазине · между волнами даётся 3 минуты
            </span>
          )}

          <button
            type="button"
            onClick={onClose}
            className="ml-auto inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-md bg-[#E05A2B] px-5 py-2 text-sm font-bold text-white transition-colors hover:bg-[#C94B20] whitespace-nowrap"
          >
            <Play className="h-4 w-4 fill-current" aria-hidden="true" />
            <span>Вернуться в бой</span>
          </button>
        </div>
      </div>
    </div>
  );
}
