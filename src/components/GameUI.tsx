import React from 'react';
import { Volume2, VolumeX, Pause, Flashlight, Radio, Gauge, Fuel, Heart } from 'lucide-react';
import { HudSnapshot } from '../game/types';

interface GameUIProps {
  hud: HudSnapshot;
  muted: boolean;
  onToggleMute: () => void;
  onPause: () => void;
  onRequestLock: () => void;
}

function formatNightTime(hours: number): string {
  const h24 = Math.floor(hours) % 24;
  const mins = Math.floor((hours - Math.floor(hours)) * 60);
  const hh = String(h24).padStart(2, '0');
  const mm = String(mins).padStart(2, '0');
  return `${hh}:${mm}`;
}

export const GameUI: React.FC<GameUIProps> = ({
  hud,
  muted,
  onToggleMute,
  onPause,
  onRequestLock,
}) => {
  const modalOpen = hud.cctvOpen || hud.inventoryOpen || !!hud.activeDocument;

  return (
    <div className="fixed inset-0 z-10 pointer-events-none flex flex-col justify-between p-5">
      {/* Subtle horror threat peripheral vignette (never blocks center playfield) */}
      {hud.enemyAlertLevel > 0.25 && (
        <div
          className="fixed inset-0 pointer-events-none transition-opacity duration-300"
          style={{
            opacity: Math.min(0.68, (hud.enemyAlertLevel - 0.25) * 0.9),
            background:
              'radial-gradient(circle at center, transparent 52%, rgba(120, 12, 12, 0.55) 100%)',
          }}
        />
      )}

      {/* Top Row: Objective Tracker (Left) + Radio & Utility Actions (Right) */}
      <div className="relative z-10 flex items-start justify-between gap-6">
        <div className="max-w-md bg-[#0a0d11]/82 border border-zinc-800/80 rounded px-4 py-3">
          <div className="flex items-center gap-2.5 text-xs text-zinc-400 font-mono-tabular mb-1">
            <span>{formatNightTime(hud.timeOfNightHours)}</span>
            <span aria-hidden="true">·</span>
            <span>{hud.weatherLabel}</span>
            {hud.powerOutage && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-red-400">Power Offline</span>
              </>
            )}
          </div>
          <div className="text-sm font-semibold text-amber-400/95 tracking-wide">
            {hud.missionTitle}
          </div>
          <div className="text-sm text-zinc-100 mt-0.5 leading-snug">
            {hud.missionObjective}
          </div>
          <div className="text-xs text-zinc-400 mt-1">{hud.missionHint}</div>
        </div>

        <div className="flex items-center gap-2.5 pointer-events-auto">
          <div className="hidden sm:flex items-center gap-2 bg-[#0a0d11]/82 border border-zinc-800/80 rounded px-3 py-2 text-xs text-zinc-300 font-mono-tabular">
            <Radio className="w-3.5 h-3.5 text-amber-400" />
            <span>{hud.radioStatus}</span>
          </div>
          <button
            onClick={onToggleMute}
            aria-label={muted ? 'Unmute audio' : 'Mute audio'}
            className="p-2.5 bg-[#0a0d11]/85 hover:bg-zinc-800 border border-zinc-800 rounded text-zinc-300 hover:text-white transition-colors cursor-pointer"
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
          <button
            onClick={onPause}
            aria-label="Pause game"
            className="p-2.5 bg-[#0a0d11]/85 hover:bg-zinc-800 border border-zinc-800 rounded text-zinc-300 hover:text-white transition-colors cursor-pointer"
          >
            <Pause className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Center Reticle, Interaction Prompt, and Pointer Lock Prompt */}
      <div className="relative z-10 flex flex-col items-center justify-center my-auto">
        {!hud.pointerLocked && !modalOpen && (
          <button
            onClick={onRequestLock}
            className="pointer-events-auto mb-5 px-5 py-2.5 bg-[#0a0d11]/90 hover:bg-zinc-800 border border-amber-500/45 text-zinc-100 text-xs tracking-wide rounded transition-colors cursor-pointer"
          >
            Click Viewport to Lock Mouse & Look Around
          </button>
        )}

        {/* Minimal Crosshair */}
        {!hud.inVehicle && !modalOpen && (
          <div className="w-1.5 h-1.5 rounded-full bg-zinc-200/75" />
        )}

        {/* Interaction Prompt */}
        {hud.interactPrompt && !modalOpen && (
          <div className="mt-5 px-4 py-2 bg-[#0a0d11]/90 border border-zinc-700/80 rounded text-center">
            <div className="text-xs font-semibold text-zinc-100">
              {hud.interactPrompt.label}
            </div>
            {hud.interactPrompt.sublabel && (
              <div className="text-[11px] text-amber-400 font-mono-tabular mt-0.5">
                {hud.interactPrompt.sublabel}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Bottom Row: Vitals / Vehicle Telemetry (Left) + Dialogue Subtitles (Center) */}
      <div className="relative z-10 flex items-end justify-between gap-4">
        {/* Vitals or Vehicle Cluster */}
        {hud.inVehicle ? (
          <div className="bg-[#0a0d11]/85 border border-zinc-800/80 rounded px-4 py-3 flex items-center gap-5 font-mono-tabular text-xs">
            <div className="flex items-center gap-2">
              <Gauge className="w-4 h-4 text-amber-400" />
              <span className="text-zinc-400">SPD</span>
              <span className="text-zinc-100 font-medium">{hud.vehicleSpeedKmh} km/h</span>
            </div>
            <div className="flex items-center gap-2">
              <Fuel className="w-4 h-4 text-zinc-400" />
              <span className="text-zinc-400">FUEL</span>
              <span className={hud.vehicleFuel < 20 ? 'text-red-400' : 'text-zinc-100'}>
                {hud.vehicleFuel}%
              </span>
            </div>
            <div className="text-zinc-400">
              Lights: <span className="text-zinc-200">{hud.vehicleHeadlights ? 'ON [F]' : 'OFF [F]'}</span>
            </div>
          </div>
        ) : (
          <div className="bg-[#0a0d11]/85 border border-zinc-800/80 rounded px-4 py-3 flex flex-col gap-2 w-60 font-mono-tabular text-xs">
            <div className="flex items-center justify-between gap-3">
              <span className="flex items-center gap-1.5 text-zinc-300">
                <Heart className="w-3.5 h-3.5 text-red-400" />
                Health
              </span>
              <span className={hud.health < 35 ? 'text-red-400' : 'text-zinc-100'}>
                {hud.health}%
              </span>
            </div>
            <div className="h-1 bg-zinc-800 rounded overflow-hidden">
              <div
                className="h-full bg-red-500/85 transition-all duration-150"
                style={{ width: `${hud.health}%` }}
              />
            </div>

            <div className="flex items-center justify-between gap-3 mt-0.5">
              <span className="text-zinc-400">Stamina</span>
              <span className="text-zinc-200">{hud.stamina}%</span>
            </div>
            <div className="h-1 bg-zinc-800 rounded overflow-hidden">
              <div
                className="h-full bg-zinc-300/85 transition-all duration-150"
                style={{ width: `${hud.stamina}%` }}
              />
            </div>

            <div className="flex items-center justify-between gap-3 mt-0.5">
              <span className="flex items-center gap-1.5 text-zinc-400">
                <Flashlight className="w-3.5 h-3.5 text-amber-400" />
                {hud.flashlightOn ? 'Torch ON' : 'Torch OFF'}
              </span>
              <span className={hud.battery < 20 ? 'text-amber-400' : 'text-zinc-200'}>
                {hud.battery}%
              </span>
            </div>
          </div>
        )}

        {/* Active Dialogue / Radio / Phone Transcript */}
        {hud.activeDialogue && (
          <div className="max-w-xl mx-auto bg-[#090c10]/92 border border-zinc-700/80 rounded px-5 py-3 text-center">
            <div className="text-[11px] font-mono-tabular text-amber-400 mb-1">
              {hud.activeDialogue.speaker}
            </div>
            <div className="text-sm text-zinc-100 leading-relaxed">
              {hud.activeDialogue.text}
            </div>
          </div>
        )}

        {/* Right corner quick key hint */}
        <div className="hidden lg:block text-xs text-zinc-400 font-mono-tabular bg-[#0a0d11]/75 border border-zinc-800/70 rounded px-3 py-2">
          [Tab] Inventory · [F] {hud.inVehicle ? 'Headlights' : 'Flashlight'} · [Esc] Pause
        </div>
      </div>
    </div>
  );
};
