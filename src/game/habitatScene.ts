import * as THREE from "three";

export type ResourceLevel = "low" | "medium" | "high";
export type HabitatActivity = "idle" | "walk" | "eat";
export type HabitatAssetStatus = "loading" | "ready" | "fallback";
export type HabitatQualityMode = "standard" | "low";

/**
 * A derived visual snapshot. It is deliberately separate from the simulation
 * state: habitat views may illustrate these values, but never calculate or
 * store an outcome.
 */
export type HabitatVisualState = {
  population: number;
  foodLevel: ResourceLevel;
  waterLevel: ResourceLevel;
  spaceLevel: ResourceLevel;
  activity: HabitatActivity;
};

export type HabitatFallbackReason =
  | "unavailable"
  | "context-lost"
  | "reduced-data"
  | "performance";

export type HabitatDiagnostics = {
  fps: number | null;
  quality: HabitatQualityMode;
  animation: "running" | "paused";
};

export type HabitatSceneState = HabitatVisualState;

export type HabitatSceneOptions = HabitatSceneState & {
  canvas: HTMLCanvasElement;
  onAssetStatus?: (status: HabitatAssetStatus) => void;
  onDiagnostics?: (diagnostics: HabitatDiagnostics) => void;
  onFallback?: (reason: HabitatFallbackReason) => void;
};

export type HabitatSceneController = {
  update: (state: Partial<HabitatSceneState>) => void;
  resize: (width: number, height: number) => void;
  setActive: (active: boolean) => void;
  forceLowQualityForQa: () => void;
  loseContextForQa: () => boolean;
  dispose: () => void;
};

type DeerMarker = {
  group: THREE.Group;
  baseY: number;
  phase: number;
};

const DEER_PER_MARKER = 5;
const MAX_DEER_MARKERS = 10;
const BASE_CAMERA_FOV = 35;
const LOW_FPS_THRESHOLD = 30;
const LOW_FPS_SAMPLE_SECONDS = 4;

const RESOURCE_SCALE: Record<ResourceLevel, number> = {
  low: 0.72,
  medium: 0.9,
  high: 1.08,
};

const FOOD_TUFT_COUNTS: Record<ResourceLevel, number> = {
  low: 5,
  medium: 10,
  high: 16,
};

const DEER_SLOTS = [
  { x: -1.9, z: -0.7, rotation: 0.65 },
  { x: 0.1, z: 1.35, rotation: -1.35 },
  { x: 2.15, z: -1.05, rotation: 2.45 },
  { x: -0.4, z: -2.3, rotation: 0.25 },
  { x: 3.55, z: 1.5, rotation: -2.5 },
  { x: -3.4, z: 1.55, rotation: 1.15 },
  { x: 1.75, z: 2.7, rotation: -0.75 },
  { x: -2.5, z: -2.65, rotation: 2.9 },
  { x: 4.4, z: 0.05, rotation: -2.1 },
  { x: -4.15, z: 2.75, rotation: 0.9 },
] as const;

function sanitizePopulation(population: number) {
  return Number.isFinite(population) ? Math.max(0, population) : 0;
}

function makeMaterial(
  color: THREE.ColorRepresentation,
  options: Partial<THREE.MeshStandardMaterialParameters> = {},
) {
  return new THREE.MeshStandardMaterial({
    color,
    flatShading: true,
    roughness: 0.94,
    ...options,
  });
}

function makeGround() {
  const ground = new THREE.Mesh(
    new THREE.BoxGeometry(15, 0.35, 10.5),
    makeMaterial(0x78a95c),
  );
  ground.name = "Habitat ground";
  ground.position.y = -0.22;
  ground.receiveShadow = true;
  return ground;
}

function makeFence() {
  const fence = new THREE.Group();
  fence.name = "Habitat boundary";
  const wood = makeMaterial(0x8b633f);
  const postGeometry = new THREE.CylinderGeometry(0.1, 0.13, 1.15, 5);
  const railGeometry = new THREE.BoxGeometry(1, 0.1, 0.09);

  const addSide = (alongX: boolean, fixed: number) => {
    const length = alongX ? 15 : 10.5;
    for (
      let position = -length / 2;
      position <= length / 2 + 0.01;
      position += 1.5
    ) {
      const post = new THREE.Mesh(postGeometry, wood);
      post.position.set(
        alongX ? position : fixed,
        0.4,
        alongX ? fixed : position,
      );
      fence.add(post);
    }
    for (const y of [0.3, 0.78]) {
      const rail = new THREE.Mesh(railGeometry, wood);
      rail.scale.x = length;
      rail.position.set(alongX ? 0 : fixed, y, alongX ? fixed : 0);
      if (!alongX) rail.rotation.y = Math.PI / 2;
      fence.add(rail);
    }
  };

  addSide(true, -5.25);
  addSide(true, 5.25);
  addSide(false, -7.5);
  addSide(false, 7.5);
  return fence;
}

