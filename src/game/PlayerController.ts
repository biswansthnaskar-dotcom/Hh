import * as THREE from 'three';
import { AudioManager } from './AudioManager';
import { ForestEnvironment } from './ForestEnvironment';

export interface InputState {
  forward: boolean;
  backward: boolean;
  left: boolean;
  right: boolean;
  sprint: boolean;
  crouch: boolean;
  jumpPressed: boolean;
}

export class PlayerController {
  public position = new THREE.Vector3(10, 2.0, 17.5);
  public velocity = new THREE.Vector3();
  public health = 100;
  public stamina = 100;
  public battery = 100;
  public hasFlashlight = false;
  public flashlightOn = false;
  public flashlightFlicker = false;

  public isGrounded = true;
  public isCrouching = false;
  public isSprinting = false;
  public isMoving = false;
  public noiseLevel = 0; // 0..1 audible range for EnemyAI

  public flashlight: THREE.SpotLight;
  private flashlightTarget = new THREE.Object3D();
  private stepTimer = 0;
  private forwardVec = new THREE.Vector3();
  private rightVec = new THREE.Vector3();
  private moveDir = new THREE.Vector3();
  private camDir = new THREE.Vector3();

  constructor(scene: THREE.Scene) {
    this.flashlight = new THREE.SpotLight(0xfff1d6, 0, 38, Math.PI / 5.5, 0.52, 1.45);
    this.flashlight.castShadow = false; // keep <= 3 shadow casters for smooth FPS
    scene.add(this.flashlight);
    scene.add(this.flashlightTarget);
    this.flashlight.target = this.flashlightTarget;
  }

  public toggleFlashlight(audio: AudioManager): void {
    if (!this.hasFlashlight) return;
    if (!this.flashlightOn && this.battery <= 0.5) {
      audio.playFlashlightClick();
      return;
    }
    this.flashlightOn = !this.flashlightOn;
    audio.playFlashlightClick();
  }

  public update(
    dt: number,
    input: InputState,
    yaw: number,
    camera: THREE.Camera,
    env: ForestEnvironment,
    audio: AudioManager,
    vehiclePos: THREE.Vector3,
    inVehicle: boolean,
    elapsedSec: number,
  ): void {
    // Flashlight update
    if (inVehicle || !this.hasFlashlight || !this.flashlightOn || this.battery <= 0) {
      this.flashlight.intensity = 0;
      if (this.battery <= 0) this.flashlightOn = false;
    } else {
      this.battery = Math.max(0, this.battery - dt * 0.72);
      const lowBat = this.battery < 16 ? (Math.sin(elapsedSec * 29) > 0.15 ? 1 : 0.2) : 1;
      const horrorFlick =
        this.flashlightFlicker ? (Math.sin(elapsedSec * 47) > -0.1 ? 1 : 0.08) : 1;
      this.flashlight.intensity = 5.4 * lowBat * horrorFlick;
      this.flashlight.position.copy(camera.position);
      camera.getWorldDirection(this.camDir);
      this.flashlightTarget.position.copy(camera.position).addScaledVector(this.camDir, 12);
    }

    if (inVehicle) {
      this.isMoving = false;
      this.isSprinting = false;
      this.noiseLevel = 0.85;
      return;
    }

    this.isCrouching = input.crouch;
    const wantsMove = input.forward || input.backward || input.left || input.right;
    this.isSprinting = input.sprint && wantsMove && !this.isCrouching && this.stamina > 2;

    if (this.isSprinting) {
      this.stamina = Math.max(0, this.stamina - dt * 21);
    } else {
      this.stamina = Math.min(100, this.stamina + dt * (wantsMove ? 9 : 16));
    }

    const moveSpeed = this.isCrouching ? 2.45 : this.isSprinting ? 6.9 : 4.25;

    this.forwardVec.set(-Math.sin(yaw), 0, -Math.cos(yaw));
    this.rightVec.set(Math.cos(yaw), 0, -Math.sin(yaw));
    this.moveDir.set(0, 0, 0);

    if (input.forward) this.moveDir.add(this.forwardVec);
    if (input.backward) this.moveDir.sub(this.forwardVec);
    if (input.right) this.moveDir.add(this.rightVec);
    if (input.left) this.moveDir.sub(this.rightVec);

    this.isMoving = this.moveDir.lengthSq() > 0.001;
    if (this.isMoving) {
      this.moveDir.normalize();
      this.velocity.x = this.moveDir.x * moveSpeed;
      this.velocity.z = this.moveDir.z * moveSpeed;
    } else {
      this.velocity.x = THREE.MathUtils.damp(this.velocity.x, 0, 14, dt);
      this.velocity.z = THREE.MathUtils.damp(this.velocity.z, 0, 14, dt);
    }

    // Jump
    if (input.jumpPressed && this.isGrounded && !this.isCrouching) {
      this.velocity.y = 5.4;
      this.isGrounded = false;
    }

    // Gravity
    this.velocity.y -= 15.5 * dt;

    // Integrate X/Z then resolve collisions
    this.position.x += this.velocity.x * dt;
    this.position.z += this.velocity.z * dt;
    this.resolveCollisions(env, vehiclePos);

    // Clamp to valley bounds
    this.position.x = Math.max(-140, Math.min(140, this.position.x));
    this.position.z = Math.max(-140, Math.min(140, this.position.z));

    // Integrate Y & snap to ground/stair/deck floor
    this.position.y += this.velocity.y * dt;
    const floorY = env.getSurfaceYAt(this.position.x, this.position.z, this.position.y);
    if (this.position.y <= floorY) {
      this.position.y = floorY;
      this.velocity.y = 0;
      this.isGrounded = true;
    } else {
      this.isGrounded = false;
    }

    // Footstep cadence & noise emission
    if (this.isMoving && this.isGrounded) {
      this.noiseLevel = this.isCrouching ? 0.14 : this.isSprinting ? 0.92 : 0.44;
      const stepPeriod = this.isSprinting ? 0.34 : this.isCrouching ? 0.65 : 0.48;
      this.stepTimer += dt;
      if (this.stepTimer >= stepPeriod) {
        this.stepTimer = 0;
        const onWood =
          this.position.y > 2.25 ||
          (Math.abs(this.position.x + 52) < 4.4 && Math.abs(this.position.z + 77) < 5.4);
        audio.playFootstep(onWood ? 'wood' : 'mud', this.isSprinting);
      }
    } else {
      this.noiseLevel = 0.04;
      this.stepTimer = 0.2;
    }
  }

