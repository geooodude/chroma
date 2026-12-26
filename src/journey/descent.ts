import { mixCamera, type Camera } from '../organism/camera'

export const SIGNATURE_EASE = 'cubic-bezier(0.22, 1, 0.36, 1)'
export const LENIS_DURATION = 0.62
export const SNAP_DURATION = 0.16
export const SNAP_PROXIMITY = 0.22
export const SNAP_VELOCITY = 0.16
export const WARP_PEAK = 0.22

export type MaterialStop = {
  top: number
  holdUntil: number
  chrome: number
  warp: number
  tint: [number, number, number]
  flow: number
  invert?: number
  camera: Camera
}

export type MaterialSample = {
  chrome: number
  warp: number
  tint: [number, number, number]
  flow: number
  invert: number
  zoom: number
  camX: number
  camY: number
}

export type SectionMetric = {
  top: number
  height: number
  chrome: number
  warp: number
  tint: [number, number, number]
  flow: number
  invert?: number
  camera: Camera
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value))
}

function smoothstep(t: number) {
  const u = clamp(t, 0, 1)
  return u * u * (3 - 2 * u)
}

function mix(from: number, to: number, t: number) {
  return from + (to - from) * smoothstep(t)
}

function sampleStop(stop: MaterialStop): MaterialSample {
  return {
    chrome: stop.chrome,
    warp: stop.warp,
    tint: stop.tint,
    flow: stop.flow,
    invert: stop.invert ?? 0,
    zoom: stop.camera.zoom,
    camX: stop.camera.x,
    camY: stop.camera.y,
  }
}

export function sectionTops(sections: { top: number }[], maxScroll: number): number[] {
  const points = sections.map((section) => clamp(Math.round(section.top), 0, maxScroll))
  return [...new Set(points)].sort((a, b) => a - b)
}

export function nearestSnap(
  tops: number[],
  y: number,
  viewport: number,
  proximity = SNAP_PROXIMITY,
): number | null {
  if (tops.length === 0) return null
  const limit = Math.max(viewport, 1) * proximity
  let best: number | null = null
  let dist = Number.POSITIVE_INFINITY
  for (const top of tops) {
    const next = Math.abs(top - y)
    if (next < dist) {
      dist = next
      best = top
    }
  }
  if (best === null || dist > limit) return null
  return best
}

export function collectMaterialStops(sections: SectionMetric[], viewport: number): MaterialStop[] {
  return sections.map((section, index) => {
    const overflow = Math.max(0, section.height - viewport)
    const nextTop = sections[index + 1]?.top ?? section.top + overflow
    return {
      top: section.top,
      holdUntil: Math.min(section.top + overflow, nextTop),
      chrome: section.chrome,
      warp: section.warp,
      tint: section.tint,
      flow: section.flow,
      invert: section.invert ?? 0,
      camera: section.camera,
    }
  })
}

export function materialAtScroll(stops: MaterialStop[], scrollY: number): MaterialSample {
  if (stops.length === 0) {
    return { chrome: 0.82, warp: 0.5, tint: [0.92, 0.95, 1.05], flow: 1, invert: 0, zoom: 1, camX: 0, camY: 0 }
  }
  if (scrollY <= stops[0].top) return sampleStop(stops[0])

  for (let i = 0; i < stops.length; i += 1) {
    const stop = stops[i]
    const next = stops[i + 1]
    if (scrollY <= stop.holdUntil) return sampleStop(stop)
    if (!next) return sampleStop(stop)
    if (scrollY >= next.top) continue
    const span = next.top - stop.holdUntil
    const t = span <= 0 ? 1 : (scrollY - stop.holdUntil) / span
    const camera = mixCamera(stop.camera, next.camera, t)
    return {
      chrome: mix(stop.chrome, next.chrome, t),
      warp: mix(stop.warp, next.warp, t),
      tint: [
        mix(stop.tint[0], next.tint[0], t),
        mix(stop.tint[1], next.tint[1], t),
        mix(stop.tint[2], next.tint[2], t),
      ],
      flow: mix(stop.flow, next.flow, t),
      invert: mix(stop.invert ?? 0, next.invert ?? 0, t),
      zoom: camera.zoom,
      camX: camera.x,
      camY: camera.y,
    }
  }

  return sampleStop(stops[stops.length - 1])
}

export function velocityWarp(velocity: number, peak = WARP_PEAK): number {
  const speed = Math.abs(velocity)
  if (speed < 0.001) return 0
  return peak * (1 - Math.exp(-speed * 0.18))
}

function bezierCoord(t: number, a: number, b: number) {
  const u = 1 - t
  return 3 * u * u * t * a + 3 * u * t * t * b + t * t * t
}

function bezierSlope(t: number, a: number, b: number) {
  const u = 1 - t
  return 3 * u * u * a + 6 * u * t * (b - a) + 3 * t * t * (1 - b)
}

export function signatureEase(t: number): number {
  const x = clamp(t, 0, 1)
  if (x === 0 || x === 1) return x
  let guess = x
  for (let i = 0; i < 8; i += 1) {
    const current = bezierCoord(guess, 0.22, 0.36) - x
    const slope = bezierSlope(guess, 0.22, 0.36)
    if (Math.abs(current) < 1e-6 || Math.abs(slope) < 1e-6) break
    guess = clamp(guess - current / slope, 0, 1)
  }
  return bezierCoord(guess, 1, 1)
}

export function prefersReducedMotion() {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

export function maxScroll() {
  return Math.max(document.documentElement.scrollHeight - window.innerHeight, 0)
}
