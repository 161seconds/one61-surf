// Shells to pick up on the way, a coin each. A shell keeps its place along the beach and its height on the face, so the wave
// carries it towards the land as it passes. They lie in lines that show when to climb and when to drop. No WebGL, no DOM.
import { crestFrame, surface } from './wave.js'
import { random, smooth } from './math.js'

export const REACH = 1.2, CHEST = 0.9                              // metres from the middle of the body, and how high above the board that is
const GAP = 3, LINE = 7, PAUSE = 8, SIGHT = 52                      // metres between two shells, shells in a line, places left empty after it, metres ahead
const LOW = 0.22, HIGH = 0.78                                      // the lines swing between these heights on the face (0 = trough, 1 = crest)
const HOOP = { shells: 5, q: 0.5, lift: 3, reach: 1.9 }            // some hang over the lip in an arch instead, only for people in the air: face widths, metres
const TUBE = { from: 9, to: 24, height: 0.24 }                     // and some lie ahead of a rider inside the tube
const CARVE = 0.3, FADE = 0.05                                     // new lines are for people who go up and down the face: by how much, forgotten per second
const FLIGHT = 0.4                                                 // seconds a shell takes to fly off once it is caught

const TAU = 2 * Math.PI, S = {}
export function createShells(seed = 11) {
  const rnd = random(seed)
  let all, next, phase, line, plain, low, high, inner, last, row
  const lay = (at, h, more) => all.push({ at, h, x: at, y: 0, z: 0, size: 0, turn: 0, seed: 0.6, line, age: 0, got: 0, ...more })

  // Where the water of its height is by now: walk along the beach and across the crest until both are right.
  function settle(s, r) {
    const { w, waveX } = r, fresh = s.gx === undefined
    if (fresh) { s.gx = s.at; s.gz = r.gz - (s.at - r.x) * 0.7 }
    let q = 0, sin, cos
    for (let i = 0; i < (fresh ? 14 : 3); i++) {
      surface(w, s.gx, s.gz, waveX, S);[sin, cos] = crestFrame(w, -s.gz)
      q = S.wf * (s.lift ? HOOP.q : Math.acosh(1 / Math.sqrt(s.h)))
      const dx = s.at - 0.4 * sin - S.x
      s.gx += dx; s.gz -= (S.q + dx * sin - q) / cos
    }
    surface(w, s.gx, s.gz, waveX, S)
    s.x = S.x + 0.4 * sin; s.z = S.z + 0.4 * cos; s.y = s.lift ? S.H + s.lift : S.y + 0.5          // just off the water, however steep it is
    return S.k < 0.3
  }

  const shells = {
    get all() { return all },
    clear() { all = []; next = null; phase = 0.9; line = 0; plain = 0; low = 1; high = 0; inner = 0; last = -1; row = 0 },
    // Lays what is coming into sight, moves everything with the wave and hands over what the rider touches.
    update(r, dt) {
      const events = []
      if (r.state !== 'ride') { for (const s of all) { s.size = Math.max(0, s.size - 3 * dt); if (s.size) settle(s, r) } all = all.filter(s => s.size); return events }
      const { height } = r; low = Math.min(height, low + FADE * dt); high = Math.max(height, high - FADE * dt); next ??= r.x + 26
      while (next < r.x + SIGHT && high - low > CARVE) {
        next = Math.max(next, r.x + 26); line++
        const pace = TAU * GAP / (46 + 16 * rnd()), top = Math.cos(phase + pace * 2) < -0.72 && plain > 1, n = top ? HOOP.shells : LINE
        for (let i = 0; i < n; i++) lay(next + i * GAP, LOW + (HIGH - LOW) * (0.5 - 0.5 * Math.cos(phase + i * pace)), top && { lift: HOOP.lift - 0.2 * (i - 2) ** 2 })
        plain = top ? 0 : plain + 1; next += (n + PAUSE) * GAP; phase += (n + PAUSE) * pace
      }
      if (r.covered) for (inner = Math.max(inner, r.x + TUBE.from); inner < r.x + TUBE.to; inner += GAP) {
        if (all.every(s => Math.abs(s.at - inner) > 0.8 * GAP)) lay(inner, TUBE.height + 0.06 * Math.sin(inner / 4), { tube: true, line: -1 })
      }

      all = all.filter(s => {
        s.age += dt; s.turn = 0.3 * s.at + 2.6 * r.t
        if (s.got) { s.got += dt; s.y += 4 * dt; s.x += r.vx * dt; s.z += r.vz * dt; s.turn += 14 * s.got; s.size = 1 - s.got / FLIGHT; return s.size > 0 }
        const open = settle(s, r); s.size = smooth(0, 0.4, s.age)
        if ((!s.lift || r.air && r.trick) && Math.hypot(s.x - r.x, s.y - r.y - CHEST, s.z - r.z) < (s.lift ? HOOP.reach : REACH)) {
          s.got = dt; r.shells++; row = s.line === last ? row + 1 : 1; last = s.line; events.push({ type: 'shell', row, high: !!s.lift })
        }
        return open && s.at > r.x - 7
      })
      return events
    },
  }
  shells.clear()
  return shells
}
