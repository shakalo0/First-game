import * as THREE from 'three';

export interface MaterialLibrary {
  courtyardFloorMaterial: THREE.MeshStandardMaterial;
  stoneWallMaterial: THREE.MeshStandardMaterial;
  ironTrimMaterial: THREE.MeshStandardMaterial;
  canyonFloorMaterial: THREE.MeshStandardMaterial;
  towerShieldMaterial: THREE.MeshStandardMaterial;
  portalVortexMaterial: THREE.MeshStandardMaterial;
  portalRuneMaterial: THREE.MeshStandardMaterial;
  brazierFireMaterial: THREE.MeshStandardMaterial;
  runnerMaterial: THREE.MeshStandardMaterial;
  spitterMaterial: THREE.MeshStandardMaterial;
  bruteMaterial: THREE.MeshStandardMaterial;
  overlordMaterial: THREE.MeshStandardMaterial;
  monsterArmorMaterial: THREE.MeshStandardMaterial;
  monsterEyeMaterial: THREE.MeshStandardMaterial;
  bladeSteelMaterial: THREE.MeshStandardMaterial;
  weaponPolymerMaterial: THREE.MeshStandardMaterial;
  gunmetalMaterial: THREE.MeshStandardMaterial;
  brassMaterial: THREE.MeshStandardMaterial;
  sightGlowMaterial: THREE.MeshBasicMaterial;
  muzzleFlashMaterial: THREE.MeshBasicMaterial;
  playerTracerMaterial: THREE.MeshBasicMaterial;
  towerBoltMaterial: THREE.MeshBasicMaterial;
  enemySpitMaterial: THREE.MeshStandardMaterial;
  contactShadowMaterial: THREE.MeshBasicMaterial;
  flashMaterial: THREE.MeshStandardMaterial;
  dispose: () => void;
}

function seededNoise(x: number, y: number, seed = 1337): number {
  const n = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453;
  return n - Math.floor(n);
}

function createFlagstonePbrTextures(maxAnisotropy: number): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const size = 512;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const ctx = colorCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bctx = bumpCanvas.getContext('2d')!;

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rctx = roughCanvas.getContext('2d')!;

  // Dark mortar base
  ctx.fillStyle = '#131720';
  ctx.fillRect(0, 0, size, size);
  bctx.fillStyle = '#1C1C1C';
  bctx.fillRect(0, 0, size, size);
  rctx.fillStyle = '#F2F2F2';
  rctx.fillRect(0, 0, size, size);

  const rows = 4;
  const cols = 4;
  const rowH = size / rows;
  const colW = size / cols;

  for (let r = 0; r < rows; r++) {
    const y = r * rowH;
    const offset = r % 2 === 1 ? colW * 0.5 : 0;
    for (let c = -1; c <= cols; c++) {
      const x = c * colW + offset;
      const n = seededNoise(c + 5, r + 3, 21);
      const tone = 34 + Math.floor(n * 18);
      const warmShift = n > 0.65 ? 6 : 0;

      // Stone slab body
      ctx.fillStyle = `rgb(${tone + warmShift}, ${tone + 6}, ${tone + 16})`;
      ctx.fillRect(x + 4, y + 4, colW - 8, rowH - 8);

      // Inner chiseled bevel highlight & shadow
      ctx.strokeStyle = 'rgba(203, 213, 225, 0.16)';
      ctx.lineWidth = 2;
      ctx.strokeRect(x + 5, y + 5, colW - 10, rowH - 10);

      // Bump height per slab
      const bVal = 155 + Math.floor(n * 55);
      bctx.fillStyle = `rgb(${bVal}, ${bVal}, ${bVal})`;
      bctx.fillRect(x + 4, y + 4, colW - 8, rowH - 8);
      bctx.strokeStyle = '#EAEAEA';
      bctx.lineWidth = 2;
      bctx.strokeRect(x + 6, y + 6, colW - 12, rowH - 12);

      // Roughness per slab (polished worn center, rougher border)
      const rVal = 140 + Math.floor(n * 45);
      rctx.fillStyle = `rgb(${rVal}, ${rVal}, ${rVal})`;
      rctx.fillRect(x + 5, y + 5, colW - 10, rowH - 10);

      // Micro cracks on occasional slabs
      if (n > 0.55) {
        ctx.strokeStyle = 'rgba(10, 13, 18, 0.45)';
        ctx.lineWidth = 1.4;
        bctx.strokeStyle = '#404040';
        bctx.lineWidth = 1.6;
        const cx0 = x + colW * (0.25 + n * 0.3);
        const cy0 = y + 8;
        const cx1 = cx0 + (n - 0.5) * 26;
        const cy1 = y + rowH * 0.55;
        ctx.beginPath();
        ctx.moveTo(cx0, cy0);
        ctx.lineTo(cx1, cy1);
        ctx.stroke();

        bctx.beginPath();
        bctx.moveTo(cx0, cy0);
        bctx.lineTo(cx1, cy1);
        bctx.stroke();
      }
    }
  }

  // Stone grain speckles across all three maps
  for (let i = 0; i < 3200; i++) {
    const px = seededNoise(i, 1, 7) * size;
    const py = seededNoise(i, 2, 11) * size;
    const sz = 1 + seededNoise(i, 3, 19) * 2.5;
    const dark = seededNoise(i, 4, 29) > 0.48;
    ctx.fillStyle = dark ? 'rgba(8, 10, 15, 0.16)' : 'rgba(226, 232, 240, 0.06)';
    ctx.fillRect(px, py, sz, sz);
    bctx.fillStyle = dark ? 'rgba(40,40,40,0.22)' : 'rgba(240,240,240,0.16)';
    bctx.fillRect(px, py, sz, sz);
    rctx.fillStyle = dark ? 'rgba(220,220,220,0.15)' : 'rgba(110,110,110,0.12)';
    rctx.fillRect(px, py, sz, sz);
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(9, 10.5);
  map.anisotropy = maxAnisotropy;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.colorSpace = THREE.NoColorSpace;
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(9, 10.5);
  bumpMap.anisotropy = maxAnisotropy;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.colorSpace = THREE.NoColorSpace;
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(9, 10.5);
  roughnessMap.anisotropy = maxAnisotropy;

  return { map, bumpMap, roughnessMap };
}

