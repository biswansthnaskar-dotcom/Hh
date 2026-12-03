import * as THREE from 'three';
import { InteractableDef } from './types';

export class InteractionSystem {
  public items: InteractableDef[] = [];

  constructor() {
    this.reset();
  }

  public reset(): void {
    this.items = [
      // Watchtower Observation Room (deckY = 9.0)
      {
        id: 'tower_door',
        label: 'Watchtower Door',
        sublabel: 'Open / Close [E]',
        position: { x: 0, y: 10.2, z: 3.4 },
        radius: 2.5,
        enabled: true,
        type: 'door',
      },
      {
        id: 'tower_lights',
        label: 'Tower Lights Switch',
        sublabel: 'Toggle Lights [E]',
        position: { x: 1.15, y: 10.35, z: 3.1 },
        radius: 2.2,
        enabled: true,
        type: 'tower_lights',
      },
      {
        id: 'flashlight_pickup',
        label: 'Duty Flashlight & Logbook',
        sublabel: 'Pick Up Equipment [E]',
        position: { x: 2.35, y: 9.9, z: 0.85 },
        radius: 2.3,
        enabled: true,
        type: 'flashlight_pickup',
      },
      {
        id: 'tower_food',
        label: 'Emergency Rations',
        sublabel: 'Take Food [E]',
        position: { x: 2.45, y: 9.9, z: 1.65 },
        radius: 2.2,
        enabled: true,
        type: 'food',
      },
      {
        id: 'tower_nightstand',
        label: 'Bedroom Drawer',
        sublabel: 'Search Drawer [E]',
        position: { x: -2.4, y: 9.7, z: -0.3 },
        radius: 2.2,
        enabled: true,
        type: 'drawer',
      },
      {
        id: 'tower_window_north',
        label: 'North Observation Window',
        sublabel: 'Look Out into Timberline [E]',
        position: { x: 0, y: 10.6, z: -3.2 },
        radius: 2.0,
        enabled: true,
        type: 'window',
      },
      {
        id: 'tower_computer',
        label: 'Perimeter CCTV Terminal',
        sublabel: 'Inspect Security Cameras [E]',
        position: { x: 0, y: 10.1, z: -2.3 },
        radius: 2.3,
        enabled: true,
        type: 'computer',
      },
      {
        id: 'tower_radio',
        label: 'Shortwave Radio (104.7 MHz)',
        sublabel: 'Use Radio Station [E]',
        position: { x: -2.25, y: 10.0, z: -2.35 },
        radius: 2.3,
        enabled: true,
        type: 'radio',
      },
      {
        id: 'tower_phone',
        label: 'Station 4 Telephone',
        sublabel: 'Answer / Inspect Phone [E]',
        position: { x: 2.15, y: 9.95, z: -2.35 },
        radius: 2.3,
        enabled: true,
        type: 'phone',
      },
      {
        id: 'tower_memo',
        label: 'Dispatch Frequency Memo',
        sublabel: 'Read Memo [E]',
        position: { x: -1.35, y: 9.9, z: -2.45 },
        radius: 2.1,
        enabled: true,
        type: 'document',
      },
      {
        id: 'tower_beacon',
        label: 'Emergency Rescue Beacon',
        sublabel: 'Activate Roof Distress Beacon [E]',
        position: { x: -4.2, y: 10.15, z: -4.2 },
        radius: 2.6,
        enabled: true,
        type: 'beacon',
      },

      // Watchtower Exterior Base Breaker Box
      {
        id: 'tower_breaker',
        label: 'Exterior Power Breaker Box',
        sublabel: 'Inspect / Restore Breaker [E]',
        position: { x: 4.3, y: 3.3, z: 4.9 },
        radius: 2.8,
        enabled: true,
        type: 'breaker',
      },

      // Wrecked Ranger Pickup (-48, 36)
      {
        id: 'wrecked_cabin_key',
        label: 'Wrecked Pickup Glovebox',
        sublabel: 'Recover Cabin Key & Battery [E]',
        position: { x: -47.5, y: 2.9, z: 36.2 },
        radius: 3.3,
        enabled: true,
        type: 'key',
      },
      {
        id: 'wrecked_fuel',
        label: 'Diesel Jerrycan',
        sublabel: 'Pick Up Fuel Can [E]',
        position: { x: -49.5, y: 2.5, z: 34.4 },
        radius: 3.0,
        enabled: true,
        type: 'fuel',
      },

      // Abandoned North Cabin (-52, -78)
      {
        id: 'cabin_door',
        label: 'North Cabin Door',
        sublabel: 'Requires Cabin Key [E]',
        position: { x: -52, y: 3.7, z: -74.0 },
        radius: 2.7,
        enabled: true,
        type: 'door',
      },
      {
        id: 'cabin_journal',
        label: 'Ranger Miller’s Journal',
        sublabel: 'Read Field Journal [E]',
        position: { x: -52, y: 3.5, z: -80.4 },
        radius: 2.3,
        enabled: true,
        type: 'document',
      },
      {
        id: 'cabin_drawer',
        label: 'Cabin Steel Lockbox Drawer',
        sublabel: 'Take Gate Key, Fuse & Medkit [E]',
        position: { x: -49.6, y: 3.4, z: -80.4 },
        radius: 2.4,
        enabled: true,
        type: 'cabinet',
      },

      // South Exit Gate (18, 128)
      {
        id: 'south_exit_gate',
        label: 'South Timber Quarantine Gate',
        sublabel: 'Unlock & Escape Forest [E]',
        position: { x: 18, y: 2.8, z: 127.5 },
        radius: 5.5,
        enabled: true,
        type: 'exit_gate',
      },
    ];
  }

