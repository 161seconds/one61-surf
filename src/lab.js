// The seabed panel: a cut through the sea at the rider's place. Drag the sand or the swell and the wave follows.
import { DEEP, REEF, SHELF, depthAt, surface } from './wave.js'
import { RANGE } from './game.js'
import { clamp } from './math.js'

const PULL = 0.28 * 1.5 * (DEEP - SHELF)          // the handle rides at the same share of the reef ramp whatever its slope
export const reefHandle = sea => { const s = REEF + PULL / sea.slope; return { s, depth: depthAt(s, sea) } }
export const slopeAt = s => clamp(s > REEF ? PULL / (s - REEF) : 9, ...RANGE.slope)

export function wording(w) {
  if (w.hollow < 0.35) return 'Đáy thoải: sóng vỡ lăn tăn, hiền và dễ lướt.'
  if (w.hollow < 0.9) return 'Đáy vừa: mép sóng bắt đầu đổ, ống còn hẹp.'
  if (w.iribarren < 1.35) return 'Đáy dốc: mép sóng văng ra trước, cuộn thành ống.'
  return 'Đáy dựng đứng: sóng khựng lại rồi ném cả mảng nước, ống rộng và gắt.'
}

// The water along a line square to the beach through the rider: pairs of metres offshore and height.
const S = {}
export function sliceOf(r, reach) {
  const line = []
  for (let s = reach; s > -6; s -= s < 85 && s > 15 ? 0.25 : 1) { surface(r.w, r.gx, -s, r.waveX, S); line.push([-S.z, S.y]) }
  return line
}

