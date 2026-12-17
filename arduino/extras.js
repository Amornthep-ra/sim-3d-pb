// Serial Plotter line parser & Web Audio beep helper for NKP_ONE / Arduino simulator.

// Supports:
//  - "Soil:1420 Light:2800"
//  - "Soil=1420 | Water=26.5C | Light=800"
//  - "1200, 2400, 30"
//  - "1540"
export function parsePlotterLine(rawLine) {
  const line = String(rawLine ?? '').trim()
  if (!line) return null

  // 1) Labeled key:value or key=value pairs (supports English & Thai labels)
  const labeled = {}
  const pairRe = /([A-Za-zก-๙_][A-Za-zก-๙0-9_\s]{0,16}?)\s*[:=]\s*(-?\d+(?:\.\d+)?)/g
  let m
  let count = 0
  while ((m = pairRe.exec(line)) !== null) {
    const label = m[1].trim()
    const num = Number(m[2])
    if (label && Number.isFinite(num)) {
      labeled[label] = num
      count++
    }
  }
  if (count > 0) return labeled

  // 2) Pure CSV or space-separated numbers
  if (/^-?\d+(?:\.\d+)?(?:[\s,;]+-?\d+(?:\.\d+)?)*$/.test(line)) {
    const nums = line.split(/[\s,;]+/).map(Number).filter(Number.isFinite)
    if (nums.length > 0) {
      const out = {}
      nums.forEach((n, idx) => { out[`CH${idx + 1}`] = n })
      return out
    }
  }
  return null
}

let sharedAudioCtx = null

export function playBeepSound(freq = 880, durationMs = 140) {
  if (typeof window === 'undefined') return
  const AudioCtx = window.AudioContext || window.webkitAudioContext
  if (!AudioCtx) return
  try {
    if (!sharedAudioCtx) sharedAudioCtx = new AudioCtx()
    if (sharedAudioCtx.state === 'suspended') sharedAudioCtx.resume()
    const now = sharedAudioCtx.currentTime
    const dur = Math.max(0.03, Math.min(2.0, Number(durationMs) / 1000))
    const f = Math.max(120, Math.min(6000, Number(freq) || 880))
    const osc = sharedAudioCtx.createOscillator()
    const gain = sharedAudioCtx.createGain()
    osc.type = 'triangle'
    osc.frequency.setValueAtTime(f, now)
    gain.gain.setValueAtTime(0.001, now)
    gain.gain.exponentialRampToValueAtTime(0.14, now + 0.015)
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur)
    osc.connect(gain)
    gain.connect(sharedAudioCtx.destination)
    osc.start(now)
    osc.stop(now + dur + 0.02)
  } catch {
    // Gracefully ignore audio autoplay restrictions
  }
}
