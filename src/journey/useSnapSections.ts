import { useEffect } from 'react'
import { audio } from '../audio/engine'
import { biomes, type BiomeId } from '../data/journey'
import {
  collectMaterialStops,
  materialAtScroll,
  maxScroll,
  velocityWarp,
  type SectionMetric,
} from './descent'
import { fieldMaterial } from './material'

// og hijacked snap, done properly: every section is exactly one viewport,
// one gesture = one section, spring settle with a short elastic overshoot.
// material morphs continuously through the transition, so the descent
// feeling lives inside the snap animation instead of free scroll.

function biomeSpec(id: string) {
  return biomes.find((item) => item.id === id) ?? biomes[0]
}

function sectionEls() {
  return [...document.querySelectorAll<HTMLElement>('[data-biome]')]
}

let cachedSections: SectionMetric[] | null = null
let cachedAt = 0
function readSections(): SectionMetric[] {
  const now = performance.now()
  if (cachedSections && now - cachedAt < 500) return cachedSections
  cachedAt = now
  cachedSections = sectionEls().map((section) => {
    const spec = biomeSpec(section.dataset.biome ?? 'intro')
    return {
      top: section.offsetTop,
      height: section.offsetHeight,
      chrome: spec.chrome,
      warp: spec.warp,
      tint: spec.tint,
      flow: spec.flow,
      invert: spec.invert ?? 0,
      camera: spec.camera,
    }
  })
  return cachedSections
}

