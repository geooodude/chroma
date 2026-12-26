import {
  canEmit,
  CHIME_DURATION,
  pitchFromVelocity,
  THOCK_DURATION,
  TICK_DURATION,
} from './cues'

type HoldVoice = {
  osc: OscillatorNode
  gain: GainNode
}

class AudioEngine {
  private ctx: AudioContext | null = null
  private master: GainNode | null = null
  private bed: GainNode | null = null
  private drone: OscillatorNode[] = []
  private droneGain: GainNode | null = null
  private droneFilter: BiquadFilterNode | null = null
  private droneLfo: OscillatorNode | null = null
  private droneLfoGain: GainNode | null = null
  private track: AudioBufferSourceNode | null = null
  private hold: HoldVoice | null = null
  private unlocked = false
  private muted = true
  private reduced = false
  private lastBiome = ''
  private droneFullAt = 0
  private shaper: WaveShaperNode | null = null
  private dryGain: GainNode | null = null
  private wetGain: GainNode | null = null
  private staticGain: GainNode | null = null
  private textmode = false

  setReduced(reduced: boolean) {
    this.reduced = reduced
    this.applyMaster()
    if (reduced) this.stopHold()
  }

  setMuted(muted: boolean) {
    this.muted = muted
    this.applyMaster()
    this.setTextmode(this.textmode)
    if (muted) this.stopHold()
  }

  isMuted() {
    return this.muted
  }

  async unlock(withSound: boolean) {
    this.reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    this.muted = !withSound || this.reduced
    if (!this.ctx) {
      this.ctx = new AudioContext()
      this.master = this.ctx.createGain()
      this.bed = this.ctx.createGain()
      this.bed.gain.value = 1
      this.bed.connect(this.master)
      this.shaper = this.ctx.createWaveShaper()
      this.shaper.curve = this.distortionCurve(0.5)
      this.dryGain = this.ctx.createGain()
      this.wetGain = this.ctx.createGain()
      this.wetGain.gain.value = 0
      this.master.connect(this.dryGain)
      this.dryGain.connect(this.ctx.destination)
      this.master.connect(this.shaper)
      this.shaper.connect(this.wetGain)
      this.wetGain.connect(this.ctx.destination)
      // looping static bed, silent until textmode
      const noiseBuf = this.ctx.createBuffer(1, this.ctx.sampleRate * 2, this.ctx.sampleRate)
      const data = noiseBuf.getChannelData(0)
      for (let i = 0; i < data.length; i += 1) data[i] = (Math.random() * 2 - 1) * (Math.random() < 0.08 ? 1 : 0.25)
      const noise = this.ctx.createBufferSource()
      noise.buffer = noiseBuf
      noise.loop = true
      const noiseFilter = this.ctx.createBiquadFilter()
      noiseFilter.type = 'bandpass'
      noiseFilter.frequency.value = 2400
      noiseFilter.Q.value = 0.6
      this.staticGain = this.ctx.createGain()
      this.staticGain.gain.value = 0
      noise.connect(noiseFilter)
      noiseFilter.connect(this.staticGain)
      this.staticGain.connect(this.ctx.destination)
      noise.start()
    }
    if (this.ctx.state === 'suspended') await this.ctx.resume()
    this.unlocked = true
    this.applyMaster()
    if (!this.muted) this.startDrone()
  }

  private distortionCurve(amount: number) {
    const curve = new Float32Array(256)
    for (let i = 0; i < 256; i += 1) {
      const x = (i / 128) - 1
      curve[i] = amount === 0 ? x : Math.tanh(x * (1 + amount * 6)) / Math.tanh(1 + amount * 6)
    }
    return curve
  }

  setTextmode(on: boolean) {
    this.textmode = on
    if (!this.ctx) return
    const t = this.ctx.currentTime
    if (this.dryGain) this.dryGain.gain.setTargetAtTime(on ? 0 : 1, t, 0.35)
    if (this.wetGain) this.wetGain.gain.setTargetAtTime(on ? 0.8 : 0, t, 0.35)
    if (this.staticGain) {
      this.staticGain.gain.setTargetAtTime(on && !this.muted ? 0.004 : 0, t, 0.6)
    }
  }

