import { AudioManager } from './AudioManager';
import { CameraController } from './CameraController';
import { EnemyAI } from './EnemyAI';
import { ForestEnvironment } from './ForestEnvironment';
import { HorrorEvents } from './HorrorEvents';
import { InteractionSystem } from './InteractionSystem';
import { InventorySystem } from './InventorySystem';
import { PlayerController } from './PlayerController';
import { DialogueMessage, EndingType, LoreDocument, MISSIONS } from './types';

export interface MissionCallbacks {
  onDialogue: (msg: Omit<DialogueMessage, 'id'>) => void;
  onOpenCCTV: () => void;
  onOpenDocument: (doc: LoreDocument) => void;
  onAutoSave: () => void;
  onEnding: (ending: EndingType) => void;
}

export class MissionSystem {
  public missionIndex = 0; // 0..7
  public flags: Record<string, boolean> = {};
  public towerLightsOn = false;
  public powerOutage = false;
  public beaconActive = false;
  public rescueHoldTimer = 0;
  public radioStatus = 'Standby · 101.3 MHz';

  public reset(): void {
    this.missionIndex = 0;
    this.flags = {};
    this.towerLightsOn = false;
    this.powerOutage = false;
    this.beaconActive = false;
    this.rescueHoldTimer = 0;
    this.radioStatus = 'Standby · 101.3 MHz';
  }

  public getCurrentMission() {
    return MISSIONS[Math.min(this.missionIndex, MISSIONS.length - 1)];
  }

  public startIntro(cb: MissionCallbacks): void {
    cb.onDialogue({
      speaker: 'Dispatch Command',
      channel: 'radio',
      text: 'Welcome to Lookout Station 4, rookie. Climb the stairs, grab your flashlight, and settle in for the night shift.',
      duration: 6.5,
    });
  }

