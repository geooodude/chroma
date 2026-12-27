import { useEffect, useRef } from 'react'

// chrome probe cursor: instant core dot, lagging ring that stretches with
// velocity, blooms over interactive things, compresses on press.
export function Cursor() {
  const rootRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!window.matchMedia('(pointer: fine)').matches) return
    const root = rootRef.current
    if (!root) return
    document.documentElement.classList.add('custom-cursor')

    let x = -100
    let y = -100
    let rx = -100
    let ry = -100
    let down = false
    let hover = false
    let hoverScale = 1
    let pressScale = 1
    let spin = 0
    let spinVel = 0
    let smoothAngle = 0
    let raf = 0
    let last = performance.now()

    const move = (e: PointerEvent) => {
      x = e.clientX
      y = e.clientY
      const t = e.target as Element | null
      hover = Boolean(t?.closest('a, button, [role="button"]')) && !t?.closest('.textmode-toggle')
      root.style.opacity = '1'
    }
    const press = () => {
      down = true
      root.classList.add('down')
    }
    const release = () => {
      down = false
      root.classList.remove('down')
    }
    const leave = () => {
      root.style.opacity = '0'
    }

    const frame = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.05)
      last = now
      const k = 1 - Math.exp(-dt * 26)
      rx += (x - rx) * k
      ry += (y - ry) * k
      const vx = x - rx
      const vy = y - ry
      const speed = Math.hypot(vx, vy)
      if (speed > 1.5) {
        const target = Math.atan2(vy, vx)
        let diff = target - smoothAngle
        while (diff > Math.PI) diff -= Math.PI * 2
        while (diff < -Math.PI) diff += Math.PI * 2
        smoothAngle += diff * (1 - Math.exp(-dt * 18))
      }
      const angle = smoothAngle
      const stretch = 1 + Math.min(speed / 220, 0.55)
      const hs = 1 - Math.exp(-dt * 13)
      hoverScale += ((hover ? 1.9 : 1) - hoverScale) * hs
      pressScale += ((down ? 0.34 : 1) - pressScale) * (1 - Math.exp(-dt * 22))
      const scale = hoverScale * pressScale
      root.style.transform = `translate(${rx}px, ${ry}px)`
      const ring = root.firstElementChild as HTMLElement
      spinVel += ((down ? 16 : 0) - spinVel) * (1 - Math.exp(-dt * 9))
      spin += spinVel * dt
      ring.style.transform = `translate(-50%, -50%) rotate(${angle + spin}rad) scale(${scale * stretch * 0.5}, ${scale / Math.sqrt(stretch) * 0.5})`
      const dot = root.lastElementChild as HTMLElement
      dot.style.transform = `translate(${x - rx - 2}px, ${y - ry - 2}px) scale(${down ? 7 : 1})`
      raf = requestAnimationFrame(frame)
    }
    raf = requestAnimationFrame(frame)

    window.addEventListener('pointermove', move, { passive: true })
    window.addEventListener('pointerdown', press)
    window.addEventListener('pointerup', release)
    document.documentElement.addEventListener('pointerleave', leave)
    return () => {
      cancelAnimationFrame(raf)
      document.documentElement.classList.remove('custom-cursor')
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerdown', press)
      window.removeEventListener('pointerup', release)
      document.documentElement.removeEventListener('pointerleave', leave)
    }
  }, [])

  return (
    <div ref={rootRef} className="cursor" aria-hidden="true">
      <span className="cursor-ring" />
      <span className="cursor-dot" />
    </div>
  )
}
