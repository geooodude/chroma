import { describe, expect, it } from 'vitest'
import {
  materialAtScroll,
  nearestSnap,
  sectionTops,
  signatureEase,
  velocityWarp,
  type MaterialStop,
} from './descent'

const stops: MaterialStop[] = [
  { top: 0, holdUntil: 0, chrome: 0.78, warp: 0.55, tint: [1, 1, 1], flow: 1, camera: { zoom: 1, x: 0, y: 0 } },
  { top: 800, holdUntil: 1200, chrome: 0.42, warp: 0.72, tint: [1, 1, 1], flow: 1, camera: { zoom: 1.4, x: 0.4, y: -0.2 } },
  { top: 1600, holdUntil: 1600, chrome: 0.92, warp: 0.32, tint: [1, 1, 1], flow: 1, camera: { zoom: 1.8, x: -0.5, y: 0.3 } },
]

describe('hybrid descent math', () => {
  it('uses only section tops as snap points, even when a section is tall', () => {
    expect(sectionTops([{ top: 0 }, { top: 900 }, { top: 2160 }], 2160)).toEqual([0, 900, 2160])
  })

  it('snaps only when settled within 22% of the viewport from a top', () => {
    expect(nearestSnap([0, 900, 1800], 40, 900)).toBe(0)
    expect(nearestSnap([0, 900, 1800], 220, 900)).toBeNull()
    expect(nearestSnap([0, 900, 1800], 860, 900)).toBe(900)
  })

  it('holds credentials material through overflow, then mixes toward the next biome', () => {
    expect(materialAtScroll(stops, 1100).chrome).toBeCloseTo(0.42)
    const mid = materialAtScroll(stops, 1400)
    expect(mid.chrome).toBeGreaterThan(0.42)
    expect(mid.chrome).toBeLessThan(0.92)
    expect(mid.zoom).toBeGreaterThan(1.4)
    expect(mid.zoom).toBeLessThan(1.8)
  })

  it('samples the same material scrolling backward through a membrane', () => {
    expect(materialAtScroll(stops, 1400)).toEqual(materialAtScroll(stops, 1400))
    const back = materialAtScroll(stops, 1000)
    expect(back.chrome).toBeCloseTo(0.42)
  })

  it('peaks velocity warp away from rest and returns to zero at rest', () => {
    expect(velocityWarp(0)).toBe(0)
    expect(velocityWarp(8)).toBeGreaterThan(velocityWarp(1))
    expect(velocityWarp(-8)).toBe(velocityWarp(8))
  })

  it('uses the signature ease endpoints', () => {
    expect(signatureEase(0)).toBeCloseTo(0)
    expect(signatureEase(1)).toBeCloseTo(1)
    expect(signatureEase(0.5)).toBeGreaterThan(0.5)
  })
})
