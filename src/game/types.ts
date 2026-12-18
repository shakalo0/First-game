export type GameState = 'title' | 'cutscene' | 'playing' | 'paused' | 'shop' | 'gameover';

export type WavePhase = 'combat' | 'prep';

export type WeaponId = 'knife' | 'pistol' | 'rifle';

export type MonsterKind = 'runner' | 'spitter' | 'brute' | 'overlord';

export type CrosshairColor = '#F1EDE4' | '#38BDF8' | '#10B981' | '#F59E0B' | '#EF4444';

export type ShopItemId =
  | 'buy_pistol'
  | 'buy_rifle'
  | 'ammo_pistol'
  | 'ammo_rifle'
  | 'upgrade_knife'
  | 'upgrade_pistol'
  | 'upgrade_rifle'
  | 'upgrade_tower_defense'
  | 'heal_player'
  | 'repair_tower';

export interface GameSettings {
  sensitivity: number; // 0.4 .. 2.2
  fov: number; // 60 .. 90
  volume: number; // 0 .. 1
  muted: boolean;
  crosshairColor: CrosshairColor;
}

export interface SavedRunState {
  wave: number;
  wavePhase: WavePhase;
  prepTimer: number;
  score: number;
  kills: number;
  runElapsed: number;
  playerHp: number;
  gold: number;
  activeWeapon: WeaponId;
  unlockedWeapons: WeaponId[];
  weaponLevels: Record<WeaponId, number>;
  ammo: Record<WeaponId, number>;
  reserveAmmo: Record<WeaponId, number>;
  towerHp: number;
  towerMaxHp: number;
  towerDefenseLevel: number;
  savedAt: number;
}

export interface WeaponSpec {
  id: WeaponId;
  slot: 1 | 2 | 3;
  name: string;
  shopCost: number;
  damage: number;
  cooldown: number;
  range: number;
  automatic: boolean;
  magSize: number; // 0 = melee (infinite)
  initialReserve: number;
  ammoPackAmount: number;
  ammoPackCost: number;
  reloadTime: number;
  recoilKick: number;
}

export interface EffectiveWeaponStats {
  level: number;
  damage: number;
  cooldown: number;
  range: number;
  magSize: number;
  reloadTime: number;
}

export interface TowerDefenseStats {
  level: number;
  maxHp: number;
  armorReduction: number; // 0..0.40
  turretDamage: number; // 0 at lv1
  turretCooldown: number;
  turretRange: number;
}

export interface PlayerFpsState {
  x: number;
  y: number; // vertical height (0 = ground)
  z: number;
  vx: number;
  vy: number;
  vz: number;
  yaw: number;   // radians, 0 faces -Z (toward portal)
  pitch: number; // radians
  onGround: boolean;
  coyoteTimer: number;
  jumpBufferTimer: number;
  hp: number;
  maxHp: number;
  invulnTimer: number;
  flashTimer: number;
  gold: number;
  activeWeapon: WeaponId;
  unlockedWeapons: WeaponId[];
  weaponLevels: Record<WeaponId, number>;
  fireCooldown: number;
  reloadTimer: number;
  ammo: Record<WeaponId, number>;
  reserveAmmo: Record<WeaponId, number>;
  walkPhase: number;
  attackAnimTimer: number;
  recoilOffset: number;
}

export interface TowerState {
  x: number;
  z: number;
  hp: number;
  maxHp: number;
  defenseLevel: number;
  turretTimer: number;
  radius: number;
  flashTimer: number;
}

export interface MonsterEntity {
  id: number;
  kind: MonsterKind;
  x: number;
  z: number;
  vx: number;
  vz: number;
  hp: number;
  maxHp: number;
  radius: number;
  speed: number;
  damage: number;
  attackRange: number;
  telegraphTimer: number;
  telegraphMax: number;
  attackCooldown: number;
  aimX: number;
  aimZ: number;
  flashTimer: number;
  koTimer: number;
  koSpin: number;
  walkPhase: number;
  hasToken: boolean;
}

export interface ProjectileEntity {
  active: boolean;
  fromPlayer: boolean;
  fromTower?: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  radius: number;
  damage: number;
  life: number;
}

export interface ParticleSlot {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
}

export interface HudSnapshot {
  state: GameState;
  playerHp: number;
  playerMaxHp: number;
  towerHp: number;
  towerMaxHp: number;
  towerDefenseLevel: number;
  towerArmorPct: number;
  gold: number;
  activeWeapon: WeaponId;
  unlockedWeapons: WeaponId[];
  weaponLevels: Record<WeaponId, number>;
  ammo: number;
  reserveAmmo: number;
  magSize: number;
  weaponAmmonMap: Record<WeaponId, { mag: number; reserve: number }>;
  reloading: boolean;
  reloadProgress: number;
  outOfAmmo: boolean;
  score: number;
  bestScore: number;
  wave: number;
  nextWave: number;
  wavePhase: WavePhase;
  prepTimer: number;
  earlyStartBonus: number;
  maxWaves: number;
  kills: number;
  monstersRemaining: number;
  bossHpRatio: number | null;
  bannerText: string | null;
  pointerLocked: boolean;
  hitMarkerActive: boolean;
  cutsceneProgress: number;
}

export interface RunSummary {
  victory: boolean;
  reason: 'victory' | 'tower_destroyed' | 'player_fallen';
  score: number;
  bestScore: number;
  wave: number;
  maxWaves: number;
  kills: number;
  towerHpPct: number;
  elapsedSec: number;
}
