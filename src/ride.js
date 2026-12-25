// The rider: a board sliding on the moving wave. Gravity pulls it down the face, the rail stops it slipping sideways,
// drag eats the speed. No WebGL and no DOM in here, so the whole ride can run in tests.
import { G, bumpAt, contact, crestFrame, crestX, curtainAt, dropTime, placeAt, restAt, surface } from './wave.js'
import { BOARDS } from './gear.js'

const TRIM = 0.42                       // height on the face (0 = trough, 1 = crest) the board settles at by itself
const TURN = 2.7, SNAP = 5, SPIN = 7    // steering, lip-turn and spin rates, rad/s; the board changes them a little
const DRAG = 0.0165, GRIP = 7.5, TOP_SPEED = 22
const COMBO_TIME = 4.5

const clamp = (x, a, b) => Math.min(b, Math.max(a, x))
const ease = (dt, tau) => 1 - Math.exp(-dt / tau)

export function newRide(w, { waveX = 0, board = BOARDS[0] } = {}) {
  const s = w.breakLine(waveX + crestX(w, w.breakS)) + 6, [x, z] = restAt(w, s, 3.4, waveX)
  const r = { w, waveX, board, slip: [0, 0], state: 'ride', cause: '', t: 0, x, y: 0, z, vx: w.V, vy: 0, vz: 0, gx: x, gz: z,
    yaw: 0, yawRate: 0, climb: 0, height: 0, ahead: 0, speed: w.V, side: 0, gap: 0, nx: 0, ny: 1, nz: 0,
    air: false, trick: false, airT: 0, spin: 0, snapping: false, steer: 0, stalling: false, covered: false, tubeT: 0, held: 0,
    score: 0, tricks: 0, shells: 0, combo: 1, comboT: 0, last: '', worth: 1, distance: 0, longestTube: 0, events: [], c: {} }
  touch(r); land(r); r.height = r.y / r.c.H
  return r
}

const touch = r => {
  const c = contact(r.w, r.x, r.y, r.z, r.waveX, r.gx, r.gz, r.c)
  r.gx = c.gx; r.gz = c.gz; r.gap = c.gap; r.nx = c.nx; r.ny = c.ny; r.nz = c.nz
  r.ahead = -c.tau * r.w.V * r.w.cosB   // metres of open face between the rider and the breaking lip
}
// Is somebody with the board at height y under the lip? Compares with the falling curtain of water at body height.
export function roofed(w, c, y) {
  const age = clamp(c.tau, 0, w.fall) * (1 - c.k)
  return age > 0.15 && dropTime(c.H, y + 1.4) < age && c.n < curtainAt(w, c.H, c.wf, y + 0.8)
}
const land = r => { r.x = r.c.x; r.y = r.c.y; r.z = r.c.z; r.gap = 0 }

// A different move raises the multiplier. The same one again leaves it as it was and pays less every time.
function award(r, type, points, extra) {
  const linked = r.comboT > 0, again = linked && type === r.last
  if (!again) r.combo = linked ? Math.min(5, r.combo + 1) : 1
  r.worth = again ? Math.max(0.2, r.worth * 0.75) : 1
  r.last = type; r.comboT = COMBO_TIME
  points = Math.round(points * r.worth) * r.combo
  r.score += points; r.tricks += points
  r.events.push({ type, points, combo: r.combo, ...extra })
}

function fall(r, cause) {
  if (r.tubeT > 0.5) endTube(r)
  r.state = 'fall'; r.cause = cause; r.fallT = 0
  r.events.push({ type: 'fall', cause })
}

// A point (x, z) that travels with the wave and moves along whenever a new seabed shifts the rider. Cameras hang on it.
export const anchor = r => [r.waveX + r.slip[0], r.slip[1]]

// Swaps the sea under a moving rider: they keep their place on the face, as many seconds from the break and as far from
// the crest as before, while the wave itself moves in or out over the new seabed.
export function retune(r, w) {
  const { c } = r, old = { x: c.x, y: c.y, z: c.z }, back = r.w.V, ahead = r.x - r.waveX
  const line = placeAt(w, c.tau), q = clamp(c.q, -25, 25) * w.section(line) / c.wf
  // The wave reads its table at the crest, so walk from there square to the crest to the rider's own distance offshore.
  let s = -r.gz, sin, cos
  for (let i = 0; i < 4; i++) { [sin, cos] = crestFrame(w, s); s = line + bumpAt(w, r.gx - q * sin) - q * cos }
  r.w = w
  r.waveX = r.gx - crestX(w, s) - q / crestFrame(w, s)[0]
  r.gz = -s
  surface(w, r.gx, r.gz, r.waveX, c)
  r.x += c.x - old.x; r.y += c.y - old.y; r.z += c.z - old.z
  r.slip = [r.slip[0] + r.x - r.waveX - ahead, r.slip[1] + c.z - old.z]
  for (const v of ['vx', 'vy', 'vz']) r[v] *= w.V / back
  touch(r)
}

