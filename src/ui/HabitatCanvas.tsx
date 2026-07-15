import { useEffect, useRef, useState } from 'react'
import {
  createHabitatScene,
  type HabitatActivity,
  type HabitatAssetStatus,
  type HabitatSceneController,
  type ResourceLevel,
} from '../game/habitatScene'

export type HabitatCanvasProps = {
  population: number
  foodLevel: ResourceLevel
  waterLevel: ResourceLevel
  spaceLevel: ResourceLevel
  activity?: HabitatActivity
  className?: string
  onAssetStatus?: (status: HabitatAssetStatus) => void
}

const hostStyle = {
  position: 'relative',
  width: '100%',
  minHeight: '300px',
  overflow: 'hidden',
  borderRadius: 'inherit',
  background: '#c7e5eb',
} as const

const canvasStyle = {
  display: 'block',
  width: '100%',
  height: '100%',
  minHeight: '300px',
} as const

const statusStyle = {
  position: 'absolute',
  left: '12px',
  bottom: '12px',
  maxWidth: 'min(90%, 430px)',
  padding: '8px 12px',
  borderRadius: '10px',
  color: '#183329',
  background: 'rgba(249, 252, 244, 0.94)',
  boxShadow: '0 2px 12px rgba(30, 62, 49, 0.16)',
  fontSize: '0.875rem',
  fontWeight: 650,
  lineHeight: 1.35,
  pointerEvents: 'none',
} as const

const rendererFallbackStyle = {
  display: 'grid',
  minHeight: '300px',
  placeItems: 'center',
  padding: '28px',
  color: '#183329',
  background:
    'linear-gradient(180deg, #c7e5eb 0 52%, #78a95c 52% 100%)',
  textAlign: 'center',
} as const

export function HabitatCanvas({
  population,
  foodLevel,
  waterLevel,
  spaceLevel,
  activity = 'idle',
  className,
  onAssetStatus,
}: HabitatCanvasProps) {
  const hostRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const controllerRef = useRef<HabitatSceneController | null>(null)
  const statusCallbackRef = useRef(onAssetStatus)
  const [assetStatus, setAssetStatus] =
    useState<HabitatAssetStatus>('loading')
  const [rendererFailed, setRendererFailed] = useState(false)

  useEffect(() => {
    statusCallbackRef.current = onAssetStatus
  }, [onAssetStatus])

  useEffect(() => {
    const host = hostRef.current
    const canvas = canvasRef.current
    if (!host || !canvas) return

    let observer: ResizeObserver | null = null
    let resizeFrame = 0
    let lastWidth = -1
    let lastHeight = -1
    let removeWindowResize: () => void = () => {}
    let removeContextListener: () => void = () => {}
    let active = true

    const reportStatus = (status: HabitatAssetStatus) => {
      if (!active) return
      setAssetStatus(status)
      statusCallbackRef.current?.(status)
    }

    try {
      reportStatus('loading')
      const controller = createHabitatScene({
        canvas,
        population,
        foodLevel,
        waterLevel,
        spaceLevel,
        activity,
        onAssetStatus: reportStatus,
      })
      controllerRef.current = controller

      const handleContextLost = (event: Event) => {
        event.preventDefault()
        controller.dispose()
        controllerRef.current = null
        setRendererFailed(true)
        reportStatus('fallback')
      }
      canvas.addEventListener('webglcontextlost', handleContextLost)
      removeContextListener = () =>
        canvas.removeEventListener('webglcontextlost', handleContextLost)

      const resize = () => {
        const bounds = host.getBoundingClientRect()
        const width = Math.max(1, Math.round(bounds.width))
        const height = Math.max(1, Math.round(bounds.height))
        if (width === lastWidth && height === lastHeight) return

        lastWidth = width
        lastHeight = height
        controller.resize(width, height)
      }

      const scheduleResize = () => {
        if (resizeFrame) window.cancelAnimationFrame(resizeFrame)
        resizeFrame = window.requestAnimationFrame(() => {
          resizeFrame = 0
          resize()
        })
      }

      resize()
      if (typeof ResizeObserver === 'undefined') {
        window.addEventListener('resize', scheduleResize)
        removeWindowResize = () =>
          window.removeEventListener('resize', scheduleResize)
      } else {
        observer = new ResizeObserver(scheduleResize)
        observer.observe(host)
      }
    } catch (error) {
      console.warn('The 3D habitat could not start.', error)
      controllerRef.current?.dispose()
      controllerRef.current = null
      setRendererFailed(true)
      reportStatus('fallback')
    }

    return () => {
      active = false
      if (resizeFrame) window.cancelAnimationFrame(resizeFrame)
      observer?.disconnect()
      removeWindowResize()
      removeContextListener()
      controllerRef.current?.dispose()
      controllerRef.current = null
    }
    // The controller receives live values through the update effect below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    controllerRef.current?.update({
      population,
      foodLevel,
      waterLevel,
      spaceLevel,
      activity,
    })
  }, [population, foodLevel, waterLevel, spaceLevel, activity])

  const fallbackMessage = rendererFailed
    ? 'This device could not start the 3D habitat. Use the population numbers and graph to continue the investigation.'
    : 'Animated deer are unavailable, so the habitat is using simple deer markers. Population numbers remain accurate.'
  const displayedPopulation = Number.isFinite(population)
    ? Math.max(0, population)
    : 0

  return (
    <div ref={hostRef} className={className} style={hostStyle}>
      {rendererFailed ? (
        <div style={rendererFallbackStyle}>
          <div role="img" aria-label="Simple fenced meadow" />
          <p role="status" style={{ maxWidth: '38rem', margin: 0, fontWeight: 700 }}>
            {fallbackMessage}
          </p>
        </div>
      ) : (
        <canvas
          ref={canvasRef}
          role="img"
          aria-label={`Three-dimensional fenced habitat showing about one deer model for every five of the ${displayedPopulation} deer in the simulation.`}
          style={canvasStyle}
        />
      )}

      {assetStatus !== 'ready' && !rendererFailed ? (
        <div role="status" aria-live="polite" style={statusStyle}>
          {assetStatus === 'loading'
            ? 'Loading the animated deer habitat…'
            : fallbackMessage}
        </div>
      ) : null}
    </div>
  )
}
