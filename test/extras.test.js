// The accessories: models that fit the body they are worn on, and the rig that carries them through a ride.
import test from 'node:test'
import assert from 'node:assert/strict'
import { BIND, BONES, J, PARTS } from '../src/body.js'
import { PLACES, createRig, extraMesh } from '../src/extras.js'
import { EXTRAS, find } from '../src/gear.js'
import { createPose } from '../src/pose.js'
import { newRide, step } from '../src/ride.js'
import { pilot } from '../src/pilot.js'
import { makeSwell } from '../src/wave.js'

const DT = 1 / 60, NONE = { extras: [] }, gear = (...ids) => ({ extras: ids.map(id => find('extra', id)) }), ALL = { extras: EXTRAS }
const at3 = (a, i) => [a[i * 3], a[i * 3 + 1], a[i * 3 + 2]], len = v => Math.hypot(...v), sub = (a, b) => a.map((x, k) => x - b[k])
// Metres to the skin of the body as it was modelled, less than 0 inside: the same melted shapes the body is made of.
const skin = (p, only = /./) => -Math.log(PARTS.filter(({ id }) => only.test(BONES[id])).reduce((s, { at }) => s + Math.exp(-75 * at(...p)), 1e-30)) / 75
const points = id => { const m = extraMesh(id); return Array.from({ length: m.pos.length / 3 }, (_, i) => ({ p: at3(m.pos, i), n: at3(m.nrm, i), place: m.place[i * 3], other: m.place[i * 3 + 1], share: m.place[i * 3 + 2] })) }

for (const { id, name } of EXTRAS) test(`${name}: a sound model that a phone can draw`, () => {
  const m = extraMesh(id), n = m.pos.length / 3; assert.equal(extraMesh(id), m, 'built once'); assert.ok(m.index.length % 3 === 0 && m.index.length / 3 < 9000, `${m.index.length / 3} triangles`)
  for (const [key, size] of [['pos', 3], ['nrm', 3], ['tint', 4], ['grain', 3], ['place', 3]]) { assert.equal(m[key].length, n * size, key); assert.ok(m[key].every(Number.isFinite), key) }
  for (const v of points(id)) { assert.ok(Math.abs(len(v.n) - 1) < 1e-3); for (const k of [v.place, v.other]) assert.ok(Number.isInteger(k) && k >= 0 && k < PLACES.count, `place ${k}`); assert.ok(v.share >= 0 && v.share <= 1) }
  let wrong = 0
  for (let i = 0; i < m.index.length; i += 3) {
    const [a, b, c] = [0, 1, 2].map(k => m.index[i + k]); assert.ok(Math.max(a, b, c) < n)
    const [p, q, r] = [a, b, c].map(k => at3(m.pos, k)), u = sub(q, p), v = sub(r, p), face = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], out = [a, b, c].reduce((s, k) => s.map((x, j) => x + m.nrm[k * 3 + j]), [0, 0, 0])
    if (len(face) > 1e-9 && face[0] * out[0] + face[1] * out[1] + face[2] * out[2] < 0) wrong++
  }
  assert.ok(wrong < m.index.length / 3 * 0.01, `${wrong} triangles face away from their own light`)
})
for (const { id, name } of EXTRAS) test(`${name} lies on the body and does not cut into it`, () => {
  for (const { p } of points(id)) assert.ok(skin(p) > 0.0005, `${p.map(x => x.toFixed(3))} is ${(skin(p) * 1000).toFixed(1)} mm from the skin`)
})
test('the hat sits on the hair, shades the shoulders and leaves the eyes free', () => {
  const hat = points('non-la').map(v => v.p), top = Math.max(...hat.map(p => p[1])), wide = Math.max(...hat.map(p => p[0])); assert.ok(top > 1.79 && top < 1.88, `${top}`); assert.ok(wide > 0.19 && wide < 0.23, `${wide}`)
  assert.ok(Math.min(...hat.filter(p => p[1] > 1.72).map(p => skin(p))) < 0.02, 'it floats above the head')
  const brim = hat.filter(p => p[2] > 0.15 && Math.abs(p[0]) < 0.06).map(p => p[1]); assert.ok(Math.min(...brim) > 1.665, `the brim hangs at ${Math.min(...brim)} in front of eyes at 1.634`)
})
test('the glasses cover both eyes, close to the face, and reach the ears', () => {
  const g = points('kinh-den').map(v => v.p); for (const x of [-0.0305, 0.0305]) { const near = g.filter(p => p[2] > 0.09); assert.ok([[-1, -1], [-1, 1], [1, -1], [1, 1]].every(([a, b]) => near.some(p => (p[0] - x) * a > 0.012 && (p[1] - 1.634) * b > 0.012 && Math.abs(p[0] - x) < 0.034)), 'an eye shows') }
  assert.ok(Math.max(...g.map(p => p[2])) < 0.135); for (const s of [-1, 1]) assert.ok(g.some(p => p[0] * s > 0.09 && p[2] < 0), 'no temple')
})
test('the ring goes round the waist with room for the loosest shirt', () => {
  const ring = points('phao-vit').map(v => v.p); assert.ok(Math.min(...ring.map(p => skin(p, /pelvis|spine|chest/))) > 0.021); for (const [x, z] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) assert.ok(ring.some(p => p[0] * x + p[2] * z > 0.2), 'not all round')
})