function createFortressMasonryTextures(maxAnisotropy: number): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const size = 512;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const ctx = colorCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bctx = bumpCanvas.getContext('2d')!;

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rctx = roughCanvas.getContext('2d')!;

  ctx.fillStyle = '#181D26';
  ctx.fillRect(0, 0, size, size);
  bctx.fillStyle = '#252525';
  bctx.fillRect(0, 0, size, size);
  rctx.fillStyle = '#EDEDED';
  rctx.fillRect(0, 0, size, size);

  const rows = 8;
  const cols = 4;
  const rowH = size / rows;
  const colW = size / cols;

  for (let r = 0; r < rows; r++) {
    const y = r * rowH;
    const offset = r % 2 === 1 ? colW * 0.5 : 0;
    for (let c = -1; c <= cols; c++) {
      const x = c * colW + offset;
      const n = seededNoise(c + 12, r + 9, 99);
      const base = 44 + Math.floor(n * 22);
      ctx.fillStyle = `rgb(${base}, ${base + 7}, ${base + 18})`;
      ctx.fillRect(x + 3, y + 3, colW - 6, rowH - 6);

      ctx.strokeStyle = 'rgba(203, 213, 225, 0.14)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(x + 4, y + 4);
      ctx.lineTo(x + colW - 4, y + 4);
      ctx.stroke();

      const bVal = 150 + Math.floor(n * 70);
      bctx.fillStyle = `rgb(${bVal}, ${bVal}, ${bVal})`;
      bctx.fillRect(x + 3, y + 3, colW - 6, rowH - 6);

      const rVal = 165 + Math.floor(n * 55);
      rctx.fillStyle = `rgb(${rVal}, ${rVal}, ${rVal})`;
      rctx.fillRect(x + 3, y + 3, colW - 6, rowH - 6);
    }
  }

  // Vertical weathering streaks
  for (let i = 0; i < 160; i++) {
    const x = seededNoise(i, 11, 51) * size;
    const y = seededNoise(i, 12, 53) * size;
    const h = 24 + seededNoise(i, 13, 59) * 90;
    ctx.fillStyle = 'rgba(10, 12, 18, 0.14)';
    ctx.fillRect(x, y, 2, h);
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(2, 2);
  map.anisotropy = maxAnisotropy;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.colorSpace = THREE.NoColorSpace;
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(2, 2);
  bumpMap.anisotropy = maxAnisotropy;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.colorSpace = THREE.NoColorSpace;
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(2, 2);
  roughnessMap.anisotropy = maxAnisotropy;

  return { map, bumpMap, roughnessMap };
}

