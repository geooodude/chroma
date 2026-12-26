export type FieldMaterial = {
  chrome: number
  warp: number
  warpBoost: number
  tint: [number, number, number]
  flow: number
  biome: string
  zoom: number
  camX: number
  camY: number
  textmode: number
  invert: number
  entered: boolean
  dragReadyAt: number
}

export const fieldMaterial: FieldMaterial = {
  chrome: 0.82,
  warp: 0.5,
  warpBoost: 0,
  tint: [0.92, 0.95, 1.05],
  flow: 1,
  biome: 'intro',
  zoom: 1,
  camX: 0,
  camY: 0,
  textmode: 0,
  invert: 0,
  entered: false,
  dragReadyAt: 0,
}
