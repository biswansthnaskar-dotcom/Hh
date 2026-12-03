import * as THREE from 'three';

export interface ProceduralTextureSet {
  woodAlbebo: THREE.CanvasTexture;
  woodBump: THREE.CanvasTexture;
  barkAlbedo: THREE.CanvasTexture;
  barkBump: THREE.CanvasTexture;
  pineAlbedo: THREE.CanvasTexture;
  groundAlbedo: THREE.CanvasTexture;
  groundBump: THREE.CanvasTexture;
  mudAlbedo: THREE.CanvasTexture;
  metalRustAlbedo: THREE.CanvasTexture;
  rockAlbedo: THREE.CanvasTexture;
  truckPaintAlbedo: THREE.CanvasTexture;
  radialShadow: THREE.CanvasTexture;
  dispose: () => void;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  isColor: boolean,
  maxAnisotropy: number,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = Math.min(8, maxAnisotropy);
  tex.needsUpdate = true;
  return tex;
}

// Deterministic pseudo-random for crisp repeatable procedural textures
function hash2(x: number, y: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

export function createProceduralTextures(renderer: THREE.WebGLRenderer): ProceduralTextureSet {
  const maxAniso = renderer.capabilities.getMaxAnisotropy();

  // 1. Weathered Watchtower Wood Planks (Albedo + Bump)
  const [woodC, woodCtx] = makeCanvas(512, 512);
  const [woodBC, woodBCtx] = makeCanvas(512, 512);
  woodCtx.fillStyle = '#4a3525';
  woodCtx.fillRect(0, 0, 512, 512);
  woodBCtx.fillStyle = '#808080';
  woodBCtx.fillRect(0, 0, 512, 512);

  const plankCount = 8;
  const plankH = 512 / plankCount;
  for (let p = 0; p < plankCount; p++) {
    const y0 = p * plankH;
    const tone = (hash2(p, 1) - 0.5) * 22;
    const r = Math.max(25, Math.min(110, 76 + tone));
    const g = Math.max(18, Math.min(85, 53 + tone * 0.7));
    const b = Math.max(12, Math.min(60, 36 + tone * 0.5));
    woodCtx.fillStyle = `rgb(${r | 0},${g | 0},${b | 0})`;
    woodCtx.fillRect(0, y0, 512, plankH - 2);

    // Grain lines
    for (let i = 0; i < 42; i++) {
      const gy = y0 + hash2(p, i + 10) * (plankH - 4);
      const alpha = 0.08 + hash2(i, p) * 0.16;
      woodCtx.fillStyle = i % 2 === 0 ? `rgba(20,12,8,${alpha})` : `rgba(115,85,58,${alpha * 0.6})`;
      woodCtx.fillRect(0, gy, 512, 1 + hash2(p, i) * 2);
      woodBCtx.fillStyle = i % 2 === 0 ? `rgba(55,55,55,${alpha})` : `rgba(195,195,195,${alpha * 0.7})`;
      woodBCtx.fillRect(0, gy, 512, 1.5);
    }

    // Plank seam
    woodCtx.fillStyle = '#19110c';
    woodCtx.fillRect(0, y0 + plankH - 3, 512, 3);
    woodBCtx.fillStyle = '#181818';
    woodBCtx.fillRect(0, y0 + plankH - 3, 512, 3);

    // Nail heads
    const seamX = (hash2(p, 99) * 300 + 80) | 0;
    woodCtx.fillStyle = '#201815';
    woodCtx.fillRect(seamX - 2, y0 + 8, 4, 4);
    woodCtx.fillRect(seamX - 2, y0 + plankH - 14, 4, 4);
  }
  const woodAlbebo = finalizeTexture(woodC, true, maxAniso, 2, 2);
  const woodBump = finalizeTexture(woodBC, false, maxAniso, 2, 2);

  // 2. Pine Bark (Albedo + Bump)
  const [barkC, barkCtx] = makeCanvas(256, 256);
  const [barkBC, barkBCtx] = makeCanvas(256, 256);
  barkCtx.fillStyle = '#2d2018';
  barkCtx.fillRect(0, 0, 256, 256);
  barkBCtx.fillStyle = '#787878';
  barkBCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 320; i++) {
    const x = hash2(i, 3) * 256;
    const y = hash2(i, 7) * 256;
    const w = 3 + hash2(i, 11) * 9;
    const h = 16 + hash2(i, 17) * 44;
    const dark = hash2(i, 23) > 0.45;
    barkCtx.fillStyle = dark ? 'rgba(20,14,10,0.65)' : 'rgba(72,52,38,0.45)';
    barkCtx.fillRect(x, y, w, h);
    barkBCtx.fillStyle = dark ? 'rgba(30,30,30,0.7)' : 'rgba(210,210,210,0.5)';
    barkBCtx.fillRect(x, y, w, h);
  }
  const barkAlbedo = finalizeTexture(barkC, true, maxAniso, 1, 3);
  const barkBump = finalizeTexture(barkBC, false, maxAniso, 1, 3);

  // 3. Pine Needles Texture
  const [pineC, pineCtx] = makeCanvas(256, 256);
  pineCtx.fillStyle = '#152518';
  pineCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1200; i++) {
    const x = hash2(i, 1) * 256;
    const y = hash2(i, 2) * 256;
    const ang = hash2(i, 4) * Math.PI;
    const shade = 18 + ((hash2(i, 5) * 30) | 0);
    pineCtx.strokeStyle = `rgb(${(shade * 0.6) | 0}, ${shade + 16}, ${(shade * 0.7) | 0})`;
    pineCtx.lineWidth = 1.5;
    pineCtx.beginPath();
    pineCtx.moveTo(x, y);
    pineCtx.lineTo(x + Math.cos(ang) * 9, y + Math.sin(ang) * 9);
    pineCtx.stroke();
  }
  const pineAlbedo = finalizeTexture(pineC, true, maxAniso, 2, 2);

  // 4. Forest Ground (Moss, Pine Needles & Soil)
  const [gC, gCtx] = makeCanvas(512, 512);
  const [gBC, gBCtx] = makeCanvas(512, 512);
  gCtx.fillStyle = '#1c2419';
  gCtx.fillRect(0, 0, 512, 512);
  gBCtx.fillStyle = '#808080';
  gBCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 3200; i++) {
    const x = hash2(i, 12) * 512;
    const y = hash2(i, 19) * 512;
    const r = 1 + hash2(i, 29) * 5;
    const t = hash2(i, 31);
    if (t < 0.4) {
      gCtx.fillStyle = 'rgba(26, 40, 22, 0.45)';
    } else if (t < 0.75) {
      gCtx.fillStyle = 'rgba(46, 36, 24, 0.4)';
    } else {
      gCtx.fillStyle = 'rgba(18, 22, 16, 0.5)';
    }
    gCtx.beginPath();
    gCtx.arc(x, y, r, 0, Math.PI * 2);
    gCtx.fill();

    const bv = (t * 200 + 30) | 0;
    gBCtx.fillStyle = `rgba(${bv},${bv},${bv},0.35)`;
    gBCtx.fillRect(x, y, r * 1.4, r * 1.4);
  }
  const groundAlbedo = finalizeTexture(gC, true, maxAniso, 28, 28);
  const groundBump = finalizeTexture(gBC, false, maxAniso, 28, 28);

  // 5. Wet Mud Road Texture
  const [mC, mCtx] = makeCanvas(256, 256);
  mCtx.fillStyle = '#281f18';
  mCtx.fillRect(0, 0, 256, 256);
  // Tire ruts
  mCtx.fillStyle = 'rgba(14,10,8,0.45)';
  mCtx.fillRect(42, 0, 38, 256);
  mCtx.fillRect(176, 0, 38, 256);
  for (let i = 0; i < 800; i++) {
    const x = hash2(i, 41) * 256;
    const y = hash2(i, 43) * 256;
    mCtx.fillStyle = hash2(i, 47) > 0.5 ? 'rgba(55,44,33,0.3)' : 'rgba(15,12,10,0.35)';
    mCtx.fillRect(x, y, 3, 5);
  }
  const mudAlbedo = finalizeTexture(mC, true, maxAniso, 1, 1);

  // 6. Rusted Metal
  const [rC, rCtx] = makeCanvas(256, 256);
  rCtx.fillStyle = '#3b3e42';
  rCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 450; i++) {
    const x = hash2(i, 53) * 256;
    const y = hash2(i, 59) * 256;
    const rad = 3 + hash2(i, 61) * 14;
    rCtx.fillStyle = hash2(i, 67) > 0.4 ? 'rgba(105,48,22,0.32)' : 'rgba(34,36,40,0.4)';
    rCtx.beginPath();
    rCtx.arc(x, y, rad, 0, Math.PI * 2);
    rCtx.fill();
  }
  const metalRustAlbedo = finalizeTexture(rC, true, maxAniso, 1, 1);

  // 7. Rock Texture
  const [rkC, rkCtx] = makeCanvas(256, 256);
  rkCtx.fillStyle = '#3a3d40';
  rkCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 600; i++) {
    const x = hash2(i, 71) * 256;
    const y = hash2(i, 73) * 256;
    const v = 35 + ((hash2(i, 79) * 45) | 0);
    rkCtx.fillStyle = `rgba(${v},${v + 2},${v + 4},0.45)`;
    rkCtx.fillRect(x, y, 6 + hash2(i, 83) * 12, 4 + hash2(i, 89) * 10);
  }
  const rockAlbedo = finalizeTexture(rkC, true, maxAniso, 2, 2);

  // 8. Ranger Truck Painted Forest-Service Olive/Slate Metal
  const [tC, tCtx] = makeCanvas(256, 256);
  tCtx.fillStyle = '#2d3b32';
  tCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 200; i++) {
    const x = hash2(i, 91) * 256;
    const y = hash2(i, 93) * 256;
    tCtx.fillStyle = hash2(i, 97) > 0.7 ? 'rgba(72,44,28,0.22)' : 'rgba(20,28,24,0.2)';
    tCtx.fillRect(x, y, 8, 3);
  }
  const truckPaintAlbedo = finalizeTexture(tC, true, maxAniso, 1, 1);

  // 9. Soft Radial Contact Shadow
  const [sC, sCtx] = makeCanvas(128, 128);
  const grad = sCtx.createRadialGradient(64, 64, 6, 64, 64, 62);
  grad.addColorStop(0, 'rgba(0,0,0,0.68)');
  grad.addColorStop(0.55, 'rgba(0,0,0,0.26)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  sCtx.fillStyle = grad;
  sCtx.fillRect(0, 0, 128, 128);
  const radialShadow = new THREE.CanvasTexture(sC);
  radialShadow.needsUpdate = true;

  return {
    woodAlbebo,
    woodBump,
    barkAlbedo,
    barkBump,
    pineAlbedo,
    groundAlbedo,
    groundBump,
    mudAlbedo,
    metalRustAlbedo,
    rockAlbedo,
    truckPaintAlbedo,
    radialShadow,
    dispose: () => {
      woodAlbebo.dispose();
      woodBump.dispose();
      barkAlbedo.dispose();
      barkBump.dispose();
      pineAlbedo.dispose();
      groundAlbedo.dispose();
      groundBump.dispose();
      mudAlbedo.dispose();
      metalRustAlbedo.dispose();
      rockAlbedo.dispose();
      truckPaintAlbedo.dispose();
      radialShadow.dispose();
    },
  };
}
