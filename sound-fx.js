// Realistic procedural Web Audio API sound effects (SFX) for the 3D IoT simulator.
// Uses filtered noise transients + resonant body impulses (zero external audio files, single AudioContext).

const MUTE_STORAGE_KEY = 'sim3d-sfx-muted'
let audioCtx = null
let noiseBuffer = null
let muted = readMutedPreference()
const lastPlayed = new Map()

function readMutedPreference() {
  try {
    return typeof localStorage !== 'undefined' && localStorage.getItem(MUTE_STORAGE_KEY) === '1'
  } catch {
    return false
  }
}

function getAudioContext() {
  if (typeof window === 'undefined') return null
  const Ctx = window.AudioContext || window.webkitAudioContext
  if (!Ctx) return null
  if (!audioCtx) audioCtx = new Ctx()
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {})
  }
  return audioCtx
}

function getNoiseBuffer(ctx) {
  if (noiseBuffer && noiseBuffer.sampleRate === ctx.sampleRate) return noiseBuffer
  const length = Math.floor(ctx.sampleRate * 0.25)
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate)
  const data = buffer.getChannelData(0)
  for (let i = 0; i < length; i++) {
    data[i] = Math.random() * 2 - 1
  }
  noiseBuffer = buffer
  return buffer
}

export function isSoundMuted() {
  return muted
}

export function setSoundMuted(nextMuted) {
  muted = Boolean(nextMuted)
  if (muted) stopAllContinuousSounds()
  try {
    localStorage.setItem(MUTE_STORAGE_KEY, muted ? '1' : '0')
  } catch {
    // Ignore storage quota / private mode errors
  }
  return muted
}

export function toggleSoundMuted() {
  const next = setSoundMuted(!muted)
  if (!next) playSfx('switchOn', { force: true })
  return next
}

function playTone(ctx, {
  type = 'sine',
  startFreq = 440,
  endFreq = startFreq,
  duration = 0.06,
  delay = 0,
  volume = 0.08,
  attack = 0.004,
} = {}) {
  const now = ctx.currentTime + delay
  const osc = ctx.createOscillator()
  const gain = ctx.createGain()
  osc.type = type
  osc.frequency.setValueAtTime(startFreq, now)
  if (endFreq !== startFreq) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration)
  }
  gain.gain.setValueAtTime(0.0001, now)
  gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, volume), now + Math.min(attack, duration * 0.3))
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration)
  osc.connect(gain)
  gain.connect(ctx.destination)
  osc.start(now)
  osc.stop(now + duration + 0.015)
}

function playNoise(ctx, {
  duration = 0.03,
  delay = 0,
  volume = 0.12,
  filterType = 'bandpass',
  startFreq = 2000,
  endFreq = startFreq,
  q = 2.5,
  attack = 0.002,
} = {}) {
  const now = ctx.currentTime + delay
  const src = ctx.createBufferSource()
  src.buffer = getNoiseBuffer(ctx)

  const filter = ctx.createBiquadFilter()
  filter.type = filterType
  filter.Q.setValueAtTime(q, now)
  filter.frequency.setValueAtTime(startFreq, now)
  if (endFreq !== startFreq) {
    filter.frequency.exponentialRampToValueAtTime(Math.max(60, endFreq), now + duration)
  }

  const gain = ctx.createGain()
  gain.gain.setValueAtTime(0.0001, now)
  gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, volume), now + Math.min(attack, duration * 0.25))
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration)

  src.connect(filter)
  filter.connect(gain)
  gain.connect(ctx.destination)
  src.start(now)
  src.stop(now + duration + 0.015)
}

