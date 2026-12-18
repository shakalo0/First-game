import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { soundEngine } from './audio';
import { createMaterialLibrary, type MaterialLibrary } from './materials3d';
import {
  createCourtyardEnvironment3D,
  createMonsterRig3D,
  createWeaponViewmodels3D,
  type CourtyardEnvironment3D,
  type MonsterRig3D,
  type WeaponViewmodels3D,
} from './models3d';
import {
  COURTYARD_HALF_W,
  COURTYARD_MAX_Z,
  COURTYARD_MIN_Z,
  DEFAULT_SETTINGS,
  INTERMISSION_SECONDS,
  MAX_ATTACK_TOKENS,
  MAX_WAVES,
  PORTAL_POS,
  TOWER_POS,
  WEAPON_SPECS,
  applyPlayerDamage,
  applyTowerDamage,
  buildWaveSpawnQueue,
  calculateEarlyWaveBonus,
  calculateKillGold,
  calculateKillScore,
  calculateWaveClearBonus,
  canReloadWeapon,
  clampDt,
  clampPlayerToCourtyard,
  completeWeaponReload,
  createInitialPlayer,
  createInitialTower,
  createMonsterFromPortal,
  getEffectiveWeaponStats,
  getTowerDefenseStats,
  getWaveTitle,
  isInMeleeCone,
  purchaseShopItem,
  trySwitchWeapon,
} from './rules';
import type {
  GameSettings,
  GameState,
  HudSnapshot,
  MonsterEntity,
  MonsterKind,
  ParticleSlot,
  PlayerFpsState,
  ProjectileEntity,
  RunSummary,
  SavedRunState,
  ShopItemId,
  TowerState,
  WavePhase,
  WeaponId,
} from './types';

const BEST_SCORE_STORAGE_KEY = 'iron_bastion_fps_best_score';
const SAVE_STORAGE_KEY = 'iron_bastion_fps_save_v1';
const PARTICLE_POOL_SIZE = 240;
const EYE_HEIGHT = 1.75;
const CUTSCENE_DURATION = 6.2;

const _vec3 = new THREE.Vector3();
const _vec3B = new THREE.Vector3();
const _mat4 = new THREE.Matrix4();
const _quat = new THREE.Quaternion();
const _scaleVec = new THREE.Vector3();
const _color = new THREE.Color();
const _upVec = new THREE.Vector3(0, 1, 0);
const _forwardVec = new THREE.Vector3(0, 0, 1);

export interface EngineCallbacks {
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onStateChange: (state: GameState, summary: RunSummary | null) => void;
  onContextLostChange?: (lost: boolean) => void;
}

interface DropOrb3D {
  kind: 'tower_shield' | 'player_heal';
  x: number;
  z: number;
  life: number;
  phase: number;
  mesh: THREE.Group;
}

