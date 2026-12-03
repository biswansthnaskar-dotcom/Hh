import * as THREE from 'three';
import { ProceduralTextureSet } from './ProceduralTextures';

export interface RoadPoint {
  x: number;
  z: number;
}

// Winding mud road network connecting Watchtower -> Wrecked Pickup -> North Cabin -> South Exit Gate
const ROAD_MAIN: RoadPoint[] = [
  { x: 18, z: 132 }, // South Exit Gate
  { x: 16, z: 95 },
  { x: 12, z: 58 },
  { x: 14, z: 20 }, // Watchtower Base / Truck Parking
  { x: 4, z: 22 },
  { x: -22, z: 30 },
  { x: -48, z: 36 }, // Wrecked Pickup
  { x: -58, z: 12 },
  { x: -56, z: -18 },
  { x: -54, z: -48 },
  { x: -52, z: -72 }, // North Cabin approach
];

function distToSegmentSq(
  px: number,
  pz: number,
  ax: number,
  az: number,
  bx: number,
  bz: number,
): number {
  const dx = bx - ax;
  const dz = bz - az;
  const lenSq = dx * dx + dz * dz;
  if (lenSq === 0) return (px - ax) * (px - ax) + (pz - az) * (pz - az);
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / lenSq));
  const cx = ax + t * dx;
  const cz = az + t * dz;
  return (px - cx) * (px - cx) + (pz - cz) * (pz - cz);
}

export function roadDistanceAt(x: number, z: number): number {
  let minSq = Infinity;
  for (let i = 0; i < ROAD_MAIN.length - 1; i++) {
    const a = ROAD_MAIN[i];
    const b = ROAD_MAIN[i + 1];
    const dSq = distToSegmentSq(x, z, a.x, a.z, b.x, b.z);
    if (dSq < minSq) minSq = dSq;
  }
  return Math.sqrt(minSq);
}

export function groundHeightAt(x: number, z: number): number {
  // Base rolling forest hills
  const ridge =
    Math.sin(x * 0.025) * Math.cos(z * 0.022) * 3.2 +
    Math.sin(x * 0.06 + 1.3) * Math.sin(z * 0.055) * 1.1 +
    Math.cos((x + z) * 0.015) * 2.0;

  let h = 2.0 + ridge;

  // Flatten Watchtower clearing around (0, 0) + truck parking (14, 14)
  const dTower = Math.hypot(x - 4, z - 4);
  if (dTower < 26) {
    const t = Math.max(0, Math.min(1, (dTower - 14) / 12));
    const smooth = t * t * (3 - 2 * t);
    h = 2.0 * (1 - smooth) + h * smooth;
  }

  // Flatten North Cabin clearing around (-52, -78)
  const dCabin = Math.hypot(x + 52, z + 78);
  if (dCabin < 18) {
    const t = Math.max(0, Math.min(1, (dCabin - 9) / 9));
    const smooth = t * t * (3 - 2 * t);
    h = 2.4 * (1 - smooth) + h * smooth;
  }

  // Flatten South Exit Gate clearing around (18, 128)
  const dGate = Math.hypot(x - 18, z - 128);
  if (dGate < 20) {
    const t = Math.max(0, Math.min(1, (dGate - 10) / 10));
    const smooth = t * t * (3 - 2 * t);
    h = 1.8 * (1 - smooth) + h * smooth;
  }

  // Smooth mud road grade
  const rDist = roadDistanceAt(x, z);
  if (rDist < 7.5) {
    const t = Math.max(0, Math.min(1, (rDist - 3.2) / 4.3));
    const smooth = t * t * (3 - 2 * t);
    const roadElev = 1.95 + Math.sin(z * 0.018) * 0.55;
    h = roadElev * (1 - smooth) + h * smooth;
  }

  // Natural perimeter mountain ridge beyond radius 148m (prevents empty void)
  const edgeDist = Math.max(Math.abs(x), Math.abs(z));
  if (edgeDist > 142) {
    const wall = Math.min(35, (edgeDist - 142) * 0.55);
    h += wall;
  }

  return h;
}

