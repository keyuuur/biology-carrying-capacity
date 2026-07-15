import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { clone as cloneSkeleton } from 'three/examples/jsm/utils/SkeletonUtils.js'

export type ResourceLevel = 'low' | 'medium' | 'high'
export type HabitatActivity = 'idle' | 'walk' | 'eat'
export type HabitatAssetStatus = 'loading' | 'ready' | 'fallback'

export type HabitatSceneState = {
  population: number
  foodLevel: ResourceLevel
  waterLevel: ResourceLevel
  spaceLevel: ResourceLevel
  activity: HabitatActivity
}

export type HabitatSceneOptions = HabitatSceneState & {
  canvas: HTMLCanvasElement
  onAssetStatus?: (status: HabitatAssetStatus) => void
}

export type HabitatSceneController = {
  update: (state: Partial<HabitatSceneState>) => void
  resize: (width: number, height: number) => void
  dispose: () => void
}

type DeerVisual = {
  container: THREE.Group
  root: THREE.Object3D
  mixer?: THREE.AnimationMixer
  currentAction?: THREE.AnimationAction
}

type DepartingDeer = {
  visual: DeerVisual
  start: THREE.Vector3
  destination: THREE.Vector3
  elapsed: number
  duration: number
}

const DEER_ASSET_URL = '/assets/animals/deer/Deer.gltf'
const DEER_PER_MODEL = 5
const MAX_DEER_MODELS = 8
const REQUIRED_CLIPS = ['Idle', 'Walk', 'Eating'] as const
const BASE_CAMERA_FOV = 34
const BASE_CAMERA_ASPECT = 1.35
const DEPARTURE_EDGE_X = 9.4

const RESOURCE_SCALE: Record<ResourceLevel, number> = {
  low: 0.72,
  medium: 0.9,
  high: 1.08,
}

const FOOD_TUFT_COUNTS: Record<ResourceLevel, number> = {
  low: 5,
  medium: 10,
  high: 16,
}

const DEER_SLOTS = [
  { x: -1.9, z: -0.7, rotation: 0.65 },
  { x: 0.1, z: 1.35, rotation: -1.35 },
  { x: 2.15, z: -1.05, rotation: 2.45 },
  { x: -0.4, z: -2.3, rotation: 0.25 },
  { x: 3.55, z: 1.5, rotation: -2.5 },
  { x: -3.4, z: 1.55, rotation: 1.15 },
  { x: 1.75, z: 2.7, rotation: -0.75 },
  { x: -2.5, z: -2.65, rotation: 2.9 },
] as const

function sanitizePopulation(population: number) {
  return Number.isFinite(population) ? Math.max(0, population) : 0
}

function makeMaterial(
  color: THREE.ColorRepresentation,
  options: Partial<THREE.MeshStandardMaterialParameters> = {},
) {
  return new THREE.MeshStandardMaterial({
    color,
    flatShading: true,
    roughness: 0.92,
    ...options,
  })
}

function makeGround() {
  const ground = new THREE.Mesh(
    new THREE.BoxGeometry(15, 0.35, 10.5),
    makeMaterial(0x78a95c),
  )
  ground.name = 'Habitat ground'
  ground.position.y = -0.22
  ground.receiveShadow = true
  return ground
}

function makeFence() {
  const fence = new THREE.Group()
  fence.name = 'Habitat fence'

  const wood = makeMaterial(0x91663f)
  const postGeometry = new THREE.CylinderGeometry(0.11, 0.14, 1.3, 6)
  const railGeometry = new THREE.BoxGeometry(1, 0.11, 0.1)
  const width = 15
  const depth = 10.5

  const addPost = (x: number, z: number) => {
    const post = new THREE.Mesh(postGeometry, wood)
    post.position.set(x, 0.45, z)
    post.castShadow = true
    fence.add(post)
  }

  for (let x = -width / 2; x <= width / 2 + 0.01; x += 1.5) {
    addPost(x, -depth / 2)
    addPost(x, depth / 2)
  }

  for (let z = -depth / 2 + 1.5; z < depth / 2; z += 1.5) {
    addPost(-width / 2, z)
    addPost(width / 2, z)
  }

  const addRail = (
    x: number,
    y: number,
    z: number,
    length: number,
    rotate: boolean,
  ) => {
    const rail = new THREE.Mesh(railGeometry, wood)
    rail.scale.x = length
    rail.position.set(x, y, z)
    if (rotate) rail.rotation.y = Math.PI / 2
    rail.castShadow = true
    fence.add(rail)
  }

  for (const y of [0.34, 0.86]) {
    addRail(0, y, -depth / 2, width, false)
    addRail(0, y, depth / 2, width, false)
    addRail(-width / 2, y, 0, depth, true)
    addRail(width / 2, y, 0, depth, true)
  }

  return fence
}

