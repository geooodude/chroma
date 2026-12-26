export type BiomeId =
  | 'intro'
  | 'work'
  | 'credentials'
  | 'experiments'
  | 'about'
  | 'contact'

export type Specimen = {
  id: string
  biome: BiomeId
  name: string
  year: string
  copy: string
  slots: string[]
}

export type Experiment = {
  name: string
  href: string
}

export const biomes: {
  id: BiomeId
  label: string
  chrome: number
  warp: number
  tint: [number, number, number]
  flow: number
  invert?: number
  camera: { zoom: number; x: number; y: number }
}[] = [
  { id: 'intro', label: 'intro', chrome: 0.82, warp: 0.5, tint: [0.92, 0.95, 1.05], flow: 1, camera: { zoom: 1, x: 0, y: 0 } },
  { id: 'work', label: 'highlights', chrome: 0.78, warp: 0.8, tint: [0.96, 0.99, 1.04], flow: 1.2, camera: { zoom: 1.38, x: 0.46, y: -0.28 } },
  { id: 'about', label: 'about', chrome: 0.68, warp: 0.9, tint: [1.08, 0.52, 1.75], flow: 0.95, camera: { zoom: 1.92, x: -0.34, y: -0.42 } },
  { id: 'credentials', label: 'credentials', chrome: 1, warp: 0.18, tint: [0.82, 0.92, 1.18], flow: 0.55, camera: { zoom: 1.62, x: -0.52, y: 0.24 } },
  { id: 'experiments', label: 'experiments', chrome: 0.9, warp: 1.35, tint: [0.66, 1.3, 0.6], flow: 1.8, camera: { zoom: 1.78, x: 0.22, y: 0.5 } },
  { id: 'contact', label: 'contact', chrome: 0.95, warp: 0.42, tint: [1.12, 1.02, 0.92], flow: 0.85, camera: { zoom: 2.12, x: 0.54, y: 0.16 } },
]

export const specimens: Specimen[] = [
  {
    id: 'specimen_01',
    biome: 'credentials',
    name: 'salvo',
    year: 'freelance · in progress',
    copy: 'offline-first progressive web app for immigrant families, built from a written threat model. data stays on device; the server only sees short-lived anonymized records.',
    slots: ['React', 'TypeScript', 'Vite', 'WebCrypto'],
  },
  {
    id: 'escape-fractals',
    biome: 'experiments',
    name: 'escape fractals',
    year: 'prototype',
    copy: 'the field this site grew from. escape-time terrain, domain-warped, now reflecting a chrome studio.',
    slots: ['WebGL', 'GLSL', 'textmode.js'],
  },
  {
    id: 'specimen_02',
    biome: 'credentials',
    name: 'worth rises',
    year: '2026',
    copy: 'open-source platform making prison calls free in new york state prisons. an estimated $13M a year back to families.',
    slots: ['React', 'TypeScript'],
  },
  {
    id: 'specimen_03',
    biome: 'credentials',
    name: 'amazon',
    year: '2022–2024',
    copy: 'front-end engineer, seattle. release deployment from 3 days to 0.25. sagemaker studio launched in 2 continents and 4 countries.',
    slots: ['React', 'TypeScript', 'GraphQL', 'AWS'],
  },
  {
    id: 'specimen_04',
    biome: 'credentials',
    name: 'microsoft',
    year: '2020',
    copy: 'digital-literacy lessons for people the industry usually designs past.',
    slots: ['React', 'Redux'],
  },
  {
    id: 'specimen_05',
    biome: 'credentials',
    name: 'tutoring',
    year: '2021–now',
    copy: 'ap computer science through advanced data structures. teaching is a rendering problem: make the invisible structure visible.',
    slots: ['HTML', 'CSS', 'JavaScript', 'React'],
  },
]

export const experiments: Experiment[] = [
  { name: 'escape fractals', href: '#experiments' },
  { name: 'chrome organism', href: '#intro' },
  { name: 'textmode decay', href: '#experiments' },
  { name: 'reaction diffusion skin', href: '#experiments' },
  { name: 'salvo', href: '#specimen_01' },
  { name: 'worth rises', href: '#specimen_02' },
  { name: 'sagemaker studio', href: '#specimen_03' },
  { name: 'digital literacy lessons', href: '#specimen_04' },
]
