import { useEffect, useRef } from 'react'

const LETTERS = ['g', 'e', 'o'] as const


export function GeoWord({ active = true }: { active?: boolean }) {
  const root = useRef<HTMLHeadingElement>(null)

  useEffect(() => {
    const node = root.current
    if (!node || !active) return
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
    if (motion.matches) return

    // purpose: letters lean away from the cursor so geo reads as a physical object in the field.
    const letters = [...node.querySelectorAll<HTMLElement>('.geo-letter')]
    const state = letters.map(() => ({ x: 0, y: 0, r: 0, tx: 0, ty: 0, tr: 0 }))
    let frame = 0
    let px = -9999
    let py = -9999

    const tick = () => {
      let moving = false
      letters.forEach((letter, index) => {
        const item = state[index]
        item.x += (item.tx - item.x) * 0.16
        item.y += (item.ty - item.y) * 0.16
        item.r += (item.tr - item.r) * 0.16
        letter.style.transform = `translate(${item.x.toFixed(2)}px, ${item.y.toFixed(2)}px) rotate(${item.r.toFixed(2)}deg)`
        if (
          Math.abs(item.tx - item.x) > 0.04 ||
          Math.abs(item.ty - item.y) > 0.04 ||
          Math.abs(item.tr - item.r) > 0.04
        ) {
          moving = true
        }
      })
      frame = moving ? requestAnimationFrame(tick) : 0
    }

    const aim = () => {
      letters.forEach((letter, index) => {
        const box = letter.getBoundingClientRect()
        const cx = box.left + box.width / 2
        const cy = box.top + box.height / 2
        const dx = cx - px
        const dy = cy - py
        const dist = Math.hypot(dx, dy) || 1
        const force = Math.max(0, 1 - dist / 280)
        const push = force * force * 26
        state[index].tx = (dx / dist) * push
        state[index].ty = (dy / dist) * push
        state[index].tr = (dx / dist) * force * 7
      })
      if (!frame) frame = requestAnimationFrame(tick)
    }

    const onMove = (event: PointerEvent) => {
      px = event.clientX
      py = event.clientY
      aim()
    }

    const onLeave = () => {
      px = -9999
      py = -9999
      aim()
    }

    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerleave', onLeave)
    return () => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerleave', onLeave)
      if (frame) cancelAnimationFrame(frame)
    }
  }, [active])

  return (
    <h1 ref={root} aria-label="geo">
      {LETTERS.map((letter) => (
        <span className="geo-letter" key={letter}>
          {letter}
        </span>
      ))}
    </h1>
  )
}
