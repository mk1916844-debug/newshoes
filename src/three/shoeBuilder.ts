import * as THREE from 'three';
import type { ShoeCategory } from '../types/store';
import type { ShoeColorway, ShoeFinishId, ShoeLayerSpec } from './shoePalettes';

export interface ExplodablePart {
  id: ShoeLayerSpec['id'];
  object: THREE.Object3D;
  restPos: THREE.Vector3;
  explodeDelta: THREE.Vector3;
}

export interface BuiltShoeModel {
  root: THREE.Group;
  explodableParts: ExplodablePart[];
  materials: {
    upper: THREE.MeshPhysicalMaterial;
    overlay: THREE.MeshPhysicalMaterial;
    midsole: THREE.MeshStandardMaterial;
    outsole: THREE.MeshStandardMaterial;
    accent: THREE.MeshPhysicalMaterial;
    lace: THREE.MeshStandardMaterial;
    lining: THREE.MeshStandardMaterial;
    insole: THREE.MeshStandardMaterial;
    airUnit: THREE.MeshPhysicalMaterial;
    metal: THREE.MeshPhysicalMaterial;
    stitch: THREE.MeshStandardMaterial;
    tongueBadge: THREE.MeshStandardMaterial;
  };
  applyColorway: (colorway: ShoeColorway) => void;
  applyFinish: (finish: ShoeFinishId) => void;
  setExplode: (factor: number) => void;
  setHighlightLayer: (layerId: ShoeLayerSpec['id'] | null) => void;
  dispose: () => void;
}

interface BuildShoeOptions {
  category: ShoeCategory;
  colorway: ShoeColorway;
  finish: ShoeFinishId;
  maxAnisotropy: number;
  isSoftwareGl: boolean;
}

interface LastProfile {
  lengthMin: number;
  lengthMax: number;
  toeSpring: number;
  outsoleThick: number;
  heelMidsoleH: number;
  foreMidsoleH: number;
  collarHeight: number;
  collarScoop: number;
  instepPeak: number;
  vampDrop: number;
  toeBoxHeight: number;
  isBoot: boolean;
  isClassic: boolean;
  isRunner: boolean;
}

function getLastProfile(category: ShoeCategory): LastProfile {
  if (category === 'boots') {
    return {
      lengthMin: -1.32,
      lengthMax: 1.44,
      toeSpring: 0.08,
      outsoleThick: 0.09,
      heelMidsoleH: 0.34,
      foreMidsoleH: 0.21,
      collarHeight: 1.28,
      collarScoop: 0.07,
      instepPeak: 1.15,
      vampDrop: 0.36,
      toeBoxHeight: 0.28,
      isBoot: true,
      isClassic: false,
      isRunner: false,
    };
  }
  if (category === 'classic') {
    return {
      lengthMin: -1.32,
      lengthMax: 1.48,
      toeSpring: 0.045,
      outsoleThick: 0.048,
      heelMidsoleH: 0.24,
      foreMidsoleH: 0.1,
      collarHeight: 0.66,
      collarScoop: 0.16,
      instepPeak: 0.56,
      vampDrop: 0.26,
      toeBoxHeight: 0.2,
      isBoot: false,
      isClassic: true,
      isRunner: false,
    };
  }
  if (category === 'running') {
    return {
      lengthMin: -1.36,
      lengthMax: 1.46,
      toeSpring: 0.1,
      outsoleThick: 0.075,
      heelMidsoleH: 0.32,
      foreMidsoleH: 0.16,
      collarHeight: 0.7,
      collarScoop: 0.18,
      instepPeak: 0.58,
      vampDrop: 0.27,
      toeBoxHeight: 0.23,
      isBoot: false,
      isClassic: false,
      isRunner: true,
    };
  }
  // Sneakers / casual / summer
  return {
    lengthMin: -1.34,
    lengthMax: 1.42,
    toeSpring: 0.08,
    outsoleThick: 0.075,
    heelMidsoleH: 0.28,
    foreMidsoleH: 0.16,
    collarHeight: 0.66,
    collarScoop: 0.17,
    instepPeak: 0.56,
    vampDrop: 0.28,
    toeBoxHeight: 0.23,
    isBoot: false,
    isClassic: false,
    isRunner: false,
  };
}

/** Smooth X position along shoe length t in [0..1] (0 = heel, 1 = toe) */
function lastX(t: number, lp: LastProfile): number {
  return THREE.MathUtils.lerp(lp.lengthMin, lp.lengthMax, t);
}

/** Subtle anatomical right-foot Z centerline offset (medial arch curve) */
function lastCenterZ(t: number): number {
  const archCurve = -Math.exp(-Math.pow((t - 0.38) / 0.19, 2)) * 0.04;
  const toeSwing = Math.exp(-Math.pow((t - 0.82) / 0.18, 2)) * 0.025;
  return archCurve + toeSwing;
}

/** Rounded anatomical half-width along X with smooth heel & toe endcaps */
function lastHalfWidth(t: number, isClassic = false): number {
  const tc = THREE.MathUtils.clamp(t, 0, 1);
  // Smooth end rounding using super-ellipse taper near t=0 and t=1
  const heelCap = tc < 0.18 ? Math.pow(Math.max(0, Math.sin((tc / 0.18) * (Math.PI / 2))), 0.62) : 1;
  const toePower = isClassic ? 0.62 : 0.52;
  const toeCap = tc > 0.72 ? Math.pow(Math.max(0, Math.sin(((1 - tc) / 0.28) * (Math.PI / 2))), toePower) : 1;

  const base = 0.39;
  const forefoot = Math.exp(-Math.pow((tc - 0.65) / 0.22, 2)) * (isClassic ? 0.08 : 0.125);
  const archPinch = -Math.exp(-Math.pow((tc - 0.36) / 0.15, 2)) * 0.068;
  const heelTrim = -Math.exp(-Math.pow((tc - 0.08) / 0.15, 2)) * 0.035;

  return Math.max(0.008, (base + forefoot + archPinch + heelTrim) * heelCap * toeCap);
}

/** Sole bottom Y coordinate (flat ground contact patch + athletic toe spring) */
function soleBottomY(t: number, lp: LastProfile): number {
  const tc = THREE.MathUtils.clamp(t, 0, 1);
  const heelBevel = tc < 0.1 ? Math.pow((0.1 - tc) / 0.1, 2) * (lp.isClassic ? 0.01 : 0.032) : 0;
  const toeRise = tc > 0.68 ? Math.pow((tc - 0.68) / 0.32, 2.05) * lp.toeSpring : 0;
  return heelBevel + toeRise;
}

/** Top of outsole / bottom of midsole */
function outsoleTopY(t: number, lp: LastProfile): number {
  const tc = THREE.MathUtils.clamp(t, 0, 1);
  const heelExtra = (1 - tc) * 0.014;
  return soleBottomY(tc, lp) + lp.outsoleThick + heelExtra;
}