function createBrushedMetalTextures(maxAnisotropy: number): {
  map: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const size = 256;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const ctx = colorCanvas.getContext('2d')!;

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rctx = roughCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bctx = bumpCanvas.getContext('2d')!;

  ctx.fillStyle = '#D4DCE6';
  ctx.fillRect(0, 0, size, size);
  rctx.fillStyle = '#555555';
  rctx.fillRect(0, 0, size, size);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 650; i++) {
    const y = seededNoise(i, 1, 303) * size;
    const x = seededNoise(i, 2, 307) * size;
    const len = 30 + seededNoise(i, 3, 311) * 140;
    const light = seededNoise(i, 4, 313) > 0.5;
    ctx.fillStyle = light ? 'rgba(255,255,255,0.12)' : 'rgba(30,41,59,0.12)';
    ctx.fillRect(x, y, len, 1.2);
    rctx.fillStyle = light ? 'rgba(55,55,55,0.35)' : 'rgba(130,130,130,0.35)';
    rctx.fillRect(x, y, len, 1.2);
    bctx.fillStyle = light ? 'rgba(170,170,170,0.35)' : 'rgba(90,90,90,0.35)';
    bctx.fillRect(x, y, len, 1.2);
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = maxAnisotropy;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.colorSpace = THREE.NoColorSpace;
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.anisotropy = maxAnisotropy;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.colorSpace = THREE.NoColorSpace;
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.anisotropy = maxAnisotropy;

  return { map, roughnessMap, bumpMap };
}

function createKnurledGripBumpTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#505050';
  ctx.fillRect(0, 0, size, size);

  const step = 12;
  ctx.strokeStyle = '#DFDFDF';
  ctx.lineWidth = 2;
  for (let i = -size; i < size * 2; i += step) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + size, size);
    ctx.moveTo(i + size, 0);
    ctx.lineTo(i, size);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  return tex;
}

function createChitinBumpTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#686868';
  ctx.fillRect(0, 0, size, size);

  const r = 18;
  for (let row = 0; row < 16; row++) {
    const y = row * 18;
    const xOff = row % 2 === 1 ? r : 0;
    for (let col = -1; col < 10; col++) {
      const x = col * r * 2 + xOff;
      const g = ctx.createRadialGradient(x, y, 2, x, y, r);
      g.addColorStop(0, '#EBEBEB');
      g.addColorStop(0.75, '#8A8A8A');
      g.addColorStop(1, '#303030');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  return tex;
}

function createVolcanicBasinTextures(maxAnisotropy: number): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;

  const b = document.createElement('canvas');
  b.width = size;
  b.height = size;
  const bctx = b.getContext('2d')!;

  ctx.fillStyle = '#151A25';
  ctx.fillRect(0, 0, size, size);
  bctx.fillStyle = '#707070';
  bctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 900; i++) {
    const x = seededNoise(i, 1, 701) * size;
    const y = seededNoise(i, 2, 709) * size;
    const r = 2 + seededNoise(i, 3, 719) * 8;
    const dark = seededNoise(i, 4, 727) > 0.5;
    ctx.fillStyle = dark ? 'rgba(9, 12, 18, 0.35)' : 'rgba(51, 65, 85, 0.16)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    bctx.fillStyle = dark ? 'rgba(35,35,35,0.4)' : 'rgba(190,190,190,0.3)';
    bctx.beginPath();
    bctx.arc(x, y, r, 0, Math.PI * 2);
    bctx.fill();
  }

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(16, 16);
  map.anisotropy = maxAnisotropy;

  const bumpMap = new THREE.CanvasTexture(b);
  bumpMap.colorSpace = THREE.NoColorSpace;
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(16, 16);
  bumpMap.anisotropy = maxAnisotropy;

  return { map, bumpMap };
}