// A ride by the autopilot with a fall at the end, and everything seen from the neck.
function ride(rig, worn, seconds, { fall = Infinity, dt = DT, each = () => {} } = {}) {
  const r = newRide(makeSwell()), pose = createPose()
  for (let t = 0; t < seconds; t += dt) { for (let k = 0; k < 2; k++) step(r, t > fall ? { steer: 1, pump: 0, stall: 1, jump: 0 } : pilot(r), dt / 2); pose.update(r, dt); each(rig.update(pose, worn, dt), r, pose, t) }
  return pose
}
const matrix = (rig, i) => rig.places.subarray(i * 12, i * 12 + 12), apply = (m, p) => [0, 1, 2].map(r => m[r * 4] * p[0] + m[r * 4 + 1] * p[1] + m[r * 4 + 2] * p[2] + m[r * 4 + 3])
const worn = (rig, { p, place, other, share }) => { const a = apply(matrix(rig, place), p), b = apply(matrix(rig, other), p); return a.map((x, k) => x + (b[k] - x) * share) }
const standing = { joints: BIND, wind: [0, 0, 0] }

test('on a body that stands as it was modelled everything stays where it was modelled', () => {
  const rig = createRig(); rig.update(standing, ALL, DT); const neck = at3(BIND, J.neck)
  for (const id of ['non-la', 'kinh-den', 'phao-vit']) for (const v of points(id)) assert.ok(len(sub(worn(rig, v), sub(v.p, neck))) < 1e-4, id)
  for (const id of ['khan-ran', 'vong-hoa']) for (const v of points(id)) assert.ok(len(sub(worn(rig, v), sub(v.p, neck))) < 0.07, `${id} moved ${len(sub(worn(rig, v), sub(v.p, neck))).toFixed(3)} m`)
})
test('through turns, tubes, jumps and a fall nothing tears, shrinks or flies away', () => {
  const rig = createRig(), mine = EXTRAS.map(({ id }) => [id, points(id).filter((_, i) => i % 23 === 0)]), seen = new Set()
  ride(rig, ALL, 34, { fall: 28, each(_, r, pose, t) {
    seen.add(r.state === 'fall' ? 'fall' : r.air ? 'air' : r.covered ? 'tube' : 'face')
    assert.ok(rig.places.every(Number.isFinite), `at ${t.toFixed(2)} s`)
    for (let i = PLACES.links; i < PLACES.count; i++) { const m = matrix(rig, i); for (const r of [0, 1, 2]) assert.ok(Math.abs(Math.hypot(m[r * 4], m[r * 4 + 1], m[r * 4 + 2]) - 1) < 1e-3, `link ${i} is stretched at ${t.toFixed(2)} s`) }
    if (Math.round(t * 60) % 20 === 0) for (const [id, all] of mine) for (const v of all) assert.ok(len(worn(rig, v)) < 1.15, `${id} is ${len(worn(rig, v)).toFixed(2)} m from the neck at ${t.toFixed(2)} s`)
  } })
  assert.deepEqual([...seen].sort(), ['air', 'face', 'fall', 'tube'])
})
test('what is put on in the middle of a ride hangs there at once', () => {
  const rig = createRig(), all = points('khan-ran').filter(v => v.place >= PLACES.links); let n = 0
  ride(rig, NONE, 4); ride(rig, NONE, 3, { each(_, r, pose, t) { if (t < 2.9 || n++) return; rig.update(pose, gear('khan-ran'), DT); for (const v of all) assert.ok(len(worn(rig, v)) < 0.55, `${len(worn(rig, v))}`) } })
})
test('the surfer keeps the pose to themself: the rig only reads it', () => { const joints = Float64Array.from(BIND), rig = createRig(); rig.update({ joints }, ALL, DT); assert.deepEqual([...joints], [...BIND]) })
