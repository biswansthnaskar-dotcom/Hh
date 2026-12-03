import * as THREE from 'three';

export class CameraController {
  public camera: THREE.PerspectiveCamera;
  public yaw = 0;
  public pitch = 0;
  public sensitivity = 1.0;

  private shakeIntensity = 0;
  private bobTimer = 0;
  private currentEyeHeight = 1.65;
  private targetPos = new THREE.Vector3();
  private lookTarget = new THREE.Vector3();
  private vehicleCamPos = new THREE.Vector3();

  constructor(fov: number, aspect: number) {
    this.camera = new THREE.PerspectiveCamera(fov, aspect, 0.08, 280);
  }

  public setFov(fov: number): void {
    this.camera.fov = fov;
    this.camera.updateProjectionMatrix();
  }

  public handleMouseMove(dx: number, dy: number): void {
    const sens = 0.0021 * this.sensitivity;
    this.yaw -= dx * sens;
    this.pitch -= dy * sens;
    const maxPitch = Math.PI * 0.46;
    this.pitch = Math.max(-maxPitch, Math.min(maxPitch, this.pitch));
  }

  public triggerShake(amount: number): void {
    this.shakeIntensity = Math.min(0.45, Math.max(this.shakeIntensity, amount));
  }

  public updateFirstPerson(
    dt: number,
    playerPos: THREE.Vector3,
    isMoving: boolean,
    isSprinting: boolean,
    isCrouching: boolean,
    elapsedSec: number,
  ): void {
    const targetHeight = isCrouching ? 1.02 : 1.68;
    this.currentEyeHeight = THREE.MathUtils.damp(this.currentEyeHeight, targetHeight, 10, dt);

    let bobY = 0;
    let bobX = 0;
    if (isMoving) {
      const rate = isSprinting ? 13.5 : isCrouching ? 6.5 : 9.2;
      const amp = isSprinting ? 0.065 : isCrouching ? 0.025 : 0.04;
      this.bobTimer += dt * rate;
      bobY = Math.sin(this.bobTimer) * amp;
      bobX = Math.cos(this.bobTimer * 0.5) * amp * 0.45;
    } else {
      // Subtle breathing sway while idle
      bobY = Math.sin(elapsedSec * 1.7) * 0.01;
    }

    this.shakeIntensity = Math.max(0, this.shakeIntensity - dt * 1.4);
    const shakeX = (Math.random() - 0.5) * this.shakeIntensity * 0.14;
    const shakeY = (Math.random() - 0.5) * this.shakeIntensity * 0.14;

    this.camera.position.set(
      playerPos.x + bobX + shakeX,
      playerPos.y + this.currentEyeHeight + bobY + shakeY,
      playerPos.z,
    );

    this.camera.rotation.order = 'YXZ';
    this.camera.rotation.y = this.yaw;
    this.camera.rotation.x = this.pitch;
    this.camera.rotation.z = 0;
  }

  public updateVehicleCamera(
    dt: number,
    vehiclePos: THREE.Vector3,
    vehicleYaw: number,
    speed: number,
  ): void {
    // Dynamic chase camera with subtle look offset from mouse yaw/pitch
    const backDist = 6.2 + Math.min(1.4, Math.abs(speed) * 0.07);
    const sideAngle = vehicleYaw + this.yaw * 0.35;
    const desiredX = vehiclePos.x - Math.sin(sideAngle) * backDist;
    const desiredZ = vehiclePos.z - Math.cos(sideAngle) * backDist;
    const desiredY = vehiclePos.y + 2.75 - this.pitch * 1.1;

    this.targetPos.set(desiredX, desiredY, desiredZ);
    if (this.vehicleCamPos.lengthSq() === 0) {
      this.vehicleCamPos.copy(this.targetPos);
    } else {
      this.vehicleCamPos.x = THREE.MathUtils.damp(this.vehicleCamPos.x, this.targetPos.x, 7, dt);
      this.vehicleCamPos.y = THREE.MathUtils.damp(this.vehicleCamPos.y, this.targetPos.y, 6, dt);
      this.vehicleCamPos.z = THREE.MathUtils.damp(this.vehicleCamPos.z, this.targetPos.z, 7, dt);
    }

    this.camera.position.copy(this.vehicleCamPos);
    this.lookTarget.set(
      vehiclePos.x + Math.sin(vehicleYaw) * 3.5,
      vehiclePos.y + 1.3,
      vehiclePos.z + Math.cos(vehicleYaw) * 3.5,
    );
    this.camera.lookAt(this.lookTarget);
  }

  public resetVehicleSmoothing(): void {
    this.vehicleCamPos.set(0, 0, 0);
  }
}
