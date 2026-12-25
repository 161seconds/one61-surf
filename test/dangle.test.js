// What hangs loose on the surfer: it swings, stays whole and lies on the body, whatever the ride does.
import test from 'node:test'
import assert from 'node:assert/strict'
import { BIND, BONES, J, PARTS, boneMatrices } from '../src/body.js'
import { createDangle } from '../src/dangle.js'
import { createPose } from '../src/pose.js'
import { newRide, step } from '../src/ride.js'
import { pilot } from '../src/pilot.js'
import { makeSwell } from '../src/wave.js'

const CALM = [0, 0, 0], CHEST = BONES.indexOf('chest')
const len = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), at = (p, i) => [p[i * 3], p[i * 3 + 1], p[i * 3 + 2]]
// A tail that hangs from the collarbone, and a loop round the neck whose front hangs free.
const tail = (more = {}) => ({ rest: Array.from({ length: 10 }, (_, i) => [0.01, 1.42 - 0.033 * i, 0.1]), held: i => i < 1, holder: CHEST, drag: 3, room: 0.02, ...more })
const loop = (more = {}) => ({ rest: Array.from({ length: 24 }, (_, i) => { const a = i / 24 * 2 * Math.PI, f = Math.max(0, Math.cos(a)); return [0.13 * Math.sin(a), 1.47 - 0.2 * f, -0.02 + 0.13 * Math.cos(a)] }), held: i => i >= 6 && i <= 18, holder: CHEST, closed: true, drag: 0.6, room: 0.03, ...more })
const body = (joints = BIND, base = [0, 0, 0]) => boneMatrices(joints, new Float32Array(BONES.length * 12), base)
const spots = d => Array.from({ length: d.points.length / 3 }, (_, i) => at(d.points, i))
// How deep a point lies inside the torso, seen from the bones that carry it.
const depth = (m, p) => Math.max(...PARTS.filter(({ id }) => /pelvis|spine|chest/.test(BONES[id])).map(({ id, at: far }) => { const o = id * 12, d = [0, 1, 2].map(k => p[k] - m[o + k * 4 + 3]); return -far(...[0, 1, 2].map(j => d[0] * m[o + j] + d[1] * m[o + 4 + j] + d[2] * m[o + 8 + j])) }))
const gaps = (d, closed) => spots(d).flatMap((p, i, all) => i + 1 < all.length ? [len(p, all[i + 1])] : closed ? [len(p, all[0])] : [])

test('left alone it hangs down from what holds it and comes to rest on the body', () => {
  for (const [strand, closed] of [[tail(), false], [loop(), true]]) {
    const d = createDangle(strand), m = body(); for (let i = 0; i < 240; i++) d.update(m, CALM, 1 / 60, CALM)
    const before = spots(d); d.update(m, CALM, 1 / 60, CALM); spots(d).forEach((p, i) => assert.ok(len(p, before[i]) < 2e-4, `point ${i} still moves ${len(p, before[i])} m a frame`))
    before.forEach((p, i) => { assert.ok(p.every(Number.isFinite)); assert.ok(depth(m, p) < 0.004 || strand.held(i), `point ${i} is ${depth(m, p).toFixed(3)} m inside`) })
    if (!closed) { const low = before.at(-1); assert.ok(low[1] < 1.42 - 0.033 * 9 + 0.02, `the end hangs at ${low[1].toFixed(3)}`); assert.ok(low[2] < 0.16, 'it does not stand off the belly') }
  }
})
test('it hangs still from the first frame on, there is nothing to settle', () => {
  const d = createDangle(tail()), m = body(); d.update(m, CALM, 1 / 60, CALM); const first = spots(d); for (let i = 0; i < 60; i++) d.update(m, CALM, 1 / 60, CALM); spots(d).forEach((p, i) => assert.ok(len(p, first[i]) < 0.006, `point ${i} sank ${len(p, first[i]).toFixed(4)} m`))
})
test('what is held stays exactly where it is held', () => {
  const s = tail(), d = createDangle(s), m = body(BIND, [0.3, 1, -0.2]); d.update(m, CALM, 1 / 60, [-9, 0, 4]); const want = s.rest[0].map((x, k) => x - [0.3, 1, -0.2][k]); assert.ok(len(at(d.points, 0), want) < 1e-5)
})

