import { useEffect, useRef } from 'react'

const TICKS = 36

function tickWidth(distance: number) {
  if (distance < 0.55) return 18
  if (distance < 1.6) return 13
  if (distance < 3.2) return 9
  return 6
}

export function TickRail() {
  const rail = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const node = rail.current
    if (!node) return
    const ticks = [...node.querySelectorAll<HTMLElement>('i')]

    const sync = () => {
      const max = Math.max(document.documentElement.scrollHeight - window.innerHeight, 1)
      const active = (window.scrollY / max) * (TICKS - 1)
      ticks.forEach((tick, index) => {
        const distance = Math.abs(index - active)
        tick.style.width = `${tickWidth(distance)}px`
        tick.style.opacity = distance < 0.55 ? '1' : distance < 3.2 ? '0.72' : '0.42'
      })
    }

    sync()
    window.addEventListener('scroll', sync, { passive: true })
    window.addEventListener('resize', sync)
    return () => {
      window.removeEventListener('scroll', sync)
      window.removeEventListener('resize', sync)
    }
  }, [])

  const jump = (index: number) => {
    const sections = [...document.querySelectorAll<HTMLElement>('[data-biome]')]
    if (!sections.length) return
    const frac = index / (TICKS - 1)
    const nearest = sections.reduce((best, section) => {
      const max = Math.max(document.documentElement.scrollHeight - window.innerHeight, 1)
      return Math.abs(section.offsetTop / max - frac) < Math.abs(best.offsetTop / max - frac)
        ? section
        : best
    })
    const id = nearest.dataset.biome
    if (id) window.location.hash = id
  }

  return (
    <div className="tick-rail" ref={rail} role="navigation" aria-label="sections">
      {Array.from({ length: TICKS }, (_, index) => (
        <button
          type="button"
          key={index}
          aria-label={`jump to section ${index + 1}`}
          onClick={() => jump(index)}
        >
          <i />
        </button>
      ))}
    </div>
  )
}