  public handleInteract(
    id: string,
    player: PlayerController,
    env: ForestEnvironment,
    inv: InventorySystem,
    interactions: InteractionSystem,
    enemy: EnemyAI,
    horror: HorrorEvents,
    audio: AudioManager,
    cam: CameraController,
    cb: MissionCallbacks,
  ): void {
    switch (id) {
      case 'tower_door': {
        env.towerDoorOpen = !env.towerDoorOpen;
        audio.playDoorCreak(0);
        if (this.missionIndex === 2 && this.flags.radioTuned && !this.flags.checkedDoor) {
          this.flags.checkedDoor = true;
          enemy.triggerScriptedSighting(player.position, cam.yaw);
          audio.playCreatureSound('sting', 0, 0.5);
          cb.onDialogue({
            speaker: 'Observer',
            channel: 'thought',
            text: 'Nothing on the deck... wait. Down on the mud road—someone’s standing between the pines! And Miller’s truck is missing.',
            duration: 6.5,
          });
          this.advanceTo(3, cb);
        }
        break;
      }

      case 'tower_lights': {
        if (this.powerOutage) {
          cb.onDialogue({
            speaker: 'System',
            channel: 'system',
            text: 'No power. Restore the Exterior Breaker Box at the base of the watchtower.',
            duration: 4.5,
          });
          return;
        }
        this.towerLightsOn = !this.towerLightsOn;
        audio.playFlashlightClick();
        if (this.missionIndex === 1 && !this.flags.lightsChecked) {
          this.flags.lightsChecked = true;
          this.checkMission2Completion(horror, audio, cb);
        }
        break;
      }

      case 'flashlight_pickup': {
        player.hasFlashlight = true;
        player.flashlightOn = true;
        inv.addItem('flashlight', 1);
        inv.addItem('battery', 1);
        const doc = inv.addDocument('tower_logbook');
        audio.playPickup();
        const item = interactions.getItem('flashlight_pickup');
        if (item) item.enabled = false;
        if (doc) cb.onOpenDocument(doc);
        if (this.missionIndex === 0) {
          this.advanceTo(1, cb);
          cb.onDialogue({
            speaker: 'Observation Duty',
            channel: 'system',
            text: 'Check the Tower Lights switch, inspect the Perimeter CCTV terminal, and answer the desk phone if it rings.',
            duration: 6.0,
          });
        }
        break;
      }

      case 'tower_food': {
        inv.addItem('canned_food', 2);
        audio.playPickup();
        const item = interactions.getItem('tower_food');
        if (item) item.enabled = false;
        cb.onDialogue({
          speaker: 'Inventory',
          channel: 'system',
          text: 'Picked up 2x Emergency Rations (press Tab to use consumables).',
          duration: 4.0,
        });
        break;
      }

      case 'tower_nightstand': {
        inv.addItem('battery', 2);
        inv.addItem('medkit', 1);
        audio.playPickup();
        const item = interactions.getItem('tower_nightstand');
        if (item) item.enabled = false;
        cb.onDialogue({
          speaker: 'Inventory',
          channel: 'system',
          text: 'Found 2x Lithium Batteries and 1x Field First-Aid Kit inside the bedroom drawer.',
          duration: 4.5,
        });
        break;
      }

      case 'tower_window_north': {
        cb.onDialogue({
          speaker: 'Observer',
          channel: 'thought',
          text: 'Thick fog is rolling through the valley. Visibility past the timberline is dropping fast.',
          duration: 4.5,
        });
        break;
      }

      case 'tower_memo': {
        const doc = inv.addDocument('frequency_memo');
        audio.playPickup();
        if (doc) cb.onOpenDocument(doc);
        break;
      }

      case 'tower_computer': {
        if (this.powerOutage) {
          cb.onDialogue({
            speaker: 'Terminal',
            channel: 'system',
            text: 'CCTV Terminal Offline — Main Breaker Tripped.',
            duration: 4.0,
          });
          return;
        }
        audio.playRadioStatic(0.4);
        cb.onOpenCCTV();
        if (this.missionIndex === 1 && !this.flags.cctvChecked) {
          this.flags.cctvChecked = true;
          this.checkMission2Completion(horror, audio, cb);
        }
        break;
      }

      case 'tower_phone': {
        if (horror.phoneRinging || (this.missionIndex === 1 && this.flags.lightsChecked && this.flags.cctvChecked)) {
          horror.stopPhoneRing();
          audio.playRadioStatic(0.6);
          if (this.missionIndex === 1 && !this.flags.phoneAnswered) {
            this.flags.phoneAnswered = true;
            cb.onDialogue({
              speaker: 'Unknown Caller',
              channel: 'phone',
              text: '"...Stop looking at the cameras. Stay away from the stairs. Wait—it’s right under the—"',
              duration: 6.5,
            });
            this.advanceTo(2, cb);
            this.radioStatus = 'Signal Detected · 104.7 MHz';
          } else {
            cb.onDialogue({
              speaker: 'Landline',
              channel: 'phone',
              text: 'Only dead air and rhythmic breathing on the receiver.',
              duration: 4.0,
            });
          }
        } else {
          cb.onDialogue({
            speaker: 'Landline',
            channel: 'phone',
            text: 'No dial tone. The storm must have damaged the county line.',
            duration: 4.0,
          });
        }
        break;
      }

      case 'tower_radio': {
        audio.playRadioStatic(1.1);
        if (this.missionIndex === 2 && !this.flags.radioTuned) {
          this.flags.radioTuned = true;
          this.radioStatus = '104.7 MHz · Encrypted';
          horror.triggerFlashlightFlicker(2.0);
          audio.playKnock(0.6);
          cb.onDialogue({
            speaker: '104.7 MHz Transmission',
            channel: 'radio',
            text: '"...If you hear this at Station 4, my pickup slid off the southwest mud switchback. Do NOT—[KNOCKING AT DOOR]"',
            duration: 7.0,
          });
        } else if (this.missionIndex === 6 && !this.flags.sosSent) {
          this.flags.sosSent = true;
          this.radioStatus = 'SOS BROADCAST ACTIVE';
          enemy.active = true;
          enemy.alertToNoise(player.position);
          cb.onDialogue({
            speaker: 'Forestry Air Rescue',
            channel: 'radio',
            text: '"Station 4, we copy your distress call! Head south through the Quarantine Gate—or activate the Roof Beacon and hold until dawn!"',
            duration: 7.5,
          });
          this.advanceTo(7, cb);
        } else {
          cb.onDialogue({
            speaker: 'Shortwave Radio',
            channel: 'radio',
            text: 'White noise hisses across 104.7 MHz.',
            duration: 3.5,
          });
        }
        break;
      }

      case 'wrecked_cabin_key': {
        inv.addItem('cabin_key', 1);
        inv.addItem('battery', 1);
        audio.playPickup();
        const item = interactions.getItem('wrecked_cabin_key');
        if (item) item.enabled = false;
        enemy.active = true;
        enemy.alertToNoise(player.position);
        cb.onDialogue({
          speaker: 'Observer',
          channel: 'thought',
          text: 'Got the North Cabin Key from Miller’s glovebox. Something cracked a branch behind me in the dark...',
          duration: 5.5,
        });
        if (this.missionIndex === 3) {
          this.advanceTo(4, cb);
        }
        break;
      }

      case 'wrecked_fuel': {
        inv.addItem('fuel_can', 1);
        audio.playPickup();
        const item = interactions.getItem('wrecked_fuel');
        if (item) item.enabled = false;
        cb.onDialogue({
          speaker: 'Inventory',
          channel: 'system',
          text: 'Picked up Diesel Jerrycan. Use it from Inventory (Tab) to refuel the Ranger Truck.',
          duration: 4.5,
        });
        break;
      }

      case 'cabin_door': {
        if (!env.cabinUnlocked) {
          if (inv.hasItem('cabin_key')) {
            env.cabinUnlocked = true;
            env.cabinDoorOpen = true;
            audio.playDoorCreak(0);
            const item = interactions.getItem('cabin_door');
            if (item) item.sublabel = 'Open / Close [E]';
            cb.onDialogue({
              speaker: 'System',
              channel: 'system',
              text: 'Unlocked North Ridge Cabin.',
              duration: 3.5,
            });
          } else {
            audio.playFlashlightClick();
            cb.onDialogue({
              speaker: 'Locked Door',
              channel: 'system',
              text: 'Padlocked. Check the wrecked Ranger pickup along the southwest mud road.',
              duration: 4.5,
            });
          }
        } else {
          env.cabinDoorOpen = !env.cabinDoorOpen;
          audio.playDoorCreak(0);
        }
        break;
      }

      case 'cabin_journal': {
        const doc = inv.addDocument('miller_journal');
        audio.playPickup();
        if (doc) cb.onOpenDocument(doc);
        this.flags.readJournal = true;
        this.checkMission5Completion(horror, audio, cam, cb);
        break;
      }

      case 'cabin_drawer': {
        inv.addItem('gate_key', 1);
        inv.addItem('breaker_fuse', 1);
        inv.addItem('medkit', 1);
        audio.playPickup();
        const item = interactions.getItem('cabin_drawer');
        if (item) item.enabled = false;
        this.flags.tookCabinLockbox = true;
        cb.onDialogue({
          speaker: 'Inventory',
          channel: 'system',
          text: 'Collected South Exit Gate Key, 40A Breaker Fuse, and a Field Medkit.',
          duration: 5.0,
        });
        this.checkMission5Completion(horror, audio, cam, cb);
        break;
      }

      case 'tower_breaker': {
        if (!this.powerOutage) {
          cb.onDialogue({
            speaker: 'Breaker Box',
            channel: 'system',
            text: 'Station 4 mains power is currently nominal.',
            duration: 3.5,
          });
          return;
        }
        if (!inv.hasItem('breaker_fuse')) {
          cb.onDialogue({
            speaker: 'Breaker Box',
            channel: 'system',
            text: 'Main 40A fuse blown! Find a replacement inside the North Ridge Cabin.',
            duration: 4.5,
          });
          return;
        }
        inv.consumeItem('breaker_fuse');
        this.powerOutage = false;
        this.towerLightsOn = true;
        audio.playPickup();
        enemy.alertToNoise(player.position);
        cb.onDialogue({
          speaker: 'System',
          channel: 'system',
          text: 'Power restored to Station 4! Get back upstairs and broadcast the SOS on the Radio.',
          duration: 5.5,
        });
        if (this.missionIndex === 5) {
          this.advanceTo(6, cb);
        }
        break;
      }

      case 'tower_beacon': {
        if (this.missionIndex < 7) {
          cb.onDialogue({
            speaker: 'Rescue Beacon',
            channel: 'system',
            text: 'Broadcast the SOS coordinates on the Radio Station first before triggering the roof flare beacon.',
            duration: 4.5,
          });
          return;
        }
        if (!this.beaconActive) {
          this.beaconActive = true;
          this.rescueHoldTimer = 28; // Survive 28 seconds on the tower until chopper arrives!
          audio.playPickup();
          enemy.active = true;
          enemy.alertToNoise(player.position);
          cb.onDialogue({
            speaker: 'Air Rescue',
            channel: 'radio',
            text: 'We see your red beacon through the storm! Hold Station 4 for 28 seconds while we descend for extraction!',
            duration: 6.5,
          });
        }
        break;
      }

      case 'south_exit_gate': {
        if (inv.hasItem('gate_key')) {
          env.exitGateOpen = true;
          audio.playDoorCreak(0);
          cb.onDialogue({
            speaker: 'System',
            channel: 'system',
            text: 'South Quarantine Gate unlocked! You escaped the Blackridge Timberline.',
            duration: 5.0,
          });
          cb.onEnding('escaped_forest');
        } else {
          audio.playFlashlightClick();
          cb.onDialogue({
            speaker: 'Locked Gate',
            channel: 'system',
            text: 'Heavy forestry padlock. The Gate Key is stored inside the North Ridge Cabin.',
            duration: 4.5,
          });
        }
        break;
      }
    }
  }

