import * as THREE from 'three';
import { ProceduralTextureSet } from './ProceduralTextures';
import { groundHeightAt, roadDistanceAt } from './Terrain';

export interface CircleCollider {
  x: number;
  z: number;
  r: number;
  maxY?: number;
}

export interface BoxCollider {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  minY: number;
  maxY: number;
  isActive?: () => boolean;
}

export class ForestEnvironment {
  public group = new THREE.Group();
  public circleColliders: CircleCollider[] = [];
  public boxColliders: BoxCollider[] = [];

  // Interactive animated refs
  public towerDoorPivot = new THREE.Group();
  public towerDoorOpen = false;
  public cabinDoorPivot = new THREE.Group();
  public cabinDoorOpen = false;
  public cabinUnlocked = false;
  public exitGateLeftPivot = new THREE.Group();
  public exitGateRightPivot = new THREE.Group();
  public exitGateOpen = false;

  public towerChair: THREE.Group;
  public towerChairShifted = false;
  public beaconBulbMat: THREE.MeshStandardMaterial;
  public cctvScreenMat: THREE.MeshStandardMaterial;
  public radioDialMat: THREE.MeshStandardMaterial;
  public wreckedHazardLight: THREE.PointLight;

  private windUniform = { value: 0 };
  private timeUniform = { value: 0 };
  private foliageMaterials: THREE.MeshStandardMaterial[] = [];

  constructor(scene: THREE.Scene, textures: ProceduralTextureSet) {
    this.beaconBulbMat = new THREE.MeshStandardMaterial({
      color: 0x440808,
      emissive: 0x000000,
      roughness: 0.2,
    });
    this.cctvScreenMat = new THREE.MeshStandardMaterial({
      color: 0x102822,
      emissive: 0x124838,
      emissiveIntensity: 0.85,
      roughness: 0.15,
    });
    this.radioDialMat = new THREE.MeshStandardMaterial({
      color: 0x3b240b,
      emissive: 0xd97706,
      emissiveIntensity: 0.9,
      roughness: 0.3,
    });
    this.wreckedHazardLight = new THREE.PointLight(0xff6a1a, 1.4, 14, 1.8);
    this.towerChair = new THREE.Group();

    this.buildInstancedPineForest(textures);
    this.buildInstancedGrassAndRocks(textures);
    this.buildFallenLogs(textures);
    this.buildWatchtower(textures);
    this.buildNorthCabin(textures);
    this.buildWreckedPickup(textures);
    this.buildExitGateAndPerimeter(textures);

    scene.add(this.group);
  }

