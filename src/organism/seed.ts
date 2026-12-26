const KEY = 'geo-visit-seed'

export type SeedStore = {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
}

export function visitSeed(
  store: SeedStore | null = typeof sessionStorage === 'undefined'
    ? null
    : sessionStorage,
  random: () => number = Math.random,
): number {
  if (store) {
    const existing = store.getItem(KEY)
    if (existing !== null) {
      const parsed = Number(existing)
      if (Number.isFinite(parsed)) return parsed
    }
  }

  const seed = random() * 10
  store?.setItem(KEY, String(seed))
  return seed
}

export function formatSeed(seed: number): string {
  return `0x${Math.floor(seed * 6553)
    .toString(16)
    .padStart(4, '0')}`
}