  private checkMission2Completion(
    horror: HorrorEvents,
    audio: AudioManager,
    cb: MissionCallbacks,
  ): void {
    if (this.flags.lightsChecked && this.flags.cctvChecked && !this.flags.phoneTriggered) {
      this.flags.phoneTriggered = true;
      horror.triggerPhoneRing(audio);
      cb.onDialogue({
        speaker: 'System',
        channel: 'system',
        text: 'The Watchtower desk telephone is ringing. Answer it.',
        duration: 4.5,
      });
    }
  }

  private checkMission5Completion(
    horror: HorrorEvents,
    audio: AudioManager,
    cam: CameraController,
    cb: MissionCallbacks,
  ): void {
    if (this.missionIndex === 4 && this.flags.readJournal && this.flags.tookCabinLockbox) {
      this.powerOutage = true;
      this.towerLightsOn = false;
      audio.playPowerDown();
      horror.triggerFlashlightFlicker(2.5);
      cam.triggerShake(0.22);
      cb.onDialogue({
        speaker: 'System',
        channel: 'system',
        text: 'A distant transformer blew—Station 4 just went dark! Return to the tower base and restore the Exterior Breaker.',
        duration: 6.5,
      });
      this.advanceTo(5, cb);
    }
  }

  public advanceTo(index: number, cb: MissionCallbacks): void {
    if (index > this.missionIndex) {
      this.missionIndex = index;
      cb.onAutoSave();
    }
  }

  public update(dt: number, cb: MissionCallbacks): void {
    if (this.beaconActive && this.rescueHoldTimer > 0) {
      this.rescueHoldTimer -= dt;
      if (this.rescueHoldTimer <= 0) {
        this.rescueHoldTimer = 0;
        cb.onEnding('survived_tower');
      }
    }
  }
}
