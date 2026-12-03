export type GraphicsPreset = 'low' | 'medium' | 'high' | 'ultra';

export type GameScreenState = 'menu' | 'playing' | 'paused' | 'ended';

export type EnemyState =
  | 'IDLE'
  | 'PATROL'
  | 'INVESTIGATE'
  | 'SEARCH'
  | 'CHASE'
  | 'ATTACK'
  | 'RETREAT';

export type EndingType = 'escaped_forest' | 'survived_tower' | 'caught_in_dark' | null;

export interface GameSettings {
  graphics: GraphicsPreset;
  mouseSensitivity: number;
  masterVolume: number;
  musicVolume: number;
  ambienceVolume: number;
  effectsVolume: number;
  muted: boolean;
  fov: number;
}

export const DEFAULT_SETTINGS: GameSettings = {
  graphics: 'high',
  mouseSensitivity: 1.0,
  masterVolume: 0.85,
  musicVolume: 0.7,
  ambienceVolume: 0.85,
  effectsVolume: 0.9,
  muted: false,
  fov: 74,
};

export type ItemId =
  | 'flashlight'
  | 'battery'
  | 'medkit'
  | 'canned_food'
  | 'cabin_key'
  | 'fuel_can'
  | 'gate_key'
  | 'breaker_fuse'
  | 'tower_logbook'
  | 'miller_journal'
  | 'frequency_memo';

export interface InventoryItem {
  id: ItemId;
  name: string;
  description: string;
  category: 'gear' | 'consumable' | 'key' | 'document';
  quantity: number;
  usable: boolean;
}

export interface LoreDocument {
  id: string;
  title: string;
  author: string;
  timestamp: string;
  body: string[];
}

export interface MissionStep {
  id: string;
  title: string;
  objective: string;
  hint: string;
}

export interface DialogueMessage {
  id: number;
  speaker: string;
  channel: 'radio' | 'phone' | 'thought' | 'system';
  text: string;
  duration: number;
}

export interface InteractableDef {
  id: string;
  label: string;
  sublabel?: string;
  position: { x: number; y: number; z: number };
  radius: number;
  requiresKey?: ItemId;
  enabled: boolean;
  type:
    | 'door'
    | 'window'
    | 'flashlight_pickup'
    | 'radio'
    | 'phone'
    | 'computer'
    | 'document'
    | 'battery'
    | 'food'
    | 'medkit'
    | 'key'
    | 'fuel'
    | 'cabinet'
    | 'drawer'
    | 'breaker'
    | 'tower_lights'
    | 'vehicle'
    | 'exit_gate'
    | 'beacon';
}

export interface HudSnapshot {
  health: number;
  stamina: number;
  battery: number;
  flashlightOn: boolean;
  flashlightFlickering: boolean;
  isCrouching: boolean;
  isSprinting: boolean;
  inVehicle: boolean;
  vehicleSpeedKmh: number;
  vehicleFuel: number;
  vehicleHeadlights: boolean;
  timeOfNightHours: number; // 18.0 (6 PM) -> 30.0 (6 AM)
  weatherLabel: string;
  powerOutage: boolean;
  radioStatus: string;
  missionIndex: number;
  missionTitle: string;
  missionObjective: string;
  missionHint: string;
  interactPrompt: { id: string; label: string; sublabel?: string } | null;
  activeDialogue: DialogueMessage | null;
  inventory: InventoryItem[];
  discoveredDocs: LoreDocument[];
  enemyAlertLevel: number; // 0..1 proximity / threat tension
  enemyState: EnemyState;
  pointerLocked: boolean;
  cctvOpen: boolean;
  activeDocument: LoreDocument | null;
  inventoryOpen: boolean;
  ending: EndingType;
}

export interface SaveSlotData {
  slotId: string;
  label: string;
  savedAt: string;
  missionIndex: number;
  missionTitle: string;
  timeOfNightHours: number;
  health: number;
  stamina: number;
  battery: number;
  vehicleFuel: number;
  playerPos: { x: number; y: number; z: number };
  playerYaw: number;
  vehiclePos: { x: number; y: number; z: number };
  vehicleYaw: number;
  inVehicle: boolean;
  powerOutage: boolean;
  towerLightsOn: boolean;
  cabinUnlocked: boolean;
  gateUnlocked: boolean;
  flags: Record<string, boolean>;
  inventory: InventoryItem[];
  discoveredDocIds: string[];
}

