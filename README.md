# The Last Watchtower

A first-person 3D psychological horror survival game built with React, TypeScript, Three.js / WebGL, and procedural Web Audio synthesis.

## Features
- **3D Pine Forest & Multi-Floor Watchtower**: Instanced wind-swayed forest, rolling wet terrain, mud road network, multi-floor Lookout Station 4 with walkable switchback stairs, Observation Room (Radio, Phone, CCTV Terminal, Bedroom, Kitchen), North Ridge Cabin, Wrecked Pickup, and South Timber Quarantine Gate.
- **Dynamic Weather & Day/Night Cycle**: Storm progression from dusk to midnight to dawn, instanced rain, exponential night fog, thunderstorm lightning flashes, and directional thunder.
- **7-State Enemy AI**: Finite-state machine (`IDLE`, `PATROL`, `INVESTIGATE`, `SEARCH`, `CHASE`, `ATTACK`, `RETREAT`) reacting to footsteps, flashlight, and vehicle headlights.
- **Drivable Ranger Utility Truck**: Enter/exit (`E`), steering (`A/D`), acceleration/reverse (`W/S`), handbrake (`Space`), headlights (`F`), fuel management, and hill-pitch suspension.
- **8 Story Missions & Multiple Endings**: Uncover the fate of Ranger Miller, restore Station 4 power, broadcast the SOS, and either unlock the South Timber Gate to escape or activate the Roof Rescue Beacon to survive until dawn.

## Setup & Run Instructions (Windows PC / Node.js)

1. Install dependencies:
   ```bash
   npm install
   ```
2. Start the development server:
   ```bash
   npm run dev
   ```
   Open `http://localhost:3000` in Chrome, Edge, or Firefox on Windows PC.
3. Build for production:
   ```bash
   npm run build
   ```
   Preview the production bundle:
   ```bash
   npm run preview
   ```

## Controls
- **W / A / S / D**: Move / Steer Truck
- **Mouse**: Look Around (click viewport for Pointer Lock)
- **Shift**: Sprint
- **C / Ctrl**: Crouch
- **Space**: Jump / Truck Handbrake
- **F**: Toggle Duty Flashlight / Truck Headlights
- **E**: Interact / Open Doors / Enter or Exit Vehicle
- **Tab**: Open Inventory & Collected Notes
- **Esc**: Pause Menu
