import * as THREE from 'three';
import { AudioManager } from './AudioManager';
import { GraphicsPreset } from './types';

export class WeatherSystem {
  public rainIntensity = 0.72;
  public windStrength = 0.65;
  public fogDensity = 0.024;
  public lightningFlash = 0;

  private rainMesh: THREE.InstancedMesh;
  private rainMat: THREE.MeshBasicMaterial;
  private dropCount = 900;
  private dropsX: Float32Array;
  private dropsY: Float32Array;
  private dropsZ: Float32Array;
  private dropsSpeed: Float32Array;
  private dummy = new THREE.Object3D();

  private nextLightningTimer = 11;
  private thunderPendingTimer = -1;
  private pendingThunderPan = 0;

  constructor(scene: THREE.Scene, preset: GraphicsPreset) {
    this.dropCount = preset === 'low' ? 350 : preset === 'medium' ? 650 : 1050;

    const dropGeo = new THREE.CylinderGeometry(0.008, 0.008, 0.62, 4, 1);
    this.rainMat = new THREE.MeshBasicMaterial({
      color: 0xaec4d8,
      transparent: true,
      opacity: 0.32,
      depthWrite: false,
    });

    this.rainMesh = new THREE.InstancedMesh(dropGeo, this.rainMat, this.dropCount);
    this.rainMesh.frustumCulled = false;

    this.dropsX = new Float32Array(this.dropCount);
    this.dropsY = new Float32Array(this.dropCount);
    this.dropsZ = new Float32Array(this.dropCount);
    this.dropsSpeed = new Float32Array(this.dropCount);

    for (let i = 0; i < this.dropCount; i++) {
      this.dropsX[i] = (Math.random() - 0.5) * 44;
      this.dropsY[i] = Math.random() * 24;
      this.dropsZ[i] = (Math.random() - 0.5) * 44;
      this.dropsSpeed[i] = 20 + Math.random() * 9;
    }

    scene.add(this.rainMesh);
  }

  public setGraphicsPreset(preset: GraphicsPreset): void {
    const active = preset === 'low' ? 350 : preset === 'medium' ? 650 : this.dropCount;
    this.rainMesh.count = Math.min(active, this.dropCount);
  }

  public triggerLightning(audio: AudioManager, pan = (Math.random() - 0.5) * 1.4): void {
    this.lightningFlash = 1.0;
    this.thunderPendingTimer = 0.35 + Math.random() * 0.9;
    this.pendingThunderPan = pan;
    audio.updateSettings; // keep ref used
  }

  public update(
    dt: number,
    playerPos: THREE.Vector3,
    timeOfNightHours: number,
    indoors: boolean,
    audio: AudioManager,
  ): void {
    // Storm intensifies around midnight (23:00 - 27:00 = 03:00 AM)
    const nightProgress = Math.max(0, Math.min(1, (timeOfNightHours - 18) / 12));
    const stormCurve = Math.sin(nightProgress * Math.PI);
    this.rainIntensity = 0.45 + stormCurve * 0.55;
    this.windStrength = 0.4 + stormCurve * 0.65;
    this.fogDensity = 0.017 + stormCurve * 0.014;

    audio.setWeatherIntensity(this.rainIntensity, this.windStrength, indoors);

    // Random thunderstorm lightning
    this.nextLightningTimer -= dt;
    if (this.nextLightningTimer <= 0) {
      this.nextLightningTimer = 14 + Math.random() * 20 - stormCurve * 6;
      this.triggerLightning(audio);
    }

    if (this.thunderPendingTimer >= 0) {
      this.thunderPendingTimer -= dt;
      if (this.thunderPendingTimer < 0) {
        audio.playThunder(this.pendingThunderPan);
      }
    }

    if (this.lightningFlash > 0) {
      this.lightningFlash = Math.max(0, this.lightningFlash - dt * 3.8);
    }

    // Update rain streaks centered around camera/player
    this.rainMat.opacity = 0.14 + this.rainIntensity * 0.24;
    const tiltX = this.windStrength * 0.18;
    const count = this.rainMesh.count;

    for (let i = 0; i < count; i++) {
      this.dropsY[i] -= this.dropsSpeed[i] * dt;
      this.dropsX[i] += this.windStrength * 3.4 * dt;

      if (this.dropsY[i] < -2) {
        this.dropsY[i] = 19 + Math.random() * 6;
        this.dropsX[i] = (Math.random() - 0.5) * 42;
        this.dropsZ[i] = (Math.random() - 0.5) * 42;
      }

      this.dummy.position.set(
        playerPos.x + this.dropsX[i],
        playerPos.y + this.dropsY[i] - 4,
        playerPos.z + this.dropsZ[i],
      );
      this.dummy.rotation.set(0, 0, -tiltX);
      this.dummy.scale.set(1, 0.8 + this.rainIntensity * 0.6, 1);
      this.dummy.updateMatrix();
      this.rainMesh.setMatrixAt(i, this.dummy.matrix);
    }
    this.rainMesh.instanceMatrix.needsUpdate = true;
  }

  public dispose(): void {
    this.rainMesh.geometry.dispose();
    this.rainMat.dispose();
  }
}