/** Top of midsole / base of upper */
function midsoleTopY(t: number, lp: LastProfile): number {
  const tc = THREE.MathUtils.clamp(t, 0, 1);
  const ease = Math.pow(1 - tc, 1.35);
  const wedge = THREE.MathUtils.lerp(lp.foreMidsoleH, lp.heelMidsoleH, ease);
  // Subtle sculpted dip at the arch for visual lightness
  const archSculpt = -Math.exp(-Math.pow((tc - 0.39) / 0.15, 2)) * (lp.isClassic ? 0.0 : 0.025);
  return outsoleTopY(tc, lp) + wedge + archSculpt;
}

/** True shoe side-profile upper height measured ABOVE midsoleTopY(t) */
function upperProfileHeight(t: number, lp: LastProfile): number {
  const tc = THREE.MathUtils.clamp(t, 0, 1);

  if (tc < 0.11) {
    // Sculpted rear heel counter rounding gently toward top tab
    const hT = tc / 0.11;
    return lp.collarHeight * Math.pow(Math.sin(hT * (Math.PI / 2)), 0.42);
  }
  if (tc < 0.42) {
    // Ankle collar cutout dip between heel peak and instep throat
    const aT = (tc - 0.11) / 0.31;
    const base = THREE.MathUtils.lerp(lp.collarHeight, lp.instepPeak, aT);
    const scoop = Math.sin(aT * Math.PI) * lp.collarScoop;
    return base - scoop;
  }
  if (tc < 0.72) {
    // Smooth sleek instep/vamp slope down to toe box crown
    const vT = (tc - 0.42) / 0.3;
    const sCurve = THREE.MathUtils.smoothstep(vT, 0, 1);
    return THREE.MathUtils.lerp(lp.instepPeak, lp.vampDrop, sCurve);
  }
  // Rounded toe box dome dropping cleanly into toe bumper
  const toeT = (tc - 0.72) / 0.28;
  return Math.max(0.055, lp.vampDrop * Math.pow(Math.max(0, 1 - toeT), 0.56) * (0.94 + lp.toeBoxHeight * 0.2));
}

/**
 * Evaluates a point on the sculpted upper surface:
 *   t in [0..1] (heel -> toe)
 *   side in {-1 (lateral), +1 (medial)}
 *   v in [0..1] (0 = midsole seam, 1 = top ridge / ankle collar rim)
 *   proudOffset adds outward thickness along lateral/vertical surface for snug overlays.
 */
function evalUpperSurface(
  t: number,
  side: number,
  v: number,
  lp: LastProfile,
  proudOffset = 0
): THREE.Vector3 {
  const tc = THREE.MathUtils.clamp(t, 0, 1);
  const vc = THREE.MathUtils.clamp(v, 0, 1);

  const baseY = midsoleTopY(tc, lp);
  const hMax = upperProfileHeight(tc, lp);
  const hw = lastHalfWidth(tc, lp.isClassic);
  const cz = lastCenterZ(tc);

  // Opening width factor: ankle opening stays open from t=0.09..0.44; forefoot closes smoothly to midline
  const openBlend =
    tc < 0.42
      ? 1 - THREE.MathUtils.smoothstep(tc, 0.31, 0.42)
      : 0;
  // Heel rim leans gently inward near top for a snug Achilles grip
  const heelInward = tc < 0.14 ? 0.48 : 0.44;
  const collarOpeningFraction = THREE.MathUtils.lerp(0.0, heelInward, openBlend);

  // Slight outward anatomical bulge at lower-mid wall, smooth crown rounding near top
  const sideAngle = vc * (Math.PI / 2);
  const widthFactor = THREE.MathUtils.lerp(
    collarOpeningFraction,
    1.0,
    Math.pow(Math.cos(sideAngle), 0.62)
  );
  const lowerBelly = Math.sin(vc * Math.PI) * 0.045 * (1 - openBlend * 0.4);

  // Heel tip curves slightly forward at top; toe box curls subtly back at crown
  const heelTuck = tc < 0.18 ? Math.pow(vc, 1.35) * (1 - tc / 0.18) * (lp.isBoot ? 0.05 : 0.095) : 0;
  const toeTuck = tc > 0.78 ? -Math.pow(vc, 1.3) * ((tc - 0.78) / 0.22) * 0.075 : 0;

  const x = lastX(tc, lp) + heelTuck + toeTuck;
  const y = baseY + Math.pow(vc, 0.9) * hMax + proudOffset * Math.sin(sideAngle);
  const z = cz + side * (hw * (widthFactor + lowerBelly) + proudOffset * Math.cos(sideAngle));

  return new THREE.Vector3(x, y, z);
}

/** Procedural crisp leather / mesh / suede textures (zero external requests) */
function createUpperTextures(
  maxAnisotropy: number,
  finish: ShoeFinishId
): { colorMap: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } {
  const size = 1024;
  const cCanvas = document.createElement('canvas');
  cCanvas.width = size;
  cCanvas.height = size;
  const cCtx = cCanvas.getContext('2d')!;
  cCtx.fillStyle = '#ffffff';
  cCtx.fillRect(0, 0, size, size);

  const bCanvas = document.createElement('canvas');
  bCanvas.width = size;
  bCanvas.height = size;
  const bCtx = bCanvas.getContext('2d')!;
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);

  if (finish === 'knit') {
    for (let y = 0; y < size; y += 6) {
      for (let x = 0; x < size; x += 6) {
        const shift = (y / 6) % 2 === 0 ? 0 : 3;
        const px = (x + shift) % size;
        cCtx.fillStyle = 'rgba(0,0,0,0.08)';
        cCtx.fillRect(px, y, 4, 2);
        cCtx.fillStyle = 'rgba(255,255,255,0.05)';
        cCtx.fillRect((px + 2) % size, y + 3, 2, 2);

        bCtx.fillStyle = '#c4c4c4';
        bCtx.fillRect(px, y, 3, 2);
        bCtx.fillStyle = '#404040';
        bCtx.fillRect((px + 3) % size, y + 3, 3, 2);
      }
    }
  } else if (finish === 'suede') {
    let seed = 4201;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };
    for (let i = 0; i < 12000; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const v = 232 + Math.floor(rand() * 23);
      cCtx.fillStyle = `rgb(${v},${v},${v})`;
      cCtx.fillRect(x, y, 2, 2);

      const bv = 90 + Math.floor(rand() * 75);
      bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
      bCtx.fillRect(x, y, 2, 2);
    }
  } else {
    // Luxury fine tumbled calfskin leather
    let seed = 9187;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };
    for (let i = 0; i < 5500; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const r = 1 + rand() * 2.2;
      const shade = 240 + Math.floor(rand() * 15);
      cCtx.fillStyle = `rgb(${shade},${shade},${shade})`;
      cCtx.beginPath();
      cCtx.arc(x, y, r, 0, Math.PI * 2);
      cCtx.fill();

      const bVal = 112 + Math.floor(rand() * 48);
      bCtx.fillStyle = `rgb(${bVal},${bVal},${bVal})`;
      bCtx.beginPath();
      bCtx.arc(x, y, r, 0, Math.PI * 2);
      bCtx.fill();
    }
  }

  const colorMap = new THREE.CanvasTexture(cCanvas);
  colorMap.colorSpace = THREE.SRGBColorSpace;
  colorMap.wrapS = THREE.RepeatWrapping;
  colorMap.wrapT = THREE.RepeatWrapping;
  colorMap.repeat.set(3, 2);
  colorMap.anisotropy = maxAnisotropy;

  const bumpMap = new THREE.CanvasTexture(bCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(3, 2);
  bumpMap.anisotropy = maxAnisotropy;

  return { colorMap, bumpMap };
}