  public getItem(id: string): InteractableDef | undefined {
    return this.items.find((i) => i.id === id);
  }

  public findBestTarget(
    playerPos: THREE.Vector3,
    camera: THREE.Camera,
    vehiclePos: THREE.Vector3,
    inVehicle: boolean,
  ): InteractableDef | null {
    // When driving, only allow Exit Gate prompt when near gate (or Exit Vehicle handled separately)
    if (inVehicle) {
      const gate = this.getItem('south_exit_gate');
      if (gate && gate.enabled) {
        const d = Math.hypot(vehiclePos.x - gate.position.x, vehiclePos.z - gate.position.z);
        if (d <= 7.5) return gate;
      }
      return null;
    }

    const camPos = camera.position;
    const lookDir = new THREE.Vector3();
    camera.getWorldDirection(lookDir);

    let best: InteractableDef | null = null;
    let bestScore = Infinity;

    for (const item of this.items) {
      if (!item.enabled) continue;
      const dx = item.position.x - playerPos.x;
      const dy = item.position.y - (playerPos.y + 1.2);
      const dz = item.position.z - playerPos.z;
      const dist = Math.hypot(dx, dy, dz);
      if (dist > item.radius) continue;

      const toObj = new THREE.Vector3(
        item.position.x - camPos.x,
        item.position.y - camPos.y,
        item.position.z - camPos.z,
      ).normalize();
      const dot = lookDir.dot(toObj);
      if (dot < 0.35 && dist > 1.35) continue;

      const score = dist - dot * 1.4;
      if (score < bestScore) {
        bestScore = score;
        best = item;
      }
    }

    // Check Ranger Utility Truck entry
    const vDist = Math.hypot(playerPos.x - vehiclePos.x, playerPos.z - vehiclePos.z);
    if (!best && vDist <= 3.6 && Math.abs(playerPos.y - vehiclePos.y) < 2.4) {
      return {
        id: 'ranger_truck',
        label: 'Ranger Utility Truck',
        sublabel: 'Enter Vehicle [E]',
        position: { x: vehiclePos.x, y: vehiclePos.y + 1.2, z: vehiclePos.z },
        radius: 3.6,
        enabled: true,
        type: 'vehicle',
      };
    }

    return best;
  }
}