  tick(velocity: number) {
    if (!this.ready()) return
    if (this.textmode) this.blip(pitchFromVelocity(velocity), TICK_DURATION, 0.035, 'square')
    else this.blip(pitchFromVelocity(velocity) * 0.5, 0.09, 0.016, 'sine')
  }

  hover() {
    if (!this.ready()) return
    if (this.textmode) this.blip(740, 0.045, 0.022, 'triangle')
    else this.blip(520, 0.07, 0.008, 'sine')
  }

  thock() {
    if (!this.ready()) return
    if (this.textmode) this.blip(180, THOCK_DURATION, 0.06, 'sine')
    else this.blip(120, 0.16, 0.035, 'sine')
    this.duck()
  }

  // deep pulse synced to the geo-fill ripple
  pulse() {
    if (!this.ready() || !this.ctx || !this.master) return
    const t = this.ctx.currentTime
    const osc = this.ctx.createOscillator()
    const gain = this.ctx.createGain()
    osc.type = 'sine'
    osc.frequency.setValueAtTime(64, t)
    osc.frequency.exponentialRampToValueAtTime(30, t + 1.1)
    gain.gain.setValueAtTime(0.0001, t)
    gain.gain.exponentialRampToValueAtTime(0.22, t + 0.06)
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 1.3)
    osc.connect(gain)
    gain.connect(this.master)
    osc.start(t)
    osc.stop(t + 1.4)
    this.duck()
  }

  chime(biome: string) {
    if (!this.ready()) return
    if (!biome || biome === this.lastBiome) return
    this.lastBiome = biome
    this.droneMood(biome)
    if (this.textmode) this.blip(196, CHIME_DURATION, 0.04, 'square')
    else this.blip(147, 0.5, 0.025, 'sine')
    this.duck()
  }

  press() {
    if (!this.ready() || !this.ctx || !this.master || this.hold) return
    const osc = this.ctx.createOscillator()
    const gain = this.ctx.createGain()
    osc.type = 'sine'
    osc.frequency.value = 92
    gain.gain.value = 0.0001
    osc.connect(gain)
    gain.connect(this.master)
    osc.start()
    gain.gain.exponentialRampToValueAtTime(0.03, this.ctx.currentTime + 0.18)
    this.hold = { osc, gain }
  }

  bend(hold: number) {
    if (!this.hold || !this.ctx) return
    this.hold.osc.frequency.setTargetAtTime(92 + hold * 70, this.ctx.currentTime, 0.05)
  }

  release() {
    if (!this.hold) return
    this.stopHold()
    this.tick(40)
  }

  async loadTrack(file: File) {
    if (!this.ctx || !this.bed) await this.unlock(!this.muted)
    if (!this.ctx || !this.bed) return
    const buffer = await this.ctx.decodeAudioData(await file.arrayBuffer())
    this.stopDrone()
    if (this.track) {
      try {
        this.track.stop()
      } catch {
        /* already stopped */
      }
    }
    const source = this.ctx.createBufferSource()
    source.buffer = buffer
    source.loop = true
    source.connect(this.bed)
    source.start()
    this.track = source
  }

  private ready() {
    return canEmit({
      unlocked: this.unlocked,
      muted: this.muted,
      reduced: this.reduced,
    })
  }

  private applyMaster() {
    if (!this.master || !this.ctx) return
    const open = this.ready()
    this.master.gain.setTargetAtTime(open ? 1.35 : 0.0001, this.ctx.currentTime, 0.03)
    if (open && !this.track && !this.droneGain) this.startDrone()
    if (!open) this.stopDrone()
  }

  private startDrone() {
    if (!this.ctx || !this.bed || this.track || this.droneGain) return
    // the prototype's drone: detuned sub pair + triangle harmonics through a
    // resonant lowpass that slowly breathes (LFO on cutoff)
    const filter = this.ctx.createBiquadFilter()
    filter.type = 'lowpass'
    filter.frequency.value = 320
    filter.Q.value = 6
    const gain = this.ctx.createGain()
    gain.gain.value = 0.0001
    filter.connect(gain)
    gain.connect(this.bed)
    this.droneFullAt = this.ctx.currentTime + 4.6
    gain.gain.linearRampToValueAtTime(0.016, this.ctx.currentTime + 3.2)
    gain.gain.linearRampToValueAtTime(0.05, this.ctx.currentTime + 4.6)
    const ctx = this.ctx
    ;[55, 55.7, 110.3, 164.8].forEach((freq, i) => {
      const osc = ctx.createOscillator()
      osc.type = i < 2 ? 'sine' : 'triangle'
      osc.frequency.value = freq
      osc.connect(filter)
      osc.start()
      this.drone.push(osc)
    })
    const lfo = this.ctx.createOscillator()
    lfo.frequency.value = 0.07
    const lfoGain = this.ctx.createGain()
    lfoGain.gain.value = 180
    lfo.connect(lfoGain)
    lfoGain.connect(filter.frequency)
    lfo.start()
    this.drone.push(lfo)
    this.droneGain = gain
    this.droneFilter = filter
    this.droneLfo = lfo
    this.droneLfoGain = lfoGain
    this.droneMood(this.lastBiome || 'intro')
  }

  // the bed shifts character per screen: cutoff, resonance, breath rate
  private droneMood(biome: string) {
    if (!this.ctx || !this.droneFilter || !this.droneLfo || !this.droneLfoGain) return
    const moods: Record<string, { cutoff: number; q: number; breath: number; depth: number; root: number; level: number }> = {
      intro: { cutoff: 320, q: 6, breath: 0.07, depth: 180, root: 1, level: 0.05 },
      work: { cutoff: 950, q: 4, breath: 0.12, depth: 420, root: 1.122, level: 0.058 },
      about: { cutoff: 135, q: 9, breath: 0.035, depth: 60, root: 0.891, level: 0.062 },
      credentials: { cutoff: 210, q: 13, breath: 0.05, depth: 90, root: 0.944, level: 0.045 },
      experiments: { cutoff: 1500, q: 15, breath: 0.3, depth: 800, root: 1.189, level: 0.052 },
      contact: { cutoff: 680, q: 5, breath: 0.08, depth: 300, root: 1.06, level: 0.06 },
    }
    const mood = moods[biome] ?? moods.intro
    const t = this.ctx.currentTime
    this.droneFilter.frequency.setTargetAtTime(mood.cutoff, t, 0.9)
    this.droneFilter.Q.setTargetAtTime(mood.q, t, 0.9)
    this.droneLfo.frequency.setTargetAtTime(mood.breath, t, 0.9)
    this.droneLfoGain.gain.setTargetAtTime(mood.depth, t, 0.9)
    if (this.droneGain && t >= this.droneFullAt) this.droneGain.gain.setTargetAtTime(mood.level, t, 0.9)
    const base = [55, 55.7, 110.3, 164.8]
    this.drone.slice(0, 4).forEach((osc, i) => {
      osc.frequency.setTargetAtTime(base[i] * mood.root, t, 1.1)
    })
  }

  private stopDrone() {
    for (const node of this.drone) {
      try {
        node.stop()
      } catch {
        node.disconnect()
      }
    }
    this.drone = []
    this.droneGain?.disconnect()
    this.droneGain = null
    this.droneFilter = null
    this.droneLfo = null
    this.droneLfoGain = null
  }

  private stopHold() {
    if (!this.hold || !this.ctx) return
    const { osc, gain } = this.hold
    gain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.03)
    osc.stop(this.ctx.currentTime + 0.08)
    this.hold = null
  }

  private duck() {
    if (!this.bed || !this.ctx) return
    const now = this.ctx.currentTime
    this.bed.gain.cancelScheduledValues(now)
    this.bed.gain.setValueAtTime(this.bed.gain.value, now)
    this.bed.gain.linearRampToValueAtTime(0.45, now + 0.04)
    this.bed.gain.linearRampToValueAtTime(1, now + 0.28)
  }

  private blip(freq: number, dur: number, gainValue: number, type: OscillatorType) {
    if (!this.ctx || !this.master) return
    const osc = this.ctx.createOscillator()
    const gain = this.ctx.createGain()
    osc.type = type
    osc.frequency.setValueAtTime(freq, this.ctx.currentTime)
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, freq * 0.62), this.ctx.currentTime + dur)
    gain.gain.setValueAtTime(gainValue, this.ctx.currentTime)
    gain.gain.exponentialRampToValueAtTime(0.0001, this.ctx.currentTime + dur)
    osc.connect(gain)
    gain.connect(this.master)
    osc.start()
    osc.stop(this.ctx.currentTime + dur + 0.02)
  }
}

export const audio = new AudioEngine()