function createInsoleTexture(maxAnisotropy: number, bgHex: string, fgHex: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, 512, 256);

  // Subtle cushioned diagonal quilting lines
  ctx.strokeStyle = 'rgba(255,255,255,0.08)';
  ctx.lineWidth = 3;
  for (let x = -256; x < 768; x += 28) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + 256, 256);
    ctx.stroke();
  }

  ctx.strokeStyle = fgHex;
  ctx.globalAlpha = 0.65;
  ctx.lineWidth = 4;
  ctx.strokeRect(100, 62, 180, 132);
  ctx.globalAlpha = 1;

  ctx.fillStyle = fgHex;
  ctx.font = '700 44px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('NEW', 190, 112);
  ctx.font = '600 22px sans-serif';
  ctx.fillText('COMFORT FIT', 190, 156);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createTongueCrestTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 160;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#111A2E';
  ctx.fillRect(0, 0, 256, 160);
  ctx.strokeStyle = '#E0BE86';
  ctx.lineWidth = 6;
  ctx.strokeRect(10, 10, 236, 140);

  ctx.fillStyle = '#F0D3A0';
  ctx.font = '700 54px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('NEW', 128, 68);
  ctx.fillStyle = '#CAD6EA';
  ctx.font = '600 20px sans-serif';
  ctx.fillText('SHOES', 128, 116);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createRadialGradient(
    size * 0.5,
    size * 0.5,
    size * 0.08,
    size * 0.5,
    size * 0.5,
    size * 0.48
  );
  grad.addColorStop(0, 'rgba(6, 12, 26, 0.52)');
  grad.addColorStop(0.45, 'rgba(6, 12, 26, 0.24)');
  grad.addColorStop(0.8, 'rgba(6, 12, 26, 0.06)');
  grad.addColorStop(1, 'rgba(6, 12, 26, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Builds a smooth closed slab (for outsole, midsole, insole) using exact station profiles
 * so bottom contact, toe spring, heel flare, and arch sculpt align with zero gaps.
 */
function buildSculptedSlabGeometry(
  lp: LastProfile,
  getBottomY: (t: number) => number,
  getTopY: (t: number) => number,
  widthScaleBottom: number,
  widthScaleTop: number,
  ringPts = 96
): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const rings = 5;
  for (let ir = 0; ir <= rings; ir++) {
    const rFrac = ir / rings; // 0 = bottom face edge, 1 = top face edge
    const edgeRound = Math.sin(rFrac * Math.PI); // subtle outward convex wall flare
    const wScale = THREE.MathUtils.lerp(widthScaleBottom, widthScaleTop, rFrac) + edgeRound * 0.025;

    for (let ia = 0; ia <= ringPts; ia++) {
      const ang = (ia / ringPts) * Math.PI * 2;
      const tRaw = (Math.cos(ang) + 1) * 0.5; // 0 = heel, 1 = toe
      const side = Math.sin(ang); // -1..+1
      const x = lastX(tRaw, lp);
      const cz = lastCenterZ(tRaw);
      const hw = lastHalfWidth(tRaw, lp.isClassic) * wScale;
      const bY = getBottomY(tRaw);
      const tY = getTopY(tRaw);

      // Taper edge slightly inward at very bottom and very top for crisp chamfered bevel
      const bevelIn = ir === 0 || ir === rings ? 0.96 : 1.0;
      const y = THREE.MathUtils.lerp(bY, tY, rFrac);
      const z = cz + side * hw * bevelIn;
      const xAdjust = lastX(0.5, lp) + (x - lastX(0.5, lp)) * (ir === 0 || ir === rings ? 0.992 : 1.0 + edgeRound * 0.008);

      positions.push(xAdjust, y, z);
      uvs.push(ia / ringPts, rFrac);
    }
  }

  const stride = ringPts + 1;
  for (let ir = 0; ir < rings; ir++) {
    for (let ia = 0; ia < ringPts; ia++) {
      const a = ir * stride + ia;
      const b = a + 1;
      const c = (ir + 1) * stride + ia;
      const d = c + 1;
      indices.push(a, c, b);
      indices.push(b, c, d);
    }
  }

  // Cap top & bottom faces using centerline fan strips
  const addCap = (ringIdx: number, isBottom: boolean) => {
    const capStart = positions.length / 3;
    const baseOffset = ringIdx * stride;
    for (let ia = 0; ia <= ringPts; ia++) {
      const ang = (ia / ringPts) * Math.PI * 2;
      const tRaw = (Math.cos(ang) + 1) * 0.5;
      const x = lastX(tRaw, lp);
      const cz = lastCenterZ(tRaw);
      const y = isBottom ? getBottomY(tRaw) : getTopY(tRaw);
      positions.push(x, y, cz);
      uvs.push(tRaw, 0.5);
    }
    for (let ia = 0; ia < ringPts; ia++) {
      const edgeA = baseOffset + ia;
      const edgeB = baseOffset + ia + 1;
      const midA = capStart + ia;
      const midB = capStart + ia + 1;
      if (isBottom) {
        indices.push(midA, edgeA, edgeB);
        indices.push(midA, edgeB, midB);
      } else {
        indices.push(midA, edgeB, edgeA);
        indices.push(midA, midB, edgeB);
      }
    }
  };

  addCap(0, true); // bottom face facing -Y
  addCap(rings, false); // top face facing +Y

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds the watertight sculpted upper shell (left & right flanks joined cleanly over vamp/toe/heel)
 */
function buildLastUpperGeometry(lp: LastProfile): THREE.BufferGeometry {
  const tSegs = 120;
  const vSegs = 40;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (const side of [-1, 1]) {
    const baseVertex = positions.length / 3;
    for (let iv = 0; iv <= vSegs; iv++) {
      const v = iv / vSegs;
      for (let it = 0; it <= tSegs; it++) {
        const t = it / tSegs;
        const p = evalUpperSurface(t, side, v, lp, 0);
        positions.push(p.x, p.y, p.z);
        uvs.push(t * 2.2, v);
      }
    }

    const stride = tSegs + 1;
    for (let iv = 0; iv < vSegs; iv++) {
      for (let it = 0; it < tSegs; it++) {
        const a = baseVertex + iv * stride + it;
        const b = a + 1;
        const c = baseVertex + (iv + 1) * stride + it;
        const d = c + 1;
        if (side > 0) {
          indices.push(a, b, c);
          indices.push(b, d, c);
        } else {
          indices.push(a, c, b);
          indices.push(b, c, d);
        }
      }
    }
  }

  // Softly stitch heel back seam cap (t = 0) & vamp bridge are naturally closed by evalUpperSurface width taper
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds an anatomical overlay panel wrapped flush over a (t, v) patch of the upper surface.
 * Used for toe mudguard, heel counter stabilizer, eyestay strips, and signature side stripes.
 */
function buildSurfacePatchGeometry(
  lp: LastProfile,
  side: number,
  tStart: number,
  tEnd: number,
  vMinFn: (u: number) => number,
  vMaxFn: (u: number) => number,
  proudOffset: number,
  tSegs = 48,
  vSegs = 16
): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let iv = 0; iv <= vSegs; iv++) {
    const vFrac = iv / vSegs;
    for (let it = 0; it <= tSegs; it++) {
      const u = it / tSegs;
      const t = THREE.MathUtils.lerp(tStart, tEnd, u);
      const vLo = vMinFn(u);
      const vHi = vMaxFn(u);
      const v = THREE.MathUtils.lerp(vLo, vHi, vFrac);
      // Soft feather down to upper surface at patch borders so it reads like stitched leather!
      const edgeTaper = Math.sin(u * Math.PI) * 0.35 + 0.65;
      const p = evalUpperSurface(t, side, v, lp, proudOffset * edgeTaper);
      positions.push(p.x, p.y, p.z);
      uvs.push(u, vFrac);
    }
  }

  const stride = tSegs + 1;
  for (let iv = 0; iv < vSegs; iv++) {
    for (let it = 0; it < tSegs; it++) {
      const a = iv * stride + it;
      const b = a + 1;
      const c = (iv + 1) * stride + it;
      const d = c + 1;
      if (side > 0) {
        indices.push(a, b, c);
        indices.push(b, d, c);
      } else {
        indices.push(a, c, b);
        indices.push(b, c, d);
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a sleek wide flat woven shoelace ribbon along a 3D CatmullRomCurve3.
 */
function buildFlatLaceRibbon(
  curve: THREE.CatmullRomCurve3,
  width = 0.044,
  thickness = 0.011,
  segments = 18
): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const up = new THREE.Vector3(0, 1, 0);
  const tangent = new THREE.Vector3();
  const side = new THREE.Vector3();
  const normal = new THREE.Vector3();

  // Rectangular rounded cross-section: 4 corners
  const hw = width * 0.5;
  const ht = thickness * 0.5;
  const profile: [number, number][] = [
    [-hw, -ht],
    [hw, -ht],
    [hw, ht],
    [-hw, ht],
  ];

  for (let i = 0; i <= segments; i++) {
    const u = i / segments;
    const pt = curve.getPointAt(u);
    curve.getTangentAt(u, tangent).normalize();
    side.crossVectors(up, tangent);
    if (side.lengthSq() < 0.0001) side.set(0, 0, 1);
    else side.normalize();
    normal.crossVectors(tangent, side).normalize();

    for (let j = 0; j < 4; j++) {
      const [ox, oy] = profile[j];
      const px = pt.x + side.x * ox + normal.x * oy;
      const py = pt.y + side.y * ox + normal.y * oy;
      const pz = pt.z + side.z * ox + normal.z * oy;
      positions.push(px, py, pz);
      uvs.push(u * 4, j / 3);
    }
  }

  for (let i = 0; i < segments; i++) {
    const row = i * 4;
    const nextRow = (i + 1) * 4;
    for (let j = 0; j < 4; j++) {
      const jNext = (j + 1) % 4;
      indices.push(row + j, nextRow + j, row + jNext);
      indices.push(row + jNext, nextRow + j, nextRow + jNext);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds the inner recessed collar & sockliner cavity so top-down views look plush and finished.
 */
function buildInnerCollarLining(lp: LastProfile): THREE.BufferGeometry {
  const tStart = 0.045;
  const tEnd = 0.43;
  const tSegs = 28;
  const vSegs = 10;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (const side of [-1, 1]) {
    const baseVertex = positions.length / 3;
    for (let iv = 0; iv <= vSegs; iv++) {
      const vFrac = iv / vSegs; // 0 = rim edge, 1 = deep footbed
      for (let it = 0; it <= tSegs; it++) {
        const u = it / tSegs;
        const t = THREE.MathUtils.lerp(tStart, tEnd, u);
        const rimPt = evalUpperSurface(t, side, 0.99, lp, 0.008);
        const innerPt = evalUpperSurface(t, side, THREE.MathUtils.lerp(0.99, 0.14, vFrac), lp, -0.022 * vFrac);

        // Smooth lip curvature rolling inward at the top of the collar
        const lipRoll = Math.sin(vFrac * Math.PI * 0.5);
        const px = THREE.MathUtils.lerp(rimPt.x, innerPt.x, lipRoll);
        const py = THREE.MathUtils.lerp(rimPt.y + 0.016, innerPt.y, vFrac);
        const pz = THREE.MathUtils.lerp(rimPt.z * 0.96, innerPt.z * 0.86, vFrac);

        positions.push(px, py, pz);
        uvs.push(u, vFrac);
      }
    }

    const stride = tSegs + 1;
    for (let iv = 0; iv < vSegs; iv++) {
      for (let it = 0; it < tSegs; it++) {
        const a = baseVertex + iv * stride + it;
        const b = a + 1;
        const c = baseVertex + (iv + 1) * stride + it;
        const d = c + 1;
        if (side > 0) {
          indices.push(a, c, b);
          indices.push(b, c, d);
        } else {
          indices.push(a, b, c);
          indices.push(b, d, c);
        }
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds the ergonomic contoured shoe tongue tucked right along the instep slope between the eyestays.
 */
function buildContouredTongueGeometry(lp: LastProfile): THREE.BufferGeometry {
  const tSegs = 20;
  const wSegs = 12;
  const tStart = lp.isBoot ? 0.3 : 0.36;
  const tEnd = 0.67;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let it = 0; it <= tSegs; it++) {
    const u = it / tSegs; // 0 = top crest of tongue, 1 = root under vamp
    const t = THREE.MathUtils.lerp(tStart, tEnd, u);
    const leftEdge = evalUpperSurface(t, -1, 0.96, lp, -0.01);
    const rightEdge = evalUpperSurface(t, 1, 0.96, lp, -0.01);
    const topBoost = u < 0.25 ? Math.pow((0.25 - u) / 0.25, 1.1) * 0.14 : 0;

    for (let iw = 0; iw <= wSegs; iw++) {
      const wf = iw / wSegs; // 0 = lateral edge, 1 = medial edge
      const arch = Math.sin(wf * Math.PI); // slight convex pillow crown
      const px = THREE.MathUtils.lerp(leftEdge.x, rightEdge.x, wf) - topBoost * 0.45 * arch;
      const pz = THREE.MathUtils.lerp(leftEdge.z * 0.92, rightEdge.z * 0.92, wf);
      const py = THREE.MathUtils.lerp(leftEdge.y, rightEdge.y, wf) + topBoost * arch + arch * 0.042 + 0.01;
      positions.push(px, py, pz);
      uvs.push(wf, u);
    }
  }

  const stride = wSegs + 1;
  for (let it = 0; it < tSegs; it++) {
    for (let iw = 0; iw < wSegs; iw++) {
      const a = it * stride + iw;
      const b = a + 1;
      const c = (it + 1) * stride + iw;
      const d = c + 1;
      indices.push(a, c, b);
      indices.push(b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds the complete high-craft sculpted 3D footwear assembly with exact surface-fitted overlays,
 * flat woven laces, recessed heel air capsule, plush interior collar, and practical exploded-view inspection.
 */
export function buildProceduralShoe(options: BuildShoeOptions): BuiltShoeModel {
  const { category, colorway, finish, maxAnisotropy, isSoftwareGl } = options;
  const lp = getLastProfile(category);

  const root = new THREE.Group();
  root.name = 'NewShoesSculpted3D';

  const geometriesToDispose: THREE.BufferGeometry[] = [];
  const texturesToDispose: THREE.Texture[] = [];
  const explodableParts: ExplodablePart[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(geo: T): T => {
    geometriesToDispose.push(geo);
    return geo;
  };

  const registerPart = (id: ShoeLayerSpec['id'], object: THREE.Object3D, explodeDelta: THREE.Vector3) => {
    explodableParts.push({
      id,
      object,
      restPos: object.position.clone(),
      explodeDelta,
    });
  };

  const upperTextures = createUpperTextures(maxAnisotropy, finish);
  const insoleTex = createInsoleTexture(maxAnisotropy, colorway.liningHex, colorway.insoleHex);
  const tongueBadgeTex = createTongueCrestTexture(maxAnisotropy);
  texturesToDispose.push(upperTextures.colorMap, upperTextures.bumpMap, insoleTex, tongueBadgeTex);

  const materials = {
    upper: new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(colorway.upperHex),
      map: upperTextures.colorMap,
      bumpMap: upperTextures.bumpMap,
      bumpScale: finish === 'knit' ? 0.022 : 0.014,
      roughness: 0.55,
      metalness: 0.02,
      sheen: 0.4,
      sheenColor: new THREE.Color('#ffffff'),
      sheenRoughness: 0.6,
      clearcoat: 0.22,
      clearcoatRoughness: 0.38,
      envMapIntensity: 0.9,
      specularIntensity: 1.0,
      side: THREE.DoubleSide,
    }),
    overlay: new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(colorway.overlayHex),
      bumpMap: upperTextures.bumpMap,
      bumpScale: 0.01,
      roughness: 0.38,
      metalness: 0.05,
      clearcoat: 0.35,
      clearcoatRoughness: 0.3,
      envMapIntensity: 0.85,
      side: THREE.DoubleSide,
    }),
    midsole: new THREE.MeshStandardMaterial({
      color: new THREE.Color(colorway.midsoleHex),
      roughness: 0.58,
      metalness: 0.01,
      bumpMap: upperTextures.bumpMap,
      bumpScale: 0.006,
      envMapIntensity: 0.85,
    }),
    outsole: new THREE.MeshStandardMaterial({
      color: new THREE.Color(colorway.outsoleHex),
      roughness: 0.82,
      metalness: 0.02,
      bumpMap: upperTextures.bumpMap,
      bumpScale: 0.01,
      envMapIntensity: 0.7,
    }),
    accent: new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(colorway.accentHex),
      roughness: 0.38,
      metalness: 0.08,
      clearcoat: 0.3,
      clearcoatRoughness: 0.28,
      envMapIntensity: 0.9,
      side: THREE.DoubleSide,
    }),
    lace: new THREE.MeshStandardMaterial({
      color: new THREE.Color(colorway.laceHex),
      roughness: 0.85,
      metalness: 0.0,
      bumpMap: upperTextures.bumpMap,
      bumpScale: 0.008,
      envMapIntensity: 0.6,
    }),
    lining: new THREE.MeshStandardMaterial({
      color: new THREE.Color(colorway.liningHex),
      roughness: 0.92,
      metalness: 0.0,
      side: THREE.DoubleSide,
    }),
    insole: new THREE.MeshStandardMaterial({
      map: insoleTex,
      roughness: 0.82,
      metalness: 0.0,
    }),
    airUnit: new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(colorway.airTintHex),
      roughness: 0.09,
      metalness: 0.06,
      transmission: isSoftwareGl ? 0 : 0.78,
      transparent: true,
      opacity: isSoftwareGl ? 0.68 : 1.0,
      ior: 1.48,
      thickness: 0.3,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
    }),
    metal: new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(colorway.metalHex),
      roughness: 0.18,
      metalness: 0.92,
      anisotropy: 0.7,
      clearcoat: 0.3,
    }),
    stitch: new THREE.MeshStandardMaterial({
      color: new THREE.Color(colorway.stitchHex),
      roughness: 0.82,
      metalness: 0.0,
    }),
    tongueBadge: new THREE.MeshStandardMaterial({
      map: tongueBadgeTex,
      roughness: 0.32,
      metalness: 0.32,
    }),
  };

  // =========================================================================
  // 1. SCULPTED RUBBER OUTSOLE + HERRINGBONE GRIP LUGS (Grounded at y = 0)
  // =========================================================================
  const outsoleGroup = new THREE.Group();
  outsoleGroup.name = 'OutsoleAssembly';

  const outsoleGeo = trackGeo(
    buildSculptedSlabGeometry(
      lp,
      (t) => soleBottomY(t, lp),
      (t) => outsoleTopY(t, lp),
      1.025,
      1.045
    )
  );
  const outsoleMesh = new THREE.Mesh(outsoleGeo, materials.outsole);
  outsoleMesh.castShadow = true;
  outsoleMesh.receiveShadow = true;
  outsoleGroup.add(outsoleMesh);

  // Subtle instanced rubber traction ribs tucked flush beneath the contact patch
  const lugGeo = trackGeo(new THREE.BoxGeometry(0.085, 0.018, 0.44));
  const lugCount = 12;
  const lugs = new THREE.InstancedMesh(lugGeo, materials.outsole, lugCount);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < lugCount; i++) {
    const t = THREE.MathUtils.lerp(0.11, 0.88, i / (lugCount - 1));
    const hw = lastHalfWidth(t, lp.isClassic);
    dummy.position.set(lastX(t, lp), soleBottomY(t, lp) + 0.008, lastCenterZ(t));
    dummy.rotation.set(0, (i % 2 === 0 ? 1 : -1) * 0.12, 0);
    dummy.scale.set(1, 1, Math.min(1.85, (hw * 1.65) / 0.44));
    dummy.updateMatrix();
    lugs.setMatrixAt(i, dummy.matrix);
  }
  lugs.instanceMatrix.needsUpdate = true;
  lugs.computeBoundingSphere();
  outsoleGroup.add(lugs);

  root.add(outsoleGroup);
  registerPart('outsole', outsoleGroup, new THREE.Vector3(0, -0.58, 0));

  // =========================================================================
  // 2. ATHLETIC EVA MIDSOLE (Clean heel flare + sculpted sidewall groove)
  // =========================================================================
  const midsoleGroup = new THREE.Group();
  midsoleGroup.name = 'MidsoleAssembly';

  const midsoleGeo = trackGeo(
    buildSculptedSlabGeometry(
      lp,
      (t) => outsoleTopY(t, lp) - 0.008,
      (t) => midsoleTopY(t, lp),
      1.045,
      1.01
    )
  );
  const midsoleMesh = new THREE.Mesh(midsoleGeo, materials.midsole);
  midsoleMesh.castShadow = true;
  midsoleMesh.receiveShadow = true;
  midsoleGroup.add(midsoleMesh);

  // Sleek midsole flank accent pin-line curving along the shoe body
  if (!lp.isClassic) {
    for (const side of [-1, 1]) {
      const stripPts: THREE.Vector3[] = [];
      for (let i = 0; i <= 16; i++) {
        const t = THREE.MathUtils.lerp(0.14, 0.84, i / 16);
        const yMid = THREE.MathUtils.lerp(outsoleTopY(t, lp), midsoleTopY(t, lp), 0.56);
        const hw = lastHalfWidth(t, lp.isClassic) * 1.038;
        stripPts.push(new THREE.Vector3(lastX(t, lp), yMid, lastCenterZ(t) + side * hw));
      }
      const stripCurve = new THREE.CatmullRomCurve3(stripPts);
      const stripGeo = trackGeo(new THREE.TubeGeometry(stripCurve, 32, 0.011, 8, false));
      midsoleGroup.add(new THREE.Mesh(stripGeo, materials.accent));
    }
  }

  root.add(midsoleGroup);
  registerPart('midsole', midsoleGroup, new THREE.Vector3(0, -0.28, 0));

  // =========================================================================
  // 3. FLUSH HEEL CUSHION GEL INSERT & INNER KINETIC PILLARS (Zero bulge!)
  // =========================================================================
  const airGroup = new THREE.Group();
  airGroup.name = 'AirCushionAssembly';

  if (!lp.isClassic) {
    // Slim curved heel gel insert strip hugging the rear midsole sidewall cleanly
    for (const side of [-1, 1]) {
      const gelPts: THREE.Vector3[] = [];
      for (let i = 0; i <= 14; i++) {
        const u = i / 14;
        const t = THREE.MathUtils.lerp(0.08, 0.34, u);
        const yBot = outsoleTopY(t, lp);
        const yTop = midsoleTopY(t, lp);
        const yMid = THREE.MathUtils.lerp(yBot, yTop, 0.48);
        const hw = lastHalfWidth(t, lp.isClassic) * 1.005;
        gelPts.push(new THREE.Vector3(lastX(t, lp), yMid, lastCenterZ(t) + side * hw));
      }
      const gelCurve = new THREE.CatmullRomCurve3(gelPts);
      const gelGeo = trackGeo(buildFlatLaceRibbon(gelCurve, 0.068, 0.024, 24));
      const gelMesh = new THREE.Mesh(gelGeo, materials.airUnit);
      airGroup.add(gelMesh);
    }

    // Internal kinetic shock-absorption cylinders inside the heel core (revealed when exploding)
    const tCore = 0.2;
    const xCore = lastX(tCore, lp);
    const yCoreMid = (outsoleTopY(tCore, lp) + midsoleTopY(tCore, lp)) * 0.5;
    const coreH = Math.max(0.09, (midsoleTopY(tCore, lp) - outsoleTopY(tCore, lp)) * 0.72);
    const pillarGeo = trackGeo(new THREE.CylinderGeometry(0.055, 0.06, coreH, 20));
    for (const pxOffset of [-0.14, 0.04]) {
      const pillar = new THREE.Mesh(pillarGeo, materials.airUnit);
      pillar.position.set(xCore + pxOffset, yCoreMid, lastCenterZ(tCore));
      airGroup.add(pillar);
    }
  }

  root.add(airGroup);
  registerPart('air', airGroup, new THREE.Vector3(-0.18, -0.44, 0));

  // =========================================================================
  // 4. ERGONOMIC CUSHIONED INSOLE (Visible inside collar & exploded view)
  // =========================================================================
  const insoleGroup = new THREE.Group();
  insoleGroup.name = 'InsoleAssembly';

  const insoleGeo = trackGeo(
    buildSculptedSlabGeometry(
      lp,
      (t) => midsoleTopY(t, lp) + 0.015,
      (t) => midsoleTopY(t, lp) + 0.055,
      0.86,
      0.86,
      44
    )
  );
  const insoleMesh = new THREE.Mesh(insoleGeo, materials.insole);
  insoleGroup.add(insoleMesh);
  root.add(insoleGroup);
  registerPart('insole', insoleGroup, new THREE.Vector3(0, 0.14, 0));

  // =========================================================================
  // 5. MAIN SCULPTED UPPER SHELL + PLUSH COLLAR LINING + OVERLAYS
  // =========================================================================
  const upperGroup = new THREE.Group();
  upperGroup.name = 'UpperBodyAssembly';

  const upperGeo = trackGeo(buildLastUpperGeometry(lp));
  const upperMesh = new THREE.Mesh(upperGeo, materials.upper);
  upperMesh.castShadow = true;
  upperMesh.receiveShadow = true;
  upperGroup.add(upperMesh);

  // Plush rolled ankle collar interior lining
  const liningGeo = trackGeo(buildInnerCollarLining(lp));
  upperGroup.add(new THREE.Mesh(liningGeo, materials.lining));

  // Crisp stitched welt seam hugging the midsole/upper perimeter
  const weltPts: THREE.Vector3[] = [];
  for (let i = 0; i <= 48; i++) {
    const a = (i / 48) * Math.PI * 2;
    const t = (Math.cos(a) + 1) * 0.5;
    const side = Math.sin(a) >= 0 ? 1 : -1;
    const pt = evalUpperSurface(t, side, 0.025, lp, 0.008);
    // Use continuous signed sin to keep smooth ring around toe & heel
    const hw = lastHalfWidth(t, lp.isClassic) * 1.018;
    weltPts.push(new THREE.Vector3(lastX(t, lp), pt.y, lastCenterZ(t) + Math.sin(a) * hw));
  }
  const weltGeo = trackGeo(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(weltPts, true), 160, 0.011, 10, true));
  upperGroup.add(new THREE.Mesh(weltGeo, materials.stitch));

  // Surface-fitted Forefoot Toe-Box Mudguard Overlay (wraps tightly around nose)
  for (const side of [-1, 1]) {
    const mudguardGeo = trackGeo(
      buildSurfacePatchGeometry(
        lp,
        side,
        0.56,
        0.995,
        () => 0.0,
        (u) => 0.24 + Math.sin(u * Math.PI * 0.72) * 0.12,
        0.014,
        28,
        10
      )
    );
    const mudguard = new THREE.Mesh(mudguardGeo, materials.overlay);
    mudguard.castShadow = true;
    upperGroup.add(mudguard);
  }

  // Surface-fitted Rear Heel Counter Stabilizer (snug heel cup panels)
  for (const side of [-1, 1]) {
    const heelPanelGeo = trackGeo(
      buildSurfacePatchGeometry(
        lp,
        side,
        0.005,
        0.31,
        () => 0.0,
        (u) => THREE.MathUtils.lerp(0.6, 0.28, Math.pow(u, 1.4)),
        0.016,
        20,
        10
      )
    );
    const heelPanel = new THREE.Mesh(heelPanelGeo, materials.overlay);
    heelPanel.castShadow = true;
    upperGroup.add(heelPanel);
  }

  // Compact low-profile Achilles heel pull-loop tucked neatly along rear spine
  if (!lp.isClassic) {
    const backBase = evalUpperSurface(0.032, 1, 0.78, lp, 0.012);
    const backTop = evalUpperSurface(0.05, 1, 0.96, lp, 0.012);
    const tabCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(backBase.x, backBase.y, -0.04),
      new THREE.Vector3(backTop.x - 0.055, backTop.y + 0.025, -0.032),
      new THREE.Vector3(backTop.x - 0.068, backTop.y + 0.042, 0),
      new THREE.Vector3(backTop.x - 0.055, backTop.y + 0.025, 0.032),
      new THREE.Vector3(backBase.x, backBase.y, 0.04),
    ]);
    const tabGeo = trackGeo(new THREE.TubeGeometry(tabCurve, 18, 0.013, 8, false));
    upperGroup.add(new THREE.Mesh(tabGeo, materials.accent));
  }

  // Sculpted Athletic Side Vector Overlay Panels (flush against the quarter flank, NO wire noodle!)
  if (!lp.isClassic) {
    for (const side of [-1, 1]) {
      // Main bold sweeping diagonal accent band
      const primaryStripeGeo = trackGeo(
        buildSurfacePatchGeometry(
          lp,
          side,
          0.22,
          0.62,
          (u) => THREE.MathUtils.lerp(0.4, 0.18, Math.pow(u, 0.9)) - 0.04,
          (u) => THREE.MathUtils.lerp(0.52, 0.28, Math.pow(u, 0.9)) + Math.sin(u * Math.PI) * 0.03,
          0.018,
          24,
          6
        )
      );
      const primaryStripe = new THREE.Mesh(primaryStripeGeo, materials.accent);
      primaryStripe.castShadow = true;
      upperGroup.add(primaryStripe);

      // Secondary forward support rib echoing modern running shoe cages
      const ribOverlayGeo = trackGeo(
        buildSurfacePatchGeometry(
          lp,
          side,
          0.38,
          0.56,
          (u) => THREE.MathUtils.lerp(0.14, 0.42, u),
          (u) => THREE.MathUtils.lerp(0.24, 0.56, u),
          0.016,
          14,
          4
        )
      );
      upperGroup.add(new THREE.Mesh(ribOverlayGeo, materials.overlay));
    }
  }

  // Sculpted Eyestay Lacing Panels hugging the instep slope
  const laceTStart = lp.isBoot ? 0.34 : 0.4;
  const laceTEnd = lp.isClassic ? 0.62 : 0.66;
  for (const side of [-1, 1]) {
    const eyestayGeo = trackGeo(
      buildSurfacePatchGeometry(
        lp,
        side,
        laceTStart,
        laceTEnd,
        () => 0.72,
        () => 0.99,
        0.018,
        16,
        5
      )
    );
    upperGroup.add(new THREE.Mesh(eyestayGeo, materials.overlay));
  }

  root.add(upperGroup);
  registerPart('upper', upperGroup, new THREE.Vector3(0, 0.08, 0));

  // =========================================================================
  // 6. CONTOURED PADDED TONGUE & BRAND CREST LABEL
  // =========================================================================
  const tongueGroup = new THREE.Group();
  tongueGroup.name = 'TongueAssembly';

  const tongueGeo = trackGeo(buildContouredTongueGeometry(lp));
  const tongueMesh = new THREE.Mesh(tongueGeo, materials.upper);
  tongueMesh.castShadow = true;
  tongueGroup.add(tongueMesh);

  // Crisp stitched tongue crest patch positioned flush on the top edge of the tongue
  const badgeAnchor = evalUpperSurface(lp.isBoot ? 0.34 : 0.4, 1, 0.98, lp, 0.02);
  const badgeGeo = trackGeo(new THREE.BoxGeometry(0.11, 0.014, 0.15));
  const badgeMaterials = [
    materials.metal,
    materials.metal,
    materials.tongueBadge,
    materials.metal,
    materials.metal,
    materials.metal,
  ];
  const badgeMesh = new THREE.Mesh(badgeGeo, badgeMaterials);
  badgeMesh.position.set(badgeAnchor.x - 0.012, badgeAnchor.y + 0.045, 0);
  badgeMesh.rotation.z = -0.5;
  tongueGroup.add(badgeMesh);

  root.add(tongueGroup);
  registerPart('tongue', tongueGroup, new THREE.Vector3(0.1, 0.46, 0));

  // =========================================================================
  // 7. SURFACE-FITTED METALLIC EYELETS + FLAT WOVEN CRISSCROSS LACES & BOW
  // =========================================================================
  const lacesGroup = new THREE.Group();
  lacesGroup.name = 'LacesAndEyeletsAssembly';

  const laceRows = lp.isBoot ? 6 : lp.isClassic ? 3 : 5;
  const eyeletGeo = trackGeo(new THREE.TorusGeometry(0.019, 0.006, 8, 14));
  const eyeletInstanced = new THREE.InstancedMesh(eyeletGeo, materials.metal, laceRows * 2);

  const pairs: { left: THREE.Vector3; right: THREE.Vector3 }[] = [];
  let eIdx = 0;

  for (let r = 0; r < laceRows; r++) {
    const frac = r / Math.max(1, laceRows - 1);
    const t = THREE.MathUtils.lerp(laceTEnd - 0.02, laceTStart + 0.02, frac);
    const leftPt = evalUpperSurface(t, -1, 0.9, lp, 0.025);
    const rightPt = evalUpperSurface(t, 1, 0.9, lp, 0.025);
    pairs.push({ left: leftPt, right: rightPt });

    for (const [side, pt] of [
      [-1, leftPt],
      [1, rightPt],
    ] as const) {
      dummy.position.copy(pt);
      dummy.rotation.set(Math.PI / 2 + side * 0.42, 0, -0.45);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      eyeletInstanced.setMatrixAt(eIdx++, dummy.matrix);
    }
  }
  eyeletInstanced.instanceMatrix.needsUpdate = true;
  eyeletInstanced.computeBoundingSphere();
  lacesGroup.add(eyeletInstanced);

  // Horizontal lowest bar lace
  if (pairs.length > 0) {
    const p0 = pairs[0];
    const barMid = p0.left.clone().lerp(p0.right, 0.5).add(new THREE.Vector3(0.01, 0.055, 0));
    const barGeo = trackGeo(buildFlatLaceRibbon(new THREE.CatmullRomCurve3([p0.left, barMid, p0.right]), 0.052, 0.015, 16));
    const barMesh = new THREE.Mesh(barGeo, materials.lace);
    barMesh.castShadow = true;
    lacesGroup.add(barMesh);
  }

  // Crisscross flat woven laces hugging the arched tongue curve
  for (let r = 0; r < pairs.length - 1; r++) {
    const curr = pairs[r];
    const next = pairs[r + 1];

    const mid1 = curr.left.clone().lerp(next.right, 0.5).add(new THREE.Vector3(0, 0.06, 0));
    const strandA = trackGeo(buildFlatLaceRibbon(new THREE.CatmullRomCurve3([curr.left, mid1, next.right]), 0.05, 0.013, 16));
    const meshA = new THREE.Mesh(strandA, materials.lace);
    meshA.castShadow = true;
    lacesGroup.add(meshA);

    const mid2 = curr.right.clone().lerp(next.left, 0.5).add(new THREE.Vector3(0, 0.072, 0));
    const strandB = trackGeo(buildFlatLaceRibbon(new THREE.CatmullRomCurve3([curr.right, mid2, next.left]), 0.05, 0.013, 16));
    const meshB = new THREE.Mesh(strandB, materials.lace);
    meshB.castShadow = true;
    lacesGroup.add(meshB);
  }

  // Compact neat tied knot & flat loops sitting naturally on the upper instep
  const topPair = pairs[pairs.length - 1];
  const knotPt = topPair.left.clone().lerp(topPair.right, 0.5).add(new THREE.Vector3(0.01, 0.065, 0));
  const knotGeo = trackGeo(new THREE.SphereGeometry(0.028, 12, 12));
  const knot = new THREE.Mesh(knotGeo, materials.lace);
  knot.position.copy(knotPt);
  knot.scale.set(1.15, 0.78, 1.3);
  lacesGroup.add(knot);

  for (const side of [-1, 1]) {
    const loopCurve = new THREE.CatmullRomCurve3([
      knotPt.clone(),
      knotPt.clone().add(new THREE.Vector3(0.06, 0.045, side * 0.1)),
      knotPt.clone().add(new THREE.Vector3(-0.055, 0.05, side * 0.15)),
      knotPt.clone().add(new THREE.Vector3(-0.07, 0.01, side * 0.07)),
      knotPt.clone(),
    ]);
    const loopGeo = trackGeo(buildFlatLaceRibbon(loopCurve, 0.036, 0.009, 20));
    lacesGroup.add(new THREE.Mesh(loopGeo, materials.lace));

    const tailEnd = knotPt.clone().add(new THREE.Vector3(0.12, -0.065, side * 0.23));
    const tailCurve = new THREE.CatmullRomCurve3([
      knotPt.clone(),
      knotPt.clone().add(new THREE.Vector3(0.08, 0.0, side * 0.14)),
      tailEnd,
    ]);
    lacesGroup.add(new THREE.Mesh(trackGeo(buildFlatLaceRibbon(tailCurve, 0.034, 0.009, 14)), materials.lace));

    const aglet = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.014, 0.012, 0.048, 10)), materials.metal);
    aglet.position.copy(tailEnd);
    aglet.rotation.set(side * 0.65, 0, -0.58);
    lacesGroup.add(aglet);
  }

  root.add(lacesGroup);
  registerPart('laces', lacesGroup, new THREE.Vector3(0.14, 0.74, 0));

  // =========================================================================
  // LIVE COLORWAY, FINISH, EXPLODE & LAYER HIGHLIGHT CONTROLS
  // =========================================================================
  const applyColorway = (next: ShoeColorway) => {
    materials.upper.color.set(next.upperHex);
    materials.overlay.color.set(next.overlayHex);
    materials.midsole.color.set(next.midsoleHex);
    materials.outsole.color.set(next.outsoleHex);
    materials.accent.color.set(next.accentHex);
    materials.lace.color.set(next.laceHex);
    materials.lining.color.set(next.liningHex);
    materials.airUnit.color.set(next.airTintHex);
    materials.metal.color.set(next.metalHex);
    materials.stitch.color.set(next.stitchHex);
  };

  const applyFinish = (nextFinish: ShoeFinishId) => {
    if (nextFinish === 'suede') {
      materials.upper.roughness = 0.9;
      materials.upper.metalness = 0.0;
      materials.upper.sheen = 0.78;
      materials.upper.clearcoat = 0.0;
      materials.upper.bumpScale = 0.018;
      materials.overlay.roughness = 0.82;
      materials.overlay.metalness = 0.01;
      materials.overlay.clearcoat = 0.02;
    } else if (nextFinish === 'knit') {
      materials.upper.roughness = 0.84;
      materials.upper.metalness = 0.0;
      materials.upper.sheen = 0.55;
      materials.upper.clearcoat = 0.0;
      materials.upper.bumpScale = 0.026;
      materials.overlay.roughness = 0.36;
      materials.overlay.metalness = 0.06;
      materials.overlay.clearcoat = 0.2;
    } else {
      // Smooth full-grain leather (default) — photo-grade semi-gloss like studio shots
      materials.upper.roughness = 0.52;
      materials.upper.metalness = 0.02;
      materials.upper.sheen = 0.35;
      materials.upper.clearcoat = 0.24;
      materials.upper.clearcoatRoughness = 0.4;
      materials.upper.bumpScale = 0.008;
      materials.upper.envMapIntensity = 0.9;
      materials.overlay.roughness = 0.26;
      materials.overlay.metalness = 0.05;
      materials.overlay.clearcoat = 0.5;
      materials.overlay.envMapIntensity = 1.2;
    }
    materials.upper.needsUpdate = true;
    materials.overlay.needsUpdate = true;
  };

  const setExplode = (factor: number) => {
    const clamped = THREE.MathUtils.clamp(factor, 0, 1);
    for (const part of explodableParts) {
      part.object.position.set(
        part.restPos.x + part.explodeDelta.x * clamped,
        part.restPos.y + part.explodeDelta.y * clamped,
        part.restPos.z + part.explodeDelta.z * clamped
      );
    }
  };

  const setHighlightLayer = (layerId: ShoeLayerSpec['id'] | null) => {
    const mapLayerToMat: Record<ShoeLayerSpec['id'], THREE.MeshStandardMaterial[]> = {
      laces: [materials.lace, materials.metal],
      tongue: [materials.tongueBadge],
      upper: [materials.upper, materials.overlay, materials.accent, materials.stitch],
      insole: [materials.insole],
      air: [materials.airUnit],
      midsole: [materials.midsole],
      outsole: [materials.outsole],
    };

    const allMats: THREE.MeshStandardMaterial[] = [
      materials.upper,
      materials.overlay,
      materials.midsole,
      materials.outsole,
      materials.accent,
      materials.lace,
      materials.lining,
      materials.insole,
      materials.airUnit,
      materials.metal,
      materials.stitch,
      materials.tongueBadge,
    ];

    for (const m of allMats) {
      m.emissive.setHex(0x000000);
      m.emissiveIntensity = 0;
    }

    if (!layerId) return;
    const targets = mapLayerToMat[layerId] || [];
    for (const m of targets) {
      m.emissive.setHex(0x3a64b0);
      m.emissiveIntensity = 0.28;
    }
  };

  applyFinish(finish);

  const dispose = () => {
    for (const geo of geometriesToDispose) geo.dispose();
    for (const tex of texturesToDispose) tex.dispose();
    Object.values(materials).forEach((mat) => mat.dispose());
  };

  return {
    root,
    explodableParts,
    materials,
    applyColorway,
    applyFinish,
    setExplode,
    setHighlightLayer,
    dispose,
  };
}
