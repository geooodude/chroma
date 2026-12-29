import { useEffect, useMemo, useState } from 'react'
import { audio } from './audio/engine'
import { OrganismCanvas } from './organism/OrganismCanvas'
import { formatSeed, visitSeed } from './organism/seed'
import { Journey } from './journey/Journey'
import { Cursor } from './journey/Cursor'

export default function App() {
  const [entered, setEntered] = useState(false)
  const [muted, setMuted] = useState(true)
  const seed = useMemo(() => visitSeed(), [])

  useEffect(() => {
    history.scrollRestoration = 'manual'
    window.scrollTo(0, 0)
    if (window.location.hash) {
      history.replaceState(null, '', window.location.pathname + window.location.search)
    }
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
    const sync = () => audio.setReduced(motion.matches)
    sync()
    motion.addEventListener('change', sync)
    return () => motion.removeEventListener('change', sync)
  }, [])

  const enter = async (withSound: boolean) => {
    await audio.unlock(withSound)
    if (withSound) audio.thock()
    setMuted(audio.isMuted())
    window.scrollTo(0, 0)
    setEntered(true)
  }

  const toggleMute = async () => {
    if (muted) {
      await audio.unlock(true)
      setMuted(false)
      return
    }
    audio.setMuted(true)
    setMuted(true)
  }

  return (
    <div className={entered ? 'stage entered' : 'stage'}>
      <Cursor />
      <OrganismCanvas seedLabel={formatSeed(seed)} />
      <Journey
        entered={entered}
        muted={muted}
        onEnter={enter}
        onExit={() => setEntered(false)}
        onToggleMute={toggleMute}
      />
    </div>
  )
}
