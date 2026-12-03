import * as THREE from 'three';
import { AudioManager } from './AudioManager';
import { EnemyState } from './types';
import { groundHeightAt } from './Terrain';

export class EnemyAI {
  public group = new THREE.Group();
  public position = new THREE.Vector3(-42, 2.0, -48);
  public state: EnemyState = 'PATROL';
  public alertLevel = 0;
  public active = false; // ramps up after Mission 2

  private stateTimer = 0;
  private targetPos = new THREE.Vector3(-30, 2.0, -25);
  private investigatePos = new THREE.Vector3();
  private attackCooldown = 0;
  private soundCooldown = 0;
  private stalkPhase = 0;

  // Articulated creature parts
  private torso: THREE.Group;
  private headGroup: THREE.Group;
  private leftArm: THREE.Group;
  private rightArm: THREE.Group;
  private leftLeg: THREE.Group;
  private rightLeg: THREE.Group;
  private eyeMat: THREE.MeshStandardMaterial;

  private patrolPoints: THREE.Vector3[] = [
    new THREE.Vector3(-38, 2, -55),
    new THREE.Vector3(-28, 2, 18),
    new THREE.Vector3(28, 2, -26),
    new THREE.Vector3(32, 2, 46),
    new THREE.Vector3(-12, 2, 74),
    new THREE.Vector3(-68, 2, -14),
  ];
  private patrolIdx = 0;

