// Classroom weather curves, not measured forecasts. One simulated day is 86400 s.
const day = 86400
const speeds = [1, 5, 10, 60]
const skies = { sun: 'ฟ้าใส', cloud: 'เมฆมาก', rain: 'ฝนตก', fog: 'หมอก' }
const scenarios = { ...skies, heatwave: 'คลื่นความร้อน', drought: 'แล้งจัด' }
const initial = () => ({
  start: 8 * 3600, time: 8 * 3600, speed: 1, auto: false, paused: false,
  weather: 'sun', event: null,
})

function timeLabel(seconds) {
  return [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60]
    .map(n => String(n).padStart(2, '0')).join(':')
}

function readings(state, seconds) {
  const hour = state.time / 3600
  const sun = Math.max(0, Math.sin(Math.PI * (hour - 6) / 12))
  const warmth = (1 + Math.cos(Math.PI * (hour - 14) / 12)) / 2
  const weather = state.weather
  // Light transmission, temperature adjustment, humidity adjustment.
  const [transmission, deltaTemp, deltaHumid] = {
    sun: [1, 0, 0], cloud: [0.55, -2, 10], rain: [0.25, -4, 35],
    fog: [0.35, -3, 40], heatwave: [1, 8, -15], drought: [1, 5, -35],
  }[weather]
  return {
    seconds, hour, weather, paused: state.paused, auto: state.auto,
    light: Math.round(100 * sun * transmission),
    temp: Math.round(22 + 12 * warmth + deltaTemp),
    humid: Math.min(100, Math.round(81 - 28 * warmth + deltaHumid)),
    rain: weather === 'rain',
  }
}