export function createTerrainMesh(textures: ProceduralTextureSet): {
  mesh: THREE.Mesh;
  material: THREE.MeshStandardMaterial;
  roadMesh: THREE.Mesh;
} {
  const size = 440;
  const segs = 160;
  const geo = new THREE.PlaneGeometry(size, size, segs, segs);
  geo.rotateX(-Math.PI / 2);

  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const y = groundHeightAt(x, z);
    pos.setY(i, y);

    const rDist = roadDistanceAt(x, z);
    if (rDist < 3.6) {
      // Dark wet mud road tint
      colors[i * 3] = 0.52;
      colors[i * 3 + 1] = 0.44;
      colors[i * 3 + 2] = 0.36;
    } else if (rDist < 6.0) {
      const blend = (rDist - 3.6) / 2.4;
      colors[i * 3] = 0.52 * (1 - blend) + 0.78 * blend;
      colors[i * 3 + 1] = 0.44 * (1 - blend) + 0.85 * blend;
      colors[i * 3 + 2] = 0.36 * (1 - blend) + 0.74 * blend;
    } else {
      const shade = 0.72 + Math.sin(x * 0.13 + z * 0.17) * 0.14;
      colors[i * 3] = shade * 0.92;
      colors[i * 3 + 1] = shade;
      colors[i * 3 + 2] = shade * 0.85;
    }
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();

  const material = new THREE.MeshStandardMaterial({
    map: textures.groundAlbedo,
    bumpMap: textures.groundBump,
    bumpScale: 0.18,
    vertexColors: true,
    roughness: 0.78, // modulated lower during rain for wet reflections
    metalness: 0.06,
  });

  const mesh = new THREE.Mesh(geo, material);
  mesh.receiveShadow = true;

  // Raised wet mud ribbon along road polyline for crisp tire-rut texture + specular sheen
  const roadCurvePoints = ROAD_MAIN.map((p) => new THREE.Vector3(p.x, groundHeightAt(p.x, p.z) + 0.04, p.z));
  const roadCurve = new THREE.CatmullRomCurve3(roadCurvePoints);
  const roadSamples = 140;
  const roadPositions: number[] = [];
  const roadUvs: number[] = [];
  const roadIndices: number[] = [];
  const halfWidth = 3.1;

  for (let i = 0; i <= roadSamples; i++) {
    const t = i / roadSamples;
    const pt = roadCurve.getPointAt(t);
    const tan = roadCurve.getTangentAt(t);
    const rightX = -tan.z;
    const rightZ = tan.x;
    const len = Math.hypot(rightX, rightZ) || 1;
    const nx = (rightX / len) * halfWidth;
    const nz = (rightZ / len) * halfWidth;

    const lx = pt.x - nx;
    const lz = pt.z - nz;
    const rx = pt.x + nx;
    const rz = pt.z + nz;

    roadPositions.push(lx, groundHeightAt(lx, lz) + 0.045, lz);
    roadPositions.push(rx, groundHeightAt(rx, rz) + 0.045, rz);
    roadUvs.push(0, t * 28, 1, t * 28);

    if (i < roadSamples) {
      const base = i * 2;
      roadIndices.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);
    }
  }

  const roadGeo = new THREE.BufferGeometry();
  roadGeo.setAttribute('position', new THREE.Float32BufferAttribute(roadPositions, 3));
  roadGeo.setAttribute('uv', new THREE.Float32BufferAttribute(roadUvs, 2));
  roadGeo.setIndex(roadIndices);
  roadGeo.computeVertexNormals();

  const roadMat = new THREE.MeshStandardMaterial({
    map: textures.mudAlbedo,
    roughness: 0.28, // wet mud reflects headlights & moonlight
    metalness: 0.12,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });

  const roadMesh = new THREE.Mesh(roadGeo, roadMat);
  roadMesh.receiveShadow = true;

  return { mesh, material, roadMesh };
}
