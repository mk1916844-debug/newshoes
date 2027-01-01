import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import {
  Box,
  ChevronDown,
  ChevronUp,
  Layers,
  Maximize2,
  Pause,
  Play,
  RotateCcw,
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
  resolveColorwayFromLabel,
  type ShoeColorway,
  type ShoeFinishId,
} from '../three/shoePalettes';

type CameraPresetId = 'hero' | 'side' | 'top' | 'rear';

interface CameraPreset {
  id: CameraPresetId;
  label: string;
  position: [number, number, number];
  target: [number, number, number];
}

const CAMERA_PRESETS: CameraPreset[] = [
  { id: 'hero', label: 'منظور 3/4', position: [3.15, 1.55, 3.05], target: [0.05, 0.52, 0] },
  { id: 'side', label: 'جانبي', position: [0.08, 0.85, 3.85], target: [0.05, 0.54, 0] },
  { id: 'top', label: 'علوي', position: [0.65, 3.85, 1.15], target: [0.05, 0.42, 0] },
  { id: 'rear', label: 'الكعب والنعل', position: [-3.1, 1.25, 2.25], target: [-0.1, 0.48, 0] },
];

export interface Shoe3DStageProps {
  /** Category adjusts the 3D silhouette proportions (sneakers, running, casual, formal, boots) */
  category?: ShoeCategory;
  /** Initial Arabic/English color name used to match the starting 3D colorway */
  colorLabel?: string;
  /** Display title shown in the quiet top-right badge */
  title?: string;
  /** Subtitle (e.g. price or material) */
  subtitle?: string;
  /** Theme sync from StoreContext ('light' | 'dark') */
  theme?: 'light' | 'dark';
  /** Compact sizing for embedded hero/PDP vs full-height showroom */
  variant?: 'hero' | 'pdp' | 'showroom';
  /** Optional button callback to open the fullscreen 3D Showroom */
  onOpenShowroom?: () => void;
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
  theme = 'light',
  variant = 'hero',
  onOpenShowroom,
  className = '',
}) => {
  const initialColorway = useMemo(
    () => resolveColorwayFromLabel(colorLabel, category),
    [colorLabel, category]
  );

  const [selectedColorway, setSelectedColorway] = useState<ShoeColorway>(initialColorway);
  const [selectedFinish, setSelectedFinish] = useState<ShoeFinishId>('leather');
  const [explodeTarget, setExplodeTarget] = useState<number>(0);
  const [activePreset, setActivePreset] = useState<CameraPresetId>('hero');
  const [autoRotate, setAutoRotate] = useState<boolean>(true);
  const [dockExpanded, setDockExpanded] = useState<boolean>(variant !== 'hero');
  const [webglError, setWebglError] = useState<boolean>(false);

  // Keep colorway synced when switching products or product color variants
  useEffect(() => {
    setSelectedColorway(resolveColorwayFromLabel(colorLabel, category));
  }, [colorLabel, category]);

  const canvasMountRef = useRef<HTMLDivElement>(null);

  // Mutable refs so React state updates never tear down the WebGLRenderer
  const shoeRef = useRef<BuiltShoeModel | null>(null);
  const sceneObjectsRef = useRef<{
    scene: THREE.Scene;
    camera: THREE.PerspectiveCamera;
    controls: OrbitControls;
    renderer: THREE.WebGLRenderer;
    shoePivot: THREE.Group;
    plinthMat: THREE.MeshStandardMaterial;
    plinthRingMat: THREE.MeshPhysicalMaterial;
    haloMat: THREE.MeshBasicMaterial;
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

    const width = Math.max(mount.clientWidth, 320);
    const height = Math.max(mount.clientHeight, 260);

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height, false);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.outline = 'none';

    mount.innerHTML = '';
    mount.appendChild(renderer.domElement);

    const maxAnisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy() || 1);

    const scene = new THREE.Scene();
    const isDarkInit = stateRef.current.theme === 'dark';
    const initialBgHex = isDarkInit ? 0x0c1322 : 0xeef3fb;
    scene.background = new THREE.Color(initialBgHex);
    scene.fog = new THREE.FogExp2(initialBgHex, 0.055);

    // Mandatory Studio Environment Reflection via RoomEnvironment
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 45);
    camera.position.set(3.15, 1.55, 3.05);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0.05, 0.52, 0);
    controls.enablePan = false;
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.065;
    controls.minDistance = 2.15;
    controls.maxDistance = 6.2;
    controls.minPolarAngle = 0.22;
    controls.maxPolarAngle = Math.PI * 0.485;
    controls.autoRotate = !isSoftwareGl && stateRef.current.autoRotate;
    controls.autoRotateSpeed = 1.4;
    controls.update();

    // 3-Point Warm/Cool Luxury Studio Lighting Rig (<= 3 shadow casters)
    const hemiLight = new THREE.HemisphereLight(
      isDarkInit ? 0x8fb3f0 : 0xffffff,
      isDarkInit ? 0x162036 : 0xc5d2e8,
      isDarkInit ? 0.85 : 1.05
    );
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff4e4, 2.15);
    keyLight.position.set(4.5, 6.2, 4.2);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.width = 1024;
    keyLight.shadow.mapSize.height = 1024;
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 16;
    const d = 2.6;
    keyLight.shadow.camera.left = -d;
    keyLight.shadow.camera.right = d;
    keyLight.shadow.camera.top = d;
    keyLight.shadow.camera.bottom = -d;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(isDarkInit ? 0xe6c08a : 0x6f98df, 1.35);
    rimLight.position.set(-4.2, 3.4, -3.6);
    scene.add(rimLight);

    const fillLight = new THREE.DirectionalLight(0xd9e6ff, 0.55);
    fillLight.position.set(-3.0, 2.2, 3.8);
    scene.add(fillLight);

    // Studio Softboxes (RectAreaLight) on hardware GPUs
    const rectLights: THREE.RectAreaLight[] = [];
    if (!isSoftwareGl) {
      RectAreaLightUniformsLib.init();
      const topSoftbox = new THREE.RectAreaLight(0xfff9f0, 2.2, 4.5, 2.2);
      topSoftbox.position.set(0.4, 4.2, 1.2);
      topSoftbox.lookAt(0, 0.5, 0);
      scene.add(topSoftbox);
      rectLights.push(topSoftbox);

      const accentSoftbox = new THREE.RectAreaLight(0xe6c08a, 1.4, 2.6, 1.6);
      accentSoftbox.position.set(-3.4, 1.6, -2.0);
      accentSoftbox.lookAt(0, 0.5, 0);
      scene.add(accentSoftbox);
      rectLights.push(accentSoftbox);
    }

    // Architectural Studio Pedestal & Contact Shadow Grounding
    const stageGroup = new THREE.Group();
    const plinthGeo = new THREE.CylinderGeometry(1.92, 2.08, 0.16, 64);
    const plinthMat = new THREE.MeshStandardMaterial({
      color: isDarkInit ? 0x131d32 : 0xfafcff,
      roughness: 0.42,
      metalness: 0.12,
    });
    const plinthMesh = new THREE.Mesh(plinthGeo, plinthMat);
    plinthMesh.position.y = -0.08;
    plinthMesh.receiveShadow = true;
    stageGroup.add(plinthMesh);

    const plinthRingGeo = new THREE.TorusGeometry(1.93, 0.018, 12, 72);
    plinthRingGeo.rotateX(Math.PI / 2);
    const plinthRingMat = new THREE.MeshPhysicalMaterial({
      color: isDarkInit ? 0xe6c08a : 0x1d3a72,
      roughness: 0.22,
      metalness: 0.88,
      anisotropy: 0.75,
    });
    const plinthRing = new THREE.Mesh(plinthRingGeo, plinthRingMat);
    plinthRing.position.y = 0.005;
    stageGroup.add(plinthRing);

    // Subtle floating outer studio halo ring for spatial depth
    const haloGeo = new THREE.TorusGeometry(2.38, 0.006, 8, 96);
    haloGeo.rotateX(Math.PI / 2);
    const haloMat = new THREE.MeshBasicMaterial({
      color: isDarkInit ? 0xe6c08a : 0x1d3a72,
      transparent: true,
      opacity: isDarkInit ? 0.28 : 0.18,
    });
    const haloRing = new THREE.Mesh(haloGeo, haloMat);
    haloRing.position.y = 0.02;
    stageGroup.add(haloRing);

    // Soft radial contact shadow directly beneath the shoe (y = 0.006 avoids Z-fighting)
    const contactShadowTex = createContactShadowTexture();
    const shadowPlaneGeo = new THREE.PlaneGeometry(3.25, 1.85);
    shadowPlaneGeo.rotateX(-Math.PI / 2);
    const shadowPlaneMat = new THREE.MeshBasicMaterial({
      map: contactShadowTex,
      transparent: true,
      opacity: 0.56,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const shadowPlane = new THREE.Mesh(shadowPlaneGeo, shadowPlaneMat);
    shadowPlane.position.set(0.05, 0.006, 0);
    stageGroup.add(shadowPlane);

    scene.add(stageGroup);

    // Shoe Pivot Group
    const shoePivot = new THREE.Group();
    shoePivot.position.set(0, 0.015, 0);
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

    // Cancel camera preset glide as soon as the user manually orbits/zooms
    const onControlStart = () => {
      stateRef.current.cameraTransition = null;
    };
    controls.addEventListener('start', onControlStart);

    // WebGL context loss safety
    const onContextLost = (e: Event) => {
      e.preventDefault();
      setWebglError(true);
    };
    const onContextRestored = () => {
      setWebglError(false);
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    // Frame pacing & render loop (on-demand + software WebGL afterDraw fence sync)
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

      // Smooth damped exploded-view layer separation
      if (Math.abs(s.explodeCurrent - s.explodeTarget) > 0.001) {
        s.explodeCurrent = THREE.MathUtils.damp(s.explodeCurrent, s.explodeTarget, 7.5, dt);
        if (Math.abs(s.explodeCurrent - s.explodeTarget) <= 0.001) {
          s.explodeCurrent = s.explodeTarget;
        }
        shoeRef.current?.setExplode(s.explodeCurrent);
      }

      // Smooth damped camera preset transition
      if (s.cameraTransition) {
        _targetCamPos.copy(s.cameraTransition.pos);
        _targetOrbit.copy(s.cameraTransition.target);
        camera.position.x = THREE.MathUtils.damp(camera.position.x, _targetCamPos.x, 6.5, dt);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, _targetCamPos.y, 6.5, dt);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, _targetCamPos.z, 6.5, dt);
        controls.target.x = THREE.MathUtils.damp(controls.target.x, _targetOrbit.x, 6.5, dt);
        controls.target.y = THREE.MathUtils.damp(controls.target.y, _targetOrbit.y, 6.5, dt);
        controls.target.z = THREE.MathUtils.damp(controls.target.z, _targetOrbit.z, 6.5, dt);

        if (
          camera.position.distanceToSquared(_targetCamPos) < 0.0008 &&
          controls.target.distanceToSquared(_targetOrbit) < 0.0004
        ) {
          camera.position.copy(_targetCamPos);
          controls.target.copy(_targetOrbit);
          s.cameraTransition = null;
        }
      }

      // Gentle floating levitation when exploded or subtly breathing on GPU
      if (!isSoftwareGl) {
        const elapsed = clock.elapsedTime;
        const floatAmp = s.explodeCurrent > 0.05 ? 0.045 : 0.022;
        shoePivot.position.y =
          0.02 + s.explodeCurrent * 0.24 + Math.sin(elapsed * 1.6) * floatAmp;
        haloRing.rotation.z = elapsed * 0.18;
      } else {
        shoePivot.position.y = 0.02 + s.explodeCurrent * 0.24;
      }

      // Scale contact shadow opacity softly with levitation height
      shadowPlaneMat.opacity = THREE.MathUtils.clamp(0.56 - s.explodeCurrent * 0.24, 0.22, 0.56);

      controls.autoRotate = !isSoftwareGl && s.autoRotate && !s.cameraTransition;
      controls.update();
      renderer.render(scene, camera);
    };

    const requestRender = () => {
      if (disposed) return;
      if (!isSoftwareGl) return; // Hardware GPU runs continuous rAF loop below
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
        const needsMoreFrames =
          Math.abs(s.explodeCurrent - s.explodeTarget) > 0.001 || Boolean(s.cameraTransition);
        const done = () => {
          renderBusy = false;
          if (renderDirty || needsMoreFrames) {
            requestRender();
          }
        };
        afterDraw(done);
      });
    };

    const onControlsChange = () => {
      if (isSoftwareGl) requestRender();
    };
    controls.addEventListener('change', onControlsChange);

    // Continuous smooth loop on hardware GPUs; on-demand coalesced rendering on software WebGL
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

    // ResizeObserver for crisp responsive viewport
    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.max(Math.floor(entry.contentRect.width), 280);
        const h = Math.max(Math.floor(entry.contentRect.height), 240);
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
      plinthRingMat,
      haloMat,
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
      plinthGeo.dispose();
      plinthMat.dispose();
      plinthRingGeo.dispose();
      plinthRingMat.dispose();
      haloGeo.dispose();
      haloMat.dispose();
      shadowPlaneGeo.dispose();
      shadowPlaneMat.dispose();
      contactShadowTex.dispose();
      envTex.dispose();
      rectLights.forEach((l) => scene.remove(l));
      renderer.dispose();
      sceneObjectsRef.current = null;
    };
  }, []);

  // 2. Rebuild procedural silhouette smoothly when switching shoe category
  useEffect(() => {
    const ctx = sceneObjectsRef.current;
    if (!ctx) return;
    if (stateRef.current.category === category) return;
    stateRef.current.category = category;

    if (shoeRef.current) {
      ctx.shoePivot.remove(shoeRef.current.root);
      shoeRef.current.dispose();
    }
    const nextShoe = buildProceduralShoe({
      category,
      colorway: stateRef.current.colorway,
      finish: stateRef.current.finish,
      maxAnisotropy: ctx.maxAnisotropy,
      isSoftwareGl: ctx.isSoftwareGl,
    });
    nextShoe.setExplode(stateRef.current.explodeCurrent);
    ctx.shoePivot.add(nextShoe.root);
    shoeRef.current = nextShoe;
    ctx.requestRender();
  }, [category]);

  // 3. Apply colorway / finish / explode updates live without recreating WebGL
  useEffect(() => {
    shoeRef.current?.applyColorway(selectedColorway);
    sceneObjectsRef.current?.requestRender();
  }, [selectedColorway]);

  useEffect(() => {
    shoeRef.current?.applyFinish(selectedFinish);
    sceneObjectsRef.current?.requestRender();
  }, [selectedFinish]);

  useEffect(() => {
    sceneObjectsRef.current?.requestRender();
  }, [explodeTarget, autoRotate]);

  // 4. Sync Studio Environment Background & Pedestal with Light / Dark Theme
  useEffect(() => {
    const ctx = sceneObjectsRef.current;
    if (!ctx) return;
    const isDark = theme === 'dark';
    const bgHex = isDark ? 0x0c1322 : 0xeef3fb;
    _bgColor.setHex(bgHex);
    ctx.scene.background = _bgColor.clone();
    if (ctx.scene.fog instanceof THREE.FogExp2) {
      ctx.scene.fog.color.setHex(bgHex);
    }
    ctx.plinthMat.color.setHex(isDark ? 0x131d32 : 0xfafcff);
    ctx.plinthRingMat.color.setHex(isDark ? 0xe6c08a : 0x1d3a72);
    ctx.haloMat.color.setHex(isDark ? 0xe6c08a : 0x1d3a72);
    ctx.haloMat.opacity = isDark ? 0.28 : 0.18;
    ctx.hemiLight.color.setHex(isDark ? 0x8fb3f0 : 0xffffff);
    ctx.hemiLight.groundColor.setHex(isDark ? 0x162036 : 0xc5d2e8);
    ctx.hemiLight.intensity = isDark ? 0.85 : 1.05;
    ctx.rimLight.color.setHex(isDark ? 0xe6c08a : 0x6f98df);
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

  const handleResetView = () => {
    setExplodeTarget(0);
    setAutoRotate(true);
    handleSelectPreset(CAMERA_PRESETS[0]);
  };

  const heightClass =
    variant === 'showroom'
      ? 'h-full min-h-[420px]'
      : variant === 'pdp'
        ? 'aspect-[4/3] min-h-[340px]'
        : 'h-full min-h-[360px] sm:min-h-[430px] lg:min-h-[470px]';

  // Surface colors over WebGL strictly avoid backdrop-filter for smooth rendering
  const hudSurface =
    theme === 'dark'
      ? 'bg-[#0E1628]/92 border-[#E6C08A]/25 text-zinc-100'
      : 'bg-white/94 border-[#1D3A72]/18 text-[#0F172A]';

  return (
    <div
      className={`relative w-full overflow-hidden rounded-2xl border border-[#1D3A72]/15 dark:border-[#E6C08A]/20 select-none ${heightClass} ${className}`}
      style={{
        background:
          theme === 'dark'
            ? 'radial-gradient(circle at 50% 35%, #16233d 0%, #0c1322 72%)'
            : 'radial-gradient(circle at 50% 35%, #f8fbff 0%, #e7effa 76%)',
      }}
    >
      {/* Isolated WebGL Canvas Container */}
      <div
        ref={canvasMountRef}
        className="w-full h-full cursor-grab active:cursor-grabbing touch-none"
        aria-label={title ? `مجسم ثلاثي الأبعاد لحذاء ${title}` : 'مجسم ثلاثي الأبعاد تفاعلي'}
      />

      {/* Graceful WebGL Fallback */}
      {webglError && (
        <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center bg-[#EEF3FB] dark:bg-[#0C1322] z-20">
          <Box className="w-10 h-10 text-[#1D3A72] dark:text-[#E6C08A] mb-3" />
          <p className="font-display font-bold text-sm text-[#0F172A] dark:text-zinc-100">
            المتصفح لا يدعم العرض ثلاثي الأبعاد حالياً
          </p>
          <p className="text-xs text-zinc-600 dark:text-zinc-400 mt-1 max-w-xs">
            يمكنك تفعيل تسريع الرسوميات في المتصفح أو استعراض صور الاستوديو عالية الدقة.
          </p>
        </div>
      )}

      {/* Minimal Top-Right Spec Label (Unobstructive, No Backdrop-Blur over WebGL) */}
      {(title || onOpenShowroom) && (
        <div className="pointer-events-none absolute top-3 inset-x-3 z-10 flex items-start justify-between gap-2">
          {title ? (
            <div
              className={`pointer-events-auto rounded-xl border px-3 py-1.5 shadow-sm max-w-[68%] ${hudSurface}`}
            >
              <div className="flex items-center gap-1.5 text-[11px] font-bold">
                <Box className="w-3.5 h-3.5 text-[#1D3A72] dark:text-[#E6C08A] shrink-0" />
                <span className="truncate">{title}</span>
              </div>
              {subtitle && (
                <p className="text-[10px] opacity-75 truncate mt-0.5">{subtitle}</p>
              )}
            </div>
          ) : (
            <span />
          )}

          <div className="pointer-events-auto flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setAutoRotate((prev) => !prev)}
              aria-label={autoRotate ? 'إيقاف التدوير التلقائي' : 'تشغيل التدوير التلقائي'}
              title={autoRotate ? 'إيقاف التدوير' : 'تدوير تلقائي 360°'}
              className={`w-8 h-8 rounded-lg border inline-flex items-center justify-center shadow-sm transition-colors cursor-pointer ${hudSurface}`}
            >
              {autoRotate ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            </button>

            <button
              type="button"
              onClick={handleResetView}
              aria-label="إعادة ضبط الكاميرا"
              title="إعادة ضبط العرض"
              className={`w-8 h-8 rounded-lg border inline-flex items-center justify-center shadow-sm transition-colors cursor-pointer ${hudSurface}`}
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>

            {onOpenShowroom && (
              <button
                type="button"
                onClick={onOpenShowroom}
                aria-label="فتح استوديو 3D بملء الشاشة"
                title="فتح استوديو 3D بملء الشاشة"
                className="h-8 px-2.5 rounded-lg bg-[#142B57] dark:bg-[#E6C08A] text-white dark:text-[#0B101B] text-[11px] font-bold inline-flex items-center gap-1 shadow-sm hover:brightness-110 transition-all cursor-pointer whitespace-nowrap"
              >
                <Maximize2 className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">استوديو 3D</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* Unified Collapsible Bottom Control Dock (Zero Center / Flank Occlusion) */}
      <div className="pointer-events-none absolute bottom-3 inset-x-3 z-10 flex flex-col items-center">
        <button
          type="button"
          onClick={() => setDockExpanded((prev) => !prev)}
          aria-expanded={dockExpanded}
          className={`pointer-events-auto inline-flex items-center gap-1.5 px-3 py-1 rounded-t-lg border border-b-0 text-[11px] font-semibold shadow-sm transition-colors cursor-pointer ${
            dockExpanded ? '' : 'rounded-b-lg border-b'
          } ${hudSurface}`}
        >
          {dockExpanded ? (
            <>
              <ChevronDown className="w-3.5 h-3.5" />
              <span>إخفاء أدوات 3D</span>
            </>
          ) : (
            <>
              <ChevronUp className="w-3.5 h-3.5" />
              <span>تخصيص 3D · الألوان والتفكيك</span>
            </>
          )}
        </button>

        {dockExpanded && (
          <div
            className={`pointer-events-auto w-full max-w-[680px] rounded-xl border px-3 py-2.5 shadow-lg space-y-2.5 ${hudSurface}`}
          >
            {/* Row 1: Camera Presets + Colorway Swatches */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1 overflow-x-auto">
                {CAMERA_PRESETS.map((preset) => {
                  const isActive = activePreset === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => handleSelectPreset(preset)}
                      className={`px-2 py-1 rounded-md text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        isActive
                          ? 'bg-[#1D3A72] text-white dark:bg-[#E6C08A] dark:text-[#0B101B]'
                          : 'hover:bg-black/5 dark:hover:bg-white/10 opacity-80'
                      }`}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>

              {/* Live 3D Colorway Swatches */}
              <div className="flex items-center gap-1.5" role="group" aria-label="ألوان المجسم ثلاثي الأبعاد">
                {SHOE_COLORWAYS.map((cw) => {
                  const active = selectedColorway.id === cw.id;
                  return (
                    <button
                      key={cw.id}
                      type="button"
                      onClick={() => setSelectedColorway(cw)}
                      title={cw.label}
                      aria-label={cw.label}
                      aria-pressed={active}
                      className={`w-5 h-5 rounded-full border transition-transform cursor-pointer ${
                        active
                          ? 'scale-115 ring-2 ring-[#1D3A72] dark:ring-[#E6C08A] ring-offset-1 ring-offset-white dark:ring-offset-[#0E1628]'
                          : 'border-black/20 dark:border-white/25 hover:scale-110'
                      }`}
                      style={{ backgroundColor: cw.swatchHex }}
                    />
                  );
                })}
              </div>
            </div>

            {/* Row 2: Material Finish + Exploded View Slider */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-1.5 border-t border-black/10 dark:border-white/10">
              <div className="flex items-center gap-1">
                {SHOE_FINISH_OPTIONS.map((opt) => {
                  const active = selectedFinish === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setSelectedFinish(opt.id)}
                      className={`px-2 py-1 rounded-md text-[11px] font-medium transition-colors whitespace-nowrap cursor-pointer ${
                        active
                          ? 'bg-[#1D3A72]/14 dark:bg-[#E6C08A]/20 text-[#1D3A72] dark:text-[#E6C08A] font-bold'
                          : 'opacity-75 hover:opacity-100'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>

              <label className="flex items-center gap-2 text-[11px] font-semibold flex-1 min-w-[160px] max-w-[230px]">
                <Layers className="w-3.5 h-3.5 text-[#1D3A72] dark:text-[#E6C08A] shrink-0" />
                <span className="whitespace-nowrap">تفكيك الطبقات</span>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.01}
                  value={explodeTarget}
                  onChange={(e) => setExplodeTarget(Number(e.target.value))}
                  aria-label="نسبة تفكيك طبقات الحذاء ثلاثي الأبعاد"
                  className="w-full accent-[#1D3A72] dark:accent-[#E6C08A] cursor-pointer"
                />
              </label>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
