import * as THREE from 'three';
import flagstoneImgUrl from '../assets/images/tex_courtyard_flagstone_1797616137966.jpg';
import masonryImgUrl from '../assets/images/tex_fortress_masonry_1797616139564.jpg';
import volcanicImgUrl from '../assets/images/tex_volcanic_basin_1797616139349.jpg';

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

interface PbrTriple {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
}

function finalizePbrTriple(
  colorCanvas: HTMLCanvasElement,
  bumpCanvas: HTMLCanvasElement,
  roughCanvas: HTMLCanvasElement,
  maxAnisotropy: number,
  repeatX = 1.5,
  repeatY = 1.5,
): PbrTriple {
  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(repeatX, repeatY);
  map.anisotropy = maxAnisotropy;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.colorSpace = THREE.NoColorSpace;
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(repeatX, repeatY);
  bumpMap.anisotropy = maxAnisotropy;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.colorSpace = THREE.NoColorSpace;
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(repeatX, repeatY);
  roughnessMap.anisotropy = maxAnisotropy;

  return { map, bumpMap, roughnessMap };
}

function createDaemonRunnerTextures(maxAnisotropy: number): PbrTriple {
  // Khorne Bloodletter: scorched crimson-obsidian daemonhide, bone ridges, brass scars, ember fissures
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;

  const b = document.createElement('canvas');
  b.width = size;
  b.height = size;
  const bctx = b.getContext('2d')!;

  const r = document.createElement('canvas');
  r.width = size;
  r.height = size;
  const rctx = r.getContext('2d')!;

  const baseGrad = ctx.createLinearGradient(0, 0, size, size);
  baseGrad.addColorStop(0, '#5a1012');
  baseGrad.addColorStop(0.5, '#8c1d18');
  baseGrad.addColorStop(1, '#3b0b0d');
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, size, size);

  bctx.fillStyle = '#686868';
  bctx.fillRect(0, 0, size, size);
  rctx.fillStyle = '#A8A8A8';
  rctx.fillRect(0, 0, size, size);

  // Muscular striations and bone-red chitin plates
  for (let i = 0; i < 42; i++) {
    const y = (i / 42) * size;
    const wave = Math.sin(i * 0.7) * 14;
    ctx.strokeStyle = i % 3 === 0 ? 'rgba(220, 60, 42, 0.38)' : 'rgba(28, 6, 8, 0.55)';
    ctx.lineWidth = i % 4 === 0 ? 5 : 2.5;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(size * 0.33, y + wave, size * 0.66, y - wave, size, y);
    ctx.stroke();

    bctx.strokeStyle = i % 3 === 0 ? '#D8D8D8' : '#282828';
    bctx.lineWidth = i % 4 === 0 ? 5 : 2.5;
    bctx.beginPath();
    bctx.moveTo(0, y);
    bctx.bezierCurveTo(size * 0.33, y + wave, size * 0.66, y - wave, size, y);
    bctx.stroke();
  }

  // Scaled dorsal carapace chevrons
  for (let row = 0; row < 8; row++) {
    const y = row * 32 + 12;
    for (let col = 0; col < 6; col++) {
      const x = col * 46 + (row % 2) * 22;
      ctx.fillStyle = seededNoise(col, row, 41) > 0.5 ? 'rgba(130, 26, 20, 0.65)' : 'rgba(72, 14, 16, 0.72)';
      ctx.beginPath();
      ctx.moveTo(x, y - 10);
      ctx.lineTo(x + 18, y);
      ctx.lineTo(x, y + 10);
      ctx.lineTo(x - 18, y);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(217, 119, 6, 0.45)';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      bctx.fillStyle = '#C8C8C8';
      bctx.beginPath();
      bctx.moveTo(x, y - 9);
      bctx.lineTo(x + 16, y);
      bctx.lineTo(x, y + 9);
      bctx.lineTo(x - 16, y);
      bctx.closePath();
      bctx.fill();
    }
  }

  // Glowing ember fissures & burnt brass battle scars
  for (let i = 0; i < 16; i++) {
    const x0 = seededNoise(i, 1, 101) * size;
    const y0 = seededNoise(i, 2, 103) * size;
    const x1 = x0 + (seededNoise(i, 3, 107) - 0.5) * 65;
    const y1 = y0 + (seededNoise(i, 4, 109) - 0.5) * 65;
    const isBrass = i % 3 === 0;
    ctx.strokeStyle = isBrass ? 'rgba(180, 125, 45, 0.7)' : 'rgba(249, 115, 22, 0.78)';
    ctx.lineWidth = isBrass ? 1.8 : 1.4;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();

    rctx.strokeStyle = isBrass ? '#454545' : '#282828';
    rctx.lineWidth = 2.2;
    rctx.beginPath();
    rctx.moveTo(x0, y0);
    rctx.lineTo(x1, y1);
    rctx.stroke();

    bctx.strokeStyle = '#181818';
    bctx.lineWidth = 2;
    bctx.beginPath();
    bctx.moveTo(x0, y0);
    bctx.lineTo(x1, y1);
    bctx.stroke();
  }

  // Fine scorched ash grain
  for (let i = 0; i < 800; i++) {
    const px = seededNoise(i, 5, 131) * size;
    const py = seededNoise(i, 6, 137) * size;
    ctx.fillStyle = seededNoise(i, 7, 139) > 0.5 ? 'rgba(15,4,4,0.28)' : 'rgba(239,68,68,0.16)';
    ctx.fillRect(px, py, 2, 2);
  }

  return finalizePbrTriple(c, b, r, maxAnisotropy, 1.5, 1.5);
}