function makeFoodPatch() {
  const patch = new THREE.Group()
  patch.name = 'Food resource patch'

  const stemMaterial = makeMaterial(0x3e7f3c)
  const seedMaterial = makeMaterial(0xd9bd62)
  const positions = [
    [-4.6, -2.9],
    [-4.15, -2.55],
    [-3.75, -3.05],
    [-4.9, -2.25],
    [-3.55, -2.25],
    [-4.35, -1.85],
    [-5.15, -1.65],
    [-3.25, -1.55],
    [-4.75, -1.1],
    [-3.8, -0.95],
    [-5.25, -0.65],
    [-3.1, -0.45],
    [-4.25, -0.2],
    [-5.35, 0.05],
    [-3.45, 0.35],
    [-4.65, 0.55],
  ] as const

  positions.forEach(([x, z], index) => {
    const tuft = new THREE.Group()
    tuft.name = `Food tuft ${index + 1}`
    tuft.position.set(x, 0, z)
    tuft.rotation.y = (index * 1.7) % Math.PI

    for (const offset of [-0.11, 0, 0.11]) {
      const stem = new THREE.Mesh(
        new THREE.ConeGeometry(0.07, 0.54 + (index % 3) * 0.08, 5),
        stemMaterial,
      )
      stem.position.set(offset, 0.27, Math.abs(offset) * 0.25)
      stem.rotation.z = -offset * 1.6
      tuft.add(stem)
    }

    if (index % 3 === 0) {
      const seed = new THREE.Mesh(
        new THREE.SphereGeometry(0.1, 6, 4),
        seedMaterial,
      )
      seed.position.set(0, 0.6, 0)
      tuft.add(seed)
    }

    patch.add(tuft)
  })

  return patch
}

function makeWaterPatch() {
  const water = new THREE.Group()
  water.name = 'Water resource patch'
  water.position.set(4.55, 0, -2.7)

  const bank = new THREE.Mesh(
    new THREE.CylinderGeometry(1.52, 1.66, 0.16, 20),
    makeMaterial(0xb69365),
  )
  bank.position.y = -0.05
  bank.scale.z = 0.7
  bank.receiveShadow = true
  water.add(bank)

  const pond = new THREE.Mesh(
    new THREE.CircleGeometry(1.42, 24),
    makeMaterial(0x4f9fc4, {
      metalness: 0.05,
      roughness: 0.28,
      transparent: true,
      opacity: 0.9,
    }),
  )
  pond.name = 'Water surface'
  pond.rotation.x = -Math.PI / 2
  pond.position.y = 0.045
  pond.scale.y = 0.7
  water.add(pond)

  const reeds = makeMaterial(0x728d43)
  for (const [x, z, height] of [
    [-1.15, -0.25, 0.62],
    [-1, 0.38, 0.8],
    [1.1, 0.22, 0.66],
    [0.95, -0.4, 0.74],
  ] as const) {
    const reed = new THREE.Mesh(
      new THREE.CylinderGeometry(0.025, 0.04, height, 5),
      reeds,
    )
    reed.position.set(x, height / 2, z)
    water.add(reed)
  }

  return water
}

