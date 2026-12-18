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
  X,
  Zap,
} from 'lucide-react';
import shopPistolImg from '../assets/images/shop_pistol_art_1797616139436.jpg';
import shopRifleImg from '../assets/images/shop_rifle_art_1797616139369.jpg';
import shopTowerImg from '../assets/images/shop_tower_art_1797616140844.jpg';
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

function LevelSegments({
  level,
  max,
  color = '#38BDF8',
}: {
  level: number;
  max: number;
  color?: string;
}) {
  return (
    <div className="flex items-center gap-1" aria-label={`Уровень ${level} из ${max}`}>
      {Array.from({ length: max }).map((_, i) => (
        <span
          key={i}
          className="h-1.5 flex-1 rounded-xs transition-colors"
          style={{ backgroundColor: i < level ? color : '#222836' }}
        />
      ))}
    </div>
  );
}

function KnifeEmblemSvg() {
  return (
    <svg
      viewBox="0 0 180 96"
      className="h-16 w-auto text-[#CBD5E1]"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="bladeGrad" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#64748B" />
          <stop offset="55%" stopColor="#E2E8F0" />
          <stop offset="100%" stopColor="#94A3B8" />
        </linearGradient>
      </defs>
      {/* Hilt */}
      <rect x="20" y="38" width="44" height="20" rx="4" fill="#1F2937" stroke="#475569" strokeWidth="2" />
      <line x1="28" y1="38" x2="28" y2="58" stroke="#0F172A" strokeWidth="2" />
      <line x1="37" y1="38" x2="37" y2="58" stroke="#0F172A" strokeWidth="2" />
      <line x1="46" y1="38" x2="46" y2="58" stroke="#0F172A" strokeWidth="2" />
      <line x1="55" y1="38" x2="55" y2="58" stroke="#0F172A" strokeWidth="2" />
      {/* Brass guard */}
      <rect x="64" y="28" width="11" height="40" rx="2" fill="#C8963E" stroke="#78350F" strokeWidth="1.5" />
      {/* Steel blade */}
      <path
        d="M75 34 L152 38 L166 48 L148 58 L75 62 Z"
        fill="url(#bladeGrad)"
        stroke="#0F172A"
        strokeWidth="1.5"
      />
      <line x1="80" y1="45" x2="142" y2="46" stroke="#334155" strokeWidth="2" opacity="0.6" />
    </svg>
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
      className="fixed inset-0 z-30 flex items-center justify-center bg-[#06080D]/92 p-2.5 sm:p-5"
    >
      <div className="flex max-h-[94vh] w-full max-w-5xl flex-col overflow-hidden rounded-lg border border-[#343D4F] bg-[#0F131B] shadow-2xl">
        {/* Armory Top Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#222836] bg-[#141923] px-5 py-4 sm:px-6">
          <div>
            <h2
              id="shop-modal-title"
              className="font-display text-xl font-extrabold tracking-tight text-[#F3EFE6] sm:text-2xl"
            >
              Оружейная Бастиона
            </h2>
            <p className="mt-1 text-xs text-[#9AA4B6]">
              <span>Волна {hud.wave}/{hud.maxWaves}</span>
              <span aria-hidden="true"> · </span>
              <span>{isPrep ? 'Перерыв на подготовку' : 'Бой активен'}</span>
              <span aria-hidden="true"> · </span>
              <span>Башня {hud.towerHp}/{hud.towerMaxHp}</span>
              <span aria-hidden="true"> · </span>
              <span>Страж {hud.playerHp}/{hud.playerMaxHp}</span>
            </p>
          </div>

          <div className="flex items-center gap-3">
            {isPrep && (
              <div className="flex items-center gap-1.5 text-sm font-semibold text-[#7DD3FC]">
                <Clock className="h-4 w-4 text-[#38BDF8]" aria-hidden="true" />
                <span className="font-mono-code tabular-nums">
                  {formatTimerMMSS(hud.prepTimer)}
                </span>
              </div>
            )}

            <div className="flex items-center gap-2 rounded-md border border-[#C8963E]/65 bg-[#1D170E] px-3.5 py-2">
              <Coins className="h-4 w-4 text-[#F59E0B]" aria-hidden="true" />
              <span
                data-testid="shop-gold"
                className="font-mono-code text-base font-bold tabular-nums text-[#FDE68A]"
              >
                {hud.gold}
              </span>
              <span className="text-xs text-[#C8963E]">зол.</span>
            </div>

            <button
              type="button"
              aria-label="Закрыть магазин"
              onClick={onClose}
              className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-md border border-[#343D4F] bg-[#1A202C] text-[#CBD5E1] transition-colors hover:border-[#E05A2B] hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Clean Segmented Filter Tabs */}
        <div className="flex items-center justify-between gap-4 border-b border-[#222836] bg-[#111620] px-4 py-2.5 sm:px-6">
          <div className="flex flex-nowrap items-center gap-1 overflow-x-auto" role="tablist" aria-label="Категории магазина">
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
                  className={`min-h-[38px] shrink-0 cursor-pointer rounded-md px-3 py-1.5 text-xs font-bold transition-colors whitespace-nowrap sm:px-3.5 ${
                    active
                      ? 'bg-[#261E14] text-[#FDE68A] ring-1 ring-[#C8963E]/70'
                      : 'text-[#9AA4B6] hover:bg-[#19202C] hover:text-[#F3EFE6]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>

          <span className="hidden shrink-0 font-mono-code text-xs text-[#7B869C] tabular-nums lg:inline">
            Патроны: {hasPistol ? `${pistolAmmo.mag}+${pistolAmmo.reserve}` : '—'} /{' '}
            {hasRifle ? `${rifleAmmo.mag}+${rifleAmmo.reserve}` : '—'}
          </span>
        </div>

        {/* Scrollable Armory Content */}
        <div className="flex-1 space-y-6 overflow-y-auto p-5 sm:p-6">
          {/* HERO WEAPON SHOWCASE (Studio Renders) */}
          {showWeapons && (
            <section>
              <div className="mb-3 flex flex-col gap-0.5 sm:flex-row sm:items-baseline sm:justify-between sm:gap-2">
                <h3 className="font-display text-sm font-bold tracking-tight text-[#F3EFE6]">
                  Арсенал и боеприпасы
                </h3>
                <span className="text-xs text-[#7B869C]">
                  Оружие приобретается только здесь
                </span>
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {/* Bolt Pistol Card */}
                <div className="flex flex-col overflow-hidden rounded-lg border border-[#2B3344] bg-[#141923]">
                  <div className="relative h-44 w-full overflow-hidden bg-[#0B0E14] sm:h-48">
                    <img
                      src={shopPistolImg}
                      alt="Болт-пистолет"
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover object-center transition-transform duration-300 hover:scale-105"
                    />
                    <div
                      className="pointer-events-none absolute inset-0"
                      style={{
                        background:
                          'linear-gradient(180deg, rgba(11,14,20,0.06) 0%, rgba(16,20,28,0.42) 52%, rgba(20,25,35,0.98) 100%)',
                      }}
                    />
                    <div className="absolute right-3.5 bottom-2.5 left-4 flex items-end justify-between gap-2">
                      <div>
                        <div className="text-[11px] font-medium text-[#C8963E]">
                          Клавиша 2 · Ур. {hasPistol ? pistolLv : 0}/{MAX_WEAPON_LEVEL}
                        </div>
                        <div className="font-display text-lg font-bold text-[#F3EFE6]">
                          Болт-пистолет
                        </div>
                      </div>
                      <span className="font-mono-code text-xs font-bold text-[#FDE68A]">
                        {hasPistol ? 'В арсенале' : `${WEAPON_SPECS.pistol.shopCost} зол.`}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-1 flex-col justify-between p-4">
                    <div>
                      <p className="text-xs text-[#9AA4B6]">
                        {hasPistol
                          ? `В обойме ${pistolAmmo.mag} · в запасе ${pistolAmmo.reserve} · точный полуавтоматический огонь`
                          : 'Тяжёлый полуавтоматический пистолет против быстрых и дальних врагов'}
                      </p>

                      <div className="mt-3 grid grid-cols-3 divide-x divide-[#242B3A] border-y border-[#242B3A] py-2.5 text-center text-xs">
                        <div>
                          <div className="text-[11px] text-[#7B869C]">Урон</div>
                          <div className="font-mono-code mt-0.5 font-bold tabular-nums text-[#F3EFE6]">
                            {pistolCur.damage}
                          </div>
                        </div>
                        <div>
                          <div className="text-[11px] text-[#7B869C]">Обойма</div>
                          <div className="font-mono-code mt-0.5 font-bold tabular-nums text-[#F3EFE6]">
                            {pistolCur.magSize}
                          </div>
                        </div>
                        <div>
                          <div className="text-[11px] text-[#7B869C]">Перезаряд</div>
                          <div className="font-mono-code mt-0.5 font-bold tabular-nums text-[#F3EFE6]">
                            {pistolCur.reloadTime}с
                          </div>
                        </div>
                      </div>
                    </div>

                    {!hasPistol ? (
                      <button
                        type="button"
                        data-testid="shop-buy-pistol"
                        disabled={hud.gold < WEAPON_SPECS.pistol.shopCost}
                        onClick={() => onBuy('buy_pistol')}
                        className="mt-4 inline-flex min-h-[46px] w-full cursor-pointer items-center justify-center gap-2 rounded-md bg-[#D95326] px-4 py-2.5 text-xs font-bold text-white transition-colors hover:bg-[#C2451C] disabled:cursor-not-allowed disabled:bg-[#222836] disabled:text-[#64748B]"
                      >
                        <Crosshair className="h-4 w-4" aria-hidden="true" />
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
                        className="mt-4 inline-flex min-h-[46px] w-full cursor-pointer items-center justify-center gap-1.5 rounded-md border border-[#C8963E]/65 bg-[#201A11] px-4 py-2.5 text-xs font-bold text-[#FDE68A] transition-colors hover:border-[#F59E0B] hover:bg-[#2B2216] disabled:cursor-not-allowed disabled:border-[#242B3A] disabled:bg-[#171C26] disabled:text-[#64748B]"
                      >
                        <span>+{WEAPON_SPECS.pistol.ammoPackAmount} патронов</span>
                        <span className="font-mono-code">· {WEAPON_SPECS.pistol.ammoPackCost} зол.</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Storm Rifle Card */}
                <div className="flex flex-col overflow-hidden rounded-lg border border-[#2B3344] bg-[#141923]">
                  <div className="relative h-44 w-full overflow-hidden bg-[#0B0E14] sm:h-48">
                    <img
                      src={shopRifleImg}
                      alt="Штурмовой автомат"
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover object-center transition-transform duration-300 hover:scale-105"
                    />
                    <div
                      className="pointer-events-none absolute inset-0"
                      style={{
                        background:
                          'linear-gradient(180deg, rgba(11,14,20,0.06) 0%, rgba(16,20,28,0.42) 52%, rgba(20,25,35,0.98) 100%)',
                      }}
                    />
                    <div className="absolute right-3.5 bottom-2.5 left-4 flex items-end justify-between gap-2">
                      <div>
                        <div className="text-[11px] font-medium text-[#C8963E]">
                          Клавиша 3 · Ур. {hasRifle ? rifleLv : 0}/{MAX_WEAPON_LEVEL}
                        </div>
                        <div className="font-display text-lg font-bold text-[#F3EFE6]">
                          Штурмовой автомат
                        </div>
                      </div>
                      <span className="font-mono-code text-xs font-bold text-[#FDE68A]">
                        {hasRifle ? 'В арсенале' : `${WEAPON_SPECS.rifle.shopCost} зол.`}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-1 flex-col justify-between p-4">
                    <div>
                      <p className="text-xs text-[#9AA4B6]">
                        {hasRifle
                          ? `В обойме ${rifleAmmo.mag} · в запасе ${rifleAmmo.reserve} · шквальный автоматический огонь`
                          : 'Скорострельное оружие бастиона для сдерживания крупных волн и босса'}
                      </p>

                      <div className="mt-3 grid grid-cols-3 divide-x divide-[#242B3A] border-y border-[#242B3A] py-2.5 text-center text-xs">
                        <div>
                          <div className="text-[11px] text-[#7B869C]">Урон</div>
                          <div className="font-mono-code mt-0.5 font-bold tabular-nums text-[#F3EFE6]">
                            {rifleCur.damage}
                          </div>
                        </div>
                        <div>
                          <div className="text-[11px] text-[#7B869C]">Обойма</div>
                          <div className="font-mono-code mt-0.5 font-bold tabular-nums text-[#F3EFE6]">
                            {rifleCur.magSize}
                          </div>
                        </div>
                        <div>
                          <div className="text-[11px] text-[#7B869C]">Перезаряд</div>
                          <div className="font-mono-code mt-0.5 font-bold tabular-nums text-[#F3EFE6]">
                            {rifleCur.reloadTime}с
                          </div>
                        </div>
                      </div>
                    </div>

                    {!hasRifle ? (
                      <button
                        type="button"
                        data-testid="shop-buy-rifle"
                        disabled={hud.gold < WEAPON_SPECS.rifle.shopCost}
                        onClick={() => onBuy('buy_rifle')}
                        className="mt-4 inline-flex min-h-[46px] w-full cursor-pointer items-center justify-center gap-2 rounded-md bg-[#D95326] px-4 py-2.5 text-xs font-bold text-white transition-colors hover:bg-[#C2451C] disabled:cursor-not-allowed disabled:bg-[#222836] disabled:text-[#64748B]"
                      >
                        <Crosshair className="h-4 w-4" aria-hidden="true" />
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
                        className="mt-4 inline-flex min-h-[46px] w-full cursor-pointer items-center justify-center gap-1.5 rounded-md border border-[#C8963E]/65 bg-[#201A11] px-4 py-2.5 text-xs font-bold text-[#FDE68A] transition-colors hover:border-[#F59E0B] hover:bg-[#2B2216] disabled:cursor-not-allowed disabled:border-[#242B3A] disabled:bg-[#171C26] disabled:text-[#64748B]"
                      >
                        <span>+{WEAPON_SPECS.rifle.ammoPackAmount} патронов</span>
                        <span className="font-mono-code">· {WEAPON_SPECS.rifle.ammoPackCost} зол.</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </section>
          )}

          {/* WEAPON UPGRADES */}
          {showUpgrades && (
            <section>
              <div className="mb-3 flex items-baseline justify-between gap-2">
                <h3 className="font-display text-sm font-bold tracking-tight text-[#F3EFE6]">
                  Модернизация оружия
                </h3>
                <span className="text-xs text-[#7B869C]">До {MAX_WEAPON_LEVEL} уровня</span>
              </div>

              <div className="grid grid-cols-1 gap-3.5 md:grid-cols-3">
                {/* Knife Upgrade */}
                <div className="flex flex-col justify-between rounded-lg border border-[#2A3242] bg-[#141923] p-4">
                  <div>
                    <div className="mb-3 flex h-20 items-center justify-center rounded-md bg-[#0E121A]">
                      <KnifeEmblemSvg />
                    </div>
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="font-display text-sm font-bold text-[#F3EFE6]">Нож</span>
                      <span className="font-mono-code text-xs tabular-nums text-[#38BDF8]">
                        Ур. {knifeLv}/{MAX_WEAPON_LEVEL}
                      </span>
                    </div>
                    <div className="mt-2">
                      <LevelSegments level={knifeLv} max={MAX_WEAPON_LEVEL} />
                    </div>
                    <div className="mt-3 space-y-1.5 text-xs text-[#9AA4B6]">
                      <div className="flex justify-between">
                        <span>Урон</span>
                        <span className="font-mono-code font-bold tabular-nums text-[#F3EFE6]">
                          {knifeCur.damage}
                          {knifeNext && <span className="text-[#34D399]"> → {knifeNext.damage}</span>}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span>Дальность</span>
                        <span className="font-mono-code font-bold tabular-nums text-[#F3EFE6]">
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
                    className="mt-4 inline-flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-1.5 rounded-md border border-[#3B475E] bg-[#1C2434] px-3 py-2 text-xs font-bold text-[#F3EFE6] transition-colors hover:border-[#38BDF8] hover:bg-[#242F44] disabled:cursor-not-allowed disabled:border-[#222836] disabled:bg-[#141923] disabled:text-[#64748B]"
                  >
                    <ArrowUpCircle className="h-3.5 w-3.5 text-[#38BDF8]" aria-hidden="true" />
                    <span>
                      {knifeUpgradeCost === null ? 'Макс. уровень' : `Улучшить · ${knifeUpgradeCost} зол.`}
                    </span>
                  </button>
                </div>

                {/* Pistol Upgrade */}
                <div className="flex flex-col justify-between rounded-lg border border-[#2A3242] bg-[#141923] p-4">
                  <div>
                    <div className="relative mb-3 h-20 overflow-hidden rounded-md bg-[#0E121A]">
                      <img
                        src={shopPistolImg}
                        alt=""
                        referrerPolicy="no-referrer"
                        className={`h-full w-full object-cover object-center ${hasPistol ? 'opacity-90' : 'opacity-35 grayscale'}`}
                      />
                    </div>
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="font-display text-sm font-bold text-[#F3EFE6]">Пистолет</span>
                      <span className="font-mono-code text-xs tabular-nums text-[#38BDF8]">
                        Ур. {hasPistol ? pistolLv : 0}/{MAX_WEAPON_LEVEL}
                      </span>
                    </div>
                    <div className="mt-2">
                      <LevelSegments level={hasPistol ? pistolLv : 0} max={MAX_WEAPON_LEVEL} />
                    </div>
                    <div className="mt-3 space-y-1.5 text-xs text-[#9AA4B6]">
                      <div className="flex justify-between">
                        <span>Урон</span>
                        <span className="font-mono-code font-bold tabular-nums text-[#F3EFE6]">
                          {pistolCur.damage}
                          {pistolNext && <span className="text-[#34D399]"> → {pistolNext.damage}</span>}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span>Обойма</span>
                        <span className="font-mono-code font-bold tabular-nums text-[#F3EFE6]">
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
                    className="mt-4 inline-flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-1.5 rounded-md border border-[#3B475E] bg-[#1C2434] px-3 py-2 text-xs font-bold text-[#F3EFE6] transition-colors hover:border-[#38BDF8] hover:bg-[#242F44] disabled:cursor-not-allowed disabled:border-[#222836] disabled:bg-[#141923] disabled:text-[#64748B]"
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
                <div className="flex flex-col justify-between rounded-lg border border-[#2A3242] bg-[#141923] p-4">
                  <div>
                    <div className="relative mb-3 h-20 overflow-hidden rounded-md bg-[#0E121A]">
                      <img
                        src={shopRifleImg}
                        alt=""
                        referrerPolicy="no-referrer"
                        className={`h-full w-full object-cover object-center ${hasRifle ? 'opacity-90' : 'opacity-35 grayscale'}`}
                      />
                    </div>
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="font-display text-sm font-bold text-[#F3EFE6]">Автомат</span>
                      <span className="font-mono-code text-xs tabular-nums text-[#38BDF8]">
                        Ур. {hasRifle ? rifleLv : 0}/{MAX_WEAPON_LEVEL}
                      </span>
                    </div>
                    <div className="mt-2">
                      <LevelSegments level={hasRifle ? rifleLv : 0} max={MAX_WEAPON_LEVEL} />
                    </div>
                    <div className="mt-3 space-y-1.5 text-xs text-[#9AA4B6]">
                      <div className="flex justify-between">
                        <span>Урон</span>
                        <span className="font-mono-code font-bold tabular-nums text-[#F3EFE6]">
                          {rifleCur.damage}
                          {rifleNext && <span className="text-[#34D399]"> → {rifleNext.damage}</span>}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span>Обойма</span>
                        <span className="font-mono-code font-bold tabular-nums text-[#F3EFE6]">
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
                    className="mt-4 inline-flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-1.5 rounded-md border border-[#3B475E] bg-[#1C2434] px-3 py-2 text-xs font-bold text-[#F3EFE6] transition-colors hover:border-[#38BDF8] hover:bg-[#242F44] disabled:cursor-not-allowed disabled:border-[#222836] disabled:bg-[#141923] disabled:text-[#64748B]"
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
              <div className="mb-3 flex items-baseline justify-between gap-2">
                <h3 className="font-display text-sm font-bold tracking-tight text-[#F3EFE6]">
                  Оборона башни и полевой ремонт
                </h3>
                <span className="text-xs text-[#7B869C]">Броня · Щит · Турель</span>
              </div>

              {/* Hero Tower Showcase Banner (Cropped cleanly to main glowing tower) */}
              <div className="mb-3.5 grid grid-cols-1 overflow-hidden rounded-lg border border-[#224260] bg-[#111C2A] sm:grid-cols-[220px_1fr]">
                <div className="relative h-44 overflow-hidden bg-[#0A111A] sm:h-full">
                  <img
                    src={shopTowerImg}
                    alt="Оборонительная башня бастиона"
                    referrerPolicy="no-referrer"
                    className="h-full w-[142%] max-w-none -translate-x-[12%] object-cover object-left"
                  />
                  <div
                    className="pointer-events-none absolute inset-0"
                    style={{
                      background:
                        'linear-gradient(90deg, rgba(17,28,42,0) 58%, rgba(17,28,42,0.95) 100%)',
                    }}
                  />
                </div>

                <div className="flex flex-col justify-between gap-4 p-4 sm:p-5">
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-2 font-display text-base font-bold text-[#F3EFE6]">
                        <Shield className="h-4 w-4 text-[#38BDF8]" aria-hidden="true" />
                        <span>Защита и авто-турель Башни</span>
                      </span>
                      <span className="font-mono-code text-xs font-bold text-[#38BDF8]">
                        Ур. {hud.towerDefenseLevel}/{MAX_TOWER_DEFENSE_LEVEL}
                      </span>
                    </div>
                    <div className="mt-2.5 max-w-xs">
                      <LevelSegments
                        level={hud.towerDefenseLevel}
                        max={MAX_TOWER_DEFENSE_LEVEL}
                        color="#38BDF8"
                      />
                    </div>
                    <div className="mt-4 grid grid-cols-3 divide-x divide-[#20364E] border-y border-[#20364E] py-2.5 text-xs">
                      <div className="pr-3">
                        <div className="text-[11px] text-[#8DA2BA]">Макс. HP</div>
                        <div className="font-mono-code mt-0.5 font-bold tabular-nums text-[#F3EFE6]">
                          {curTowerDef.maxHp}
                          {nextTowerDef && <span className="text-[#34D399]"> → {nextTowerDef.maxHp}</span>}
                        </div>
                      </div>
                      <div className="px-3">
                        <div className="text-[11px] text-[#8DA2BA]">Броня</div>
                        <div className="font-mono-code mt-0.5 font-bold tabular-nums text-[#F3EFE6]">
                          {Math.round(curTowerDef.armorReduction * 100)}%
                          {nextTowerDef && (
                            <span className="text-[#34D399]"> → {Math.round(nextTowerDef.armorReduction * 100)}%</span>
                          )}
                        </div>
                      </div>
                      <div className="pl-3">
                        <div className="text-[11px] text-[#8DA2BA]">Урон турели</div>
                        <div className="font-mono-code mt-0.5 font-bold tabular-nums text-[#38BDF8]">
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
                    className="inline-flex min-h-[46px] w-full cursor-pointer items-center justify-center gap-2 rounded-md bg-[#0284C7] px-5 py-2.5 text-xs font-bold text-white transition-colors hover:bg-[#0369A1] disabled:cursor-not-allowed disabled:bg-[#1E2A38] disabled:text-[#64748B] sm:w-auto sm:self-start"
                  >
                    <ArrowUpCircle className="h-4 w-4" aria-hidden="true" />
                    <span>
                      {towerUpgradeCost === null ? 'Макс. защита' : `Улучшить защиту · ${towerUpgradeCost} зол.`}
                    </span>
                  </button>
                </div>
              </div>

              {/* Field Supply Actions */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <button
                  type="button"
                  data-testid="shop-heal-player"
                  disabled={hud.playerHp >= hud.playerMaxHp || hud.gold < SHOP_HEAL_COST}
                  onClick={() => onBuy('heal_player')}
                  className="flex min-h-[54px] cursor-pointer items-center justify-between gap-3 rounded-lg border border-[#2A3242] bg-[#141923] px-4 py-3 text-left transition-colors hover:border-[#10B981] hover:bg-[#162220] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <span className="flex items-center gap-2.5 text-xs font-bold text-[#F3EFE6]">
                    <HeartPlus className="h-4 w-4 text-[#10B981]" aria-hidden="true" />
                    <span>Аптечка Стража (+{SHOP_HEAL_AMOUNT} HP)</span>
                  </span>
                  <span className="font-mono-code text-xs font-bold tabular-nums text-[#F59E0B]">
                    {hud.playerHp >= hud.playerMaxHp ? 'Полное' : `${SHOP_HEAL_COST} зол.`}
                  </span>
                </button>

                <button
                  type="button"
                  data-testid="shop-repair-tower"
                  disabled={hud.towerHp >= hud.towerMaxHp || hud.gold < SHOP_TOWER_COST}
                  onClick={() => onBuy('repair_tower')}
                  className="flex min-h-[54px] cursor-pointer items-center justify-between gap-3 rounded-lg border border-[#2A3242] bg-[#141923] px-4 py-3 text-left transition-colors hover:border-[#38BDF8] hover:bg-[#15202E] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <span className="flex items-center gap-2.5 text-xs font-bold text-[#F3EFE6]">
                    <ShieldPlus className="h-4 w-4 text-[#38BDF8]" aria-hidden="true" />
                    <span>Ремонт Башни (+{SHOP_TOWER_AMOUNT} HP)</span>
                  </span>
                  <span className="font-mono-code text-xs font-bold tabular-nums text-[#F59E0B]">
                    {hud.towerHp >= hud.towerMaxHp ? 'Полная' : `${SHOP_TOWER_COST} зол.`}
                  </span>
                </button>
              </div>
            </section>
          )}
        </div>

        {/* Bottom Action Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#222836] bg-[#121721] px-5 py-3.5 sm:px-6">
          {isPrep ? (
            <button
              type="button"
              data-testid="shop-start-wave-early"
              onClick={onStartNextWave}
              className="inline-flex min-h-[46px] cursor-pointer items-center justify-center gap-2 rounded-md border border-[#C8963E]/80 bg-[#251C0E] px-4 py-2 text-xs font-bold text-[#FDE68A] transition-colors hover:bg-[#332612] sm:text-sm"
            >
              <Zap className="h-4 w-4 text-[#F59E0B]" aria-hidden="true" />
              <span>
                Начать волну {hud.nextWave} заранее
                {hud.earlyStartBonus > 0 ? ` (+${hud.earlyStartBonus} зол.)` : ''}
              </span>
            </button>
          ) : (
            <span className="hidden text-xs text-[#7B869C] sm:inline">
              Перерыв между волнами длится 3 минуты · нажмите B в любой момент
            </span>
          )}

          <button
            type="button"
            onClick={onClose}
            className="ml-auto inline-flex min-h-[46px] cursor-pointer items-center justify-center gap-2 rounded-md bg-[#D95326] px-6 py-2.5 text-sm font-bold text-white transition-colors hover:bg-[#C2451C] whitespace-nowrap"
          >
            <Play className="h-4 w-4 fill-current" aria-hidden="true" />
            <span>Вернуться в бой</span>
          </button>
        </div>
      </div>
    </div>
  );
}
