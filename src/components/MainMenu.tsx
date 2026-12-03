import React from 'react';
import { SaveSlotData } from '../game/types';

interface MainMenuProps {
  latestSave: SaveSlotData | null;
  onNewGame: () => void;
  onContinue: () => void;
  onOpenLoad: () => void;
  onOpenSettings: () => void;
  onOpenControls: () => void;
  onOpenCredits: () => void;
  onExit: () => void;
  exitNotice: boolean;
}

export const MainMenu: React.FC<MainMenuProps> = ({
  latestSave,
  onNewGame,
  onContinue,
  onOpenLoad,
  onOpenSettings,
  onOpenControls,
  onOpenCredits,
  onExit,
  exitNotice,
}) => {
  return (
    <div className="fixed inset-0 z-20 flex flex-col justify-between p-8 md:p-12 pointer-events-none">
      {/* Measured contrast scrim on left flank keeping live 3D Watchtower open on right */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'linear-gradient(95deg, rgba(7,9,11,0.92) 0%, rgba(7,9,11,0.68) 42%, rgba(7,9,11,0.18) 100%)',
        }}
      />

      {/* Top Metadata Kicker */}
      <div className="relative z-10 flex items-center justify-between text-xs tracking-wider text-zinc-400">
        <div className="flex items-center gap-3">
          <span>Blackridge National Forest</span>
          <span aria-hidden="true">·</span>
          <span>Lookout Station 4</span>
          <span aria-hidden="true">·</span>
          <span>Night Shift Protocol</span>
        </div>
      </div>

      {/* Main Left Editorial Lockup & Menu */}
      <div className="relative z-10 max-w-lg my-auto pointer-events-auto">
        {/* Bespoke inline SVG Title Lockup */}
        <div className="mb-6">
          <svg
            viewBox="0 0 520 120"
            className="w-full max-w-[460px] h-auto"
            aria-label="The Last Watchtower"
          >
            <g fill="none" stroke="#d4a359" strokeWidth="1.2" opacity="0.75">
              <path d="M18 82 L26 24 L38 24 L46 82" />
              <line x1="20" y1="62" x2="44" y2="62" />
              <line x1="23" y1="42" x2="41" y2="42" />
              <rect x="21" y="13" width="22" height="11" />
              <polygon points="18,13 32,4 46,13" />
              <line x1="4" y1="90" x2="60" y2="90" strokeOpacity="0.4" />
            </g>
            <text
              x="76"
              y="38"
              fill="#a1a1aa"
              fontFamily="Plus Jakarta Sans, sans-serif"
              fontSize="12"
              letterSpacing="5"
            >
              PSYCHOLOGICAL SURVIVAL HORROR
            </text>
            <text
              x="74"
              y="76"
              fill="#f4f4f5"
              fontFamily="Cinzel, Georgia, serif"
              fontSize="36"
              fontWeight="700"
              letterSpacing="2"
            >
              THE LAST WATCHTOWER
            </text>
            <line x1="76" y1="90" x2="310" y2="90" stroke="#d4a359" strokeOpacity="0.45" strokeWidth="1" />
          </svg>
        </div>

        <p className="text-sm leading-relaxed text-zinc-300/90 mb-8 max-w-md">
          Assigned as the sole night observer at Station 4, a violent squall cuts the county lines.
          Answer the transmissions, patrol the timber roads, and survive until dawn.
        </p>

        {/* Menu Buttons */}
        <nav className="flex flex-col items-start gap-2.5">
          {latestSave && (
            <button
              onClick={onContinue}
              className="group flex items-center justify-between w-72 px-5 py-3 text-left bg-amber-600/90 hover:bg-amber-500 text-zinc-950 font-semibold text-sm tracking-wide rounded transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <span>Continue Shift</span>
              <span className="text-xs font-mono-tabular opacity-80">
                M{latestSave.missionIndex + 1}
              </span>
            </button>
          )}

          <button
            onClick={onNewGame}
            className={`w-72 px-5 py-3 text-left text-sm font-semibold tracking-wide rounded transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              latestSave
                ? 'bg-zinc-900/90 hover:bg-zinc-800 text-zinc-100 border border-zinc-700/80'
                : 'bg-amber-600/90 hover:bg-amber-500 text-zinc-950'
            }`}
          >
            New Game
          </button>

          <button
            onClick={onOpenLoad}
            className="w-72 px-5 py-2.5 text-left text-sm text-zinc-300 hover:text-white hover:bg-zinc-900/80 rounded transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            Load Game
          </button>

          <button
            onClick={onOpenSettings}
            className="w-72 px-5 py-2.5 text-left text-sm text-zinc-300 hover:text-white hover:bg-zinc-900/80 rounded transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            Settings
          </button>

          <button
            onClick={onOpenControls}
            className="w-72 px-5 py-2.5 text-left text-sm text-zinc-300 hover:text-white hover:bg-zinc-900/80 rounded transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            Controls
          </button>

          <button
            onClick={onOpenCredits}
            className="w-72 px-5 py-2.5 text-left text-sm text-zinc-300 hover:text-white hover:bg-zinc-900/80 rounded transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            Credits
          </button>

          <button
            onClick={onExit}
            className="w-72 px-5 py-2.5 text-left text-sm text-zinc-400 hover:text-red-300 hover:bg-zinc-900/80 rounded transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            Exit
          </button>
        </nav>

        {exitNotice && (
          <p className="mt-4 text-xs text-amber-400/90">
            Session standby — close this browser tab to quit, or choose New Game to begin your shift.
          </p>
        )}
      </div>

      {/* Single flat control-hint footer line */}
      <div className="relative z-10 flex items-center justify-between text-xs text-zinc-400 font-mono-tabular">
        <span>
          WASD Move · Mouse Look · Shift Sprint · C Crouch · Space Jump · F Flashlight · E Interact · Tab Inventory · Esc Pause
        </span>
        <span className="hidden md:inline text-zinc-500">Press Enter or Click New Game</span>
      </div>
    </div>
  );
};