export function createEnvironment({ container, onChange = () => {} } = {}) {
  let state = initial()
  let dev = false
  let render = () => {}
  let populate = () => {}

  function restore(saved) {
    state = initial()
    if (saved && typeof saved === 'object') {
      for (const key of ['start', 'time']) {
        if (Number.isFinite(saved[key]) && saved[key] >= 0 && saved[key] < day) state[key] = saved[key]
      }
      if (speeds.includes(saved.speed)) state.speed = saved.speed
      state.auto = saved.auto === true
      state.paused = saved.paused === true
      if (typeof saved.weather === 'string' && Object.hasOwn(dev ? scenarios : skies, saved.weather)) {
        state.weather = saved.weather
      }
      const e = saved.event
      if (dev && typeof e?.weather === 'string' && Object.hasOwn(scenarios, e.weather) &&
          Number.isFinite(e.remaining) && e.remaining > 0 && e.remaining <= day) {
        state.event = { weather: e.weather, remaining: e.remaining }
      }
    }
    render(true)
  }

  function setDevMode(value) {
    dev = value === true
    if (!dev) {
      state.event = null
      if (!Object.hasOwn(skies, state.weather)) state.weather = 'sun'
    }
    populate()
    render(true)
  }

  function serialize() {
    return { ...state, event: state.event && { ...state.event } }
  }

  function tick(delta = 0) {
    const seconds = !state.paused && Number.isFinite(delta) && delta > 0
      ? Math.min(delta, day) * state.speed : 0
    state.time = (state.time + seconds) % day
    if (state.event && (state.event.remaining -= seconds) <= 0) {
      state.weather = state.event.weather
      state.event = null
      state.auto = true
      render(true)
    }
    const result = readings(state, seconds)
    render(false, result)
    return result
  }

  if (container) {
    // Only static, application-owned markup. Restored values use DOM properties.
    container.innerHTML = `
      <details class="env-clock">
        <summary>เวลาและอากาศ <span data-clock="time"></span></summary>
        <div class="env-fields">
          <label class="env-auto"><input type="checkbox" data-clock="auto"> ใช้อากาศอัตโนมัติ</label>
          <div class="env-pair">
            <label>เวลาเริ่มต้น<input type="time" data-clock="start" required></label>
            <label>ความเร็ว<select data-clock="speed"></select></label>
          </div>
          <div class="env-pair">
            <button type="button" data-clock="pause"></button>
            <button type="button" data-clock="reset">เริ่มเวลาใหม่</button>
          </div>
          <label>สภาพอากาศ<select data-clock="weather"></select></label>
          <div class="env-meters" data-clock="meters">
            <span>แสง<b data-clock="light"></b></span>
            <span>อุณหภูมิ<b data-clock="temp"></b></span>
            <span>ความชื้น<b data-clock="humid"></b></span>
          </div>
          <p data-clock="note"></p>
          <fieldset data-clock="teacher" hidden>
            <legend>เหตุการณ์ของผู้สอน</legend>
            <label>เปลี่ยนอากาศเป็น<select data-clock="next"></select></label>
            <label>หลังจากนี้ (วินาทีจำลอง)<input data-clock="delay" type="number" value="60" min="1" max="86400" required></label>
            <button type="button" data-clock="schedule"></button>
            <span data-clock="pending"></span>
          </fieldset>
        </div>
      </details>`
    const el = Object.fromEntries([...container.querySelectorAll('[data-clock]')].map(node => [node.dataset.clock, node]))
    const options = obj => Object.entries(obj).map(([value, label]) => new Option(label, value))
    el.speed.replaceChildren(...speeds.map(speed => new Option('×' + speed, String(speed))))
    populate = () => {
      el.weather.replaceChildren(...options(dev ? scenarios : skies))
      el.teacher.hidden = !dev
      el.next.replaceChildren(...options(dev ? scenarios : {}))
      el.delay.value = '60'
    }
    const text = (node, value) => {
      if (node.textContent !== value) node.textContent = value
    }
    render = (refresh, r = readings(state, 0)) => {
      text(el.time, (state.paused ? 'Ⅱ ' : r.hour >= 6 && r.hour < 18 ? '☀ ' : '☾ ') + timeLabel(state.time))
      text(el.light, r.light + '%')
      text(el.temp, r.temp + '°C')
      text(el.humid, r.humid + '%')
      const e = state.event
      text(el.pending, e ? scenarios[e.weather] + ' ใน ' + Math.ceil(e.remaining) + ' วินาที' : '')
      if (!refresh) return
      el.start.value = timeLabel(state.start)
      el.speed.value = String(state.speed)
      el.auto.checked = state.auto
      el.pause.textContent = state.paused ? 'เดินเวลาต่อ' : 'พักเวลา'
      el.weather.value = state.weather
      el.weather.disabled = !state.auto
      el.meters.hidden = !state.auto
      el.note.textContent = 'เวลาเดินเมื่อกด Run · ' + (state.auto ? 'แสงและอากาศเปลี่ยนตามเวลา' : 'ปรับค่าเองในแท็บปรับค่า')
      el.schedule.textContent = e ? 'ยกเลิกเหตุการณ์' : 'ตั้งเหตุการณ์'
      el.delay.disabled = el.next.disabled = !!e
      if (e) el.next.value = e.weather
    }
    function changed(resetTime = false) {
      render(true)
      onChange(resetTime)
    }
    el.auto.onchange = () => {
      state.auto = el.auto.checked
      if (!state.auto) state.event = null
      changed()
    }
    el.start.onchange = () => {
      if (!el.start.validity.valid) return render(true)
      state.time = state.start = el.start.valueAsNumber / 1000
      changed(true)
    }
    el.speed.onchange = () => { state.speed = Number(el.speed.value); changed() }
    el.pause.onclick = () => { state.paused = !state.paused; changed() }
    el.reset.onclick = () => { state.time = state.start; state.event = null; changed(true) }
    el.weather.onchange = () => {
      if (!Object.hasOwn(dev ? scenarios : skies, el.weather.value)) return
      state.weather = el.weather.value
      changed()
    }
    el.schedule.onclick = () => {
      if (!dev) return
      if (state.event) state.event = null
      else {
        if (!el.delay.reportValidity()) return
        state.event = { weather: el.next.value, remaining: el.delay.valueAsNumber }
        state.auto = true
      }
      changed()
    }
    setDevMode(false)
  }

  return { tick, serialize, restore, setDevMode, get auto() { return state.auto }, get paused() { return state.paused } }
}