const SFX_PRESETS = {
  // Subtle modern UI tap (crisp damped impulse, no musical beep)
  click(ctx) {
    playNoise(ctx, { duration: 0.014, volume: 0.09, filterType: 'bandpass', startFreq: 2600, endFreq: 1400, q: 1.8 })
    playTone(ctx, { type: 'sine', startFreq: 520, endFreq: 220, duration: 0.022, volume: 0.045, attack: 0.002 })
  },

  // Physical PCB tactile push-button (SW1 / Reset / Boot): sharp metallic dome snap
  tactile(ctx) {
    playNoise(ctx, { duration: 0.012, volume: 0.2, filterType: 'bandpass', startFreq: 4200, endFreq: 2200, q: 2.2 })
    playTone(ctx, { type: 'triangle', startFreq: 1650, endFreq: 580, duration: 0.016, volume: 0.075, attack: 0.001 })
    playNoise(ctx, { duration: 0.014, delay: 0.022, volume: 0.1, filterType: 'bandpass', startFreq: 3100, endFreq: 1700, q: 2.0 })
  },

  // Slide / toggle power switch ON: friction + crisp plastic latch
  switchOn(ctx) {
    playNoise(ctx, { duration: 0.018, volume: 0.12, filterType: 'bandpass', startFreq: 1800, endFreq: 2800, q: 1.5 })
    playNoise(ctx, { duration: 0.016, delay: 0.018, volume: 0.22, filterType: 'bandpass', startFreq: 3600, endFreq: 1900, q: 2.4 })
    playTone(ctx, { type: 'sine', startFreq: 420, endFreq: 720, duration: 0.028, delay: 0.018, volume: 0.06, attack: 0.002 })
  },

  // Slide / toggle power switch OFF: slightly deeper mechanical clack
  switchOff(ctx) {
    playNoise(ctx, { duration: 0.016, volume: 0.12, filterType: 'bandpass', startFreq: 2200, endFreq: 1200, q: 1.6 })
    playNoise(ctx, { duration: 0.02, delay: 0.016, volume: 0.2, filterType: 'bandpass', startFreq: 2400, endFreq: 1100, q: 2.2 })
    playTone(ctx, { type: 'sine', startFreq: 360, endFreq: 180, duration: 0.032, delay: 0.016, volume: 0.065, attack: 0.002 })
  },

  // Realistic physical wire / JST plug-in: pin slide friction -> housing thump -> latch snap (no musical beep)
  wireConnect(ctx) {
    // 1) Pin sliding into socket friction
    playNoise(ctx, { duration: 0.028, volume: 0.14, filterType: 'bandpass', startFreq: 1400, endFreq: 2500, q: 1.4, attack: 0.006 })
    // 2) Plastic housing seating thump against PCB header
    playTone(ctx, { type: 'sine', startFreq: 210, endFreq: 85, duration: 0.024, delay: 0.024, volume: 0.13, attack: 0.001 })
    playNoise(ctx, { duration: 0.018, delay: 0.024, volume: 0.18, filterType: 'lowpass', startFreq: 1100, endFreq: 380, q: 1.0, attack: 0.001 })
    // 3) Crisp plastic/metal latch click
    playNoise(ctx, { duration: 0.011, delay: 0.03, volume: 0.26, filterType: 'bandpass', startFreq: 4600, endFreq: 2600, q: 2.8, attack: 0.001 })
  },

  // Realistic physical wire unplug: latch release -> pin pull-out friction
  wireDisconnect(ctx) {
    // 1) Subtle latch release click
    playNoise(ctx, { duration: 0.01, volume: 0.16, filterType: 'bandpass', startFreq: 3400, endFreq: 1900, q: 2.4, attack: 0.001 })
    // 2) Pin sliding out friction + tiny hollow pop
    playNoise(ctx, { duration: 0.032, delay: 0.008, volume: 0.15, filterType: 'bandpass', startFreq: 2300, endFreq: 850, q: 1.5, attack: 0.003 })
    playTone(ctx, { type: 'sine', startFreq: 290, endFreq: 110, duration: 0.022, delay: 0.012, volume: 0.075, attack: 0.002 })
  },

  // Placing a 3D hardware module onto the workbench: warm matte thud + light plastic tap
  place(ctx) {
    playTone(ctx, { type: 'sine', startFreq: 165, endFreq: 72, duration: 0.065, volume: 0.14, attack: 0.002 })
    playNoise(ctx, { duration: 0.028, volume: 0.16, filterType: 'lowpass', startFreq: 850, endFreq: 260, q: 1.1 })
    playNoise(ctx, { duration: 0.012, delay: 0.004, volume: 0.09, filterType: 'bandpass', startFreq: 2100, endFreq: 1200, q: 2.0 })
  },

  // Removing a part / clearing circuit: soft lift-off & desk brush
  remove(ctx) {
    playNoise(ctx, { duration: 0.065, volume: 0.13, filterType: 'bandpass', startFreq: 1400, endFreq: 480, q: 1.3 })
    playTone(ctx, { type: 'sine', startFreq: 240, endFreq: 110, duration: 0.06, volume: 0.065, attack: 0.004 })
  },

  // USB Type-C plug-in: metallic two-stage click + subtle device ready chime
  usbPlug(ctx) {
    playNoise(ctx, { duration: 0.012, volume: 0.15, filterType: 'highpass', startFreq: 2800, endFreq: 3600, q: 1.2 })
    playNoise(ctx, { duration: 0.016, delay: 0.024, volume: 0.22, filterType: 'bandpass', startFreq: 3400, endFreq: 1900, q: 2.6 })
    playTone(ctx, { type: 'sine', startFreq: 587.33, endFreq: 587.33, duration: 0.055, delay: 0.05, volume: 0.045 })
    playTone(ctx, { type: 'sine', startFreq: 880, endFreq: 880, duration: 0.08, delay: 0.105, volume: 0.05 })
  },

  // Short circuit: crackle and a falling buzz
  short(ctx) {
    playNoise(ctx, { duration: 0.28, volume: 0.35, filterType: 'bandpass', startFreq: 3200, endFreq: 300, q: 0.8 })
    playTone(ctx, { type: 'sawtooth', startFreq: 220, endFreq: 55, duration: 0.32, volume: 0.09 })
  },

  // USB Type-C unplug: metallic release + soft disconnect tone
  usbUnplug(ctx) {
    playNoise(ctx, { duration: 0.02, volume: 0.16, filterType: 'bandpass', startFreq: 2900, endFreq: 1400, q: 1.8 })
    playTone(ctx, { type: 'sine', startFreq: 660, endFreq: 660, duration: 0.055, delay: 0.035, volume: 0.045 })
    playTone(ctx, { type: 'sine', startFreq: 440, endFreq: 440, duration: 0.08, delay: 0.09, volume: 0.045 })
  },

  // Simulation start: subtle hardware relay click + clean embedded boot-up tone
  run(ctx) {
    playNoise(ctx, { duration: 0.012, volume: 0.12, filterType: 'bandpass', startFreq: 3200, endFreq: 1800, q: 2.2 })
    playTone(ctx, { type: 'sine', startFreq: 523.25, endFreq: 523.25, duration: 0.065, delay: 0.02, volume: 0.055 })
    playTone(ctx, { type: 'triangle', startFreq: 783.99, endFreq: 1046.5, duration: 0.11, delay: 0.08, volume: 0.05 })
  },

  // Simulation stop: soft relay release + gentle power-down
  stop(ctx) {
    playNoise(ctx, { duration: 0.012, volume: 0.1, filterType: 'bandpass', startFreq: 2200, endFreq: 1100, q: 2.0 })
    playTone(ctx, { type: 'sine', startFreq: 520, endFreq: 310, duration: 0.11, delay: 0.018, volume: 0.05 })
  },

  // Error / Short circuit / Warning: brief electrical buzz-crackle + low alert pulse
  error(ctx) {
    playNoise(ctx, { duration: 0.055, volume: 0.14, filterType: 'bandpass', startFreq: 1800, endFreq: 900, q: 1.4 })
    playTone(ctx, { type: 'sawtooth', startFreq: 150, endFreq: 130, duration: 0.09, volume: 0.045 })
    playTone(ctx, { type: 'sawtooth', startFreq: 135, endFreq: 110, duration: 0.11, delay: 0.1, volume: 0.045 })
  },

  // Electromagnetic Relay energize: crisp metallic contact snap ("แต๊ก!")
  relayOn(ctx) {
    playNoise(ctx, { duration: 0.011, volume: 0.28, filterType: 'bandpass', startFreq: 4400, endFreq: 2100, q: 2.6, attack: 0.001 })
    playTone(ctx, { type: 'triangle', startFreq: 1450, endFreq: 420, duration: 0.016, volume: 0.09, attack: 0.001 })
    playTone(ctx, { type: 'sine', startFreq: 260, endFreq: 110, duration: 0.02, volume: 0.08, attack: 0.001 })
  },

  // Electromagnetic Relay release: slightly softer spring-return click
  relayOff(ctx) {
    playNoise(ctx, { duration: 0.012, volume: 0.2, filterType: 'bandpass', startFreq: 3200, endFreq: 1400, q: 2.3, attack: 0.001 })
    playTone(ctx, { type: 'triangle', startFreq: 980, endFreq: 310, duration: 0.016, volume: 0.065, attack: 0.001 })
  },

  // SG90 / Servo Motor gear whir ("วื้ด" สั้นๆ)
  servoMove(ctx) {
    playTone(ctx, { type: 'sawtooth', startFreq: 480, endFreq: 640, duration: 0.085, volume: 0.028, attack: 0.01 })
    playNoise(ctx, { duration: 0.09, volume: 0.09, filterType: 'bandpass', startFreq: 2200, endFreq: 3000, q: 3.2, attack: 0.008 })
  },

  // Mission complete celebration chime (warm 3-note arpeggio)
  missionComplete(ctx) {
    playTone(ctx, { type: 'sine', startFreq: 523.25, endFreq: 523.25, duration: 0.09, delay: 0, volume: 0.07 })
    playTone(ctx, { type: 'sine', startFreq: 659.25, endFreq: 659.25, duration: 0.09, delay: 0.08, volume: 0.075 })
    playTone(ctx, { type: 'triangle', startFreq: 783.99, endFreq: 1046.5, duration: 0.18, delay: 0.16, volume: 0.08 })
  },
}