  private resolveCollisions(env: ForestEnvironment, vehiclePos: THREE.Vector3): void {
    const pRad = 0.42;

    // Circle colliders (trees, rocks, tower stilts, wrecked truck)
    for (let i = 0; i < env.circleColliders.length; i++) {
      const c = env.circleColliders[i];
      if (c.maxY !== undefined && this.position.y >= c.maxY - 0.1) continue;
      const dx = this.position.x - c.x;
      const dz = this.position.z - c.z;
      const minD = pRad + c.r;
      const distSq = dx * dx + dz * dz;
      if (distSq < minD * minD && distSq > 0.00001) {
        const dist = Math.sqrt(distSq);
        const push = minD - dist;
        this.position.x += (dx / dist) * push;
        this.position.z += (dz / dist) * push;
      }
    }

    // Parked Ranger Truck collider
    const vdx = this.position.x - vehiclePos.x;
    const vdz = this.position.z - vehiclePos.z;
    const vDistSq = vdx * vdx + vdz * vdz;
    const vMin = 1.9;
    if (vDistSq < vMin * vMin && vDistSq > 0.0001 && this.position.y < vehiclePos.y + 2.2) {
      const d = Math.sqrt(vDistSq);
      this.position.x += (vdx / d) * (vMin - d);
      this.position.z += (vdz / d) * (vMin - d);
    }

    // Box colliders (walls, railings, closed doors, locked gate)
    for (let i = 0; i < env.boxColliders.length; i++) {
      const b = env.boxColliders[i];
      if (b.isActive && !b.isActive()) continue;
      if (this.position.y + 1.6 < b.minY || this.position.y > b.maxY) continue;

      const closestX = Math.max(b.minX, Math.min(this.position.x, b.maxX));
      const closestZ = Math.max(b.minZ, Math.min(this.position.z, b.maxZ));
      const dx = this.position.x - closestX;
      const dz = this.position.z - closestZ;
      const distSq = dx * dx + dz * dz;
      if (distSq < pRad * pRad) {
        if (distSq > 0.00001) {
          const d = Math.sqrt(distSq);
          const push = pRad - d;
          this.position.x += (dx / d) * push;
          this.position.z += (dz / d) * push;
        } else {
          // Inside box fallback push
          this.position.z = b.maxZ + pRad;
        }
      }
    }
  }
}
