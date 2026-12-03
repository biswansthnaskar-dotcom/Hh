import { useEffect, useRef, useState } from 'react';
import { GameUI } from './components/GameUI';
import { MainMenu } from './components/MainMenu';
import {
  CCTVModal,
  ControlsModal,
  CreditsModal,
  DocumentModal,
  EndingModal,
  InventoryModal,
  LoadGameModal,
  PauseModal,
  SettingsModal,
} from './components/Modals';
import { GameEngine } from './game/GameEngine';
import { SaveSystem } from './game/SaveSystem';
import {
  GameScreenState,
  GameSettings,
  HudSnapshot,
  ItemId,
  MISSIONS,
  SaveSlotData,
} from './game/types';

const INITIAL_HUD: HudSnapshot = {
  health: 100,
  stamina: 100,
  battery: 100,
  flashlightOn: false,
  flashlightFlickering: false,
  isCrouching: false,
  isSprinting: false,
  inVehicle: false,
  vehicleSpeedKmh: 0,
  vehicleFuel: 74,
  vehicleHeadlights: true,
  timeOfNightHours: 18.5,
  weatherLabel: 'Heavy Squall',
  powerOutage: false,
  radioStatus: 'Standby · 101.3 MHz',
  missionIndex: 0,
  missionTitle: MISSIONS[0].title,
  missionObjective: MISSIONS[0].objective,
  missionHint: MISSIONS[0].hint,
  interactPrompt: null,
  activeDialogue: null,
  inventory: [],
  discoveredDocs: [],
  enemyAlertLevel: 0,
  enemyState: 'PATROL',
  pointerLocked: false,
  cctvOpen: false,
  activeDocument: null,
  inventoryOpen: false,
  ending: null,
};

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);

  const [screenState, setScreenState] = useState<GameScreenState>('menu');
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [settings, setSettings] = useState<GameSettings>(() => SaveSystem.loadSettings());
  const [saves, setSaves] = useState<SaveSlotData[]>(() => SaveSystem.listSaves());
  const [contextLost, setContextLost] = useState(false);

  const [menuModal, setMenuModal] = useState<'none' | 'load' | 'settings' | 'controls' | 'credits'>(
    'none',
  );
  const [exitNotice, setExitNotice] = useState(false);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const engine = new GameEngine(container, settings, {
      onHudUpdate: (snapshot) => setHud(snapshot),
      onScreenStateChange: (nextState) => {
        setScreenState(nextState);
        setSaves(SaveSystem.listSaves());
      },
    });
    engineRef.current = engine;

    const canvas = container.querySelector('canvas');
    const handleLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const handleRestored = () => {
      setContextLost(false);
    };
    canvas?.addEventListener('webglcontextlost', handleLost);
    canvas?.addEventListener('webglcontextrestored', handleRestored);

    return () => {
      canvas?.removeEventListener('webglcontextlost', handleLost);
      canvas?.removeEventListener('webglcontextrestored', handleRestored);
      engine.dispose();
      engineRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Enter key starts/continues on Title Screen
  useEffect(() => {
    if (screenState !== 'menu' || menuModal !== 'none') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Enter') {
        engineRef.current?.startNewGame();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [screenState, menuModal]);

  const handleSettingsChange = (next: GameSettings) => {
    setSettings(next);
    SaveSystem.saveSettings(next);
    engineRef.current?.applySettings(next);
  };

  const handleToggleMute = () => {
    handleSettingsChange({ ...settings, muted: !settings.muted });
  };

  const handleNewGame = () => {
    setExitNotice(false);
    setMenuModal('none');
    engineRef.current?.startNewGame();
  };

  const handleContinue = () => {
    const latest = SaveSystem.getLatestSave();
    if (latest) {
      setMenuModal('none');
      engineRef.current?.loadFromSave(latest);
    }
  };

  const handleLoadSave = (save: SaveSlotData) => {
    setMenuModal('none');
    engineRef.current?.loadFromSave(save);
  };

  const handleDeleteSave = (slotId: string) => {
    SaveSystem.deleteSave(slotId);
    setSaves(SaveSystem.listSaves());
  };

  const handleManualSave = (slotId: string, label: string) => {
    engineRef.current?.saveToSlot(slotId, label);
    setSaves(SaveSystem.listSaves());
  };

  const handleUseItem = (itemId: ItemId) => {
    engineRef.current?.useInventoryItem(itemId);
  };

  const latestSave = saves.length > 0 ? saves[0] : null;

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[#07090b]">
      {/* Isolated WebGL Viewport Container */}
      <div ref={mountRef} className="absolute inset-0 w-full h-full" />

      {contextLost && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#07090b] text-zinc-200 p-6 text-center">
          <div>
            <h2 className="font-display text-2xl mb-2">WebGL Context Suspended</h2>
            <p className="text-sm text-zinc-400">
              Restoring 3D graphics pipeline...
            </p>
          </div>
        </div>
      )}

      {screenState === 'menu' && (
        <MainMenu
          latestSave={latestSave}
          onNewGame={handleNewGame}
          onContinue={handleContinue}
          onOpenLoad={() => {
            setSaves(SaveSystem.listSaves());
            setMenuModal('load');
          }}
          onOpenSettings={() => setMenuModal('settings')}
          onOpenControls={() => setMenuModal('controls')}
          onOpenCredits={() => setMenuModal('credits')}
          onExit={() => setExitNotice(true)}
          exitNotice={exitNotice}
        />
      )}

      {screenState === 'playing' && (
        <GameUI
          hud={hud}
          muted={settings.muted}
          onToggleMute={handleToggleMute}
          onPause={() => engineRef.current?.pauseGame()}
          onRequestLock={() => engineRef.current?.requestPointerLock()}
        />
      )}

      {screenState === 'playing' && hud.inventoryOpen && (
        <InventoryModal
          hud={hud}
          onUseItem={handleUseItem}
          onReadDoc={(doc) => engineRef.current?.openDocument(doc)}
          onClose={() => engineRef.current?.closeSubModals()}
        />
      )}

      {screenState === 'playing' && hud.activeDocument && (
        <DocumentModal
          doc={hud.activeDocument}
          onClose={() => engineRef.current?.closeSubModals()}
        />
      )}

      {screenState === 'playing' && hud.cctvOpen && (
        <CCTVModal hud={hud} onClose={() => engineRef.current?.closeSubModals()} />
      )}

      {screenState === 'paused' && (
        <PauseModal
          onResume={() => engineRef.current?.resumeGame()}
          onManualSave={handleManualSave}
          onOpenSettings={() => setMenuModal('settings')}
          onOpenControls={() => setMenuModal('controls')}
          onMainMenu={() => {
            setMenuModal('none');
            engineRef.current?.returnToMenu();
          }}
        />
      )}

      {screenState === 'ended' && (
        <EndingModal
          ending={hud.ending}
          onRetry={handleNewGame}
          onMainMenu={() => engineRef.current?.returnToMenu()}
        />
      )}

      {menuModal === 'load' && (
        <LoadGameModal
          saves={saves}
          onLoad={handleLoadSave}
          onDelete={handleDeleteSave}
          onClose={() => setMenuModal('none')}
        />
      )}

      {menuModal === 'settings' && (
        <SettingsModal
          settings={settings}
          onChange={handleSettingsChange}
          onClose={() => setMenuModal('none')}
        />
      )}

      {menuModal === 'controls' && (
        <ControlsModal onClose={() => setMenuModal('none')} />
      )}

      {menuModal === 'credits' && (
        <CreditsModal onClose={() => setMenuModal('none')} />
      )}
    </div>
  );
}