const THROTTLE_MS = {
  click: 40,
  tactile: 45,
  wireConnect: 60,
  wireDisconnect: 60,
  place: 60,
  remove: 60,
  error: 180,
  relayOn: 35,
  relayOff: 35,
  servoMove: 95,
}

// Continuous actuator sound loops (DC Motor, Mini Fan, Water Pump).
// Created on demand and completely stopped when idle or muted so zero CPU is used at rest.
const continuousLoops = {
  motor: null,
  fan: null,
  pump: null,
}

function stopLoop(key) {
  const loop = continuousLoops[key]
  if (!loop) return
  continuousLoops[key] = null
  try {
    const now = loop.ctx.currentTime
    loop.gain.gain.cancelScheduledValues(now)
    loop.gain.gain.setTargetAtTime(0.0001, now, 0.025)
    setTimeout(() => {
      try {
        loop.sources.forEach(s => s.stop?.())
        loop.gain.disconnect()
      } catch {
        // Ignore already-stopped nodes
      }
    }, 110)
  } catch {
    // Ignore audio context errors
  }
}

export function stopAllContinuousSounds() {
  stopLoop('motor')
  stopLoop('fan')
  stopLoop('pump')
}

function updateMotorLoop(speed) {
  const s = Math.max(0, Math.min(1, Number(speed) || 0))
  if (muted || s <= 0.01) {
    stopLoop('motor')
    return
  }
  const ctx = getAudioContext()
  if (!ctx) return
  if (!continuousLoops.motor) {
    const osc = ctx.createOscillator()
    const filter = ctx.createBiquadFilter()
    const gain = ctx.createGain()
    osc.type = 'sawtooth'
    filter.type = 'lowpass'
    filter.Q.value = 1.8
    gain.gain.setValueAtTime(0.0001, ctx.currentTime)
    osc.connect(filter)
    filter.connect(gain)
    gain.connect(ctx.destination)
    osc.start()
    continuousLoops.motor = { ctx, osc, filter, gain, sources: [osc] }
  }
  const { osc, filter, gain } = continuousLoops.motor
  const now = ctx.currentTime
  osc.frequency.setTargetAtTime(95 + s * 145, now, 0.05)
  filter.frequency.setTargetAtTime(260 + s * 520, now, 0.05)
  gain.gain.setTargetAtTime(0.018 + s * 0.024, now, 0.05)
}

