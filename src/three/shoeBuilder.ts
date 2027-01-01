import * as THREE from 'three';
import type { ShoeCategory } from '../types/store';
import type { ShoeColorway, ShoeFinishId } from './shoePalettes';

export interface ExplodablePart {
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
    airUnit: THREE.MeshPhysicalMaterial;
    metal: THREE.MeshPhysicalMaterial;
    tongueBadge: THREE.MeshStandardMaterial;
  };
  applyColorway: (colorway: ShoeColorway) => void;
  applyFinish: (finish: ShoeFinishId) => void;
  setExplode: (factor: number) => void;
  dispose: () => void;
}

interface BuildShoeOptions {
  category: ShoeCategory;
  colorway: ShoeColorway;
  finish: ShoeFinishId;
  maxAnisotropy: number;
  isSoftwareGl: boolean;
}

/**
 * Generates an anatomical foot sole contour (normalized u in [0..1])
 * X spans from heel (-1.28) to toe (+1.42); Z spans lateral (-Z) to medial (+Z).
 */
function sampleFootContour(u: number): { x: number; z: number } {
  const theta = u * Math.PI * 2;
  const c = Math.cos(theta);
  const s = Math.sin(theta);

  // Length along X: slightly elongated toe box
  const x = c >= 0 ? c * 1.42 : c * 1.28;

  // Width profile along X: fuller forefoot, sculpted midfoot arch, snug rounded heel
  const t = (x + 1.28) / 2.7; // 0 = heel, 1 = toe
  const forefootBulge = Math.exp(-Math.pow((t - 0.68) / 0.24, 2)) * 0.14;
  const archPinch = -Math.exp(-Math.pow((t - 0.36) / 0.16, 2)) * 0.085;
  const heelWidth = Math.exp(-Math.pow((t - 0.1) / 0.18, 2)) * 0.04;
  const baseHalfWidth = 0.43 + forefootBulge + archPinch + heelWidth;

  // Subtle right-foot anatomical asymmetry: medial arch curves inward slightly
  const medialShift =
    s > 0
      ? -Math.exp(-Math.pow((t - 0.38) / 0.18, 2)) * 0.055 +
        Math.exp(-Math.pow((t - 0.8) / 0.16, 2)) * 0.035
      : Math.exp(-Math.pow((t - 0.66) / 0.2, 2)) * 0.025;

  const z = s * baseHalfWidth + medialShift;
  return { x, z };
}

/**
 * Builds a closed 2D THREE.Shape in the XY plane representing the footprint
 * (when extruded along Z and rotated -PI/2 around X, shape X -> world X, shape Y -> world -Z).
 */
function createFootprintShape(scaleX = 1, scaleZ = 1): THREE.Shape {
  const pts: THREE.Vector2[] = [];
  const segments = 64;
  for (let i = 0; i < segments; i++) {
    const { x, z } = sampleFootContour(i / segments);
    pts.push(new THREE.Vector2(x * scaleX, -z * scaleZ));
  }
  const shape = new THREE.Shape(pts);
  shape.closePath();
  return shape;
}

/**
 * Procedural tumbled leather / engineered knit bump + albedo-subtle micro-grain CanvasTexture.
 */
function createUpperMicroTexture(
  maxAnisotropy: number,
  category: ShoeCategory
): { colorMap: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } {
  const size = 512;

  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const cCtx = colorCanvas.getContext('2d')!;

  cCtx.fillStyle = '#ffffff';
  cCtx.fillRect(0, 0, size, size);

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d')!;
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);

  if (category === 'running' || category === 'sneakers') {
    // Engineered breathable performance mesh weave
    for (let y = 0; y < size; y += 8) {
      for (let x = 0; x < size; x += 8) {
        const offset = (y / 8) % 2 === 0 ? 0 : 4;
        const px = (x + offset) % size;
        cCtx.fillStyle = 'rgba(0,0,0,0.06)';
        cCtx.fillRect(px, y, 5, 3);

        bCtx.fillStyle = '#b4b4b4';
        bCtx.fillRect(px, y, 5, 3);
        bCtx.fillStyle = '#525252';
        bCtx.fillRect((px + 3) % size, y + 4, 3, 2);
      }
    }
  } else {
    // Fine Italian leather grain pebbles
    let seed = 1337;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };
    for (let i = 0; i < 4200; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const r = 1.2 + rand() * 2.4;
      const shade = 236 + Math.floor(rand() * 19);
      cCtx.fillStyle = `rgb(${shade},${shade},${shade})`;
      cCtx.beginPath();
      cCtx.arc(x, y, r, 0, Math.PI * 2);
      cCtx.fill();

      const bVal = 110 + Math.floor(rand() * 55);
      bCtx.fillStyle = `rgb(${bVal},${bVal},${bVal})`;
      bCtx.beginPath();
      bCtx.arc(x, y, r, 0, Math.PI * 2);
      bCtx.fill();
    }
  }

  // Subtle decorative double-stitch panel line along horizontal seam
  cCtx.strokeStyle = 'rgba(0,0,0,0.14)';
  cCtx.lineWidth = 2;
  cCtx.setLineDash([7, 5]);
  cCtx.beginPath();
  cCtx.moveTo(0, size * 0.32);
  cCtx.lineTo(size, size * 0.32);
  cCtx.moveTo(0, size * 0.68);
  cCtx.lineTo(size, size * 0.68);
  cCtx.stroke();

  bCtx.strokeStyle = '#ececec';
  bCtx.lineWidth = 2.5;
  bCtx.setLineDash([7, 5]);
  bCtx.beginPath();
  bCtx.moveTo(0, size * 0.32);
  bCtx.lineTo(size, size * 0.32);
  bCtx.moveTo(0, size * 0.68);
  bCtx.lineTo(size, size * 0.68);
  bCtx.stroke();

  const colorMap = new THREE.CanvasTexture(colorCanvas);
  colorMap.colorSpace = THREE.SRGBColorSpace;
  colorMap.wrapS = THREE.RepeatWrapping;
  colorMap.wrapT = THREE.RepeatWrapping;
  colorMap.repeat.set(3, 2);
  colorMap.anisotropy = maxAnisotropy;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(3, 2);
  bumpMap.anisotropy = maxAnisotropy;

  return { colorMap, bumpMap };
}

