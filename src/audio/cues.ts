export function pitchFromVelocity(velocity: number): number {
  const speed = Math.min(Math.abs(velocity), 240)
  return 420 + speed * 2.4
}

export function canEmit(state: {
  unlocked: boolean
  muted: boolean
  reduced: boolean
}): boolean {
  return state.unlocked && !state.muted && !state.reduced
}

export const TICK_DURATION = 0.072
export const THOCK_DURATION = 0.09
export const CHIME_DURATION = 0.28
