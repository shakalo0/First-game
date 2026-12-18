import test from 'node:test';
import assert from 'node:assert/strict';
import {
  INITIAL_GOLD,
  INTERMISSION_SECONDS,
  MAX_TOWER_DEFENSE_LEVEL,
  MAX_WEAPON_LEVEL,
  PORTAL_POS,
  WEAPON_SPECS,
  applyPlayerDamage,
  applyTowerDamage,
  buildWaveSpawnQueue,
  calculateEarlyWaveBonus,
  calculateWaveClearBonus,
  canReloadWeapon,
  clampDt,
  clampPlayerToCourtyard,
  completeWeaponReload,
  computeWaveScale,
  createInitialPlayer,
  createInitialTower,
  createMonsterFromPortal,
  formatTimerMMSS,
  getEffectiveWeaponStats,
  getTowerDefenseStats,
  getTowerDefenseUpgradeCost,
  getWeaponUpgradeCost,
  isInMeleeCone,
  purchaseShopItem,
  trySwitchWeapon,
} from './rules';

test('clampDt clamps frame time spikes to 0.05s', () => {
  assert.equal(clampDt(0.016), 0.016);
  assert.equal(clampDt(0.4), 0.05);
  assert.equal(clampDt(-1), 0);
});

test('weapons start with knife only and unlock strictly through shop purchases', () => {
  const player = createInitialPlayer();
  const tower = createInitialTower();
  assert.deepEqual(player.unlockedWeapons, ['knife']);
  assert.equal(player.activeWeapon, 'knife');
  assert.equal(trySwitchWeapon(player, 'pistol'), false);
  assert.equal(trySwitchWeapon(player, 'rifle'), false);

  // Buying pistol and rifle requires gold in the shop
  player.gold = 500;
  assert.equal(purchaseShopItem(player, tower, 'buy_pistol').ok, true);
  assert.equal(player.activeWeapon, 'pistol');
  assert.equal(trySwitchWeapon(player, 'knife'), true);
  assert.equal(trySwitchWeapon(player, 'rifle'), false);

  assert.equal(purchaseShopItem(player, tower, 'buy_rifle').ok, true);
  assert.deepEqual(player.unlockedWeapons, ['knife', 'pistol', 'rifle']);
  assert.equal(player.activeWeapon, 'rifle');
});

test('shop purchases weapons, ammo packs, weapon upgrades, and tower defense upgrades', () => {
  const player = createInitialPlayer();
  const tower = createInitialTower();
  assert.equal(player.gold, INITIAL_GOLD);

  // Cannot buy pistol with initial gold (costs 140)
  assert.equal(purchaseShopItem(player, tower, 'buy_pistol').ok, false);
  // Cannot buy ammo or upgrade locked pistol before buying it
  assert.equal(purchaseShopItem(player, tower, 'ammo_pistol').ok, false);
  assert.equal(purchaseShopItem(player, tower, 'upgrade_pistol').ok, false);

  // Upgrade knife at Lv1 -> Lv2
  const knifeCost = getWeaponUpgradeCost('knife', 1)!;
  player.gold = 500;
  assert.equal(purchaseShopItem(player, tower, 'upgrade_knife').ok, true);
  assert.equal(player.weaponLevels.knife, 2);
  assert.equal(player.gold, 500 - knifeCost);
  assert.ok(
    getEffectiveWeaponStats('knife', 2).damage > getEffectiveWeaponStats('knife', 1).damage,
  );

  // Buy pistol and upgrade it
  assert.equal(purchaseShopItem(player, tower, 'buy_pistol').ok, true);
  const oldMag = getEffectiveWeaponStats('pistol', 1).magSize;
  assert.equal(purchaseShopItem(player, tower, 'upgrade_pistol').ok, true);
  assert.equal(player.weaponLevels.pistol, 2);
  const newMag = getEffectiveWeaponStats('pistol', 2).magSize;
  assert.ok(newMag > oldMag);
  assert.equal(player.ammo.pistol, newMag);

  // Buy pistol ammo pack
  const prevReserve = player.reserveAmmo.pistol;
  assert.equal(purchaseShopItem(player, tower, 'ammo_pistol').ok, true);
  assert.equal(
    player.reserveAmmo.pistol,
    prevReserve + WEAPON_SPECS.pistol.ammoPackAmount,
  );

  // Upgrade tower defense (raises maxHp, heals bonus, grants armor & turret)
  player.gold = 1000;
  const defCost = getTowerDefenseUpgradeCost(1)!;
  assert.equal(purchaseShopItem(player, tower, 'upgrade_tower_defense').ok, true);
  assert.equal(tower.defenseLevel, 2);
  assert.equal(tower.maxHp, getTowerDefenseStats(2).maxHp);
  assert.equal(tower.hp, getTowerDefenseStats(2).maxHp);
  assert.equal(player.gold, 1000 - defCost);
  assert.ok(getTowerDefenseStats(2).turretDamage > 0);

  // Armor reduces incoming tower damage
  applyTowerDamage(tower, 40);
  const expectedDmg = Math.round(40 * (1 - getTowerDefenseStats(2).armorReduction));
  assert.equal(tower.hp, tower.maxHp - expectedDmg);

  // Repair wounded tower
  assert.equal(purchaseShopItem(player, tower, 'repair_tower').ok, true);
  assert.equal(tower.hp, tower.maxHp);

  // Max weapon & tower levels clamp cleanly
  player.weaponLevels.knife = MAX_WEAPON_LEVEL;
  assert.equal(purchaseShopItem(player, tower, 'upgrade_knife').ok, false);
  tower.defenseLevel = MAX_TOWER_DEFENSE_LEVEL;
  assert.equal(purchaseShopItem(player, tower, 'upgrade_tower_defense').ok, false);
});