function makeHabitatDetails() {
  const details = new THREE.Group()
  details.name = 'Meadow details'

  const stoneMaterial = makeMaterial(0x8a9589)
  for (const [x, z, scale] of [
    [-5.7, 3.5, 0.55],
    [5.35, 3.4, 0.7],
    [0.4, 4.2, 0.45],
  ] as const) {
    const stone = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.55, 0),
      stoneMaterial,
    )
    stone.position.set(x, 0.2 * scale, z)
    stone.scale.set(scale * 1.25, scale * 0.6, scale)
    stone.rotation.set(0, x * 0.2, z * 0.1)
    stone.castShadow = true
    stone.receiveShadow = true
    details.add(stone)
  }

  return details
}

function makeFallbackDeer() {
  const deer = new THREE.Group()
  deer.name = 'Simple deer marker'

  const coat = makeMaterial(0x9b5f35)
  const dark = makeMaterial(0x5b3927)
  const cream = makeMaterial(0xe2c9a2)

  const body = new THREE.Mesh(new THREE.SphereGeometry(0.55, 8, 6), coat)
  body.scale.set(1.25, 0.72, 0.62)
  body.position.y = 0.88
  body.castShadow = true
  deer.add(body)

  const neck = new THREE.Mesh(
    new THREE.CylinderGeometry(0.17, 0.24, 0.72, 6),
    coat,
  )
  neck.position.set(0.48, 1.25, 0)
  neck.rotation.z = -0.42
  neck.castShadow = true
  deer.add(neck)

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.3, 7, 5), coat)
  head.scale.set(1.08, 0.72, 0.72)
  head.position.set(0.7, 1.58, 0)
  head.castShadow = true
  deer.add(head)

  const muzzle = new THREE.Mesh(new THREE.SphereGeometry(0.16, 6, 4), cream)
  muzzle.scale.set(1.2, 0.65, 0.7)
  muzzle.position.set(0.95, 1.52, 0)
  deer.add(muzzle)

  for (const z of [-0.21, 0.21]) {
    for (const x of [-0.38, 0.38]) {
      const leg = new THREE.Mesh(
        new THREE.CylinderGeometry(0.055, 0.07, 0.72, 5),
        dark,
      )
      leg.position.set(x, 0.42, z)
      leg.castShadow = true
      deer.add(leg)
    }
  }

  for (const z of [-0.2, 0.2]) {
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.34, 5), coat)
    ear.position.set(0.61, 1.88, z)
    ear.rotation.x = z > 0 ? -0.25 : 0.25
    deer.add(ear)
  }

  deer.scale.setScalar(0.9)
  return deer
}

function disposeObject(
  root: THREE.Object3D,
  geometries = new Set<THREE.BufferGeometry>(),
  materials = new Set<THREE.Material>(),
  textures = new Set<THREE.Texture>(),
) {
  root.traverse((object) => {
    if (!(object instanceof THREE.Mesh)) return

    if (!geometries.has(object.geometry)) {
      geometries.add(object.geometry)
      object.geometry.dispose()
    }

    const objectMaterials = Array.isArray(object.material)
      ? object.material
      : [object.material]

    objectMaterials.forEach((material) => {
      if (materials.has(material)) return
      materials.add(material)

      Object.values(material).forEach((value) => {
        if (value instanceof THREE.Texture && !textures.has(value)) {
          textures.add(value)
          value.dispose()
        }
      })

      material.dispose()
    })
  })
}

