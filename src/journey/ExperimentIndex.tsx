import { useRef } from 'react'
import { experiments } from '../data/journey'

export function ExperimentIndex() {
  const root = useRef<HTMLElement>(null)

  return (
    <nav
      className="index"
      aria-label="experiment index"
      ref={root}
      onPointerMove={(event) => {
        // purpose: titles lean with pointer speed so the index feels disturbed, not static.
        if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
        if (!(event.target instanceof Element)) return
        const link = event.target.closest('a')
        if (!link || !root.current?.contains(link)) return
        const shift = Math.max(-10, Math.min(10, event.movementX * 0.45))
        link.style.setProperty('--shift', `${shift.toFixed(2)}px`)
      }}
      onPointerLeave={() => {
        root.current?.querySelectorAll('a').forEach((link) => {
          link.style.setProperty('--shift', '0px')
        })
      }}
    >
      {experiments.map((item) => (
        <a href={item.href} key={item.name}>
          {item.name}
        </a>
      ))}
    </nav>
  )
}
