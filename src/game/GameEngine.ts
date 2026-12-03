import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { VignetteShader } from 'three/addons/shaders/VignetteShader.js';

import { AudioManager } from './AudioManager';
import { CameraController } from './CameraController';
import { EnemyAI } from './EnemyAI';
import { ForestEnvironment } from './ForestEnvironment';
import { HorrorEvents } from './HorrorEvents';
import { InteractionSystem } from './InteractionSystem';
import { InventorySystem } from './InventorySystem';
import { LightingSystem } from './LightingSystem';
import { MissionCallbacks, MissionSystem } from './MissionSystem';
import { InputState, PlayerController } from './PlayerController';
import { createProceduralTextures, ProceduralTextureSet } from './ProceduralTextures';
import { SaveSystem } from './SaveSystem';
import { createTerrainMesh, groundHeightAt } from './Terrain';
import {
  DialogueMessage,
  EndingType,
  GameScreenState,
  GameSettings,
  HudSnapshot,
  ItemId,
  LoreDocument,
  SaveSlotData,
} from './types';
import { VehicleController } from './VehicleController';
import { WeatherSystem } from './WeatherSystem';

export interface EngineBridge {
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onScreenStateChange: (state: GameScreenState) => void;
}

export class GameEngine {
  private container: HTMLElement;
  private bridge: EngineBridge;
  private renderer: THREE.WebGLRenderer;
  private isSoftwareGl: boolean;
  private scene: THREE.Scene;
  private composer: EffectComposer | null = null;
  private bloomPass: UnrealBloomPass | null = null;

  private textures: ProceduralTextureSet;
  private audio: AudioManager;
  private camCtrl: CameraController;
  private lighting: LightingSystem;
  private weather: WeatherSystem;
  private env: ForestEnvironment;
  private player: PlayerController;
  private vehicle: VehicleController;
  private enemy: EnemyAI;
  private interactions: InteractionSystem;
  private inventory: InventorySystem;
  private horror: HorrorEvents;
  private missions: MissionSystem;
  private terrainMat: THREE.MeshStandardMaterial;

  private settings: GameSettings;
  private screenState: GameScreenState = 'menu';
  private timeOfNightHours = 18.5; // Starts at 18:30 dusk -> 06:00 dawn
  private elapsedSec = 0;
  private lastFrameTime = performance.now();
  private frameId = 0;
  private disposed = false;
  private hudSyncTimer = 0;

  // Modal / UI states
  private cctvOpen = false;
  private inventoryOpen = false;
  private activeDocument: LoreDocument | null = null;
  private ending: EndingType = null;
  private activeDialogue: DialogueMessage | null = null;
  private dialogueTimer = 0;
  private dialogueSeq = 1;

  private input: InputState = {
    forward: false,
    backward: false,
    left: false,
    right: false,
    sprint: false,
    crouch: false,
    jumpPressed: false,
  };
  private pointerLocked = false;