function createPlagueSpitterTextures(maxAnisotropy: number): PbrTriple {
  // Nurgle Plaguebearer: putrid olive-bile chitin, chartreuse pustules, verdigris rot streaks
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;

  const b = document.createElement('canvas');
  b.width = size;
  b.height = size;
  const bctx = b.getContext('2d')!;

  const r = document.createElement('canvas');
  r.width = size;
  r.height = size;
  const rctx = r.getContext('2d')!;

  ctx.fillStyle = '#384624';
  ctx.fillRect(0, 0, size, size);
  bctx.fillStyle = '#707070';
  bctx.fillRect(0, 0, size, size);
  rctx.fillStyle = '#B8B8B8';
  rctx.fillRect(0, 0, size, size);

  // Mottled rotten hide patches
  for (let i = 0; i < 70; i++) {
    const x = seededNoise(i, 1, 211) * size;
    const y = seededNoise(i, 2, 223) * size;
    const rad = 10 + seededNoise(i, 3, 227) * 28;
    const n = seededNoise(i, 4, 229);
    const col =
      n < 0.35
        ? 'rgba(74, 98, 38, 0.55)'
        : n < 0.7
          ? 'rgba(42, 72, 62, 0.48)'
          : 'rgba(66, 48, 32, 0.45)';
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(x, y, rad, 0, Math.PI * 2);
    ctx.fill();
  }

  // Verdigris ooze streaks dripping vertically
  for (let i = 0; i < 24; i++) {
    const x = seededNoise(i, 5, 233) * size;
    const y = seededNoise(i, 6, 239) * size;
    const len = 35 + seededNoise(i, 7, 241) * 75;
    const grad = ctx.createLinearGradient(x, y, x, y + len);
    grad.addColorStop(0, 'rgba(132, 204, 22, 0.58)');
    grad.addColorStop(0.5, 'rgba(20, 184, 166, 0.34)');
    grad.addColorStop(1, 'rgba(20, 184, 166, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(x - 2, y, 4.5, len);

    // Wet glistening ooze is smoother (lower roughness)
    rctx.fillStyle = 'rgba(40, 40, 40, 0.72)';
    rctx.fillRect(x - 2, y, 4.5, len);
  }

  // Chartreuse plague pustules & boils with high bump domes
  for (let i = 0; i < 38; i++) {
    const x = seededNoise(i, 8, 251) * size;
    const y = seededNoise(i, 9, 257) * size;
    const rad = 4 + seededNoise(i, 10, 263) * 10;

    const pGrad = ctx.createRadialGradient(x - rad * 0.2, y - rad * 0.2, 1, x, y, rad);
    pGrad.addColorStop(0, '#D9F99D');
    pGrad.addColorStop(0.45, '#84CC16');
    pGrad.addColorStop(0.82, '#365314');
    pGrad.addColorStop(1, 'rgba(28, 36, 18, 0.85)');
    ctx.fillStyle = pGrad;
    ctx.beginPath();
    ctx.arc(x, y, rad, 0, Math.PI * 2);
    ctx.fill();

    const bGrad = ctx.createRadialGradient(x, y, 1, x, y, rad);
    bGrad.addColorStop(0, '#FAFAFA');
    bGrad.addColorStop(0.75, '#9A9A9A');
    bGrad.addColorStop(1, '#2E2E2E');
    bctx.fillStyle = bGrad;
    bctx.beginPath();
    bctx.arc(x, y, rad, 0, Math.PI * 2);
    bctx.fill();

    // Glossy pustule heads
    rctx.fillStyle = '#323232';
    rctx.beginPath();
    rctx.arc(x, y, rad * 0.78, 0, Math.PI * 2);
    rctx.fill();
  }

  // Corroded stitching seams
  ctx.strokeStyle = 'rgba(25, 32, 18, 0.7)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, size * 0.35);
  ctx.lineTo(size, size * 0.39);
  ctx.moveTo(0, size * 0.72);
  ctx.lineTo(size, size * 0.68);
  ctx.stroke();

  return finalizePbrTriple(c, b, r, maxAnisotropy, 1.5, 1.5);
}

function createChaosBruteTextures(maxAnisotropy: number): PbrTriple {
  // Chaos Juggernaut: riveted dark gunmetal & crimson ceramite armor, brass trim, hazard chevrons
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;

  const b = document.createElement('canvas');
  b.width = size;
  b.height = size;
  const bctx = b.getContext('2d')!;

  const r = document.createElement('canvas');
  r.width = size;
  r.height = size;
  const rctx = r.getContext('2d')!;

  // Dark gunmetal steel substrate
  ctx.fillStyle = '#242830';
  ctx.fillRect(0, 0, size, size);
  bctx.fillStyle = '#404040';
  bctx.fillRect(0, 0, size, size);
  rctx.fillStyle = '#858585';
  rctx.fillRect(0, 0, size, size);

  // Heavy ceramite crimson armor panels with recessed joints & tarnished brass trim
  const panels = [
    { x: 6, y: 6, w: 118, h: 118 },
    { x: 132, y: 6, w: 118, h: 118 },
    { x: 6, y: 132, w: 118, h: 118 },
    { x: 132, y: 132, w: 118, h: 118 },
  ];

  panels.forEach((p, idx) => {
    const grad = ctx.createLinearGradient(p.x, p.y, p.x + p.w, p.y + p.h);
    if (idx === 0 || idx === 3) {
      grad.addColorStop(0, '#7f1d1d');
      grad.addColorStop(0.55, '#591316');
      grad.addColorStop(1, '#360a0d');
    } else {
      grad.addColorStop(0, '#3a414d');
      grad.addColorStop(0.55, '#2b303a');
      grad.addColorStop(1, '#1c2028');
    }
    ctx.fillStyle = grad;
    ctx.fillRect(p.x, p.y, p.w, p.h);

    // Ornate Chaos brass trim border
    ctx.strokeStyle = '#B47E2E';
    ctx.lineWidth = 4;
    ctx.strokeRect(p.x + 2, p.y + 2, p.w - 4, p.h - 4);
    ctx.strokeStyle = 'rgba(245, 208, 120, 0.35)';
    ctx.lineWidth = 1;
    ctx.strokeRect(p.x + 5, p.y + 5, p.w - 10, p.h - 10);

    // Raised armor bump
    bctx.fillStyle = '#B8B8B8';
    bctx.fillRect(p.x + 3, p.y + 3, p.w - 6, p.h - 6);
    bctx.strokeStyle = '#EFEFEF';
    bctx.lineWidth = 4;
    bctx.strokeRect(p.x + 2, p.y + 2, p.w - 4, p.h - 4);

    // Lower roughness on brass trim
    rctx.fillStyle = '#909090';
    rctx.fillRect(p.x + 5, p.y + 5, p.w - 10, p.h - 10);
    rctx.strokeStyle = '#383838';
    rctx.lineWidth = 5;
    rctx.strokeRect(p.x + 2, p.y + 2, p.w - 4, p.h - 4);

    // Corner rivets
    const rivetOffsets = [
      [11, 11],
      [p.w - 11, 11],
      [11, p.h - 11],
      [p.w - 11, p.h - 11],
      [p.w / 2, 11],
      [p.w / 2, p.h - 11],
    ];
    for (const [rx, ry] of rivetOffsets) {
      ctx.fillStyle = '#D9A64E';
      ctx.beginPath();
      ctx.arc(p.x + rx, p.y + ry, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(15, 10, 5, 0.6)';
      ctx.beginPath();
      ctx.arc(p.x + rx + 1, p.y + ry + 1, 1.5, 0, Math.PI * 2);
      ctx.fill();

      bctx.fillStyle = '#FFFFFF';
      bctx.beginPath();
      bctx.arc(p.x + rx, p.y + ry, 3.4, 0, Math.PI * 2);
      bctx.fill();
    }
  });

  // Industrial Iron Warriors hazard stripe band across bottom panel
  ctx.save();
  ctx.beginPath();
  ctx.rect(12, 214, 106, 26);
  ctx.clip();
  ctx.fillStyle = '#141414';
  ctx.fillRect(12, 214, 106, 26);
  ctx.fillStyle = '#D99B26';
  for (let i = -32; i < 140; i += 18) {
    ctx.beginPath();
    ctx.moveTo(i, 240);
    ctx.lineTo(i + 9, 240);
    ctx.lineTo(i + 25, 214);
    ctx.lineTo(i + 16, 214);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Scorched battle gouges & metallic chips
  for (let i = 0; i < 28; i++) {
    const x0 = seededNoise(i, 1, 331) * size;
    const y0 = seededNoise(i, 2, 337) * size;
    const len = 10 + seededNoise(i, 3, 347) * 32;
    const ang = seededNoise(i, 4, 349) * Math.PI * 2;
    const x1 = x0 + Math.cos(ang) * len;
    const y1 = y0 + Math.sin(ang) * len;

    ctx.strokeStyle = i % 2 === 0 ? 'rgba(226, 232, 240, 0.42)' : 'rgba(12, 10, 10, 0.72)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();

    bctx.strokeStyle = '#181818';
    bctx.lineWidth = 2;
    bctx.beginPath();
    bctx.moveTo(x0, y0);
    bctx.lineTo(x1, y1);
    bctx.stroke();

    rctx.strokeStyle = '#2B2B2B';
    rctx.lineWidth = 2;
    rctx.beginPath();
    rctx.moveTo(x0, y0);
    rctx.lineTo(x1, y1);
    rctx.stroke();
  }

  return finalizePbrTriple(c, b, r, maxAnisotropy, 1.25, 1.25);
}

function createOverlordDaemonTextures(maxAnisotropy: number): PbrTriple {
  // Daemon Prince / Portal Overlord: warped obsidian-violet plate etched with glowing magenta-gold runes & baroque filigree
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;

  const b = document.createElement('canvas');
  b.width = size;
  b.height = size;
  const bctx = b.getContext('2d')!;

  const r = document.createElement('canvas');
  r.width = size;
  r.height = size;
  const rctx = r.getContext('2d')!;

  const bg = ctx.createRadialGradient(size / 2, size / 2, 14, size / 2, size / 2, size * 0.72);
  bg.addColorStop(0, '#4c1d95');
  bg.addColorStop(0.55, '#2e1065');
  bg.addColorStop(1, '#120521');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, size, size);

  bctx.fillStyle = '#555555';
  bctx.fillRect(0, 0, size, size);
  rctx.fillStyle = '#6C6C6C';
  rctx.fillRect(0, 0, size, size);

  // Eight-pointed Chaos star filigree centered on plate
  const cx = size / 2;
  const cy = size / 2;
  ctx.save();
  ctx.translate(cx, cy);
  bctx.save();
  bctx.translate(cx, cy);
  rctx.save();
  rctx.translate(cx, cy);

  for (let i = 0; i < 8; i++) {
    ctx.rotate(Math.PI / 4);
    ctx.strokeStyle = i % 2 === 0 ? '#E879F9' : '#D9A441';
    ctx.lineWidth = i % 2 === 0 ? 3.2 : 2.6;
    ctx.beginPath();
    ctx.moveTo(0, -12);
    ctx.lineTo(0, -96);
    ctx.lineTo(-9, -78);
    ctx.moveTo(0, -96);
    ctx.lineTo(9, -78);
    ctx.stroke();

    bctx.rotate(Math.PI / 4);
    bctx.strokeStyle = '#FFFFFF';
    bctx.lineWidth = 4;
    bctx.beginPath();
    bctx.moveTo(0, -12);
    bctx.lineTo(0, -96);
    bctx.stroke();

    rctx.rotate(Math.PI / 4);
    rctx.strokeStyle = '#242424';
    rctx.lineWidth = 4;
    rctx.beginPath();
    rctx.moveTo(0, -12);
    rctx.lineTo(0, -96);
    rctx.stroke();
  }
  ctx.restore();
  bctx.restore();
  rctx.restore();

  // Concentric arcane rune rings
  [44, 78, 108].forEach((rad, idx) => {
    ctx.strokeStyle = idx === 1 ? '#D9A441' : 'rgba(244, 114, 182, 0.85)';
    ctx.lineWidth = idx === 1 ? 4 : 2.2;
    ctx.beginPath();
    ctx.arc(cx, cy, rad, 0, Math.PI * 2);
    ctx.stroke();

    bctx.strokeStyle = '#E0E0E0';
    bctx.lineWidth = 4;
    bctx.beginPath();
    bctx.arc(cx, cy, rad, 0, Math.PI * 2);
    bctx.stroke();

    rctx.strokeStyle = '#222222';
    rctx.lineWidth = 4;
    rctx.beginPath();
    rctx.arc(cx, cy, rad, 0, Math.PI * 2);
    rctx.stroke();
  });

  // Glowing magenta rune ticks around border
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    const x0 = cx + Math.cos(a) * 84;
    const y0 = cy + Math.sin(a) * 84;
    const x1 = cx + Math.cos(a) * 102;
    const y1 = cy + Math.sin(a) * 102;
    ctx.strokeStyle = i % 2 === 0 ? '#F0ABFC' : '#FDE047';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();
  }

  // Baroque brass corner frames
  ctx.strokeStyle = '#C8963E';
  ctx.lineWidth = 5;
  ctx.strokeRect(4, 4, size - 8, size - 8);
  bctx.strokeStyle = '#F2F2F2';
  bctx.lineWidth = 5;
  bctx.strokeRect(4, 4, size - 8, size - 8);

  // Obsidian crystalline micro-fractures
  for (let i = 0; i < 22; i++) {
    const x0 = seededNoise(i, 1, 503) * size;
    const y0 = seededNoise(i, 2, 509) * size;
    const x1 = x0 + (seededNoise(i, 3, 521) - 0.5) * 58;
    const y1 = y0 + (seededNoise(i, 4, 523) - 0.5) * 58;
    ctx.strokeStyle = 'rgba(232, 121, 249, 0.45)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();
  }

  return finalizePbrTriple(c, b, r, maxAnisotropy, 1.2, 1.2);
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

function deriveHeightAndRoughnessCanvases(
  image: HTMLImageElement,
  size: number,
  contrast: number,
  roughBase: number,
  roughSwing: number,
): { bumpCanvas: HTMLCanvasElement; roughCanvas: HTMLCanvasElement } {
  const sample = document.createElement('canvas');
  sample.width = size;
  sample.height = size;
  const sctx = sample.getContext('2d')!;
  sctx.drawImage(image, 0, 0, size, size);
  const src = sctx.getImageData(0, 0, size, size);
  const data = src.data;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bctx = bumpCanvas.getContext('2d')!;
  const bImg = bctx.createImageData(size, size);

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rctx = roughCanvas.getContext('2d')!;
  const rImg = rctx.createImageData(size, size);

  for (let i = 0; i < data.length; i += 4) {
    const lum = (data[i] * 0.299 + data[i + 1] * 0.587 + data[i + 2] * 0.114) / 255;
    const h = Math.max(0, Math.min(1, (lum - 0.5) * contrast + 0.5));
    const bVal = Math.round(h * 255);
    bImg.data[i] = bVal;
    bImg.data[i + 1] = bVal;
    bImg.data[i + 2] = bVal;
    bImg.data[i + 3] = 255;

    // Darker recesses/mortar stay rougher (matte); raised worn stone catches subtle specular sheen
    const rVal = Math.round(
      Math.max(0.15, Math.min(0.98, roughBase - (h - 0.5) * roughSwing)) * 255,
    );
    rImg.data[i] = rVal;
    rImg.data[i + 1] = rVal;
    rImg.data[i + 2] = rVal;
    rImg.data[i + 3] = 255;
  }

  bctx.putImageData(bImg, 0, 0);
  rctx.putImageData(rImg, 0, 0);
  return { bumpCanvas, roughCanvas };
}

export function createMaterialLibrary(renderer: THREE.WebGLRenderer): MaterialLibrary {
  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  const floorPbr = createFlagstonePbrTextures(maxAniso);
  const wallPbr = createFortressMasonryTextures(maxAniso);
  const metalPbr = createBrushedMetalTextures(maxAniso);
  const gripBump = createKnurledGripBumpTexture();
  const chitinBump = createChitinBumpTexture();
  const runnerPbr = createDaemonRunnerTextures(maxAniso);
  const spitterPbr = createPlagueSpitterTextures(maxAniso);
  const brutePbr = createChaosBruteTextures(maxAniso);
  const overlordPbr = createOverlordDaemonTextures(maxAniso);
  const basinPbr = createVolcanicBasinTextures(maxAniso);
  const vortexTex = createPortalVortexTexture();
  const shadowTex = createContactShadowTexture();

  const courtyardFloorMaterial = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: floorPbr.map,
    bumpMap: floorPbr.bumpMap,
    bumpScale: 0.14,
    roughnessMap: floorPbr.roughnessMap,
    roughness: 0.92,
    metalness: 0.08,
  });

  const stoneWallMaterial = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: wallPbr.map,
    bumpMap: wallPbr.bumpMap,
    bumpScale: 0.13,
    roughnessMap: wallPbr.roughnessMap,
    roughness: 0.92,
    metalness: 0.08,
  });

  const ironTrimMaterial = new THREE.MeshStandardMaterial({
    color: 0x647189,
    map: metalPbr.map,
    roughnessMap: metalPbr.roughnessMap,
    bumpMap: metalPbr.bumpMap,
    bumpScale: 0.018,
    roughness: 0.42,
    metalness: 0.86,
  });

  const canyonFloorMaterial = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: basinPbr.map,
    bumpMap: basinPbr.bumpMap,
    bumpScale: 0.15,
    roughness: 0.95,
    metalness: 0.04,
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
    color: 0xff6b1a,
    emissive: 0xd93800,
    emissiveIntensity: 1.25,
    roughness: 0.65,
    metalness: 0.0,
  });

  const runnerMaterial = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: runnerPbr.map,
    bumpMap: runnerPbr.bumpMap,
    bumpScale: 0.065,
    roughnessMap: runnerPbr.roughnessMap,
    roughness: 0.72,
    metalness: 0.28,
  });

  const spitterMaterial = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: spitterPbr.map,
    bumpMap: spitterPbr.bumpMap,
    bumpScale: 0.075,
    roughnessMap: spitterPbr.roughnessMap,
    roughness: 0.65,
    metalness: 0.2,
  });

  const bruteMaterial = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: brutePbr.map,
    bumpMap: brutePbr.bumpMap,
    bumpScale: 0.08,
    roughnessMap: brutePbr.roughnessMap,
    roughness: 0.6,
    metalness: 0.62,
  });

  const overlordMaterial = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: overlordPbr.map,
    bumpMap: overlordPbr.bumpMap,
    bumpScale: 0.075,
    roughnessMap: overlordPbr.roughnessMap,
    emissive: 0x581c87,
    emissiveIntensity: 0.35,
    roughness: 0.45,
    metalness: 0.58,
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
    runnerPbr.map,
    runnerPbr.bumpMap,
    runnerPbr.roughnessMap,
    spitterPbr.map,
    spitterPbr.bumpMap,
    spitterPbr.roughnessMap,
    brutePbr.map,
    brutePbr.bumpMap,
    brutePbr.roughnessMap,
    overlordPbr.map,
    overlordPbr.bumpMap,
    overlordPbr.roughnessMap,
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

  const loadedExtraTextures: THREE.Texture[] = [];
  let isDisposed = false;
  const loader = new THREE.TextureLoader();

  const applyPhotorealSurface = (
    url: string,
    targetMat: THREE.MeshStandardMaterial,
    repeatX: number,
    repeatY: number,
    bumpScale: number,
    contrast: number,
    roughBase: number,
    roughSwing: number,
  ) => {
    loader.load(
      url,
      (tex) => {
        if (isDisposed) {
          tex.dispose();
          return;
        }
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.wrapS = THREE.RepeatWrapping;
        tex.wrapT = THREE.RepeatWrapping;
        tex.repeat.set(repeatX, repeatY);
        tex.anisotropy = maxAniso;
        tex.needsUpdate = true;

        const img = tex.image as HTMLImageElement | undefined;
        let bumpTex: THREE.CanvasTexture | null = null;
        let roughTex: THREE.CanvasTexture | null = null;
        if (img && img.width > 0 && img.height > 0) {
          const derived = deriveHeightAndRoughnessCanvases(
            img,
            512,
            contrast,
            roughBase,
            roughSwing,
          );
          bumpTex = new THREE.CanvasTexture(derived.bumpCanvas);
          bumpTex.colorSpace = THREE.NoColorSpace;
          bumpTex.wrapS = THREE.RepeatWrapping;
          bumpTex.wrapT = THREE.RepeatWrapping;
          bumpTex.repeat.set(repeatX, repeatY);
          bumpTex.anisotropy = maxAniso;
          bumpTex.needsUpdate = true;

          roughTex = new THREE.CanvasTexture(derived.roughCanvas);
          roughTex.colorSpace = THREE.NoColorSpace;
          roughTex.wrapS = THREE.RepeatWrapping;
          roughTex.wrapT = THREE.RepeatWrapping;
          roughTex.repeat.set(repeatX, repeatY);
          roughTex.anisotropy = maxAniso;
          roughTex.needsUpdate = true;
          loadedExtraTextures.push(bumpTex, roughTex);
        }

        loadedExtraTextures.push(tex);
        targetMat.color.setHex(0xffffff);
        targetMat.map = tex;
        if (bumpTex) {
          targetMat.bumpMap = bumpTex;
          targetMat.bumpScale = bumpScale;
        }
        if (roughTex) {
          targetMat.roughnessMap = roughTex;
          targetMat.roughness = 1.0;
        }
        targetMat.needsUpdate = true;
      },
      undefined,
      () => {
        // Keep procedural fallback maps silently if asset decode fails
      },
    );
  };

  applyPhotorealSurface(
    flagstoneImgUrl,
    courtyardFloorMaterial,
    7.5,
    8.5,
    0.16,
    2.1,
    0.78,
    0.42,
  );
  applyPhotorealSurface(
    masonryImgUrl,
    stoneWallMaterial,
    2.5,
    1.8,
    0.15,
    2.0,
    0.82,
    0.34,
  );
  applyPhotorealSurface(
    volcanicImgUrl,
    canyonFloorMaterial,
    18,
    18,
    0.18,
    2.2,
    0.88,
    0.28,
  );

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
      isDisposed = true;
      for (const t of allTextures) {
        t.dispose();
      }
      for (const t of loadedExtraTextures) {
        t.dispose();
      }
      for (const m of allMaterials) {
        m.dispose();
      }
    },
  };
}
