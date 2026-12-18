import type {
  EffectiveWeaponStats,
  GameSettings,
  MonsterEntity,
  MonsterKind,
  PlayerFpsState,
  ShopItemId,
  TowerDefenseStats,
  TowerState,
  WeaponId,
  WeaponSpec,
} from './types';

export const COURTYARD_HALF_W = 18;
export const COURTYARD_MIN_Z = -24;
export const COURTYARD_MAX_Z = 18;
export const PORTAL_POS = { x: 0, z: -21.5 };
export const TOWER_POS = { x: 0, z: 12.5 };
export const MAX_WAVES = 5;
export const MAX_ATTACK_TOKENS = 4;

// Balanced economy & 3-minute intermission between waves
export const INITIAL_GOLD = 80;
export const INTERMISSION_SECONDS = 180; // 3:00 between waves

export const MAX_WEAPON_LEVEL = 4;
export const MAX_TOWER_DEFENSE_LEVEL = 4;

export const SHOP_HEAL_COST = 50;
export const SHOP_HEAL_AMOUNT = 40;
export const SHOP_TOWER_COST = 60;
export const SHOP_TOWER_AMOUNT = 40;

export const DEFAULT_SETTINGS: GameSettings = {
  sensitivity: 1.0,
  fov: 68,
  volume: 0.75,
  muted: false,
  crosshairColor: '#F1EDE4',
};

export const WEAPON_SPECS: Record<WeaponId, WeaponSpec> = {
  knife: {
    id: 'knife',
    slot: 1,
    name: 'Нож',
    shopCost: 0,
    damage: 38,
    cooldown: 0.34,
    range: 3.4,
    automatic: false,
    magSize: 0,
    initialReserve: 0,
    ammoPackAmount: 0,
    ammoPackCost: 0,
    reloadTime: 0,
    recoilKick: 0.28,
  },
  pistol: {
    id: 'pistol',
    slot: 2,
    name: 'Пистолет',
    shopCost: 140,
    damage: 46,
    cooldown: 0.24,
    range: 46,
    automatic: false,
    magSize: 12,
    initialReserve: 36,
    ammoPackAmount: 24,
    ammoPackCost: 35,
    reloadTime: 0.92,
    recoilKick: 0.45,
  },
  rifle: {
    id: 'rifle',
    slot: 3,
    name: 'Автомат',
    shopCost: 280,
    damage: 32,
    cooldown: 0.095,
    range: 52,
    automatic: true,
    magSize: 30,
    initialReserve: 90,
    ammoPackAmount: 60,
    ammoPackCost: 60,
    reloadTime: 1.2,
    recoilKick: 0.32,
  },
};

const WEAPON_UPGRADE_COSTS: Record<WeaponId, [number, number, number]> = {
  knife: [75, 130, 210],
  pistol: [100, 170, 260],
  rifle: [140, 230, 340],
};

const TOWER_DEFENSE_TIERS: TowerDefenseStats[] = [
  {
    level: 1,
    maxHp: 100,
    armorReduction: 0,
    turretDamage: 0,
    turretCooldown: 0,
    turretRange: 0,
  },
  {
    level: 2,
    maxHp: 145,
    armorReduction: 0.15,
    turretDamage: 24,
    turretCooldown: 1.75,
    turretRange: 14.5,
  },
  {
    level: 3,
    maxHp: 195,
    armorReduction: 0.28,
    turretDamage: 36,
    turretCooldown: 1.25,
    turretRange: 17.5,
  },
  {
    level: 4,
    maxHp: 250,
    armorReduction: 0.42,
    turretDamage: 50,
    turretCooldown: 0.92,
    turretRange: 21,
  },
];

const TOWER_DEFENSE_COSTS: [number, number, number] = [130, 210, 310];