function endTube(r) {
  r.longestTube = Math.max(r.longestTube, r.tubeT)
  if (r.tubeT > 0.5) award(r, 'tube', 250 * r.tubeT, { seconds: r.tubeT })
  r.tubeT = 0
}

const before = {}
export function step(r, input, dt) {
  const { w } = r
  r.events.length = 0; r.t += dt
  if (r.state === 'fall') { r.fallT += dt; r.waveX += w.V * dt; return }
  const press = input.jump && !r.held; r.held = input.jump; r.stalling = !!input.stall
  r.vy -= G * dt

  if (r.air) {
    r.airT += dt
    // Let go of the keys and the board drifts round to the nearest clean landing.
    const straight = Math.round(r.spin / (2 * Math.PI)) * 2 * Math.PI
    // The arrow that climbed to the lip does not count: only one pressed in the air spins the board.
    if (Math.sign(input.steer) !== Math.sign(r.steer)) r.steer = 0
    r.spin += input.steer && r.trick && !r.steer ? input.steer * SPIN * r.board.spin * dt : (straight - r.spin) * ease(dt, 0.22)
  } else {
    // Heading: 0 points along the beach, negative climbs the face, positive drops down it.
    let want
    const top = (r.climb > 0 && r.height + 0.28 * r.climb > 0.93) || r.ny < 0.42
    if (top && r.yaw < 0.2 && !r.snapping) {
      r.snapping = true
      award(r, 'turn', 40 + 9 * r.speed + 60 * Math.max(0, -r.yaw))
    }
    // The lip throws the board back down the face; a fresh key press takes over again.
    if (r.height < 0.58 || (input.steer && input.steer !== r.steer)) r.snapping = r.snapping && top
    if (r.snapping) want = clamp((0.8 - r.yaw) * 7, -SNAP, SNAP) * r.board.turn
    else {
      if (input.steer) want = input.steer * TURN * r.board.turn
      else {
        const lead = clamp((7 - r.ahead) * 0.03, -0.25, 0.2)
        want = clamp((clamp(1.5 * (r.height - TRIM) + 0.4 * r.climb + lead, -1, 1) - r.yaw) * 3.4, -2.4, 2.4)
      }
    }
    r.steer = input.steer
    r.yawRate += (want - r.yawRate) * ease(dt, 0.09)
    r.yaw = clamp(r.yaw + r.yawRate * dt, -1.75, 1.3)

    // Board axes in the plane of the water.
    let fx = Math.cos(r.yaw), fy = 0, fz = Math.sin(r.yaw)
    const d = fx * r.nx + fz * r.nz
    fx -= d * r.nx; fy -= d * r.ny; fz -= d * r.nz
    const l = 1 / Math.hypot(fx, fy, fz); fx *= l; fy *= l; fz *= l
    const sx = fy * r.nz - fz * r.ny, sy = fz * r.nx - fx * r.nz, sz = fx * r.ny - fy * r.nx
    // Water near the crest travels with the wave and carries the board along.
    const carry = 0.5 * w.V * w.sinB * clamp(r.height, 0, 1) ** 2, wx = carry * w.sinB, wz = carry * w.cosB
    const vx = r.vx - wx, vz = r.vz - wz
    const along = vx * fx + r.vy * fy + vz * fz, slip = vx * sx + r.vy * sy + vz * sz
    const stance = input.stall ? 5 : input.pump ? 0.55 : 1
    // Quiet help: the board runs a little freer near the white water and heavier far out on the shoulder.
    const help = input.stall ? 1 : 1 + 0.45 * clamp((r.ahead - 9) / 8, -0.8, 1.8)
    const brake = along * (1 - 1 / (1 + DRAG / r.board.glide * stance * help * Math.abs(along) * dt))
    // The rail turns most of the sideways slip into forward speed.
    const stop = slip * ease(dt, 1 / (GRIP * clamp(r.ny / 0.4, 0.15, 1))), kept = 0.8 * (Math.hypot(along, slip) - Math.hypot(along, slip - stop))
    // Leaning hard through the bottom of the face drives the board forward.
    const drive = r.height < 0.5 && Math.abs(r.yawRate) > 1.3 && !input.stall ? 3.2 * dt : 0
    const gain = Math.sign(along || 1) * kept - brake + drive
    r.vx += fx * gain - sx * stop; r.vy += fy * gain - sy * stop; r.vz += fz * gain - sz * stop
    r.side = slip
    // A breaking lip pushes the turning board forward, back onto the face.
    const shove = r.snapping ? 7 * clamp(1.6 - r.c.q, 0, 2.5) * dt : 0
    r.vx += shove * w.sinB; r.vz += shove * w.cosB
  }

  let jumped = false
  if (press && !r.air) {
    jumped = r.air = r.trick = true; r.airT = 0; r.spin = 0
    r.vy = Math.max(r.vy, 0) * 0.6 + 4.6
    // Keep pace with the wave, or it slides away underneath before the board comes down.
    const behind = w.V * w.sinB + 0.7 - (r.vx * w.sinB + r.vz * w.cosB)
    if (behind > 0) { r.vx += behind * w.sinB; r.vz += behind * w.cosB }
    r.events.push({ type: 'jump' })
  }

  r.x += r.vx * dt; r.y += r.vy * dt; r.z += r.vz * dt
  const lastX = r.waveX; r.waveX += w.V * dt
  if (r.air) { r.gx = r.x; r.gz = r.z } else { r.gx += r.vx * dt; r.gz += r.vz * dt }
  touch(r)
  const { c } = r
  surface(w, c.gx, c.gz, lastX, before)
  const rn = (r.vx - (c.x - before.x) / dt) * r.nx + (r.vy - (c.y - before.y) / dt) * r.ny + (r.vz - (c.z - before.z) / dt) * r.nz

  if (r.air) {
    if (r.gap <= 0 && r.ny < 0.1) {   // bumped into the roof of the tube
      land(r)
      r.vx -= Math.min(rn, 0) * r.nx; r.vy -= Math.min(rn, 0) * r.ny; r.vz -= Math.min(rn, 0) * r.nz
    } else if (r.gap <= 0 && !jumped) {
      const spins = Math.round(r.spin / (2 * Math.PI)), off = Math.abs(r.spin - spins * 2 * Math.PI)
      land(r)
      r.vx -= Math.min(rn, 0) * r.nx; r.vy -= Math.min(rn, 0) * r.ny; r.vz -= Math.min(rn, 0) * r.nz
      r.air = false; r.spin = 0; r.yaw = clamp(r.yaw, -0.6, 0.6)
      if (off > 1.2) return fall(r, 'crooked')
      if (r.trick && r.airT > 0.35) award(r, 'air', 80 + 160 * r.airT + 450 * Math.abs(spins), { spins: Math.abs(spins), seconds: r.airT })
    }
  } else {
    const wall = r.ny < 0.1, push = wall ? Math.min(rn, 0) : rn
    if (!wall || r.gap < 0) land(r)
    r.vx -= push * r.nx; r.vy -= push * r.ny; r.vz -= push * r.nz
    if (wall) { r.air = true; r.trick = false; r.airT = 0; r.spin = 0 }   // the face went past vertical: free fall
  }
  const fast = Math.hypot(r.vx, r.vy, r.vz) / TOP_SPEED
  if (fast > 1) { r.vx /= fast; r.vy /= fast; r.vz /= fast }

  const height = r.y / c.H
  r.climb += ((height - r.height) / dt - r.climb) * ease(dt, 0.08); r.height = height
  r.speed = Math.hypot(r.vx, r.vy, r.vz); r.distance += r.vx * dt
  r.comboT -= dt; if (r.comboT <= 0) r.combo = 1

  r.covered = roofed(w, c, r.y)
  if (r.covered) r.tubeT += dt
  else if (r.tubeT > 0) endTube(r)
  r.score += r.vx * dt * (r.covered ? 5 : 1)

  if (c.k > 0.45 && c.q < c.reach && r.gap < 1) return fall(r, 'swallowed')
  if (c.q < -2 && !r.air) return fall(r, 'lost')
}