  constructor(scene: THREE.Scene) {
    const fleshMat = new THREE.MeshStandardMaterial({
      color: 0x161414,
      roughness: 0.78,
      metalness: 0.08,
    });
    const boneMat = new THREE.MeshStandardMaterial({
      color: 0x5c574d,
      roughness: 0.65,
      metalness: 0.05,
    });
    this.eyeMat = new THREE.MeshStandardMaterial({
      color: 0xd9cbb0,
      emissive: 0xc2b59b,
      emissiveIntensity: 1.8,
      roughness: 0.2,
    });

    this.torso = new THREE.Group();
    this.torso.position.y = 1.65;

    // Gaunt elongated spine & ribcage
    const abdomen = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.16, 0.95, 8), fleshMat);
    abdomen.position.y = 0.2;
    const chest = new THREE.Mesh(new THREE.DodecahedronGeometry(0.36, 1), fleshMat);
    chest.scale.set(1.15, 1.35, 0.85);
    chest.position.y = 0.82;
    this.torso.add(abdomen, chest);

    // Pale skull head + crooked stag antlers
    this.headGroup = new THREE.Group();
    this.headGroup.position.set(0, 1.32, 0.12);
    const skull = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.42, 0.44), boneMat);
    skull.rotation.x = 0.2;
    const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.042, 6, 6), this.eyeMat);
    eyeL.position.set(-0.09, 0.05, 0.22);
    const eyeR = new THREE.Mesh(new THREE.SphereGeometry(0.042, 6, 6), this.eyeMat);
    eyeR.position.set(0.09, 0.05, 0.22);
    this.headGroup.add(skull, eyeL, eyeR);

    [-1, 1].forEach((side) => {
      const mainHorn = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.045, 0.88, 6), boneMat);
      mainHorn.position.set(side * 0.26, 0.5, -0.05);
      mainHorn.rotation.z = -side * 0.45;
      mainHorn.rotation.x = -0.2;
      const tine = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.028, 0.42, 5), boneMat);
      tine.position.set(side * 0.42, 0.62, 0.1);
      tine.rotation.z = -side * 0.85;
      this.headGroup.add(mainHorn, tine);
    });
    this.torso.add(this.headGroup);

    // Long claw-tipped arms
    const makeArm = (side: number) => {
      const arm = new THREE.Group();
      arm.position.set(side * 0.44, 0.96, 0);
      const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.055, 0.95, 6), fleshMat);
      upper.position.y = -0.45;
      const fore = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.035, 0.95, 6), fleshMat);
      fore.position.set(0, -1.25, 0.14);
      fore.rotation.x = -0.28;
      arm.add(upper, fore);
      return arm;
    };
    this.leftArm = makeArm(-1);
    this.rightArm = makeArm(1);
    this.torso.add(this.leftArm, this.rightArm);

    // Tall digitigrade legs
    const makeLeg = (side: number) => {
      const leg = new THREE.Group();
      leg.position.set(side * 0.22, 1.55, 0);
      const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.08, 0.85, 6), fleshMat);
      thigh.position.y = -0.4;
      const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.05, 0.85, 6), fleshMat);
      shin.position.y = -1.15;
      leg.add(thigh, shin);
      return leg;
    };
    this.leftLeg = makeLeg(-1);
    this.rightLeg = makeLeg(1);

    this.group.add(this.torso, this.leftLeg, this.rightLeg);
    this.group.position.copy(this.position);
    this.group.visible = false;
    scene.add(this.group);
  }

  public triggerScriptedSighting(playerPos: THREE.Vector3, playerYaw: number): void {
    // Appear silently 24m ahead in the treeline
    const fx = -Math.sin(playerYaw);
    const fz = -Math.cos(playerYaw);
    const x = Math.max(-130, Math.min(130, playerPos.x + fx * 24));
    const z = Math.max(-130, Math.min(130, playerPos.z + fz * 24));
    this.position.set(x, groundHeightAt(x, z), z);
    this.state = 'IDLE';
    this.stateTimer = 3.2;
    this.active = true;
    this.group.visible = true;
  }

  public alertToNoise(pos: THREE.Vector3): void {
    if (!this.active) return;
    if (this.state === 'PATROL' || this.state === 'IDLE') {
      this.investigatePos.copy(pos);
      this.state = 'INVESTIGATE';
      this.stateTimer = 7.0;
    }
  }

  public update(
    dt: number,
    playerPos: THREE.Vector3,
    playerNoise: number,
    flashlightOn: boolean,
    inVehicle: boolean,
    vehicleHeadlights: boolean,
    playerIndoorsTower: boolean,
    towerDoorClosed: boolean,
    audio: AudioManager,
    onAttackPlayer: (damage: number) => void,
    elapsedSec: number,
  ): void {
    if (!this.active) {
      this.alertLevel = 0;
      return;
    }
    this.group.visible = true;
    this.attackCooldown = Math.max(0, this.attackCooldown - dt);
    this.soundCooldown = Math.max(0, this.soundCooldown - dt);

    const dx = playerPos.x - this.position.x;
    const dz = playerPos.z - this.position.z;
    const dist = Math.hypot(dx, dz);
    const playerProtectedInTower = playerIndoorsTower && towerDoorClosed && playerPos.y > 8.5;

    // Directional pan for spatial creature audio
    const pan = Math.max(-1, Math.min(1, dx / 22));
    const proximity = Math.max(0, Math.min(1, 1 - dist / 38));

    // Detection logic
    const visionRange = flashlightOn || (inVehicle && vehicleHeadlights) ? 32 : 16;
    const hearingRange = 10 + playerNoise * 28;
    const canDetect =
      !playerProtectedInTower &&
      (dist < visionRange || (dist < hearingRange && playerNoise > 0.28));

    // Headlight dazzle retreat counterplay
    if (inVehicle && vehicleHeadlights && dist < 13 && this.state === 'CHASE') {
      this.state = 'RETREAT';
      this.stateTimer = 5.5;
      audio.playCreatureSound('scream', pan, proximity);
    }

    // State Machine Transitions
    this.stateTimer -= dt;
    switch (this.state) {
      case 'IDLE': {
        this.alertLevel = Math.max(this.alertLevel, proximity * 0.45);
        if (canDetect && dist < 20) {
          this.state = 'CHASE';
          audio.playCreatureSound('sting', pan, proximity);
        } else if (this.stateTimer <= 0) {
          this.state = 'PATROL';
          this.patrolIdx = (this.patrolIdx + 1) % this.patrolPoints.length;
          this.targetPos.copy(this.patrolPoints[this.patrolIdx]);
        }
        break;
      }

      case 'PATROL': {
        this.moveToward(this.targetPos, 3.1, dt);
        if (Math.hypot(this.targetPos.x - this.position.x, this.targetPos.z - this.position.z) < 2.2) {
          this.state = 'IDLE';
          this.stateTimer = 2.0 + Math.random() * 2.5;
        }
        if (canDetect) {
          this.investigatePos.copy(playerPos);
          this.state = dist < 15 ? 'CHASE' : 'INVESTIGATE';
          this.stateTimer = 7.5;
          if (this.state === 'CHASE') audio.playCreatureSound('sting', pan, proximity);
        }
        break;
      }

      case 'INVESTIGATE': {
        this.moveToward(this.investigatePos, 4.3, dt);
        if (canDetect && dist < 18) {
          this.state = 'CHASE';
          audio.playCreatureSound('sting', pan, proximity);
        } else if (
          Math.hypot(this.investigatePos.x - this.position.x, this.investigatePos.z - this.position.z) < 2.5 ||
          this.stateTimer <= 0
        ) {
          this.state = 'SEARCH';
          this.stateTimer = 6.5;
        }
        break;
      }

      case 'SEARCH': {
        // Circle slowly around last known location
        const angle = elapsedSec * 0.7;
        const sx = this.investigatePos.x + Math.cos(angle) * 6;
        const sz = this.investigatePos.z + Math.sin(angle) * 6;
        this.moveToward(new THREE.Vector3(sx, 2, sz), 3.4, dt);
        if (this.soundCooldown <= 0) {
          this.soundCooldown = 3.5;
          audio.playCreatureSound('breath', pan, proximity);
        }
        if (canDetect && dist < 16) {
          this.state = 'CHASE';
          audio.playCreatureSound('sting', pan, proximity);
        } else if (this.stateTimer <= 0) {
          this.state = 'PATROL';
          this.targetPos.copy(this.patrolPoints[this.patrolIdx]);
        }
        break;
      }

      case 'CHASE': {
        if (playerProtectedInTower) {
          this.state = 'SEARCH';
          this.investigatePos.set(0, 2, 6);
          this.stateTimer = 6.0;
          break;
        }
        const chaseSpeed = inVehicle ? 7.2 : 5.35;
        this.moveToward(playerPos, chaseSpeed, dt);
        if (this.soundCooldown <= 0) {
          this.soundCooldown = 2.6;
          audio.playCreatureSound('breath', pan, Math.max(0.5, proximity));
        }
        if (dist < 2.15 && Math.abs(playerPos.y - this.position.y) < 2.2) {
          this.state = 'ATTACK';
          this.stateTimer = 0.9;
          if (this.attackCooldown <= 0) {
            this.attackCooldown = 2.2;
            audio.playCreatureSound('scream', pan, 1.0);
            onAttackPlayer(inVehicle ? 14 : 34);
          }
        } else if (dist > 44) {
          this.state = 'SEARCH';
          this.investigatePos.copy(playerPos);
          this.stateTimer = 5.0;
        }
        break;
      }

      case 'ATTACK': {
        if (this.stateTimer <= 0) {
          this.state = 'RETREAT';
          this.stateTimer = 4.2;
        }
        break;
      }

      case 'RETREAT': {
        // Run away from player into deep forest
        const awayX = this.position.x - (dx / (dist || 1)) * 28;
        const awayZ = this.position.z - (dz / (dist || 1)) * 28;
        this.moveToward(
          new THREE.Vector3(Math.max(-132, Math.min(132, awayX)), 2, Math.max(-132, Math.min(132, awayZ))),
          6.8,
          dt,
        );
        if (this.stateTimer <= 0) {
          this.state = 'PATROL';
          this.patrolIdx = (this.patrolIdx + 1) % this.patrolPoints.length;
          this.targetPos.copy(this.patrolPoints[this.patrolIdx]);
        }
        break;
      }
    }

    // Update tension & heartbeat audio
    const stateBoost = this.state === 'CHASE' || this.state === 'ATTACK' ? 0.35 : 0;
    this.alertLevel = THREE.MathUtils.damp(
      this.alertLevel,
      Math.min(1, proximity + stateBoost),
      4,
      dt,
    );
    audio.updateHeartbeat(this.alertLevel, elapsedSec);

    // Keep creature out of watchtower solid base center
    const towerDist = Math.hypot(this.position.x, this.position.z);
    if (towerDist < 4.5) {
      this.position.x = (this.position.x / (towerDist || 1)) * 4.5;
      this.position.z = (this.position.z / (towerDist || 1)) * 4.5;
    }

    // Ground & animate limbs
    this.position.y = groundHeightAt(this.position.x, this.position.z);
    this.group.position.copy(this.position);

    const moving = this.state !== 'IDLE' && this.state !== 'ATTACK';
    const animRate = this.state === 'CHASE' || this.state === 'RETREAT' ? 9.5 : 4.8;
    if (moving) {
      this.stalkPhase += dt * animRate;
    }
    const swing = moving ? Math.sin(this.stalkPhase) * 0.55 : 0;
    this.leftLeg.rotation.x = swing;
    this.rightLeg.rotation.x = -swing;
    this.leftArm.rotation.x = -swing * 0.85 - (this.state === 'CHASE' ? 0.65 : 0.15);
    this.rightArm.rotation.x = swing * 0.85 - (this.state === 'CHASE' ? 0.65 : 0.15);
    this.headGroup.rotation.z = Math.sin(elapsedSec * 2.1) * 0.14;
    this.eyeMat.emissiveIntensity = this.state === 'CHASE' ? 3.0 : 1.5;
  }

  private moveToward(target: THREE.Vector3, speed: number, dt: number): void {
    const dx = target.x - this.position.x;
    const dz = target.z - this.position.z;
    const len = Math.hypot(dx, dz);
    if (len < 0.05) return;
    const vx = (dx / len) * speed;
    const vz = (dz / len) * speed;
    this.position.x += vx * dt;
    this.position.z += vz * dt;
    const targetYaw = Math.atan2(dx, dz);
    this.group.rotation.y = targetYaw;
  }
}
