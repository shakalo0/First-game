import * as THREE from 'three';
import type { MaterialLibrary } from './materials3d';
import {
  COURTYARD_HALF_W,
  COURTYARD_MAX_Z,
  COURTYARD_MIN_Z,
  PORTAL_POS,
  TOWER_POS,
} from './rules';
import type { MonsterKind } from './types';

export interface CourtyardEnvironment3D {
  portalVortex: THREE.Mesh;
  portalRuneRing: THREE.Mesh;
  portalLight: THREE.PointLight;
  towerCore: THREE.Mesh;
  towerShieldRing: THREE.Mesh;
  towerGuardRing: THREE.Mesh;
  towerLight: THREE.PointLight;
  towerMeshes: THREE.Mesh[];
  dispose: () => void;
}

export interface WeaponViewmodels3D {
  root: THREE.Group;
  knifePivot: THREE.Group;
  pistolPivot: THREE.Group;
  pistolSlide: THREE.Mesh;
  riflePivot: THREE.Group;
  rifleBolt: THREE.Mesh;
  muzzleFlash: THREE.Group;
  dispose: () => void;
}

export interface MonsterRig3D {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  leftLeg: THREE.Object3D | null;
  rightLeg: THREE.Object3D | null;
  spinner: THREE.Object3D | null;
  telegraphMesh: THREE.Mesh | null;
  hpBarBg: THREE.Mesh | null;
  hpBarFill: THREE.Mesh | null;
  primaryMeshes: THREE.Mesh[];
  primaryMaterial: THREE.Material;
}

function createContactShadow(mats: MaterialLibrary, radius: number): THREE.Mesh {
  const geo = new THREE.CircleGeometry(radius * 1.25, 18);
  geo.rotateX(-Math.PI / 2);
  const mesh = new THREE.Mesh(geo, mats.contactShadowMaterial);
  mesh.position.y = 0.015;
  mesh.renderOrder = 1;
  return mesh;
}

