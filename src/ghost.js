// The best ride once more: a faint surfer on the same wave, and their points to measure oneself against. No WebGL, no DOM.
// A ride is kept as the rider's place on the wave, four times a second, so it can be surfed again on any sea and any stretch of the
// coast: seconds past breaking, distance from the crest in widths of the face, height above the water, heading, points.
import { roofed } from './ride.js'
import { contact, placeAt, spotAt, surface } from './wave.js'
import { clamp, mix, smooth } from './math.js'

export const RATE = 4, LONGEST = 240, SIZE = 7                     // looks a second, seconds that are kept, letters for each look
const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_', RIDE = new RegExp(`^(?:[\\w-]{${SIZE}}){4,${LONGEST * RATE + 1}}$`)
const TAU = 2 * Math.PI, wrap = a => a - TAU * Math.floor(a / TAU + 0.5)
const SCALES = [[-12, 4, 1024], [-1.5, 8.5, 512], [0, 9.45, 64], [-Math.PI, Math.PI * 31 / 32, 64], [0, 256, 2048]]      // lowest, highest, steps; points as their square root

function pack(values) {
  let n = 0, text = ''; SCALES.forEach(([low, high, steps], i) => { n = n * steps + Math.round(clamp(((values[i] || 0) - low) / (high - low), 0, 1) * (steps - 1)) })
  for (let i = 0; i < SIZE; i++) { text = LETTERS[n % 64] + text; n = Math.floor(n / 64) }
  return text
}
function unpack(text) {
  let n = 0; for (const letter of text) n = n * 64 + LETTERS.indexOf(letter)
  return SCALES.map((_, i) => i).reverse().map(i => { const [low, high, steps] = SCALES[i], k = n % steps; n = Math.floor(n / steps); return low + (high - low) * k / (steps - 1) }).reverse()
}

// Writes a ride down while it lasts; add() may be called as often as one likes.
export function createTrace() {
  let ride = '', looks = 0
  return {
    add({ t, c, air, gap, yaw, spin, score }) { if (t >= looks / RATE - 1e-9 && looks <= LONGEST * RATE) { looks++; ride += pack([c.tau, c.q / c.wf, air ? gap : 0, wrap(yaw + spin), Math.sqrt(Math.max(0, score))]) } },
    text: (seconds = LONGEST) => ride.slice(0, (seconds * RATE + 1) * SIZE),
  }
}
// The film of a written ride, or null for anything else.
export function read(text) {
  if (typeof text !== 'string' || !RIDE.test(text)) return null
  const looks = []; for (let i = 0; i < text.length; i += SIZE) looks.push(unpack(text.slice(i, i + SIZE)))
  return { looks, seconds: (looks.length - 1) / RATE }
}
const look = ({ looks }, i) => looks[clamp(i, 0, looks.length - 1)]
export function points(film, t) { const u = Math.min(t, film.seconds) * RATE, i = Math.floor(u); return mix(look(film, i)[4] ** 2, look(film, i + 1)[4] ** 2, u - i) }
// Between two looks everything runs on smoothly.
function at(film, t) {
  const u = Math.min(t, film.seconds) * RATE, i = Math.floor(u), k = u - i, four = [-1, 0, 1, 2].map(d => look(film, i + d))
  return [0, 1, 2, 3].map(n => {
    let [a, b, c, d] = four.map(v => v[n]); if (n === 3) { a = b + wrap(a - b); c = b + wrap(c - b); d = c + wrap(d - c) }
    return b + 0.5 * k * (c - a + k * (2 * a - 5 * b + 4 * c - d + k * (3 * (b - c) + d - a)))
  })
}

// Somebody on the water again, in the words of ride.js, so that the pose can be worked out as for the player; board: what they stand on.
export function createGhost(board) {
  const r = { board, state: 'ride', trick: true, stalling: false, spin: 0, c: {} }, S = {}; let left = 0, going = false
  const far = p => Math.hypot(r.x - p[0], r.y + 1 - p[1], r.z - p[2])
  return {
    // t: seconds since the start. Returns the rider, or null when their ride is over.
    update(film, w, waveX, t, dt) {
      left = film.seconds + 1 / RATE - t; if (left <= 0) { going = false; return null }
      const [tau, q, lift, yaw] = at(film, t), [gx, gz] = spotAt(w, tau, q * w.section(placeAt(w, tau)), waveX); surface(w, gx, gz, waveX, S)
      const c = contact(w, S.x, S.y, S.z, waveX, gx, gz, r.c), up = Math.max(0, lift), spot = [c.x + c.nx * up, c.y + c.ny * up, c.z + c.nz * up], step = Math.max(dt, 1e-3)
      const v = going ? [spot[0] - r.x, spot[1] - r.y, spot[2] - r.z].map(d => d / step) : [w.V, 0, 0]
      Object.assign(r, { w, waveX, t, x: spot[0], y: spot[1], z: spot[2], vx: v[0], vy: v[1], vz: v[2], gx: c.gx, gz: c.gz, nx: c.nx, ny: c.ny, nz: c.nz, yawRate: going ? wrap(yaw - r.yaw) / step : 0, yaw, air: up > 0.15, ahead: -c.tau * w.V * w.cosB, covered: roofed(w, c, spot[1]) })
      going = true; return r
    },
    // How much there is to be seen: nothing right beside the rider or the camera, less and less in the last second.
    shown: (rider, eye) => going ? smooth(0.8, 2.6, far(rider)) * smooth(2.5, 6, far(eye)) * smooth(0, 1, left) : 0,
  }
}

// The best ride of every place. store: { get(), set(value) } holds one string; it may throw when the browser forbids it.
export function createGhosts(store) {
  let all = new Map()
  function load() {
    try { for (const [place, it] of Object.entries(JSON.parse(store.get()) ?? {})) if (Number.isFinite(it?.score) && it.score > (all.get(place)?.score ?? 0) && read(it.ride)) all.set(place, { score: it.score, ride: it.ride }) } catch {}
    return all
  }
  load()
  return {
    best(place) { const it = all.get(place); return it ? { score: it.score, film: read(it.ride) } : null },
    // Keeps the ride if it is the best one so far, and says whether it was.
    offer(place, score, trace) {
      const ride = trace.text(); if (!(score > (load().get(place)?.score ?? 0)) || !read(ride)) return false
      all.set(place, { score, ride }); try { store.set(JSON.stringify(Object.fromEntries(all))) } catch {}
      return true
    },
  }
}