function updateFanLoop(speed) {
  const s = Math.max(0, Math.min(1, Number(speed) || 0))
  if (muted || s <= 0.01) {
    stopLoop('fan')
    return
  }
  const ctx = getAudioContext()
  if (!ctx) return
  if (!continuousLoops.fan) {
    const noise = ctx.createBufferSource()
    noise.buffer = getNoiseBuffer(ctx)
    noise.loop = true
    const filter = ctx.createBiquadFilter()
    filter.type = 'bandpass'
    filter.Q.value = 0.9
    const gain = ctx.createGain()
    gain.gain.setValueAtTime(0.0001, ctx.currentTime)
    noise.connect(filter)
    filter.connect(gain)
    gain.connect(ctx.destination)
    noise.start()
    continuousLoops.fan = { ctx, filter, gain, sources: [noise] }
  }
  const { filter, gain } = continuousLoops.fan
  const now = ctx.currentTime
  filter.frequency.setTargetAtTime(420 + s * 680, now, 0.06)
  gain.gain.setTargetAtTime(0.02 + s * 0.035, now, 0.06)
}

function updatePumpLoop(active, pouring) {
  if (muted || !active) {
    stopLoop('pump')
    return
  }
  const ctx = getAudioContext()
  if (!ctx) return
  if (!continuousLoops.pump) {
    const hum = ctx.createOscillator()
    hum.type = 'triangle'
    hum.frequency.value = 105
    const humFilter = ctx.createBiquadFilter()
    humFilter.type = 'lowpass'
    humFilter.frequency.value = 260

    const waterNoise = ctx.createBufferSource()
    waterNoise.buffer = getNoiseBuffer(ctx)
    waterNoise.loop = true
    const waterFilter = ctx.createBiquadFilter()
    waterFilter.type = 'bandpass'
    waterFilter.frequency.value = 1150
    waterFilter.Q.value = 1.2
    const waterGain = ctx.createGain()
    waterGain.gain.value = 0.0001

    const gain = ctx.createGain()
    gain.gain.setValueAtTime(0.0001, ctx.currentTime)

    hum.connect(humFilter)
    humFilter.connect(gain)
    waterNoise.connect(waterFilter)
    waterFilter.connect(waterGain)
    waterGain.connect(gain)
    gain.connect(ctx.destination)

    hum.start()
    waterNoise.start()
    continuousLoops.pump = { ctx, waterGain, gain, sources: [hum, waterNoise] }
  }
  const { waterGain, gain } = continuousLoops.pump
  const now = ctx.currentTime
  gain.gain.setTargetAtTime(0.04, now, 0.06)
  waterGain.gain.setTargetAtTime(pouring ? 0.55 : 0.14, now, 0.08)
}

