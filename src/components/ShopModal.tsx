import {
  ArrowUpCircle,
  Coins,
  Crosshair,
  HeartPlus,
  Play,
  Shield,
  ShieldPlus,
  X,
} from 'lucide-react';
import {
  MAX_TOWER_DEFENSE_LEVEL,
  MAX_WEAPON_LEVEL,
  SHOP_HEAL_AMOUNT,
  SHOP_HEAL_COST,
  SHOP_TOWER_AMOUNT,
  SHOP_TOWER_COST,
  WEAPON_SPECS,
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
  onClose: () => void;
}

export function ShopModal({ open, hud, onBuy, onClose }: ShopModalProps) {
  if (!open) return null;

  const hasPistol = hud.unlockedWeapons.includes('pistol');
  const hasRifle = hud.unlockedWeapons.includes('rifle');

  const knifeLv = hud.weaponLevels.knife;
  const pistolLv = hud.weaponLevels.pistol;
  const rifleLv = hud.weaponLevels.rifle;

  const knifeStats = getEffectiveWeaponStats('knife', knifeLv);
  const pistolStats = getEffectiveWeaponStats('pistol', pistolLv);
  const rifleStats = getEffectiveWeaponStats('rifle', rifleLv);

  const knifeUpgradeCost = getWeaponUpgradeCost('knife', knifeLv);
  const pistolUpgradeCost = getWeaponUpgradeCost('pistol', pistolLv);
  const rifleUpgradeCost = getWeaponUpgradeCost('rifle', rifleLv);

  const pistolAmmo = hud.weaponAmmonMap.pistol;
  const rifleAmmo = hud.weaponAmmonMap.rifle;

  const curTowerDef = getTowerDefenseStats(hud.towerDefenseLevel);
  const nextTowerDef =
    hud.towerDefenseLevel < MAX_TOWER_DEFENSE_LEVEL
      ? getTowerDefenseStats(hud.towerDefenseLevel + 1)
      : null;
  const towerUpgradeCost = getTowerDefenseUpgradeCost(hud.towerDefenseLevel);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="shop-modal-title"
      className="fixed inset-0 z-30 flex items-center justify-center bg-[#090B10]/88 p-3 sm:p-6"
    >
      <div className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-lg border border-[#384152] bg-[#141820] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between gap-4 border-b border-[#262C38] px-5 py-4">
          <div>
            <h2
              id="shop-modal-title"
              className="font-display text-xl font-bold tracking-tight text-[#F1EDE4] sm:text-2xl"
            >
              ОРУЖЕЙНЫЙ МАГАЗИН
            </h2>
            <p className="mt-0.5 text-xs text-[#9BA3B4]">
              Оружие покупается только здесь · улучшайте арсенал и защиту башни (клавиша B)
            </p>
          </div>

          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1.5 rounded-md border border-[#3F351F] bg-[#1E1A12] px-3 py-1.5">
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

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5">
          {/* Status Summary Row */}
          <div className="mb-4 grid grid-cols-2 gap-2 rounded-md border border-[#262C38] bg-[#10141B] px-3.5 py-2.5 text-xs text-[#CBD5E1] sm:grid-cols-4">
            <div>
              <span className="text-[#9BA3B4]">Башня: </span>
              <span className="font-mono-code font-bold tabular-nums text-[#38BDF8]">
                {hud.towerHp}/{hud.towerMaxHp}
              </span>
            </div>
            <div>
              <span className="text-[#9BA3B4]">Защита: </span>
              <span className="font-mono-code font-bold tabular-nums text-[#7DD3FC]">
                Ур.{hud.towerDefenseLevel} ({hud.towerArmorPct}%)
              </span>
            </div>
            <div>
              <span className="text-[#9BA3B4]">Страж: </span>
              <span className="font-mono-code font-bold tabular-nums text-[#FDBA74]">
                {hud.playerHp}/{hud.playerMaxHp}
              </span>
            </div>
            <div>
              <span className="text-[#9BA3B4]">Патроны: </span>
              <span className="font-mono-code font-bold tabular-nums text-[#F1EDE4]">
                {hasPistol ? `${pistolAmmo.mag}+${pistolAmmo.reserve}` : '—'} /{' '}
                {hasRifle ? `${rifleAmmo.mag}+${rifleAmmo.reserve}` : '—'}
              </span>
            </div>
          </div>

          <h3 className="mb-2.5 text-[11px] font-bold tracking-wider text-[#9BA3B4]">
            ОРУЖИЕ, ПАТРОНЫ И УЛУЧШЕНИЯ
          </h3>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            {/* Knife Card */}
            <div className="flex flex-col justify-between rounded-md border border-[#2B3240] bg-[#181D27] p-3.5">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-display text-sm font-bold text-[#F1EDE4]">
                    [1] Нож
                  </span>
                  <span className="font-mono-code text-xs font-bold tabular-nums text-[#38BDF8]">
                    Ур. {knifeLv}/{MAX_WEAPON_LEVEL}
                  </span>
                </div>
                <p className="mt-1 text-xs text-[#9BA3B4]">
                  Урон <span className="font-semibold text-[#F1EDE4]">{knifeStats.damage}</span> ·
                  Дальность{' '}
                  <span className="font-semibold text-[#F1EDE4]">{knifeStats.range} м</span> ·
                  бесконечный удар
                </p>
              </div>

              <button
                type="button"
                data-testid="shop-upgrade-knife"
                disabled={knifeUpgradeCost === null || hud.gold < knifeUpgradeCost}
                onClick={() => onBuy('upgrade_knife')}
                className="mt-3 inline-flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-1.5 rounded-md border border-[#3E495E] bg-[#222938] px-3 py-2 text-xs font-semibold text-[#F1EDE4] transition-colors hover:border-[#38BDF8] hover:bg-[#2A3346] disabled:cursor-not-allowed disabled:border-[#242A36] disabled:bg-[#191E28] disabled:text-[#64748B]"
              >
                <ArrowUpCircle className="h-3.5 w-3.5 text-[#38BDF8]" aria-hidden="true" />
                <span>
                  {knifeUpgradeCost === null
                    ? 'Макс. уровень'
                    : `Улучшить · ${knifeUpgradeCost} зол.`}
                </span>
              </button>
            </div>

            {/* Pistol Card */}
            <div className="flex flex-col justify-between rounded-md border border-[#2B3240] bg-[#181D27] p-3.5">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-display text-sm font-bold text-[#F1EDE4]">
                    [2] Пистолет
                  </span>
                  <span className="font-mono-code text-xs font-bold tabular-nums text-[#38BDF8]">
                    {hasPistol
                      ? `Ур. ${pistolLv}/${MAX_WEAPON_LEVEL}`
                      : `${WEAPON_SPECS.pistol.shopCost} зол.`}
                  </span>
                </div>
                <p className="mt-1 text-xs text-[#9BA3B4]">
                  Урон <span className="font-semibold text-[#F1EDE4]">{pistolStats.damage}</span> ·
                  Обойма <span className="font-semibold text-[#F1EDE4]">{pistolStats.magSize}</span>
                  {!hasPistol && ` (+${WEAPON_SPECS.pistol.initialReserve} в запасе)`}
                </p>
              </div>

              {!hasPistol ? (
                <button
                  type="button"
                  data-testid="shop-buy-pistol"
                  disabled={hud.gold < WEAPON_SPECS.pistol.shopCost}
                  onClick={() => onBuy('buy_pistol')}
                  className="mt-3 inline-flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-2 rounded-md bg-[#E05A2B] px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#C94B20] disabled:cursor-not-allowed disabled:bg-[#232936] disabled:text-[#64748B]"
                >
                  <Crosshair className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>
                    {hud.gold < WEAPON_SPECS.pistol.shopCost
                      ? `Нужно ${WEAPON_SPECS.pistol.shopCost} зол.`
                      : `Купить за ${WEAPON_SPECS.pistol.shopCost} зол.`}
                  </span>
                </button>
              ) : (
                <div className="mt-3 flex flex-col gap-2">
                  <button
                    type="button"
                    data-testid="shop-ammo-pistol"
                    disabled={hud.gold < WEAPON_SPECS.pistol.ammoPackCost}
                    onClick={() => onBuy('ammo_pistol')}
                    className="inline-flex min-h-[44px] w-full cursor-pointer items-center justify-center rounded-md border border-[#3E495E] bg-[#222938] px-3 py-2 text-xs font-semibold text-[#FDE68A] transition-colors hover:border-[#F59E0B] hover:bg-[#2A3346] disabled:cursor-not-allowed disabled:border-[#242A36] disabled:bg-[#191E28] disabled:text-[#64748B]"
                  >
                    +{WEAPON_SPECS.pistol.ammoPackAmount} патр. ·{' '}
                    {WEAPON_SPECS.pistol.ammoPackCost} зол.
                  </button>
                  <button
                    type="button"
                    data-testid="shop-upgrade-pistol"
                    disabled={pistolUpgradeCost === null || hud.gold < pistolUpgradeCost}
                    onClick={() => onBuy('upgrade_pistol')}
                    className="inline-flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-1.5 rounded-md border border-[#3E495E] bg-[#222938] px-3 py-2 text-xs font-semibold text-[#F1EDE4] transition-colors hover:border-[#38BDF8] hover:bg-[#2A3346] disabled:cursor-not-allowed disabled:border-[#242A36] disabled:bg-[#191E28] disabled:text-[#64748B]"
                  >
                    <ArrowUpCircle className="h-3.5 w-3.5 text-[#38BDF8]" aria-hidden="true" />
                    <span>
                      {pistolUpgradeCost === null
                        ? 'Макс. уровень'
                        : `Улучшить · ${pistolUpgradeCost} зол.`}
                    </span>
                  </button>
                </div>
              )}
            </div>

            {/* Rifle Card */}
            <div className="flex flex-col justify-between rounded-md border border-[#2B3240] bg-[#181D27] p-3.5">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-display text-sm font-bold text-[#F1EDE4]">
                    [3] Автомат
                  </span>
                  <span className="font-mono-code text-xs font-bold tabular-nums text-[#38BDF8]">
                    {hasRifle
                      ? `Ур. ${rifleLv}/${MAX_WEAPON_LEVEL}`
                      : `${WEAPON_SPECS.rifle.shopCost} зол.`}
                  </span>
                </div>
                <p className="mt-1 text-xs text-[#9BA3B4]">
                  Урон <span className="font-semibold text-[#F1EDE4]">{rifleStats.damage}</span> ·
                  Обойма <span className="font-semibold text-[#F1EDE4]">{rifleStats.magSize}</span>
                  {!hasRifle && ` (+${WEAPON_SPECS.rifle.initialReserve} в запасе)`}
                </p>
              </div>

              {!hasRifle ? (
                <button
                  type="button"
                  data-testid="shop-buy-rifle"
                  disabled={hud.gold < WEAPON_SPECS.rifle.shopCost}
                  onClick={() => onBuy('buy_rifle')}
                  className="mt-3 inline-flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-2 rounded-md bg-[#E05A2B] px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#C94B20] disabled:cursor-not-allowed disabled:bg-[#232936] disabled:text-[#64748B]"
                >
                  <Crosshair className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>
                    {hud.gold < WEAPON_SPECS.rifle.shopCost
                      ? `Нужно ${WEAPON_SPECS.rifle.shopCost} зол.`
                      : `Купить за ${WEAPON_SPECS.rifle.shopCost} зол.`}
                  </span>
                </button>
              ) : (
                <div className="mt-3 flex flex-col gap-2">
                  <button
                    type="button"
                    data-testid="shop-ammo-rifle"
                    disabled={hud.gold < WEAPON_SPECS.rifle.ammoPackCost}
                    onClick={() => onBuy('ammo_rifle')}
                    className="inline-flex min-h-[44px] w-full cursor-pointer items-center justify-center rounded-md border border-[#3E495E] bg-[#222938] px-3 py-2 text-xs font-semibold text-[#FDE68A] transition-colors hover:border-[#F59E0B] hover:bg-[#2A3346] disabled:cursor-not-allowed disabled:border-[#242A36] disabled:bg-[#191E28] disabled:text-[#64748B]"
                  >
                    +{WEAPON_SPECS.rifle.ammoPackAmount} патр. ·{' '}
                    {WEAPON_SPECS.rifle.ammoPackCost} зол.
                  </button>
                  <button
                    type="button"
                    data-testid="shop-upgrade-rifle"
                    disabled={rifleUpgradeCost === null || hud.gold < rifleUpgradeCost}
                    onClick={() => onBuy('upgrade_rifle')}
                    className="inline-flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-1.5 rounded-md border border-[#3E495E] bg-[#222938] px-3 py-2 text-xs font-semibold text-[#F1EDE4] transition-colors hover:border-[#38BDF8] hover:bg-[#2A3346] disabled:cursor-not-allowed disabled:border-[#242A36] disabled:bg-[#191E28] disabled:text-[#64748B]"
                  >
                    <ArrowUpCircle className="h-3.5 w-3.5 text-[#38BDF8]" aria-hidden="true" />
                    <span>
                      {rifleUpgradeCost === null
                        ? 'Макс. уровень'
                        : `Улучшить · ${rifleUpgradeCost} зол.`}
                    </span>
                  </button>
                </div>
              )}
            </div>
          </div>

          <h3 className="mb-2.5 mt-5 text-[11px] font-bold tracking-wider text-[#9BA3B4]">
            ЗАЩИТА БАШНИ И СНАРЯЖЕНИЕ
          </h3>

          {/* Tower Defense Upgrade Row */}
          <div className="mb-3 flex flex-col justify-between gap-3 rounded-md border border-[#284058] bg-[#141D2A] p-3.5 sm:flex-row sm:items-center">
            <div className="flex-1">
              <div className="flex items-center gap-2">
                <Shield className="h-4 w-4 text-[#38BDF8]" aria-hidden="true" />
                <span className="font-display text-sm font-bold text-[#F1EDE4]">
                  Укрепление и турель Башни
                </span>
                <span className="font-mono-code text-xs font-bold tabular-nums text-[#38BDF8]">
                  Ур. {hud.towerDefenseLevel}/{MAX_TOWER_DEFENSE_LEVEL}
                </span>
              </div>
              <p className="mt-1 text-xs text-[#9BA3B4]">
                {nextTowerDef ? (
                  <>
                    След. ур.: макс. HP{' '}
                    <span className="font-semibold text-[#F1EDE4]">{nextTowerDef.maxHp}</span> ·
                    броня{' '}
                    <span className="font-semibold text-[#F1EDE4]">
                      {Math.round(nextTowerDef.armorReduction * 100)}%
                    </span>{' '}
                    · авто-турель{' '}
                    <span className="font-semibold text-[#38BDF8]">
                      {nextTowerDef.turretDamage} ур.
                    </span>
                  </>
                ) : (
                  <>
                    Максимальная защита: HP {curTowerDef.maxHp} · броня{' '}
                    {Math.round(curTowerDef.armorReduction * 100)}% · авто-турель{' '}
                    {curTowerDef.turretDamage} ур.
                  </>
                )}
              </p>
            </div>

            <button
              type="button"
              data-testid="shop-upgrade-tower"
              disabled={towerUpgradeCost === null || hud.gold < towerUpgradeCost}
              onClick={() => onBuy('upgrade_tower_defense')}
              className="inline-flex min-h-[44px] shrink-0 cursor-pointer items-center justify-center gap-2 rounded-md bg-[#0284C7] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#0369A1] disabled:cursor-not-allowed disabled:bg-[#232936] disabled:text-[#64748B]"
            >
              <ArrowUpCircle className="h-4 w-4" aria-hidden="true" />
              <span>
                {towerUpgradeCost === null
                  ? 'Макс. защита'
                  : `Улучшить · ${towerUpgradeCost} зол.`}
              </span>
            </button>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <button
              type="button"
              data-testid="shop-heal-player"
              disabled={hud.playerHp >= hud.playerMaxHp || hud.gold < SHOP_HEAL_COST}
              onClick={() => onBuy('heal_player')}
              className="flex min-h-[48px] cursor-pointer items-center justify-between gap-3 rounded-md border border-[#2B3240] bg-[#181D27] px-4 py-2.5 text-left transition-colors hover:border-[#10B981] disabled:cursor-not-allowed disabled:opacity-55"
            >
              <span className="flex items-center gap-2 text-xs font-semibold text-[#F1EDE4]">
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
              className="flex min-h-[48px] cursor-pointer items-center justify-between gap-3 rounded-md border border-[#2B3240] bg-[#181D27] px-4 py-2.5 text-left transition-colors hover:border-[#38BDF8] disabled:cursor-not-allowed disabled:opacity-55"
            >
              <span className="flex items-center gap-2 text-xs font-semibold text-[#F1EDE4]">
                <ShieldPlus className="h-4 w-4 text-[#38BDF8]" aria-hidden="true" />
                <span>Ремонт Башни (+{SHOP_TOWER_AMOUNT} HP)</span>
              </span>
              <span className="font-mono-code text-xs font-bold tabular-nums text-[#F59E0B]">
                {hud.towerHp >= hud.towerMaxHp ? 'Полн.' : `${SHOP_TOWER_COST} зол.`}
              </span>
            </button>
          </div>
        </div>

        {/* Footer Action */}
        <div className="flex items-center justify-between gap-3 border-t border-[#262C38] bg-[#11141B] px-5 py-3">
          <span className="hidden text-xs text-[#9BA3B4] sm:inline">
            Монстры приносят золото за каждое убийство · оружие открывается только в магазине
          </span>
          <button
            type="button"
            onClick={onClose}
            className="ml-auto inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-md bg-[#E05A2B] px-5 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#C94B20] whitespace-nowrap"
          >
            <Play className="h-4 w-4 fill-current" aria-hidden="true" />
            <span>Вернуться в бой</span>
          </button>
        </div>
      </div>
    </div>
  );
}