export function createCourtyardEnvironment3D(
  scene: THREE.Scene,
  mats: MaterialLibrary,
  castShadows: boolean,
): CourtyardEnvironment3D {
  const disposables: THREE.BufferGeometry[] = [];
  const matDisposables: THREE.Material[] = [];
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    disposables.push(g);
    return g;
  };

  const courtyardW = COURTYARD_HALF_W * 2;
  const courtyardD = COURTYARD_MAX_Z - COURTYARD_MIN_Z;
  const courtyardCenterZ = (COURTYARD_MIN_Z + COURTYARD_MAX_Z) * 0.5;

  // 1. Extended mountain/canyon horizon basin below the bastion courtyard
  const basinGeo = trackGeo(new THREE.PlaneGeometry(240, 240, 26, 26));
  basinGeo.rotateX(-Math.PI / 2);
  const posAttr = basinGeo.attributes.position;
  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const z = posAttr.getZ(i);
    const dist = Math.hypot(x, z - courtyardCenterZ);
    const ridge =
      dist > 34
        ? Math.sin(x * 0.11) * Math.cos(z * 0.11) * 4.5 + (dist - 34) * 0.16
        : 0;
    posAttr.setY(i, -4.8 + ridge);
  }
  basinGeo.computeVertexNormals();
  const basinFloor = new THREE.Mesh(basinGeo, mats.canyonFloorMaterial);
  basinFloor.receiveShadow = castShadows;
  scene.add(basinFloor);

  // 2. Elevated Bastion Courtyard Deck (top flush at y = 0)
  const deckGeo = trackGeo(new THREE.BoxGeometry(courtyardW, 1.8, courtyardD));
  const deckMesh = new THREE.Mesh(deckGeo, mats.courtyardFloorMaterial);
  deckMesh.position.set(0, -0.9, courtyardCenterZ);
  deckMesh.receiveShadow = castShadows;
  scene.add(deckMesh);

  // Center lane runner decal leading from Portal toward Tower (offset +0.02m)
  const laneGeo = trackGeo(new THREE.PlaneGeometry(5.8, courtyardD - 6));
  laneGeo.rotateX(-Math.PI / 2);
  const laneMat = new THREE.MeshBasicMaterial({
    color: 0x3b4459,
    transparent: true,
    opacity: 0.25,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  matDisposables.push(laneMat);
  const laneMesh = new THREE.Mesh(laneGeo, laneMat);
  laneMesh.position.set(0, 0.02, courtyardCenterZ);
  scene.add(laneMesh);

  // Side stone parapet walls + battlement merlons + glowing braziers
  const wallH = 1.35;
  const wallT = 0.9;
  const sideWallGeo = trackGeo(new THREE.BoxGeometry(wallT, wallH, courtyardD));
  const merlonGeo = trackGeo(new THREE.BoxGeometry(1.05, 0.75, 1.6));
  const backWallGeo = trackGeo(new THREE.BoxGeometry(courtyardW + wallT * 2, wallH, wallT));

  for (const sx of [-1, 1]) {
    const wall = new THREE.Mesh(sideWallGeo, mats.stoneWallMaterial);
    wall.position.set(sx * (COURTYARD_HALF_W + wallT * 0.5), wallH * 0.5, courtyardCenterZ);
    wall.castShadow = castShadows;
    wall.receiveShadow = castShadows;
    scene.add(wall);

    for (let z = COURTYARD_MIN_Z + 3; z <= COURTYARD_MAX_Z - 3; z += 5.5) {
      const merlon = new THREE.Mesh(merlonGeo, mats.stoneWallMaterial);
      merlon.position.set(sx * (COURTYARD_HALF_W + wallT * 0.5), wallH + 0.36, z);
      merlon.castShadow = castShadows;
      scene.add(merlon);
    }
  }

  const southWall = new THREE.Mesh(backWallGeo, mats.stoneWallMaterial);
  southWall.position.set(0, wallH * 0.5, COURTYARD_MAX_Z + wallT * 0.5);
  southWall.castShadow = castShadows;
  scene.add(southWall);

  const northWall = new THREE.Mesh(backWallGeo, mats.stoneWallMaterial);
  northWall.position.set(0, wallH * 0.5, COURTYARD_MIN_Z - wallT * 0.5);
  northWall.castShadow = castShadows;
  scene.add(northWall);

  // Courtyard iron braziers (warm lighting anchors along lane)
  const brazierPedestalGeo = trackGeo(new THREE.CylinderGeometry(0.42, 0.58, 1.15, 6));
  const brazierBowlGeo = trackGeo(new THREE.CylinderGeometry(0.65, 0.32, 0.42, 6));
  const brazierFlameGeo = trackGeo(new THREE.ConeGeometry(0.36, 0.85, 6));

  for (const sx of [-11.5, 11.5]) {
    for (const bz of [-13.5, -1.5, 10.0]) {
      const brazier = new THREE.Group();
      brazier.position.set(sx, 0, bz);

      const ped = new THREE.Mesh(brazierPedestalGeo, mats.stoneWallMaterial);
      ped.position.y = 0.58;
      ped.castShadow = castShadows;

      const bowl = new THREE.Mesh(brazierBowlGeo, mats.ironTrimMaterial);
      bowl.position.y = 1.25;
      bowl.castShadow = castShadows;

      const flame = new THREE.Mesh(brazierFlameGeo, mats.brazierFireMaterial);
      flame.position.y = 1.82;

      brazier.add(ped, bowl, flame);
      scene.add(brazier);
    }
  }

  // 3. CENTRAL DEFENSE TOWER at TOWER_POS (0, 0, 12.5)
  const towerGroup = new THREE.Group();
  towerGroup.position.set(TOWER_POS.x, 0, TOWER_POS.z);
  scene.add(towerGroup);

  const towerMeshes: THREE.Mesh[] = [];

  // Octagonal plinth base
  const plinthGeo = trackGeo(new THREE.CylinderGeometry(2.35, 2.65, 1.2, 8));
  const plinth = new THREE.Mesh(plinthGeo, mats.stoneWallMaterial);
  plinth.position.y = 0.6;
  plinth.castShadow = castShadows;
  plinth.receiveShadow = castShadows;
  towerGroup.add(plinth);
  towerMeshes.push(plinth);

  // Main tower bastion column
  const shaftGeo = trackGeo(new THREE.CylinderGeometry(1.75, 2.15, 5.4, 8));
  const shaft = new THREE.Mesh(shaftGeo, mats.stoneWallMaterial);
  shaft.position.y = 3.9;
  shaft.castShadow = castShadows;
  shaft.receiveShadow = castShadows;
  towerGroup.add(shaft);
  towerMeshes.push(shaft);

  // 4 Vertical iron buttress ribs cleanly outside shaft
  const ribGeo = trackGeo(new THREE.BoxGeometry(0.32, 5.6, 0.36));
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const rib = new THREE.Mesh(ribGeo, mats.ironTrimMaterial);
    rib.position.set(Math.cos(a) * 2.02, 3.8, Math.sin(a) * 2.02);
    rib.rotation.y = -a;
    rib.castShadow = castShadows;
    towerGroup.add(rib);
  }

  // Arcane Shield Core suspended in upper tower gallery
  const galleryRingGeo = trackGeo(new THREE.CylinderGeometry(2.15, 1.85, 0.55, 8));
  const galleryFloor = new THREE.Mesh(galleryRingGeo, mats.ironTrimMaterial);
  galleryFloor.position.y = 6.75;
  towerGroup.add(galleryFloor);

  const towerCoreGeo = trackGeo(new THREE.OctahedronGeometry(0.82, 0));
  const towerCore = new THREE.Mesh(towerCoreGeo, mats.towerShieldMaterial);
  towerCore.position.y = 7.95;
  towerGroup.add(towerCore);

  const shieldRingGeo = trackGeo(new THREE.TorusGeometry(1.45, 0.1, 8, 28));
  const towerShieldRing = new THREE.Mesh(shieldRingGeo, mats.towerShieldMaterial);
  towerShieldRing.position.y = 7.95;
  towerGroup.add(towerShieldRing);

  const guardRingGeo = trackGeo(new THREE.TorusGeometry(2.85, 0.085, 8, 32));
  const towerGuardRing = new THREE.Mesh(guardRingGeo, mats.towerShieldMaterial);
  towerGuardRing.position.y = 3.8;
  towerGuardRing.rotation.x = Math.PI * 0.5;
  towerGuardRing.visible = false;
  towerGroup.add(towerGuardRing);

  // Upper crown canopy supported on 4 corner pillars
  const crownPillarGeo = trackGeo(new THREE.CylinderGeometry(0.18, 0.22, 2.2, 6));
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const p = new THREE.Mesh(crownPillarGeo, mats.ironTrimMaterial);
    p.position.set(Math.cos(a) * 1.75, 7.95, Math.sin(a) * 1.75);
    towerGroup.add(p);
  }

  const spireRoofGeo = trackGeo(new THREE.ConeGeometry(2.35, 1.8, 8));
  const spireRoof = new THREE.Mesh(spireRoofGeo, mats.stoneWallMaterial);
  spireRoof.position.y = 9.95;
  spireRoof.castShadow = castShadows;
  towerGroup.add(spireRoof);
  towerMeshes.push(spireRoof);

  // Defense perimeter ground ring around tower
  const towerCircleGeo = trackGeo(new THREE.RingGeometry(2.85, 3.05, 36));
  towerCircleGeo.rotateX(-Math.PI / 2);
  const towerCircleMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.45,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  matDisposables.push(towerCircleMat);
  const towerCircle = new THREE.Mesh(towerCircleGeo, towerCircleMat);
  towerCircle.position.y = 0.02;
  towerGroup.add(towerCircle);

  const towerLight = new THREE.PointLight(0x38bdf8, 5.5, 22, 1.5);
  towerLight.position.set(TOWER_POS.x, 7.8, TOWER_POS.z);
  scene.add(towerLight);

  // 4. DIMENSIONAL MONSTER PORTAL at PORTAL_POS (0, 0, -21.5)
  const portalGroup = new THREE.Group();
  portalGroup.position.set(PORTAL_POS.x, 0, PORTAL_POS.z);
  scene.add(portalGroup);

  const portalDaisGeo = trackGeo(new THREE.BoxGeometry(9.2, 0.45, 3.4));
  const portalDais = new THREE.Mesh(portalDaisGeo, mats.stoneWallMaterial);
  portalDais.position.y = 0.225;
  portalDais.receiveShadow = castShadows;
  portalGroup.add(portalDais);

  const pillarGeo = trackGeo(new THREE.BoxGeometry(1.45, 5.8, 1.55));
  const pillarCapGeo = trackGeo(new THREE.BoxGeometry(1.85, 0.65, 1.9));
  for (const px of [-3.3, 3.3]) {
    const pillar = new THREE.Mesh(pillarGeo, mats.stoneWallMaterial);
    pillar.position.set(px, 3.1, 0);
    pillar.castShadow = castShadows;
    portalGroup.add(pillar);

    const cap = new THREE.Mesh(pillarCapGeo, mats.ironTrimMaterial);
    cap.position.set(px, 6.1, 0);
    portalGroup.add(cap);
  }

  const lintelGeo = trackGeo(new THREE.BoxGeometry(8.8, 1.25, 1.75));
  const lintel = new THREE.Mesh(lintelGeo, mats.stoneWallMaterial);
  lintel.position.set(0, 6.85, 0);
  lintel.castShadow = castShadows;
  portalGroup.add(lintel);

  const crestGeo = trackGeo(new THREE.OctahedronGeometry(0.62, 0));
  const crest = new THREE.Mesh(crestGeo, mats.portalRuneMaterial);
  crest.position.set(0, 8.05, 0);
  portalGroup.add(crest);

  // Outer carved stone arch ring + glowing rune torus + swirling vortex disc
  const runeRingGeo = trackGeo(new THREE.TorusGeometry(2.65, 0.16, 10, 32));
  const portalRuneRing = new THREE.Mesh(runeRingGeo, mats.portalRuneMaterial);
  portalRuneRing.position.set(0, 3.35, 0.18);
  portalGroup.add(portalRuneRing);

  const vortexGeo = trackGeo(new THREE.CircleGeometry(2.52, 32));
  const portalVortex = new THREE.Mesh(vortexGeo, mats.portalVortexMaterial);
  portalVortex.position.set(0, 3.35, 0.12);
  portalGroup.add(portalVortex);

  const portalLight = new THREE.PointLight(0xd946ef, 8.0, 28, 1.35);
  portalLight.position.set(PORTAL_POS.x, 3.4, PORTAL_POS.z + 2.5);
  scene.add(portalLight);

  // Distant sentinel peaks framing the portal vista
  const peakGeo = trackGeo(new THREE.ConeGeometry(9, 26, 5));
  for (const [mx, mz, s] of [
    [-42, -52, 1.2],
    [40, -54, 1.35],
    [-46, 22, 1.0],
    [45, 24, 1.15],
  ]) {
    const peak = new THREE.Mesh(peakGeo, mats.stoneWallMaterial);
    peak.position.set(mx, 5.5, mz);
    peak.scale.setScalar(s);
    peak.rotation.y = mx * 0.1;
    scene.add(peak);
  }

  return {
    portalVortex,
    portalRuneRing,
    portalLight,
    towerCore,
    towerShieldRing,
    towerGuardRing,
    towerLight,
    towerMeshes,
    dispose: () => {
      for (const g of disposables) g.dispose();
      for (const m of matDisposables) m.dispose();
    },
  };
}