export function formatTimerMMSS(totalSeconds: number): string {
  const sec = Math.max(0, Math.ceil(totalSeconds));
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function calculateWaveClearBonus(wave: number): number {
  const w = Math.max(1, Math.floor(wave));
  return 50 + w * 40; // W1: 90, W2: 130, W3: 170, W4: 210, W5: 250
}

export function calculateEarlyWaveBonus(remainingSeconds: number): number {
  const sec = Math.max(0, Math.floor(remainingSeconds));
  if (sec < 3) return 0;
  return Math.min(60, Math.floor(sec / 3));
}

export function getEffectiveWeaponStats(weapon: WeaponId, level: number): EffectiveWeaponStats {
  const spec = WEAPON_SPECS[weapon];
  const lv = Math.max(1, Math.min(MAX_WEAPON_LEVEL, Math.floor(level)));
  const bonusSteps = lv - 1;
  return {
    level: lv,
    damage: Math.round(spec.damage * (1 + bonusSteps * 0.26)),
    cooldown: Number((spec.cooldown * Math.pow(0.92, bonusSteps)).toFixed(3)),
    range: weapon === 'knife' ? Number((spec.range + bonusSteps * 0.28).toFixed(2)) : spec.range,
    magSize:
      spec.magSize === 0
        ? 0
        : spec.magSize + bonusSteps * (weapon === 'pistol' ? 3 : 6),
    reloadTime:
      spec.reloadTime === 0
        ? 0
        : Number((spec.reloadTime * Math.pow(0.9, bonusSteps)).toFixed(2)),
  };
}

export function getWeaponUpgradeCost(weapon: WeaponId, currentLevel: number): number | null {
  const lv = Math.max(1, Math.floor(currentLevel));
  if (lv >= MAX_WEAPON_LEVEL) return null;
  return WEAPON_UPGRADE_COSTS[weapon][lv - 1] ?? null;
}

export function getTowerDefenseStats(level: number): TowerDefenseStats {
  const idx = Math.max(0, Math.min(TOWER_DEFENSE_TIERS.length - 1, Math.floor(level) - 1));
  return TOWER_DEFENSE_TIERS[idx];
}

export function getTowerDefenseUpgradeCost(currentLevel: number): number | null {
  const lv = Math.max(1, Math.floor(currentLevel));
  if (lv >= MAX_TOWER_DEFENSE_LEVEL) return null;
  return TOWER_DEFENSE_COSTS[lv - 1] ?? null;
}

export interface MonsterArchetypeBase {
  hp: number;
  speed: number;
  damage: number;
  radius: number;
  attackRange: number;
  telegraphDuration: number;
  score: number;
  gold: number;
}

export const MONSTER_BASES: Record<MonsterKind, MonsterArchetypeBase> = {
  runner: {
    hp: 36,
    speed: 4.5,
    damage: 9,
    radius: 0.65,
    attackRange: 1.9,
    telegraphDuration: 0.35,
    score: 100,
    gold: 28,
  },
  spitter: {
    hp: 54,
    speed: 3.3,
    damage: 12,
    radius: 0.78,
    attackRange: 13.5,
    telegraphDuration: 0.55,
    score: 160,
    gold: 46,
  },
  brute: {
    hp: 165,
    speed: 2.35,
    damage: 20,
    radius: 1.15,
    attackRange: 2.4,
    telegraphDuration: 0.65,
    score: 280,
    gold: 88,
  },
  overlord: {
    hp: 640,
    speed: 2.0,
    damage: 26,
    radius: 1.65,
    attackRange: 15.0,
    telegraphDuration: 0.65,
    score: 1500,
    gold: 450,
  },
};

export function clampDt(rawDt: number): number {
  if (!Number.isFinite(rawDt) || rawDt < 0) return 0;
  return Math.min(rawDt, 0.05);
}

export function clampPlayerToCourtyard(
  x: number,
  z: number,
  tower: TowerState,
  playerRadius = 0.65,
): { x: number; z: number } {
  let cx = Math.max(-COURTYARD_HALF_W + playerRadius, Math.min(COURTYARD_HALF_W - playerRadius, x));
  let cz = Math.max(COURTYARD_MIN_Z + 1.5, Math.min(COURTYARD_MAX_Z - playerRadius, z));

  const dx = cx - tower.x;
  const dz = cz - tower.z;
  const minD = tower.radius + playerRadius;
  const dist = Math.hypot(dx, dz);
  if (dist > 0.0001 && dist < minD) {
    cx = tower.x + (dx / dist) * minD;
    cz = tower.z + (dz / dist) * minD;
  } else if (dist <= 0.0001) {
    cz = tower.z - minD;
  }

  return { x: cx, z: cz };
}

export function createInitialTower(): TowerState {
  const baseStats = getTowerDefenseStats(1);
  return {
    x: TOWER_POS.x,
    z: TOWER_POS.z,
    hp: baseStats.maxHp,
    maxHp: baseStats.maxHp,
    defenseLevel: 1,
    turretTimer: 0,
    radius: 2.35,
    flashTimer: 0,
  };
}

export function createInitialPlayer(): PlayerFpsState {
  return {
    x: 0,
    y: 0,
    z: 4.5,
    vx: 0,
    vy: 0,
    vz: 0,
    yaw: 0,
    pitch: 0,
    onGround: true,
    coyoteTimer: 0,
    jumpBufferTimer: 0,
    hp: 100,
    maxHp: 100,
    invulnTimer: 0,
    flashTimer: 0,
    gold: INITIAL_GOLD,
    activeWeapon: 'knife',
    unlockedWeapons: ['knife'],
    weaponLevels: {
      knife: 1,
      pistol: 1,
      rifle: 1,
    },
    fireCooldown: 0,
    reloadTimer: 0,
    ammo: {
      knife: 0,
      pistol: WEAPON_SPECS.pistol.magSize,
      rifle: WEAPON_SPECS.rifle.magSize,
    },
    reserveAmmo: {
      knife: 0,
      pistol: WEAPON_SPECS.pistol.initialReserve,
      rifle: WEAPON_SPECS.rifle.initialReserve,
    },
    walkPhase: 0,
    attackAnimTimer: 0,
    recoilOffset: 0,
  };
}

export function trySwitchWeapon(player: PlayerFpsState, weapon: WeaponId): boolean {
  if (!player.unlockedWeapons.includes(weapon)) {
    return false;
  }
  if (player.activeWeapon === weapon) return false;
  player.activeWeapon = weapon;
  player.reloadTimer = 0;
  player.attackAnimTimer = 0;
  return true;
}

export function canReloadWeapon(player: PlayerFpsState, weapon: WeaponId): boolean {
  const stats = getEffectiveWeaponStats(weapon, player.weaponLevels[weapon]);
  if (stats.magSize <= 0) return false;
  if (player.ammo[weapon] >= stats.magSize) return false;
  return player.reserveAmmo[weapon] > 0;
}

export function completeWeaponReload(player: PlayerFpsState, weapon: WeaponId): number {
  const stats = getEffectiveWeaponStats(weapon, player.weaponLevels[weapon]);
  if (stats.magSize <= 0) return 0;
  const needed = Math.max(0, stats.magSize - player.ammo[weapon]);
  const loaded = Math.min(needed, player.reserveAmmo[weapon]);
  player.ammo[weapon] += loaded;
  player.reserveAmmo[weapon] -= loaded;
  return loaded;
}

export interface ShopPurchaseResult {
  ok: boolean;
  reason?: string;
}

function upgradePlayerWeapon(player: PlayerFpsState, weapon: WeaponId): ShopPurchaseResult {
  if (!player.unlockedWeapons.includes(weapon)) {
    return { ok: false, reason: 'weapon_locked' };
  }
  const currentLevel = player.weaponLevels[weapon];
  const cost = getWeaponUpgradeCost(weapon, currentLevel);
  if (cost === null) {
    return { ok: false, reason: 'max_level' };
  }
  if (player.gold < cost) {
    return { ok: false, reason: 'not_enough_gold' };
  }
  const oldMag = getEffectiveWeaponStats(weapon, currentLevel).magSize;
  const newMag = getEffectiveWeaponStats(weapon, currentLevel + 1).magSize;
  player.gold -= cost;
  player.weaponLevels[weapon] = currentLevel + 1;
  if (newMag > oldMag) {
    player.ammo[weapon] = Math.min(newMag, player.ammo[weapon] + (newMag - oldMag));
  }
  return { ok: true };
}

export function purchaseShopItem(
  player: PlayerFpsState,
  tower: TowerState,
  item: ShopItemId,
): ShopPurchaseResult {
  switch (item) {
    case 'buy_pistol': {
      if (player.unlockedWeapons.includes('pistol')) {
        return { ok: false, reason: 'already_owned' };
      }
      if (player.gold < WEAPON_SPECS.pistol.shopCost) {
        return { ok: false, reason: 'not_enough_gold' };
      }
      player.gold -= WEAPON_SPECS.pistol.shopCost;
      player.unlockedWeapons.push('pistol');
      player.ammo.pistol = getEffectiveWeaponStats('pistol', player.weaponLevels.pistol).magSize;
      player.reserveAmmo.pistol = WEAPON_SPECS.pistol.initialReserve;
      player.activeWeapon = 'pistol';
      player.reloadTimer = 0;
      return { ok: true };
    }
    case 'buy_rifle': {
      if (player.unlockedWeapons.includes('rifle')) {
        return { ok: false, reason: 'already_owned' };
      }
      if (player.gold < WEAPON_SPECS.rifle.shopCost) {
        return { ok: false, reason: 'not_enough_gold' };
      }
      player.gold -= WEAPON_SPECS.rifle.shopCost;
      player.unlockedWeapons.push('rifle');
      player.ammo.rifle = getEffectiveWeaponStats('rifle', player.weaponLevels.rifle).magSize;
      player.reserveAmmo.rifle = WEAPON_SPECS.rifle.initialReserve;
      player.activeWeapon = 'rifle';
      player.reloadTimer = 0;
      return { ok: true };
    }
    case 'ammo_pistol': {
      if (!player.unlockedWeapons.includes('pistol')) {
        return { ok: false, reason: 'weapon_locked' };
      }
      if (player.gold < WEAPON_SPECS.pistol.ammoPackCost) {
        return { ok: false, reason: 'not_enough_gold' };
      }
      player.gold -= WEAPON_SPECS.pistol.ammoPackCost;
      player.reserveAmmo.pistol += WEAPON_SPECS.pistol.ammoPackAmount;
      return { ok: true };
    }
    case 'ammo_rifle': {
      if (!player.unlockedWeapons.includes('rifle')) {
        return { ok: false, reason: 'weapon_locked' };
      }
      if (player.gold < WEAPON_SPECS.rifle.ammoPackCost) {
        return { ok: false, reason: 'not_enough_gold' };
      }
      player.gold -= WEAPON_SPECS.rifle.ammoPackCost;
      player.reserveAmmo.rifle += WEAPON_SPECS.rifle.ammoPackAmount;
      return { ok: true };
    }
    case 'upgrade_knife':
      return upgradePlayerWeapon(player, 'knife');
    case 'upgrade_pistol':
      return upgradePlayerWeapon(player, 'pistol');
    case 'upgrade_rifle':
      return upgradePlayerWeapon(player, 'rifle');
    case 'upgrade_tower_defense': {
      const cost = getTowerDefenseUpgradeCost(tower.defenseLevel);
      if (cost === null) {
        return { ok: false, reason: 'max_level' };
      }
      if (player.gold < cost) {
        return { ok: false, reason: 'not_enough_gold' };
      }
      const prevMaxHp = tower.maxHp;
      const nextLevel = tower.defenseLevel + 1;
      const nextStats = getTowerDefenseStats(nextLevel);
      player.gold -= cost;
      tower.defenseLevel = nextLevel;
      tower.maxHp = nextStats.maxHp;
      tower.hp = Math.min(tower.maxHp, tower.hp + Math.max(0, nextStats.maxHp - prevMaxHp));
      return { ok: true };
    }
    case 'heal_player': {
      if (player.hp >= player.maxHp) {
        return { ok: false, reason: 'already_full' };
      }
      if (player.gold < SHOP_HEAL_COST) {
        return { ok: false, reason: 'not_enough_gold' };
      }
      player.gold -= SHOP_HEAL_COST;
      player.hp = Math.min(player.maxHp, player.hp + SHOP_HEAL_AMOUNT);
      return { ok: true };
    }
    case 'repair_tower': {
      if (tower.hp >= tower.maxHp) {
        return { ok: false, reason: 'already_full' };
      }
      if (player.gold < SHOP_TOWER_COST) {
        return { ok: false, reason: 'not_enough_gold' };
      }
      player.gold -= SHOP_TOWER_COST;
      tower.hp = Math.min(tower.maxHp, tower.hp + SHOP_TOWER_AMOUNT);
      return { ok: true };
    }
  }
}

export interface WaveScale {
  count: number;
  hpMult: number;
  speedMult: number;
  damageMult: number;
}

export function computeWaveScale(wave: number): WaveScale {
  const w = Math.max(1, Math.floor(wave));
  return {
    count: 6 + (w - 1) * 4,
    hpMult: 1 + (w - 1) * 0.3,
    speedMult: 1 + (w - 1) * 0.08,
    damageMult: 1 + (w - 1) * 0.18,
  };
}

export function buildWaveSpawnQueue(wave: number): MonsterKind[] {
  const w = Math.max(1, Math.floor(wave));
  const { count } = computeWaveScale(w);
  const queue: MonsterKind[] = [];

  for (let i = 0; i < count; i++) {
    if (w === 1) {
      queue.push('runner');
    } else if (w === 2) {
      queue.push(i % 3 === 1 ? 'spitter' : 'runner');
    } else if (w === 3) {
      if (i % 4 === 3) queue.push('brute');
      else if (i % 3 === 1) queue.push('spitter');
      else queue.push('runner');
    } else if (w === 4) {
      if (i % 3 === 2) queue.push('brute');
      else if (i % 3 === 1) queue.push('spitter');
      else queue.push('runner');
    } else {
      if (i === count - 1) queue.push('overlord');
      else if (i % 3 === 2) queue.push('brute');
      else if (i % 3 === 1) queue.push('spitter');
      else queue.push('runner');
    }
  }
  return queue;
}

export function createMonsterFromPortal(
  kind: MonsterKind,
  wave: number,
  id: number,
  jitterX: number = 0,
): MonsterEntity {
  const base = MONSTER_BASES[kind];
  const scale = computeWaveScale(wave);
  const hp = Math.round(base.hp * scale.hpMult);
  return {
    id,
    kind,
    x: PORTAL_POS.x + jitterX,
    z: PORTAL_POS.z + 1.1,
    vx: 0,
    vz: 0,
    hp,
    maxHp: hp,
    radius: base.radius,
    speed: base.speed * scale.speedMult,
    damage: Math.round(base.damage * scale.damageMult),
    attackRange: base.attackRange,
    telegraphTimer: 0,
    telegraphMax: base.telegraphDuration,
    attackCooldown: 0.65,
    aimX: 0,
    aimZ: 1,
    flashTimer: 0,
    koTimer: 0,
    koSpin: 0,
    walkPhase: 0,
    hasToken: false,
  };
}

export function isInMeleeCone(
  playerX: number,
  playerZ: number,
  yaw: number,
  targetX: number,
  targetZ: number,
  targetRadius: number,
  reach: number,
  minCosAngle = 0.45,
): boolean {
  const dx = targetX - playerX;
  const dz = targetZ - playerZ;
  const dist = Math.hypot(dx, dz);
  if (dist > reach + targetRadius) return false;
  if (dist < 0.001) return true;
  const fx = -Math.sin(yaw);
  const fz = -Math.cos(yaw);
  const dot = (dx / dist) * fx + (dz / dist) * fz;
  return dot >= minCosAngle;
}

export function applyTowerDamage(tower: TowerState, amount: number): boolean {
  if (tower.hp <= 0 || amount <= 0) return false;
  const def = getTowerDefenseStats(tower.defenseLevel);
  const mitigated = Math.max(1, Math.round(amount * (1 - def.armorReduction)));
  tower.hp = Math.max(0, tower.hp - mitigated);
  tower.flashTimer = 0.14;
  return true;
}

export function applyPlayerDamage(player: PlayerFpsState, amount: number): boolean {
  if (player.invulnTimer > 0 || player.hp <= 0 || amount <= 0) return false;
  player.hp = Math.max(0, player.hp - amount);
  player.invulnTimer = 0.65;
  player.flashTimer = 0.16;
  return true;
}

export function calculateKillScore(kind: MonsterKind, wave: number): number {
  const base = MONSTER_BASES[kind].score;
  return Math.round(base * (1 + (Math.max(1, wave) - 1) * 0.15));
}

export function calculateKillGold(kind: MonsterKind, wave: number): number {
  const base = MONSTER_BASES[kind].gold;
  return Math.round(base * (1 + (Math.max(1, wave) - 1) * 0.1));
}

export function getWaveTitle(wave: number): string {
  switch (wave) {
    case 1:
      return 'Волна 1 · Кровопускатели Варпа';
    case 2:
      return 'Волна 2 · Чумные стрелки Нургла';
    case 3:
      return 'Волна 3 · Штурмовики Хаоса';
    case 4:
      return 'Волна 4 · Натиск Неделимого';
    case 5:
      return 'Финал · Лорд Портала';
    default:
      return `Волна ${wave}`;
  }
}
