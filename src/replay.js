// Plays the film of the best trick, round after round: three cameras one after the other, slow round the finest moment, foam over the lens between them.
import { J } from './body.js'
import { school } from './dolphins.js'
import { LEAD } from './reel.js'
import { createDirector } from './shots.js'
import { createDrops } from './spray.js'
import { LIP_Q, crestFrame, crestX, curtainAt, dropTime, surface } from './wave.js'
import { clamp, lerp3, mix, norm, smooth } from './math.js'

const STEP = 1 / 30, WIPE = 0.3, SLOW = 2.9          // seconds: a step of the run-up nobody sees, for the foam to come or go, that the slow part should last
const CLEAR = 3                                     // metres: a dolphin that would come closer to the lens stays out of the round

// Where the cameras fly: metres from the rider, degrees round from straight ahead towards the land, metres above the board, field of view.
// One without numbers is the camera of the game, ahead of the rider or behind. The best comes first, and the first three that see the rider are used.
const SIDES = {
  turn: [['from the sea', 7, -25, 1.4, 45], ['from the water', 6, 35, -1.8, 45], ['from the land', 9, 80, -3, 42]],
  tube: [['into the tube', 'ahead'], ['from inside', 'behind'], ['from the sea', 9, -8, 2.5, 44], ['from the channel', 12, 20, 0.8, 36]],
  air: [['from the sea', 7, -20, 0.3, 48], ['from behind', 7, 140, -1.6, 48], ['from the water', 6, 30, -2.2, 48]],
}
const DRIFT = 6 * Math.PI / 180                     // they swing round the rider a little, so far in a second
const side = peak => ([name, far, turn, up, fov]) => fov ? ({ name, seconds: Infinity, fov: fov * Math.PI / 180, lead: 0, soft: 0.05, place(r) {
  const a = turn * Math.PI / 180 + DRIFT * (r.t - peak); return [r.x + far * Math.cos(a), r.y + up, r.z + far * Math.sin(a)]
} }) : { name, seconds: Infinity, front: far === 'ahead' }
// Whether the lip hangs down between a camera and the rider.
function covered({ w, waveX, x, y, z }, [ex, ey, ez], steps = 30) {
  let last = 0
  for (let i = 1; i <= steps; i++) {
    const k = i / steps, p = mix(ex, x, k), h = mix(ey, y + 1, k), q = mix(ez, z, k), { tau, H, wf } = surface(w, p, q, waveX, S)
    const now = tau < 0 || tau > w.cave || tau < dropTime(H, h) || h > LIP_Q * H ? 0 : (p - waveX - crestX(w, -q)) * crestFrame(w, -q)[0] < curtainAt(w, H, wf, h) ? 1 : -1
    if (now && last && now !== last) return true; last = now
  }
  return false
}
const S = {}, sees = ({ frames, from, to, peak }) => ({ place }) => {
  if (!place) return true
  const some = frames.filter((f, i) => f.t >= from && f.t <= to && i % 6 === 0), hidden = some.filter(f => covered(f.r, place(f.r)))
  return hidden.length < some.length * 0.12 && !hidden.some(f => Math.abs(f.t - peak) < 0.2)
}
// Between two pictures of the film every number is somewhere between theirs.
const blend = (a, b, k) => { const o = { ...a }; for (const n in a) if (typeof a[n] === 'number') o[n] = mix(a[n], b[n], k); return o }

// For the paper: the finest moment, or the closest to it at which the lip does not hang in front of the face.
export function createStill(clip, track) {
  const take = late => { const one = createReplay({ ...clip, peak: clamp(clip.peak + late, clip.from, clip.to) }, { still: true, track }); one.update(0); return one }
  for (const late of [0, -0.3, 0.3, -0.6, 0.6, -0.9, 0.9]) { const one = take(late), [x, y, z] = one.pose.joints.slice(J.head * 3, J.head * 3 + 3); if (!covered({ ...one.r, x, y: y - 1, z }, one.view.eye, 60)) return one }
  return take(0)
}

