import { useCallback, useEffect, useRef, useState } from 'react';
import { GameHud } from './components/GameHud';
import { IntroCutsceneOverlay } from './components/IntroCutsceneOverlay';
import { RustCodeModal } from './components/RustCodeModal';
import { SettingsModal } from './components/SettingsModal';
import { ShopModal } from './components/ShopModal';
import { StatusModals } from './components/StatusModals';
import { TitleOverlay } from './components/TitleOverlay';
import { GameEngine3D } from './game/engine3d';
import { DEFAULT_SETTINGS, INITIAL_GOLD, MAX_WAVES, WEAPON_SPECS } from './game/rules';
import type {
  GameSettings,
  GameState,
  HudSnapshot,
  RunSummary,
  SavedRunState,
  ShopItemId,
  WeaponId,
} from './game/types';

const SETTINGS_STORAGE_KEY = 'iron_bastion_fps_settings_v1';

function loadSettings(): GameSettings {
  try {
    const raw = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<GameSettings>;
    return {
      sensitivity:
        typeof parsed.sensitivity === 'number'
          ? Math.max(0.4, Math.min(2.2, parsed.sensitivity))
          : DEFAULT_SETTINGS.sensitivity,
      fov:
        typeof parsed.fov === 'number'
          ? Math.max(60, Math.min(90, Math.round(parsed.fov)))
          : DEFAULT_SETTINGS.fov,
      volume:
        typeof parsed.volume === 'number'
          ? Math.max(0, Math.min(1, parsed.volume))
          : DEFAULT_SETTINGS.volume,
      muted: typeof parsed.muted === 'boolean' ? parsed.muted : DEFAULT_SETTINGS.muted,
      crosshairColor: parsed.crosshairColor ?? DEFAULT_SETTINGS.crosshairColor,
    };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

function saveSettings(settings: GameSettings): void {
  try {
    window.localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage errors
  }
}

const INITIAL_HUD: HudSnapshot = {
  state: 'title',
  playerHp: 100,
  playerMaxHp: 100,
  towerHp: 100,
  towerMaxHp: 100,
  towerDefenseLevel: 1,
  towerArmorPct: 0,
  gold: INITIAL_GOLD,
  activeWeapon: 'knife',
  unlockedWeapons: ['knife'],
  weaponLevels: {
    knife: 1,
    pistol: 1,
    rifle: 1,
  },
  ammo: 0,
  reserveAmmo: 0,
  magSize: WEAPON_SPECS.knife.magSize,
  weaponAmmonMap: {
    knife: { mag: 0, reserve: 0 },
    pistol: { mag: WEAPON_SPECS.pistol.magSize, reserve: WEAPON_SPECS.pistol.initialReserve },
    rifle: { mag: WEAPON_SPECS.rifle.magSize, reserve: WEAPON_SPECS.rifle.initialReserve },
  },
  reloading: false,
  reloadProgress: 1,
  outOfAmmo: false,
  score: 0,
  bestScore: 0,
  wave: 1,
  nextWave: 2,
  wavePhase: 'combat',
  prepTimer: 0,
  earlyStartBonus: 0,
  maxWaves: MAX_WAVES,
  kills: 0,
  monstersRemaining: 0,
  bossHpRatio: null,
  bannerText: null,
  pointerLocked: false,
  hitMarkerActive: false,
  cutsceneProgress: 0,
};

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<GameEngine3D | null>(null);

  const [gameState, setGameState] = useState<GameState>('title');
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [runSummary, setRunSummary] = useState<RunSummary | null>(null);
  const [settings, setSettings] = useState<GameSettings>(() => loadSettings());
  const [savedRun, setSavedRun] = useState<SavedRunState | null>(() =>
    typeof window !== 'undefined' ? GameEngine3D.loadSavedRun() : null,
  );
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [rustModalOpen, setRustModalOpen] = useState(false);
  const [contextLost, setContextLost] = useState(false);

  const rustModalOpenRef = useRef(false);
  rustModalOpenRef.current = rustModalOpen;

  const settingsOpenRef = useRef(false);
  settingsOpenRef.current = settingsOpen;

  const gameStateRef = useRef<GameState>('title');
  gameStateRef.current = gameState;

  useEffect(() => {
    const mountEl = mountRef.current;
    if (!mountEl) return;

    const engine = new GameEngine3D(mountEl, {
      onHudUpdate: (snapshot) => {
        setHud(snapshot);
      },
      onStateChange: (nextState, summary) => {
        setGameState(nextState);
        setRunSummary(summary);
        if (nextState === 'title' || nextState === 'gameover') {
          setSavedRun(GameEngine3D.loadSavedRun());
        }
      },
      onContextLostChange: (lost) => {
        setContextLost(lost);
      },
    });
    engine.applySettings(loadSettings());
    engineRef.current = engine;
    engine.startLoop();

    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      engine.startNewGame();
    }

    return () => {
      engine.destroy();
      engineRef.current = null;
    };
  }, []);

  const handleSettingsChange = useCallback((next: GameSettings) => {
    setSettings(next);
    saveSettings(next);
    engineRef.current?.applySettings(next);
  }, []);

  const handleStart = useCallback((withCutscene = false) => {
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    setRustModalOpen(false);
    setSettingsOpen(false);
    engineRef.current?.startNewGame({ withCutscene });
    setSavedRun(GameEngine3D.loadSavedRun());
    engineRef.current?.focusCanvas();
  }, []);

  const handleNewGameFromTitle = useCallback(() => {
    handleStart(true);
  }, [handleStart]);

  const handleRestart = useCallback(() => {
    handleStart(false);
  }, [handleStart]);

  const handleSkipCutscene = useCallback(() => {
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    engineRef.current?.skipCutscene();
    engineRef.current?.focusCanvas();
  }, []);

  const handleContinue = useCallback(() => {
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    setRustModalOpen(false);
    setSettingsOpen(false);
    const ok = engineRef.current?.continueSavedGame();
    if (ok) {
      engineRef.current?.focusCanvas();
    } else {
      setSavedRun(null);
    }
  }, []);

  const handleResume = useCallback(() => {
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    engineRef.current?.setState('playing');
    engineRef.current?.focusCanvas();
  }, []);

  const handleBackToTitle = useCallback(() => {
    engineRef.current?.setState('title');
    setSavedRun(GameEngine3D.loadSavedRun());
  }, []);

  const handleTogglePause = useCallback(() => {
    engineRef.current?.togglePause();
  }, []);

  const handleOpenShop = useCallback(() => {
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    engineRef.current?.setState('shop');
  }, []);

  const handleStartNextWaveEarly = useCallback(() => {
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    engineRef.current?.startNextWaveEarly();
    engineRef.current?.focusCanvas();
  }, []);

  const handleBuyShopItem = useCallback((item: ShopItemId) => {
    engineRef.current?.buyShopItem(item);
    setSavedRun(GameEngine3D.loadSavedRun());
  }, []);

  const handleToggleMute = useCallback(() => {
    setSettings((prev) => {
      const next = { ...prev, muted: !prev.muted };
      saveSettings(next);
      engineRef.current?.applySettings(next);
      return next;
    });
  }, []);

  const handleSelectWeapon = useCallback((weapon: WeaponId) => {
    engineRef.current?.selectWeapon(weapon);
    engineRef.current?.focusCanvas();
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (settingsOpenRef.current) {
        if (e.code === 'Escape') {
          setSettingsOpen(false);
        }
        return;
      }
      if (rustModalOpenRef.current) {
        if (e.code === 'Escape') {
          setRustModalOpen(false);
        }
        return;
      }

      if (e.code === 'KeyM') {
        handleToggleMute();
        return;
      }

      if (
        (gameStateRef.current === 'title' || gameStateRef.current === 'gameover') &&
        (e.code === 'Enter' || e.code === 'Space')
      ) {
        const activeEl = document.activeElement;
        if (
          activeEl instanceof HTMLButtonElement &&
          activeEl.dataset.start !== 'true'
        ) {
          return;
        }
        e.preventDefault();
        handleStart(gameStateRef.current === 'title');
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleStart, handleToggleMute]);

  return (
    <main className="relative h-screen w-screen overflow-hidden bg-[#10141D]">
      {/* Isolated WebGL 3D Canvas Mount */}
      <div ref={mountRef} className="absolute inset-0 cursor-crosshair" />

      {contextLost && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#10141D]/95 p-6 text-center">
          <div className="max-w-sm rounded-lg border border-[#384152] bg-[#181C23] p-6">
            <h2 className="font-display text-lg font-bold text-[#F1EDE4]">
              Контекст WebGL приостановлен
            </h2>
            <p className="mt-2 text-sm text-[#9BA3B4]">
              Восстановление 3D-рендерера... Обновите страницу, если изображение не появится.
            </p>
          </div>
        </div>
      )}

      {/* Title Screen */}
      {gameState === 'title' && (
        <TitleOverlay
          bestScore={hud.bestScore}
          savedRun={savedRun}
          onNewGame={handleNewGameFromTitle}
          onContinue={handleContinue}
          onOpenSettings={() => setSettingsOpen(true)}
          onOpenRustCode={() => setRustModalOpen(true)}
        />
      )}

      {/* Opening Cinematic Cutscene */}
      {gameState === 'cutscene' && (
        <IntroCutsceneOverlay
          progress={hud.cutsceneProgress}
          onSkip={handleSkipCutscene}
        />
      )}

      {/* Active Gameplay HUD */}
      {gameState === 'playing' && (
        <GameHud
          hud={hud}
          muted={settings.muted}
          crosshairColor={settings.crosshairColor}
          onToggleMute={handleToggleMute}
          onTogglePause={handleTogglePause}
          onOpenShop={handleOpenShop}
          onStartNextWaveEarly={handleStartNextWaveEarly}
          onRestart={handleRestart}
          onSelectWeapon={handleSelectWeapon}
        />
      )}

      {/* Modern Armory Shop Modal */}
      <ShopModal
        open={gameState === 'shop'}
        hud={hud}
        onBuy={handleBuyShopItem}
        onStartNextWave={handleStartNextWaveEarly}
        onClose={handleResume}
      />

      {/* Pause / Victory / Game Over Modals */}
      <StatusModals
        state={gameState}
        summary={runSummary}
        onResume={handleResume}
        onRestart={handleRestart}
        onOpenSettings={() => setSettingsOpen(true)}
        onBackToTitle={handleBackToTitle}
        onOpenRustCode={() => setRustModalOpen(true)}
      />

      {/* Settings Modal */}
      <SettingsModal
        open={settingsOpen}
        settings={settings}
        onChange={handleSettingsChange}
        onClose={() => setSettingsOpen(false)}
      />

      {/* Rust macroquad 3D Source Viewer Modal */}
      <RustCodeModal
        open={rustModalOpen}
        onClose={() => setRustModalOpen(false)}
      />
    </main>
  );
}