export function createWeaponViewmodels3D(mats: MaterialLibrary): WeaponViewmodels3D {
  const disposables: THREE.BufferGeometry[] = [];
  const track = <T extends THREE.BufferGeometry>(g: T): T => {
    disposables.push(g);
    return g;
  };

  const root = new THREE.Group();
  // Positioned right-hand first-person view relative to camera
  root.position.set(0.3, -0.25, -0.52);

  // === 1. KNIFE VIEWMODEL (all parts aligned along local +Y, tilted cleanly on knifePivot) ===
  const knifePivot = new THREE.Group();
  root.add(knifePivot);

  const pommel = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.024, 0.02, 0.028, 12)),
    mats.brassMaterial,
  );
  pommel.position.set(0, -0.088, 0);

  const grip = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.02, 0.023, 0.135, 12)),
    mats.weaponPolymerMaterial,
  );
  grip.position.set(0, -0.012, 0);

  const guard = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.028, 0.018, 0.068)),
    mats.brassMaterial,
  );
  guard.position.set(0, 0.056, 0);

  const blade = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.01, 0.18, 0.038)),
    mats.bladeSteelMaterial,
  );
  blade.position.set(0, 0.15, -0.003);

  const bladeSpine = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.013, 0.175, 0.01)),
    mats.gunmetalMaterial,
  );
  bladeSpine.position.set(0, 0.148, 0.014);

  const bladeTip = new THREE.Mesh(
    track(new THREE.ConeGeometry(0.022, 0.075, 4)),
    mats.bladeSteelMaterial,
  );
  bladeTip.position.set(0, 0.275, -0.003);
  bladeTip.rotation.y = Math.PI / 4;
  bladeTip.scale.set(0.32, 1, 1.15);

  knifePivot.add(pommel, grip, guard, blade, bladeSpine, bladeTip);
  knifePivot.rotation.set(-0.55, 0.28, 0.18);

  // === 2. PISTOL VIEWMODEL ===
  const pistolPivot = new THREE.Group();
  root.add(pistolPivot);

  const pGrip = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.038, 0.13, 0.052)),
    mats.weaponPolymerMaterial,
  );
  pGrip.position.set(0, -0.065, 0.05);
  pGrip.rotation.x = 0.24;

  const pFrame = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.04, 0.026, 0.24)),
    mats.weaponPolymerMaterial,
  );
  pFrame.position.set(0, 0.0, -0.04);

  const pTriggerGuard = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.014, 0.034, 0.058)),
    mats.weaponPolymerMaterial,
  );
  pTriggerGuard.position.set(0, -0.028, 0.0);

  const pistolSlide = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.042, 0.038, 0.25)),
    mats.gunmetalMaterial,
  );
  pistolSlide.position.set(0, 0.03, -0.042);

  const pBarrel = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.012, 0.012, 0.06, 10)),
    mats.bladeSteelMaterial,
  );
  pBarrel.rotation.x = Math.PI / 2;
  pBarrel.position.set(0, 0.028, -0.18);

  const pFrontSight = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.008, 0.012, 0.014)),
    mats.sightGlowMaterial,
  );
  pFrontSight.position.set(0, 0.054, -0.15);

  pistolPivot.add(pGrip, pFrame, pTriggerGuard, pistolSlide, pBarrel, pFrontSight);
  pistolPivot.visible = false;

  // === 3. ASSAULT RIFLE VIEWMODEL ===
  const riflePivot = new THREE.Group();
  root.add(riflePivot);

  const rReceiver = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.048, 0.068, 0.3)),
    mats.gunmetalMaterial,
  );
  rReceiver.position.set(0, 0.01, -0.04);

  const rStock = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.042, 0.075, 0.16)),
    mats.weaponPolymerMaterial,
  );
  rStock.position.set(0, -0.008, 0.16);

  const rGrip = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.036, 0.1, 0.048)),
    mats.weaponPolymerMaterial,
  );
  rGrip.position.set(0, -0.065, 0.04);
  rGrip.rotation.x = 0.28;

  const rMag = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.03, 0.14, 0.055)),
    mats.brassMaterial,
  );
  rMag.position.set(0, -0.085, -0.07);
  rMag.rotation.x = -0.16;

  const rHandguard = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.044, 0.054, 0.22)),
    mats.weaponPolymerMaterial,
  );
  rHandguard.position.set(0, 0.016, -0.27);

  const rBarrel = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.014, 0.014, 0.2, 10)),
    mats.bladeSteelMaterial,
  );
  rBarrel.rotation.x = Math.PI / 2;
  rBarrel.position.set(0, 0.02, -0.44);

  const rSightHousing = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.036, 0.036, 0.06)),
    mats.weaponPolymerMaterial,
  );
  rSightHousing.position.set(0, 0.062, -0.04);

  const rSightDot = new THREE.Mesh(
    track(new THREE.SphereGeometry(0.006, 8, 8)),
    mats.sightGlowMaterial,
  );
  rSightDot.position.set(0, 0.064, -0.04);

  const rifleBolt = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.018, 0.018, 0.05)),
    mats.bladeSteelMaterial,
  );
  rifleBolt.position.set(0.028, 0.026, -0.04);

  riflePivot.add(
    rReceiver,
    rStock,
    rGrip,
    rMag,
    rHandguard,
    rBarrel,
    rSightHousing,
    rSightDot,
    rifleBolt,
  );
  riflePivot.visible = false;

  // Shared muzzle flash star
  const muzzleFlash = new THREE.Group();
  const flashPlaneGeo = track(new THREE.PlaneGeometry(0.16, 0.16));
  const f1 = new THREE.Mesh(flashPlaneGeo, mats.muzzleFlashMaterial);
  const f2 = new THREE.Mesh(flashPlaneGeo, mats.muzzleFlashMaterial);
  f2.rotation.z = Math.PI / 4;
  muzzleFlash.add(f1, f2);
  muzzleFlash.position.set(0, 0.026, -0.52);
  muzzleFlash.visible = false;
  root.add(muzzleFlash);

  return {
    root,
    knifePivot,
    pistolPivot,
    pistolSlide,
    riflePivot,
    rifleBolt,
    muzzleFlash,
    dispose: () => {
      for (const g of disposables) g.dispose();
    },
  };
}