/**
 * Procedural crisp metallic tongue crest emblem texture ("NEW").
 */
function createTongueCrestTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 512, 256);
  grad.addColorStop(0, '#101A30');
  grad.addColorStop(0.5, '#1B2E56');
  grad.addColorStop(1, '#0C1425');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 256);

  ctx.strokeStyle = '#E6C08A';
  ctx.lineWidth = 8;
  ctx.strokeRect(18, 18, 476, 220);

  ctx.fillStyle = '#F3D6A4';
  ctx.font = 'bold 88px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('NEW', 256, 108);

  ctx.fillStyle = '#C9D6EC';
  ctx.font = '600 34px sans-serif';
  ctx.fillText('STUDIO EDITION', 256, 178);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

/**
 * Procedural radial soft contact shadow texture grounded beneath the shoe.
 */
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
  grad.addColorStop(0, 'rgba(6, 12, 26, 0.58)');
  grad.addColorStop(0.45, 'rgba(6, 12, 26, 0.28)');
  grad.addColorStop(0.78, 'rgba(6, 12, 26, 0.08)');
  grad.addColorStop(1, 'rgba(6, 12, 26, 0)');

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Builds the anatomically sculpted lofted upper shell BufferGeometry.
 * Covers the full body of the shoe from midsole rim to toe dome & ankle collar.
 */
