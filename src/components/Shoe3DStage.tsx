import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import {
  Box,
  ChevronDown,
  ChevronUp,
  Layers,
  Loader2,
  Maximize2,
  Palette,
  Pause,
  Play,
  RotateCcw,
  Camera,
  Trash2,
  Upload,
} from 'lucide-react';
import type { ShoeCategory } from '../types/store';
import {
  buildProceduralShoe,
  createContactShadowTexture,
  type BuiltShoeModel,
} from '../three/shoeBuilder';
import {
  SHOE_COLORWAYS,
  SHOE_FINISH_OPTIONS,
  SHOE_LAYER_SPECS,
  resolveColorwayFromLabel,
  type ShoeColorway,
  type ShoeFinishId,
  type ShoeLayerSpec,
} from '../three/shoePalettes';

type CameraPresetId = 'hero' | 'side' | 'top' | 'rear';
type DockTabId = 'views' | 'style' | 'layers';

interface CameraPreset {
  id: CameraPresetId;
  label: string;
  position: [number, number, number];
  target: [number, number, number];
}

const CAMERA_PRESETS: CameraPreset[] = [
  { id: 'hero', label: 'منظور', position: [3.95, 1.42, 3.65], target: [0.02, 0.34, 0] },
  { id: 'side', label: 'جانبي', position: [0.04, 0.78, 4.45], target: [0.02, 0.34, 0] },
  { id: 'top', label: 'علوي', position: [0.65, 4.35, 1.55], target: [0.02, 0.28, 0] },
  { id: 'rear', label: 'الكعب', position: [-3.75, 1.25, 2.65], target: [-0.04, 0.34, 0] },
];

export interface Shoe3DStageProps {
  /** Category adjusts the 3D silhouette proportions */
  category?: ShoeCategory;
  /** Initial Arabic/English color name synced from the product */
  colorLabel?: string;
  /** Display title shown in the quiet top badge */
  title?: string;
  /** Subtitle (e.g. material or price) */
  subtitle?: string;
  /** Optional real catalog photo shown as a small reference pip for practicality */
  referenceImageUrl?: string;
  /** Optional real scanned/modeled GLB or GLTF 3D model URL for exact product fidelity */
  model3dUrl?: string;
  /** Theme sync from StoreContext */
  theme?: 'light' | 'dark';
  /** Compact sizing for embedded view vs full-height showroom */
  variant?: 'hero' | 'pdp' | 'showroom';
  /** Optional callback to open fullscreen 3D Showroom */
  onOpenShowroom?: () => void;
  /** Optional callback when user switches a 3D color swatch */
  onColorwaySelect?: (colorway: ShoeColorway) => void;
  /** Hide the internal dock (useful when hosting custom sidebars) */
  defaultTab?: DockTabId;
  /** Start collapsed so the shoe is 100% unobstructed on load */
  defaultCollapsed?: boolean;
  /** Optional className for outer container */
  className?: string;
}

// Reusable module-scope math objects (zero GC inside render loop)
const _targetCamPos = new THREE.Vector3();
const _targetOrbit = new THREE.Vector3();
const _bgColor = new THREE.Color();