export function useSnapSections(enabled: boolean) {
  useEffect(() => {
    if (!enabled) return

    const root = document.documentElement
    root.classList.add('snap-sections')

    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)')
    const reduced = () => motionQuery.matches

    let index = 0
    let y = window.scrollY
    let v = 0
    let target = 0
    let frame = 0
    let last = performance.now()
    let animating = false
    let wheelAcc = 0
    let wheelTimer = 0
    let lastStepAt = 0
    let landingLockUntil = performance.now() + 1600
    const landingLockCap = performance.now() + 6000
    let touchY = 0
    let touchX = 0
    let touchLastY = 0
    let touchInDock = false
    let touchMoved = 0
    const coarse = window.matchMedia('(pointer: coarse)').matches

    const tops = () => {
      const max = maxScroll()
      return sectionEls().map((s) => Math.min(Math.round(s.offsetTop), max))
    }

    // a section taller than the viewport (credentials, contact) scrolls
    // freely inside its own range; the snap only fires at its edges.
    const sectionRange = (i: number) => {
      const el = sectionEls()[i]
      if (!el) return { start: 0, end: 0 }
      const start = Math.min(Math.round(el.offsetTop), maxScroll())
      const end = Math.min(start + Math.max(0, el.offsetHeight - window.innerHeight), maxScroll())
      return { start, end }
    }

    const intraScroll = (delta: number) => {
      const { start, end } = sectionRange(index)
      if (end <= start) return false
      const current = window.scrollY
      const next = Math.min(Math.max(current + delta, start), end)
      if (Math.abs(next - current) < 0.5) return false
      // direct, 1:1 with the wheel — no spring lag inside a section.
      // the spring is only for stepping between sections.
      target = next
      y = next
      v = 0
      window.scrollTo(0, next)
      writeMaterial(next)
      fieldMaterial.warpBoost = velocityWarp(delta / 14)
      return true
    }

    const writeMaterial = (scrollY: number) => {
      if (reduced()) {
        const spec = biomeSpec(sectionEls()[index]?.dataset.biome ?? 'intro')
        fieldMaterial.biome = spec.id as BiomeId
        fieldMaterial.chrome = spec.chrome
        fieldMaterial.warp = spec.warp
        fieldMaterial.tint = spec.tint
        fieldMaterial.flow = spec.flow
        fieldMaterial.invert = spec.invert ?? 0
        fieldMaterial.zoom = 1
        fieldMaterial.camX = 0
        fieldMaterial.camY = 0
        fieldMaterial.warpBoost = 0
        return
      }
      const stops = collectMaterialStops(readSections(), window.innerHeight)
      const sample = materialAtScroll(stops, scrollY)
      fieldMaterial.chrome = sample.chrome
      fieldMaterial.warp = sample.warp
      fieldMaterial.tint = sample.tint
      fieldMaterial.flow = sample.flow
      fieldMaterial.invert = sample.invert
      fieldMaterial.zoom = sample.zoom
      fieldMaterial.camX = sample.camX
      fieldMaterial.camY = sample.camY
    }

    const jump = (i: number) => {
      const list = tops()
      index = Math.min(Math.max(i, 0), list.length - 1)
      y = list[index] ?? 0
      v = 0
      target = y
      animating = false
      window.scrollTo(0, y)
      fieldMaterial.warpBoost = 0
      writeMaterial(y)
    }

    let stiffness = 150
    let damping = 22
    const tick = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.1)
      last = now
      // spring: stiff enough to feel mechanical, damped just under critical
      // so it settles with a short elastic overshoot instead of easing out.
      // substepped so low frame rates don't slow the settle down.
      const steps = Math.max(1, Math.ceil(dt / (1 / 120)))
      const h = dt / steps
      for (let i = 0; i < steps; i += 1) {
        const accel = (target - y) * stiffness - v * damping
        v += accel * h
        y += v * h
      }
      const max = maxScroll()
      const clamped = Math.min(Math.max(y, 0), max)
      window.scrollTo(0, clamped)
      writeMaterial(clamped)
      fieldMaterial.warpBoost = velocityWarp(v / 60)
      if (Math.abs(target - y) < 1.5 && Math.abs(v) < 30) {
        y = target
        v = 0
        animating = false
        lastStepAt = performance.now()
        // swallow the tail of the gesture that brought us here, so trackpad
        // momentum doesn't intra-scroll a tall section past its title
        landingLockUntil = performance.now() + 950
        frame = 0
        window.scrollTo(0, y)
        writeMaterial(y)
        fieldMaterial.warpBoost = 0
        return
      }
      frame = requestAnimationFrame(tick)
    }

    const goTo = (i: number, landBottom = false) => {
      const list = tops()
      const next = Math.min(Math.max(i, 0), list.length - 1)
      if (next === index && !animating) return
      const finale = next === list.length - 1 || index === list.length - 1
      stiffness = finale ? 80 : coarse ? 118 : 150
      damping = finale ? 17 : coarse ? 20 : 22
      index = next
      target = landBottom ? sectionRange(index).end : (list[index] ?? 0)
      if (reduced()) {
        jump(index)
        return
      }
      y = window.scrollY
      animating = true
      last = performance.now()
      if (!frame) frame = requestAnimationFrame(tick)
    }

    const goBy = (dir: 1 | -1) => goTo(index + dir, dir < 0)

    const goToId = (id: string) => {
      const node = document.getElementById(id)
      if (!node) return
      const section = node.dataset.biome ? node : node.closest<HTMLElement>('[data-biome]')
      if (!section) return
      const i = sectionEls().indexOf(section)
      if (i >= 0) goTo(i)
    }

    let lastWheelAt = 0
    let lastIntraAt = 0
    const onWheel = (event: WheelEvent) => {
      event.preventDefault()
      const now = performance.now()
      const gap = now - lastWheelAt
      lastWheelAt = now
      if (now < landingLockUntil) { landingLockUntil = Math.min(now + 700, landingLockCap); wheelAcc = 0; return }
      // inside a tall section the wheel scrolls the section directly.
      // hitting the edge mid-gesture does not step: the gesture has to
      // end (a pause) and a fresh one starts the step, so trackpad
      // momentum never throws you into the next section.
      if (!animating && intraScroll(event.deltaY)) {
        wheelAcc = 0
        lastIntraAt = now
        return
      }
      // a gesture that scrolled inside a section can't also step out of
      // it — momentum dies at the edge, next gesture steps
      if (now - lastIntraAt < 650) return
      if (animating || now - lastStepAt < 950) return
      if (gap > 400) wheelAcc = 0
      wheelAcc += event.deltaY
      window.clearTimeout(wheelTimer)
      wheelTimer = window.setTimeout(() => {
        wheelAcc = 0
      }, 400)
      if (Math.abs(wheelAcc) < 24) return
      const dir = wheelAcc > 0 ? 1 : -1
      audio.tick(event.deltaY)
      wheelAcc = 0
      lastStepAt = now
      goBy(dir as 1 | -1)
    }

    const onTouchStart = (event: TouchEvent) => {
      touchY = event.touches[0]?.clientY ?? 0
      touchX = event.touches[0]?.clientX ?? 0
      touchLastY = touchY
      touchMoved = 0
      touchInDock = !!(event.target as HTMLElement | null)?.closest('.dock, .hero h1')
    }

    const onTouchMove = (event: TouchEvent) => {
      if (touchInDock) return
      const currentY = event.touches[0]?.clientY ?? touchLastY
      const currentX = event.touches[0]?.clientX ?? touchX
      if (Math.abs(currentX - touchX) > Math.abs(currentY - touchY) + 12) return
      event.preventDefault()
      const delta = touchLastY - currentY
      touchLastY = currentY
      touchMoved += Math.abs(delta)
      if (animating) return
      if (!intraScroll(delta) && coarse) {
        // live 1:1-ish drag preview with resistance so the page
        // follows the finger instead of sitting dead until release
        const { start, end } = sectionRange(index)
        const total = touchY - currentY
        const base = total > 0 ? end : start
        const preview = base + total * 0.38
        const clamped = Math.min(Math.max(preview, 0), maxScroll())
        y = clamped
        target = clamped
        window.scrollTo(0, clamped)
        writeMaterial(clamped)
      }
    }

    const onTouchEnd = (event: TouchEvent) => {
      if (touchInDock) return
      const endY = event.changedTouches[0]?.clientY ?? touchY
      const delta = touchY - endY
      const { start, end } = sectionRange(index)
      const sy = window.scrollY
      if (animating) return
      const atEdge = delta > 0 ? sy >= end - 2 : sy <= start + 2
      if (Math.abs(delta) < 36 || touchMoved < 36 || !atEdge) {
        if (coarse && Math.abs(window.scrollY - (delta > 0 ? end : start)) > 2) {
          target = delta > 0 ? end : start
          y = window.scrollY
          v = 0
          stiffness = 170
          damping = 24
          animating = true
          last = performance.now()
          if (!frame) frame = requestAnimationFrame(tick)
        }
        return
      }
      if (performance.now() - lastStepAt < 950 || performance.now() < landingLockUntil) return
      audio.tick(delta)
      lastStepAt = performance.now()
      goBy(delta > 0 ? 1 : -1)
    }

    const onKey = (event: KeyboardEvent) => {
      const tag = (event.target as HTMLElement | null)?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return
      if (event.key === 'ArrowDown' || event.key === 'PageDown' || event.key === ' ') {
        event.preventDefault()
        if (!intraScroll(window.innerHeight * 0.8)) goBy(1)
      } else if (event.key === 'ArrowUp' || event.key === 'PageUp') {
        event.preventDefault()
        if (!intraScroll(-window.innerHeight * 0.8)) goBy(-1)
      } else if (event.key === 'Home') {
        event.preventDefault()
        goTo(0)
      } else if (event.key === 'End') {
        event.preventDefault()
        goTo(tops().length - 1)
      }
    }

    const onClick = (event: MouseEvent) => {
      const link = (event.target as HTMLElement | null)?.closest('a[href^="#"]')
      if (!link) return
      const id = link.getAttribute('href')?.slice(1)
      if (!id) return
      event.preventDefault()
      goToId(id)
      history.replaceState(null, '', `#${id}`)
    }

    const onHash = () => {
      const id = window.location.hash.replace('#', '')
      if (id) goToId(id)
    }

    let viewW = window.innerWidth
    let viewH = window.innerHeight
    const onResize = () => {
      if (window.innerWidth === viewW && window.innerHeight === viewH) return
      const widthChanged = window.innerWidth !== viewW
      viewW = window.innerWidth
      viewH = window.innerHeight
      // mobile URL bar show/hide changes height only — jumping then
      // yanks the page mid-scroll
      if (!animating && widthChanged) jump(index)
    }

    const onMotionChange = () => jump(index)

    jump(0)
    window.addEventListener('wheel', onWheel, { passive: false })
    window.addEventListener('touchstart', onTouchStart, { passive: true })
    window.addEventListener('touchmove', onTouchMove, { passive: false })
    window.addEventListener('touchend', onTouchEnd)
    window.addEventListener('keydown', onKey)
    window.addEventListener('hashchange', onHash)
    const onGeoHome = () => goTo(0)
    window.addEventListener('geo-home', onGeoHome)
    window.addEventListener('resize', onResize)
    document.addEventListener('click', onClick)
    motionQuery.addEventListener('change', onMotionChange)

    return () => {
      if (frame) cancelAnimationFrame(frame)
      window.clearTimeout(wheelTimer)
      fieldMaterial.warpBoost = 0
      root.classList.remove('snap-sections')
      window.removeEventListener('wheel', onWheel)
      window.removeEventListener('touchstart', onTouchStart)
      window.removeEventListener('touchmove', onTouchMove)
      window.removeEventListener('touchend', onTouchEnd)
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('hashchange', onHash)
      window.removeEventListener('geo-home', onGeoHome)
      window.removeEventListener('resize', onResize)
      document.removeEventListener('click', onClick)
      motionQuery.removeEventListener('change', onMotionChange)
    }
  }, [enabled])
}
