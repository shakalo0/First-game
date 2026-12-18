import { useCallback, useEffect, useRef, useState } from 'react';
import { GameHud } from './components/GameHud';
import { RustCodeModal } from './components/RustCodeModal';
import { ShopModal } from './components/ShopModal';
import { StatusModals } from './components/StatusModals';
import { TitleOverlay } from './components/TitleOverlay';
import { soundEngine } from './game/audio';
import { GameEngine3D } from './game/engine3d';
import { INITIAL_GOLD, MAX_WAVES, WEAPON_SPECS } from './game/rules';
import type { GameState, HudSnapshot, RunSummary, ShopItemId, WeaponId } from './game/types';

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
  maxWaves: MAX_WAVES,
  kills: 0,
  monstersRemaining: 0,
  bossHpRatio: null,
  bannerText: null,
  pointerLocked: false,
  hitMarkerActive: false,
};

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<GameEngine3D | null>(null);

  const [gameState, setGameState] = useState<GameState>('title');
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [runSummary, setRunSummary] = useState<RunSummary | null>(null);
  const [muted, setMuted] = useState(false);
  const [rustModalOpen, setRustModalOpen] = useState(false);
  const [contextLost, setContextLost] = useState(false);

  const rustModalOpenRef = useRef(false);
  rustModalOpenRef.current = rustModalOpen;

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
      },
      onContextLostChange: (lost) => {
        setContextLost(lost);
      },
    });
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

  const handleStart = useCallback(() => {
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    setRustModalOpen(false);
    engineRef.current?.startNewGame();
    engineRef.current?.focusCanvas();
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

  const handleBuyShopItem = useCallback((item: ShopItemId) => {
    engineRef.current?.buyShopItem(item);
  }, []);

  const handleToggleMute = useCallback(() => {
    const nextMuted = soundEngine.toggleMute();
    setMuted(nextMuted);
  }, []);

  const handleSelectWeapon = useCallback((weapon: WeaponId) => {
    engineRef.current?.selectWeapon(weapon);
    engineRef.current?.focusCanvas();
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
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
        handleStart();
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
          onStart={handleStart}
          onOpenRustCode={() => setRustModalOpen(true)}
        />
      )}

      {/* Active Gameplay HUD */}
      {gameState === 'playing' && (
        <GameHud
          hud={hud}
          muted={muted}
          onToggleMute={handleToggleMute}
          onTogglePause={handleTogglePause}
          onOpenShop={handleOpenShop}
          onRestart={handleStart}
          onSelectWeapon={handleSelectWeapon}
        />
      )}

      {/* Shop Modal */}
      <ShopModal
        open={gameState === 'shop'}
        hud={hud}
        onBuy={handleBuyShopItem}
        onClose={handleResume}
      />

      {/* Pause / Victory / Game Over Modals */}
      <StatusModals
        state={gameState}
        summary={runSummary}
        onResume={handleResume}
        onRestart={handleStart}
        onBackToTitle={handleBackToTitle}
        onOpenRustCode={() => setRustModalOpen(true)}
      />

      {/* Rust macroquad 3D Source Viewer Modal */}
      <RustCodeModal
        open={rustModalOpen}
        onClose={() => setRustModalOpen(false)}
      />
    </main>
  );
}