export const LORE_DOCUMENTS: Record<string, LoreDocument> = {
  tower_logbook: {
    id: 'tower_logbook',
    title: 'Station 4 Night Shift Logbook',
    author: 'Previous Observer: R. Miller',
    timestamp: 'November 28 · 02:14 AM',
    body: [
      'Entry 14 — Third straight night of heavy squalls along Blackridge Timberline.',
      'Something keeps tripping the North Perimeter trail camera around 01:00. Elk do not stand upright on two legs beneath the floodlight.',
      'If the tower breaker trips during a storm, DO NOT descend without the truck high-beams or a full battery. It hates sustained halogen light, and it mimics radio tones to draw observers down the stairs.',
      'I left the spare cabin key in my wrecked pickup down the mud switchback. Keep the steel entrance door latched.',
    ],
  },
  frequency_memo: {
    id: 'frequency_memo',
    title: 'Pinned Dispatch Memo (Freq 104.7)',
    author: 'County Forestry Command',
    timestamp: 'November 29 · 17:40 PM',
    body: [
      'NIGHT OBSERVER BRIEFING — LOOKOUT STATION 4:',
      '1. Check CCTV perimeter feeds via the observation desk terminal before midnight.',
      '2. Tune shortwave radio to 104.7 MHz for Ranger Miller check-ins.',
      '3. South Timber Gate remains padlocked during storm quarantine. Gate Key is stored inside the North Ridge Cabin lockbox.',
      '4. Do not answer unscheduled landline calls after 00:00 if the exterior line is severed.',
    ],
  },
  miller_journal: {
    id: 'miller_journal',
    title: 'Ranger Miller — Torn Field Journal',
    author: 'Ranger D. Miller',
    timestamp: 'November 30 · 03:50 AM',
    body: [
      'My truck stalled by the creek bend. The tires sank in the mud while that tall antlered shape watched from behind the pines.',
      'I made it to the old North Cabin and barred the door, but it paced the porch for two hours breathing like wet bellows.',
      'I hid the South Exit Gate Key and the spare 40A breaker fuse inside the cabin drawer. If anyone relieves me at Station 4: restore the tower beacon to call Forestry Air Rescue, or take the utility truck south through the timber gate.',
      'Whatever you do, never trust the voice on the telephone.',
    ],
  },
};

export const MISSIONS: MissionStep[] = [
  {
    id: 'm1_arrival',
    title: '1. Arrival at the Watchtower',
    objective: 'Climb Lookout Station 4 and collect your Duty Flashlight & Logbook',
    hint: 'Walk up the wooden stairs to the Observation Room and inspect the equipment table.',
  },
  {
    id: 'm2_first_duty',
    title: '2. First Night Duty',
    objective: 'Switch on Tower Lights, check the CCTV Terminal, and answer the Desk Phone',
    hint: 'Inside the Observation Room: flip the Tower Lights switch, use the Computer, then pick up the ringing phone.',
  },
  {
    id: 'm3_radio',
    title: '3. Strange Radio Transmission',
    objective: 'Tune the Radio Station to 104.7 MHz and check the Watchtower Door',
    hint: 'Interact with the Radio Desk, then investigate the knocking outside the Observation Deck door.',
  },
  {
    id: 'm4_missing_ranger',
    title: '4. Missing Forest Ranger',
    objective: 'Drive or hike down the mud road to the wrecked pickup and recover the Cabin Key',
    hint: 'You can enter the Ranger Utility Truck (E) outside the tower base and follow the road southwest.',
  },
  {
    id: 'm5_cabin',
    title: '5. Investigate the Abandoned Cabin',
    objective: 'Unlock the North Ridge Cabin, read Miller’s Journal, and collect the Gate Key & Fuse',
    hint: 'Follow the trail north from the crossroads to the wooden cabin. Search the desk and drawer.',
  },
  {
    id: 'm6_power_outage',
    title: '6. Something Outside the Tower',
    objective: 'Return to Station 4 and restore the Exterior Breaker Box at the tower base',
    hint: 'Power has failed! Keep your flashlight ready and replace the fuse at the tower base breaker box.',
  },
  {
    id: 'm7_survive',
    title: '7. Survive the Final Night',
    objective: 'Climb to the Radio Station to transmit the SOS Distress Signal',
    hint: 'Reach the Observation Room radio desk to broadcast emergency coordinates, or fuel the truck for escape.',
  },
  {
    id: 'm8_escape',
    title: '8. Escape the Forest',
    objective: 'Unlock the South Exit Gate to escape — OR activate the Roof Beacon to hold until Rescue',
    hint: 'Drive or sprint to the South Timber Gate with the Gate Key, or trigger the Watchtower Roof Beacon.',
  },
];
