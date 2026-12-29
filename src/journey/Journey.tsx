import { useEffect, useMemo, useRef, useState } from 'react'
import gsap from 'gsap'
import { audio } from '../audio/engine'
import { biomes, specimens, type BiomeId } from '../data/journey'
import { SpecimenCard } from '../specimens/SpecimenCard'
import { ExperimentIndex } from './ExperimentIndex'
import { GeoWord } from './GeoWord'
import { TechStack } from './TechStack'
import { MagneticDock } from './MagneticDock'
import { TickRail } from './TickRail'
import { prefersReducedMotion, signatureEase } from './descent'
import { useSnapSections } from './useSnapSections'
import { useReveal } from './useReveal'
import { fieldMaterial } from './material'
import { formatSeed, visitSeed } from '../organism/seed'

type JourneyProps = {
  entered: boolean
  muted: boolean
  onEnter: (withSound: boolean) => void
  onExit: () => void
  onToggleMute: () => void
}

function specimensFor(biome: BiomeId) {
  return specimens.filter((specimen) => specimen.biome === biome)
}

export function Journey({ entered, muted, onEnter, onExit, onToggleMute }: JourneyProps) {
  const seed = useMemo(() => visitSeed(), [])
  const enterTlRef = useRef<gsap.core.Timeline | null>(null)
  const gateScrollAtRef = useRef(0)
  const rippleTimerRef = useRef<number | null>(null)
  const [biome, setBiome] = useState<BiomeId>('intro')
  const [gateMounted, setGateMounted] = useState(true)
  const [textmode, setTextmode] = useState(false)
  const [nerdEgg, setNerdEgg] = useState(false)
  useEffect(() => {
    fieldMaterial.entered = entered
  }, [entered])
  useEffect(() => {
    fieldMaterial.textmode = textmode ? 1 : 0
    document.body.classList.toggle('textmode-on', textmode)
    audio.setTextmode(textmode)
    // font swap changes layout: force finale/snap measurements to refresh
    requestAnimationFrame(() => window.dispatchEvent(new Event('geo-remeasure')))
  }, [textmode])
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() === 't' && entered) setTextmode((value) => !value)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [entered])
  // scroll up at the gate enters with sound
  useEffect(() => {
    if (entered) return
    let acc = 0
    let touchY: number | null = null
    const onWheel = (event: WheelEvent) => {
      event.preventDefault()
      if (event.deltaY > 0) { acc += event.deltaY; if (acc > 60) { gateScrollAtRef.current = performance.now(); onEnter(true) } }
    }
    const onTouchStart = (event: TouchEvent) => { touchY = event.touches[0]?.clientY ?? null }
    const onTouchMove = (event: TouchEvent) => {
      const y = event.touches[0]?.clientY
      if (touchY !== null && y !== undefined && touchY - y > 70) onEnter(true)
    }
    window.addEventListener('wheel', onWheel, { passive: false })
    window.addEventListener('touchstart', onTouchStart, { passive: true })
    window.addEventListener('touchmove', onTouchMove, { passive: true })
    return () => {
      window.removeEventListener('wheel', onWheel)
      window.removeEventListener('touchstart', onTouchStart)
      window.removeEventListener('touchmove', onTouchMove)
    }
  }, [entered, onEnter])
  // nav sheen: plays on load, then only after long inactivity
  useEffect(() => {
    if (!entered) return
    let timer = 0
    const arm = () => {
      window.clearTimeout(timer)
      document.body.classList.remove('nav-idle')
      timer = window.setTimeout(() => document.body.classList.add('nav-idle'), 20000)
    }
    arm()
    window.addEventListener('pointermove', arm, { passive: true })
    window.addEventListener('wheel', arm, { passive: true })
    window.addEventListener('keydown', arm)
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener('pointermove', arm)
      window.removeEventListener('wheel', arm)
      window.removeEventListener('keydown', arm)
    }
  }, [entered])
  useEffect(() => {
    if (biome !== 'contact') return
    const id = window.setTimeout(() => document.body.classList.add('cta-loaded'), 4200)
    return () => window.clearTimeout(id)
  }, [biome])
  useSnapSections(entered)
  useReveal(entered)

  // section titles bend toward the cursor in 3d
  useEffect(() => {
    if (!entered || prefersReducedMotion()) return
    const titles = Array.from(document.querySelectorAll<HTMLElement>('.panel h2'))
    const cleanups = titles.map((el) => {
      const move = (e: PointerEvent) => {
        const r = el.getBoundingClientRect()
        const px = (e.clientX - r.left) / r.width - 0.5
        const py = (e.clientY - r.top) / r.height - 0.5
        el.style.setProperty('--tilt-x', `${(-py * 3.5).toFixed(2)}deg`)
        el.style.setProperty('--tilt-y', `${(px * 4.5).toFixed(2)}deg`)
        el.style.setProperty('--skew', `${(px * -2.2).toFixed(2)}deg`)
        el.style.setProperty('--sheen-x', `${((px + 0.5) * 100).toFixed(1)}%`)
      }
      const leave = () => {
        el.style.setProperty('--tilt-x', '0deg')
        el.style.setProperty('--tilt-y', '0deg')
        el.style.setProperty('--skew', '0deg')
      }
      el.addEventListener('pointermove', move)
      el.addEventListener('pointerleave', leave)
      return () => {
        el.removeEventListener('pointermove', move)
        el.removeEventListener('pointerleave', leave)
      }
    })
    return () => cleanups.forEach((fn) => fn())
  }, [entered])

  // geo collapse, scrubbed by scroll: the mini wordmark starts exactly over
  // the hero geo and travels to the top-left as you descend; hero fades out
  // under it so it reads as one object shrinking, not two swapping.
  useEffect(() => {
    if (!entered) return
    const mini = document.querySelector<HTMLElement>('.geo-mini')
    const hero = document.querySelector<HTMLElement>('.hero h1')
    const role = document.querySelector<HTMLElement>('.hero-role')
    const seedHud = document.querySelector<HTMLElement>('.hud-tl')
    const wake = document.querySelector<HTMLElement>('.geo-wake')
    const footerGeo = document.querySelector<HTMLElement>('.footer-geo')
    const contact = document.querySelector<HTMLElement>('.panel.contact')
    const footerCastro = document.querySelector<HTMLElement>('.footer-castro')
    if (!mini || !hero) return
    if (prefersReducedMotion()) {
      mini.style.opacity = ''
      return
    }
    let frame = 0
    const clamp01 = (v: number) => Math.min(1, Math.max(0, v))
    const smooth = (a: number, b: number, v: number) => {
      const t = clamp01((v - a) / (b - a))
      return t * t * (3 - 2 * t)
    }
    const auraEl = document.querySelector<HTMLElement>('.geo-aura')
    // measure once, not per frame: layout reads in the loop were the stutter
    let m = { vh: 1, startX: 0, startY: 0, scaleStart: 5, scaleEnd: 5, contactTop: 0, targetX: 0, targetY: 0 }
    const measure = () => {
      const vh = window.innerHeight || 1
      const heroBox = hero.getBoundingClientRect()
      const miniFont = parseFloat(getComputedStyle(mini).fontSize)
      const footerFont = footerGeo ? parseFloat(getComputedStyle(footerGeo).fontSize) : miniFont
      const target = footerGeo?.getBoundingClientRect()
      m = {
        vh,
        startX: heroBox.left,
        startY: heroBox.top + window.scrollY,
        scaleStart: parseFloat(getComputedStyle(hero).fontSize) / miniFont,
        scaleEnd: footerFont / miniFont,
        contactTop: contact?.offsetTop ?? 0,
        targetX: (target?.left ?? 0) + (window.innerWidth <= 900 ? 18 : 0),
        targetY: (target?.top ?? 0) + window.scrollY + (window.innerWidth <= 900 ? 0 : footerFont * 0.15),
      }
    }
    measure()
    window.addEventListener('resize', measure)
    window.addEventListener('geo-remeasure', measure)
    window.setTimeout(measure, 4800)
    document.fonts?.ready.then(measure).catch(() => {})
    let lastY = -1
    let lastMeasure = 0
    let measuredForFinale = false
    const enteredAt = performance.now()
    const tick = () => {
      const sy = window.scrollY
      if ((sy < m.vh * 1.2 || (sy > m.contactTop - m.vh * 1.5 && sy < m.contactTop - m.vh * 0.25)) && performance.now() - lastMeasure > 600) {
        lastMeasure = performance.now()
        measure()
      }
      if (sy !== lastY || true) {
        lastY = sy
        const t = clamp01(sy / m.vh)
        const e = t * t * (3 - 2 * t)
        const x = m.startX + (34 - m.startX) * e
        const heroViewY = m.startY - sy
        const y = heroViewY + (13 - heroViewY) * e
        const scale = m.scaleStart + (1 - m.scaleStart) * e
        mini.style.transform = `translate3d(${x - 34}px, ${y - 13}px, 0) scale(${scale})`
        mini.style.opacity = String(smooth(0.03, 0.1, t))
        mini.style.color = `rgba(255,255,255,${(1 - smooth(0.02, 0.2, e)).toFixed(3)})`
        mini.style.webkitTextStrokeColor = `rgba(244,246,248,${(0.9 - 0.75 * (1 - smooth(0.02, 0.2, e))).toFixed(3)})`
        mini.style.pointerEvents = t > 0.5 ? 'auto' : 'none'
        hero.style.opacity = String(1 - smooth(0, 0.06, t))
        if (role && performance.now() - enteredAt > 4700) role.style.opacity = String(1 - smooth(0, 0.2, t))
        if (seedHud && performance.now() - enteredAt > 4400) seedHud.style.opacity = String(1 - smooth(0.1, 0.45, t))

        // finale, the hero collapse in reverse: empty slot + dim castro,
        // geo descends from the corner into it, aura first
        if (wake && footerGeo && contact) {
          if (!measuredForFinale && sy > m.contactTop - m.vh * 1.5) {
            measuredForFinale = true
            measure()
          }
          if (sy < m.contactTop - m.vh * 2) measuredForFinale = false
          const endY = Math.min(m.contactTop, document.documentElement.scrollHeight - m.vh)
          const t2 = clamp01((sy - (endY - m.vh * 0.72)) / (m.vh * 0.72))
          // smootherstep over a padded range: zero velocity at both ends,
          // so geo gathers out of the corner and settles without a pop
          const u = clamp01((t2 - 0.06) / 0.88)
          const e2 = u * u * u * (u * (u * 6 - 15) + 10)
          const wakeOpacity = smooth(0.04, 0.4, t2) * 0.9
          wake.style.opacity = String(wakeOpacity)
          wake.style.pointerEvents = wakeOpacity > 0.4 ? 'auto' : 'none'
          // at rest, hand off to the real footer geo: pixel-perfect alignment
          // with castro by construction, crossfaded over the last frames
          const landed = smooth(0.965, 1, t2)
          footerGeo.style.opacity = String(landed)
          if (footerCastro) {
            footerCastro.style.opacity = t2 > 0.995 ? '1' : '0'
          }
          if (t2 > 0) {
            const fx = 34 + (m.targetX - 34) * e2
            const fy = 13 + (m.targetY - sy - 13) * e2 - Math.sin(Math.PI * t2) * 46
            const fscale = Math.exp(Math.log(m.scaleEnd) * e2)
            const tilt = -3 * Math.sin(Math.PI * t2)
            mini.style.transform = `translate3d(${fx - 34}px, ${fy - 13}px, 0) rotate(${tilt}deg) scale(${fscale})`
            mini.style.opacity = String(1 - landed)
            mini.style.pointerEvents = t2 > 0.9 ? 'auto' : 'none'
            if (auraEl) {
              const aura = Math.sin(Math.PI * t2)
              auraEl.style.opacity = String(aura * 0.45)
              auraEl.style.transform = `translate3d(${fx - 90}px, ${fy - 70}px, 0) scale(${0.4 + fscale * 0.38})`
            }
          } else if (auraEl) {
            auraEl.style.opacity = '0'
          }
        }
      }
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => {
      window.removeEventListener('resize', measure)
      window.removeEventListener('geo-remeasure', measure)
      cancelAnimationFrame(frame)
      mini.style.transform = ''
      mini.style.opacity = ''
      hero.style.opacity = ''
      if (role) role.style.opacity = ''
    }
  }, [entered])

  useEffect(() => {
    if (!entered) return
    fieldMaterial.dragReadyAt = performance.now() + 4500
    // ripple fires the moment geo finishes filling (3.2s), not on click
    rippleTimerRef.current = window.setTimeout(() => window.dispatchEvent(new Event('geo-ripple')), 3200)
    if (prefersReducedMotion()) return

    const ctx = gsap.context(() => {
      const tl = gsap.timeline({
        defaults: { ease: signatureEase },
        onComplete: () => setGateMounted(false),
      })
      tl.to('.gate', { opacity: 0, duration: 1.6, ease: 'power2.inOut' }, 0)
      // hero geo fill + grow is CSS-driven; a GSAP opacity tween here flickered it
      // subtitle waits for geo to fully materialize, then wipes up
      tl.fromTo(
        '.hero-role',
        { y: 18, opacity: 0, clipPath: 'inset(100% 0 0 0)' },
        { y: 0, opacity: 1, clipPath: 'inset(0% 0 0 0)', duration: 0.9 },
        3.7,
      )
      // seed + specimen_00 spawn with the subtitle, right as geo finishes
      tl.fromTo(
        '.hud-tl',
        { opacity: 0, y: 10 },
        { opacity: 1, y: 0, duration: 0.6 },
        3.7,
      )
      tl.fromTo(
        '.hud-tr, .mute, .tick-rail, .textmode-toggle',
        { opacity: 0, y: 10 },
        { opacity: 1, y: 0, duration: 0.6, stagger: 0.08 },
        4.1,
      )
      tl.fromTo('.dock', { opacity: 0 }, { opacity: 1, duration: 0.7 }, 4.4)
      enterTlRef.current = tl
    })

    const failsafe = window.setTimeout(() => setGateMounted(false), 5400)
    return () => {
      window.clearTimeout(failsafe)
      ctx.revert()
    }
  }, [entered])

  // scroll up at the hero returns to the gate, animated back
  useEffect(() => {
    if (!entered || biome !== 'intro') return
    let acc = 0
    let leaving = false
    const onWheel = (event: WheelEvent) => {
      if (leaving || window.scrollY > 4 || event.deltaY >= 0) return
      acc += -event.deltaY
      if (acc < 70) return
      leaving = true
      setGateMounted(true)
      requestAnimationFrame(() => {
        gsap.fromTo('.gate', { opacity: 0 }, { opacity: 1, duration: 1.2, ease: 'power2.inOut' })
        gsap.to('.dock, .hud, .mute, .tick-rail, .textmode-toggle, .hero-role', { opacity: 0, duration: 0.8 })
      })
      window.setTimeout(onExit, 500)
    }
    window.addEventListener('wheel', onWheel, { passive: true })
    return () => window.removeEventListener('wheel', onWheel)
  }, [entered, biome, onExit])
  // leaving the hero early completes the entrance instantly: dock/hud just exist
  useEffect(() => {
    if (entered && biome !== 'intro') {
      enterTlRef.current?.progress(1)
      if (rippleTimerRef.current) window.clearTimeout(rippleTimerRef.current)
    }
  }, [entered, biome])
  // any scroll intent during the entrance ends the staging: nav just exists
  useEffect(() => {
    if (!entered) return
    const finish = () => {
      if (performance.now() - gateScrollAtRef.current < 6000) return
      enterTlRef.current?.progress(1)
      if (rippleTimerRef.current) window.clearTimeout(rippleTimerRef.current)
    }
    window.addEventListener('wheel', finish, { passive: true })
    window.addEventListener('touchmove', finish, { passive: true })
    window.addEventListener('keydown', finish)
    return () => {
      window.removeEventListener('wheel', finish)
      window.removeEventListener('touchmove', finish)
      window.removeEventListener('keydown', finish)
    }
  }, [entered])

  useEffect(() => {
    const sections = [...document.querySelectorAll<HTMLElement>('[data-biome]')]

    const sync = () => {
      let best = sections[0]
      let bestDist = Number.POSITIVE_INFINITY
      for (const section of sections) {
        const dist = Math.abs(section.getBoundingClientRect().top)
        if (dist < bestDist) {
          best = section
          bestDist = dist
        }
      }

      const next = (best?.dataset.biome ?? 'intro') as BiomeId
      if (!entered && window.scrollY > 4) window.scrollTo(0, 0)
      setBiome(next)
      if (entered) audio.chime(next)
      document.title = next === 'intro' ? 'geo' : `geo — ${next}`
      if (entered && window.location.hash !== `#${next}`) {
        history.replaceState(null, '', `#${next}`)
      }
    }

    sync()
    window.addEventListener('scroll', sync, { passive: true })
    window.addEventListener('resize', sync)
    window.addEventListener('hashchange', sync)
    return () => {
      window.removeEventListener('scroll', sync)
      window.removeEventListener('resize', sync)
      window.removeEventListener('hashchange', sync)
    }
  }, [entered])

  useEffect(() => {
    document.body.style.overflow = entered ? '' : 'hidden'
    return () => {
      document.body.style.overflow = ''
    }
  }, [entered])

  useEffect(() => {
    if (!entered) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'm' && event.key !== 'M') return
      const tag = (event.target as HTMLElement | null)?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA') return
      onToggleMute()
    }
    const onHover = (event: PointerEvent) => {
      if (!(event.target instanceof Element)) return
      const node = event.target.closest('.specimen, .dock a')
      if (!node) return
      const related = event.relatedTarget as Node | null
      if (related && node.contains(related)) return
      audio.hover()
    }
    const onCommit = (event: Event) => {
      if (!(event.target instanceof Element)) return
      const node = event.target.closest('button, .dock a, .specimen')
      if (node) audio.thock()
    }
    window.addEventListener('keydown', onKey)
    document.addEventListener('pointerenter', onHover, true)
    document.addEventListener('click', onCommit)
    return () => {
      window.removeEventListener('keydown', onKey)
      document.removeEventListener('pointerenter', onHover, true)
      document.removeEventListener('click', onCommit)
    }
  }, [entered, onToggleMute])

  return (
    <>
      {gateMounted && biome === 'intro' && !(entered && prefersReducedMotion()) && (
        <div className={entered ? 'gate leaving' : 'gate'}>
          <div className="gate-actions">
            <button
              type="button"
              className="primary"
              onClick={() => {
                void onEnter(true)
              }}
            >
              enter with sound
            </button>
            <button
              type="button"
              className="quiet"
              onClick={() => {
                void onEnter(false)
              }}
            >
              enter silent
            </button>
            <a className="gate-resume" href="/resume.pdf" download="geo-castro-resume.pdf"><span>download resume ↓</span></a>
          </div>
        </div>
      )}

      <span className={biome === 'intro' ? 'top-blur' : 'top-blur on'} aria-hidden="true" />
      <button type="button" className="geo-wake" aria-label="back to intro" onClick={() => window.dispatchEvent(new Event('geo-home'))}>geo</button>
      <span className="geo-aura" aria-hidden="true" />
      <button
        type="button"
        className="geo-mini"
        aria-label="back to intro"
        onClick={() => window.dispatchEvent(new Event('geo-home'))}
      >
        geo
      </button>
      <header className="hud hud-tl">
        {biome === 'intro' && (
          <>
            <span>
              seed <b>{formatSeed(seed)}</b>
            </span>
            <span>specimen_00</span>
          </>
        )}
      </header>

      <header className="hud hud-tr">
        <span>
          x <b id="readout-x">0000</b>
        </span>
        <span>
          y <b id="readout-y">0000</b>
        </span>
      </header>

      <main>
        <section className="panel hero" id="intro" data-biome="intro">
          <div onDoubleClick={() => setNerdEgg((v) => !v)}><GeoWord active={entered} /></div>
          <p className="hero-role"><span className="hero-role-inner">design engineer</span></p>
        </section>

        <section className="panel" id="work" data-biome="work">
          <h2>highlights</h2>
          <div className="stats" aria-label="impact">
            <div className="stat">
              <strong>$<span className="count" data-count="13"><i>1</i><i>3</i></span><em>M</em>+</strong>
              <span>a year back to families — worth rises</span>
            </div>
            <div className="stat">
              <strong><span className="count" data-count="12"><i>1</i><i>2</i></span><em>×</em></strong>
              <span>faster releases, 3 days to 0.25 — amazon</span>
            </div>
            <div className="stat">
              <strong><span className="count" data-count="4"><i>4</i></span> <em>countries</em></strong>
              <span>2 continents, sagemaker studio launch — amazon</span>
            </div>
            <div className="stat">
              <strong><span className="count" data-count="14"><i>1</i><i>4</i></span> <em>teams</em></strong>
              <span>partner teams on my on-call rotation — amazon</span>
            </div>
            <div className="stat">
              <strong><span className="count" data-count="1000"><i>1</i><i>0</i><i>0</i><i>0</i></span><em>s</em></strong>
              <span>hrs of partner wait time eliminated — amazon</span>
            </div>
          </div>
          <TechStack />
          <div className="logos" aria-label="previously with">
            <a className="logo logo-amazon" href="#specimen_03" aria-label="aws">
              AWS
              <svg viewBox="0 0 60 14" aria-hidden="true"><path d="M3 3 C 20 13, 42 13, 55 4" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" /><path d="M50 1 L57 3 L53 9" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" /></svg>
            </a>
            <a className="logo logo-microsoft" href="#specimen_04" aria-label="microsoft">
              <svg viewBox="0 0 20 20" aria-hidden="true"><rect x="1" y="1" width="8.4" height="8.4" fill="currentColor" /><rect x="10.6" y="1" width="8.4" height="8.4" fill="currentColor" opacity="0.72" /><rect x="1" y="10.6" width="8.4" height="8.4" fill="currentColor" opacity="0.72" /><rect x="10.6" y="10.6" width="8.4" height="8.4" fill="currentColor" opacity="0.45" /></svg>
              microsoft
            </a>
            <a className="logo" href="#specimen_02">worth rises</a>
            <a className="logo" href="#specimen_05">wyzant</a>
            <span className="logo logo-cif"><span className="cif-mark" aria-hidden="true">cif&gt;</span><span className="cif-text">Coding it Forward</span></span>
          </div>
        </section>

        <section className="panel about" id="about" data-biome="about">
          <h2>about</h2>
          <div className="plaque">
            <p className="plaque-quote">interfaces that behave like living matter.</p>
            <p className="lede">
              specimen_00, the fractal organism known to many as geo. a passionate architect of the future, i am ever evolving. as a design engineer, i am most often found at the bleeding edge of the industry. my love for front end and design draws me to interfaces that behave like living matter.
            </p>
            <dl className="plaque-rows">
              <div><dt>origin</dt><dd>seattle</dd></div>
              <div><dt>habitat</dt><dd>new york</dd></div>
              <div><dt>diet</dt><dd>shaders, springs, sound</dd></div>
              <div><dt>status</dt><dd>freelance + tutoring</dd></div>
            </dl>
          </div>
        </section>

        <section className="panel" id="credentials" data-biome="credentials">
          <h2>credentials</h2>
          <div className="specimens specimens-pair">
            {specimensFor('credentials').map((specimen) => (
              <SpecimenCard key={specimen.id} specimen={specimen} />
            ))}
          </div>
        </section>

        <section className="panel" id="experiments" data-biome="experiments">
          <h2>experiments</h2>
          <ExperimentIndex />
        </section>


        <section className={biome === 'contact' ? 'panel contact active' : 'panel contact'} id="contact" data-biome="contact">
          <h2 className="footer-name"><span className="footer-geo">geo</span> <span className="footer-castro">castro</span></h2>
          <p className="cta-sub">lets build something alive.</p>
          <a className="cta-button" href="mailto:geovanicas38@gmail.com?subject=lets%20build%20something%20alive">
            start a conversation
          </a>
          <a className="resume-link" href="/resume.pdf" download="geo-castro-resume.pdf"><span>download resume ↓</span></a>
          <div className="socials">
            <a href="https://github.com/geooodude" target="_blank" rel="noreferrer" aria-label="github">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 .5C5.65.5.5 5.65.5 12c0 5.08 3.29 9.39 7.86 10.91.58.11.79-.25.79-.55v-2.15c-3.2.7-3.87-1.36-3.87-1.36-.52-1.33-1.28-1.68-1.28-1.68-1.04-.71.08-.7.08-.7 1.15.08 1.76 1.19 1.76 1.19 1.03 1.75 2.69 1.25 3.35.95.1-.74.4-1.25.72-1.53-2.55-.29-5.23-1.28-5.23-5.68 0-1.26.45-2.28 1.19-3.09-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.17 1.18a11 11 0 0 1 5.78 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.59.23 2.76.11 3.05.74.81 1.19 1.83 1.19 3.09 0 4.41-2.69 5.38-5.25 1.28.41.36.78 1.06 0 2.15v3.18c0 .31.21.67.8.55A11.51 11.51 0 0 0 23.5 12C23.5 5.65 18.35.5 12 .5Z"/></svg>
            </a>
            <a href="https://www.linkedin.com/in/geovani-castro/" target="_blank" rel="noreferrer" aria-label="linkedin">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M20.45 20.45h-3.56v-5.57c0-1.33-.02-3.04-1.85-3.04-1.86 0-2.14 1.45-2.14 2.94v5.67H9.34V9h3.42v1.56h.05c.48-.9 1.64-1.85 3.37-1.85 3.6 0 4.27 2.37 4.27 5.46v6.28ZM5.34 7.43a2.06 2.06 0 1 1 0-4.13 2.06 2.06 0 0 1 0 4.13ZM7.12 20.45H3.56V9h3.56v11.45Z"/></svg>
            </a>
          </div>
        </section>
      </main>

      {entered && (
        <button
          type="button"
          className="mute"
          aria-pressed={muted}
          onClick={onToggleMute}
        >
          {muted ? (
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M11 5 6 9H2v6h4l5 4z" fill="currentColor" stroke="none"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/></svg>
          ) : (
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M11 5 6 9H2v6h4l5 4z" fill="currentColor" stroke="none"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M18.5 5.5a9 9 0 0 1 0 13"/></svg>
          )}
        </button>
      )}

      {entered && (
        <button
          type="button"
          className="textmode-toggle"
          aria-pressed={textmode}
          onClick={() => setTextmode((value) => !value)}
        >
          {textmode ? nerdEgg ? (<svg className="nerd-svg" width="32" height="32" viewBox="0 0 48 48" shapeRendering="crispEdges" aria-hidden="true">
                <rect x="7" y="7" width="34" height="34" fill="#0a0f0a" stroke="#7dff9a" strokeWidth="2"/>
                <g fill="none" stroke="#7dff9a" strokeWidth="2.4">
                  <rect x="11" y="18" width="10" height="8"/>
                  <rect x="27" y="18" width="10" height="8"/>
                  <path d="M21 20h6"/>
                </g>
                <rect x="15" y="21" width="3" height="3" fill="#7dff9a"/>
                <rect x="30" y="21" width="3" height="3" fill="#7dff9a"/>
                <path d="M16 32h16" stroke="#7dff9a" strokeWidth="2.4"/>
                <rect x="20" y="32" width="3" height="5" fill="#7dff9a"/>
                <rect x="25" y="32" width="3" height="5" fill="#7dff9a"/>
              </svg>) : (<span className="alch alch-sulfur" aria-hidden="true">🜍</span>) : nerdEgg ? (<svg className="nerd-svg" width="32" height="32" viewBox="0 0 48 48" aria-hidden="true">
                <defs>
                  <linearGradient id="nerdChrome" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0" stopColor="#ffffff"/>
                    <stop offset="0.45" stopColor="#aeb7c2"/>
                    <stop offset="0.62" stopColor="#e6eaef"/>
                    <stop offset="1" stopColor="#6b7482"/>
                  </linearGradient>
                </defs>
                <circle cx="24" cy="24" r="19" fill="url(#nerdChrome)"/>
                <circle cx="24" cy="24" r="19" fill="none" stroke="rgb(16 18 24 / 0.55)" strokeWidth="1.4"/>
                <g fill="none" stroke="#14161d" strokeWidth="2.6">
                  <rect x="8.5" y="17" width="12.5" height="10" rx="2.5"/>
                  <rect x="27" y="17" width="12.5" height="10" rx="2.5"/>
                  <path d="M21 20.5h6M8.5 19.5 5.5 17M39.5 19.5l3-2.5"/>
                </g>
                <circle cx="14.7" cy="22" r="1.9" fill="#14161d"/>
                <circle cx="33.2" cy="22" r="1.9" fill="#14161d"/>
                <path d="M16 31.5q8 6 16 0" fill="none" stroke="#14161d" strokeWidth="2.4" strokeLinecap="round"/>
                <g fill="#ffffff" stroke="#14161d" strokeWidth="1.3">
                  <rect x="20.6" y="34.2" width="3.2" height="4.6" rx="0.7"/>
                  <rect x="24.2" y="34.2" width="3.2" height="4.6" rx="0.7"/>
                </g>
              </svg>) : (<span className="alch" aria-hidden="true">☿</span>)}
        </button>
      )}
        <TickRail />

      <MagneticDock label="sections">
      {biomes.filter((item) => item.id !== 'intro').map((item) => (
          <a key={item.id} href={`#${item.id}`} className={biome === item.id ? 'on' : undefined}>
            {item.label}
          </a>
        ))}
      </MagneticDock>
    </>
  )
}
