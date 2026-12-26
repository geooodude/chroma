import { useEffect, useRef, type ReactNode } from 'react'

type MagneticDockProps = {
  children: ReactNode
  label: string
}

export function MagneticDock({ children, label }: MagneticDockProps) {
  const root = useRef<HTMLElement>(null)

  useEffect(() => {
    const node = root.current
    if (!node) return
    const centerActive = () => {
      const active = node.querySelector<HTMLElement>('a.on')
      if (active) node.querySelector('.dock-track')?.scrollTo({ left: active.offsetLeft - node.clientWidth / 2 + active.clientWidth / 2, behavior: 'smooth' })
    }
    const observer = new MutationObserver(centerActive)
    observer.observe(node, { subtree: true, attributes: true, attributeFilter: ['class'] })
    observer.observe(document.body, { attributes: true, attributeFilter: ['class'] })
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    const node = root.current
    if (!node) return
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
    const hover = window.matchMedia('(hover: hover)')
    if (motion.matches || !hover.matches) return

    // purpose: dock labels pull toward the pointer so the nav feels magnetic, not static.
    const links = [...node.querySelectorAll<HTMLElement>('a')]
    const state = links.map(() => ({ x: 0, y: 0, tx: 0, ty: 0 }))
    let frame = 0
    let px = -9999
    let py = -9999

    const tick = () => {
      let moving = false
      links.forEach((link, index) => {
        const item = state[index]
        item.x += (item.tx - item.x) * 0.2
        item.y += (item.ty - item.y) * 0.2
        link.style.setProperty('--mx', `${item.x.toFixed(2)}px`)
        link.style.setProperty('--my', `${item.y.toFixed(2)}px`)
        if (Math.abs(item.tx - item.x) > 0.04 || Math.abs(item.ty - item.y) > 0.04) {
          moving = true
        }
      })
      frame = moving ? requestAnimationFrame(tick) : 0
    }

    const aim = () => {
      links.forEach((link, index) => {
        const box = link.getBoundingClientRect()
        const cx = box.left + box.width / 2
        const cy = box.top + box.height / 2
        const dx = px - cx
        const dy = py - cy
        const dist = Math.hypot(dx, dy)
        const pull = Math.max(0, 1 - dist / 110)
        state[index].tx = dx * pull * 0.28
        state[index].ty = dy * pull * 0.22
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
    node.addEventListener('pointerleave', onLeave)
    return () => {
      window.removeEventListener('pointermove', onMove)
      node.removeEventListener('pointerleave', onLeave)
      if (frame) cancelAnimationFrame(frame)
    }
  }, [])

  return (
    <nav className="dock" aria-label={label} ref={root}>
      <div className="dock-track">{children}</div>
    </nav>
  )
}
