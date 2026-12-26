import type { BiomeId } from '../data/journey'

export type Camera = {
  zoom: number
  x: number
  y: number
}

export type CameraStop = {
  top: number
  holdUntil: number
  camera: Camera
}

export const INTRO_CAMERA: Camera = { zoom: 1, x: 0, y: 0 }

export function fieldFromClient(
  clientX: number,
  clientY: number,
  width: number,
  height: number,
  camera: Camera = INTRO_CAMERA,
) {
  const m = Math.min(width, height) || 1
  const zoom = Math.max(camera.zoom, 0.001)
  return {
    x: ((clientX * 2 - width) / m) * 1.35 / zoom + camera.x,
    y: (-(clientY * 2 - height) / m) * 1.35 / zoom + camera.y,
  }
}

export function mixCamera(from: Camera, to: Camera, t: number): Camera {
  const u = Math.min(1, Math.max(0, t))
  const s = u * u * (3 - 2 * u)
  return {
    zoom: from.zoom + (to.zoom - from.zoom) * s,
    x: from.x + (to.x - from.x) * s,
    y: from.y + (to.y - from.y) * s,
  }
}

export function cameraAtScroll(stops: CameraStop[], scrollY: number): Camera {
  if (stops.length === 0) return INTRO_CAMERA
  if (scrollY <= stops[0].top) return stops[0].camera

  for (let i = 0; i < stops.length; i += 1) {
    const stop = stops[i]
    const next = stops[i + 1]
    if (scrollY <= stop.holdUntil) return stop.camera
    if (!next) return stop.camera
    if (scrollY >= next.top) continue
    const span = next.top - stop.holdUntil
    const t = span <= 0 ? 1 : (scrollY - stop.holdUntil) / span
    return mixCamera(stop.camera, next.camera, t)
  }

  return stops[stops.length - 1].camera
}

export function cameraForBiome(
  biomes: { id: BiomeId; camera: Camera }[],
  id: BiomeId,
): Camera {
  return biomes.find((biome) => biome.id === id)?.camera ?? INTRO_CAMERA
}