export function syncActuatorSounds({ motorSpeed = 0, fanSpeed = 0, pumpActive = false, pumpPouring = false } = {}) {
  try {
    updateMotorLoop(motorSpeed)
    updateFanLoop(fanSpeed)
    updatePumpLoop(pumpActive, pumpPouring)
  } catch {
    // Gracefully ignore browser audio restrictions
  }
}

export function playSfx(name, { force = false } = {}) {
  if (!force && muted) return
  const preset = SFX_PRESETS[name]
  if (!preset) return
  const nowMs = performance.now()
  const minGap = THROTTLE_MS[name] ?? 50
  const prevMs = lastPlayed.get(name) ?? 0
  if (nowMs - prevMs < minGap) return
  lastPlayed.set(name, nowMs)
  try {
    const ctx = getAudioContext()
    if (!ctx) return
    preset(ctx)
  } catch {
    // Gracefully ignore browser audio restrictions
  }
}

export function initUiClickSounds() {
  if (typeof document === 'undefined') return
  document.addEventListener('click', event => {
    const target = event.target?.closest?.('button, summary, [role="button"]')
    // Handlers run first and may disable the button (last page, last undo). It was still a real click.
    if (!target) return
    if (target.dataset.sfx === 'none' || target.dataset.sfx === 'custom') return
    playSfx('click')
  }, { passive: true })
}