function detectSoftwareWebGL(): boolean {
  try {
    const probeCanvas = document.createElement('canvas');
    const gl = probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function clampCourtyardXZ(
  x: number,
  z: number,
  radius: number,
): { x: number; z: number } {
  return {
    x: Math.max(-COURTYARD_HALF_W + radius, Math.min(COURTYARD_HALF_W - radius, x)),
    z: Math.max(COURTYARD_MIN_Z + 1.2, Math.min(COURTYARD_MAX_Z - radius, z)),
  };
}

export class GameEngine3D {
  private mountEl: HTMLElement;
  private callbacks: EngineCallbacks;
  private isSoftwareGl: boolean;

  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private mats: MaterialLibrary;
  private envTexture: THREE.Texture;
  private courtyard: CourtyardEnvironment3D;
  private weapons3d: WeaponViewmodels3D;

  private monsterRigs = new Map<number, MonsterRig3D>();
  private drops: DropOrb3D[] = [];

  private particleInstanced: THREE.InstancedMesh;
  private tracerGeo: THREE.BufferGeometry;
  private spitGeo: THREE.BufferGeometry;
  private projectileGroup: THREE.Group;
  private projectileMeshes: THREE.Mesh[] = [];

  private resizeObserver: ResizeObserver | null = null;
  private frameId = 0;
  private timeoutId = 0;
  private disposed = false;
  private lastTimestamp = 0;

  private state: GameState = 'title';
  private timeElapsed = 0;
  private runElapsed = 0;
  private trauma = 0;
  private hitstopTimer = 0;
  private muzzleFlashTimer = 0;
  private hitMarkerTimer = 0;
  private portalFlashTimer = 0;

  private player: PlayerFpsState = createInitialPlayer();
  private tower: TowerState = createInitialTower();
  private monsters: MonsterEntity[] = [];
  private spawnQueue: MonsterKind[] = [];
  private spawnTimer = 0;
  private projectiles: ProjectileEntity[] = [];
  private particles: ParticleSlot[] = [];
  private particleCursor = 0;
  private nextMonsterId = 1;

  private score = 0;
  private bestScore = 0;
  private wave = 1;
  private wavePhase: WavePhase = 'combat';
  private prepTimer = 0;
  private kills = 0;
  private bannerText: string | null = null;
  private bannerTimer = 0;
  private cutsceneElapsed = 0;
  private cutscenePortalBurstDone = false;
  private cutscenePosCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(10.8, 5.2, 16.0),
    new THREE.Vector3(4.2, 3.6, 1.8),
    new THREE.Vector3(-2.2, 2.55, -5.0),
    new THREE.Vector3(0, EYE_HEIGHT, 4.5),
  ]);
  private cutsceneLookCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 2.7, -8.5),
    new THREE.Vector3(0, 2.7, -18.5),
    new THREE.Vector3(0, 2.55, -21.5),
    new THREE.Vector3(0, EYE_HEIGHT, -21.5),
  ]);
  private cutsceneCamPos = new THREE.Vector3();
  private cutsceneCamLook = new THREE.Vector3();
  private settings: GameSettings = { ...DEFAULT_SETTINGS };

  private keysHeld = new Set<string>();
  private justPressed = new Set<string>();
  private mouseDown = false;
  private justClickedAttack = false;
  private pointerLocked = false;
  private lastDragX = 0;
  private lastDragY = 0;
  private hasLastDrag = false;

  private lastHudPushTime = 0;
  private lastHudSignature = '';

  constructor(mountEl: HTMLElement, callbacks: EngineCallbacks) {
    this.mountEl = mountEl;
    this.callbacks = callbacks;
    this.isSoftwareGl = detectSoftwareWebGL();

    const width = Math.max(320, mountEl.clientWidth || window.innerWidth);
    const height = Math.max(240, mountEl.clientHeight || window.innerHeight);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2),
    );
    this.renderer.setSize(width, height);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.outline = 'none';
    this.renderer.domElement.tabIndex = 0;
    this.renderer.domElement.dataset.testid = 'game-canvas';
    mountEl.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    const skyColor = 0x202438;
    this.scene.background = new THREE.Color(skyColor);
    this.scene.fog = new THREE.FogExp2(skyColor, 0.0074);

    // Atmospheric twilight citadel sky dome with proper colorspace & soft stars
    const skyGeo = new THREE.SphereGeometry(145, 28, 18);
    const skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        uZenith: { value: new THREE.Color(0x0b1024) },
        uMid: { value: new THREE.Color(0x1f2644) },
        uHorizon: { value: new THREE.Color(0x3a2e46) },
        uPortalGlow: { value: new THREE.Color(0x6d28d9) },
        uEmberGlow: { value: new THREE.Color(0x7c3a22) },
      },
      vertexShader: `
        varying vec3 vDir;
        void main() {
          vDir = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 uZenith;
        uniform vec3 uMid;
        uniform vec3 uHorizon;
        uniform vec3 uPortalGlow;
        uniform vec3 uEmberGlow;
        varying vec3 vDir;

        float hash21(vec2 p) {
          p = fract(p * vec2(127.1, 311.7));
          p += dot(p, p + 34.53);
          return fract(p.x * p.y);
        }

        void main() {
          float h = clamp(vDir.y, 0.0, 1.0);
          vec3 col = mix(uHorizon, uMid, smoothstep(0.0, 0.28, h));
          col = mix(col, uZenith, smoothstep(0.24, 0.82, h));

          // Subtle violet warp aura rising behind the north portal (-Z)
          float north = max(0.0, -vDir.z);
          float portalMask = pow(north, 3.0) * smoothstep(0.55, 0.02, abs(vDir.x)) * (1.0 - smoothstep(0.0, 0.42, h));
          col += uPortalGlow * portalMask * 0.42;

          // Faint warm dusk band along lower horizon
          float emberBand = exp(-h * 9.0) * 0.22;
          col += uEmberGlow * emberBand;

          // Soft circular stars (no blocky squares)
          if (h > 0.14) {
            vec2 uv = vDir.xz / max(0.22, h) * 32.0;
            vec2 cell = floor(uv);
            vec2 f = fract(uv) - 0.5;
            float rnd = hash21(cell);
            if (rnd > 0.965) {
              vec2 offset = vec2(hash21(cell + 1.7), hash21(cell + 4.3)) - 0.5;
              float d = length(f - offset * 0.55);
              float twinkle = 0.55 + 0.45 * fract(rnd * 73.1);
              float star = smoothstep(0.14, 0.01, d) * smoothstep(0.14, 0.42, h) * twinkle;
              col += vec3(0.75, 0.84, 1.0) * star * 0.85;
            }
          }

          gl_FragColor = vec4(col, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
    });
    const skyDome = new THREE.Mesh(skyGeo, skyMat);
    skyDome.renderOrder = -10;
    this.scene.add(skyDome);

    this.camera = new THREE.PerspectiveCamera(68, width / height, 0.08, 190);
    this.camera.rotation.order = 'YXZ';
    this.scene.add(this.camera);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envTexture = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environment = this.envTexture;
    pmrem.dispose();

    const hemiLight = new THREE.HemisphereLight(0x88b0e6, 0x30221c, 0.96);
    this.scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xffdcb0, 2.3);
    keyLight.position.set(18, 28, 16);
    keyLight.castShadow = !this.isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 2;
    keyLight.shadow.camera.far = 80;
    keyLight.shadow.camera.left = -28;
    keyLight.shadow.camera.right = 28;
    keyLight.shadow.camera.top = 28;
    keyLight.shadow.camera.bottom = -28;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    this.scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xa855f7, 0.88);
    rimLight.position.set(-16, 15, -24);
    this.scene.add(rimLight);

    this.mats = createMaterialLibrary(this.renderer);
    this.courtyard = createCourtyardEnvironment3D(
      this.scene,
      this.mats,
      !this.isSoftwareGl,
    );

    // Attach FPS weapon viewmodels to camera
    this.weapons3d = createWeaponViewmodels3D(this.mats);
    this.camera.add(this.weapons3d.root);

    // Pooled instanced 3D particles
    const ptGeo = new THREE.BoxGeometry(0.2, 0.2, 0.2);
    const ptMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.particleInstanced = new THREE.InstancedMesh(ptGeo, ptMat, PARTICLE_POOL_SIZE);
    this.particleInstanced.frustumCulled = false;
    for (let i = 0; i < PARTICLE_POOL_SIZE; i++) {
      this.particles.push({
        active: false,
        x: 0,
        y: 0,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        size: 0.2,
        color: '#F59E0B',
        life: 0,
        maxLife: 0.4,
      });
      _mat4.makeScale(0, 0, 0);
      this.particleInstanced.setMatrixAt(i, _mat4);
      _color.set('#F59E0B');
      this.particleInstanced.setColorAt(i, _color);
    }
    this.particleInstanced.instanceMatrix.needsUpdate = true;
    if (this.particleInstanced.instanceColor) {
      this.particleInstanced.instanceColor.needsUpdate = true;
    }
    this.scene.add(this.particleInstanced);

    this.tracerGeo = new THREE.BoxGeometry(0.06, 0.06, 0.95);
    this.spitGeo = new THREE.SphereGeometry(0.24, 8, 8);
    this.projectileGroup = new THREE.Group();
    this.scene.add(this.projectileGroup);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.bestScore = this.loadBestScore();
    this.initTitleStage();
    this.attachListeners();
  }

  private loadBestScore(): number {
    try {
      const raw = window.localStorage.getItem(BEST_SCORE_STORAGE_KEY);
      const parsed = raw ? Number.parseInt(raw, 10) : 0;
      return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
    } catch {
      return 0;
    }
  }

  private saveBestScore(value: number): void {
    try {
      window.localStorage.setItem(BEST_SCORE_STORAGE_KEY, String(Math.floor(value)));
    } catch {
      // Ignore storage errors
    }
  }

  public applySettings(next: GameSettings): void {
    this.settings = { ...next };
    const fov = Math.max(60, Math.min(90, next.fov));
    if (Math.abs(this.camera.fov - fov) > 0.01) {
      this.camera.fov = fov;
      this.camera.updateProjectionMatrix();
    }
    soundEngine.setVolume(next.volume);
    soundEngine.setMuted(next.muted);
  }

  public static loadSavedRun(): SavedRunState | null {
    try {
      const raw = window.localStorage.getItem(SAVE_STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as Partial<SavedRunState>;
      if (
        typeof parsed.wave !== 'number' ||
        typeof parsed.playerHp !== 'number' ||
        typeof parsed.towerHp !== 'number' ||
        parsed.playerHp <= 0 ||
        parsed.towerHp <= 0 ||
        !Array.isArray(parsed.unlockedWeapons)
      ) {
        return null;
      }
      return parsed as SavedRunState;
    } catch {
      return null;
    }
  }

  public static clearSavedRun(): void {
    try {
      window.localStorage.removeItem(SAVE_STORAGE_KEY);
    } catch {
      // Ignore
    }
  }

  private saveCurrentRun(): void {
    if (this.state === 'title' || this.state === 'gameover') return;
    if (this.player.hp <= 0 || this.tower.hp <= 0) return;
    const saved: SavedRunState = {
      wave: this.wave,
      wavePhase: this.wavePhase,
      prepTimer: Math.max(0, Math.round(this.prepTimer)),
      score: Math.round(this.score),
      kills: this.kills,
      runElapsed: Math.round(this.runElapsed),
      playerHp: Math.round(this.player.hp),
      gold: Math.round(this.player.gold),
      activeWeapon: this.player.activeWeapon,
      unlockedWeapons: [...this.player.unlockedWeapons],
      weaponLevels: { ...this.player.weaponLevels },
      ammo: { ...this.player.ammo },
      reserveAmmo: { ...this.player.reserveAmmo },
      towerHp: Math.round(this.tower.hp),
      towerMaxHp: Math.round(this.tower.maxHp),
      towerDefenseLevel: this.tower.defenseLevel,
      savedAt: Date.now(),
    };
    try {
      window.localStorage.setItem(SAVE_STORAGE_KEY, JSON.stringify(saved));
    } catch {
      // Ignore storage errors
    }
  }

  public continueSavedGame(): boolean {
    const saved = GameEngine3D.loadSavedRun();
    if (!saved) return false;

    this.clearInputs();
    this.clearMonsterRigs();
    this.clearDrops();
    this.player = createInitialPlayer();
    this.tower = createInitialTower();

    this.player.hp = Math.max(1, Math.min(this.player.maxHp, saved.playerHp));
    this.player.gold = Math.max(0, saved.gold);
    this.player.unlockedWeapons = saved.unlockedWeapons.length > 0 ? [...saved.unlockedWeapons] : ['knife'];
    if (!this.player.unlockedWeapons.includes('knife')) {
      this.player.unlockedWeapons.unshift('knife');
    }
    this.player.activeWeapon = this.player.unlockedWeapons.includes(saved.activeWeapon)
      ? saved.activeWeapon
      : 'knife';
    this.player.weaponLevels = {
      knife: saved.weaponLevels?.knife ?? 1,
      pistol: saved.weaponLevels?.pistol ?? 1,
      rifle: saved.weaponLevels?.rifle ?? 1,
    };
    this.player.ammo = {
      knife: 0,
      pistol: saved.ammo?.pistol ?? WEAPON_SPECS.pistol.magSize,
      rifle: saved.ammo?.rifle ?? WEAPON_SPECS.rifle.magSize,
    };
    this.player.reserveAmmo = {
      knife: 0,
      pistol: saved.reserveAmmo?.pistol ?? WEAPON_SPECS.pistol.initialReserve,
      rifle: saved.reserveAmmo?.rifle ?? WEAPON_SPECS.rifle.initialReserve,
    };

    const defStats = getTowerDefenseStats(saved.towerDefenseLevel ?? 1);
    this.tower.defenseLevel = defStats.level;
    this.tower.maxHp = defStats.maxHp;
    this.tower.hp = Math.max(1, Math.min(defStats.maxHp, saved.towerHp));

    this.monsters = [];
    this.projectiles = [];
    this.score = saved.score ?? 0;
    this.kills = saved.kills ?? 0;
    this.runElapsed = saved.runElapsed ?? 0;
    this.wave = Math.max(1, Math.min(MAX_WAVES, saved.wave));
    this.trauma = 0;
    this.hitstopTimer = 0;
    this.muzzleFlashTimer = 0;
    this.hitMarkerTimer = 0;
    this.portalFlashTimer = 0;

    if (saved.wavePhase === 'prep' && this.wave < MAX_WAVES) {
      this.wavePhase = 'prep';
      this.prepTimer = saved.prepTimer > 0 ? Math.min(INTERMISSION_SECONDS, saved.prepTimer) : INTERMISSION_SECONDS;
      this.spawnQueue = [];
      this.bannerText = `Подготовка к волне ${this.wave + 1}`;
      this.bannerTimer = 2.6;
    } else {
      this.beginWave(this.wave);
    }

    this.state = 'playing';
    this.weapons3d.root.visible = true;
    document.body.dataset.state = 'playing';
    this.callbacks.onStateChange('playing', null);
    this.pushHud(true);
    return true;
  }

  private releasePointerLock(): void {
    try {
      if (document.pointerLockElement === this.renderer.domElement) {
        document.exitPointerLock?.();
      }
    } catch {
      // Ignore
    }
    this.pointerLocked = false;
  }

  private requestPointerLockSafe(): void {
    if (this.state !== 'playing') return;
    try {
      const res = this.renderer.domElement.requestPointerLock?.() as unknown;
      if (res && typeof (res as Promise<void>).catch === 'function') {
        (res as Promise<void>).catch(() => {
          // Headless / sandboxed iframe may decline pointer lock; fallback look still works
        });
      }
    } catch {
      // Ignore
    }
  }

  private clearMonsterRigs(): void {
    for (const rig of this.monsterRigs.values()) {
      this.scene.remove(rig.root);
    }
    this.monsterRigs.clear();
  }

  private clearDrops(): void {
    for (const d of this.drops) {
      this.scene.remove(d.mesh);
    }
    this.drops = [];
  }

  private syncMonsterRigs(): void {
    const activeIds = new Set<number>();
    for (const m of this.monsters) {
      activeIds.add(m.id);
      if (!this.monsterRigs.has(m.id)) {
        const rig = createMonsterRig3D(m.kind, m.radius, this.mats, !this.isSoftwareGl);
        this.monsterRigs.set(m.id, rig);
        this.scene.add(rig.root);
      }
    }
    for (const [id, rig] of this.monsterRigs.entries()) {
      if (!activeIds.has(id)) {
        this.scene.remove(rig.root);
        this.monsterRigs.delete(id);
      }
    }
  }

  private initTitleStage(): void {
    this.releasePointerLock();
    this.state = 'title';
    this.clearMonsterRigs();
    this.clearDrops();
    this.player = createInitialPlayer();
    this.tower = createInitialTower();
    this.projectiles = [];
    this.spawnQueue = [];
    this.monsters = [
      createMonsterFromPortal('runner', 1, this.nextMonsterId++, -4.1),
      createMonsterFromPortal('brute', 3, this.nextMonsterId++, 3.6),
      createMonsterFromPortal('spitter', 2, this.nextMonsterId++, -0.2),
    ];
    this.monsters[0].z = -10.5;
    this.monsters[1].z = -8.5;
    this.monsters[2].z = -14.2;
    this.syncMonsterRigs();

    this.weapons3d.root.visible = false;
    this.bannerText = null;
    this.bannerTimer = 0;
    document.body.dataset.state = 'title';
    this.pushHud(true);
  }

  public startNewGame(options?: { withCutscene?: boolean }): void {
    const withCutscene = options?.withCutscene ?? false;
    this.clearInputs();
    this.clearMonsterRigs();
    this.clearDrops();
    this.player = createInitialPlayer();
    this.tower = createInitialTower();
    this.monsters = [];
    this.projectiles = [];
    this.score = 0;
    this.wave = 1;
    this.kills = 0;
    this.runElapsed = 0;
    this.trauma = 0;
    this.hitstopTimer = 0;
    this.muzzleFlashTimer = 0;
    this.hitMarkerTimer = 0;
    this.portalFlashTimer = 0;
    this.cutsceneElapsed = 0;
    this.cutscenePortalBurstDone = false;

    this.beginWave(1);

    if (withCutscene) {
      this.releasePointerLock();
      this.state = 'cutscene';
      this.weapons3d.root.visible = false;
      document.body.dataset.state = 'cutscene';
      soundEngine.playCutsceneIntro();
      this.saveCurrentRun();
      this.callbacks.onStateChange('cutscene', null);
      this.pushHud(true);
      return;
    }

    this.state = 'playing';
    this.weapons3d.root.visible = true;
    document.body.dataset.state = 'playing';
    this.saveCurrentRun();
    this.callbacks.onStateChange('playing', null);
    this.pushHud(true);
  }

  public skipCutscene(): void {
    if (this.state !== 'cutscene') return;
    this.clearInputs();
    this.cutsceneElapsed = CUTSCENE_DURATION;
    this.state = 'playing';
    this.weapons3d.root.visible = true;
    document.body.dataset.state = 'playing';
    this.callbacks.onStateChange('playing', null);
    this.pushHud(true);
  }

  private beginWave(waveNum: number): void {
    this.wave = waveNum;
    this.wavePhase = 'combat';
    this.prepTimer = 0;
    this.spawnQueue = buildWaveSpawnQueue(waveNum);
    this.spawnTimer = waveNum === 1 ? 0.55 : 1.05;
    this.bannerText = getWaveTitle(waveNum);
    this.bannerTimer = 2.8;
  }

  public startNextWaveEarly(): void {
    if (this.wavePhase !== 'prep') return;
    if (this.state !== 'playing' && this.state !== 'shop') return;
    if (this.wave >= MAX_WAVES) return;

    const bonus = calculateEarlyWaveBonus(this.prepTimer);
    if (bonus > 0) {
      this.player.gold += bonus;
      soundEngine.playPickup();
    }
    this.beginWave(this.wave + 1);
    if (bonus > 0) {
      this.bannerText = `${getWaveTitle(this.wave)} (+${bonus} зол.)`;
      this.bannerTimer = 3.0;
    }
    if (this.state === 'shop') {
      this.state = 'playing';
      this.weapons3d.root.visible = true;
      document.body.dataset.state = 'playing';
      this.callbacks.onStateChange('playing', null);
    }
    this.saveCurrentRun();
    this.pushHud(true);
  }

  public selectWeapon(weapon: WeaponId): void {
    if (this.state !== 'playing') return;
    if (trySwitchWeapon(this.player, weapon)) {
      this.pushHud(true);
    }
  }

  public setState(next: GameState): void {
    if (next === this.state) return;
    if (next === 'title') {
      this.saveCurrentRun();
      this.clearInputs();
      this.initTitleStage();
      this.callbacks.onStateChange('title', null);
      return;
    }
    if ((next === 'paused' || next === 'shop') && this.state === 'playing') {
      this.saveCurrentRun();
      this.clearInputs();
      this.releasePointerLock();
      this.state = next;
      document.body.dataset.state = next;
      this.callbacks.onStateChange(next, null);
      this.pushHud(true);
      return;
    }
    if (next === 'playing' && (this.state === 'paused' || this.state === 'shop')) {
      this.clearInputs();
      this.state = 'playing';
      this.weapons3d.root.visible = true;
      document.body.dataset.state = 'playing';
      this.callbacks.onStateChange('playing', null);
      this.pushHud(true);
    }
  }

  public togglePause(): void {
    if (this.state === 'playing') {
      this.setState('paused');
    } else if (this.state === 'paused' || this.state === 'shop') {
      this.setState('playing');
    }
  }

  public toggleShop(): void {
    if (this.state === 'playing') {
      this.setState('shop');
    } else if (this.state === 'shop') {
      this.setState('playing');
    }
  }

  public buyShopItem(item: ShopItemId): boolean {
    if (this.state !== 'shop' && this.state !== 'playing') return false;
    const result = purchaseShopItem(this.player, this.tower, item);
    if (result.ok) {
      soundEngine.playPurchase();
      this.saveCurrentRun();
      this.pushHud(true);
    }
    return result.ok;
  }

  public focusCanvas(): void {
    this.renderer.domElement.focus();
  }

  private afterDraw(cb: () => void): void {
    if (this.disposed) return;
    try {
      const gl = this.renderer.getContext() as WebGL2RenderingContext;
      if (gl && typeof gl.fenceSync === 'function') {
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (this.disposed) return;
          const status = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
          if (status === gl.UNSIGNALED) {
            this.timeoutId = window.setTimeout(poll, 5);
          } else {
            if (sync) gl.deleteSync(sync);
            this.timeoutId = window.setTimeout(cb, 70);
          }
        };
        this.timeoutId = window.setTimeout(poll, 5);
        return;
      }
    } catch {
      // Fallback
    }
    this.timeoutId = window.setTimeout(cb, 70);
  }

  public startLoop(): void {
    if (this.frameId !== 0 || this.timeoutId !== 0) return;
    this.lastTimestamp = performance.now();

    const tick = () => {
      if (this.disposed) return;
      const now = performance.now();
      const rawDt = (now - this.lastTimestamp) / 1000;
      this.lastTimestamp = now;
      const dt = clampDt(rawDt);

      this.step(dt, now);
      this.syncScene3D(dt);
      this.renderer.render(this.scene, this.camera);

      if (this.isSoftwareGl) {
        this.afterDraw(tick);
      } else {
        this.frameId = window.requestAnimationFrame(tick);
      }
    };

    if (this.isSoftwareGl) {
      this.afterDraw(tick);
    } else {
      this.frameId = window.requestAnimationFrame(tick);
    }
  }

  public destroy(): void {
    this.disposed = true;
    this.releasePointerLock();
    if (this.frameId !== 0) {
      window.cancelAnimationFrame(this.frameId);
      this.frameId = 0;
    }
    if (this.timeoutId !== 0) {
      window.clearTimeout(this.timeoutId);
      this.timeoutId = 0;
    }
    this.detachListeners();
    this.clearMonsterRigs();
    this.clearDrops();
    this.courtyard.dispose();
    this.weapons3d.dispose();
    this.tracerGeo.dispose();
    this.spitGeo.dispose();
    this.particleInstanced.geometry.dispose();
    (this.particleInstanced.material as THREE.Material).dispose();
    this.envTexture.dispose();
    this.mats.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.mountEl) {
      this.mountEl.removeChild(this.renderer.domElement);
    }
  }

  private clearInputs(): void {
    this.keysHeld.clear();
    this.justPressed.clear();
    this.mouseDown = false;
    this.justClickedAttack = false;
    this.hasLastDrag = false;
  }

  private handleResize = (): void => {
    const w = Math.max(320, this.mountEl.clientWidth || window.innerWidth);
    const h = Math.max(240, this.mountEl.clientHeight || window.innerHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2),
    );
  };

  private onKeyDown = (e: KeyboardEvent): void => {
    const code = e.code;
    if (
      code === 'Space' ||
      code === 'ArrowUp' ||
      code === 'ArrowDown' ||
      code === 'ArrowLeft' ||
      code === 'ArrowRight'
    ) {
      if (this.state === 'playing') {
        e.preventDefault();
      }
    }
    if (!this.keysHeld.has(code)) {
      this.justPressed.add(code);
      if (code === 'KeyJ') {
        this.justClickedAttack = true;
      }
    }
    this.keysHeld.add(code);
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.keysHeld.delete(e.code);
  };

  private onPointerLockChange = (): void => {
    this.pointerLocked = document.pointerLockElement === this.renderer.domElement;
    this.pushHud(true);
  };

  private onPointerMove = (e: PointerEvent): void => {
    if (this.state !== 'playing') return;
    const sens = Math.max(0.35, Math.min(2.5, this.settings.sensitivity));
    if (this.pointerLocked) {
      this.player.yaw -= e.movementX * 0.0023 * sens;
      this.player.pitch = Math.max(
        -1.15,
        Math.min(1.15, this.player.pitch - e.movementY * 0.0023 * sens),
      );
    } else if (this.mouseDown) {
      if (this.hasLastDrag) {
        const dx = e.clientX - this.lastDragX;
        const dy = e.clientY - this.lastDragY;
        this.player.yaw -= dx * 0.004 * sens;
        this.player.pitch = Math.max(
          -1.15,
          Math.min(1.15, this.player.pitch - dy * 0.004 * sens),
        );
      }
      this.lastDragX = e.clientX;
      this.lastDragY = e.clientY;
      this.hasLastDrag = true;
    }
  };

  private onPointerDown = (e: PointerEvent): void => {
    if (e.button !== 0) return;
    if (this.state !== 'playing') return;
    this.mouseDown = true;
    this.justClickedAttack = true;
    this.lastDragX = e.clientX;
    this.lastDragY = e.clientY;
    this.hasLastDrag = true;
    if (!this.pointerLocked) {
      this.requestPointerLockSafe();
    }
  };

  private onPointerUp = (): void => {
    this.mouseDown = false;
    this.hasLastDrag = false;
  };

  private onWindowBlur = (): void => {
    this.clearInputs();
  };

  private onVisibilityChange = (): void => {
    if (document.hidden) {
      this.clearInputs();
    }
  };

  private onContextLost = (e: Event): void => {
    e.preventDefault();
    this.callbacks.onContextLostChange?.(true);
  };

  private onContextRestored = (): void => {
    this.callbacks.onContextLostChange?.(false);
  };

  private attachListeners(): void {
    const dom = this.renderer.domElement;
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onWindowBlur);
    document.addEventListener('visibilitychange', this.onVisibilityChange);
    document.addEventListener('pointerlockchange', this.onPointerLockChange);
    dom.addEventListener('pointermove', this.onPointerMove);
    dom.addEventListener('pointerdown', this.onPointerDown);
    window.addEventListener('pointerup', this.onPointerUp);
    dom.addEventListener('webglcontextlost', this.onContextLost);
    dom.addEventListener('webglcontextrestored', this.onContextRestored);

    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(this.handleResize);
      this.resizeObserver.observe(this.mountEl);
    } else {
      window.addEventListener('resize', this.handleResize);
    }
  }

  private detachListeners(): void {
    const dom = this.renderer.domElement;
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onWindowBlur);
    document.removeEventListener('visibilitychange', this.onVisibilityChange);
    document.removeEventListener('pointerlockchange', this.onPointerLockChange);
    dom.removeEventListener('pointermove', this.onPointerMove);
    dom.removeEventListener('pointerdown', this.onPointerDown);
    window.removeEventListener('pointerup', this.onPointerUp);
    dom.removeEventListener('webglcontextlost', this.onContextLost);
    dom.removeEventListener('webglcontextrestored', this.onContextRestored);

    if (this.resizeObserver) {
      this.resizeObserver.disconnect();
      this.resizeObserver = null;
    } else {
      window.removeEventListener('resize', this.handleResize);
    }
  }

  private emitParticles(
    x: number,
    y: number,
    z: number,
    count: number,
    color: string,
    maxSpeed: number,
    size = 0.22,
  ): void {
    for (let i = 0; i < count; i++) {
      const slot = this.particles[this.particleCursor];
      this.particleCursor = (this.particleCursor + 1) % PARTICLE_POOL_SIZE;
      const yaw = Math.random() * Math.PI * 2;
      const speed = maxSpeed * (0.3 + Math.random() * 0.7);
      slot.active = true;
      slot.x = x;
      slot.y = y;
      slot.z = z;
      slot.vx = Math.cos(yaw) * speed;
      slot.vy = 1.5 + Math.random() * 4.5;
      slot.vz = Math.sin(yaw) * speed;
      slot.size = size * (0.7 + Math.random() * 0.6);
      slot.color = color;
      slot.maxLife = 0.24 + Math.random() * 0.28;
      slot.life = slot.maxLife;
    }
  }

  private step(dt: number, nowMs: number): void {
    this.timeElapsed += dt;
    this.trauma = Math.max(0, this.trauma - dt * 2.2);
    this.muzzleFlashTimer = Math.max(0, this.muzzleFlashTimer - dt);
    this.hitMarkerTimer = Math.max(0, this.hitMarkerTimer - dt);
    this.portalFlashTimer = Math.max(0, this.portalFlashTimer - dt);

    // Step particles
    for (let i = 0; i < PARTICLE_POOL_SIZE; i++) {
      const pt = this.particles[i];
      if (!pt.active) continue;
      pt.life -= dt;
      if (pt.life <= 0) {
        pt.active = false;
      } else {
        pt.vy -= 12 * dt;
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.z += pt.vz * dt;
        if (pt.y < 0.08) {
          pt.y = 0.08;
          pt.vy *= -0.35;
        }
      }
    }

    if (this.justPressed.has('Escape') || this.justPressed.has('KeyP')) {
      if (this.state === 'playing' || this.state === 'paused' || this.state === 'shop') {
        this.togglePause();
      }
    }
    if (this.justPressed.has('KeyB')) {
      if (this.state === 'playing' || this.state === 'shop') {
        this.toggleShop();
      }
    }
    if (this.justPressed.has('KeyG') && this.wavePhase === 'prep') {
      if (this.state === 'playing' || this.state === 'shop') {
        this.startNextWaveEarly();
      }
    }
    if (this.justPressed.has('KeyR') && this.state === 'paused') {
      this.startNewGame();
    }

    if (this.state === 'title') {
      this.stepTitleAmbient(dt);
      this.justPressed.clear();
      this.justClickedAttack = false;
      return;
    }

    if (this.state === 'cutscene') {
      this.stepCutscene(dt);
      this.justPressed.clear();
      this.justClickedAttack = false;
      return;
    }

    if (this.state !== 'playing') {
      this.justPressed.clear();
      this.justClickedAttack = false;
      return;
    }

    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
      this.justPressed.clear();
      this.justClickedAttack = false;
      return;
    }

    this.runElapsed += dt;
    this.tower.flashTimer = Math.max(0, this.tower.flashTimer - dt);
    if (this.bannerTimer > 0) {
      this.bannerTimer = Math.max(0, this.bannerTimer - dt);
      if (this.bannerTimer === 0) {
        this.bannerText = null;
      }
    }

    if (this.wavePhase === 'prep') {
      this.prepTimer = Math.max(0, this.prepTimer - dt);
      if (this.prepTimer <= 0) {
        this.beginWave(this.wave + 1);
        this.saveCurrentRun();
        this.pushHud(true);
      }
    } else {
      this.stepPortalSpawner(dt);
    }

    this.stepPlayer(dt);
    this.stepTowerDefense(dt);
    this.stepProjectiles(dt);
    this.stepMonsters(dt);
    this.stepDrops(dt);

    this.monsters = this.monsters.filter((m) => m.hp > 0 || m.koTimer > 0);
    this.syncMonsterRigs();

    if (this.tower.hp <= 0) {
      this.finishRun('tower_destroyed');
      this.justPressed.clear();
      this.justClickedAttack = false;
      return;
    }
    if (this.player.hp <= 0) {
      this.finishRun('player_fallen');
      this.justPressed.clear();
      this.justClickedAttack = false;
      return;
    }

    if (this.wavePhase === 'combat') {
      const aliveMonsters = this.monsters.some((m) => m.hp > 0);
      if (!aliveMonsters && this.spawnQueue.length === 0) {
        if (this.wave >= MAX_WAVES) {
          this.finishRun('victory');
        } else {
          const waveBonus = calculateWaveClearBonus(this.wave);
          this.player.gold += waveBonus;
          this.wavePhase = 'prep';
          this.prepTimer = INTERMISSION_SECONDS;
          this.bannerText = `Волна ${this.wave} отбита · +${waveBonus} зол.`;
          this.bannerTimer = 3.8;
          soundEngine.playWeaponUnlock();
          this.saveCurrentRun();
          this.pushHud(true);
        }
      }
    }

    this.justPressed.clear();
    this.justClickedAttack = false;

    if (nowMs - this.lastHudPushTime > 85) {
      this.pushHud(false);
      this.lastHudPushTime = nowMs;
    }
  }

  private stepTitleAmbient(dt: number): void {
    if (Math.random() < dt * 7) {
      this.emitParticles(
        PORTAL_POS.x + (Math.random() - 0.5) * 3.5,
        1.5 + Math.random() * 3.2,
        PORTAL_POS.z + 0.6,
        1,
        '#D946EF',
        2.5,
        0.2,
      );
    }
    for (const m of this.monsters) {
      m.walkPhase += dt * 4;
      m.z += dt * 1.4;
      if (m.z > 2) m.z = -18;
    }
  }

  private stepCutscene(dt: number): void {
    this.cutsceneElapsed += dt;
    if (
      this.cutsceneElapsed > 0.35 &&
      (this.justPressed.has('Escape') ||
        this.justPressed.has('Enter') ||
        this.justPressed.has('Space'))
    ) {
      this.skipCutscene();
      return;
    }

    if (Math.random() < dt * 10) {
      this.emitParticles(
        PORTAL_POS.x + (Math.random() - 0.5) * 4.2,
        1.2 + Math.random() * 3.8,
        PORTAL_POS.z + 0.7,
        1,
        '#D946EF',
        3.2,
        0.22,
      );
    }

    if (!this.cutscenePortalBurstDone && this.cutsceneElapsed >= CUTSCENE_DURATION * 0.42) {
      this.cutscenePortalBurstDone = true;
      this.portalFlashTimer = 0.65;
      this.emitParticles(PORTAL_POS.x, 2.7, PORTAL_POS.z + 0.9, 18, '#E879F9', 5.2, 0.28);
      soundEngine.playPortalSpawn();
    }

    if (this.cutsceneElapsed >= CUTSCENE_DURATION) {
      this.skipCutscene();
      return;
    }

    this.pushHud(true);
  }

  private stepPortalSpawner(dt: number): void {
    if (this.spawnQueue.length === 0) return;
    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0) {
      const kind = this.spawnQueue.shift()!;
      const jitterX = (Math.random() - 0.5) * 3.4;
      const monster = createMonsterFromPortal(
        kind,
        this.wave,
        this.nextMonsterId++,
        jitterX,
      );
      this.monsters.push(monster);
      this.syncMonsterRigs();
      this.portalFlashTimer = 0.25;
      this.emitParticles(
        monster.x,
        1.6,
        monster.z + 0.5,
        10,
        kind === 'overlord' ? '#F472B6' : '#C026D3',
        5.5,
        0.26,
      );
      soundEngine.playPortalSpawn();
      this.spawnTimer = Math.max(0.55, 1.15 - (this.wave - 1) * 0.13);
    }
  }

  private stepPlayer(dt: number): void {
    const p = this.player;
    p.fireCooldown = Math.max(0, p.fireCooldown - dt);
    p.invulnTimer = Math.max(0, p.invulnTimer - dt);
    p.flashTimer = Math.max(0, p.flashTimer - dt);
    p.attackAnimTimer = Math.max(0, p.attackAnimTimer - dt);
    p.recoilOffset = Math.max(0, p.recoilOffset - dt * 6.5);

    // Weapon switching (1/2/3 or Q)
    if (this.justPressed.has('Digit1')) trySwitchWeapon(p, 'knife');
    if (this.justPressed.has('Digit2')) trySwitchWeapon(p, 'pistol');
    if (this.justPressed.has('Digit3')) trySwitchWeapon(p, 'rifle');
    if (this.justPressed.has('KeyQ') && p.unlockedWeapons.length > 1) {
      const idx = p.unlockedWeapons.indexOf(p.activeWeapon);
      const next = p.unlockedWeapons[(idx + 1) % p.unlockedWeapons.length];
      trySwitchWeapon(p, next);
    }

    // Arrow-key look fallback (always smooth in headless or without pointer lock)
    const lookSpeed = 2.1;
    if (this.keysHeld.has('ArrowLeft')) p.yaw += lookSpeed * dt;
    if (this.keysHeld.has('ArrowRight')) p.yaw -= lookSpeed * dt;
    if (this.keysHeld.has('ArrowUp')) p.pitch = Math.min(1.15, p.pitch + lookSpeed * 0.7 * dt);
    if (this.keysHeld.has('ArrowDown')) p.pitch = Math.max(-1.15, p.pitch - lookSpeed * 0.7 * dt);

    // Reload handling
    const spec = WEAPON_SPECS[p.activeWeapon];
    const stats = getEffectiveWeaponStats(p.activeWeapon, p.weaponLevels[p.activeWeapon]);
    if (p.reloadTimer > 0) {
      p.reloadTimer = Math.max(0, p.reloadTimer - dt);
      if (p.reloadTimer === 0) {
        completeWeaponReload(p, p.activeWeapon);
      }
    } else if (this.justPressed.has('KeyR') && canReloadWeapon(p, p.activeWeapon)) {
      p.reloadTimer = stats.reloadTime;
      soundEngine.playReload();
    }

    // Horizontal movement relative to camera yaw
    let fwd = 0;
    let strafe = 0;
    if (this.keysHeld.has('KeyW')) fwd += 1;
    if (this.keysHeld.has('KeyS')) fwd -= 1;
    if (this.keysHeld.has('KeyD')) strafe += 1;
    if (this.keysHeld.has('KeyA')) strafe -= 1;

    const fx = -Math.sin(p.yaw);
    const fz = -Math.cos(p.yaw);
    const rx = Math.cos(p.yaw);
    const rz = -Math.sin(p.yaw);

    let wishX = fx * fwd + rx * strafe;
    let wishZ = fz * fwd + rz * strafe;
    const wishLen = Math.hypot(wishX, wishZ);
    if (wishLen > 0.001) {
      wishX /= wishLen;
      wishZ /= wishLen;
    }

    const sprinting = this.keysHeld.has('ShiftLeft') || this.keysHeld.has('ShiftRight');
    const moveSpeed = sprinting ? 12.6 : 9.2;
    const accel = Math.min(1, dt * 14);
    p.vx += (wishX * moveSpeed - p.vx) * accel;
    p.vz += (wishZ * moveSpeed - p.vz) * accel;

    // Jump with coyote time & jump buffer
    if (p.onGround) {
      p.coyoteTimer = 0.1;
    } else {
      p.coyoteTimer = Math.max(0, p.coyoteTimer - dt);
    }
    if (this.justPressed.has('Space')) {
      p.jumpBufferTimer = 0.12;
    } else {
      p.jumpBufferTimer = Math.max(0, p.jumpBufferTimer - dt);
    }
    if (p.jumpBufferTimer > 0 && p.coyoteTimer > 0) {
      p.vy = 7.4;
      p.onGround = false;
      p.coyoteTimer = 0;
      p.jumpBufferTimer = 0;
    }

    p.vy -= 21 * dt;
    p.y += p.vy * dt;
    if (p.y <= 0) {
      p.y = 0;
      p.vy = 0;
      p.onGround = true;
    }

    const prevX = p.x;
    const prevZ = p.z;
    const clamped = clampPlayerToCourtyard(
      p.x + p.vx * dt,
      p.z + p.vz * dt,
      this.tower,
    );
    p.x = clamped.x;
    p.z = clamped.z;
    if (p.onGround) {
      p.walkPhase += Math.hypot(p.x - prevX, p.z - prevZ) * 2.4;
    }

    // Attack / Fire
    const wantsFire = spec.automatic
      ? this.mouseDown || this.keysHeld.has('KeyJ')
      : this.justClickedAttack;

    if (wantsFire && p.fireCooldown <= 0 && p.reloadTimer <= 0) {
      if (p.activeWeapon === 'knife') {
        this.performKnifeAttack();
      } else {
        this.performFirearmShot(p.activeWeapon);
      }
    }
  }

  private performKnifeAttack(): void {
    const p = this.player;
    const spec = WEAPON_SPECS.knife;
    const stats = getEffectiveWeaponStats('knife', p.weaponLevels.knife);
    p.fireCooldown = stats.cooldown;
    p.attackAnimTimer = stats.cooldown;
    p.recoilOffset = spec.recoilKick;
    soundEngine.playKnifeSlash();

    let hitAny = false;
    for (const m of this.monsters) {
      if (m.hp <= 0) continue;
      if (
        isInMeleeCone(p.x, p.z, p.yaw, m.x, m.z, m.radius, stats.range, 0.35)
      ) {
        hitAny = true;
        this.damageMonster(m, stats.damage, -Math.sin(p.yaw), -Math.cos(p.yaw), 1.4);
      }
    }

    if (hitAny) {
      soundEngine.playKnifeHit();
      this.hitMarkerTimer = 0.14;
      this.hitstopTimer = 0.025;
      this.trauma = Math.min(1, this.trauma + 0.22);
    }
  }

  private performFirearmShot(weapon: 'pistol' | 'rifle'): void {
    const p = this.player;
    const spec = WEAPON_SPECS[weapon];
    const stats = getEffectiveWeaponStats(weapon, p.weaponLevels[weapon]);
    if (p.ammo[weapon] <= 0) {
      if (canReloadWeapon(p, weapon)) {
        p.reloadTimer = stats.reloadTime;
        soundEngine.playReload();
      } else {
        p.fireCooldown = 0.25;
        soundEngine.playDryFire();
      }
      return;
    }

    p.ammo[weapon] -= 1;
    p.fireCooldown = stats.cooldown;
    p.attackAnimTimer = stats.cooldown;
    p.recoilOffset = Math.min(1.2, p.recoilOffset + spec.recoilKick);
    this.muzzleFlashTimer = 0.055;
    this.trauma = Math.min(1, this.trauma + (weapon === 'pistol' ? 0.16 : 0.1));

    if (weapon === 'pistol') soundEngine.playPistolShot();
    else soundEngine.playRifleShot();

    // Forward ray from camera eye along (yaw, pitch)
    const cp = Math.cos(p.pitch);
    const dirX = -Math.sin(p.yaw) * cp;
    const dirY = Math.sin(p.pitch);
    const dirZ = -Math.cos(p.yaw) * cp;
    const originX = p.x;
    const originY = EYE_HEIGHT + p.y;
    const originZ = p.z;

    // Find nearest intersected monster
    let bestT = stats.range;
    let hitMonster: MonsterEntity | null = null;

    for (const m of this.monsters) {
      if (m.hp <= 0) continue;
      const monsterHeight = m.kind === 'overlord' ? 3.8 : m.kind === 'brute' ? 2.7 : 1.9;
      const centerY = monsterHeight * 0.55;
      const hitRadius = m.radius * 1.15;

      const ocX = originX - m.x;
      const ocY = originY - centerY;
      const ocZ = originZ - m.z;
      const b = ocX * dirX + ocY * dirY + ocZ * dirZ;
      const c = ocX * ocX + ocY * ocY + ocZ * ocZ - (hitRadius * hitRadius + 0.35);
      const disc = b * b - c;
      if (disc < 0) continue;
      const t = -b - Math.sqrt(disc);
      if (t > 0.2 && t < bestT) {
        bestT = t;
        hitMonster = m;
      }
    }

    // Spawn fast visual tracer bolt from right-hand muzzle
    const rightX = Math.cos(p.yaw) * 0.24;
    const rightZ = -Math.sin(p.yaw) * 0.24;
    this.projectiles.push({
      active: true,
      fromPlayer: true,
      x: originX + rightX + dirX * 0.7,
      y: originY - 0.16 + dirY * 0.7,
      z: originZ + rightZ + dirZ * 0.7,
      vx: dirX * 85,
      vy: dirY * 85,
      vz: dirZ * 85,
      radius: 0.08,
      damage: 0,
      life: Math.min(0.45, bestT / 85),
    });

    if (hitMonster) {
      const hitX = originX + dirX * bestT;
      const hitY = originY + dirY * bestT;
      const hitZ = originZ + dirZ * bestT;
      this.emitParticles(hitX, hitY, hitZ, 7, '#F59E0B', 6.5, 0.22);
      this.damageMonster(hitMonster, stats.damage, dirX, dirZ, weapon === 'pistol' ? 0.5 : 0.28);
      this.hitMarkerTimer = 0.14;
      soundEngine.playHitMarker();
    }

    if (p.ammo[weapon] === 0 && canReloadWeapon(p, weapon)) {
      p.reloadTimer = stats.reloadTime;
      soundEngine.playReload();
    }
  }

  private damageMonster(
    m: MonsterEntity,
    damage: number,
    dirX: number,
    dirZ: number,
    knockback: number,
  ): void {
    m.hp -= damage;
    m.flashTimer = 0.07;
    const pushed = clampCourtyardXZ(m.x + dirX * knockback, m.z + dirZ * knockback, m.radius);
    m.x = pushed.x;
    m.z = pushed.z;
    this.emitParticles(m.x, 1.15, m.z, 6, '#FBBF24', 5.5, 0.2);

    if (m.hp <= 0) {
      m.koTimer = 0.32;
      m.vx = dirX * 4.5;
      m.vz = dirZ * 4.5;
      m.hasToken = false;
      this.kills += 1;
      this.score += calculateKillScore(m.kind, this.wave);
      this.player.gold += calculateKillGold(m.kind, this.wave);
      if (this.score > this.bestScore) {
        this.bestScore = this.score;
        this.saveBestScore(this.bestScore);
      }

      const isBoss = m.kind === 'overlord';
      this.trauma = Math.min(1, this.trauma + (isBoss ? 0.7 : 0.25));
      this.emitParticles(
        m.x,
        1.2,
        m.z,
        isBoss ? 30 : 14,
        isBoss ? '#D946EF' : '#EA580C',
        isBoss ? 11 : 7.5,
        isBoss ? 0.38 : 0.26,
      );
      soundEngine.playKill(isBoss);

      if (!isBoss && Math.random() < 0.22) {
        this.spawnDropOrb(m.x, m.z);
      }
      this.pushHud(true);
    }
  }

  private spawnDropOrb(x: number, z: number): void {
    const kind: DropOrb3D['kind'] =
      this.tower.hp <= this.player.hp ? 'tower_shield' : 'player_heal';
    const group = new THREE.Group();
    const crystal = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.38, 0),
      kind === 'tower_shield' ? this.mats.towerShieldMaterial : this.mats.sightGlowMaterial,
    );
    crystal.position.y = 0.75;
    group.add(crystal);
    group.position.set(x, 0, z);
    this.scene.add(group);

    this.drops.push({
      kind,
      x,
      z,
      life: 11,
      phase: Math.random() * Math.PI * 2,
      mesh: group,
    });
  }

  private stepDrops(dt: number): void {
    const kept: DropOrb3D[] = [];
    for (const d of this.drops) {
      d.life -= dt;
      const dist = Math.hypot(d.x - this.player.x, d.z - this.player.z);
      if (dist < 1.6) {
        d.life = 0;
        if (d.kind === 'tower_shield') {
          this.tower.hp = Math.min(this.tower.maxHp, this.tower.hp + 15);
          this.emitParticles(d.x, 0.8, d.z, 10, '#38BDF8', 5.5, 0.22);
        } else {
          this.player.hp = Math.min(this.player.maxHp, this.player.hp + 20);
          this.emitParticles(d.x, 0.8, d.z, 10, '#10B981', 5.5, 0.22);
        }
        soundEngine.playPickup();
        this.pushHud(true);
      }

      if (d.life > 0) {
        d.mesh.children[0].rotation.y += dt * 2.5;
        d.mesh.children[0].position.y =
          0.75 + Math.sin(this.timeElapsed * 4 + d.phase) * 0.14;
        kept.push(d);
      } else {
        this.scene.remove(d.mesh);
      }
    }
    this.drops = kept;
  }

  private stepTowerDefense(dt: number): void {
    const def = getTowerDefenseStats(this.tower.defenseLevel);
    if (def.turretDamage <= 0 || def.turretCooldown <= 0) return;

    this.tower.turretTimer = Math.max(0, this.tower.turretTimer - dt);
    if (this.tower.turretTimer > 0) return;

    let closest: MonsterEntity | null = null;
    let bestDist = def.turretRange;
    for (const m of this.monsters) {
      if (m.hp <= 0) continue;
      const d = Math.hypot(m.x - this.tower.x, m.z - this.tower.z);
      if (d <= bestDist) {
        bestDist = d;
        closest = m;
      }
    }
    if (!closest) return;

    this.tower.turretTimer = def.turretCooldown;
    const startX = this.tower.x;
    const startY = 7.95;
    const startZ = this.tower.z;
    const endX = closest.x;
    const endY = 1.25;
    const endZ = closest.z;
    const dx = endX - startX;
    const dy = endY - startY;
    const dz = endZ - startZ;
    const dist = Math.hypot(dx, dy, dz) || 1;
    const nx = dx / dist;
    const ny = dy / dist;
    const nz = dz / dist;

    this.projectiles.push({
      active: true,
      fromPlayer: true,
      fromTower: true,
      x: startX + nx * 1.1,
      y: startY + ny * 1.1,
      z: startZ + nz * 1.1,
      vx: nx * 58,
      vy: ny * 58,
      vz: nz * 58,
      radius: 0.14,
      damage: 0,
      life: Math.min(0.45, dist / 58),
    });

    this.emitParticles(startX, startY, startZ, 5, '#38BDF8', 4.5, 0.2);
    this.emitParticles(endX, endY, endZ, 7, '#38BDF8', 5.8, 0.22);
    const flatDist = Math.hypot(dx, dz) || 1;
    this.damageMonster(closest, def.turretDamage, dx / flatDist, dz / flatDist, 0.35);
    soundEngine.playHitMarker();
  }

  private stepProjectiles(dt: number): void {
    for (const proj of this.projectiles) {
      if (!proj.active) continue;
      proj.life -= dt;
      proj.x += proj.vx * dt;
      proj.y += proj.vy * dt;
      proj.z += proj.vz * dt;

      if (
        proj.life <= 0 ||
        Math.abs(proj.x) > COURTYARD_HALF_W + 1 ||
        proj.z < COURTYARD_MIN_Z - 1 ||
        proj.z > COURTYARD_MAX_Z + 1
      ) {
        proj.active = false;
        continue;
      }

      if (!proj.fromPlayer) {
        // Check hit on Defense Tower
        const dTower = Math.hypot(proj.x - this.tower.x, proj.z - this.tower.z);
        if (dTower <= this.tower.radius + proj.radius) {
          proj.active = false;
          if (applyTowerDamage(this.tower, proj.damage)) {
            this.emitParticles(proj.x, 1.4, proj.z, 8, '#38BDF8', 5.5, 0.24);
            soundEngine.playTowerHit();
            this.pushHud(true);
          }
          continue;
        }

        // Check hit on Player
        const dPlayer = Math.hypot(proj.x - this.player.x, proj.z - this.player.z);
        if (dPlayer <= 0.75 + proj.radius && proj.y < EYE_HEIGHT + 0.6) {
          proj.active = false;
          if (applyPlayerDamage(this.player, proj.damage)) {
            this.trauma = Math.min(1, this.trauma + 0.48);
            soundEngine.playPlayerHurt();
            this.pushHud(true);
          }
        }
      }
    }

    this.projectiles = this.projectiles.filter((pr) => pr.active);
  }

  private stepMonsters(dt: number): void {
    let activeTokens = this.monsters.reduce((acc, m) => acc + (m.hp > 0 && m.hasToken ? 1 : 0), 0);

    for (const m of this.monsters) {
      m.flashTimer = Math.max(0, m.flashTimer - dt);

      if (m.hp <= 0) {
        m.koTimer = Math.max(0, m.koTimer - dt);
        m.x += m.vx * dt;
        m.z += m.vz * dt;
        m.koSpin += dt * 11;
        continue;
      }

      m.attackCooldown = Math.max(0, m.attackCooldown - dt);

      const distToPlayer = Math.hypot(this.player.x - m.x, this.player.z - m.z);
      const distToTower = Math.hypot(this.tower.x - m.x, this.tower.z - m.z);

      // Monsters target player if player intercepts them within 6.5m, otherwise march toward Tower
      const targetIsPlayer = distToPlayer < 6.5 || distToPlayer < distToTower * 0.55;
      const tx = targetIsPlayer ? this.player.x : this.tower.x;
      const tz = targetIsPlayer ? this.player.z : this.tower.z;
      const targetRadius = targetIsPlayer ? 0.85 : this.tower.radius;

      const dx = tx - m.x;
      const dz = tz - m.z;
      const dist = Math.hypot(dx, dz) || 0.001;
      const dirX = dx / dist;
      const dirZ = dz / dist;

      m.aimX = dirX;
      m.aimZ = dirZ;

      const effectiveReach = m.attackRange + targetRadius;

      if (m.telegraphTimer > 0) {
        m.telegraphTimer -= dt;
        if (m.telegraphTimer <= 0) {
          if (m.kind === 'spitter' || m.kind === 'overlord') {
            const angles = m.kind === 'overlord' ? [-0.24, 0, 0.24] : [0];
            const baseYaw = Math.atan2(dirX, dirZ);
            for (const off of angles) {
              const a = baseYaw + off;
              this.projectiles.push({
                active: true,
                fromPlayer: false,
                x: m.x + Math.sin(a) * (m.radius + 0.35),
                y: m.kind === 'overlord' ? 2.1 : 1.5,
                z: m.z + Math.cos(a) * (m.radius + 0.35),
                vx: Math.sin(a) * 14.5,
                vy: 0,
                vz: Math.cos(a) * 14.5,
                radius: m.kind === 'overlord' ? 0.32 : 0.24,
                damage: m.damage,
                life: 2.2,
              });
            }
          } else {
            // Melee strike against Tower or Player
            if (dist <= effectiveReach + 0.9) {
              if (targetIsPlayer) {
                if (applyPlayerDamage(this.player, m.damage)) {
                  this.trauma = Math.min(1, this.trauma + 0.45);
                  soundEngine.playPlayerHurt();
                  this.pushHud(true);
                }
              } else {
                if (applyTowerDamage(this.tower, m.damage)) {
                  this.emitParticles(this.tower.x - dirX * 2.2, 1.5, this.tower.z - dirZ * 2.2, 10, '#38BDF8', 6, 0.26);
                  soundEngine.playTowerHit();
                  this.pushHud(true);
                }
              }
            }
          }
          m.attackCooldown = m.kind === 'runner' ? 1.05 : 1.55;
          m.hasToken = false;
          activeTokens = Math.max(0, activeTokens - 1);
        }
      } else if (dist > effectiveReach * 0.92) {
        m.vx = dirX * m.speed;
        m.vz = dirZ * m.speed;
        m.x += m.vx * dt;
        m.z += m.vz * dt;
        m.walkPhase += m.speed * dt * 2.6;
      } else {
        m.vx = 0;
        m.vz = 0;
        if (m.attackCooldown <= 0 && activeTokens < MAX_ATTACK_TOKENS) {
          m.hasToken = true;
          activeTokens += 1;
          m.telegraphTimer = m.telegraphMax;
        }
      }

      // Keep monsters outside tower core & courtyard bounds
      const tdx = m.x - this.tower.x;
      const tdz = m.z - this.tower.z;
      const tDist = Math.hypot(tdx, tdz);
      const minTowerDist = this.tower.radius + m.radius;
      if (tDist > 0.001 && tDist < minTowerDist) {
        m.x = this.tower.x + (tdx / tDist) * minTowerDist;
        m.z = this.tower.z + (tdz / tDist) * minTowerDist;
      }
      const clamped = clampCourtyardXZ(m.x, m.z, m.radius);
      m.x = clamped.x;
      m.z = clamped.z;
    }

    // Soft monster separation so they never stack
    for (let i = 0; i < this.monsters.length; i++) {
      const a = this.monsters[i];
      if (a.hp <= 0) continue;
      for (let j = i + 1; j < this.monsters.length; j++) {
        const b = this.monsters[j];
        if (b.hp <= 0) continue;
        const minSep = a.radius + b.radius + 0.28;
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const d = Math.hypot(dx, dz);
        if (d > 0.01 && d < minSep) {
          const push = (minSep - d) * 0.45;
          const nx = dx / d;
          const nz = dz / d;
          a.x -= nx * push;
          a.z -= nz * push;
          b.x += nx * push;
          b.z += nz * push;
        }
      }
    }
  }

  private syncScene3D(dt: number): void {
    // 1. Portal & Defense Tower ambient animation
    this.courtyard.portalVortex.rotation.z -= dt * 1.45;
    this.courtyard.portalRuneRing.rotation.z += dt * 0.65;
    this.courtyard.portalLight.intensity =
      this.portalFlashTimer > 0
        ? 14.0
        : 7.5 + Math.sin(this.timeElapsed * 4.5) * 1.1;

    const defScale = 1 + (this.tower.defenseLevel - 1) * 0.14;
    this.courtyard.towerCore.rotation.y += dt * (1.25 + (this.tower.defenseLevel - 1) * 0.35);
    this.courtyard.towerCore.position.y =
      7.95 + Math.sin(this.timeElapsed * 2.4) * 0.16;
    this.courtyard.towerCore.scale.setScalar(defScale);
    this.courtyard.towerShieldRing.rotation.y -= dt * (1.1 + (this.tower.defenseLevel - 1) * 0.3);
    this.courtyard.towerShieldRing.rotation.x =
      Math.PI * 0.25 + Math.sin(this.timeElapsed * 1.6) * 0.22;
    this.courtyard.towerShieldRing.scale.setScalar(defScale);

    this.courtyard.towerGuardRing.visible = this.tower.defenseLevel >= 2;
    if (this.courtyard.towerGuardRing.visible) {
      const guardScale = 1 + (this.tower.defenseLevel - 2) * 0.12;
      this.courtyard.towerGuardRing.scale.setScalar(guardScale);
      this.courtyard.towerGuardRing.rotation.z += dt * 0.9;
      this.courtyard.towerGuardRing.position.y =
        3.6 + Math.sin(this.timeElapsed * 2.2) * 0.35;
    }
    this.courtyard.towerLight.intensity = 5.0 + (this.tower.defenseLevel - 1) * 1.8;

    const towerMat =
      this.tower.flashTimer > 0 ? this.mats.flashMaterial : this.mats.stoneWallMaterial;
    for (const tm of this.courtyard.towerMeshes) {
      tm.material = towerMat;
    }

    // 2. Camera (Title cinematic sweep vs Intro Cutscene vs Playing 1st-Person FPS eye)
    if (this.state === 'title') {
      this.weapons3d.root.visible = false;
      const sway = Math.sin(this.timeElapsed * 0.24) * 3.0;
      this.camera.position.set(11.0 + sway, 6.0, 15.2);
      // Frame the Central Tower & Warp Portal slightly right of center for the asymmetric title menu
      this.camera.lookAt(-3.6, 2.8, -5.0);
    } else if (this.state === 'cutscene') {
      this.weapons3d.root.visible = false;
      const rawT = Math.max(0, Math.min(1, this.cutsceneElapsed / CUTSCENE_DURATION));
      // Smooth ease-in-out while keeping continuous forward flow into FPS spawn
      const easedT = rawT * rawT * (3 - 2 * rawT);
      this.cutscenePosCurve.getPoint(easedT, this.cutsceneCamPos);
      this.cutsceneLookCurve.getPoint(easedT, this.cutsceneCamLook);
      this.camera.position.copy(this.cutsceneCamPos);
      this.camera.lookAt(this.cutsceneCamLook);
    } else {
      this.weapons3d.root.visible = true;
      const p = this.player;
      const bobY = p.onGround
        ? Math.sin(p.walkPhase * 2.2) * Math.min(0.055, Math.hypot(p.vx, p.vz) * 0.0055)
        : 0;
      const shake = this.trauma * this.trauma * 0.045;
      const sx = shake > 0.002 ? (Math.random() * 2 - 1) * shake : 0;
      const sy = shake > 0.002 ? (Math.random() * 2 - 1) * shake : 0;

      this.camera.position.set(p.x + sx, EYE_HEIGHT + p.y + bobY + sy, p.z);
      this.camera.rotation.y = p.yaw;
      this.camera.rotation.x = p.pitch + p.recoilOffset * 0.045;
      this.camera.rotation.z = sx * 0.6;

      this.syncWeaponViewmodels();
    }

    // 3. Monsters sync
    for (const m of this.monsters) {
      const rig = this.monsterRigs.get(m.id);
      if (!rig) continue;
      rig.root.position.set(m.x, 0, m.z);

      if (m.hp <= 0) {
        const s = Math.max(0.01, m.koTimer / 0.32);
        rig.bodyGroup.scale.setScalar(s);
        rig.bodyGroup.rotation.y = m.koSpin;
      } else {
        rig.bodyGroup.scale.setScalar(1);
        rig.root.rotation.y = Math.atan2(m.aimX, m.aimZ);
      }

      const legSwing = Math.sin(m.walkPhase) * 0.38;
      if (rig.leftLeg) rig.leftLeg.rotation.x = legSwing;
      if (rig.rightLeg) rig.rightLeg.rotation.x = -legSwing;
      if (rig.spinner) rig.spinner.rotation.z += dt * 1.9;

      if (rig.telegraphMesh) {
        rig.telegraphMesh.visible = m.hp > 0 && m.telegraphTimer > 0;
      }

      const mat = m.flashTimer > 0 ? this.mats.flashMaterial : rig.primaryMaterial;
      for (const pm of rig.primaryMeshes) {
        pm.material = mat;
      }

      if (rig.hpBarBg && rig.hpBarFill) {
        const wounded = m.hp > 0 && m.hp < m.maxHp;
        rig.hpBarBg.visible = wounded;
        if (wounded) {
          rig.hpBarBg.lookAt(this.camera.position);
          rig.hpBarFill.scale.x = Math.max(0.01, m.hp / m.maxHp);
        }
      }
    }

    // 4. Projectiles sync
    while (this.projectileMeshes.length < this.projectiles.length) {
      const mesh = new THREE.Mesh(this.tracerGeo, this.mats.playerTracerMaterial);
      this.projectileGroup.add(mesh);
      this.projectileMeshes.push(mesh);
    }
    for (let i = 0; i < this.projectileMeshes.length; i++) {
      const mesh = this.projectileMeshes[i];
      const proj = this.projectiles[i];
      if (!proj || !proj.active) {
        mesh.visible = false;
        continue;
      }
      mesh.visible = true;
      mesh.geometry = proj.fromPlayer ? this.tracerGeo : this.spitGeo;
      mesh.material = proj.fromTower
        ? this.mats.towerBoltMaterial
        : proj.fromPlayer
          ? this.mats.playerTracerMaterial
          : this.mats.enemySpitMaterial;
      mesh.position.set(proj.x, proj.y, proj.z);
      _vec3.set(proj.vx, proj.vy, proj.vz).normalize();
      _quat.setFromUnitVectors(_forwardVec, _vec3);
      mesh.quaternion.copy(_quat);
    }

    // 5. Particles sync
    for (let i = 0; i < PARTICLE_POOL_SIZE; i++) {
      const pt = this.particles[i];
      if (!pt.active) {
        _mat4.makeScale(0, 0, 0);
        this.particleInstanced.setMatrixAt(i, _mat4);
      } else {
        const ratio = Math.max(0, Math.min(1, pt.life / pt.maxLife));
        const s = pt.size * ratio;
        _vec3.set(pt.x, pt.y, pt.z);
        _quat.setFromAxisAngle(_upVec, ratio * 4);
        _scaleVec.set(s, s, s);
        _mat4.compose(_vec3, _quat, _scaleVec);
        this.particleInstanced.setMatrixAt(i, _mat4);
        _color.set(pt.color);
        this.particleInstanced.setColorAt(i, _color);
      }
    }
    this.particleInstanced.instanceMatrix.needsUpdate = true;
    if (this.particleInstanced.instanceColor) {
      this.particleInstanced.instanceColor.needsUpdate = true;
    }
  }

  private syncWeaponViewmodels(): void {
    const p = this.player;
    const vm = this.weapons3d;
    vm.knifePivot.visible = p.activeWeapon === 'knife';
    vm.pistolPivot.visible = p.activeWeapon === 'pistol';
    vm.riflePivot.visible = p.activeWeapon === 'rifle';

    const swayX = Math.cos(p.walkPhase) * 0.012 * Math.min(1, Math.hypot(p.vx, p.vz) * 0.12);
    const swayY = Math.abs(Math.sin(p.walkPhase)) * 0.014 * Math.min(1, Math.hypot(p.vx, p.vz) * 0.12);
    const activeStats = getEffectiveWeaponStats(p.activeWeapon, p.weaponLevels[p.activeWeapon]);
    const reloadDip =
      p.reloadTimer > 0 && activeStats.reloadTime > 0
        ? Math.sin((p.reloadTimer / activeStats.reloadTime) * Math.PI) * 0.18
        : 0;

    const baseHandX = Math.min(0.28, Math.max(0.14, this.camera.aspect * 0.19));
    vm.root.position.set(baseHandX + swayX, -0.23 - swayY - reloadDip, -0.48);

    if (p.activeWeapon === 'knife') {
      const slashT =
        p.attackAnimTimer > 0
          ? Math.sin((p.attackAnimTimer / activeStats.cooldown) * Math.PI)
          : 0;
      vm.knifePivot.position.set(-slashT * 0.22, slashT * 0.05, -slashT * 0.2);
      vm.knifePivot.rotation.set(-0.55 - slashT * 0.85, 0.28 + slashT * 0.78, 0.18 + slashT * 0.65);
      vm.muzzleFlash.visible = false;
    } else if (p.activeWeapon === 'pistol') {
      vm.pistolPivot.position.set(0, 0, p.recoilOffset * 0.075);
      vm.pistolPivot.rotation.set(p.recoilOffset * 0.2, 0, 0);
      vm.pistolSlide.position.z = -0.042 + p.recoilOffset * 0.045;
      vm.muzzleFlash.visible = this.muzzleFlashTimer > 0;
      vm.muzzleFlash.position.set(0, 0.032, -0.26);
      vm.muzzleFlash.rotation.z = this.timeElapsed * 25;
    } else {
      vm.riflePivot.position.set(0, 0, p.recoilOffset * 0.08);
      vm.riflePivot.rotation.set(p.recoilOffset * 0.12, 0, 0);
      vm.rifleBolt.position.z = -0.04 + p.recoilOffset * 0.045;
      vm.muzzleFlash.visible = this.muzzleFlashTimer > 0;
      vm.muzzleFlash.position.set(0, 0.025, -0.58);
      vm.muzzleFlash.rotation.z = this.timeElapsed * 30;
    }
  }

  private finishRun(reason: RunSummary['reason']): void {
    this.clearInputs();
    this.releasePointerLock();
    const victory = reason === 'victory';
    if (this.score > this.bestScore) {
      this.bestScore = this.score;
      this.saveBestScore(this.bestScore);
    }

    const summary: RunSummary = {
      victory,
      reason,
      score: Math.round(this.score),
      bestScore: Math.round(this.bestScore),
      wave: this.wave,
      maxWaves: MAX_WAVES,
      kills: this.kills,
      towerHpPct: Math.max(0, Math.round((this.tower.hp / this.tower.maxHp) * 100)),
      elapsedSec: Math.round(this.runElapsed),
    };

    if (victory) soundEngine.playVictory();
    else soundEngine.playDefeat();

    GameEngine3D.clearSavedRun();
    this.state = 'gameover';
    document.body.dataset.state = 'gameover';
    this.pushHud(true);
    this.callbacks.onStateChange('gameover', summary);
  }

  private pushHud(force: boolean): void {
    const p = this.player;
    const activeStats = getEffectiveWeaponStats(p.activeWeapon, p.weaponLevels[p.activeWeapon]);
    const towerDef = getTowerDefenseStats(this.tower.defenseLevel);
    const boss = this.monsters.find((m) => m.kind === 'overlord' && m.hp > 0);
    const monstersRemaining =
      this.monsters.filter((m) => m.hp > 0).length + this.spawnQueue.length;
    const bossHpRatio = boss ? Math.max(0, boss.hp / boss.maxHp) : null;
    const reloading = p.reloadTimer > 0 && activeStats.reloadTime > 0;
    const reloadProgress = reloading
      ? Math.max(0, Math.min(1, 1 - p.reloadTimer / activeStats.reloadTime))
      : 1;
    const hitActive = this.hitMarkerTimer > 0;
    const reserveAmmo = p.reserveAmmo[p.activeWeapon];
    const outOfAmmo =
      activeStats.magSize > 0 && p.ammo[p.activeWeapon] === 0 && reserveAmmo === 0;

    const earlyStartBonus = this.wavePhase === 'prep' ? calculateEarlyWaveBonus(this.prepTimer) : 0;
    const prepSecRounded = Math.ceil(this.prepTimer);
    const cutsceneProgress =
      this.state === 'cutscene'
        ? Math.max(0, Math.min(1, this.cutsceneElapsed / CUTSCENE_DURATION))
        : 0;
    const sig = `${this.state}|${Math.round(p.hp)}|${Math.round(this.tower.hp)}|${this.tower.defenseLevel}|${Math.round(p.gold)}|${p.activeWeapon}|${p.unlockedWeapons.join(',')}|${p.weaponLevels.knife},${p.weaponLevels.pistol},${p.weaponLevels.rifle}|${p.ammo[p.activeWeapon]}|${reserveAmmo}|${reloading ? Math.round(reloadProgress * 20) : 'r'}|${this.score}|${this.wave}|${this.wavePhase}|${prepSecRounded}|${monstersRemaining}|${bossHpRatio?.toFixed(2) ?? 'n'}|${this.bannerText ?? ''}|${this.pointerLocked ? 1 : 0}|${hitActive ? 1 : 0}|${Math.round(cutsceneProgress * 1000)}`;
    if (!force && sig === this.lastHudSignature) return;
    this.lastHudSignature = sig;

    this.callbacks.onHudUpdate({
      state: this.state,
      playerHp: Math.round(p.hp),
      playerMaxHp: Math.round(p.maxHp),
      towerHp: Math.round(this.tower.hp),
      towerMaxHp: Math.round(this.tower.maxHp),
      towerDefenseLevel: this.tower.defenseLevel,
      towerArmorPct: Math.round(towerDef.armorReduction * 100),
      gold: Math.round(p.gold),
      activeWeapon: p.activeWeapon,
      unlockedWeapons: [...p.unlockedWeapons],
      weaponLevels: { ...p.weaponLevels },
      ammo: p.ammo[p.activeWeapon],
      reserveAmmo,
      magSize: activeStats.magSize,
      weaponAmmonMap: {
        knife: { mag: 0, reserve: 0 },
        pistol: { mag: p.ammo.pistol, reserve: p.reserveAmmo.pistol },
        rifle: { mag: p.ammo.rifle, reserve: p.reserveAmmo.rifle },
      },
      reloading,
      reloadProgress,
      outOfAmmo,
      score: Math.round(this.score),
      bestScore: Math.round(this.bestScore),
      wave: this.wave,
      nextWave: Math.min(MAX_WAVES, this.wave + 1),
      wavePhase: this.wavePhase,
      prepTimer: this.prepTimer,
      earlyStartBonus,
      maxWaves: MAX_WAVES,
      kills: this.kills,
      monstersRemaining,
      bossHpRatio,
      bannerText: this.bannerText,
      pointerLocked: this.pointerLocked,
      hitMarkerActive: hitActive,
      cutsceneProgress,
    });
  }
}
