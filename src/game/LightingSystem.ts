import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

export class LightingSystem {
  public hemiLight: THREE.HemisphereLight;
  public moonLight: THREE.DirectionalLight;
  public lightningLight: THREE.DirectionalLight;
  public towerInteriorLight: THREE.PointLight;
  public towerDeckLight: THREE.PointLight;
  public cabinLanternLight: THREE.PointLight;
  public beaconLight: THREE.PointLight;
  public fog: THREE.FogExp2;

  private skyColor = new THREE.Color('#091018');
  private duskColor = new THREE.Color('#1c2230');
  private midnightColor = new THREE.Color('#05080d');
  private dawnColor = new THREE.Color('#253344');

  constructor(scene: THREE.Scene, renderer: THREE.WebGLRenderer, isSoftwareGl: boolean) {
    // Mandatory procedural RoomEnvironment for PBR specular response
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    scene.environment = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environmentIntensity = 0.25;
    pmremGenerator.dispose();

    this.fog = new THREE.FogExp2('#070b11', 0.022);
    scene.fog = this.fog;
    scene.background = this.skyColor.clone();

    // Cool/warm hemisphere contrast
    this.hemiLight = new THREE.HemisphereLight(0x3a5270, 0x161a14, 0.45);
    scene.add(this.hemiLight);

    // Moonlight directional key caster
    this.moonLight = new THREE.DirectionalLight(0x9bb8dc, 0.85);
    this.moonLight.position.set(45, 70, -35);
    this.moonLight.castShadow = !isSoftwareGl;
    this.moonLight.shadow.mapSize.set(1024, 1024);
    this.moonLight.shadow.camera.near = 1;
    this.moonLight.shadow.camera.far = 160;
    const d = 48;
    this.moonLight.shadow.camera.left = -d;
    this.moonLight.shadow.camera.right = d;
    this.moonLight.shadow.camera.top = d;
    this.moonLight.shadow.camera.bottom = -d;
    this.moonLight.shadow.bias = -0.0005;
    this.moonLight.shadow.normalBias = 0.02;
    scene.add(this.moonLight);
    scene.add(this.moonLight.target);

    // Storm lightning flash light
    this.lightningLight = new THREE.DirectionalLight(0xcbe0ff, 0);
    this.lightningLight.position.set(-40, 80, 30);
    scene.add(this.lightningLight);

    // Watchtower warm tungsten observation room light
    this.towerInteriorLight = new THREE.PointLight(0xffb86b, 3.2, 16, 1.6);
    this.towerInteriorLight.position.set(0, 11.7, 0);
    scene.add(this.towerInteriorLight);

    // Watchtower exterior floodlight
    this.towerDeckLight = new THREE.PointLight(0xffcf8f, 2.4, 24, 1.5);
    this.towerDeckLight.position.set(0, 11.5, 4.4);
    scene.add(this.towerDeckLight);

    // Abandoned cabin eerie lantern
    this.cabinLanternLight = new THREE.PointLight(0xff9248, 2.2, 14, 1.8);
    this.cabinLanternLight.position.set(-52, 4.6, -78);
    scene.add(this.cabinLanternLight);

    // Watchtower roof rescue beacon light
    this.beaconLight = new THREE.PointLight(0xff2e2e, 0, 42, 1.4);
    this.beaconLight.position.set(-4.2, 13.6, -4.2);
    scene.add(this.beaconLight);
  }

  public update(
    timeSec: number,
    timeOfNightHours: number,
    fogDensity: number,
    lightningFlash: number,
    towerLightsOn: boolean,
    powerOutage: boolean,
    beaconActive: boolean,
    playerPos: THREE.Vector3,
  ): void {
    // Keep moonlight shadow frustum centered near player for crisp local shadows
    this.moonLight.target.position.set(playerPos.x, 0, playerPos.z);
    this.moonLight.position.set(playerPos.x + 38, 64, playerPos.z - 28);

    // Day/Night sky progression: 18:00 (dusk) -> 24:00 (midnight) -> 30:00 (06:00 dawn)
    if (timeOfNightHours < 20.5) {
      const t = (timeOfNightHours - 18) / 2.5;
      this.skyColor.copy(this.duskColor).lerp(this.midnightColor, t);
      this.moonLight.intensity = 0.9 - t * 0.25;
      this.hemiLight.intensity = 0.55 - t * 0.22;
    } else if (timeOfNightHours < 27.5) {
      this.skyColor.copy(this.midnightColor);
      this.moonLight.intensity = 0.65;
      this.hemiLight.intensity = 0.34;
    } else {
      const t = Math.min(1, (timeOfNightHours - 27.5) / 2.5);
      this.skyColor.copy(this.midnightColor).lerp(this.dawnColor, t);
      this.moonLight.intensity = 0.65 + t * 0.85;
      this.hemiLight.intensity = 0.34 + t * 0.46;
    }

    // Lightning flash modulation
    this.lightningLight.intensity = lightningFlash * 4.5;
    if (lightningFlash > 0.05) {
      this.skyColor.lerp(new THREE.Color('#7a94b8'), lightningFlash * 0.55);
    }

    if (this.fog.color) {
      this.fog.color.copy(this.skyColor);
      this.fog.density = fogDensity;
    }

    // Watchtower lights
    const lightsEnabled = towerLightsOn && !powerOutage;
    const subtleFlicker = lightsEnabled ? 0.94 + Math.sin(timeSec * 19) * 0.03 + Math.sin(timeSec * 43) * 0.03 : 0;
    this.towerInteriorLight.intensity = lightsEnabled ? 3.4 * subtleFlicker : 0;
    this.towerDeckLight.intensity = lightsEnabled ? 2.6 * subtleFlicker : 0;

    // Cabin lantern subtle breathing flicker
    this.cabinLanternLight.intensity = 1.9 + Math.sin(timeSec * 7.2) * 0.25 + Math.cos(timeSec * 13.7) * 0.12;

    // Roof rescue beacon pulse
    if (beaconActive) {
      this.beaconLight.intensity = Math.sin(timeSec * 6.0) > 0 ? 5.5 : 0.4;
    } else {
      this.beaconLight.intensity = 0;
    }
  }
}