function detectSoftwareWebGL(): boolean {
  try {
    const probeCanvas = document.createElement('canvas');
    const gl = probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export const Shoe3DStage: React.FC<Shoe3DStageProps> = ({
  category = 'sneakers',
  colorLabel,
  title,
  subtitle,
  referenceImageUrl,
  model3dUrl,
  theme = 'light',
  variant = 'pdp',
  onOpenShowroom,
  onColorwaySelect,
  defaultTab = 'layers',
  defaultCollapsed = false,
  className = '',
}) => {
  const initialColorway = useMemo(
    () => resolveColorwayFromLabel(colorLabel, category),
    [colorLabel, category]
  );

  const [selectedColorway, setSelectedColorway] = useState<ShoeColorway>(initialColorway);
  const [selectedFinish, setSelectedFinish] = useState<ShoeFinishId>('leather');
  const [explodeTarget, setExplodeTarget] = useState<number>(0);
  const [activeLayerId, setActiveLayerId] = useState<ShoeLayerSpec['id'] | null>(null);
  const [activePreset, setActivePreset] = useState<CameraPresetId>('hero');
  const [activeTab, setActiveTab] = useState<DockTabId>(defaultTab);
  const [autoRotate, setAutoRotate] = useState<boolean>(variant !== 'pdp');
  const [dockExpanded, setDockExpanded] = useState<boolean>(!defaultCollapsed);
  const [webglError, setWebglError] = useState<boolean>(false);
  const [localGlbUrl, setLocalGlbUrl] = useState<string | null>(null);
  const [localGlbName, setLocalGlbName] = useState<string | null>(null);
  const [glbState, setGlbState] = useState<'idle' | 'loading' | 'loaded' | 'error'>('idle');
  const [glbError, setGlbError] = useState<string | null>(null);

  const effectiveGlbUrl = localGlbUrl || model3dUrl?.trim() || null;
  const isRealGlbActive = Boolean(effectiveGlbUrl) && glbState === 'loaded';

  // Revoke object URL when component unmounts or local file changes
  useEffect(() => {
    return () => {
      if (localGlbUrl) {
        URL.revokeObjectURL(localGlbUrl);
      }
    };
  }, [localGlbUrl]);

  // Sync colorway automatically when product or selected variant color changes
  useEffect(() => {
    setSelectedColorway(resolveColorwayFromLabel(colorLabel, category));
  }, [colorLabel, category]);

  const canvasMountRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const shoeRef = useRef<BuiltShoeModel | null>(null);
  const glbRootRef = useRef<THREE.Object3D | null>(null);

  const sceneObjectsRef = useRef<{
    scene: THREE.Scene;
    camera: THREE.PerspectiveCamera;
    controls: OrbitControls;
    renderer: THREE.WebGLRenderer;
    shoePivot: THREE.Group;
    plinthMat: THREE.MeshStandardMaterial;
    plinthRimMat: THREE.MeshPhysicalMaterial;
    hemiLight: THREE.HemisphereLight;
    keyLight: THREE.DirectionalLight;
    rimLight: THREE.DirectionalLight;
    isSoftwareGl: boolean;
    maxAnisotropy: number;
    requestRender: () => void;
  } | null>(null);

  const stateRef = useRef({
    category,
    colorway: selectedColorway,
    finish: selectedFinish,
    explodeTarget,
    explodeCurrent: 0,
    autoRotate,
    theme,
    cameraTransition: null as { pos: THREE.Vector3; target: THREE.Vector3 } | null,
  });

  stateRef.current.colorway = selectedColorway;
  stateRef.current.finish = selectedFinish;
  stateRef.current.explodeTarget = explodeTarget;
  stateRef.current.autoRotate = autoRotate;
  stateRef.current.theme = theme;

  // 1. Initialize WebGL Scene ONCE on mount
  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;

    const isSoftwareGl = detectSoftwareWebGL();
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        alpha: false,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglError(true);
      return;
    }

    const width = Math.max(mount.clientWidth, 300);
    const height = Math.max(mount.clientHeight, 240);

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 3));
    renderer.setSize(width, height, false);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.outline = 'none';

    mount.innerHTML = '';
    mount.appendChild(renderer.domElement);

    const maxAnisotropy = Math.min(16, renderer.capabilities.getMaxAnisotropy() || 1);

    const scene = new THREE.Scene();
    const isDarkInit = stateRef.current.theme === 'dark';
    const initialBgHex = isDarkInit ? 0x0f1624 : 0x20293a;
    scene.background = new THREE.Color(initialBgHex);
    scene.fog = new THREE.FogExp2(initialBgHex, 0.042);

    // Zero-dependency procedural studio environment map (calibrated intensity so whites never blow out)
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    if ('environmentIntensity' in scene) {
      (scene as THREE.Scene & { environmentIntensity: number }).environmentIntensity = 0.9;
    }
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(28, width / height, 0.1, 40);
    camera.position.set(...CAMERA_PRESETS[0].position);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(...CAMERA_PRESETS[0].target);
    controls.enablePan = false;
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.07;
    controls.minDistance = 2.35;
    controls.maxDistance = 6.6;
    controls.minPolarAngle = 0.42;
    controls.maxPolarAngle = Math.PI * 0.49;
    controls.autoRotate = !isSoftwareGl && stateRef.current.autoRotate;
    controls.autoRotateSpeed = 1.15;
    controls.update();

    // Balanced High-Contrast 3-Point Studio Lighting (sculpts real leather/mesh shadows)
    const hemiLight = new THREE.HemisphereLight(
      0xeaf1ff,
      0x182233,
      0.75
    );
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff1de, 2.2);
    keyLight.position.set(4.6, 5.4, 3.8);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.width = isSoftwareGl ? 1024 : 2048;
    keyLight.shadow.mapSize.height = isSoftwareGl ? 1024 : 2048;
    keyLight.shadow.radius = 6;
    keyLight.shadow.bias = -0.0002;
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 15;
    const d = 2.5;
    keyLight.shadow.camera.left = -d;
    keyLight.shadow.camera.right = d;
    keyLight.shadow.camera.top = d;
    keyLight.shadow.camera.bottom = -d;
    keyLight.shadow.bias = -0.0004;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xa8c8ff, 1.5);
    rimLight.position.set(-4.0, 2.8, -3.6);
    scene.add(rimLight);

    const fillLight = new THREE.DirectionalLight(0xd6e4f8, 0.65);
    fillLight.position.set(-3.0, 1.8, 3.6);
    scene.add(fillLight);

    const rectLights: THREE.RectAreaLight[] = [];
    if (!isSoftwareGl) {
      RectAreaLightUniformsLib.init();
      const topSoftbox = new THREE.RectAreaLight(0xfff7ec, 1.6, 5.2, 2.4);
      topSoftbox.position.set(0.3, 4.2, 1.2);
      topSoftbox.lookAt(0, 0.5, 0);
      scene.add(topSoftbox);
      rectLights.push(topSoftbox);
    }

    // Matte Dark Architectural Studio Pedestal (makes BOTH white and dark shoes pop sharply)
    const stageGroup = new THREE.Group();
    const plinthGeo = new THREE.CylinderGeometry(2.05, 2.16, 0.09, 64);
    const plinthMat = new THREE.MeshStandardMaterial({
      color: isDarkInit ? 0x161f30 : 0x2a3548,
      roughness: 0.78,
      metalness: 0.06,
    });
    const plinthMesh = new THREE.Mesh(plinthGeo, plinthMat);
    plinthMesh.position.y = -0.045;
    plinthMesh.receiveShadow = true;
    stageGroup.add(plinthMesh);

    const plinthRimGeo = new THREE.TorusGeometry(2.05, 0.009, 8, 72);
    plinthRimGeo.rotateX(Math.PI / 2);
    const plinthRimMat = new THREE.MeshPhysicalMaterial({
      color: 0xd9b880,
      roughness: 0.32,
      metalness: 0.78,
    });
    const plinthRim = new THREE.Mesh(plinthRimGeo, plinthRimMat);
    plinthRim.position.y = 0.001;
    stageGroup.add(plinthRim);

    // Soft radial contact shadow directly beneath the shoe sole
    const contactShadowTex = createContactShadowTexture();
    const shadowPlaneGeo = new THREE.PlaneGeometry(3.2, 1.65);
    shadowPlaneGeo.rotateX(-Math.PI / 2);
    const shadowPlaneMat = new THREE.MeshBasicMaterial({
      map: contactShadowTex,
      transparent: true,
      opacity: 0.48,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const shadowPlane = new THREE.Mesh(shadowPlaneGeo, shadowPlaneMat);
    shadowPlane.position.set(0.05, 0.004, 0);
    stageGroup.add(shadowPlane);

    scene.add(stageGroup);

    const shoePivot = new THREE.Group();
    shoePivot.position.set(0, 0.012, 0);
    scene.add(shoePivot);

    const builtShoe = buildProceduralShoe({
      category: stateRef.current.category,
      colorway: stateRef.current.colorway,
      finish: stateRef.current.finish,
      maxAnisotropy,
      isSoftwareGl,
    });
    shoePivot.add(builtShoe.root);
    shoeRef.current = builtShoe;

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    const onControlStart = () => {
      stateRef.current.cameraTransition = null;
    };
    controls.addEventListener('start', onControlStart);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setWebglError(true);
    };
    const onContextRestored = () => {
      setWebglError(false);
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    let disposed = false;
    let frameId = 0;
    let renderBusy = false;
    let renderDirty = false;
    const clock = new THREE.Clock();

    const afterDraw = (cb: () => void) => {
      if (disposed) return;
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (typeof gl.fenceSync === 'function') {
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (disposed) {
            if (sync) gl.deleteSync(sync);
            return;
          }
          const status = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
          if (status === gl.UNSIGNALED) {
            frameId = window.setTimeout(poll, 5);
          } else {
            if (sync) gl.deleteSync(sync);
            frameId = window.setTimeout(cb, 80);
          }
        };
        frameId = window.setTimeout(poll, 5);
      } else {
        frameId = window.setTimeout(cb, 80);
      }
    };

    const stepAndRender = (dt: number) => {
      const s = stateRef.current;

      if (Math.abs(s.explodeCurrent - s.explodeTarget) > 0.001) {
        s.explodeCurrent = THREE.MathUtils.damp(s.explodeCurrent, s.explodeTarget, 8, dt);
        if (Math.abs(s.explodeCurrent - s.explodeTarget) <= 0.001) {
          s.explodeCurrent = s.explodeTarget;
        }
        shoeRef.current?.setExplode(s.explodeCurrent);
      }

      if (s.cameraTransition) {
        _targetCamPos.copy(s.cameraTransition.pos);
        _targetOrbit.copy(s.cameraTransition.target);
        camera.position.x = THREE.MathUtils.damp(camera.position.x, _targetCamPos.x, 7, dt);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, _targetCamPos.y, 7, dt);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, _targetCamPos.z, 7, dt);
        controls.target.x = THREE.MathUtils.damp(controls.target.x, _targetOrbit.x, 7, dt);
        controls.target.y = THREE.MathUtils.damp(controls.target.y, _targetOrbit.y, 7, dt);
        controls.target.z = THREE.MathUtils.damp(controls.target.z, _targetOrbit.z, 7, dt);

        if (
          camera.position.distanceToSquared(_targetCamPos) < 0.0008 &&
          controls.target.distanceToSquared(_targetOrbit) < 0.0004
        ) {
          camera.position.copy(_targetCamPos);
          controls.target.copy(_targetOrbit);
          s.cameraTransition = null;
        }
      }

      // Gently lift the shoe cleanly only while exploding so outsole never clips the plinth
      shoePivot.position.y = 0.012 + s.explodeCurrent * 0.56;
      shadowPlaneMat.opacity = THREE.MathUtils.clamp(0.48 - s.explodeCurrent * 0.24, 0.16, 0.48);

      controls.autoRotate = !isSoftwareGl && s.autoRotate && !s.cameraTransition;
      controls.update();
      renderer.render(scene, camera);
    };

    const requestRender = () => {
      if (disposed || !isSoftwareGl) return;
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      frameId = window.requestAnimationFrame(() => {
        if (disposed) return;
        renderDirty = false;
        const dt = Math.min(clock.getDelta(), 0.05) || 0.016;
        stepAndRender(dt);
        const s = stateRef.current;
        const needsMore =
          Math.abs(s.explodeCurrent - s.explodeTarget) > 0.001 || Boolean(s.cameraTransition);
        const done = () => {
          renderBusy = false;
          if (renderDirty || needsMore) requestRender();
        };
        afterDraw(done);
      });
    };

    const onControlsChange = () => {
      if (isSoftwareGl) requestRender();
    };
    controls.addEventListener('change', onControlsChange);

    if (!isSoftwareGl) {
      const tick = () => {
        if (disposed) return;
        const dt = Math.min(clock.getDelta(), 0.05);
        stepAndRender(dt);
        frameId = window.requestAnimationFrame(tick);
      };
      frameId = window.requestAnimationFrame(tick);
    } else {
      requestRender();
    }

    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.max(Math.floor(entry.contentRect.width), 260);
        const h = Math.max(Math.floor(entry.contentRect.height), 220);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h, false);
        if (isSoftwareGl) requestRender();
      }
    });
    resizeObserver.observe(mount);

    sceneObjectsRef.current = {
      scene,
      camera,
      controls,
      renderer,
      shoePivot,
      plinthMat,
      plinthRimMat,
      hemiLight,
      keyLight,
      rimLight,
      isSoftwareGl,
      maxAnisotropy,
      requestRender,
    };

    return () => {
      disposed = true;
      window.cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
      resizeObserver.disconnect();
      controls.removeEventListener('start', onControlStart);
      controls.removeEventListener('change', onControlsChange);
      controls.dispose();
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);

      shoeRef.current?.dispose();
      shoeRef.current = null;
      if (glbRootRef.current) {
        glbRootRef.current.traverse((obj) => {
          if (obj instanceof THREE.Mesh) {
            obj.geometry?.dispose();
            const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
            mats.forEach((m) => m?.dispose());
          }
        });
        glbRootRef.current = null;
      }
      plinthGeo.dispose();
      plinthMat.dispose();
      plinthRimGeo.dispose();
      plinthRimMat.dispose();
      shadowPlaneGeo.dispose();
      shadowPlaneMat.dispose();
      contactShadowTex.dispose();
      envTex.dispose();
      rectLights.forEach((l) => scene.remove(l));
      renderer.dispose();
      sceneObjectsRef.current = null;
    };
  }, []);

  // 2. Rebuild procedural silhouette & surface grain cleanly when switching category or material finish
  useEffect(() => {
    const ctx = sceneObjectsRef.current;
    if (!ctx) return;
    if (stateRef.current.category === category && stateRef.current.finish === selectedFinish) {
      return;
    }
    stateRef.current.category = category;
    stateRef.current.finish = selectedFinish;

    if (shoeRef.current) {
      ctx.shoePivot.remove(shoeRef.current.root);
      shoeRef.current.dispose();
    }
    const nextShoe = buildProceduralShoe({
      category,
      colorway: stateRef.current.colorway,
      finish: selectedFinish,
      maxAnisotropy: ctx.maxAnisotropy,
      isSoftwareGl: ctx.isSoftwareGl,
    });
    nextShoe.setExplode(stateRef.current.explodeCurrent);
    nextShoe.setHighlightLayer(activeLayerId);
    ctx.shoePivot.add(nextShoe.root);
    shoeRef.current = nextShoe;
    ctx.requestRender();
  }, [category, selectedFinish]);

  // 3. Apply colorway / layer highlights / explode updates live
  useEffect(() => {
    shoeRef.current?.applyColorway(selectedColorway);
    sceneObjectsRef.current?.requestRender();
  }, [selectedColorway]);

  useEffect(() => {
    shoeRef.current?.setHighlightLayer(activeLayerId);
    sceneObjectsRef.current?.requestRender();
  }, [activeLayerId]);

  useEffect(() => {
    sceneObjectsRef.current?.requestRender();
  }, [explodeTarget, autoRotate]);

  // 3b. Load real GLB/GLTF 3D model when provided via product.model3dUrl or local upload
  useEffect(() => {
    const ctx = sceneObjectsRef.current;
    if (!ctx) return;

    const cleanupGlb = () => {
      if (glbRootRef.current) {
        ctx.shoePivot.remove(glbRootRef.current);
        glbRootRef.current.traverse((obj) => {
          if (obj instanceof THREE.Mesh) {
            obj.geometry?.dispose();
            const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
            mats.forEach((m) => m?.dispose());
          }
        });
        glbRootRef.current = null;
      }
    };

    if (!effectiveGlbUrl) {
      cleanupGlb();
      if (shoeRef.current) shoeRef.current.root.visible = true;
      setGlbState('idle');
      setGlbError(null);
      ctx.requestRender();
      return;
    }

    let cancelled = false;
    setGlbState('loading');
    setGlbError(null);

    const loader = new GLTFLoader();
    loader.load(
      effectiveGlbUrl,
      (gltf) => {
        if (cancelled || !sceneObjectsRef.current) return;
        cleanupGlb();

        const root = gltf.scene;
        const box = new THREE.Box3().setFromObject(root);
        const size = new THREE.Vector3();
        const center = new THREE.Vector3();
        box.getSize(size);
        box.getCenter(center);

        const maxDim = Math.max(size.x, size.y, size.z, 0.001);
        const targetSpan = 2.45;
        const scale = targetSpan / maxDim;
        root.scale.setScalar(scale);

        // Recalculate box after scaling so sole rests cleanly on plinth y = 0.008
        const scaledBox = new THREE.Box3().setFromObject(root);
        const scaledCenter = new THREE.Vector3();
        scaledBox.getCenter(scaledCenter);
        root.position.x -= scaledCenter.x;
        root.position.z -= scaledCenter.z;
        root.position.y -= scaledBox.min.y;

        root.traverse((obj) => {
          if (obj instanceof THREE.Mesh) {
            obj.castShadow = !ctx.isSoftwareGl;
            obj.receiveShadow = !ctx.isSoftwareGl;
            const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
            mats.forEach((m) => {
              if (m instanceof THREE.MeshStandardMaterial && m.map) {
                m.map.anisotropy = ctx.maxAnisotropy;
              }
            });
          }
        });

        if (shoeRef.current) {
          shoeRef.current.root.visible = false;
        }
        stateRef.current.explodeTarget = 0;
        stateRef.current.explodeCurrent = 0;
        setExplodeTarget(0);
        setActiveLayerId(null);

        ctx.shoePivot.add(root);
        glbRootRef.current = root;
        setGlbState('loaded');
        setActiveTab('views');
        stateRef.current.cameraTransition = {
          pos: new THREE.Vector3(...CAMERA_PRESETS[0].position),
          target: new THREE.Vector3(0, 0.45, 0),
        };
        ctx.requestRender();
      },
      undefined,
      () => {
        if (cancelled) return;
        cleanupGlb();
        if (shoeRef.current) shoeRef.current.root.visible = true;
        setGlbState('error');
        setGlbError('تعذّر تحميل ملف 3D — تأكد أنه بصيغة .glb أو .gltf صالحة');
        ctx.requestRender();
      }
    );

    return () => {
      cancelled = true;
    };
  }, [effectiveGlbUrl]);

  const handleGlbFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!/\.(glb|gltf)$/i.test(file.name)) {
      setGlbError('يرجى اختيار ملف بصيغة .glb أو .gltf فقط');
      setGlbState('error');
      return;
    }
    const url = URL.createObjectURL(file);
    setLocalGlbName(file.name);
    setLocalGlbUrl(url);
  };

  const handleClearLocalGlb = () => {
    setLocalGlbUrl(null);
    setLocalGlbName(null);
  };

  // 4. Sync Studio Contrast with Light / Dark Theme (stays deep enough for white shoes to pop)
  useEffect(() => {
    const ctx = sceneObjectsRef.current;
    if (!ctx) return;
    const isDark = theme === 'dark';
    const bgHex = isDark ? 0x0f1624 : 0x20293a;
    _bgColor.setHex(bgHex);
    ctx.scene.background = _bgColor.clone();
    if (ctx.scene.fog instanceof THREE.FogExp2) {
      ctx.scene.fog.color.setHex(bgHex);
    }
    ctx.plinthMat.color.setHex(isDark ? 0x161f30 : 0x2a3548);
    ctx.plinthRimMat.color.setHex(0xd9b880);
    ctx.hemiLight.color.setHex(0xdce6f5);
    ctx.hemiLight.groundColor.setHex(0x182233);
    ctx.hemiLight.intensity = 0.75;
    ctx.rimLight.color.setHex(0x9bc0ff);
    ctx.requestRender();
  }, [theme]);

  const handleSelectPreset = (preset: CameraPreset) => {
    setActivePreset(preset.id);
    stateRef.current.cameraTransition = {
      pos: new THREE.Vector3(...preset.position),
      target: new THREE.Vector3(...preset.target),
    };
    sceneObjectsRef.current?.requestRender();
  };

  const handleSelectLayer = (layer: ShoeLayerSpec) => {
    const next = activeLayerId === layer.id ? null : layer.id;
    setActiveLayerId(next);
    if (next && explodeTarget < 0.6) {
      setExplodeTarget(0.75);
      // Tilt slightly to view all exploded layers clearly
      handleSelectPreset({
        id: 'hero',
        label: 'منظور',
        position: [3.65, 1.48, 3.25],
        target: [0.02, 0.72, 0],
      });
    }
  };

  const handleResetView = () => {
    setExplodeTarget(0);
    setActiveLayerId(null);
    setAutoRotate(variant !== 'pdp');
    handleSelectPreset(CAMERA_PRESETS[0]);
  };

  const activeLayerSpec = SHOE_LAYER_SPECS.find((l) => l.id === activeLayerId) || null;

  const heightClass =
    variant === 'showroom'
      ? 'h-full min-h-[340px]'
      : variant === 'pdp'
        ? 'aspect-[4/3] min-h-[340px]'
        : 'h-full min-h-[360px] sm:min-h-[430px]';

  // Crisp dark studio HUD surface over the dark studio canvas (no backdrop-blur)
  const hudSurface = 'bg-[#101827]/92 border-white/15 text-zinc-100';

  return (
    <div
      className={`relative w-full overflow-hidden rounded-2xl border border-white/10 select-none ${heightClass} ${className}`}
      style={{ backgroundColor: theme === 'dark' ? '#0F1624' : '#20293A' }}
    >
      {/* Isolated WebGL Canvas */}
      <div
        ref={canvasMountRef}
        className="w-full h-full cursor-grab active:cursor-grabbing touch-none"
        aria-label={title ? `نموذج تفاعلي ثلاثي الأبعاد لتفاصيل ${title}` : 'نموذج ثلاثي الأبعاد تفاعلي'}
      />

      {/* Graceful Fallback */}
      {webglError && (
        <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center bg-[#151E2E] z-20 text-white">
          <Box className="w-9 h-9 text-[#E6C08A] mb-2" />
          <p className="font-display font-bold text-sm">
            العرض ثلاثي الأبعاد غير متاح على هذا المتصفح
          </p>
          <p className="text-xs text-zinc-300 mt-1 max-w-xs">
            يمكنك تصفح صور الاستوديو الحقيقية بوضوح عالٍ من الأعلى.
          </p>
        </div>
      )}

      {/* Minimal Top Overlay */}
      <div className="pointer-events-none absolute top-3 inset-x-3 z-10 flex items-start justify-between gap-2">
        <div className="pointer-events-auto flex items-center gap-2 max-w-[62%]">
          {referenceImageUrl && (
            <div className="w-10 h-10 rounded-xl overflow-hidden border border-white/20 bg-white shadow-sm shrink-0">
              <img
                src={referenceImageUrl}
                alt={title || 'صورة المنتج'}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
          )}
          <div className={`rounded-xl border px-3 py-1.5 shadow-sm min-w-0 ${hudSurface}`}>
            <p className="text-xs font-bold truncate leading-tight flex items-center gap-1.5">
              {glbState === 'loading' && <Loader2 className="w-3 h-3 animate-spin text-[#E6C08A] shrink-0" />}
              <span className="truncate">
                {isRealGlbActive
                  ? localGlbName || title || 'نموذج 3D حقيقي'
                  : 'مجسم توضيحي للطبقات (وليس صورة مطابقة)'}
              </span>
            </p>
            <p className="text-[10px] text-zinc-300 truncate mt-0.5">
              {glbError
                ? glbError
                : isRealGlbActive
                  ? 'نموذج .glb حقيقي · اسحب للتدوير 360°'
                  : 'لعرض شكل المنتج الفعلي بتفاصيله ارفع ملف .glb'}
            </p>
          </div>
        </div>

        <div className="pointer-events-auto flex items-center gap-1.5 shrink-0">
          <input
            ref={fileInputRef}
            type="file"
            accept=".glb,.gltf"
            onChange={handleGlbFileSelect}
            className="hidden"
          />

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            title="رفع نموذج 3D حقيقي بصيغة .glb أو .gltf للمعاينة"
            className="h-8 px-2.5 rounded-lg bg-[#E6C08A] text-[#0B101B] text-[11px] font-bold inline-flex items-center gap-1 shadow-sm hover:brightness-105 transition-all cursor-pointer whitespace-nowrap"
          >
            <Upload className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{isRealGlbActive ? 'تغيير .glb' : 'تحميل .glb'}</span>
          </button>

          {localGlbUrl && (
            <button
              type="button"
              onClick={handleClearLocalGlb}
              aria-label="إزالة ملف 3D المحلي"
              title="العودة للمجسم التوضيحي"
              className={`w-8 h-8 rounded-lg border inline-flex items-center justify-center shadow-sm transition-colors hover:bg-red-500/20 text-red-300 cursor-pointer ${hudSurface}`}
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}

          <button
            type="button"
            onClick={() => setAutoRotate((prev) => !prev)}
            aria-label={autoRotate ? 'إيقاف التدوير التلقائي' : 'تشغيل التدوير التلقائي'}
            title={autoRotate ? 'إيقاف التدوير' : 'تدوير تلقائي'}
            className={`w-8 h-8 rounded-lg border inline-flex items-center justify-center shadow-sm transition-colors hover:bg-white/10 cursor-pointer ${hudSurface}`}
          >
            {autoRotate ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
          </button>

          <button
            type="button"
            onClick={handleResetView}
            aria-label="إعادة ضبط الزاوية"
            title="إعادة ضبط"
            className={`w-8 h-8 rounded-lg border inline-flex items-center justify-center shadow-sm transition-colors hover:bg-white/10 cursor-pointer ${hudSurface}`}
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>

          {onOpenShowroom && (
            <button
              type="button"
              onClick={onOpenShowroom}
              aria-label="فتح ملء الشاشة"
              title="ملء الشاشة"
              className={`h-8 px-2.5 rounded-lg border text-[11px] font-bold inline-flex items-center gap-1 shadow-sm hover:bg-white/10 transition-all cursor-pointer whitespace-nowrap ${hudSurface}`}
            >
              <Maximize2 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">تكبير</span>
            </button>
          )}
        </div>
      </div>

      {/* Compact Single-Tier Collapsible Bottom Dock (No scrollbar, zero sole overlap) */}
      <div className="pointer-events-none absolute bottom-2.5 inset-x-2.5 z-10 flex flex-col items-center">
        <button
          type="button"
          onClick={() => setDockExpanded((prev) => !prev)}
          aria-expanded={dockExpanded}
          className={`pointer-events-auto inline-flex items-center gap-1.5 px-3 py-1 border text-[11px] font-semibold shadow-sm transition-colors cursor-pointer ${
            dockExpanded ? 'rounded-t-lg border-b-0' : 'rounded-lg'
          } ${hudSurface}`}
        >
          {dockExpanded ? (
            <>
              <ChevronDown className="w-3.5 h-3.5" />
              <span>إخفاء الأدوات</span>
            </>
          ) : (
            <>
              <ChevronUp className="w-3.5 h-3.5" />
              <span>أدوات 3D · الطبقات والخامات</span>
            </>
          )}
        </button>

        {dockExpanded && (
          <div className={`pointer-events-auto w-full max-w-[640px] rounded-xl border shadow-xl overflow-hidden ${hudSurface}`}>
            {/* Compact Mode Tabs */}
            <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 border-b border-white/10">
              <div className="flex items-center gap-1">
                {!isRealGlbActive && (
                  <>
                    <button
                      type="button"
                      onClick={() => setActiveTab('layers')}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-bold transition-colors whitespace-nowrap cursor-pointer ${
                        activeTab === 'layers'
                          ? 'bg-[#E6C08A] text-[#0B101B]'
                          : 'text-zinc-300 hover:text-white'
                      }`}
                    >
                      <Layers className="w-3 h-3" />
                      <span>الطبقات</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveTab('style')}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-bold transition-colors whitespace-nowrap cursor-pointer ${
                        activeTab === 'style'
                          ? 'bg-[#E6C08A] text-[#0B101B]'
                          : 'text-zinc-300 hover:text-white'
                      }`}
                    >
                      <Palette className="w-3 h-3" />
                      <span>اللون والخامة</span>
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={() => setActiveTab('views')}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-bold transition-colors whitespace-nowrap cursor-pointer ${
                    activeTab === 'views' || isRealGlbActive
                      ? 'bg-[#E6C08A] text-[#0B101B]'
                      : 'text-zinc-300 hover:text-white'
                  }`}
                >
                  <Camera className="w-3 h-3" />
                  <span>الزوايا</span>
                </button>
              </div>

              <span className="text-[10px] text-zinc-400 hidden sm:inline whitespace-nowrap">
                اسحب للتدوير · عجلة للتقريب
              </span>
            </div>

            {/* Tab Content (Clean wrapped pills, ZERO ugly horizontal scrollbar) */}
            <div className="px-3 py-2">
              {!isRealGlbActive && activeTab === 'layers' && (
                <div className="space-y-2">
                  <div className="flex items-center gap-3">
                    <span className="text-[11px] font-bold whitespace-nowrap text-zinc-100">تفكيك الحذاء</span>
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.01}
                      value={explodeTarget}
                      onChange={(e) => setExplodeTarget(Number(e.target.value))}
                      aria-label="نسبة تفكيك طبقات الحذاء"
                      className="flex-1 accent-[#E6C08A] cursor-pointer"
                    />
                    <span className="text-[11px] font-mono-num w-9 text-left text-zinc-300">
                      {Math.round(explodeTarget * 100)}%
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {SHOE_LAYER_SPECS.map((layer) => {
                      const active = activeLayerId === layer.id;
                      return (
                        <button
                          key={layer.id}
                          type="button"
                          onClick={() => handleSelectLayer(layer)}
                          className={`px-2 py-0.5 rounded-md text-[10px] font-semibold border transition-colors whitespace-nowrap cursor-pointer ${
                            active
                              ? 'bg-[#E6C08A]/20 border-[#E6C08A] text-[#E6C08A]'
                              : 'border-white/15 text-zinc-200 hover:border-white/40'
                          }`}
                        >
                          {layer.label}
                        </button>
                      );
                    })}
                  </div>

                  {activeLayerSpec && (
                    <p className="text-[11px] text-[#E6C08A] leading-snug">
                      <strong>{activeLayerSpec.label}:</strong> {activeLayerSpec.detail}
                    </p>
                  )}
                </div>
              )}

              {!isRealGlbActive && activeTab === 'style' && (
                <div className="flex flex-wrap items-center justify-between gap-2.5">
                  <div className="flex items-center gap-1.5" role="group" aria-label="اختر اللون">
                    {SHOE_COLORWAYS.map((cw) => {
                      const active = selectedColorway.id === cw.id;
                      return (
                        <button
                          key={cw.id}
                          type="button"
                          onClick={() => {
                            setSelectedColorway(cw);
                            onColorwaySelect?.(cw);
                          }}
                          title={cw.label}
                          aria-label={cw.label}
                          aria-pressed={active}
                          className={`w-6 h-6 rounded-full border transition-transform cursor-pointer ${
                            active
                              ? 'scale-110 ring-2 ring-[#E6C08A] ring-offset-1 ring-offset-[#101827]'
                              : 'border-white/30 hover:scale-105'
                          }`}
                          style={{ backgroundColor: cw.swatchHex }}
                        />
                      );
                    })}
                  </div>

                  <div className="flex items-center gap-1">
                    {SHOE_FINISH_OPTIONS.map((opt) => {
                      const active = selectedFinish === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setSelectedFinish(opt.id)}
                          className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                            active
                              ? 'bg-[#E6C08A]/20 text-[#E6C08A]'
                              : 'text-zinc-300 hover:text-white'
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {(isRealGlbActive || activeTab === 'views') && (
                <div className="grid grid-cols-4 gap-1.5">
                  {CAMERA_PRESETS.map((preset) => {
                    const isActive = activePreset === preset.id;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => handleSelectPreset(preset)}
                        className={`py-1.5 rounded-lg text-[11px] font-bold transition-colors whitespace-nowrap cursor-pointer ${
                          isActive
                            ? 'bg-[#E6C08A] text-[#0B101B]'
                            : 'bg-white/[0.08] text-zinc-200 hover:bg-white/[0.15]'
                        }`}
                      >
                        {preset.label}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