test('reloading pulls from reserveAmmo up to upgraded magSize and stops when empty', () => {
  const player = createInitialPlayer();
  const tower = createInitialTower();
  player.gold = 500;
  purchaseShopItem(player, tower, 'buy_pistol');
  purchaseShopItem(player, tower, 'upgrade_pistol'); // magSize becomes 15
  player.ammo.pistol = 4;
  player.reserveAmmo.pistol = 5;

  assert.equal(canReloadWeapon(player, 'pistol'), true);
  const loaded = completeWeaponReload(player, 'pistol');
  assert.equal(loaded, 5);
  assert.equal(player.ammo.pistol, 9);
  assert.equal(player.reserveAmmo.pistol, 0);
  assert.equal(canReloadWeapon(player, 'pistol'), false);
});

test('each wave spawns strictly more monsters and stronger stats from the portal', () => {
  let prevCount = 0;
  let prevRunnerHp = 0;
  let prevRunnerDmg = 0;

  for (let w = 1; w <= 5; w++) {
    const scale = computeWaveScale(w);
    const queue = buildWaveSpawnQueue(w);
    const runner = createMonsterFromPortal('runner', w, w);

    assert.ok(queue.length > prevCount, `Wave ${w} count must exceed wave ${w - 1}`);
    assert.ok(runner.hp > prevRunnerHp, `Wave ${w} HP must exceed wave ${w - 1}`);
    assert.ok(runner.damage > prevRunnerDmg, `Wave ${w} damage must exceed wave ${w - 1}`);
    assert.ok(scale.speedMult >= 1);
    assert.equal(runner.x, PORTAL_POS.x);
    assert.ok(runner.z > PORTAL_POS.z);

    prevCount = queue.length;
    prevRunnerHp = runner.hp;
    prevRunnerDmg = runner.damage;
  }
});

test('wave 5 includes the Portal Overlord boss', () => {
  const w5 = buildWaveSpawnQueue(5);
  assert.ok(w5.includes('overlord'));
});

test('isInMeleeCone checks forward camera direction (-Z at yaw=0) accurately', () => {
  assert.equal(isInMeleeCone(0, 5, 0, 0, 2.5, 0.65, 3.4), true);
  assert.equal(isInMeleeCone(0, 5, 0, 0, 7.5, 0.65, 3.4), false);
  assert.equal(isInMeleeCone(0, 5, 0, 0, -5, 0.65, 3.4), false);
});

test('clampPlayerToCourtyard keeps player outside tower footprint and inside courtyard', () => {
  const tower = createInitialTower();
  const pos = clampPlayerToCourtyard(tower.x, tower.z, tower, 0.65);
  const dist = Math.hypot(pos.x - tower.x, pos.z - tower.z);
  assert.ok(dist >= tower.radius + 0.64);
});

test('tower and player damage reach 0 HP cleanly', () => {
  const tower = createInitialTower();
  const player = createInitialPlayer();

  assert.equal(applyTowerDamage(tower, 40), true);
  assert.equal(tower.hp, 60);
  applyTowerDamage(tower, 90);
  assert.equal(tower.hp, 0);

  assert.equal(applyPlayerDamage(player, 25), true);
  assert.equal(player.hp, 75);
  player.invulnTimer = 0;
  applyPlayerDamage(player, 100);
  assert.equal(player.hp, 0);
});

test('3-minute intermission timer formatting and economy bonuses work accurately', () => {
  assert.equal(INTERMISSION_SECONDS, 180);
  assert.equal(formatTimerMMSS(180), '03:00');
  assert.equal(formatTimerMMSS(125.2), '02:06');
  assert.equal(formatTimerMMSS(0), '00:00');
  assert.equal(formatTimerMMSS(-4), '00:00');

  assert.equal(calculateWaveClearBonus(1), 90);
  assert.equal(calculateWaveClearBonus(2), 130);
  assert.equal(calculateWaveClearBonus(5), 250);

  assert.equal(calculateEarlyWaveBonus(180), 60);
  assert.equal(calculateEarlyWaveBonus(90), 30);
  assert.equal(calculateEarlyWaveBonus(2), 0);
  assert.equal(calculateEarlyWaveBonus(0), 0);

  // Initial gold lets player buy pistol after ~3 wave-1 kills + clear bonus easily
  assert.equal(INITIAL_GOLD, 80);
  assert.ok(INITIAL_GOLD < WEAPON_SPECS.pistol.shopCost);
  assert.ok(WEAPON_SPECS.pistol.shopCost < WEAPON_SPECS.rifle.shopCost);
});
