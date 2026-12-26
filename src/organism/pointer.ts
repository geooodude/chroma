export type PointerState = {
  x: number
  y: number
  tx: number
  ty: number
  vx: number
  vy: number
  energy: number
  hold: number
  pressed: boolean
  ripple: number
  rippleAge: number
  rippleX: number
  rippleY: number
  speed: number
  screenX: number
  screenY: number
}

const TRACK_RATE = 90

export function createPointerState(): PointerState {
  return {
    x: 0,
    y: 0,
    tx: 0,
    ty: 0,
    vx: 0,
    vy: 0,
    energy: 0,
    hold: 0,
    pressed: false,
    ripple: 0,
    rippleAge: 0,
    rippleX: 0,
    rippleY: 0,
    speed: 0,
    screenX: Number.NaN,
    screenY: Number.NaN,
  }
}

export function aimPointer(state: PointerState, x: number, y: number): void {
  state.tx = x
  state.ty = y
}

export function movePointer(state: PointerState, x: number, y: number): void {
  const dx = x - state.tx
  const dy = y - state.ty
  const dist = Math.hypot(dx, dy)
  state.speed = dist
  state.energy = Math.min(0.85, state.energy + dist * 1.6)
  state.tx = x
  state.ty = y
}

export function pressPointer(state: PointerState): void {
  state.pressed = true
}

export function releasePointer(state: PointerState): void {
  if (!state.pressed && state.hold < 0.04) return
  state.pressed = false
  state.ripple = Math.min(0.7, 0.22 + state.hold * 0.38 + state.energy * 0.12)
  state.rippleAge = 0
  state.rippleX = state.x
  state.rippleY = state.y
  state.energy = Math.min(0.62, state.energy + 0.16 + state.hold * 0.18)
}

export function cancelPointer(state: PointerState): void {
  state.pressed = false
}

export function stepPointer(state: PointerState, dt: number): void {
  const step = Math.min(Math.max(dt, 0), 0.05)

  // tight exponential tracking: the dent stays under the cursor, no spring lag
  const k = 1 - Math.exp(-TRACK_RATE * step)
  state.vx = ((state.tx - state.x) * k) / Math.max(step, 0.001)
  state.vy = ((state.ty - state.y) * k) / Math.max(step, 0.001)
  state.x += (state.tx - state.x) * k
  state.y += (state.ty - state.y) * k

  state.energy *= Math.exp(-2.4 * step)
  state.speed *= Math.exp(-10 * step)

  if (state.pressed) {
    state.hold = Math.min(1, state.hold + step * 0.7)
  } else {
    state.hold *= Math.exp(-4.2 * step)
  }

  if (state.ripple > 0.001) {
    state.rippleAge += step
    state.ripple *= Math.exp(-1.5 * step)
  } else {
    state.ripple = 0
  }
}