export function createHabitatScene(
  options: HabitatSceneOptions,
): HabitatSceneController {
  const { canvas, onAssetStatus } = options
  let state: HabitatSceneState = {
    population: sanitizePopulation(options.population),
    foodLevel: options.foodLevel,
    waterLevel: options.waterLevel,
    spaceLevel: options.spaceLevel,
    activity: options.activity,
  }
  let disposed = false
  let animationFrame = 0
  let reducedMotion = false
  let deerSource: THREE.Object3D | null = null
  let deerScale = 1
  let deerGroundOffset = 0
  let clips = new Map<string, THREE.AnimationClip>()
  let usingFallbackDeer = false
  const deerVisuals: DeerVisual[] = []
  const departingDeer: DepartingDeer[] = []

  onAssetStatus?.('loading')

  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: false,
    powerPreference: 'high-performance',
  })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75))
  renderer.outputColorSpace = THREE.SRGBColorSpace
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.04
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFShadowMap

  const scene = new THREE.Scene()
  scene.background = new THREE.Color(0xc7e5eb)
  scene.fog = new THREE.Fog(0xc7e5eb, 17, 31)

  const camera = new THREE.PerspectiveCamera(BASE_CAMERA_FOV, 1, 0.1, 80)
  camera.position.set(12, 10.5, 15)
  camera.lookAt(0, 0.55, 0)

  const hemisphereLight = new THREE.HemisphereLight(0xeaf8ff, 0x50613c, 2.4)
  scene.add(hemisphereLight)

  const sun = new THREE.DirectionalLight(0xfff1d2, 3.2)
  sun.position.set(-7, 12, 8)
  sun.castShadow = true
  sun.shadow.mapSize.set(1024, 1024)
  sun.shadow.camera.left = -10
  sun.shadow.camera.right = 10
  sun.shadow.camera.top = 9
  sun.shadow.camera.bottom = -9
  sun.shadow.camera.near = 1
  sun.shadow.camera.far = 30
  scene.add(sun)

  const ground = makeGround()
  const fence = makeFence()
  const foodPatch = makeFoodPatch()
  const waterPatch = makeWaterPatch()
  const habitatDetails = makeHabitatDetails()
  const deerGroup = new THREE.Group()
  deerGroup.name = 'Visible deer population'
  scene.add(ground, fence, foodPatch, waterPatch, habitatDetails, deerGroup)

  const timer = new THREE.Timer()
  timer.connect(document)
  const motionQuery = window.matchMedia?.('(prefers-reduced-motion: reduce)')

  const cleanUpDeerVisual = (visual: DeerVisual) => {
    visual.mixer?.stopAllAction()
    visual.mixer?.uncacheRoot(visual.root)
    deerGroup.remove(visual.container)
    if (!visual.mixer) disposeObject(visual.container)
  }

  const finishDeparturesImmediately = () => {
    while (departingDeer.length > 0) {
      const departure = departingDeer.pop()
      if (departure) cleanUpDeerVisual(departure.visual)
    }
  }

  const render = () => {
    if (!disposed) renderer.render(scene, camera)
  }

  const stopAnimationLoop = () => {
    if (!animationFrame) return
    window.cancelAnimationFrame(animationFrame)
    animationFrame = 0
  }

  const animate = (timestamp: number) => {
    if (disposed || reducedMotion) {
      animationFrame = 0
      return
    }

    timer.update(timestamp)
    const delta = Math.min(timer.getDelta(), 0.05)
    deerVisuals.forEach(({ mixer }) => mixer?.update(delta))
    for (let index = departingDeer.length - 1; index >= 0; index -= 1) {
      const departure = departingDeer[index]
      departure.visual.mixer?.update(delta)
      departure.elapsed += delta
      const progress = THREE.MathUtils.clamp(
        departure.elapsed / departure.duration,
        0,
        1,
      )
      const easedProgress = THREE.MathUtils.smoothstep(progress, 0, 1)
      departure.visual.container.position.lerpVectors(
        departure.start,
        departure.destination,
        easedProgress,
      )

      if (progress >= 1) {
        cleanUpDeerVisual(departure.visual)
        departingDeer.splice(index, 1)
      }
    }
    render()
    animationFrame = window.requestAnimationFrame(animate)
  }

  const startAnimationLoop = () => {
    if (disposed || reducedMotion || animationFrame) return
    timer.reset()
    animationFrame = window.requestAnimationFrame(animate)
  }

  const setReducedMotion = (matches: boolean) => {
    reducedMotion = matches
    deerVisuals.forEach(({ currentAction }) => {
      if (currentAction) currentAction.paused = matches
    })

    if (matches) {
      stopAnimationLoop()
      finishDeparturesImmediately()
      render()
    } else {
      startAnimationLoop()
    }
  }

  const onMotionPreferenceChange = (event: MediaQueryListEvent) => {
    setReducedMotion(event.matches)
  }

  if (motionQuery) {
    reducedMotion = motionQuery.matches
    motionQuery.addEventListener?.('change', onMotionPreferenceChange)
  }

  const setActivityForVisual = (
    visual: DeerVisual,
    clipOverride?: (typeof REQUIRED_CLIPS)[number],
  ) => {
    if (!visual.mixer) return

    const clipName =
      clipOverride ??
      (state.activity === 'walk'
        ? 'Walk'
        : state.activity === 'eat'
          ? 'Eating'
          : 'Idle')
    const clip = clips.get(clipName)
    if (!clip) return

    const nextAction = visual.mixer.clipAction(clip)
    if (nextAction === visual.currentAction) {
      nextAction.paused = reducedMotion
      return
    }

    nextAction.reset().setLoop(THREE.LoopRepeat, Number.POSITIVE_INFINITY)
    nextAction.enabled = true
    nextAction.paused = reducedMotion
    nextAction.play()

    if (visual.currentAction) {
      if (reducedMotion) {
        visual.currentAction.stop()
      } else {
        visual.currentAction.crossFadeTo(nextAction, 0.28, false)
      }
    }

    visual.currentAction = nextAction
    if (reducedMotion) visual.mixer.update(0)
  }

  const makeAnimatedDeer = () => {
    if (!deerSource) return null

    const container = new THREE.Group()
    const root = cloneSkeleton(deerSource)
    root.scale.setScalar(deerScale)
    root.position.y = deerGroundOffset
    root.traverse((object) => {
      if (object instanceof THREE.Mesh) {
        object.castShadow = true
        object.receiveShadow = true
      }
    })
    container.add(root)

    const mixer = new THREE.AnimationMixer(root)
    const visual: DeerVisual = { container, root, mixer }
    setActivityForVisual(visual)
    return visual
  }

  const makeDeerVisual = () => {
    if (!usingFallbackDeer && deerSource) return makeAnimatedDeer()

    const root = makeFallbackDeer()
    const container = new THREE.Group()
    container.add(root)
    return { container, root }
  }

  const desiredDeerCount = () =>
    Math.min(
      MAX_DEER_MODELS,
      Math.ceil(Math.max(0, state.population) / DEER_PER_MODEL),
    )

  const positionDeerVisual = (visual: DeerVisual, index: number) => {
    const slot = DEER_SLOTS[index]
    visual.container.position.set(slot.x, 0, slot.z)
    visual.container.rotation.y = slot.rotation

    if (state.activity === 'eat') {
      visual.container.lookAt(-4.2, 0, -1.5)
    } else if (state.activity === 'walk') {
      visual.container.rotation.y += 0.35
    }
  }

  const beginDeparture = (visual: DeerVisual) => {
    if (reducedMotion) {
      cleanUpDeerVisual(visual)
      return
    }

    const start = visual.container.position.clone()
    const destination = new THREE.Vector3(
      start.x < 0 ? -DEPARTURE_EDGE_X : DEPARTURE_EDGE_X,
      0,
      start.z,
    )
    const distance = start.distanceTo(destination)

    visual.container.lookAt(destination)
    setActivityForVisual(visual, 'Walk')
    departingDeer.push({
      visual,
      start,
      destination,
      elapsed: 0,
      duration: THREE.MathUtils.clamp(distance / 6, 1.1, 1.6),
    })
  }

  const syncDeerVisuals = () => {
    const desired = desiredDeerCount()

    while (deerVisuals.length > desired) {
      const visual = deerVisuals.pop()
      if (!visual) break
      beginDeparture(visual)
    }

    while (deerVisuals.length < desired) {
      const canceledDeparture = departingDeer.pop()
      const visual = canceledDeparture?.visual ?? makeDeerVisual()
      if (!visual) break
      const index = deerVisuals.length
      positionDeerVisual(visual, index)
      deerVisuals.push(visual)
      deerGroup.add(visual.container)
    }

    deerVisuals.forEach((visual, index) => {
      positionDeerVisual(visual, index)
      setActivityForVisual(visual)
    })

    render()
  }

  const syncResources = () => {
    const foodCount = FOOD_TUFT_COUNTS[state.foodLevel]
    foodPatch.children.forEach((tuft, index) => {
      tuft.visible = index < foodCount
    })

    const waterScale = RESOURCE_SCALE[state.waterLevel]
    waterPatch.scale.set(waterScale, 1, waterScale)

    const spaceScale = RESOURCE_SCALE[state.spaceLevel]
    ground.scale.set(spaceScale, 1, spaceScale)
    fence.scale.set(spaceScale, 1, spaceScale)
    habitatDetails.scale.set(spaceScale, 1, spaceScale)

    render()
  }

  const useFallbackDeer = () => {
    usingFallbackDeer = true
    deerVisuals.forEach(cleanUpDeerVisual)
    deerVisuals.length = 0
    finishDeparturesImmediately()
    syncDeerVisuals()
    onAssetStatus?.('fallback')
  }

  syncResources()
  startAnimationLoop()

  new GLTFLoader().load(
    DEER_ASSET_URL,
    (gltf) => {
      if (disposed) {
        disposeObject(gltf.scene)
        return
      }

      const loadedClips = new Map(
        gltf.animations.map((clip) => [clip.name, clip] as const),
      )
      const missingClips = REQUIRED_CLIPS.filter(
        (clipName) => !loadedClips.has(clipName),
      )

      if (missingClips.length > 0) {
        console.warn(
          `Deer asset is missing required animation clips: ${missingClips.join(', ')}`,
        )
        disposeObject(gltf.scene)
        useFallbackDeer()
        return
      }

      gltf.scene.updateMatrixWorld(true)
      const bounds = new THREE.Box3().setFromObject(gltf.scene)
      const size = bounds.getSize(new THREE.Vector3())
      deerScale = size.y > 0 ? 1.45 / size.y : 1
      deerGroundOffset = -bounds.min.y * deerScale
      deerSource = gltf.scene
      clips = loadedClips
      usingFallbackDeer = false
      syncDeerVisuals()
      onAssetStatus?.('ready')
    },
    undefined,
    (error) => {
      if (disposed) return
      console.warn('Animated deer could not be loaded; using simple markers.', error)
      useFallbackDeer()
    },
  )

  return {
    update(nextState) {
      if (disposed) return
      state = {
        ...state,
        ...nextState,
        population:
          nextState.population === undefined
            ? state.population
            : sanitizePopulation(nextState.population),
      }
      syncResources()
      syncDeerVisuals()
    },

    resize(width, height) {
      if (disposed) return
      const safeWidth = Math.max(1, Math.round(width))
      const safeHeight = Math.max(1, Math.round(height))
      camera.aspect = safeWidth / safeHeight
      const narrowScreenFov =
        (2 *
          Math.atan(
            (Math.tan(THREE.MathUtils.degToRad(BASE_CAMERA_FOV / 2)) *
              BASE_CAMERA_ASPECT) /
              camera.aspect,
          ) *
          180) /
        Math.PI
      camera.fov = THREE.MathUtils.clamp(
        narrowScreenFov,
        BASE_CAMERA_FOV,
        63,
      )
      camera.updateProjectionMatrix()
      renderer.setSize(safeWidth, safeHeight, false)
      render()
    },

    dispose() {
      if (disposed) return
      disposed = true
      stopAnimationLoop()
      motionQuery?.removeEventListener?.('change', onMotionPreferenceChange)
      timer.dispose()

      deerVisuals.forEach(({ mixer, root }) => {
        mixer?.stopAllAction()
        mixer?.uncacheRoot(root)
      })
      finishDeparturesImmediately()

      const geometries = new Set<THREE.BufferGeometry>()
      const materials = new Set<THREE.Material>()
      const textures = new Set<THREE.Texture>()
      disposeObject(scene, geometries, materials, textures)
      if (deerSource) {
        disposeObject(deerSource, geometries, materials, textures)
      }
      renderer.dispose()
    },
  }
}