  private attachWindShader(mat: THREE.MeshStandardMaterial, amplitude = 0.25): void {
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = this.timeUniform;
      shader.uniforms.uWind = this.windUniform;
      shader.vertexShader =
        `uniform float uTime;\nuniform float uWind;\n` + shader.vertexShader;
      shader.vertexShader = shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
         float swayFactor = max(0.0, position.y) * ${amplitude.toFixed(2)};
         float phase = position.x * 0.5 + position.z * 0.5;
         #ifdef USE_INSTANCING
           phase += instanceMatrix[3][0] * 0.17 + instanceMatrix[3][2] * 0.23;
         #endif
         transformed.x += sin(uTime * 1.9 + phase) * swayFactor * uWind;
         transformed.z += cos(uTime * 1.4 + phase * 1.3) * swayFactor * 0.6 * uWind;`,
      );
    };
    this.foliageMaterials.push(mat);
  }

  private buildInstancedPineForest(textures: ProceduralTextureSet): void {
    const treeCount = 460;
    const trunkGeo = new THREE.CylinderGeometry(0.18, 0.38, 6.8, 7);
    trunkGeo.translate(0, 3.4, 0);
    const trunkMat = new THREE.MeshStandardMaterial({
      map: textures.barkAlbedo,
      bumpMap: textures.barkBump,
      bumpScale: 0.16,
      roughness: 0.94,
    });

    // Multi-tiered pine canopy merged into 3 cone tiers via single InstancedMesh per tier
    const coneLowGeo = new THREE.ConeGeometry(2.6, 5.2, 8);
    coneLowGeo.translate(0, 6.2, 0);
    const coneMidGeo = new THREE.ConeGeometry(2.0, 4.6, 8);
    coneMidGeo.translate(0, 8.8, 0);
    const coneTopGeo = new THREE.ConeGeometry(1.3, 4.0, 8);
    coneTopGeo.translate(0, 11.4, 0);

    const needleMat = new THREE.MeshStandardMaterial({
      map: textures.pineAlbedo,
      roughness: 0.88,
      metalness: 0.02,
    });
    this.attachWindShader(needleMat, 0.045);

    const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCount);
    const conesLow = new THREE.InstancedMesh(coneLowGeo, needleMat, treeCount);
    const conesMid = new THREE.InstancedMesh(coneMidGeo, needleMat, treeCount);
    const conesTop = new THREE.InstancedMesh(coneTopGeo, needleMat, treeCount);

    trunks.castShadow = true;
    trunks.receiveShadow = true;
    conesLow.castShadow = true;
    conesMid.castShadow = true;

    const dummy = new THREE.Object3D();
    const color = new THREE.Color();
    let placed = 0;
    let seed = 1337;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    while (placed < treeCount) {
      const x = (rand() - 0.5) * 310;
      const z = (rand() - 0.5) * 310;

      // Clear around Watchtower clearing, Cabin clearing, Exit Gate, and Mud Road
      if (Math.hypot(x - 2, z - 2) < 17) continue;
      if (Math.hypot(x + 52, z + 78) < 13) continue;
      if (Math.hypot(x - 18, z - 128) < 14) continue;
      if (Math.hypot(x + 48, z - 36) < 9) continue;
      if (roadDistanceAt(x, z) < 5.8) continue;

      const y = groundHeightAt(x, z) - 0.15;
      const s = 0.82 + rand() * 0.58;
      dummy.position.set(x, y, z);
      dummy.rotation.set((rand() - 0.5) * 0.06, rand() * Math.PI * 2, (rand() - 0.5) * 0.06);
      dummy.scale.set(s, s * (0.9 + rand() * 0.3), s);
      dummy.updateMatrix();

      trunks.setMatrixAt(placed, dummy.matrix);
      conesLow.setMatrixAt(placed, dummy.matrix);
      conesMid.setMatrixAt(placed, dummy.matrix);
      conesTop.setMatrixAt(placed, dummy.matrix);

      // Subtle biological tint variation per tree
      color.setHSL(0.32 + (rand() - 0.5) * 0.05, 0.25 + rand() * 0.14, 0.35 + rand() * 0.25);
      conesLow.setColorAt(placed, color);
      conesMid.setColorAt(placed, color);
      conesTop.setColorAt(placed, color);

      this.circleColliders.push({ x, z, r: 0.42 * s });
      placed++;
    }

    [trunks, conesLow, conesMid, conesTop].forEach((m) => {
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
      m.computeBoundingSphere();
      this.group.add(m);
    });
  }

  private buildInstancedGrassAndRocks(textures: ProceduralTextureSet): void {
    // 1. Forest undergrowth ferns / tall grass tufts
    const grassCount = 900;
    const bladeGeo = new THREE.ConeGeometry(0.18, 0.85, 4);
    bladeGeo.translate(0, 0.42, 0);
    const bladeMat = new THREE.MeshStandardMaterial({
      color: 0x263822,
      roughness: 0.9,
      side: THREE.DoubleSide,
    });
    this.attachWindShader(bladeMat, 0.22);

    const grass = new THREE.InstancedMesh(bladeGeo, bladeMat, grassCount);
    const dummy = new THREE.Object3D();
    const color = new THREE.Color();
    let seed = 4242;
    const rand = () => {
      seed = (seed * 48271) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    let idx = 0;
    while (idx < grassCount) {
      const x = (rand() - 0.5) * 260;
      const z = (rand() - 0.5) * 260;
      if (roadDistanceAt(x, z) < 3.6) continue;
      if (Math.hypot(x, z) < 7) continue;
      if (Math.hypot(x + 52, z + 78) < 6) continue;
      const y = groundHeightAt(x, z) - 0.05;
      dummy.position.set(x, y, z);
      dummy.rotation.set((rand() - 0.5) * 0.25, rand() * Math.PI * 2, (rand() - 0.5) * 0.25);
      const s = 0.7 + rand() * 0.9;
      dummy.scale.set(s * 1.4, s, s * 1.4);
      dummy.updateMatrix();
      grass.setMatrixAt(idx, dummy.matrix);
      color.setHSL(0.28 + rand() * 0.08, 0.3, 0.22 + rand() * 0.16);
      grass.setColorAt(idx, color);
      idx++;
    }
    grass.instanceMatrix.needsUpdate = true;
    if (grass.instanceColor) grass.instanceColor.needsUpdate = true;
    grass.computeBoundingSphere();
    this.group.add(grass);

    // 2. Mossy forest boulders
    const rockCount = 95;
    const rockGeo = new THREE.DodecahedronGeometry(1.1, 1);
    const rockMat = new THREE.MeshStandardMaterial({
      map: textures.rockAlbedo,
      roughness: 0.92,
      metalness: 0.05,
    });
    const rocks = new THREE.InstancedMesh(rockGeo, rockMat, rockCount);
    rocks.castShadow = true;
    rocks.receiveShadow = true;

    let rIdx = 0;
    while (rIdx < rockCount) {
      const x = (rand() - 0.5) * 270;
      const z = (rand() - 0.5) * 270;
      if (roadDistanceAt(x, z) < 5.5) continue;
      if (Math.hypot(x - 3, z - 3) < 16) continue;
      if (Math.hypot(x + 52, z + 78) < 11) continue;
      const y = groundHeightAt(x, z) - 0.25;
      const sx = 0.7 + rand() * 1.7;
      const sy = 0.5 + rand() * 1.0;
      const sz = 0.7 + rand() * 1.7;
      dummy.position.set(x, y, z);
      dummy.rotation.set(rand() * 2, rand() * 3, rand() * 2);
      dummy.scale.set(sx, sy, sz);
      dummy.updateMatrix();
      rocks.setMatrixAt(rIdx, dummy.matrix);
      this.circleColliders.push({ x, z, r: Math.max(sx, sz) * 0.95 });
      rIdx++;
    }
    rocks.instanceMatrix.needsUpdate = true;
    rocks.computeBoundingSphere();
    this.group.add(rocks);
  }

  private buildFallenLogs(textures: ProceduralTextureSet): void {
    const barkMat = new THREE.MeshStandardMaterial({
      map: textures.barkAlbedo,
      bumpMap: textures.barkBump,
      bumpScale: 0.14,
      roughness: 0.95,
    });
    const placements = [
      { x: -19, z: 12, rotY: 0.4, len: 7.5 },
      { x: 24, z: -24, rotY: 1.9, len: 8.5 },
      { x: -34, z: -42, rotY: 0.8, len: 6.8 },
      { x: 30, z: 48, rotY: 2.4, len: 9.0 },
      { x: -24, z: 68, rotY: 1.1, len: 7.2 },
    ];
    placements.forEach((p) => {
      const logGroup = new THREE.Group();
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.42, p.len, 8), barkMat);
      trunk.rotation.z = Math.PI / 2;
      trunk.castShadow = true;
      trunk.receiveShadow = true;
      logGroup.add(trunk);

      const branch = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.16, 2.2, 6), barkMat);
      branch.position.set(1.1, 0.5, 0.3);
      branch.rotation.set(0.4, 0.2, 0.7);
      logGroup.add(branch);

      logGroup.position.set(p.x, groundHeightAt(p.x, p.z) + 0.28, p.z);
      logGroup.rotation.y = p.rotY;
      this.group.add(logGroup);
    });
  }

  private buildWatchtower(textures: ProceduralTextureSet): void {
    const tower = new THREE.Group();
    const baseY = 2.0;
    const deckY = 9.0;

    const woodMat = new THREE.MeshStandardMaterial({
      map: textures.woodAlbebo,
      bumpMap: textures.woodBump,
      bumpScale: 0.12,
      roughness: 0.84,
      metalness: 0.04,
    });
    const darkMetalMat = new THREE.MeshStandardMaterial({
      map: textures.metalRustAlbedo,
      roughness: 0.55,
      metalness: 0.72,
    });
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0x9ec0d6,
      transparent: true,
      opacity: 0.26,
      roughness: 0.08,
      metalness: 0.05,
      depthWrite: false,
    });
    const concreteMat = new THREE.MeshStandardMaterial({
      map: textures.rockAlbedo,
      roughness: 0.92,
    });

    // 1. Ground concrete pads + 4 Heavy Timber Support Legs + Cross Bracing
    const cornerCoords = [
      [-4.4, -4.4],
      [4.4, -4.4],
      [-4.4, 4.4],
      [4.4, 4.4],
    ];
    cornerCoords.forEach(([cx, cz]) => {
      const pad = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.5, 1.1), concreteMat);
      pad.position.set(cx, baseY + 0.15, cz);
      pad.receiveShadow = true;
      tower.add(pad);

      const post = new THREE.Mesh(new THREE.BoxGeometry(0.42, deckY - baseY, 0.42), woodMat);
      post.position.set(cx, baseY + (deckY - baseY) / 2, cz);
      post.castShadow = true;
      post.receiveShadow = true;
      tower.add(post);

      this.circleColliders.push({ x: cx, z: cz, r: 0.45, maxY: deckY });
    });

    // Cross X-bracing beams between stilts
    const braceHeight = baseY + 3.5;
    for (let side = 0; side < 4; side++) {
      const beam = new THREE.Mesh(new THREE.BoxGeometry(8.8, 0.24, 0.24), woodMat);
      if (side < 2) {
        beam.position.set(0, braceHeight, side === 0 ? -4.4 : 4.4);
      } else {
        beam.rotation.y = Math.PI / 2;
        beam.position.set(side === 2 ? -4.4 : 4.4, braceHeight, 0);
      }
      tower.add(beam);
    }

    // 2. Exterior Breaker Box on SE Tower Leg (2.4, 2.0, 4.4 -> mounted at (4.1, 3.2, 4.7))
    const breakerBox = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.85, 0.28), darkMetalMat);
    breakerBox.position.set(4.1, baseY + 1.3, 4.75);
    tower.add(breakerBox);
    const breakerLever = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.28, 0.14), new THREE.MeshStandardMaterial({ color: 0xaa2222, roughness: 0.4 }));
    breakerLever.position.set(4.45, baseY + 1.35, 4.75);
    tower.add(breakerLever);

    // 3. Switchback Wooden Staircase (Flight A -> Mid-Landing -> Flight B -> Deck)
    // Flight A: x=8.0, z from 5.5 (y=2.0) to -1.2 (y=5.5)
    const stepsA = 14;
    for (let i = 0; i < stepsA; i++) {
      const t = (i + 0.5) / stepsA;
      const sz = 5.5 - t * 6.7;
      const sy = baseY + t * 3.5;
      const tread = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.14, 0.52), woodMat);
      tread.position.set(8.0, sy, sz);
      tread.castShadow = true;
      tread.receiveShadow = true;
      tower.add(tread);
    }
    // Flight A stringers
    const stringerLenA = Math.hypot(6.7, 3.5);
    const angleA = Math.atan2(3.5, 6.7);
    [-1.0, 1.0].forEach((ox) => {
      const s = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.25, stringerLenA), woodMat);
      s.position.set(8.0 + ox, baseY + 1.75 - 0.1, 2.15);
      s.rotation.x = angleA;
      tower.add(s);
    });

    // Mid-Landing platform: x in [5.0, 9.2], z in [-3.4, -1.2], y = 5.5
    const midLanding = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.24, 2.4), woodMat);
    midLanding.position.set(7.1, 5.42, -2.3);
    midLanding.castShadow = true;
    midLanding.receiveShadow = true;
    tower.add(midLanding);

    // Flight B: x=5.95, z from -1.2 (y=5.5) to 3.8 (y=9.0)
    const stepsB = 14;
    for (let i = 0; i < stepsB; i++) {
      const t = (i + 0.5) / stepsB;
      const sz = -1.2 + t * 5.0;
      const sy = 5.5 + t * 3.5;
      const tread = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.14, 0.44), woodMat);
      tread.position.set(5.95, sy, sz);
      tread.castShadow = true;
      tread.receiveShadow = true;
      tower.add(tread);
    }
    const stringerLenB = Math.hypot(5.0, 3.5);
    const angleB = Math.atan2(3.5, 5.0);
    [-0.9, 0.9].forEach((ox) => {
      const s = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.24, stringerLenB), woodMat);
      s.position.set(5.95 + ox, 7.15, 1.3);
      s.rotation.x = -angleB;
      tower.add(s);
    });

    // 4. Observation Deck Platform (10.2 x 10.2m at y = 9.0)
    const deckFloor = new THREE.Mesh(new THREE.BoxGeometry(10.2, 0.28, 10.2), woodMat);
    deckFloor.position.set(0, deckY - 0.14, 0);
    deckFloor.castShadow = true;
    deckFloor.receiveShadow = true;
    tower.add(deckFloor);

    // Deck Railings (leave East opening at x=5.0, z in [2.6, 4.9] for stair entry)
    const addRail = (x: number, z: number, lenX: number, lenZ: number) => {
      const topBar = new THREE.Mesh(new THREE.BoxGeometry(lenX, 0.1, lenZ), woodMat);
      topBar.position.set(x, deckY + 1.05, z);
      tower.add(topBar);
      const midBar = new THREE.Mesh(new THREE.BoxGeometry(lenX, 0.08, lenZ), woodMat);
      midBar.position.set(x, deckY + 0.55, z);
      tower.add(midBar);
    };
    addRail(0, -5.0, 10.2, 0.12); // North
    addRail(0, 5.0, 10.2, 0.12); // South
    addRail(-5.0, 0, 0.12, 10.2); // West
    addRail(5.0, -1.25, 0.12, 7.5); // East (leaves gap z in [2.5, 5.0])

    // Deck Perimeter Colliders (prevent walking off deck)
    this.boxColliders.push(
      { minX: -5.3, maxX: 5.3, minZ: -5.3, maxZ: -4.85, minY: 8.5, maxY: 11.5 },
      { minX: -5.3, maxX: 5.3, minZ: 4.85, maxZ: 5.3, minY: 8.5, maxY: 11.5 },
      { minX: -5.3, maxX: -4.85, minZ: -5.3, maxZ: 5.3, minY: 8.5, maxY: 11.5 },
      { minX: 4.85, maxX: 5.3, minZ: -5.3, maxZ: 2.5, minY: 8.5, maxY: 11.5 },
    );

    // 5. Observation Room Cabin (6.8 x 6.8m, walls y = 9.0 to 12.2, Panoramic Windows!)
    // Lower knee-walls (y=9.0 to 10.05) + upper window headers (y=11.75 to 12.2) + glass
    const wallThick = 0.22;
    // North, West, East solid lower + glass upper
    const addWindowWall = (x: number, z: number, w: number, d: number) => {
      const lower = new THREE.Mesh(new THREE.BoxGeometry(w, 1.05, d), woodMat);
      lower.position.set(x, deckY + 0.525, z);
      lower.castShadow = true;
      lower.receiveShadow = true;
      tower.add(lower);

      const header = new THREE.Mesh(new THREE.BoxGeometry(w, 0.45, d), woodMat);
      header.position.set(x, deckY + 2.975, z);
      tower.add(header);

      const glass = new THREE.Mesh(new THREE.BoxGeometry(w * 0.96, 1.7, d * 0.3), glassMat);
      glass.position.set(x, deckY + 1.9, z);
      glass.renderOrder = 2;
      tower.add(glass);
    };
    addWindowWall(0, -3.4, 6.8, wallThick); // North
    addWindowWall(-3.4, 0, wallThick, 6.8); // West
    addWindowWall(3.4, 0, wallThick, 6.8); // East

    // South wall split around doorway (x in [-0.75, 0.75])
    addWindowWall(-2.1, 3.4, 2.65, wallThick);
    addWindowWall(2.1, 3.4, 2.65, wallThick);
    const doorHeader = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.85, wallThick), woodMat);
    doorHeader.position.set(0, deckY + 2.775, 3.4);
    tower.add(doorHeader);

    // Observation Room Wall Colliders
    this.boxColliders.push(
      { minX: -3.55, maxX: 3.55, minZ: -3.55, maxZ: -3.25, minY: 8.8, maxY: 12.5 }, // North
      { minX: -3.55, maxX: -3.25, minZ: -3.55, maxZ: 3.55, minY: 8.8, maxY: 12.5 }, // West
      { minX: 3.25, maxX: 3.55, minZ: -3.55, maxZ: 3.55, minY: 8.8, maxY: 12.5 }, // East
      { minX: -3.55, maxX: -0.75, minZ: 3.25, maxZ: 3.55, minY: 8.8, maxY: 12.5 }, // South Left
      { minX: 0.75, maxX: 3.55, minZ: 3.25, maxZ: 3.55, minY: 8.8, maxY: 12.5 }, // South Right
      {
        minX: -0.75,
        maxX: 0.75,
        minZ: 3.25,
        maxZ: 3.55,
        minY: 8.8,
        maxY: 12.5,
        isActive: () => !this.towerDoorOpen,
      },
    );

    // Interactive Hinged Tower Door
    this.towerDoorPivot.position.set(-0.72, deckY, 3.4);
    const tDoorMesh = new THREE.Mesh(new THREE.BoxGeometry(1.42, 2.32, 0.1), woodMat);
    tDoorMesh.position.set(0.71, 1.16, 0);
    tDoorMesh.castShadow = true;
    const tKnob = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 8), darkMetalMat);
    tKnob.position.set(1.25, 1.05, 0.08);
    const tDoorGlass = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.75, 0.12), glassMat);
    tDoorGlass.position.set(0.71, 1.68, 0);
    this.towerDoorPivot.add(tDoorMesh, tKnob, tDoorGlass);
    tower.add(this.towerDoorPivot);

    // Pyramidal Roof
    const roof = new THREE.Mesh(new THREE.ConeGeometry(5.6, 2.3, 4), woodMat);
    roof.rotation.y = Math.PI / 4;
    roof.position.set(0, deckY + 4.3, 0);
    roof.castShadow = true;
    tower.add(roof);

    // Roof Rescue Beacon Mast (NW Deck Corner: -4.2, 9.0, -4.2)
    const mastPole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 4.6, 8), darkMetalMat);
    mastPole.position.set(-4.2, deckY + 2.3, -4.2);
    const beaconBulb = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 12), this.beaconBulbMat);
    beaconBulb.position.set(-4.2, deckY + 4.6, -4.2);
    const beaconPanel = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.65, 0.28), darkMetalMat);
    beaconPanel.position.set(-4.2, deckY + 1.15, -4.2);
    tower.add(mastPole, beaconBulb, beaconPanel);

    // 6. Observation Room Interior Furnishings:
    // A. Computer Desk & CCTV Monitor (0, 9.0, -2.5)
    const deskTop = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.1, 1.0), woodMat);
    deskTop.position.set(0, deckY + 0.78, -2.55);
    const monitorBody = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.56, 0.45), darkMetalMat);
    monitorBody.position.set(0, deckY + 1.12, -2.65);
    const monitorScreen = new THREE.Mesh(new THREE.PlaneGeometry(0.58, 0.42), this.cctvScreenMat);
    monitorScreen.position.set(0, deckY + 1.12, -2.41);
    const keyboard = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.04, 0.18), darkMetalMat);
    keyboard.position.set(0, deckY + 0.85, -2.25);
    tower.add(deskTop, monitorBody, monitorScreen, keyboard);

    // B. Shortwave Radio Station (-2.3, 9.0, -2.4)
    const radioTable = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.78, 0.9), woodMat);
    radioTable.position.set(-2.3, deckY + 0.39, -2.45);
    const radioBox = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.36, 0.38), darkMetalMat);
    radioBox.position.set(-2.3, deckY + 0.96, -2.5);
    const radioDial = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 0.12), this.radioDialMat);
    radioDial.position.set(-2.3, deckY + 0.99, -2.3);
    const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.02, 0.85, 6), darkMetalMat);
    antenna.position.set(-2.05, deckY + 1.45, -2.55);
    tower.add(radioTable, radioBox, radioDial, antenna);

    // C. Telephone Station (2.2, 9.0, -2.4)
    const phoneTable = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.78, 0.85), woodMat);
    phoneTable.position.set(2.2, deckY + 0.39, -2.45);
    const phoneBase = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.14, 0.24), new THREE.MeshStandardMaterial({ color: 0x171717, roughness: 0.4 }));
    phoneBase.position.set(2.2, deckY + 0.85, -2.4);
    const phoneHandset = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.07, 0.09), new THREE.MeshStandardMaterial({ color: 0x101010, roughness: 0.35 }));
    phoneHandset.position.set(2.2, deckY + 0.95, -2.4);
    tower.add(phoneTable, phoneBase, phoneHandset);

    // D. Bedroom Area (-2.35, 9.0, 1.35): Cot + Drawer Cabinet
    const bedFrame = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.42, 2.2), woodMat);
    bedFrame.position.set(-2.55, deckY + 0.21, 1.35);
    const mattress = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.16, 2.05), new THREE.MeshStandardMaterial({ color: 0x3a434a, roughness: 0.92 }));
    mattress.position.set(-2.55, deckY + 0.48, 1.35);
    const nightstand = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.68, 0.65), woodMat);
    nightstand.position.set(-2.6, deckY + 0.34, -0.3);
    tower.add(bedFrame, mattress, nightstand);

    // E. Kitchen & Flashlight Equipment Table (2.35, 9.0, 1.2)
    const kitchenCounter = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.85, 2.1), woodMat);
    kitchenCounter.position.set(2.55, deckY + 0.425, 1.3);
    const flashlightProp = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 0.28, 8), darkMetalMat);
    flashlightProp.rotation.z = Math.PI / 2;
    flashlightProp.position.set(2.4, deckY + 0.89, 0.85);
    const cannedFoodProp = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.14, 10), new THREE.MeshStandardMaterial({ color: 0x993322, roughness: 0.45 }));
    cannedFoodProp.position.set(2.45, deckY + 0.92, 1.65);
    tower.add(kitchenCounter, flashlightProp, cannedFoodProp);

    // F. Movable Chair (shifts during horror event!)
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.08, 0.55), woodMat);
    seat.position.y = 0.48;
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.58, 0.08), woodMat);
    back.position.set(0, 0.78, -0.23);
    this.towerChair.add(seat, back);
    [-0.22, 0.22].forEach((lx) => {
      [-0.22, 0.22].forEach((lz) => {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.48, 0.07), woodMat);
        leg.position.set(lx, 0.24, lz);
        this.towerChair.add(leg);
      });
    });
    this.towerChair.position.set(0, deckY, -1.55);
    tower.add(this.towerChair);

    // G. Wall Light Switch beside Entrance Door
    const lightSwitch = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 0.22, 0.08),
      new THREE.MeshStandardMaterial({ color: 0xd4d4d8, emissive: 0x222222, roughness: 0.4 }),
    );
    lightSwitch.position.set(1.15, deckY + 1.35, 3.25);
    tower.add(lightSwitch);

    this.group.add(tower);
  }

  private buildNorthCabin(textures: ProceduralTextureSet): void {
    const cx = -52;
    const cz = -78;
    const cy = 2.4;
    const cabin = new THREE.Group();
    cabin.position.set(cx, cy, cz);

    const woodMat = new THREE.MeshStandardMaterial({
      map: textures.woodAlbebo,
      bumpMap: textures.woodBump,
      bumpScale: 0.14,
      roughness: 0.88,
    });
    const darkMat = new THREE.MeshStandardMaterial({
      map: textures.metalRustAlbedo,
      roughness: 0.65,
      metalness: 0.5,
    });

    // Raised timber floor + porch (x: -4.2..4.2, z: -4.2..6.2)
    const floor = new THREE.Mesh(new THREE.BoxGeometry(8.4, 0.3, 10.4), woodMat);
    floor.position.set(0, 0.15, 1.0);
    floor.receiveShadow = true;
    cabin.add(floor);

    // Walls (height 3.1m)
    const addWall = (lx: number, lz: number, w: number, d: number, h = 3.1) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), woodMat);
      m.position.set(lx, 0.3 + h / 2, lz);
      m.castShadow = true;
      m.receiveShadow = true;
      cabin.add(m);
      this.boxColliders.push({
        minX: cx + lx - w / 2,
        maxX: cx + lx + w / 2,
        minZ: cz + lz - d / 2,
        maxZ: cz + lz + d / 2,
        minY: cy,
        maxY: cy + 3.5,
      });
    };

    addWall(0, -4.0, 8.2, 0.25); // North back wall
    addWall(-4.0, 0, 0.25, 8.2); // West wall
    addWall(4.0, 0, 0.25, 8.2); // East wall
    addWall(-2.35, 4.0, 3.5, 0.25); // South left
    addWall(2.35, 4.0, 3.5, 0.25); // South right

    const doorHeader = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.75, 0.25), woodMat);
    doorHeader.position.set(0, 3.02, 4.0);
    cabin.add(doorHeader);

    // Hinged Cabin Door
    this.cabinDoorPivot.position.set(-0.65, 0.3, 4.0);
    const cDoor = new THREE.Mesh(new THREE.BoxGeometry(1.3, 2.35, 0.1), woodMat);
    cDoor.position.set(0.65, 1.175, 0);
    cDoor.castShadow = true;
    this.cabinDoorPivot.add(cDoor);
    cabin.add(this.cabinDoorPivot);

    this.boxColliders.push({
      minX: cx - 0.7,
      maxX: cx + 0.7,
      minZ: cz + 3.85,
      maxZ: cz + 4.15,
      minY: cy,
      maxY: cy + 3.5,
      isActive: () => !this.cabinDoorOpen,
    });

    // Pitched Cabin Roof
    const roofL = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.2, 9.2), woodMat);
    roofL.position.set(-2.1, 4.1, 0.2);
    roofL.rotation.z = 0.42;
    const roofR = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.2, 9.2), woodMat);
    roofR.position.set(2.1, 4.1, 0.2);
    roofR.rotation.z = -0.42;
    cabin.add(roofL, roofR);

    // Desk, Drawer Lockbox & Lantern inside Cabin
    const desk = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.82, 0.95), woodMat);
    desk.position.set(0, 0.71, -2.5);
    const drawer = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.65, 0.85), darkMat);
    drawer.position.set(2.4, 0.625, -2.4);
    const lantern = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.13, 0.28, 8),
      new THREE.MeshStandardMaterial({ color: 0xffaa44, emissive: 0xff7722, emissiveIntensity: 1.5 }),
    );
    lantern.position.set(-0.6, 1.26, -2.4);
    cabin.add(desk, drawer, lantern);

    this.group.add(cabin);
  }

  private buildWreckedPickup(textures: ProceduralTextureSet): void {
    const wx = -48;
    const wz = 36;
    const wy = groundHeightAt(wx, wz);
    const wreck = new THREE.Group();
    wreck.position.set(wx, wy + 0.35, wz);
    wreck.rotation.set(0.08, 0.65, -0.14);

    const rustMat = new THREE.MeshStandardMaterial({
      map: textures.metalRustAlbedo,
      roughness: 0.72,
      metalness: 0.55,
    });
    const tireMat = new THREE.MeshStandardMaterial({ color: 0x161618, roughness: 0.9 });

    const body = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.85, 4.4), rustMat);
    body.position.y = 0.45;
    body.castShadow = true;
    const cab = new THREE.Mesh(new THREE.BoxGeometry(1.95, 0.85, 1.7), rustMat);
    cab.position.set(0, 1.25, -0.4);
    cab.castShadow = true;
    wreck.add(body, cab);

    [
      [-1.05, 0.1, 1.4],
      [1.05, 0.1, 1.4],
      [-1.05, 0.1, -1.4],
      [1.05, 0.1, -1.4],
    ].forEach(([tx, ty, tz]) => {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.28, 12), tireMat);
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(tx, ty, tz);
      wreck.add(wheel);
    });

    this.wreckedHazardLight.position.set(wx, wy + 1.1, wz);
    this.group.add(this.wreckedHazardLight);
    this.group.add(wreck);
    this.circleColliders.push({ x: wx, z: wz, r: 2.3 });
  }

  private buildExitGateAndPerimeter(textures: ProceduralTextureSet): void {
    const gx = 18;
    const gz = 128;
    const gy = groundHeightAt(gx, gz);
    const gate = new THREE.Group();
    gate.position.set(gx, gy, gz);

    const steelMat = new THREE.MeshStandardMaterial({
      map: textures.metalRustAlbedo,
      roughness: 0.48,
      metalness: 0.78,
    });
    const postMat = new THREE.MeshStandardMaterial({
      map: textures.rockAlbedo,
      roughness: 0.9,
    });

    // Concrete/steel pillars flanking road
    [-4.2, 4.2].forEach((px) => {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.8, 3.4, 0.8), postMat);
      post.position.set(px, 1.7, 0);
      post.castShadow = true;
      gate.add(post);
      this.circleColliders.push({ x: gx + px, z: gz, r: 0.7 });
    });

    // Overhead Forestry Sign
    const signBar = new THREE.Mesh(new THREE.BoxGeometry(9.2, 0.65, 0.3), steelMat);
    signBar.position.set(0, 3.5, 0);
    gate.add(signBar);

    // Swinging Left & Right Steel Gate Doors
    this.exitGateLeftPivot.position.set(-3.8, 0, 0);
    const leftLeaf = new THREE.Mesh(new THREE.BoxGeometry(3.7, 2.4, 0.14), steelMat);
    leftLeaf.position.set(1.85, 1.25, 0);
    this.exitGateLeftPivot.add(leftLeaf);

    this.exitGateRightPivot.position.set(3.8, 0, 0);
    const rightLeaf = new THREE.Mesh(new THREE.BoxGeometry(3.7, 2.4, 0.14), steelMat);
    rightLeaf.position.set(-1.85, 1.25, 0);
    this.exitGateRightPivot.add(rightLeaf);

    gate.add(this.exitGateLeftPivot, this.exitGateRightPivot);
    this.group.add(gate);

    // Gate collision when locked
    this.boxColliders.push({
      minX: gx - 4.0,
      maxX: gx + 4.0,
      minZ: gz - 0.5,
      maxZ: gz + 0.5,
      minY: gy - 1,
      maxY: gy + 4,
      isActive: () => !this.exitGateOpen,
    });
  }

  public getSurfaceYAt(x: number, z: number, currentY: number): number {
    let surface = groundHeightAt(x, z);

    // Watchtower Flight A stairs: x in [6.85, 9.15], z in [-1.25, 5.55]
    if (x >= 6.85 && x <= 9.15 && z >= -1.25 && z <= 5.55) {
      const t = Math.max(0, Math.min(1, (5.5 - z) / 6.7));
      const stairY = 2.0 + t * 3.5;
      if (Math.abs(currentY - stairY) < 2.2) {
        surface = Math.max(surface, stairY);
      }
    }

    // Watchtower Mid-Landing: x in [4.95, 9.25], z in [-3.45, -1.05]
    if (x >= 4.95 && x <= 9.25 && z >= -3.45 && z <= -1.05) {
      if (Math.abs(currentY - 5.5) < 2.2) {
        surface = Math.max(surface, 5.5);
      }
    }

    // Watchtower Flight B stairs: x in [4.95, 6.95], z in [-1.25, 3.9]
    if (x >= 4.95 && x <= 6.95 && z >= -1.25 && z <= 3.9) {
      const t = Math.max(0, Math.min(1, (z + 1.2) / 5.0));
      const stairY = 5.5 + t * 3.5;
      if (Math.abs(currentY - stairY) < 2.2) {
        surface = Math.max(surface, stairY);
      }
    }

    // Watchtower Observation Deck & Room Floor: x in [-5.1, 5.1], z in [-5.1, 5.1]
    if (x >= -5.15 && x <= 5.15 && z >= -5.15 && z <= 5.15) {
      if (currentY >= 7.1) {
        surface = Math.max(surface, 9.0);
      }
    }

    // North Cabin Porch & Interior Floor: x in [-56.2, -47.8], z in [-82.2, -71.8]
    if (x >= -56.2 && x <= -47.8 && z >= -82.2 && z <= -71.8) {
      surface = Math.max(surface, 2.7);
    }

    return surface;
  }

  public isPlayerIndoors(pos: THREE.Vector3): boolean {
    const inTower =
      pos.y >= 8.5 && pos.x >= -3.4 && pos.x <= 3.4 && pos.z >= -3.4 && pos.z <= 3.4;
    const inCabin =
      pos.x >= -56 && pos.x <= -48 && pos.z >= -82 && pos.z <= -74 && pos.y < 6.0;
    return inTower || inCabin;
  }

  public update(dt: number, elapsedSec: number, windStrength: number, beaconActive: boolean): void {
    this.timeUniform.value = elapsedSec;
    this.windUniform.value = windStrength;

    // Smooth door/gate animations
    const targetTowerAngle = this.towerDoorOpen ? -Math.PI * 0.58 : 0;
    this.towerDoorPivot.rotation.y = THREE.MathUtils.damp(
      this.towerDoorPivot.rotation.y,
      targetTowerAngle,
      7,
      dt,
    );

    const targetCabinAngle = this.cabinDoorOpen ? -Math.PI * 0.58 : 0;
    this.cabinDoorPivot.rotation.y = THREE.MathUtils.damp(
      this.cabinDoorPivot.rotation.y,
      targetCabinAngle,
      7,
      dt,
    );

    const targetGateAngle = this.exitGateOpen ? Math.PI * 0.48 : 0;
    this.exitGateLeftPivot.rotation.y = THREE.MathUtils.damp(
      this.exitGateLeftPivot.rotation.y,
      targetGateAngle,
      4,
      dt,
    );
    this.exitGateRightPivot.rotation.y = THREE.MathUtils.damp(
      this.exitGateRightPivot.rotation.y,
      -targetGateAngle,
      4,
      dt,
    );

    // Wrecked pickup flickering hazard light
    this.wreckedHazardLight.intensity = Math.sin(elapsedSec * 5.2) > 0.1 ? 1.8 : 0.15;

    // Roof rescue beacon emissive pulse
    if (beaconActive) {
      const pulse = Math.sin(elapsedSec * 6.0) > 0 ? 3.5 : 0.2;
      this.beaconBulbMat.emissive.setHex(0xff2222);
      this.beaconBulbMat.emissiveIntensity = pulse;
    } else {
      this.beaconBulbMat.emissiveIntensity = 0;
    }

    // Shift chair smoothly when horror event triggers
    if (this.towerChairShifted) {
      this.towerChair.position.x = THREE.MathUtils.damp(this.towerChair.position.x, 0.9, 5, dt);
      this.towerChair.position.z = THREE.MathUtils.damp(this.towerChair.position.z, -0.4, 5, dt);
      this.towerChair.rotation.y = THREE.MathUtils.damp(this.towerChair.rotation.y, 0.95, 5, dt);
    }
  }
}