function createPortalVortexTexture(): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const cx = size / 2;
  const cy = size / 2;

  const radGrad = ctx.createRadialGradient(cx, cy, 8, cx, cy, cx);
  radGrad.addColorStop(0, '#FDF4FF');
  radGrad.addColorStop(0.22, '#E879F9');
  radGrad.addColorStop(0.52, '#9333EA');
  radGrad.addColorStop(0.84, '#3B0764');
  radGrad.addColorStop(1, '#090314');
  ctx.fillStyle = radGrad;
  ctx.fillRect(0, 0, size, size);

  ctx.save();
  ctx.translate(cx, cy);
  for (let arm = 0; arm < 7; arm++) {
    ctx.rotate((Math.PI * 2) / 7);
    ctx.beginPath();
    for (let t = 0; t <= 64; t++) {
      const r = (t / 64) * (cx - 14);
      const a = t * 0.115;
      const px = Math.cos(a) * r;
      const py = Math.sin(a) * r;
      if (t === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.strokeStyle = arm % 2 === 0 ? 'rgba(249, 168, 212, 0.56)' : 'rgba(192, 132, 252, 0.42)';
    ctx.lineWidth = arm % 2 === 0 ? 10 : 6;
    ctx.stroke();
  }
  ctx.restore();

  // Sparkling rift particles inside the vortex
  for (let i = 0; i < 90; i++) {
    const ang = seededNoise(i, 1, 901) * Math.PI * 2;
    const rad = 20 + seededNoise(i, 2, 907) * (cx - 32);
    const px = cx + Math.cos(ang) * rad;
    const py = cy + Math.sin(ang) * rad;
    const sr = 1.2 + seededNoise(i, 3, 911) * 2.8;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
    ctx.beginPath();
    ctx.arc(px, py, sr, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 4, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.74)');
  grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.3)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createMaterialLibrary(renderer: THREE.WebGLRenderer): MaterialLibrary {
  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  const floorPbr = createFlagstonePbrTextures(maxAniso);
  const wallPbr = createFortressMasonryTextures(maxAniso);
  const metalPbr = createBrushedMetalTextures(maxAniso);
  const gripBump = createKnurledGripBumpTexture();
  const chitinBump = createChitinBumpTexture();
  const basinPbr = createVolcanicBasinTextures(maxAniso);
  const vortexTex = createPortalVortexTexture();
  const shadowTex = createContactShadowTexture();

  const courtyardFloorMaterial = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: floorPbr.map,
    bumpMap: floorPbr.bumpMap,
    bumpScale: 0.085,
    roughnessMap: floorPbr.roughnessMap,
    roughness: 0.88,
    metalness: 0.14,
  });

  const stoneWallMaterial = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: wallPbr.map,
    bumpMap: wallPbr.bumpMap,
    bumpScale: 0.075,
    roughnessMap: wallPbr.roughnessMap,
    roughness: 0.9,
    metalness: 0.12,
  });

  const ironTrimMaterial = new THREE.MeshStandardMaterial({
    color: 0x5d687d,
    map: metalPbr.map,
    roughnessMap: metalPbr.roughnessMap,
    bumpMap: metalPbr.bumpMap,
    bumpScale: 0.015,
    roughness: 0.5,
    metalness: 0.82,
  });

  const canyonFloorMaterial = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: basinPbr.map,
    bumpMap: basinPbr.bumpMap,
    bumpScale: 0.09,
    roughness: 0.94,
    metalness: 0.06,
  });

  const towerShieldMaterial = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0284c7,
    emissiveIntensity: 1.65,
    roughness: 0.2,
    metalness: 0.2,
  });

  const portalVortexMaterial = new THREE.MeshStandardMaterial({
    map: vortexTex,
    emissiveMap: vortexTex,
    emissive: 0xd946ef,
    emissiveIntensity: 1.4,
    roughness: 0.28,
    metalness: 0.1,
    side: THREE.DoubleSide,
  });

  const portalRuneMaterial = new THREE.MeshStandardMaterial({
    color: 0xf472b6,
    emissive: 0xc026d3,
    emissiveIntensity: 1.8,
    roughness: 0.25,
    metalness: 0.2,
  });

  const brazierFireMaterial = new THREE.MeshStandardMaterial({
    color: 0xfde68a,
    emissive: 0xf97316,
    emissiveIntensity: 2.1,
    roughness: 0.25,
    metalness: 0.0,
  });

  const runnerMaterial = new THREE.MeshStandardMaterial({
    color: 0xea580c,
    bumpMap: chitinBump,
    bumpScale: 0.045,
    roughness: 0.48,
    metalness: 0.24,
  });

  const spitterMaterial = new THREE.MeshStandardMaterial({
    color: 0x10b981,
    bumpMap: chitinBump,
    bumpScale: 0.04,
    roughness: 0.4,
    metalness: 0.22,
  });

  const bruteMaterial = new THREE.MeshStandardMaterial({
    color: 0xb91c1c,
    bumpMap: chitinBump,
    bumpScale: 0.06,
    roughness: 0.5,
    metalness: 0.4,
  });

  const overlordMaterial = new THREE.MeshStandardMaterial({
    color: 0x9333ea,
    bumpMap: chitinBump,
    bumpScale: 0.055,
    roughness: 0.34,
    metalness: 0.55,
  });

  const monsterArmorMaterial = new THREE.MeshStandardMaterial({
    color: 0x262c38,
    map: metalPbr.map,
    bumpMap: metalPbr.bumpMap,
    bumpScale: 0.02,
    roughness: 0.62,
    metalness: 0.58,
  });

  const monsterEyeMaterial = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: 0xf59e0b,
    emissiveIntensity: 1.9,
    roughness: 0.2,
    metalness: 0.1,
  });

  const bladeSteelMaterial = new THREE.MeshStandardMaterial({
    color: 0xe5ecf4,
    map: metalPbr.map,
    roughnessMap: metalPbr.roughnessMap,
    bumpMap: metalPbr.bumpMap,
    bumpScale: 0.01,
    roughness: 0.32,
    metalness: 0.94,
  });

  const weaponPolymerMaterial = new THREE.MeshStandardMaterial({
    color: 0x1d222c,
    bumpMap: gripBump,
    bumpScale: 0.018,
    roughness: 0.72,
    metalness: 0.18,
  });

  const gunmetalMaterial = new THREE.MeshStandardMaterial({
    color: 0x4b5568,
    map: metalPbr.map,
    roughnessMap: metalPbr.roughnessMap,
    bumpMap: metalPbr.bumpMap,
    bumpScale: 0.012,
    roughness: 0.42,
    metalness: 0.84,
  });

  const brassMaterial = new THREE.MeshStandardMaterial({
    color: 0xdf9e38,
    map: metalPbr.map,
    roughnessMap: metalPbr.roughnessMap,
    roughness: 0.34,
    metalness: 0.88,
  });

  const sightGlowMaterial = new THREE.MeshBasicMaterial({
    color: 0x34d399,
  });

  const muzzleFlashMaterial = new THREE.MeshBasicMaterial({
    color: 0xfef08a,
    transparent: true,
    opacity: 0.92,
    side: THREE.DoubleSide,
  });

  const playerTracerMaterial = new THREE.MeshBasicMaterial({
    color: 0xfde68a,
  });

  const towerBoltMaterial = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
  });

  const enemySpitMaterial = new THREE.MeshStandardMaterial({
    color: 0x6ee7b7,
    emissive: 0x10b981,
    emissiveIntensity: 1.85,
    roughness: 0.2,
    metalness: 0.1,
  });

  const contactShadowMaterial = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    opacity: 0.56,
    depthWrite: false,
  });

  const flashMaterial = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xffffff,
    emissiveIntensity: 1.5,
    roughness: 0.2,
    metalness: 0.1,
  });

  const allTextures: THREE.Texture[] = [
    floorPbr.map,
    floorPbr.bumpMap,
    floorPbr.roughnessMap,
    wallPbr.map,
    wallPbr.bumpMap,
    wallPbr.roughnessMap,
    metalPbr.map,
    metalPbr.roughnessMap,
    metalPbr.bumpMap,
    gripBump,
    chitinBump,
    basinPbr.map,
    basinPbr.bumpMap,
    vortexTex,
    shadowTex,
  ];

  const allMaterials: THREE.Material[] = [
    courtyardFloorMaterial,
    stoneWallMaterial,
    ironTrimMaterial,
    canyonFloorMaterial,
    towerShieldMaterial,
    portalVortexMaterial,
    portalRuneMaterial,
    brazierFireMaterial,
    runnerMaterial,
    spitterMaterial,
    bruteMaterial,
    overlordMaterial,
    monsterArmorMaterial,
    monsterEyeMaterial,
    bladeSteelMaterial,
    weaponPolymerMaterial,
    gunmetalMaterial,
    brassMaterial,
    sightGlowMaterial,
    muzzleFlashMaterial,
    playerTracerMaterial,
    towerBoltMaterial,
    enemySpitMaterial,
    contactShadowMaterial,
    flashMaterial,
  ];

  return {
    courtyardFloorMaterial,
    stoneWallMaterial,
    ironTrimMaterial,
    canyonFloorMaterial,
    towerShieldMaterial,
    portalVortexMaterial,
    portalRuneMaterial,
    brazierFireMaterial,
    runnerMaterial,
    spitterMaterial,
    bruteMaterial,
    overlordMaterial,
    monsterArmorMaterial,
    monsterEyeMaterial,
    bladeSteelMaterial,
    weaponPolymerMaterial,
    gunmetalMaterial,
    brassMaterial,
    sightGlowMaterial,
    muzzleFlashMaterial,
    playerTracerMaterial,
    towerBoltMaterial,
    enemySpitMaterial,
    contactShadowMaterial,
    flashMaterial,
    dispose: () => {
      for (const t of allTextures) {
        t.dispose();
      }
      for (const m of allMaterials) {
        m.dispose();
      }
    },
  };
}
