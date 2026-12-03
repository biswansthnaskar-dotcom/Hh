import * as THREE from 'three';
import { AudioManager } from './AudioManager';
import { ForestEnvironment } from './ForestEnvironment';
import { InputState } from './PlayerController';
import { ProceduralTextureSet } from './ProceduralTextures';
import { groundHeightAt } from './Terrain';

export class VehicleController {
  public group = new THREE.Group();
  public position = new THREE.Vector3(14, 2.0, 14);
  public yaw = Math.PI * 0.92; // facing south along the mud road
  public speed = 0;
  public fuel = 74; // %
  public headlightsOn = true;
  public occupied = false;

  private wheels: THREE.Mesh[] = [];
  private frontPivots: THREE.Group[] = [];
  private headlightLeft: THREE.SpotLight;
  private headlightRight: THREE.SpotLight;
  private hlTargetLeft = new THREE.Object3D();
  private hlTargetRight = new THREE.Object3D();
  private headBulbMat: THREE.MeshStandardMaterial;
  private tailBulbMat: THREE.MeshStandardMaterial;
  private steerAngle = 0;

  constructor(scene: THREE.Scene, textures: ProceduralTextureSet) {
    const bodyMat = new THREE.MeshStandardMaterial({
      map: textures.truckPaintAlbedo,
      roughness: 0.42,
      metalness: 0.48,
    });
    const trimMat = new THREE.MeshStandardMaterial({
      color: 0x1b1d20,
      roughness: 0.72,
      metalness: 0.35,
    });
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0x89a9bf,
      transparent: true,
      opacity: 0.38,
      roughness: 0.1,
      depthWrite: false,
    });
    const tireMat = new THREE.MeshStandardMaterial({ color: 0x151618, roughness: 0.92 });
    const rimMat = new THREE.MeshStandardMaterial({ color: 0x888d94, roughness: 0.3, metalness: 0.8 });

    this.headBulbMat = new THREE.MeshStandardMaterial({
      color: 0xfff3d1,
      emissive: 0xffe4a8,
      emissiveIntensity: 2.2,
    });
    this.tailBulbMat = new THREE.MeshStandardMaterial({
      color: 0x771111,
      emissive: 0xaa1111,
      emissiveIntensity: 0.8,
    });

    // Lower chassis & bumpers
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.55, 4.65), bodyMat);
    chassis.position.set(0, 0.72, 0);
    chassis.castShadow = true;
    chassis.receiveShadow = true;

    const hood = new THREE.Mesh(new THREE.BoxGeometry(1.98, 0.34, 1.45), bodyMat);
    hood.position.set(0, 1.12, 1.55);
    hood.castShadow = true;

    const cab = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.92, 1.65), bodyMat);
    cab.position.set(0, 1.42, 0.12);
    cab.castShadow = true;

    const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.62, 0.08), glassMat);
    windshield.position.set(0, 1.48, 0.96);
    windshield.rotation.x = -0.22;

    const bed = new THREE.Mesh(new THREE.BoxGeometry(1.98, 0.42, 1.65), bodyMat);
    bed.position.set(0, 1.16, -1.45);
    bed.castShadow = true;

    const frontBumper = new THREE.Mesh(new THREE.BoxGeometry(2.14, 0.24, 0.26), trimMat);
    frontBumper.position.set(0, 0.52, 2.34);

    const roofRack = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.08, 1.1), trimMat);
    roofRack.position.set(0, 1.92, 0.1);

    // Headlight & Taillight housings
    [-0.72, 0.72].forEach((hx) => {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.18, 0.1), this.headBulbMat);
      hl.position.set(hx, 0.92, 2.31);
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.22, 0.08), this.tailBulbMat);
      tl.position.set(hx * 1.1, 0.92, -2.32);
      this.group.add(hl, tl);
    });

    // 4 Articulated Wheels
    const wheelCoords: Array<[number, number, boolean]> = [
      [-1.04, 1.42, true],
      [1.04, 1.42, true],
      [-1.04, -1.42, false],
      [1.04, -1.42, false],
    ];
    wheelCoords.forEach(([wx, wz, isFront]) => {
      const pivot = new THREE.Group();
      pivot.position.set(wx, 0.42, wz);
      const tire = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.28, 16), tireMat);
      tire.rotation.z = Math.PI / 2;
      tire.castShadow = true;
      const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.3, 10), rimMat);
      rim.rotation.z = Math.PI / 2;
      tire.add(rim);
      pivot.add(tire);
      this.wheels.push(tire);
      if (isFront) this.frontPivots.push(pivot);
      this.group.add(pivot);
    });

    // Soft radial contact shadow
    const shadowPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(3.6, 5.8),
      new THREE.MeshBasicMaterial({
        map: textures.radialShadow,
        transparent: true,
        depthWrite: false,
        opacity: 0.65,
      }),
    );
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.y = 0.04;

    this.group.add(
      chassis,
      hood,
      cab,
      windshield,
      bed,
      frontBumper,
      roofRack,
      shadowPlane,
    );

    // Dual SpotLight Headlights
    this.headlightLeft = new THREE.SpotLight(0xfff1cf, 0, 65, Math.PI / 4.8, 0.45, 1.3);
    this.headlightRight = new THREE.SpotLight(0xfff1cf, 0, 65, Math.PI / 4.8, 0.45, 1.3);
    scene.add(this.headlightLeft, this.headlightRight, this.hlTargetLeft, this.hlTargetRight);
    this.headlightLeft.target = this.hlTargetLeft;
    this.headlightRight.target = this.hlTargetRight;

    this.position.y = groundHeightAt(this.position.x, this.position.z);
    this.group.position.copy(this.position);
    this.group.rotation.y = this.yaw;
    scene.add(this.group);
  }

  public toggleHeadlights(audio: AudioManager): void {
    this.headlightsOn = !this.headlightsOn;
    audio.playFlashlightClick();
  }

  public update(
    dt: number,
    input: InputState,
    env: ForestEnvironment,
    audio: AudioManager,
  ): void {
    // Driving physics when occupied
    if (this.occupied) {
      const accelInput = (input.forward ? 1 : 0) - (input.backward ? 1 : 0);
      const steerInput = (input.left ? 1 : 0) - (input.right ? 1 : 0);

      if (this.fuel > 0 && accelInput !== 0) {
        const accel = accelInput > 0 ? 11.5 : 8.2;
        this.speed += accelInput * accel * dt;
        this.fuel = Math.max(0, this.fuel - dt * 0.45);
      } else {
        this.speed = THREE.MathUtils.damp(this.speed, 0, 2.8, dt);
      }

      if (input.jumpPressed) {
        // Space acts as handbrake in vehicle
        this.speed = THREE.MathUtils.damp(this.speed, 0, 9.5, dt);
      }

      this.speed = Math.max(-7.5, Math.min(18.5, this.speed));

      this.steerAngle = THREE.MathUtils.damp(this.steerAngle, steerInput * 0.48, 8, dt);
      if (Math.abs(this.speed) > 0.25) {
        const dirSign = this.speed >= 0 ? 1 : -1;
        this.yaw += this.steerAngle * dirSign * Math.min(1, Math.abs(this.speed) / 4.5) * 1.95 * dt;
      }

      const fwdX = Math.sin(this.yaw);
      const fwdZ = Math.cos(this.yaw);
      this.position.x += fwdX * this.speed * dt;
      this.position.z += fwdZ * this.speed * dt;

      // Keep inside valley perimeter
      this.position.x = Math.max(-138, Math.min(138, this.position.x));
      this.position.z = Math.max(-138, Math.min(138, this.position.z));

      this.resolveCollisions(env);

      // Rotate wheels
      for (const w of this.wheels) {
        w.rotation.x += (this.speed / 0.42) * dt;
      }
      for (const p of this.frontPivots) {
        p.rotation.y = this.steerAngle * 0.7;
      }
      audio.updateVehicleEngine(true, this.speed / 18.5);
    } else {
      this.speed = THREE.MathUtils.damp(this.speed, 0, 4, dt);
      audio.updateVehicleEngine(false, 0);
    }

    // Terrain height & subtle hill pitch/roll
    const hCenter = groundHeightAt(this.position.x, this.position.z);
    const fwdX = Math.sin(this.yaw);
    const fwdZ = Math.cos(this.yaw);
    const hFront = groundHeightAt(this.position.x + fwdX * 1.6, this.position.z + fwdZ * 1.6);
    const hBack = groundHeightAt(this.position.x - fwdX * 1.6, this.position.z - fwdZ * 1.6);
    this.position.y = hCenter;

    this.group.position.copy(this.position);
    this.group.rotation.order = 'YXZ';
    this.group.rotation.y = this.yaw;
    this.group.rotation.x = Math.atan2(hBack - hFront, 3.2);

    // Update Headlights
    const showLights = this.headlightsOn && (this.occupied || this.fuel > 0);
    const hlIntensity = this.occupied && this.headlightsOn ? 8.5 : showLights ? 3.2 : 0;
    this.headlightLeft.intensity = hlIntensity;
    this.headlightRight.intensity = hlIntensity;
    this.headBulbMat.emissiveIntensity = hlIntensity > 0 ? 2.4 : 0.1;
    this.tailBulbMat.emissiveIntensity = this.occupied ? 1.8 : 0.3;

    if (hlIntensity > 0) {
      const rightX = Math.cos(this.yaw);
      const rightZ = -Math.sin(this.yaw);
      this.headlightLeft.position.set(
        this.position.x + fwdX * 2.3 - rightX * 0.72,
        this.position.y + 1.0,
        this.position.z + fwdZ * 2.3 - rightZ * 0.72,
      );
      this.headlightRight.position.set(
        this.position.x + fwdX * 2.3 + rightX * 0.72,
        this.position.y + 1.0,
        this.position.z + fwdZ * 2.3 + rightZ * 0.72,
      );
      this.hlTargetLeft.position.set(
        this.headlightLeft.position.x + fwdX * 18,
        this.position.y - 0.5,
        this.headlightLeft.position.z + fwdZ * 18,
      );
      this.hlTargetRight.position.set(
        this.headlightRight.position.x + fwdX * 18,
        this.position.y - 0.5,
        this.headlightRight.position.z + fwdZ * 18,
      );
    }
  }

  private resolveCollisions(env: ForestEnvironment): void {
    const vRad = 1.65;
    for (let i = 0; i < env.circleColliders.length; i++) {
      const c = env.circleColliders[i];
      const dx = this.position.x - c.x;
      const dz = this.position.z - c.z;
      const minD = vRad + c.r;
      const dSq = dx * dx + dz * dz;
      if (dSq < minD * minD && dSq > 0.0001) {
        const d = Math.sqrt(dSq);
        this.position.x += (dx / d) * (minD - d);
        this.position.z += (dz / d) * (minD - d);
        this.speed *= 0.45;
      }
    }

    // Watchtower stairs & base bounds
    if (this.position.x > -6.5 && this.position.x < 10.2 && this.position.z > -6.5 && this.position.z < 6.5) {
      this.position.z = 6.5;
      this.speed *= -0.2;
    }

    // Locked Exit Gate & Cabin walls
    for (let i = 0; i < env.boxColliders.length; i++) {
      const b = env.boxColliders[i];
      if (b.isActive && !b.isActive()) continue;
      if (b.minY > 5.0) continue; // ignore upper deck railings
      const cx = Math.max(b.minX, Math.min(this.position.x, b.maxX));
      const cz = Math.max(b.minZ, Math.min(this.position.z, b.maxZ));
      const dx = this.position.x - cx;
      const dz = this.position.z - cz;
      const dSq = dx * dx + dz * dz;
      if (dSq < vRad * vRad && dSq > 0.0001) {
        const d = Math.sqrt(dSq);
        this.position.x += (dx / d) * (vRad - d);
        this.position.z += (dz / d) * (vRad - d);
        this.speed *= 0.4;
      }
    }
  }
}
