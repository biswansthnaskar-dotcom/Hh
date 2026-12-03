import React, { useState } from 'react';
import { X, BatteryCharging, HeartPulse, Utensils, Fuel, KeyRound, FileText, Trash2, Video } from 'lucide-react';
import {
  EndingType,
  GameSettings,
  GraphicsPreset,
  HudSnapshot,
  ItemId,
  LoreDocument,
  SaveSlotData,
} from '../game/types';

export const SettingsModal: React.FC<{
  settings: GameSettings;
  onChange: (next: GameSettings) => void;
  onClose: () => void;
}> = ({ settings, onChange, onClose }) => {
  const presets: GraphicsPreset[] = ['low', 'medium', 'high', 'ultra'];

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-4">
      <div className="w-full max-w-lg bg-[#0c1015] border border-zinc-800 rounded p-6 text-zinc-100">
        <div className="flex items-center justify-between pb-4 border-b border-zinc-800">
          <h2 className="font-display text-xl tracking-wide">Settings</h2>
          <button
            onClick={onClose}
            className="p-1.5 text-zinc-400 hover:text-white rounded cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="space-y-5 py-5 text-sm">
          <div>
            <label className="block text-xs text-zinc-400 mb-2">Graphics Quality</label>
            <div className="grid grid-cols-4 gap-2">
              {presets.map((p) => (
                <button
                  key={p}
                  onClick={() => onChange({ ...settings, graphics: p })}
                  className={`py-2 rounded text-xs font-medium capitalize cursor-pointer border ${
                    settings.graphics === p
                      ? 'bg-amber-600 border-amber-500 text-zinc-950'
                      : 'bg-zinc-900 border-zinc-800 text-zinc-300 hover:bg-zinc-800'
                  }`}
                >
                  {p}
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="flex justify-between text-xs text-zinc-400 mb-1.5">
              <span>Mouse Sensitivity</span>
              <span className="font-mono-tabular text-zinc-200">{settings.mouseSensitivity.toFixed(2)}x</span>
            </div>
            <input
              type="range"
              min="0.3"
              max="2.2"
              step="0.05"
              value={settings.mouseSensitivity}
              onChange={(e) => onChange({ ...settings, mouseSensitivity: parseFloat(e.target.value) })}
              className="w-full accent-amber-500"
            />
          </div>

          <div>
            <div className="flex justify-between text-xs text-zinc-400 mb-1.5">
              <span>Field of View (FOV)</span>
              <span className="font-mono-tabular text-zinc-200">{settings.fov}°</span>
            </div>
            <input
              type="range"
              min="60"
              max="95"
              step="1"
              value={settings.fov}
              onChange={(e) => onChange({ ...settings, fov: parseInt(e.target.value, 10) })}
              className="w-full accent-amber-500"
            />
          </div>

          <div className="grid grid-cols-2 gap-4 pt-2 border-t border-zinc-800/80">
            <div>
              <div className="flex justify-between text-xs text-zinc-400 mb-1">
                <span>Master Volume</span>
                <span className="font-mono-tabular">{Math.round(settings.masterVolume * 100)}%</span>
              </div>
              <input
                type="range"
                min="0"
                max="1"
                step="0.05"
                value={settings.masterVolume}
                onChange={(e) => onChange({ ...settings, masterVolume: parseFloat(e.target.value) })}
                className="w-full accent-amber-500"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs text-zinc-400 mb-1">
                <span>Music Drone</span>
                <span className="font-mono-tabular">{Math.round(settings.musicVolume * 100)}%</span>
              </div>
              <input
                type="range"
                min="0"
                max="1"
                step="0.05"
                value={settings.musicVolume}
                onChange={(e) => onChange({ ...settings, musicVolume: parseFloat(e.target.value) })}
                className="w-full accent-amber-500"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs text-zinc-400 mb-1">
                <span>Storm & Forest Ambience</span>
                <span className="font-mono-tabular">{Math.round(settings.ambienceVolume * 100)}%</span>
              </div>
              <input
                type="range"
                min="0"
                max="1"
                step="0.05"
                value={settings.ambienceVolume}
                onChange={(e) => onChange({ ...settings, ambienceVolume: parseFloat(e.target.value) })}
                className="w-full accent-amber-500"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs text-zinc-400 mb-1">
                <span>Effects & Creature Audio</span>
                <span className="font-mono-tabular">{Math.round(settings.effectsVolume * 100)}%</span>
              </div>
              <input
                type="range"
                min="0"
                max="1"
                step="0.05"
                value={settings.effectsVolume}
                onChange={(e) => onChange({ ...settings, effectsVolume: parseFloat(e.target.value) })}
                className="w-full accent-amber-500"
              />
            </div>
          </div>
        </div>

        <div className="flex justify-end pt-3 border-t border-zinc-800">
          <button
            onClick={onClose}
            className="px-5 py-2 bg-amber-600 hover:bg-amber-500 text-zinc-950 font-semibold text-xs rounded cursor-pointer"
          >
            Save & Close
          </button>
        </div>
      </div>
    </div>
  );
};

export const ControlsModal: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const rows = [
    ['W / A / S / D', 'Walk / Steer Ranger Truck'],
    ['Mouse Move', 'Look Around (Pointer Lock)'],
    ['Shift', 'Sprint (consumes stamina, louder footsteps)'],
    ['C or Ctrl', 'Crouch (quieter movement)'],
    ['Space', 'Jump / Truck Handbrake'],
    ['F', 'Toggle Duty Flashlight / Truck Headlights'],
    ['E', 'Interact / Open Doors / Enter or Exit Truck'],
    ['Tab', 'Open Inventory & Collected Notes'],
    ['Esc', 'Pause Menu / Close Active Screen'],
  ];

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-4">
      <div className="w-full max-w-md bg-[#0c1015] border border-zinc-800 rounded p-6 text-zinc-100">
        <div className="flex items-center justify-between pb-3 border-b border-zinc-800">
          <h2 className="font-display text-xl">Controls</h2>
          <button onClick={onClose} className="p-1 text-zinc-400 hover:text-white cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="divide-y divide-zinc-800/70 py-3">
          {rows.map(([k, desc]) => (
            <div key={k} className="flex items-center justify-between py-2.5 text-xs">
              <span className="font-mono-tabular text-amber-400 font-medium">{k}</span>
              <span className="text-zinc-300 text-right">{desc}</span>
            </div>
          ))}
        </div>
        <div className="flex justify-end pt-3">
          <button
            onClick={onClose}
            className="px-4 py-2 bg-zinc-800 hover:bg-zinc-700 text-xs rounded cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};

export const CreditsModal: React.FC<{ onClose: () => void }> = ({ onClose }) => (
  <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-4">
    <div className="w-full max-w-md bg-[#0c1015] border border-zinc-800 rounded p-6 text-zinc-100">
      <div className="flex items-center justify-between pb-3 border-b border-zinc-800">
        <h2 className="font-display text-xl">Credits</h2>
        <button onClick={onClose} className="p-1 text-zinc-400 hover:text-white cursor-pointer">
          <X className="w-5 h-5" />
        </button>
      </div>
      <div className="space-y-3 py-4 text-sm text-zinc-300">
        <p className="font-semibold text-zinc-100">THE LAST WATCHTOWER</p>
        <p className="text-xs text-zinc-400 leading-relaxed">
          An original 3D psychological forest survival experience built with Three.js WebGL,
          React, TypeScript, and procedural Web Audio synthesis.
        </p>
        <div className="pt-2 border-t border-zinc-800/80 text-xs text-zinc-400 space-y-1">
          <div>3D Forest, Watchtower & Vehicle Engineering · Procedural PBR & Instancing</div>
          <div>Dynamic Storm Weather & 7-State Enemy AI · Spatial Web Audio</div>
        </div>
      </div>
      <div className="flex justify-end">
        <button
          onClick={onClose}
          className="px-4 py-2 bg-zinc-800 hover:bg-zinc-700 text-xs rounded cursor-pointer"
        >
          Close
        </button>
      </div>
    </div>
  </div>
);

export const LoadGameModal: React.FC<{
  saves: SaveSlotData[];
  onLoad: (save: SaveSlotData) => void;
  onDelete: (slotId: string) => void;
  onClose: () => void;
}> = ({ saves, onLoad, onDelete, onClose }) => (
  <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-4">
    <div className="w-full max-w-lg bg-[#0c1015] border border-zinc-800 rounded p-6 text-zinc-100">
      <div className="flex items-center justify-between pb-3 border-b border-zinc-800">
        <h2 className="font-display text-xl">Load Shift Checkpoint</h2>
        <button onClick={onClose} className="p-1 text-zinc-400 hover:text-white cursor-pointer">
          <X className="w-5 h-5" />
        </button>
      </div>

      <div className="py-4 space-y-2.5 max-h-80 overflow-y-auto">
        {saves.length === 0 ? (
          <div className="text-sm text-zinc-400 py-8 text-center">
            No saved shifts found. Start a New Game to create an autosave checkpoint.
          </div>
        ) : (
          saves.map((s) => (
            <div
              key={s.slotId}
              className="flex items-center justify-between gap-3 p-3 bg-zinc-900/80 border border-zinc-800 rounded"
            >
              <div className="min-w-0">
                <div className="text-sm font-medium text-zinc-100 truncate">{s.label}</div>
                <div className="text-xs text-zinc-400 font-mono-tabular mt-0.5">
                  {s.missionTitle} · HP {s.health}% · {new Date(s.savedAt).toLocaleString()}
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  onClick={() => onLoad(s)}
                  className="px-3.5 py-1.5 bg-amber-600 hover:bg-amber-500 text-zinc-950 font-semibold text-xs rounded cursor-pointer"
                >
                  Load
                </button>
                <button
                  onClick={() => onDelete(s.slotId)}
                  aria-label="Delete save"
                  className="p-1.5 text-zinc-400 hover:text-red-400 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  </div>
);

export const PauseModal: React.FC<{
  onResume: () => void;
  onManualSave: (slotId: string, label: string) => void;
  onOpenSettings: () => void;
  onOpenControls: () => void;
  onMainMenu: () => void;
}> = ({ onResume, onManualSave, onOpenSettings, onOpenControls, onMainMenu }) => {
  const [savedNotice, setSavedNotice] = useState('');

  const handleSave = (slotId: string, label: string) => {
    onManualSave(slotId, label);
    setSavedNotice(`Saved to ${label}`);
  };

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/75 p-4">
      <div className="w-full max-w-sm bg-[#0c1015] border border-zinc-800 rounded p-6 text-zinc-100">
        <h2 className="font-display text-2xl text-center mb-1">Shift Paused</h2>
        <p className="text-xs text-zinc-400 text-center mb-6">Lookout Station 4</p>

        <div className="space-y-2.5">
          <button
            onClick={onResume}
            className="w-full py-2.5 bg-amber-600 hover:bg-amber-500 text-zinc-950 font-semibold text-sm rounded cursor-pointer"
          >
            Resume Shift
          </button>
          <button
            onClick={() => handleSave('slot_1', 'Manual Save Slot 1')}
            className="w-full py-2.5 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-sm rounded cursor-pointer"
          >
            Save to Slot 1
          </button>
          <button
            onClick={() => handleSave('slot_2', 'Manual Save Slot 2')}
            className="w-full py-2.5 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-sm rounded cursor-pointer"
          >
            Save to Slot 2
          </button>
          <button
            onClick={onOpenSettings}
            className="w-full py-2.5 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-sm rounded cursor-pointer"
          >
            Settings
          </button>
          <button
            onClick={onOpenControls}
            className="w-full py-2.5 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-sm rounded cursor-pointer"
          >
            Controls
          </button>
          <button
            onClick={onMainMenu}
            className="w-full py-2.5 bg-zinc-950 hover:bg-red-950/50 border border-zinc-800 text-zinc-300 hover:text-red-200 text-sm rounded cursor-pointer"
          >
            Return to Main Menu
          </button>
        </div>

        {savedNotice && (
          <p className="mt-4 text-xs text-center text-amber-400 font-mono-tabular">{savedNotice}</p>
        )}
      </div>
    </div>
  );
};

export const InventoryModal: React.FC<{
  hud: HudSnapshot;
  onUseItem: (id: ItemId) => void;
  onReadDoc: (doc: LoreDocument) => void;
  onClose: () => void;
}> = ({ hud, onUseItem, onReadDoc, onClose }) => {
  const iconFor = (id: ItemId) => {
    if (id === 'battery') return <BatteryCharging className="w-4 h-4 text-amber-400" />;
    if (id === 'medkit') return <HeartPulse className="w-4 h-4 text-red-400" />;
    if (id === 'canned_food') return <Utensils className="w-4 h-4 text-zinc-300" />;
    if (id === 'fuel_can') return <Fuel className="w-4 h-4 text-amber-400" />;
    if (id.includes('key') || id === 'breaker_fuse')
      return <KeyRound className="w-4 h-4 text-amber-300" />;
    return <FileText className="w-4 h-4 text-zinc-300" />;
  };

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/75 p-4">
      <div className="w-full max-w-2xl bg-[#0c1015] border border-zinc-800 rounded p-6 text-zinc-100">
        <div className="flex items-center justify-between pb-3 border-b border-zinc-800">
          <div>
            <h2 className="font-display text-xl">Field Pack & Documents</h2>
            <p className="text-xs text-zinc-400 font-mono-tabular mt-0.5">
              Health {hud.health}% · Battery {hud.battery}% · Truck Fuel {hud.vehicleFuel}%
            </p>
          </div>
          <button onClick={onClose} className="p-1.5 text-zinc-400 hover:text-white cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 py-4 max-h-[65vh] overflow-y-auto">
          <div>
            <h3 className="text-xs font-semibold text-zinc-400 mb-2.5">Equipment & Supplies</h3>
            {hud.inventory.length === 0 ? (
              <div className="text-xs text-zinc-500 py-4">
                Your pack is empty. Inspect the Watchtower desk and drawers.
              </div>
            ) : (
              <div className="space-y-2">
                {hud.inventory.map((item) => (
                  <div
                    key={item.id}
                    className="p-3 bg-zinc-900/80 border border-zinc-800 rounded flex items-center justify-between gap-3"
                  >
                    <div className="flex items-start gap-2.5 min-w-0">
                      <div className="mt-0.5 shrink-0">{iconFor(item.id)}</div>
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-zinc-100">
                          {item.name}{' '}
                          <span className="font-mono-tabular text-zinc-400">×{item.quantity}</span>
                        </div>
                        <div className="text-[11px] text-zinc-400 mt-0.5">{item.description}</div>
                      </div>
                    </div>
                    {item.usable && (
                      <button
                        onClick={() => onUseItem(item.id)}
                        className="px-3 py-1.5 bg-amber-600 hover:bg-amber-500 text-zinc-950 font-semibold text-xs rounded shrink-0 cursor-pointer"
                      >
                        Use
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          <div>
            <h3 className="text-xs font-semibold text-zinc-400 mb-2.5">Recovered Logs & Notes</h3>
            {hud.discoveredDocs.length === 0 ? (
              <div className="text-xs text-zinc-500 py-4">
                No documents collected yet.
              </div>
            ) : (
              <div className="space-y-2">
                {hud.discoveredDocs.map((doc) => (
                  <button
                    key={doc.id}
                    onClick={() => onReadDoc(doc)}
                    className="w-full text-left p-3 bg-zinc-900/80 hover:bg-zinc-800 border border-zinc-800 rounded transition-colors cursor-pointer"
                  >
                    <div className="text-xs font-semibold text-amber-300">{doc.title}</div>
                    <div className="text-[11px] text-zinc-400 mt-0.5">
                      {doc.author} · {doc.timestamp}
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export const DocumentModal: React.FC<{ doc: LoreDocument; onClose: () => void }> = ({
  doc,
  onClose,
}) => (
  <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/80 p-4">
    <div className="w-full max-w-lg bg-[#12100d] border border-amber-900/40 rounded p-7 text-zinc-200">
      <div className="flex items-start justify-between gap-4 pb-3 border-b border-zinc-800">
        <div>
          <h2 className="font-display text-xl text-amber-200">{doc.title}</h2>
          <div className="text-xs text-zinc-400 font-mono-tabular mt-1">
            {doc.author} · {doc.timestamp}
          </div>
        </div>
        <button onClick={onClose} className="p-1 text-zinc-400 hover:text-white cursor-pointer">
          <X className="w-5 h-5" />
        </button>
      </div>
      <div className="space-y-3 py-5 text-sm leading-relaxed text-zinc-300">
        {doc.body.map((p, idx) => (
          <p key={idx}>{p}</p>
        ))}
      </div>
      <div className="flex justify-end pt-2">
        <button
          onClick={onClose}
          className="px-5 py-2 bg-amber-600 hover:bg-amber-500 text-zinc-950 font-semibold text-xs rounded cursor-pointer"
        >
          Put Away
        </button>
      </div>
    </div>
  </div>
);

export const CCTVModal: React.FC<{
  hud: HudSnapshot;
  onClose: () => void;
}> = ({ hud, onClose }) => {
  const [cam, setCam] = useState(0);
  const cams = [
    {
      name: 'CAM 01 — North Timberline Trail',
      alert: 'MOTION DETECTED · BIPEDAL SILHOUETTE NEAR RIDGE CABIN',
      desc: 'Dense pine canopy swaying under squall winds. Infrared catches a tall antlered shadow slipping behind trunk line.',
    },
    {
      name: 'CAM 02 — Southwest Mud Switchback',
      alert: 'SIGNAL INTERFERENCE · ABANDONED VEHICLE HAZARD LIGHTS',
      desc: 'Ranger Miller’s stalled pickup sits off the muddy shoulder. Driver door stands open.',
    },
    {
      name: 'CAM 03 — Station 4 Tower Base',
      alert: hud.enemyAlertLevel > 0.3 ? 'PROXIMITY ALERT AT STAIRWELL' : 'PERIMETER CLEAR',
      desc: 'Floodlight illuminates wet mud around the concrete footings and exterior breaker box.',
    },
    {
      name: 'CAM 04 — South Quarantine Gate',
      alert: 'GATE PADLOCKED · COUNTY QUARANTINE ACTIVE',
      desc: 'Heavy steel timber gate closed across the exit road. Rain sheets across the concrete bollards.',
    },
  ];

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/80 p-4">
      <div className="w-full max-w-2xl bg-[#07100e] border border-emerald-900/60 rounded p-6 text-emerald-100 font-mono-tabular">
        <div className="flex items-center justify-between pb-3 border-b border-emerald-900/50">
          <div className="flex items-center gap-2 text-sm">
            <Video className="w-4 h-4 text-emerald-400" />
            <span>BLACKRIDGE FORESTRY CCTV TERMINAL</span>
          </div>
          <button onClick={onClose} className="p-1 text-emerald-300 hover:text-white cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Simulated CRT Feed */}
        <div className="my-4 p-5 bg-[#040907] border border-emerald-800/60 rounded min-h-[210px] flex flex-col justify-between relative overflow-hidden">
          <div className="flex items-center justify-between text-xs text-emerald-400">
            <span>{cams[cam].name}</span>
            <span>IR NIGHT VISION · 24 FPS</span>
          </div>

          <div className="my-6 text-center space-y-2">
            <div className="text-xs text-amber-400">{cams[cam].alert}</div>
            <p className="text-xs text-emerald-200/80 max-w-md mx-auto leading-relaxed">
              {cams[cam].desc}
            </p>
          </div>

          <div className="flex items-center justify-between text-[11px] text-emerald-500">
            <span>STATION 4 UPLINK: ACTIVE</span>
            <span>ENEMY STATE: {hud.enemyState}</span>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {cams.map((c, idx) => (
            <button
              key={c.name}
              onClick={() => setCam(idx)}
              className={`py-2 px-3 rounded text-xs cursor-pointer border ${
                cam === idx
                  ? 'bg-emerald-700 border-emerald-500 text-white'
                  : 'bg-[#0b1613] border-emerald-900/50 text-emerald-300 hover:bg-emerald-950'
              }`}
            >
              CAM 0{idx + 1}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};

export const EndingModal: React.FC<{
  ending: EndingType;
  onRetry: () => void;
  onMainMenu: () => void;
}> = ({ ending, onRetry, onMainMenu }) => {
  const copy =
    ending === 'escaped_forest'
      ? {
          kicker: 'Ending I · Outrun the Dark',
          title: 'Escaped Blackridge Forest',
          body: 'You unlocked the South Timber Quarantine Gate and tore down the county highway as the first pale light broke over the ridge. Behind you, Lookout Station 4 vanished into the storm.',
          accent: 'text-amber-300',
        }
      : ending === 'survived_tower'
        ? {
            kicker: 'Ending II · Hold the Line',
            title: 'Rescued at Dawn',
            body: 'Floodlights blazing and the red roof beacon cutting through the fog, you held Station 4 until Forestry Air Rescue winched you clear of the treeline at 06:00 AM.',
            accent: 'text-emerald-300',
          }
        : {
            kicker: 'Shift Terminated',
            title: 'Lost in the Timberline',
            body: 'The creature overtook you in the dark. Lookout Station 4 stands empty once more, waiting for the next night observer.',
            accent: 'text-red-400',
          };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/85 p-4">
      <div className="w-full max-w-md bg-[#0c1015] border border-zinc-800 rounded p-8 text-center text-zinc-100">
        <div className={`text-xs font-mono-tabular mb-2 ${copy.accent}`}>{copy.kicker}</div>
        <h2 className="font-display text-3xl mb-4">{copy.title}</h2>
        <p className="text-sm text-zinc-300 leading-relaxed mb-8">{copy.body}</p>

        <div className="flex flex-col gap-2.5">
          <button
            onClick={onRetry}
            className="w-full py-2.5 bg-amber-600 hover:bg-amber-500 text-zinc-950 font-semibold text-sm rounded cursor-pointer"
          >
            Start New Shift
          </button>
          <button
            onClick={onMainMenu}
            className="w-full py-2.5 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-sm rounded cursor-pointer"
          >
            Return to Main Menu
          </button>
        </div>
      </div>
    </div>
  );
};