// track: { clear(), mark(r, pose, dt) } hears of the run-up that nobody sees. still: only the finest moment. open: no foam before the first picture.
export function createReplay(clip, { still = false, open = false, track } = {}) {
  const { frames, to, peak, slow: [a, b] } = clip, from = still ? peak : clip.from, rate = clamp((b - a) / SLOW, 0.3, 0.6)
  const drops = createDrops(29), shots = SIDES[clip.kind].map(side(peak)).filter(sees(clip)).slice(0, 3), director = createDirector({ still, shots }), pose = { joints: new Float64Array(frames[0].joints.length), board: {} }
  let t = null, i = 0, close = null
  const replay = {
    clip, pose, drops, r: null, clock: 0, dt: 0, events: [], white: 0, pass: 0, rounds: 0, peak: false,
    get name() { return director.name }, get view() { return director.view },
    get dolphins() { return school(frames[i].leaps.filter(l => !close.has(l)), t) },
    get done() { return (replay.pass + (t - from) / (to - from)) / shots.length },          // share of the round
    restart() { t = null; replay.rounds = 0 },
    update(dt) {
      const first = t === null; replay.events = []; replay.peak = replay.dt = 0
      if (first) roll(0); else if (still) return
      else if (t >= to) { const next = (replay.pass + 1) % shots.length; if (!next) replay.rounds++; roll(next) }
      if (still) { replay.peak = true; return }
      const was = t, events = forward(Math.min(to, t + dt * mix(1, rate, smooth(a - 0.25, a, t) * (1 - smooth(b, b + 0.25, t)))))
      replay.dt = t - was; replay.white = Math.max(0, 1 - Math.min(open && !replay.pass ? WIPE : t - from, to - t) / WIPE)
      if (!replay.pass) { replay.events = events; replay.peak = was < peak && t >= peak }
    },
  }
  return replay

  // The next camera starts early, so that the spray is in the air and the track on the water when the foam clears.
  function roll(n) {
    replay.pass = n; i = 0; close = crowding(n); drops.clear(); track?.clear(); director.reset(n); t = Math.max(frames[0].t, from - LEAD)
    while (t < from) { const was = t; forward(Math.min(from, t + STEP)); track?.mark(replay.r, pose, t - was) }
  }
  // The leaps that would lead right past the lens of camera n.
  function crowding(n) {
    const near = new Set(), scout = createDirector({ still, shots }); if (!frames.some(f => f.leaps.length)) return near
    scout.reset(n)
    for (let k = 3; k < frames.length; k += 3) {
      const { r, t, leaps } = frames[k]; scout.update(r, t - frames[k - 3].t); const { eye } = scout.view
      for (const l of leaps) if (school([l], t).some(d => Math.hypot(d.x - eye[0], d.y - eye[1], d.z - eye[2]) < CLEAR)) near.add(l)
    }
    return near
  }
  function forward(now) {
    const events = [], dt = now - t; t = now
    while (i < frames.length - 2 && frames[i + 1].t <= t) events.push(...frames[++i].events)
    const p = frames[i], q = frames[i + 1], k = p.r.w === q.r.w ? clamp((t - p.t) / (q.t - p.t), 0, 1) : 0
    const r = replay.r = blend(p.r, q.r, k); r.c = blend(p.r.c, q.r.c, k); r.slip = p.r.slip.map((v, n) => mix(v, q.r.slip[n], k)); replay.clock = mix(p.clock, q.clock, k)
    for (let n = 0; n < pose.joints.length; n++) pose.joints[n] = mix(p.joints[n], q.joints[n], k)
    pose.board.pos = lerp3(p.board.pos, q.board.pos, k); for (const n of ['fwd', 'up', 'right']) pose.board[n] = norm(lerp3(p.board[n], q.board[n], k))
    drops.update(r, pose, events, dt); director.update(r, dt)
    return events
  }
}