function buildSculptedUpperGeometry(category: ShoeCategory, soleTopY: number): THREE.BufferGeometry {
  const uSegs = 68;
  const vSegs = 22;
  const isBoot = category === 'boots';
  const isFormal = category === 'classic';
  const isRunner = category === 'running';

  const collarBoost = isBoot ? 0.56 : isFormal ? -0.1 : 0;
  const heelPeakBoost = isBoot ? 0.54 : isFormal ? -0.14 : isRunner ? 0.08 : 0;

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let iv = 0; iv <= vSegs; iv++) {
    const v = iv / vSegs; // 0 = sole rim, 1 = top ridge / collar edge
    for (let iu = 0; iu <= uSegs; iu++) {
      const u = iu / uSegs;
      const base = sampleFootContour(u);
      const t = THREE.MathUtils.clamp((base.x + 1.28) / 2.7, 0, 1); // 0 = heel, 1 = toe

      // Target vertical height of the upper profile at this X station
      let profileH: number;
      if (t > 0.72) {
        // Sleek rounded toe box curve dropping toward toe tip
        const toeT = (t - 0.72) / 0.28;
        profileH = THREE.MathUtils.lerp(0.46, 0.16, Math.pow(toeT, 1.35));
      } else if (t > 0.4) {
        // Rising vamp / instep ridge up to eyestay peak
        const vampT = (t - 0.4) / 0.32;
        profileH = THREE.MathUtils.lerp(0.84 + collarBoost * 0.45, 0.46, Math.pow(vampT, 1.15));
      } else if (t > 0.14) {
        // Curved ankle malleolus scoop dipping smoothly then rising to heel
        const ankleT = (t - 0.14) / 0.26;
        const scoop = Math.sin(ankleT * Math.PI) * (isBoot ? 0.03 : 0.14);
        profileH =
          THREE.MathUtils.lerp(0.96 + heelPeakBoost, 0.84 + collarBoost * 0.45, ankleT) - scoop;
      } else {
        // Achilles heel peak
        const heelT = t / 0.14;
        profileH = THREE.MathUtils.lerp(0.92 + heelPeakBoost, 0.96 + heelPeakBoost, heelT);
      }

      // Forefoot rocker rise matching midsole toe spring
      const toeRocker = t > 0.7 ? Math.pow((t - 0.7) / 0.3, 2) * (isFormal ? 0.05 : 0.12) : 0;

      // Cross-section rounding: slight outward fullness mid-height, smooth inward dome at top
      const domeClose =
        t > 0.46
          ? // Forefoot & vamp close almost to centerline to create a solid rounded toe dome
            THREE.MathUtils.lerp(0.55, 0.96, THREE.MathUtils.smoothstep(t, 0.46, 0.82))
          : // Ankle collar stays open to fit the foot / padded sockliner
            0.34;

      const belly = Math.sin(v * Math.PI) * 0.065;
      const radialScale = 0.96 + belly - Math.pow(v, 1.85) * domeClose;

      // Also pull toe tip subtly backward as v increases for a sculptural rounded nose
      const xPullback =
        t > 0.78 ? -Math.pow(v, 1.6) * ((t - 0.78) / 0.22) * 0.14 : 0;

      const heelCupCurve =
        t < 0.14 ? Math.sin(v * Math.PI) * -0.05 * (1 - t / 0.14) : 0;

      const px = base.x * (0.97 + belly * 0.18) + xPullback + heelCupCurve;
      const pz = base.z * radialScale;
      const py = soleTopY + toeRocker + Math.pow(v, 0.88) * profileH;

      positions.push(px, py, pz);
      uvs.push(u * 2, v);
    }
  }

  const stride = uSegs + 1;
  for (let iv = 0; iv < vSegs; iv++) {
    for (let iu = 0; iu < uSegs; iu++) {
      const a = iv * stride + iu;
      const b = a + 1;
      const c = (iv + 1) * stride + iu;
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
 * Builds a contoured forefoot mudguard / toe cap shell hugging the front half of the upper.
 */
function buildToeOverlayGeometry(soleTopY: number, isFormal: boolean): THREE.BufferGeometry {
  const uSegs = 40;
  const vSegs = 8;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  // Angles around +X toe: -0.34*PI to +0.34*PI
  const maxAngle = Math.PI * 0.36;

  for (let iv = 0; iv <= vSegs; iv++) {
    const v = iv / vSegs;
    for (let iu = 0; iu <= uSegs; iu++) {
      const frac = iu / uSegs;
      const angle = THREE.MathUtils.lerp(-maxAngle, maxAngle, frac);
      const uNorm = ((angle / (Math.PI * 2)) + 1) % 1;
      const base = sampleFootContour(uNorm);
      const t = THREE.MathUtils.clamp((base.x + 1.28) / 2.7, 0, 1);

      const archFactor = Math.cos((frac - 0.5) * Math.PI); // 1 at toe tip, 0 at sides
      const h = (0.14 + archFactor * 0.1) * (isFormal ? 0.8 : 1);
      const toeRocker = t > 0.7 ? Math.pow((t - 0.7) / 0.3, 2) * (isFormal ? 0.05 : 0.12) : 0;

      const proud = 1.032 - Math.pow(v, 1.6) * 0.12;
      const px = base.x * proud - Math.pow(v, 1.5) * 0.04 * archFactor;
      const pz = base.z * proud;
      const py = soleTopY - 0.01 + toeRocker + v * h;

      positions.push(px, py, pz);
      uvs.push(frac, v);
    }
  }

  const stride = uSegs + 1;
  for (let iv = 0; iv < vSegs; iv++) {
    for (let iu = 0; iu < uSegs; iu++) {
      const a = iv * stride + iu;
      const b = a + 1;
      const c = (iv + 1) * stride + iu;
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
 * Builds the curved rear heel stabilizer clip wrapping around the back of the shoe.
 */
function buildHeelClipGeometry(soleTopY: number, heightScale = 1): THREE.BufferGeometry {
  const uSegs = 32;
  const vSegs = 8;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  // Angles around -X heel: 0.72*PI to 1.28*PI
  const startA = Math.PI * 0.72;
  const endA = Math.PI * 1.28;

  for (let iv = 0; iv <= vSegs; iv++) {
    const v = iv / vSegs;
    for (let iu = 0; iu <= uSegs; iu++) {
      const frac = iu / uSegs;
      const angle = THREE.MathUtils.lerp(startA, endA, frac);
      const uNorm = angle / (Math.PI * 2);
      const base = sampleFootContour(uNorm);

      const centerWeight = Math.sin(frac * Math.PI); // tallest at rear spine
      const h = (0.16 + centerWeight * 0.34) * heightScale;
      const proud = 1.045 - v * 0.03;

      const px = base.x * proud - centerWeight * 0.025 * Math.sin(v * Math.PI);
      const pz = base.z * proud;
      const py = soleTopY - 0.02 + v * h;

      positions.push(px, py, pz);
      uvs.push(frac, v);
    }
  }

  const stride = uSegs + 1;
  for (let iv = 0; iv < vSegs; iv++) {
    for (let iu = 0; iu < uSegs; iu++) {
      const a = iv * stride + iu;
      const b = a + 1;
      const c = (iv + 1) * stride + iu;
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
 * Builds the aerodynamic swept signature side wing emblem (ExtrudeGeometry with smooth bevel).
 */
function createSignatureWingGeometry(): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(-0.56, 0.08);
  shape.bezierCurveTo(-0.22, -0.14, 0.16, -0.06, 0.58, 0.24);
  shape.bezierCurveTo(0.28, 0.08, -0.04, 0.03, -0.24, 0.12);
  shape.bezierCurveTo(-0.36, 0.17, -0.48, 0.16, -0.56, 0.08);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.028,
    bevelEnabled: true,
    bevelThickness: 0.012,
    bevelSize: 0.01,
    bevelSegments: 3,
    curveSegments: 20,
  });
  geo.center();
  return geo;
}

/**
 * Builds the complete composite 12+ part procedural 3D shoe model with exploded-view kinematics,
 * live colorway/finish switching, and full disposal support.
 */
export function buildProceduralShoe(options: BuildShoeOptions): BuiltShoeModel {
  const { category, colorway, finish, maxAnisotropy, isSoftwareGl } = options;

  const isBoot = category === 'boots';
  const isFormal = category === 'classic';
  const isRunner = category === 'running';
  const isChunky = category === 'sneakers' || isRunner;

  const root = new THREE.Group();
  root.name = 'NewShoesProceduralModel';

  const geometriesToDispose: THREE.BufferGeometry[] = [];
  const texturesToDispose: THREE.Texture[] = [];
  const explodableParts: ExplodablePart[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(geo: T): T => {
    geometriesToDispose.push(geo);
    return geo;
  };

  const registerPart = (object: THREE.Object3D, explodeDelta: THREE.Vector3) => {
    explodableParts.push({
      object,
      restPos: object.position.clone(),
      explodeDelta,
    });
  };

  // Procedural high-res textures (zero external 404 assets)
  const { colorMap: upperColorMap, bumpMap: upperBumpMap } = createUpperMicroTexture(
    maxAnisotropy,
    category
  );
  const tongueCrestTex = createTongueCrestTexture(maxAnisotropy);
  texturesToDispose.push(upperColorMap, upperBumpMap, tongueCrestTex);

  // Calibrated PBR materials with >= 0.25 roughness delta across adjacent layers
  const materials = {
    upper: new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(colorway.upperHex),
      map: upperColorMap,
      bumpMap: upperBumpMap,
      bumpScale: 0.018,
      roughness: 0.56,
      metalness: 0.04,
      sheen: 0.35,
      sheenRoughness: 0.65,
      clearcoat: 0.08,
      clearcoatRoughness: 0.45,
      side: THREE.DoubleSide,
    }),
    overlay: new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(colorway.overlayHex),
      bumpMap: upperBumpMap,
      bumpScale: 0.012,
      roughness: 0.28,
      metalness: 0.08,
      clearcoat: 0.28,
      clearcoatRoughness: 0.25,
      side: THREE.DoubleSide,
    }),
    midsole: new THREE.MeshStandardMaterial({
      color: new THREE.Color(colorway.midsoleHex),
      roughness: 0.72,
      metalness: 0.02,
    }),
    outsole: new THREE.MeshStandardMaterial({
      color: new THREE.Color(colorway.outsoleHex),
      roughness: 0.88,
      metalness: 0.02,
    }),
    accent: new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(colorway.accentHex),
      roughness: 0.22,
      metalness: 0.72,
      anisotropy: 0.7,
      clearcoat: 0.45,
      clearcoatRoughness: 0.16,
    }),
    lace: new THREE.MeshStandardMaterial({
      color: new THREE.Color(colorway.laceHex),
      roughness: 0.92,
      metalness: 0.0,
    }),
    lining: new THREE.MeshStandardMaterial({
      color: new THREE.Color(colorway.liningHex),
      roughness: 0.95,
      metalness: 0.0,
      side: THREE.DoubleSide,
    }),
    airUnit: new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(colorway.airTintHex),
      roughness: 0.08,
      metalness: 0.05,
      transmission: isSoftwareGl ? 0 : 0.82,
      transparent: true,
      opacity: isSoftwareGl ? 0.58 : 1.0,
      ior: 1.52,
      thickness: 0.45,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
      depthWrite: !isSoftwareGl,
    }),
    metal: new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(colorway.metalHex),
      roughness: 0.16,
      metalness: 0.94,
      anisotropy: 0.8,
      clearcoat: 0.35,
    }),
    tongueBadge: new THREE.MeshStandardMaterial({
      map: tongueCrestTex,
      roughness: 0.35,
      metalness: 0.35,
    }),
  };

  // =========================================================================
  // 1. OUTSOLE & WAFFLE TRACTION LUGS (Grounded flush at y = 0)
  // =========================================================================
  const outsoleGroup = new THREE.Group();
  outsoleGroup.name = 'OutsoleAssembly';

  const outsoleHeight = isBoot ? 0.11 : isFormal ? 0.06 : 0.085;
  const outsoleShape = createFootprintShape(1.015, 1.02);
  const outsoleGeo = trackGeo(
    new THREE.ExtrudeGeometry(outsoleShape, {
      depth: outsoleHeight,
      bevelEnabled: true,
      bevelThickness: 0.02,
      bevelSize: 0.02,
      bevelSegments: 3,
      curveSegments: 36,
    })
  );
  outsoleGeo.rotateX(-Math.PI / 2);
  outsoleGeo.translate(0, 0.02, 0);

  const outsoleMesh = new THREE.Mesh(outsoleGeo, materials.outsole);
  outsoleMesh.castShadow = true;
  outsoleMesh.receiveShadow = true;
  outsoleGroup.add(outsoleMesh);

  // Instanced rubber grip treads along the underside of the outsole
  const treadGeo = trackGeo(new THREE.BoxGeometry(0.11, 0.024, 0.56));
  const treadCount = 11;
  const treadInstanced = new THREE.InstancedMesh(treadGeo, materials.outsole, treadCount);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < treadCount; i++) {
    const xPos = THREE.MathUtils.lerp(-1.05, 1.12, i / (treadCount - 1));
    const widthScale = xPos > 0.1 && xPos < 0.85 ? 1.15 : xPos < -0.5 ? 0.95 : 0.78;
    dummy.position.set(xPos, 0.012, 0);
    dummy.rotation.set(0, (i % 2 === 0 ? 1 : -1) * 0.14, 0);
    dummy.scale.set(1, 1, widthScale);
    dummy.updateMatrix();
    treadInstanced.setMatrixAt(i, dummy.matrix);
  }
  treadInstanced.instanceMatrix.needsUpdate = true;
  treadInstanced.computeBoundingSphere();
  outsoleGroup.add(treadInstanced);

  root.add(outsoleGroup);
  registerPart(outsoleGroup, new THREE.Vector3(0, -0.44, 0));

  // =========================================================================
  // 2. SCULPTED ERGONOMIC MIDSOLE & VISIBLE HEEL AIR CUSHION CAPSULE
  // =========================================================================
  const midsoleGroup = new THREE.Group();
  midsoleGroup.name = 'MidsoleAssembly';

  const midsoleBaseY = outsoleHeight + 0.032;
  const midsoleHeight = isChunky ? 0.25 : isBoot ? 0.18 : isFormal ? 0.11 : 0.19;

  const midsoleShape = createFootprintShape(1.005, 1.01);
  const midsoleGeo = trackGeo(
    new THREE.ExtrudeGeometry(midsoleShape, {
      depth: midsoleHeight,
      bevelEnabled: true,
      bevelThickness: 0.035,
      bevelSize: 0.026,
      bevelSegments: 4,
      curveSegments: 40,
    })
  );
  midsoleGeo.rotateX(-Math.PI / 2);

  // Gently lift toe spring & thicken heel wedge on the midsole vertices
  const mPos = midsoleGeo.attributes.position;
  for (let i = 0; i < mPos.count; i++) {
    const vx = mPos.getX(i);
    let vy = mPos.getY(i);
    const t = THREE.MathUtils.clamp((vx + 1.28) / 2.7, 0, 1);
    const heelWedge = (1 - t) * (isRunner ? 0.1 : isFormal ? 0.06 : 0.07);
    const toeSpring = t > 0.68 ? Math.pow((t - 0.68) / 0.32, 2) * (isFormal ? 0.04 : 0.11) : 0;
    if (vy > midsoleHeight * 0.35) {
      vy += heelWedge;
    }
    vy += toeSpring;
    mPos.setY(i, vy);
  }
  midsoleGeo.computeVertexNormals();
  midsoleGeo.translate(0, midsoleBaseY, 0);

  const midsoleMesh = new THREE.Mesh(midsoleGeo, materials.midsole);
  midsoleMesh.castShadow = true;
  midsoleMesh.receiveShadow = true;
  midsoleGroup.add(midsoleMesh);

  // Subtle carved midsole speed groove accent strip along both flanks
  const ribGeo = trackGeo(new THREE.CapsuleGeometry(0.018, 1.05, 8, 14));
  ribGeo.rotateZ(Math.PI / 2);
  for (const side of [-1, 1]) {
    const rib = new THREE.Mesh(ribGeo, materials.accent);
    rib.position.set(0.14, midsoleBaseY + midsoleHeight * 0.56, side * 0.45);
    rib.rotation.y = side * 0.05;
    rib.rotation.z = 0.03;
    midsoleGroup.add(rib);
  }

  root.add(midsoleGroup);
  registerPart(midsoleGroup, new THREE.Vector3(0, -0.18, 0));

  // Visible Heel Air Cushion Unit (for sneakers, running, casual)
  const airGroup = new THREE.Group();
  airGroup.name = 'AirCushionAssembly';
  if (!isFormal) {
    const airPodGeo = trackGeo(new THREE.CapsuleGeometry(0.072, 0.38, 12, 20));
    airPodGeo.rotateZ(Math.PI / 2);
    const airPod = new THREE.Mesh(airPodGeo, materials.airUnit);
    airPod.position.set(-0.74, midsoleBaseY + midsoleHeight * 0.5, 0);
    airPod.scale.set(1, 0.92, 4.4);
    airPod.renderOrder = 3;
    airGroup.add(airPod);

    // Metallic internal kinetic cushion strut visible inside the air pod
    const strutGeo = trackGeo(new THREE.CylinderGeometry(0.022, 0.028, 0.12, 16));
    for (const sx of [-0.84, -0.64]) {
      const strut = new THREE.Mesh(strutGeo, materials.metal);
      strut.position.set(sx, midsoleBaseY + midsoleHeight * 0.5, 0);
      airGroup.add(strut);
    }
  }
  root.add(airGroup);
  registerPart(airGroup, new THREE.Vector3(-0.22, -0.26, 0));

  // =========================================================================
  // 3. CUSHIONED FOOTBED INSOLE (Visible inside ankle opening & exploded view)
  // =========================================================================
  const soleTopY = midsoleBaseY + midsoleHeight + 0.035;
  const insoleGroup = new THREE.Group();
  insoleGroup.name = 'InsoleAssembly';
  const insoleShape = createFootprintShape(0.84, 0.8);
  const insoleGeo = trackGeo(
    new THREE.ExtrudeGeometry(insoleShape, {
      depth: 0.04,
      bevelEnabled: true,
      bevelThickness: 0.012,
      bevelSize: 0.012,
      bevelSegments: 2,
      curveSegments: 28,
    })
  );
  insoleGeo.rotateX(-Math.PI / 2);
  insoleGeo.translate(0, soleTopY + 0.02, 0);
  const insoleMesh = new THREE.Mesh(insoleGeo, materials.lining);
  insoleGroup.add(insoleMesh);
  root.add(insoleGroup);
  registerPart(insoleGroup, new THREE.Vector3(0, 0.14, 0));

  // =========================================================================
  // 4. ANATOMICAL LOFTED UPPER SHELL (Primary Silhouette)
  // =========================================================================
  const upperGroup = new THREE.Group();
  upperGroup.name = 'UpperBodyAssembly';
  const upperGeo = trackGeo(buildSculptedUpperGeometry(category, soleTopY));
  const upperMesh = new THREE.Mesh(upperGeo, materials.upper);
  upperMesh.castShadow = true;
  upperMesh.receiveShadow = true;
  upperGroup.add(upperMesh);

  // Dark inner cavity lining wall inside the ankle opening so top-down views look deep & plush
  const liningCavityGeo = trackGeo(new THREE.CylinderGeometry(0.28, 0.34, isBoot ? 0.9 : 0.54, 24, 1, true));
  const liningCavity = new THREE.Mesh(liningCavityGeo, materials.lining);
  liningCavity.position.set(-0.56, soleTopY + (isBoot ? 0.58 : 0.42), 0);
  liningCavity.scale.set(1.52, 1, 0.82);
  upperGroup.add(liningCavity);

  // Padded ankle collar bolster ring around the foot entry
  const collarY = soleTopY + (isBoot ? 1.32 : isFormal ? 0.72 : 0.86);
  const collarPts: THREE.Vector3[] = [];
  const collarSteps = 32;
  for (let i = 0; i <= collarSteps; i++) {
    const a = (i / collarSteps) * Math.PI * 2;
    const cx = -0.56 + Math.cos(a) * 0.52;
    const cz = Math.sin(a) * 0.27;
    const dip = Math.sin(a) * Math.sin(a) * (isBoot ? 0.04 : 0.12);
    const heelRise = Math.cos(a) < 0 ? -Math.cos(a) * 0.1 : 0;
    collarPts.push(new THREE.Vector3(cx, collarY - dip + heelRise, cz));
  }
  const collarCurve = new THREE.CatmullRomCurve3(collarPts, true);
  const collarGeo = trackGeo(new THREE.TubeGeometry(collarCurve, 48, 0.056, 12, true));
  const collarMesh = new THREE.Mesh(collarGeo, materials.lining);
  collarMesh.castShadow = true;
  upperGroup.add(collarMesh);

  root.add(upperGroup);
  registerPart(upperGroup, new THREE.Vector3(0, 0.08, 0));

  // =========================================================================
  // 5. FOREFOOT MUDGUARD / TOE CAP OVERLAY
  // =========================================================================
  const overlayGroup = new THREE.Group();
  overlayGroup.name = 'ToeOverlayAssembly';
  const toeOverlayGeo = trackGeo(buildToeOverlayGeometry(soleTopY, isFormal));
  const toeOverlayMesh = new THREE.Mesh(toeOverlayGeo, materials.overlay);
  toeOverlayMesh.castShadow = true;
  toeOverlayMesh.receiveShadow = true;
  overlayGroup.add(toeOverlayMesh);
  root.add(overlayGroup);
  registerPart(overlayGroup, new THREE.Vector3(0.28, 0.04, 0));

  // =========================================================================
  // 6. SCULPTED HEEL COUNTER STABILIZER & WOVEN PULL-TAB LOOP
  // =========================================================================
  const heelGroup = new THREE.Group();
  heelGroup.name = 'HeelStabilizerAssembly';
  const heelClipGeo = trackGeo(buildHeelClipGeometry(soleTopY, isBoot ? 1.25 : 1));
  const heelClipMesh = new THREE.Mesh(heelClipGeo, materials.overlay);
  heelClipMesh.castShadow = true;
  heelGroup.add(heelClipMesh);

  // Metallic accent bar across heel counter
  const heelBarGeo = trackGeo(new THREE.TorusGeometry(0.37, 0.02, 10, 28, Math.PI * 0.68));
  const heelBar = new THREE.Mesh(heelBarGeo, materials.metal);
  heelBar.position.set(-0.92, soleTopY + 0.16, 0);
  heelBar.rotation.x = Math.PI / 2;
  heelBar.rotation.z = Math.PI * 0.66;
  heelGroup.add(heelBar);

  // Rear Achilles Pull Tab Loop
  if (!isFormal) {
    const tabY = collarY + 0.08;
    const pullTabCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-1.05, tabY - 0.08, -0.05),
      new THREE.Vector3(-1.26, tabY + 0.08, -0.04),
      new THREE.Vector3(-1.29, tabY + 0.14, 0),
      new THREE.Vector3(-1.26, tabY + 0.08, 0.04),
      new THREE.Vector3(-1.05, tabY - 0.08, 0.05),
    ]);
    const pullTabGeo = trackGeo(new THREE.TubeGeometry(pullTabCurve, 24, 0.022, 8, false));
    const pullTabMesh = new THREE.Mesh(pullTabGeo, materials.accent);
    pullTabMesh.castShadow = true;
    heelGroup.add(pullTabMesh);
  }

  root.add(heelGroup);
  registerPart(heelGroup, new THREE.Vector3(-0.38, 0.1, 0));

  // =========================================================================
  // 7. SIGNATURE SWEPT SIDE WINGS (Medial & Lateral Flanks)
  // =========================================================================
  const wingGroup = new THREE.Group();
  wingGroup.name = 'SignatureWingAssembly';
  if (!isFormal) {
    const wingGeo = trackGeo(createSignatureWingGeometry());
    for (const side of [-1, 1]) {
      const wing = new THREE.Mesh(wingGeo, materials.accent);
      wing.position.set(-0.08, soleTopY + 0.34, side * 0.405);
      wing.rotation.y = side * -0.08;
      wing.rotation.x = side * 0.16;
      wing.scale.set(1.05, 0.92, side);
      wing.castShadow = true;
      wingGroup.add(wing);
    }
  }
  root.add(wingGroup);
  registerPart(wingGroup, new THREE.Vector3(0, 0.18, 0));

  // =========================================================================
  // 8. CONTOURED CURVED TONGUE & METALLIC CREST EMBLEM
  // =========================================================================
  const tongueGroup = new THREE.Group();
  tongueGroup.name = 'TongueAssembly';

  const tongueTopY = collarY + (isBoot ? 0.12 : 0.14);
  const tongueCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.68, soleTopY + 0.38, 0),
    new THREE.Vector3(0.34, soleTopY + 0.64, 0),
    new THREE.Vector3(0.06, tongueTopY - 0.06, 0),
    new THREE.Vector3(-0.14, tongueTopY + 0.06, 0),
  ]);
  const tongueTubeGeo = trackGeo(new THREE.TubeGeometry(tongueCurve, 28, 0.16, 12, false));
  // Flatten tube along Y/normal slightly to become a wide ergonomic shoe tongue
  tongueTubeGeo.scale(1, 0.42, 1.38);
  const tongueMesh = new THREE.Mesh(tongueTubeGeo, materials.upper);
  tongueMesh.position.set(0, soleTopY * 0.56, 0);
  tongueMesh.castShadow = true;
  tongueGroup.add(tongueMesh);

  // Metallic beveled tongue crest label ("NEW STUDIO EDITION")
  const badgeGeo = trackGeo(new THREE.BoxGeometry(0.17, 0.024, 0.24));
  const badgeMaterials = [
    materials.metal,
    materials.metal,
    materials.tongueBadge,
    materials.metal,
    materials.metal,
    materials.metal,
  ];
  const badgeMesh = new THREE.Mesh(badgeGeo, badgeMaterials);
  badgeMesh.position.set(-0.04, tongueTopY + 0.015, 0);
  badgeMesh.rotation.z = -0.58;
  tongueGroup.add(badgeMesh);

  root.add(tongueGroup);
  registerPart(tongueGroup, new THREE.Vector3(0.08, 0.44, 0));

  // =========================================================================
  // 9. METALLIC LACE EYELETS (InstancedMesh) & CRISSCROSS 3D LACES + BOW
  // =========================================================================
  const lacesGroup = new THREE.Group();
  lacesGroup.name = 'LacesAndEyeletsAssembly';

  const laceRows = isBoot ? 6 : isFormal ? 3 : 5;
  const eyeletGeo = trackGeo(new THREE.TorusGeometry(0.025, 0.0085, 8, 16));
  const eyeletInstanced = new THREE.InstancedMesh(eyeletGeo, materials.metal, laceRows * 2);

  const eyeletPairs: { left: THREE.Vector3; right: THREE.Vector3 }[] = [];
  let eIdx = 0;

  for (let r = 0; r < laceRows; r++) {
    const frac = r / Math.max(1, laceRows - 1);
    const ex = THREE.MathUtils.lerp(0.56, -0.06, frac);
    const ey = THREE.MathUtils.lerp(soleTopY + 0.51, tongueTopY - 0.11, frac);
    const halfSpread = THREE.MathUtils.lerp(0.245, 0.27, frac);

    const leftPt = new THREE.Vector3(ex, ey, -halfSpread);
    const rightPt = new THREE.Vector3(ex, ey, halfSpread);
    eyeletPairs.push({ left: leftPt, right: rightPt });

    for (const side of [-1, 1]) {
      dummy.position.set(ex, ey, side * halfSpread);
      dummy.rotation.set(Math.PI / 2 + side * 0.28, 0, -0.52);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      eyeletInstanced.setMatrixAt(eIdx++, dummy.matrix);
    }
  }
  eyeletInstanced.instanceMatrix.needsUpdate = true;
  eyeletInstanced.computeBoundingSphere();
  lacesGroup.add(eyeletInstanced);

  // Horizontal base bar lace at the lowest eyelets
  if (eyeletPairs.length > 0) {
    const p0 = eyeletPairs[0];
    const barCurve = new THREE.CatmullRomCurve3([
      p0.left.clone(),
      new THREE.Vector3(p0.left.x + 0.02, p0.left.y + 0.055, 0),
      p0.right.clone(),
    ]);
    const barGeo = trackGeo(new THREE.TubeGeometry(barCurve, 16, 0.017, 8, false));
    const barMesh = new THREE.Mesh(barGeo, materials.lace);
    barMesh.castShadow = true;
    lacesGroup.add(barMesh);
  }

  // Crisscross woven lace segments climbing the instep
  for (let r = 0; r < eyeletPairs.length - 1; r++) {
    const curr = eyeletPairs[r];
    const next = eyeletPairs[r + 1];

    const mid1 = curr.left.clone().lerp(next.right, 0.5);
    mid1.y += 0.065;
    const strandA = new THREE.CatmullRomCurve3([curr.left, mid1, next.right]);
    const geoA = trackGeo(new THREE.TubeGeometry(strandA, 16, 0.016, 8, false));
    const meshA = new THREE.Mesh(geoA, materials.lace);
    meshA.castShadow = true;
    lacesGroup.add(meshA);

    const mid2 = curr.right.clone().lerp(next.left, 0.5);
    mid2.y += 0.082; // slight overlap above strandA to avoid intersection
    const strandB = new THREE.CatmullRomCurve3([curr.right, mid2, next.left]);
    const geoB = trackGeo(new THREE.TubeGeometry(strandB, 16, 0.016, 8, false));
    const meshB = new THREE.Mesh(geoB, materials.lace);
    meshB.castShadow = true;
    lacesGroup.add(meshB);
  }

  // Sculpted tied bow loops + metallic aglet tips at the top row
  const topPair = eyeletPairs[eyeletPairs.length - 1];
  const knotCenter = topPair.left.clone().lerp(topPair.right, 0.5).add(new THREE.Vector3(0.01, 0.07, 0));
  const knotGeo = trackGeo(new THREE.SphereGeometry(0.032, 12, 12));
  const knotMesh = new THREE.Mesh(knotGeo, materials.lace);
  knotMesh.position.copy(knotCenter);
  knotMesh.scale.set(1.2, 0.85, 1.3);
  lacesGroup.add(knotMesh);

  for (const side of [-1, 1]) {
    // Bow loop
    const loopCurve = new THREE.CatmullRomCurve3([
      knotCenter.clone(),
      knotCenter.clone().add(new THREE.Vector3(0.08, 0.08, side * 0.16)),
      knotCenter.clone().add(new THREE.Vector3(-0.08, 0.09, side * 0.24)),
      knotCenter.clone().add(new THREE.Vector3(-0.11, 0.02, side * 0.11)),
      knotCenter.clone(),
    ]);
    const loopGeo = trackGeo(new THREE.TubeGeometry(loopCurve, 22, 0.015, 8, false));
    const loopMesh = new THREE.Mesh(loopGeo, materials.lace);
    loopMesh.castShadow = true;
    lacesGroup.add(loopMesh);

    // Loose lace tail + metallic aglet tip
    const tailEnd = knotCenter.clone().add(new THREE.Vector3(0.14, -0.09, side * 0.26));
    const tailCurve = new THREE.CatmullRomCurve3([
      knotCenter.clone(),
      knotCenter.clone().add(new THREE.Vector3(0.09, -0.01, side * 0.16)),
      tailEnd,
    ]);
    const tailGeo = trackGeo(new THREE.TubeGeometry(tailCurve, 14, 0.014, 8, false));
    lacesGroup.add(new THREE.Mesh(tailGeo, materials.lace));

    const agletGeo = trackGeo(new THREE.CylinderGeometry(0.017, 0.015, 0.055, 10));
    const aglet = new THREE.Mesh(agletGeo, materials.metal);
    aglet.position.copy(tailEnd);
    aglet.rotation.set(side * 0.7, 0, -0.6);
    lacesGroup.add(aglet);
  }

  root.add(lacesGroup);
  registerPart(lacesGroup, new THREE.Vector3(0.14, 0.68, 0));

  // =========================================================================
  // LIVE COLORWAY & FINISH UPDATERS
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
  };

  const applyFinish = (nextFinish: ShoeFinishId) => {
    if (nextFinish === 'suede') {
      materials.upper.roughness = 0.88;
      materials.upper.metalness = 0.0;
      materials.upper.sheen = 0.72;
      materials.upper.clearcoat = 0.0;
      materials.overlay.roughness = 0.76;
      materials.overlay.metalness = 0.02;
      materials.overlay.clearcoat = 0.04;
    } else if (nextFinish === 'metallic') {
      materials.upper.roughness = 0.24;
      materials.upper.metalness = 0.62;
      materials.upper.sheen = 0.15;
      materials.upper.clearcoat = 0.85;
      materials.overlay.roughness = 0.16;
      materials.overlay.metalness = 0.85;
      materials.overlay.clearcoat = 1.0;
    } else {
      // Smooth luxury leather (default)
      materials.upper.roughness = 0.54;
      materials.upper.metalness = 0.05;
      materials.upper.sheen = 0.32;
      materials.upper.clearcoat = 0.12;
      materials.overlay.roughness = 0.26;
      materials.overlay.metalness = 0.08;
      materials.overlay.clearcoat = 0.3;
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

  // Apply initial finish immediately
  applyFinish(finish);

  const dispose = () => {
    for (const geo of geometriesToDispose) {
      geo.dispose();
    }
    for (const tex of texturesToDispose) {
      tex.dispose();
    }
    Object.values(materials).forEach((mat) => mat.dispose());
  };

  return {
    root,
    explodableParts,
    materials,
    applyColorway,
    applyFinish,
    setExplode,
    dispose,
  };
}