function makeFoodPatch() {
  const patch = new THREE.Group();
  patch.name = "Food resource patch";
  const stemMaterial = makeMaterial(0x36743a);
  const seedMaterial = makeMaterial(0xd8bb60);

  for (let index = 0; index < 16; index += 1) {
    const tuft = new THREE.Group();
    const column = index % 4;
    const row = Math.floor(index / 4);
    tuft.position.set(-5.1 + column * 0.62, 0, -2.9 + row * 0.72);
    tuft.rotation.y = index * 0.73;

    for (const offset of [-0.1, 0, 0.1]) {
      const stem = new THREE.Mesh(
        new THREE.ConeGeometry(0.065, 0.48 + (index % 3) * 0.07, 5),
        stemMaterial,
      );
      stem.position.set(offset, 0.25, 0);
      tuft.add(stem);
    }
    if (index % 3 === 0) {
      const seed = new THREE.Mesh(
        new THREE.SphereGeometry(0.09, 6, 4),
        seedMaterial,
      );
      seed.position.y = 0.56;
      tuft.add(seed);
    }
    patch.add(tuft);
  }
  return patch;
}

function makeWaterPatch() {
  const water = new THREE.Group();
  water.name = "Water resource patch";
  water.position.set(4.65, 0, -2.65);

  const bank = new THREE.Mesh(
    new THREE.CylinderGeometry(1.5, 1.65, 0.16, 18),
    makeMaterial(0xb99667),
  );
  bank.position.y = -0.05;
  bank.scale.z = 0.7;
  water.add(bank);

  const pond = new THREE.Mesh(
    new THREE.CircleGeometry(1.4, 20),
    makeMaterial(0x4d9dc2, { transparent: true, opacity: 0.9 }),
  );
  pond.name = "Water surface";
  pond.rotation.x = -Math.PI / 2;
  pond.position.y = 0.045;
  pond.scale.y = 0.7;
  water.add(pond);
  return water;
}

function makeDeerMarker() {
  const deer = new THREE.Group();
  deer.name = "Approximate deer marker";
  const coat = makeMaterial(0x9b6037);
  const dark = makeMaterial(0x543827);
  const cream = makeMaterial(0xe3cba5);

  const body = new THREE.Mesh(new THREE.SphereGeometry(0.52, 7, 5), coat);
  body.scale.set(1.24, 0.7, 0.6);
  body.position.y = 0.86;
  deer.add(body);

  const neck = new THREE.Mesh(
    new THREE.CylinderGeometry(0.15, 0.23, 0.67, 5),
    coat,
  );
  neck.position.set(0.46, 1.2, 0);
  neck.rotation.z = -0.4;
  deer.add(neck);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.27, 7, 5), coat);
  head.scale.set(1.08, 0.72, 0.72);
  head.position.set(0.68, 1.5, 0);
  deer.add(head);

  const muzzle = new THREE.Mesh(new THREE.SphereGeometry(0.14, 6, 4), cream);
  muzzle.scale.set(1.2, 0.65, 0.72);
  muzzle.position.set(0.9, 1.45, 0);
  deer.add(muzzle);

  for (const x of [-0.34, 0.34]) {
    for (const z of [-0.2, 0.2]) {
      const leg = new THREE.Mesh(
        new THREE.CylinderGeometry(0.05, 0.065, 0.66, 5),
        dark,
      );
      leg.position.set(x, 0.4, z);
      deer.add(leg);
    }
  }

  deer.scale.setScalar(0.86);
  deer.traverse((object) => {
    if (object instanceof THREE.Mesh) object.castShadow = true;
  });
  return deer;
}

function disposeObject(root: THREE.Object3D) {
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();
  root.traverse((object) => {
    if (!(object instanceof THREE.Mesh)) return;
    if (!geometries.has(object.geometry)) {
      geometries.add(object.geometry);
      object.geometry.dispose();
    }
    const meshMaterials = Array.isArray(object.material)
      ? object.material
      : [object.material];
    meshMaterials.forEach((material) => {
      if (materials.has(material)) return;
      materials.add(material);
      material.dispose();
    });
  });
}