// The autopilot's ride, with everything seen from the neck, as the game does it.
function ride(strand, seconds, { dt = 1 / 60, wind = [-1, 0, -2.4], each = () => {}, keys = pilot } = {}) {
  const r = newRide(makeSwell()), pose = createPose(), d = createDangle(strand), m = new Float32Array(BONES.length * 12)
  for (let t = 0; t < seconds; t += dt) {
    const n = Math.ceil(dt * 120 - 1e-6); for (let k = 0; k < n; k++) step(r, keys(r), dt / n)
    pose.update(r, dt); const neck = at(pose.joints, J.neck); boneMatrices(pose.joints, m, neck); d.update(m, neck, dt, wind); each(d, m, r, t, neck)
  }
  return d
}
for (const [name, strand, closed] of [['a tail', tail(), false], ['a loop of flowers', loop(), true]]) test(`${name} stays whole and outside the body through a whole ride`, () => {
  const want = gaps({ points: Float64Array.from(strand.rest.flat()) }, closed), off = []; let inside = 0
  ride(strand, 40, { each(d, m) { off.push(Math.max(...gaps(d, closed).map((g, i) => Math.abs(g / want[i] - 1)))); spots(d).forEach((p, i) => { assert.ok(p.every(Number.isFinite)); if (!strand.held(i)) inside = Math.max(inside, depth(m, p)) }) } })
  // When an arm sweeps through in the middle of a trick a gap of three centimetres may give by one of them for a frame or two.
  off.sort((a, b) => a - b); assert.ok(off[Math.floor(off.length * 0.95)] < 0.1 && off.at(-1) < 0.35, `a gap is off by ${(off.at(-1) * 100).toFixed(0)}%`); assert.ok(inside < 0.02, `a point went ${(inside * 1000).toFixed(0)} mm into the body`)
})
// A cloth of nine by twelve points, held along its upper edge, that hangs down the back.
const ACROSS = 9, cape = (more = {}) => ({ across: ACROSS, rest: Array.from({ length: 108 }, (_, i) => { const s = i % ACROSS / 4 - 1, k = Math.floor(i / ACROSS) / 11; return [s * (0.15 + 0.2 * k), 1.45 - 0.8 * k, -0.14 - 0.03 * k] }), held: i => i < ACROSS, holder: CHEST, drag: 4, room: 0.02, ...more })
test('a cloth keeps its threads through a whole ride and stays outside the body', () => {
  const { rest, held } = cape(), pairs = rest.flatMap((_, i) => [...(i + 1) % ACROSS ? [[i, i + 1]] : [], ...i + ACROSS < rest.length ? [[i, i + ACROSS]] : []]).filter(([a, b]) => !(held(a) && held(b))), want = pairs.map(([a, b]) => len(rest[a], rest[b])), off = []; let inside = 0
  ride(cape(), 30, { each(d, m) { off.push(Math.max(...pairs.map(([a, b], i) => len(at(d.points, a), at(d.points, b)) / want[i] - 1))); spots(d).forEach((p, i) => { assert.ok(p.every(Number.isFinite)); if (!held(i)) inside = Math.max(inside, depth(m, p)) }) } })
  // An arm that sweeps up under it in a trick may pull one thread out for a frame or two.
  off.sort((a, b) => a - b); assert.ok(off[Math.floor(off.length * 0.95)] < 0.32 && off.at(-1) < 0.9, `a thread is ${(off[Math.floor(off.length * 0.95)] * 100).toFixed(0)}% too long, ${(off.at(-1) * 100).toFixed(0)}% at worst`); assert.ok(inside < 0.025, `a point went ${(inside * 1000).toFixed(0)} mm into the body`)
})
test('a cloth is as calm on slow computers as on fast screens', () => { for (const dt of [1 / 20, 1 / 30, 1 / 144]) ride(cape(), 6, { dt, each(d) { for (const x of d.points) assert.ok(Math.abs(x) < 1.1, `${x} m from the neck at ${(1 / dt).toFixed(0)} frames`) } }) })
test('something else that is worn can stand in the way of a cloth', () => {
  const m = body(), bar = (x, y, z) => Math.hypot(y - 1.05, z + 0.12) - 0.1, hang = more => { const d = createDangle(cape()); for (let i = 0; i < 90; i++) d.update(m, CALM, 1 / 60, CALM, 0, more); return Math.min(...spots(d).map(p => bar(...p))) }
  assert.ok(hang([]) < -0.03, 'nothing there: it hangs straight down'); assert.ok(hang([{ id: CHEST, at: bar }]) > -0.005, `${hang([{ id: CHEST, at: bar }])}`)
})
test('at speed a tail streams out behind the rider, and it flutters', () => {
  let back = 0, n = 0, sway = 0, last = null
  ride(tail(), 12, { each(d, m, r, t) { if (t < 1 || r.air) return; const a = at(d.points, 0), b = at(d.points, 9), v = Math.hypot(r.vx, r.vz), along = ((b[0] - a[0]) * r.vx + (b[2] - a[2]) * r.vz) / v; back += along; n++; if (last !== null) sway += Math.abs(b[1] - last); last = b[1] } })
  assert.ok(back / n < -0.1, `the end is ${(back / n).toFixed(2)} m behind the knot`); assert.ok(sway / n > 0.0015, `it moves ${(sway / n * 1000).toFixed(1)} mm a frame`)
})
test('slow computers and fast screens show the same: no blow-up at 20 or 240 frames a second', () => {
  for (const dt of [1 / 20, 1 / 30, 1 / 144, 1 / 240]) for (const s of [tail(), loop()]) ride(s, 8, { dt, each(d) { for (const x of d.points) assert.ok(Math.abs(x) < 0.9, `${x} m from the neck at ${(1 / dt).toFixed(0)} frames`) } })
})
test('a new ride a kilometre away starts with everything hanging in place, not flying there', () => {
  const d = createDangle(tail()), m = body(); for (let i = 0; i < 30; i++) d.update(m, [i * 0.2, 0, 0], 1 / 60, CALM)
  d.update(m, [1000, 3, -40], 1 / 60, CALM); for (const g of gaps(d)) assert.ok(Math.abs(g - 0.033) < 0.003); assert.ok(at(d.points, 9)[1] < 1.16, 'hanging')
  const fresh = createDangle(tail()); fresh.update(m, CALM, 1 / 60, CALM); spots(d).forEach((p, i) => assert.ok(len(p, at(fresh.points, i)) < 1e-6))
})
test('thicker clothes push it further out', () => {
  const m = body(), z = cloth => { const d = createDangle(tail()); for (let i = 0; i < 60; i++) d.update(m, CALM, 1 / 60, CALM, cloth); return at(d.points, 4)[2] }
  assert.ok(z(0.018) > z(0) + 0.01, `${z(0)} and ${z(0.018)}`)
})
