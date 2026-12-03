import * as THREE from 'three';
import { AudioManager } from './AudioManager';
import { CameraController } from './CameraController';
import { EnemyAI } from './EnemyAI';
import { ForestEnvironment } from './ForestEnvironment';
import { PlayerController } from './PlayerController';
import { DialogueMessage } from './types';

export class HorrorEvents {
  private ambientTimer = 18;
  public phoneRinging = false;
  private phoneRingTimer = 0;
  private flickerTimer = 0;

  public triggerPhoneRing(audio: AudioManager): void {
    this.phoneRinging = true;
    this.phoneRingTimer = 0;
    audio.playPhoneRing();
  }

  public stopPhoneRing(): void {
    this.phoneRinging = false;
  }

  public triggerFlashlightFlicker(duration: number): void {
    this.flickerTimer = Math.max(this.flickerTimer, duration);
  }

  public update(
    dt: number,
    player: PlayerController,
    env: ForestEnvironment,
    enemy: EnemyAI,
    audio: AudioManager,
    cam: CameraController,
    missionIndex: number,
    onDialogue: (msg: Omit<DialogueMessage, 'id'>) => void,
  ): void {
    // Flicker timer
    if (this.flickerTimer > 0) {
      this.flickerTimer -= dt;
      player.flashlightFlicker = true;
    } else {
      player.flashlightFlicker = false;
    }

    // Ringing desk phone repeat
    if (this.phoneRinging) {
      this.phoneRingTimer += dt;
      if (this.phoneRingTimer >= 3.6) {
        this.phoneRingTimer = 0;
        if (player.position.y > 7.5) {
          audio.playPhoneRing();
        }
      }
    }

    // Randomized atmospheric psychological horror events (never spammy)
    if (missionIndex < 1) return;
    this.ambientTimer -= dt;
    if (this.ambientTimer <= 0) {
      this.ambientTimer = 22 + Math.random() * 20;
      const roll = Math.random();
      const pan = (Math.random() - 0.5) * 1.5;

      if (roll < 0.25) {
        // Distant unnatural shriek in the pines
        audio.playCreatureSound('scream', pan, 0.28);
        onDialogue({
          speaker: 'Inner Voice',
          channel: 'thought',
          text: 'That sound did not come from any elk or coyote...',
          duration: 4.5,
        });
      } else if (roll < 0.48) {
        // Sudden radio static burst
        audio.playRadioStatic(1.2);
        this.triggerFlashlightFlicker(1.6);
      } else if (roll < 0.7 && player.position.y > 8.5) {
        // Unexpected knocking on tower door / shutter
        audio.playKnock(pan);
        cam.triggerShake(0.12);
        if (!env.towerChairShifted && missionIndex >= 3) {
          env.towerChairShifted = true;
        }
      } else if (roll < 0.88 && enemy.active) {
        // Heavy breathing nearby in the dark
        audio.playCreatureSound('breath', pan, 0.45);
      } else if (missionIndex >= 2) {
        // Silent silhouette sighting between distant trees
        enemy.triggerScriptedSighting(player.position, cam.yaw);
        audio.playCreatureSound('sting', 0, 0.35);
      }
    }
  }
}