// hourOf(place): the time of day the player left it at.
export function createLab(game, { onHour, hourOf }) {
  const $ = id => document.getElementById(id), root = $('lab'), canvas = $('slice'), kind = $('kind'), toggle = $('lab-toggle'), box = root.querySelector('.dials'), c = canvas.getContext('2d')
  const dials = { slope: $('slope-dial'), swell: $('swell-dial'), angle: $('angle-dial'), hour: $('hour-dial') }
  const show = {
    slope: v => `${Math.round(v * 100)}%`, swell: v => `${v.toLocaleString('vi-VN', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} m`, angle: v => `${Math.round(v)}°`,
    hour: v => `${Math.floor(v)}:${String(Math.floor(v % 1 * 60)).padStart(2, '0')}`,
  }
  const REACH = 122, DRY = 24                     // metres of sea and of dry sand in the picture
  let grab = null, view = null, said = ''
  const label = name => { const v = Number(dials[name].value), text = show[name](v); dials[name].parentElement.querySelector('output').textContent = text; dials[name].setAttribute('aria-valuetext', text) }
  const fill = () => { for (const n of ['slope', 'swell', 'angle']) { dials[n].value = game.goal[n]; label(n) } }
  for (const n of ['slope', 'swell', 'angle']) dials[n].addEventListener('input', () => { game.reshape({ [n]: Number(dials[n].value) }); label(n) })
  // Another place: its own sand, its own hours, the seabed as it was left there.
  function move() {
    const { place } = game, [from, to] = place.hours; Object.assign(dials.hour, { min: from, max: to, value: hourOf(place) }); label('hour'); fill(); box.style.color = place.panel[2]
  }
  move()
  dials.hour.addEventListener('input', () => label('hour')); dials.hour.addEventListener('change', () => onHour(Number(dials.hour.value)))

  const lab = {
    move,
    get open() { return !root.hidden },
    toggle(open = root.hidden) { root.hidden = !open; toggle.setAttribute('aria-expanded', String(open)); document.body.toggleAttribute('data-lab', open); if (open) fill() },
    draw() {
      if (root.hidden) return
      const dpr = Math.min(devicePixelRatio, 2), W = canvas.clientWidth, H = canvas.clientHeight
      if (canvas.width !== Math.round(W * dpr) || canvas.height !== Math.round(H * dpr)) { canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr) }
      const r = game.ride, { sea } = game, kx = W / (REACH + DRY), floor = H - box.offsetHeight - 25, sealine = H * 0.42, ky = (floor - sealine) / DEEP
      const X = s => (REACH - s) * kx, Y = y => sealine - y * ky
      view = { X, Y, kx, ky }
      c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, H); c.lineJoin = 'round'
      const water = sliceOf(r, REACH + 30), sand = []
      for (let s = REACH + 2; s >= 0; s -= 1) sand.push([s, -depthAt(s, sea)])
      for (let s = 0; s >= -DRY - 2; s -= 1) sand.push([s, 3.1 * (1 - Math.exp(s * 0.033)) * 1.2])
      const trace = pts => { c.beginPath(); pts.forEach(([s, y], i) => i ? c.lineTo(X(s), Y(y)) : c.moveTo(X(s), Y(y))) }
      trace(water); c.lineTo(X(-6), H); c.lineTo(0, H); c.closePath(); c.fillStyle = 'rgb(4 62 74 / .74)'; c.fill()
      trace(water); c.strokeStyle = '#f3f8f1'; c.lineWidth = 2.5; c.stroke()
      trace(sand); c.lineTo(W, H); c.lineTo(0, H); c.closePath(); c.fillStyle = game.place.panel[0]; c.fill()
      trace(sand); c.strokeStyle = game.place.panel[1]; c.lineWidth = 2; c.stroke()
      // Where the wave breaks: height against depth.
      const b = X(game.w.breakS); c.setLineDash([5, 6]); c.strokeStyle = 'rgb(243 248 241 / .6)'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(b, Y(game.w.breakHeight)); c.lineTo(b, Y(-game.w.breakDepth)); c.stroke(); c.setLineDash([])
      c.fillStyle = '#c4261d'; c.beginPath(); c.arc(X(-r.z), Y(r.y + 0.6), 5.5, 0, 7); c.fill(); c.strokeStyle = '#f3f8f1'; c.lineWidth = 2; c.stroke()
      const knob = (x, y, on, turn) => {
        c.save(); c.translate(x, y); c.rotate(turn); c.fillStyle = on ? '#f7bb3a' : '#f3f8f1'; c.strokeStyle = '#052f3a'; c.lineWidth = 2
        c.beginPath(); c.arc(0, 0, 13, 0, 7); c.fill(); c.stroke(); c.beginPath(); for (const k of [-1, 1]) { c.moveTo(k * 3, -4); c.lineTo(k * 7.5, 0); c.lineTo(k * 3, 4) } c.stroke(); c.restore()
      }
      const h = reefHandle(sea), top = Y(sea.swell); view.reef = [X(h.s), Y(-h.depth)]; view.swell = [X(REACH - 8), top]
      knob(...view.reef, grab === 'reef', 0); c.strokeStyle = 'rgb(243 248 241 / .5)'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(view.swell[0], Y(0)); c.lineTo(view.swell[0], top); c.stroke(); knob(...view.swell, grab === 'swell', Math.PI / 2)
      const text = wording(game.w); if (text !== said) kind.textContent = said = text
    },
  }
  const near = (e, p) => Math.hypot(e.offsetX - p[0], e.offsetY - p[1])
  canvas.addEventListener('pointerdown', e => {
    if (!view) return
    grab = near(e, view.swell) < 34 ? 'swell' : 'reef'; canvas.setPointerCapture(e.pointerId); drag(e)
  })
  canvas.addEventListener('pointermove', drag)
  for (const t of ['pointerup', 'pointercancel']) canvas.addEventListener(t, () => { grab = null })
  function drag(e) {
    if (!grab) return
    game.reshape(grab === 'reef' ? { slope: slopeAt(REACH - e.offsetX / view.kx) } : { swell: (view.Y(0) - e.offsetY) / view.ky }); fill()
  }
  toggle.addEventListener('click', e => { lab.toggle(); if (e.detail) toggle.blur() })       // detail is 0 when a key pressed the button
  root.addEventListener('pointerup', () => { if (root.contains(document.activeElement)) document.activeElement.blur() })
  return lab
}
