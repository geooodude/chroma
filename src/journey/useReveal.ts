import { useEffect } from 'react'
import gsap from 'gsap'
import { prefersReducedMotion, signatureEase } from './descent'

// per-screen choreography: title first, then rows one by one.
// replays each time the screen is entered, resets when leaving.
const choreography: Record<string, { selector: string; delay: number; stagger: number; scale?: number }[]> = {
  work: [
    { selector: 'h2', delay: 0, stagger: 0 },
    { selector: '.stat', delay: 0.35, stagger: 0.22 },
    { selector: '.tech', delay: 1.45, stagger: 0.07 },
    { selector: '.logos', delay: 0.55, stagger: 0 },
  ],
  credentials: [
    { selector: 'h2', delay: 0, stagger: 0 },
  ],
  experiments: [
    { selector: 'h2', delay: 0, stagger: 0 },
    { selector: '.index a', delay: 0.3, stagger: 0.09 },
  ],
  about: [
    { selector: 'h2', delay: 0, stagger: 0 },
  ],
  contact: [
    // geo lands first (scroll-scrubbed), castro fades, then the three rows
    { selector: '.cta-sub', delay: 0.65, stagger: 0 },
    { selector: '.cta-button', delay: 0.18, stagger: 0 },
    { selector: '.resume-link', delay: 0.18, stagger: 0 },
    { selector: '.socials', delay: 0.18, stagger: 0 },
    { selector: '.cta-button', delay: 0.12, stagger: 0, scale: 1.22 },
  ],
}

export function useReveal(entered: boolean) {
  useEffect(() => {
    if (!entered || prefersReducedMotion()) return

    const timelines: gsap.core.Timeline[] = []
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const tl = timelines.find((item) => item.data === entry.target)
          if (!tl) continue
          entry.target.classList.toggle('in-view', entry.isIntersecting)
          if (!entry.isIntersecting) entry.target.classList.remove('line-on')
          if (entry.isIntersecting) tl.restart()
          else tl.pause(0)
        }
      },
      { threshold: 0.35 },
    )

    for (const [biome, steps] of Object.entries(choreography)) {
      const section = document.querySelector<HTMLElement>(`[data-biome="${biome}"]`)
      if (!section) continue
      const tl = gsap.timeline({ paused: true, defaults: { ease: signatureEase } })
      tl.data = section
      let cursor = 0
      if (biome === 'work') {
        section.querySelectorAll<HTMLElement>('.count').forEach((el, i) => {
          const target = Number(el.dataset.count ?? 0)
          const state = { value: 0 }
          tl.to(state, { value: target, duration: 0.7, ease: 'power2.out',
            onUpdate: () => { const v = String(Math.round(state.value)).padStart(String(target).length, '\u00a0'); el.querySelectorAll('i').forEach((d, k) => { d.textContent = v[k] ?? '' }) } }, 0.9 + i * 0.22)
        })
      }
      if (biome === 'work') tl.call(() => section.classList.add('line-on'), undefined, 2.45)
      for (const step of steps) {
        const targets = section.querySelectorAll(step.selector)
        if (targets.length === 0) continue
        cursor += step.delay
        if (step.scale) {
          tl.to(targets, { scale: step.scale, duration: 0.7, ease: 'back.out(1.6)' }, cursor)
          cursor += 0.7
          continue
        }
        tl.fromTo(
          targets,
          { y: 22, opacity: 0 },
          { y: 0, opacity: 1, duration: 0.55, stagger: step.stagger, immediateRender: true, clearProps: 'opacity' },
          cursor,
        )
        cursor += 0.55 + step.stagger * Math.max(0, targets.length - 1)
      }
      timelines.push(tl)
      observer.observe(section)
    }

    return () => {
      observer.disconnect()
      timelines.forEach((tl) => tl.kill())
    }
  }, [entered])
}