export function createHabitatScene(
  options: HabitatSceneOptions,
): HabitatSceneController {
  const { canvas, onAssetStatus, onDiagnostics, onFallback } = options;
  let state: HabitatSceneState = {
    population: sanitizePopulation(options.population),
    foodLevel: options.foodLevel,
    waterLevel: options.waterLevel,
    spaceLevel: options.spaceLevel,
    activity: options.activity,
  };
  let disposed = false;
  let active = true;
  let reducedMotion =
    window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
  let animationFrame = 0;
  let previousTime = 0;
  let lowFpsElapsed = 0;
  let lowQuality = false;
  let diagnosticWindowStart = 0;
  let diagnosticFrames = 0;
  let measuredFps: number | null = null;
  let fallbackReason: HabitatFallbackReason | null = null;
  const deerMarkers: DeerMarker[] = [];

  const reportDiagnostics = () => {
    onDiagnostics?.({
      fps: measuredFps,
      quality: lowQuality ? "low" : "standard",
      animation: active && !reducedMotion ? "running" : "paused",
    });
  };

  onAssetStatus?.("loading");

  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: false,
    powerPreference: "high-performance",
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = !reducedMotion;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xc7e5eb);
  scene.fog = new THREE.Fog(0xc7e5eb, 17, 30);

  const camera = new THREE.PerspectiveCamera(BASE_CAMERA_FOV, 1, 0.1, 70);
  camera.position.set(12, 10.2, 15);
  camera.lookAt(0, 0.55, 0);

  scene.add(new THREE.HemisphereLight(0xeaf8ff, 0x50613c, 2.35));
  const sun = new THREE.DirectionalLight(0xfff0cf, 2.7);
  sun.position.set(-7, 12, 8);
  sun.castShadow = !reducedMotion;
  sun.shadow.mapSize.set(512, 512);
  sun.shadow.camera.left = -10;
  sun.shadow.camera.right = 10;
  sun.shadow.camera.top = 9;
  sun.shadow.camera.bottom = -9;
  scene.add(sun);

  const ground = makeGround();
  const fence = makeFence();
  const foodPatch = makeFoodPatch();
  const waterPatch = makeWaterPatch();
  const deerGroup = new THREE.Group();
  deerGroup.name = "Approximate visible herd";
  scene.add(ground, fence, foodPatch, waterPatch, deerGroup);

  const render = () => {
    if (!disposed) renderer.render(scene, camera);
  };

  const desiredMarkerCount = () =>
    Math.min(MAX_DEER_MARKERS, Math.ceil(state.population / DEER_PER_MARKER));

  const positionMarker = (marker: DeerMarker, index: number) => {
    const slot = DEER_SLOTS[index];
    marker.group.position.set(slot.x, marker.baseY, slot.z);
    marker.group.rotation.y = slot.rotation;
    if (state.activity === "eat") marker.group.lookAt(-4.2, marker.baseY, -1.5);
    if (state.activity === "walk") marker.group.rotation.y += 0.3;
  };

  const syncDeer = () => {
    const desired = desiredMarkerCount();
    while (deerMarkers.length > desired) {
      const marker = deerMarkers.pop();
      if (marker) deerGroup.remove(marker.group);
    }
    while (deerMarkers.length < desired) {
      const index = deerMarkers.length;
      const marker: DeerMarker = {
        group: makeDeerMarker(),
        baseY: 0,
        phase: index * 0.83,
      };
      deerMarkers.push(marker);
      deerGroup.add(marker.group);
    }
    deerMarkers.forEach(positionMarker);
  };

  const syncResources = () => {
    const foodCount = FOOD_TUFT_COUNTS[state.foodLevel];
    foodPatch.children.forEach((tuft, index) => {
      tuft.visible = index < foodCount;
    });
    const waterScale = RESOURCE_SCALE[state.waterLevel];
    waterPatch.scale.set(waterScale, 1, waterScale);
    const spaceScale = RESOURCE_SCALE[state.spaceLevel];
    ground.scale.set(spaceScale, 1, spaceScale);
    fence.scale.set(spaceScale, 1, spaceScale);
  };

  const stopLoop = () => {
    if (animationFrame) window.cancelAnimationFrame(animationFrame);
    animationFrame = 0;
    previousTime = 0;
    diagnosticWindowStart = 0;
    diagnosticFrames = 0;
  };

  const applyLowQualityMode = () => {
    if (lowQuality) return;
    lowQuality = true;
    renderer.setPixelRatio(1);
    renderer.shadowMap.enabled = false;
    sun.castShadow = false;
    reportDiagnostics();
  };

  const reportFallback = (reason: HabitatFallbackReason) => {
    if (fallbackReason || disposed) return;
    fallbackReason = reason;
    stopLoop();
    onFallback?.(reason);
  };

  const animate = (time: number) => {
    if (disposed || !active || reducedMotion) {
      animationFrame = 0;
      return;
    }
    const delta = previousTime
      ? Math.min((time - previousTime) / 1000, 0.1)
      : 0;
    previousTime = time;

    diagnosticWindowStart ||= time;
    diagnosticFrames += 1;
    const diagnosticSeconds = (time - diagnosticWindowStart) / 1000;
    if (diagnosticSeconds >= 1) {
      measuredFps = Math.round(diagnosticFrames / diagnosticSeconds);
      diagnosticWindowStart = time;
      diagnosticFrames = 0;
      reportDiagnostics();
    }

    if (delta > 0) {
      lowFpsElapsed =
        delta > 1 / LOW_FPS_THRESHOLD
          ? lowFpsElapsed + delta
          : Math.max(0, lowFpsElapsed - delta);
      if (lowFpsElapsed >= LOW_FPS_SAMPLE_SECONDS) {
        reportFallback("performance");
        return;
      }
    }

    deerMarkers.forEach((marker) => {
      const bob =
        state.activity === "walk"
          ? 0.035
          : state.activity === "eat"
            ? 0.018
            : 0.01;
      marker.group.position.y =
        marker.baseY + Math.sin(time * 0.0024 + marker.phase) * bob;
    });
    render();
    animationFrame = window.requestAnimationFrame(animate);
  };

  const startLoop = () => {
    if (disposed || !active || reducedMotion || animationFrame) return;
    animationFrame = window.requestAnimationFrame(animate);
  };

  const motionQuery = window.matchMedia?.("(prefers-reduced-motion: reduce)");
  const handleMotionChange = (event: MediaQueryListEvent) => {
    reducedMotion = event.matches;
    renderer.shadowMap.enabled = !reducedMotion && !lowQuality;
    sun.castShadow = !reducedMotion && !lowQuality;
    if (reducedMotion) {
      stopLoop();
      deerMarkers.forEach((marker) => {
        marker.group.position.y = marker.baseY;
      });
      render();
    } else {
      startLoop();
    }
    reportDiagnostics();
  };
  motionQuery?.addEventListener?.("change", handleMotionChange);

  syncResources();
  syncDeer();
  render();
  startLoop();
  onAssetStatus?.("ready");
  reportDiagnostics();

  return {
    update(nextState) {
      if (disposed) return;
      state = {
        ...state,
        ...nextState,
        population:
          nextState.population === undefined
            ? state.population
            : sanitizePopulation(nextState.population),
      };
      syncResources();
      syncDeer();
      render();
    },

    resize(width, height) {
      if (disposed) return;
      const safeWidth = Math.max(1, Math.round(width));
      const safeHeight = Math.max(1, Math.round(height));
      camera.aspect = safeWidth / safeHeight;
      camera.fov = camera.aspect < 1 ? 52 : BASE_CAMERA_FOV;
      camera.updateProjectionMatrix();
      renderer.setSize(safeWidth, safeHeight, false);
      render();
    },

    setActive(nextActive) {
      if (disposed || active === nextActive) return;
      active = nextActive;
      if (active) {
        render();
        startLoop();
      } else {
        stopLoop();
      }
      reportDiagnostics();
    },

    forceLowQualityForQa() {
      if (disposed) return;
      applyLowQualityMode();
      render();
    },

    loseContextForQa() {
      if (disposed) return false;
      const extension = renderer
        .getContext()
        .getExtension("WEBGL_lose_context");
      if (!extension) return false;
      extension.loseContext();
      return true;
    },

    dispose() {
      if (disposed) return;
      disposed = true;
      stopLoop();
      motionQuery?.removeEventListener?.("change", handleMotionChange);
      disposeObject(scene);
      renderer.dispose();
    },
  };
}