export function createMonsterRig3D(
  kind: MonsterKind,
  radius: number,
  mats: MaterialLibrary,
  castShadows: boolean,
): MonsterRig3D {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);
  root.add(createContactShadow(mats, radius));

  const primaryMeshes: THREE.Mesh[] = [];
  let leftLeg: THREE.Object3D | null = null;
  let rightLeg: THREE.Object3D | null = null;
  let spinner: THREE.Object3D | null = null;
  let telegraphMesh: THREE.Mesh | null = null;
  let hpBarBg: THREE.Mesh | null = null;
  let hpBarFill: THREE.Mesh | null = null;

  const primaryMaterial =
    kind === 'runner'
      ? mats.runnerMaterial
      : kind === 'spitter'
        ? mats.spitterMaterial
        : kind === 'brute'
          ? mats.bruteMaterial
          : mats.overlordMaterial;

  if (kind === 'runner') {
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.9, 0.55), primaryMaterial);
    torso.position.set(0, 1.05, 0);
    torso.rotation.x = 0.28;
    torso.castShadow = castShadows;
    primaryMeshes.push(torso);

    const head = new THREE.Mesh(new THREE.DodecahedronGeometry(0.34, 0), primaryMaterial);
    head.position.set(0, 1.56, 0.22);
    head.castShadow = castShadows;
    primaryMeshes.push(head);

    const eyeGeo = new THREE.BoxGeometry(0.11, 0.08, 0.08);
    const eyeL = new THREE.Mesh(eyeGeo, mats.monsterEyeMaterial);
    eyeL.position.set(-0.12, 1.6, 0.48);
    const eyeR = new THREE.Mesh(eyeGeo, mats.monsterEyeMaterial);
    eyeR.position.set(0.12, 1.6, 0.48);

    const clawGeo = new THREE.ConeGeometry(0.11, 0.58, 5);
    clawGeo.rotateX(Math.PI * 0.42);
    const clawL = new THREE.Mesh(clawGeo, mats.monsterArmorMaterial);
    clawL.position.set(-0.48, 1.02, 0.42);
    const clawR = new THREE.Mesh(clawGeo, mats.monsterArmorMaterial);
    clawR.position.set(0.48, 1.02, 0.42);

    const legGeo = new THREE.BoxGeometry(0.22, 0.65, 0.24);
    const lLeg = new THREE.Mesh(legGeo, mats.monsterArmorMaterial);
    lLeg.position.set(-0.22, 0.34, 0);
    const rLeg = new THREE.Mesh(legGeo, mats.monsterArmorMaterial);
    rLeg.position.set(0.22, 0.34, 0);
    leftLeg = lLeg;
    rightLeg = rLeg;

    bodyGroup.add(torso, head, eyeL, eyeR, clawL, clawR, lLeg, rLeg);
  } else if (kind === 'spitter') {
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.52, 1.15, 7), primaryMaterial);
    torso.position.y = 1.1;
    torso.castShadow = castShadows;
    primaryMeshes.push(torso);

    const sac = new THREE.Mesh(new THREE.SphereGeometry(0.42, 10, 10), mats.enemySpitMaterial);
    sac.position.set(0, 1.35, -0.32);

    const head = new THREE.Mesh(new THREE.ConeGeometry(0.4, 0.68, 6), primaryMaterial);
    head.rotation.x = Math.PI * 0.48;
    head.position.set(0, 1.78, 0.22);
    primaryMeshes.push(head);

    const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 8), mats.monsterEyeMaterial);
    eyeL.position.set(-0.18, 1.88, 0.36);
    const eyeR = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 8), mats.monsterEyeMaterial);
    eyeR.position.set(0.18, 1.88, 0.36);

    const legGeo = new THREE.BoxGeometry(0.24, 0.68, 0.24);
    const lLeg = new THREE.Mesh(legGeo, mats.monsterArmorMaterial);
    lLeg.position.set(-0.24, 0.35, 0);
    const rLeg = new THREE.Mesh(legGeo, mats.monsterArmorMaterial);
    rLeg.position.set(0.24, 0.35, 0);
    leftLeg = lLeg;
    rightLeg = rLeg;

    bodyGroup.add(torso, sac, head, eyeL, eyeR, lLeg, rLeg);

    // Acid charge orb telegraph in front of maw
    telegraphMesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.32, 10, 10),
      mats.enemySpitMaterial,
    );
    telegraphMesh.position.set(0, 1.72, 0.72);
    telegraphMesh.visible = false;
    root.add(telegraphMesh);
  } else if (kind === 'brute') {
    const chest = new THREE.Mesh(new THREE.BoxGeometry(1.55, 1.45, 1.1), primaryMaterial);
    chest.position.y = 1.5;
    chest.castShadow = castShadows;
    primaryMeshes.push(chest);

    const pauldronGeo = new THREE.BoxGeometry(0.55, 0.62, 0.92);
    const pL = new THREE.Mesh(pauldronGeo, mats.monsterArmorMaterial);
    pL.position.set(-0.98, 1.98, 0.05);
    const pR = new THREE.Mesh(pauldronGeo, mats.monsterArmorMaterial);
    pR.position.set(0.98, 1.98, 0.05);

    const head = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.56, 0.62), primaryMaterial);
    head.position.set(0, 2.38, 0.28);
    primaryMeshes.push(head);

    const hornGeo = new THREE.ConeGeometry(0.14, 0.62, 6);
    hornGeo.rotateX(Math.PI * 0.32);
    const hornL = new THREE.Mesh(hornGeo, mats.brassMaterial);
    hornL.position.set(-0.34, 2.66, 0.42);
    const hornR = new THREE.Mesh(hornGeo, mats.brassMaterial);
    hornR.position.set(0.34, 2.66, 0.42);

    const eyeGeo = new THREE.BoxGeometry(0.16, 0.1, 0.08);
    const eyeL = new THREE.Mesh(eyeGeo, mats.monsterEyeMaterial);
    eyeL.position.set(-0.16, 2.42, 0.58);
    const eyeR = new THREE.Mesh(eyeGeo, mats.monsterEyeMaterial);
    eyeR.position.set(0.16, 2.42, 0.58);

    const legGeo = new THREE.BoxGeometry(0.45, 0.92, 0.5);
    const lLeg = new THREE.Mesh(legGeo, mats.monsterArmorMaterial);
    lLeg.position.set(-0.46, 0.46, 0);
    const rLeg = new THREE.Mesh(legGeo, mats.monsterArmorMaterial);
    rLeg.position.set(0.46, 0.46, 0);
    leftLeg = lLeg;
    rightLeg = rLeg;

    bodyGroup.add(chest, pL, pR, head, hornL, hornR, eyeL, eyeR, lLeg, rLeg);

    // Slam telegraph ring
    const ringGeo = new THREE.RingGeometry(1.1, 1.5, 24);
    ringGeo.rotateX(-Math.PI / 2);
    telegraphMesh = new THREE.Mesh(
      ringGeo,
      new THREE.MeshBasicMaterial({
        color: 0xef4444,
        transparent: true,
        opacity: 0.72,
        side: THREE.DoubleSide,
      }),
    );
    telegraphMesh.position.y = 0.04;
    telegraphMesh.visible = false;
    root.add(telegraphMesh);
  } else {
    // Boss: Владыка Портала (Overlord)
    const lowerBody = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.45, 1.6, 8), mats.monsterArmorMaterial);
    lowerBody.position.y = 0.8;
    lowerBody.castShadow = castShadows;

    const torso = new THREE.Mesh(new THREE.CylinderGeometry(1.42, 1.12, 1.7, 8), primaryMaterial);
    torso.position.y = 2.35;
    torso.castShadow = castShadows;
    primaryMeshes.push(torso);

    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.58, 0), mats.portalRuneMaterial);
    core.position.set(0, 2.35, 1.02);

    const head = new THREE.Mesh(new THREE.DodecahedronGeometry(0.68, 0), primaryMaterial);
    head.position.set(0, 3.55, 0.15);
    primaryMeshes.push(head);

    const crownRing = new THREE.Mesh(new THREE.TorusGeometry(1.45, 0.14, 8, 20), mats.brassMaterial);
    crownRing.rotation.x = Math.PI / 2;
    crownRing.position.y = 3.2;

    const haloGroup = new THREE.Group();
    haloGroup.position.set(0, 2.5, -0.8);
    const haloRing = new THREE.Mesh(new THREE.TorusGeometry(1.75, 0.12, 8, 24), mats.portalRuneMaterial);
    haloGroup.add(haloRing);
    spinner = haloGroup;

    const eyeGeo = new THREE.BoxGeometry(0.24, 0.14, 0.1);
    const eyeL = new THREE.Mesh(eyeGeo, mats.monsterEyeMaterial);
    eyeL.position.set(-0.24, 3.6, 0.72);
    const eyeR = new THREE.Mesh(eyeGeo, mats.monsterEyeMaterial);
    eyeR.position.set(0.24, 3.6, 0.72);

    bodyGroup.add(lowerBody, torso, core, head, crownRing, haloGroup, eyeL, eyeR);

    telegraphMesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.55, 12, 12),
      mats.portalRuneMaterial,
    );
    telegraphMesh.position.set(0, 2.35, 1.35);
    telegraphMesh.visible = false;
    root.add(telegraphMesh);
  }

  // Diegetic overhead HP bar (shown when damaged)
  const barH = kind === 'overlord' ? 4.45 : kind === 'brute' ? 3.15 : 2.35;
  const barW = kind === 'overlord' ? 2.4 : 1.35;
  hpBarBg = new THREE.Mesh(
    new THREE.PlaneGeometry(barW, 0.16),
    new THREE.MeshBasicMaterial({ color: 0x0b0d11, side: THREE.DoubleSide }),
  );
  hpBarBg.position.y = barH;
  hpBarBg.visible = false;

  hpBarFill = new THREE.Mesh(
    new THREE.PlaneGeometry(barW - 0.08, 0.1),
    new THREE.MeshBasicMaterial({ color: 0xef4444, side: THREE.DoubleSide }),
  );
  hpBarFill.position.z = 0.01;
  hpBarBg.add(hpBarFill);
  root.add(hpBarBg);

  return {
    root,
    bodyGroup,
    leftLeg,
    rightLeg,
    spinner,
    telegraphMesh,
    hpBarBg,
    hpBarFill,
    primaryMeshes,
    primaryMaterial,
  };
}