  constructor(
    container: HTMLElement,
    initialSettings: GameSettings,
    bridge: EngineBridge,
  ) {
    this.container = container;
    this.settings = { ...initialSettings };
    this.bridge = bridge;

    this.isSoftwareGl = (() => {
      const gl = document.createElement('canvas').getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.1;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2),
    );
    this.renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.camCtrl = new CameraController(
      this.settings.fov,
      (container.clientWidth || window.innerWidth) / (container.clientHeight || window.innerHeight),
    );
    this.camCtrl.sensitivity = this.settings.mouseSensitivity;

    this.textures = createProceduralTextures(this.renderer);
    this.audio = new AudioManager(this.settings);
    this.lighting = new LightingSystem(this.scene, this.renderer, this.isSoftwareGl);
    this.weather = new WeatherSystem(this.scene, this.settings.graphics);

    const terrain = createTerrainMesh(this.textures);
    this.terrainMat = terrain.material;
    this.scene.add(terrain.mesh);
    this.scene.add(terrain.roadMesh);

    this.env = new ForestEnvironment(this.scene, this.textures);
    this.player = new PlayerController(this.scene);
    this.vehicle = new VehicleController(this.scene, this.textures);
    this.enemy = new EnemyAI(this.scene);
    this.interactions = new InteractionSystem();
    this.inventory = new InventorySystem();
    this.horror = new HorrorEvents();
    this.missions = new MissionSystem();

    this.setupPostProcessing();
    this.applyGraphicsPreset(this.settings.graphics);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camCtrl.camera);
    }

    this.bindEvents();
    this.pushHudSnapshot();
    this.loop();
  }

  private setupPostProcessing(): void {
    if (this.isSoftwareGl) return;
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    const composer = new EffectComposer(this.renderer);
    composer.addPass(new RenderPass(this.scene, this.camCtrl.camera));
    const bloom = new UnrealBloomPass(new THREE.Vector2(w, h), 0.36, 0.5, 0.82);
    composer.addPass(bloom);
    const vignette = new ShaderPass(VignetteShader);
    vignette.uniforms['offset'].value = 0.92;
    vignette.uniforms['darkness'].value = 1.15;
    composer.addPass(vignette);
    this.composer = composer;
    this.bloomPass = bloom;
  }

  public applySettings(next: GameSettings): void {
    this.settings = { ...next };
    this.camCtrl.sensitivity = next.mouseSensitivity;
    this.camCtrl.setFov(next.fov);
    this.audio.updateSettings(next);
    this.applyGraphicsPreset(next.graphics);
  }

  private applyGraphicsPreset(preset: GameSettings['graphics']): void {
    this.weather.setGraphicsPreset(preset);
    if (!this.isSoftwareGl) {
      const ratio =
        preset === 'low'
          ? 0.8
          : preset === 'medium'
            ? 1.0
            : Math.min(window.devicePixelRatio, preset === 'ultra' ? 2 : 1.5);
      this.renderer.setPixelRatio(ratio);
      this.renderer.shadowMap.enabled = preset !== 'low';
      this.lighting.moonLight.castShadow = preset !== 'low';
      if (this.bloomPass) {
        this.bloomPass.enabled = preset === 'high' || preset === 'ultra';
      }
    }
  }

  private missionCallbacks(): MissionCallbacks {
    return {
      onDialogue: (msg) => {
        this.activeDialogue = { ...msg, id: this.dialogueSeq++ };
        this.dialogueTimer = msg.duration;
        this.pushHudSnapshot();
      },
      onOpenCCTV: () => {
        this.cctvOpen = true;
        this.unlockPointer();
        this.pushHudSnapshot();
      },
      onOpenDocument: (doc) => {
        this.activeDocument = doc;
        this.unlockPointer();
        this.pushHudSnapshot();
      },
      onAutoSave: () => {
        this.saveToSlot('autosave', 'Autosave Checkpoint');
      },
      onEnding: (ending) => {
        this.ending = ending;
        this.screenState = 'ended';
        this.unlockPointer();
        this.bridge.onScreenStateChange('ended');
        this.pushHudSnapshot();
      },
    };
  }

  public startNewGame(): void {
    this.audio.init();
    this.player.position.set(10, groundHeightAt(10, 17.5), 17.5);
    this.player.velocity.set(0, 0, 0);
    this.player.health = 100;
    this.player.stamina = 100;
    this.player.battery = 100;
    this.player.hasFlashlight = false;
    this.player.flashlightOn = false;
    this.camCtrl.yaw = 0.55; // Looking toward Watchtower entrance stairs
    this.camCtrl.pitch = 0.08;

    this.vehicle.position.set(14, groundHeightAt(14, 14), 14);
    this.vehicle.yaw = Math.PI * 0.92;
    this.vehicle.speed = 0;
    this.vehicle.fuel = 74;
    this.vehicle.occupied = false;
    this.vehicle.headlightsOn = true;

    this.env.towerDoorOpen = false;
    this.env.cabinDoorOpen = false;
    this.env.cabinUnlocked = false;
    this.env.exitGateOpen = false;
    this.env.towerChairShifted = false;

    this.enemy.active = false;
    this.enemy.group.visible = false;
    this.enemy.position.set(-42, 2, -48);
    this.enemy.state = 'PATROL';

    this.interactions.reset();
    this.inventory.reset();
    this.missions.reset();
    this.horror.stopPhoneRing();
    this.timeOfNightHours = 18.5;
    this.ending = null;
    this.cctvOpen = false;
    this.inventoryOpen = false;
    this.activeDocument = null;

    this.screenState = 'playing';
    this.bridge.onScreenStateChange('playing');
    this.missions.startIntro(this.missionCallbacks());
    this.saveToSlot('autosave', 'Autosave Checkpoint');
    this.requestPointerLock();
    this.pushHudSnapshot();
  }

  public loadFromSave(save: SaveSlotData): void {
    this.audio.init();
    this.player.position.set(save.playerPos.x, save.playerPos.y, save.playerPos.z);
    this.player.velocity.set(0, 0, 0);
    this.player.health = save.health;
    this.player.stamina = save.stamina;
    this.player.battery = save.battery;
    this.camCtrl.yaw = save.playerYaw;
    this.camCtrl.pitch = 0;

    this.vehicle.position.set(save.vehiclePos.x, save.vehiclePos.y, save.vehiclePos.z);
    this.vehicle.yaw = save.vehicleYaw;
    this.vehicle.fuel = save.vehicleFuel;
    this.vehicle.occupied = save.inVehicle;
    this.vehicle.speed = 0;

    this.timeOfNightHours = save.timeOfNightHours;
    this.missions.missionIndex = save.missionIndex;
    this.missions.flags = { ...save.flags };
    this.missions.powerOutage = save.powerOutage;
    this.missions.towerLightsOn = save.towerLightsOn;

    this.env.cabinUnlocked = save.cabinUnlocked;
    this.env.exitGateOpen = save.gateUnlocked;

    this.inventory.items = save.inventory.map((i) => ({ ...i }));
    this.inventory.discoveredDocIds = [...save.discoveredDocIds];
    this.player.hasFlashlight = this.inventory.hasItem('flashlight');

    // Sync interactable enabled states
    this.interactions.reset();
    if (this.player.hasFlashlight) {
      const fp = this.interactions.getItem('flashlight_pickup');
      if (fp) fp.enabled = false;
    }
    if (this.inventory.hasItem('cabin_key') || save.cabinUnlocked) {
      const ck = this.interactions.getItem('wrecked_cabin_key');
      if (ck) ck.enabled = false;
    }
    if (this.missions.flags.tookCabinLockbox) {
      const cd = this.interactions.getItem('cabin_drawer');
      if (cd) cd.enabled = false;
    }
    if (save.missionIndex >= 3) {
      this.enemy.active = true;
    }

    this.ending = null;
    this.cctvOpen = false;
    this.inventoryOpen = false;
    this.activeDocument = null;
    this.screenState = 'playing';
    this.bridge.onScreenStateChange('playing');
    this.requestPointerLock();
    this.pushHudSnapshot();
  }

  public saveToSlot(slotId: string, label: string): SaveSlotData {
    const mission = this.missions.getCurrentMission();
    const data: SaveSlotData = {
      slotId,
      label,
      savedAt: new Date().toISOString(),
      missionIndex: this.missions.missionIndex,
      missionTitle: mission.title,
      timeOfNightHours: this.timeOfNightHours,
      health: Math.round(this.player.health),
      stamina: Math.round(this.player.stamina),
      battery: Math.round(this.player.battery),
      vehicleFuel: Math.round(this.vehicle.fuel),
      playerPos: {
        x: this.player.position.x,
        y: this.player.position.y,
        z: this.player.position.z,
      },
      playerYaw: this.camCtrl.yaw,
      vehiclePos: {
        x: this.vehicle.position.x,
        y: this.vehicle.position.y,
        z: this.vehicle.position.z,
      },
      vehicleYaw: this.vehicle.yaw,
      inVehicle: this.vehicle.occupied,
      powerOutage: this.missions.powerOutage,
      towerLightsOn: this.missions.towerLightsOn,
      cabinUnlocked: this.env.cabinUnlocked,
      gateUnlocked: this.env.exitGateOpen,
      flags: { ...this.missions.flags },
      inventory: this.inventory.items.map((i) => ({ ...i })),
      discoveredDocIds: [...this.inventory.discoveredDocIds],
    };
    SaveSystem.writeSave(data);
    return data;
  }

  public resumeGame(): void {
    this.audio.init();
    this.screenState = 'playing';
    this.bridge.onScreenStateChange('playing');
    this.requestPointerLock();
    this.pushHudSnapshot();
  }

  public pauseGame(): void {
    if (this.screenState !== 'playing') return;
    this.screenState = 'paused';
    this.unlockPointer();
    this.clearHeldKeys();
    this.bridge.onScreenStateChange('paused');
    this.pushHudSnapshot();
  }

  public returnToMenu(): void {
    this.screenState = 'menu';
    this.unlockPointer();
    this.clearHeldKeys();
    this.vehicle.occupied = false;
    this.cctvOpen = false;
    this.inventoryOpen = false;
    this.activeDocument = null;
    this.bridge.onScreenStateChange('menu');
    this.pushHudSnapshot();
  }

  public closeSubModals(): void {
    this.cctvOpen = false;
    this.inventoryOpen = false;
    this.activeDocument = null;
    if (this.screenState === 'playing') {
      this.requestPointerLock();
    }
    this.pushHudSnapshot();
  }

  public openDocument(doc: LoreDocument): void {
    this.activeDocument = doc;
    this.inventoryOpen = false;
    this.unlockPointer();
    this.pushHudSnapshot();
  }

  public useInventoryItem(itemId: ItemId): void {
    if (!this.inventory.hasItem(itemId)) return;
    if (itemId === 'battery') {
      if (this.player.battery >= 99) return;
      this.inventory.consumeItem('battery');
      this.player.battery = Math.min(100, this.player.battery + 65);
      this.audio.playPickup();
    } else if (itemId === 'medkit') {
      if (this.player.health >= 99) return;
      this.inventory.consumeItem('medkit');
      this.player.health = Math.min(100, this.player.health + 50);
      this.audio.playPickup();
    } else if (itemId === 'canned_food') {
      this.inventory.consumeItem('canned_food');
      this.player.stamina = 100;
      this.player.health = Math.min(100, this.player.health + 15);
      this.audio.playPickup();
    } else if (itemId === 'fuel_can') {
      const dist = Math.hypot(
        this.player.position.x - this.vehicle.position.x,
        this.player.position.z - this.vehicle.position.z,
      );
      if (this.vehicle.occupied || dist < 6) {
        this.inventory.consumeItem('fuel_can');
        this.vehicle.fuel = Math.min(100, this.vehicle.fuel + 55);
        this.audio.playPickup();
      }
    }
    this.pushHudSnapshot();
  }

  public requestPointerLock(): void {
    const canvas = this.renderer.domElement;
    if (document.pointerLockElement !== canvas && canvas.requestPointerLock) {
      try {
        void canvas.requestPointerLock();
      } catch {
        // Ignore browser sandbox rejection
      }
    }
  }

  private unlockPointer(): void {
    if (document.pointerLockElement && document.exitPointerLock) {
      try {
        document.exitPointerLock();
      } catch {
        // Ignore
      }
    }
  }

  private clearHeldKeys(): void {
    this.input.forward = false;
    this.input.backward = false;
    this.input.left = false;
    this.input.right = false;
    this.input.sprint = false;
    this.input.crouch = false;
    this.input.jumpPressed = false;
  }

  private handleInteractAction(): void {
    if (this.screenState !== 'playing' || this.cctvOpen || this.inventoryOpen || this.activeDocument) {
      return;
    }

    const target = this.interactions.findBestTarget(
      this.player.position,
      this.camCtrl.camera,
      this.vehicle.position,
      this.vehicle.occupied,
    );

    if (this.vehicle.occupied) {
      if (target && target.id === 'south_exit_gate') {
        this.missions.handleInteract(
          target.id,
          this.player,
          this.env,
          this.inventory,
          this.interactions,
          this.enemy,
          this.horror,
          this.audio,
          this.camCtrl,
          this.missionCallbacks(),
        );
        return;
      }
      // Exit vehicle safely to driver left side
      this.vehicle.occupied = false;
      const sideX = Math.cos(this.vehicle.yaw) * 2.2;
      const sideZ = -Math.sin(this.vehicle.yaw) * 2.2;
      this.player.position.set(
        this.vehicle.position.x - sideX,
        groundHeightAt(this.vehicle.position.x - sideX, this.vehicle.position.z - sideZ),
        this.vehicle.position.z - sideZ,
      );
      this.camCtrl.resetVehicleSmoothing();
      this.audio.playDoorCreak(0);
      this.pushHudSnapshot();
      return;
    }

    if (!target) return;

    if (target.type === 'vehicle') {
      this.vehicle.occupied = true;
      this.player.flashlightOn = false;
      this.camCtrl.resetVehicleSmoothing();
      this.audio.playDoorCreak(0);
      this.pushHudSnapshot();
      return;
    }

    this.missions.handleInteract(
      target.id,
      this.player,
      this.env,
      this.inventory,
      this.interactions,
      this.enemy,
      this.horror,
      this.audio,
      this.camCtrl,
      this.missionCallbacks(),
    );
    this.pushHudSnapshot();
  }

  private onKeyDown = (e: KeyboardEvent): void => {
    if (e.code === 'Escape') {
      if (this.cctvOpen || this.inventoryOpen || this.activeDocument) {
        this.closeSubModals();
        return;
      }
      if (this.screenState === 'playing') {
        this.pauseGame();
      } else if (this.screenState === 'paused') {
        this.resumeGame();
      }
      return;
    }

    if (this.screenState !== 'playing') return;

    if (e.code === 'Tab') {
      e.preventDefault();
      if (this.cctvOpen || this.activeDocument) {
        this.closeSubModals();
        return;
      }
      this.inventoryOpen = !this.inventoryOpen;
      if (this.inventoryOpen) {
        this.unlockPointer();
        this.clearHeldKeys();
      } else {
        this.requestPointerLock();
      }
      this.pushHudSnapshot();
      return;
    }

    if (this.cctvOpen || this.inventoryOpen || this.activeDocument) return;

    switch (e.code) {
      case 'KeyW':
      case 'ArrowUp':
        this.input.forward = true;
        break;
      case 'KeyS':
      case 'ArrowDown':
        this.input.backward = true;
        break;
      case 'KeyA':
      case 'ArrowLeft':
        this.input.left = true;
        break;
      case 'KeyD':
      case 'ArrowRight':
        this.input.right = true;
        break;
      case 'ShiftLeft':
      case 'ShiftRight':
        this.input.sprint = true;
        break;
      case 'KeyC':
      case 'ControlLeft':
        this.input.crouch = true;
        break;
      case 'Space':
        this.input.jumpPressed = true;
        break;
      case 'KeyF':
        if (this.vehicle.occupied) {
          this.vehicle.toggleHeadlights(this.audio);
        } else {
          this.player.toggleFlashlight(this.audio);
        }
        this.pushHudSnapshot();
        break;
      case 'KeyE':
        this.handleInteractAction();
        break;
    }
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    switch (e.code) {
      case 'KeyW':
      case 'ArrowUp':
        this.input.forward = false;
        break;
      case 'KeyS':
      case 'ArrowDown':
        this.input.backward = false;
        break;
      case 'KeyA':
      case 'ArrowLeft':
        this.input.left = false;
        break;
      case 'KeyD':
      case 'ArrowRight':
        this.input.right = false;
        break;
      case 'ShiftLeft':
      case 'ShiftRight':
        this.input.sprint = false;
        break;
      case 'KeyC':
      case 'ControlLeft':
        this.input.crouch = false;
        break;
      case 'Space':
        this.input.jumpPressed = false;
        break;
    }
  };

  private onMouseMove = (e: MouseEvent): void => {
    if (
      this.screenState !== 'playing' ||
      !this.pointerLocked ||
      this.cctvOpen ||
      this.inventoryOpen ||
      this.activeDocument
    ) {
      return;
    }
    this.camCtrl.handleMouseMove(e.movementX, e.movementY);
  };

  private onPointerLockChange = (): void => {
    this.pointerLocked = document.pointerLockElement === this.renderer.domElement;
    this.pushHudSnapshot();
  };

  private onCanvasClick = (): void => {
    if (
      this.screenState === 'playing' &&
      !this.cctvOpen &&
      !this.inventoryOpen &&
      !this.activeDocument
    ) {
      this.audio.init();
      this.requestPointerLock();
    }
  };

  private onBlur = (): void => {
    this.clearHeldKeys();
  };

  private onResize = (): void => {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camCtrl.camera.aspect = w / h;
    this.camCtrl.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    if (this.composer) {
      this.composer.setSize(w, h);
    }
  };

  private bindEvents(): void {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('mousemove', this.onMouseMove);
    window.addEventListener('blur', this.onBlur);
    window.addEventListener('resize', this.onResize);
    document.addEventListener('pointerlockchange', this.onPointerLockChange);
    this.renderer.domElement.addEventListener('click', this.onCanvasClick);
  }

  private loop = (): void => {
    if (this.disposed) return;

    const now = performance.now();
    const rawDt = (now - this.lastFrameTime) / 1000;
    this.lastFrameTime = now;
    const dt = Math.min(rawDt, 0.05);
    this.elapsedSec += dt;

    this.stepSimulation(dt);
    this.renderFrame();

    if (this.isSoftwareGl) {
      this.afterDraw(this.loop);
    } else {
      this.frameId = requestAnimationFrame(this.loop);
    }
  };

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private stepSimulation(dt: number): void {
    if (this.screenState === 'menu') {
      // Atmospheric slow live-world orbital pan around Lookout Station 4 in rain
      const angle = this.elapsedSec * 0.085;
      const radius = 26;
      this.camCtrl.camera.position.set(
        Math.cos(angle) * radius,
        13.5 + Math.sin(this.elapsedSec * 0.25) * 1.4,
        Math.sin(angle) * radius,
      );
      this.camCtrl.camera.lookAt(0, 9.2, 0);
      this.weather.update(dt, this.camCtrl.camera.position, 22.5, false, this.audio);
      this.lighting.update(
        this.elapsedSec,
        22.5,
        this.weather.fogDensity,
        this.weather.lightningFlash,
        true,
        false,
        false,
        this.camCtrl.camera.position,
      );
      this.env.update(dt, this.elapsedSec, this.weather.windStrength, false);
      return;
    }

    if (this.screenState !== 'playing') {
      return;
    }

    const modalBlocking = this.cctvOpen || this.inventoryOpen || !!this.activeDocument;

    // Advance night clock slowly (approx 1 real sec = 1.6 in-game minutes)
    if (!modalBlocking) {
      this.timeOfNightHours = Math.min(29.8, this.timeOfNightHours + dt * 0.025);
    }

    const activeInput: InputState = modalBlocking
      ? {
          forward: false,
          backward: false,
          left: false,
          right: false,
          sprint: false,
          crouch: false,
          jumpPressed: false,
        }
      : this.input;

    this.player.update(
      dt,
      activeInput,
      this.camCtrl.yaw,
      this.camCtrl.camera,
      this.env,
      this.audio,
      this.vehicle.position,
      this.vehicle.occupied,
      this.elapsedSec,
    );

    this.vehicle.update(dt, activeInput, this.env, this.audio);

    if (this.vehicle.occupied) {
      this.player.position.copy(this.vehicle.position);
      this.camCtrl.updateVehicleCamera(
        dt,
        this.vehicle.position,
        this.vehicle.yaw,
        this.vehicle.speed,
      );
    } else {
      this.camCtrl.updateFirstPerson(
        dt,
        this.player.position,
        this.player.isMoving,
        this.player.isSprinting,
        this.player.isCrouching,
        this.elapsedSec,
      );
    }

    const indoors = this.env.isPlayerIndoors(this.player.position);
    this.weather.update(
      dt,
      this.player.position,
      this.timeOfNightHours,
      indoors,
      this.audio,
    );

    // Wet ground reflection modulation during heavy rain
    this.terrainMat.roughness = Math.max(0.28, 0.82 - this.weather.rainIntensity * 0.45);

    this.lighting.update(
      this.elapsedSec,
      this.timeOfNightHours,
      this.weather.fogDensity,
      this.weather.lightningFlash,
      this.missions.towerLightsOn,
      this.missions.powerOutage,
      this.missions.beaconActive,
      this.player.position,
    );

    this.env.update(dt, this.elapsedSec, this.weather.windStrength, this.missions.beaconActive);

    const cb = this.missionCallbacks();
    this.enemy.update(
      dt,
      this.player.position,
      this.player.noiseLevel,
      this.player.flashlightOn,
      this.vehicle.occupied,
      this.vehicle.headlightsOn,
      indoors && this.player.position.y > 8.5,
      !this.env.towerDoorOpen,
      this.audio,
      (damage) => {
        this.player.health = Math.max(0, this.player.health - damage);
        this.camCtrl.triggerShake(0.42);
        if (this.player.health <= 0) {
          this.ending = 'caught_in_dark';
          this.screenState = 'ended';
          this.unlockPointer();
          this.bridge.onScreenStateChange('ended');
        }
        this.pushHudSnapshot();
      },
      this.elapsedSec,
    );

    this.horror.update(
      dt,
      this.player,
      this.env,
      this.enemy,
      this.audio,
      this.camCtrl,
      this.missions.missionIndex,
      cb.onDialogue,
    );

    this.missions.update(dt, cb);

    // Dialogue timeout
    if (this.activeDialogue) {
      this.dialogueTimer -= dt;
      if (this.dialogueTimer <= 0) {
        this.activeDialogue = null;
      }
    }

    // Clear edge-triggered jump
    this.input.jumpPressed = false;

    this.hudSyncTimer += dt;
    if (this.hudSyncTimer >= 0.08) {
      this.hudSyncTimer = 0;
      this.pushHudSnapshot();
    }
  }

  private renderFrame(): void {
    const useComposer =
      !this.isSoftwareGl &&
      this.composer !== null &&
      (this.settings.graphics === 'high' || this.settings.graphics === 'ultra');

    if (useComposer && this.composer) {
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camCtrl.camera);
    }
  }

  private pushHudSnapshot(): void {
    const mission = this.missions.getCurrentMission();
    const target =
      this.screenState === 'playing'
        ? this.interactions.findBestTarget(
            this.player.position,
            this.camCtrl.camera,
            this.vehicle.position,
            this.vehicle.occupied,
          )
        : null;

    const weatherLabel =
      this.weather.rainIntensity > 0.78
        ? 'Severe Thunderstorm'
        : this.weather.rainIntensity > 0.55
          ? 'Heavy Squall'
          : 'Misty Rain';

    let objective = mission.objective;
    if (this.missions.beaconActive && this.missions.rescueHoldTimer > 0) {
      objective = `Hold Station 4 until Air Rescue arrives (${Math.ceil(this.missions.rescueHoldTimer)}s)`;
    }

    this.bridge.onHudUpdate({
      health: Math.round(this.player.health),
      stamina: Math.round(this.player.stamina),
      battery: Math.round(this.player.battery),
      flashlightOn: this.player.flashlightOn,
      flashlightFlickering: this.player.flashlightFlicker,
      isCrouching: this.player.isCrouching,
      isSprinting: this.player.isSprinting,
      inVehicle: this.vehicle.occupied,
      vehicleSpeedKmh: Math.round(Math.abs(this.vehicle.speed) * 3.8),
      vehicleFuel: Math.round(this.vehicle.fuel),
      vehicleHeadlights: this.vehicle.headlightsOn,
      timeOfNightHours: this.timeOfNightHours,
      weatherLabel,
      powerOutage: this.missions.powerOutage,
      radioStatus: this.missions.radioStatus,
      missionIndex: this.missions.missionIndex,
      missionTitle: mission.title,
      missionObjective: objective,
      missionHint: mission.hint,
      interactPrompt: target
        ? { id: target.id, label: target.label, sublabel: target.sublabel }
        : this.vehicle.occupied
          ? { id: 'exit_truck', label: 'Ranger Utility Truck', sublabel: 'Exit Vehicle [E]' }
          : null,
      activeDialogue: this.activeDialogue,
      inventory: this.inventory.items.map((i) => ({ ...i })),
      discoveredDocs: this.inventory.getDiscoveredDocs(),
      enemyAlertLevel: this.enemy.alertLevel,
      enemyState: this.enemy.state,
      pointerLocked: this.pointerLocked,
      cctvOpen: this.cctvOpen,
      activeDocument: this.activeDocument,
      inventoryOpen: this.inventoryOpen,
      ending: this.ending,
    });
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('mousemove', this.onMouseMove);
    window.removeEventListener('blur', this.onBlur);
    window.removeEventListener('resize', this.onResize);
    document.removeEventListener('pointerlockchange', this.onPointerLockChange);
    this.renderer.domElement.removeEventListener('click', this.onCanvasClick);
    this.weather.dispose();
    this.textures.dispose();
    this.audio.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
