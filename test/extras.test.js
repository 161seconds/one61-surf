// The accessories: models that fit the body they are worn on, and the rig that carries them through a ride.
import test from 'node:test'
import assert from 'node:assert/strict'
import { BIND, BONES, J, PARTS } from '../src/body.js'
import { GRAIN, PLACES, createRig, extraMesh } from '../src/extras.js'
import { EXTRAS, find } from '../src/gear.js'
import { createPose } from '../src/pose.js'
import { newRide, step } from '../src/ride.js'
import { pilot } from '../src/pilot.js'
import { makeSwell } from '../src/wave.js'

const DT = 1 / 60, NONE = { extras: [] }, gear = (...ids) => ({ extras: ids.map(id => find('extra', id)) })
// One thing in every place on the body, in as many sets as it takes to wear everything once.
const SETS = [0, 1, 2].map(k => ({ extras: [...new Set(EXTRAS.map(e => e.on))].map(on => { const all = EXTRAS.filter(e => e.on === on); return all[k % all.length] }) }))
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

// How far a point is from the rubber ring, less than 0 inside it; and the space the conical hat takes.
const ring = ([x, y, z]) => Math.hypot(Math.hypot(x, z) - 0.228, y - 1.045) - 0.083, underHat = ([x, y, z]) => y > 1.63 && y < 1.84 && Math.hypot(x, z + 0.012) < 0.212 * (1.86 - y) / 0.22
test('the sandals lie under both feet, a little larger than they are, and hold on over the instep', () => {
  const all = points('dep-to-ong')
  for (const s of [-1, 1]) {
    const mine = all.filter(v => v.p[0] * s > 0), sole = mine.map(v => v.p).filter(p => p[1] < 0.004), strap = mine.map(v => v.p).filter(p => p[1] > 0.05); assert.ok(mine.every(v => v.place === BONES.indexOf(s > 0 ? 'footL' : 'footR')))
    for (let z = -0.07; z < 0.2; z += 0.03) {
      const foot = Array.from({ length: 121 }, (_, i) => s * (0.08 + i * 0.001)).filter(x => skin([x, 0.012, z]) < 0).map(x => x * s), near = sole.filter(p => Math.abs(p[2] - z) < 0.016).map(p => p[0] * s)
      assert.ok(Math.min(...near) < Math.min(...foot) + 0.002 && Math.max(...near) > Math.max(...foot) - 0.002, `at ${z.toFixed(2)} the sole reaches from ${Math.min(...near).toFixed(3)} to ${Math.max(...near).toFixed(3)}, the foot from ${Math.min(...foot).toFixed(3)} to ${Math.max(...foot).toFixed(3)}`)
    }
    assert.ok(strap.length > 20 && strap.every(p => p[2] > 0.0 && p[2] < 0.17 && p[1] < 0.11), 'the strap goes over the instep'); assert.ok(Math.min(...sole.map(p => p[1])) > -0.045)
  }
})
test('the mask covers both eyes, its strap goes round the head, and the snorkel leads from the mouth to above it', () => {
  const g = points('kinh-lan').map(v => v.p), window = g.filter(p => p[2] > 0.08); for (const x of [-0.0305, 0.0305]) assert.ok([[-1, -1], [-1, 1], [1, -1], [1, 1]].every(([a, b]) => window.some(p => (p[0] - x) * a > 0.012 && (p[1] - 1.634) * b > 0.012)), 'an eye is outside')
  assert.ok(g.some(p => p[2] < -0.09 && Math.abs(p[0]) < 0.03), 'no strap at the back'); assert.ok(g.some(p => len(sub(p, [0, 1.5715, 0.1])) < 0.028), 'nothing to breathe through'); const top = g.reduce((a, p) => p[1] > a[1] ? p : a); assert.ok(top[1] > 1.84 && top[1] < 1.96 && Math.abs(top[0]) > 0.09, `${top}`)
})
test('the shell covers the back between neck and hips and leaves room for the ring', () => {
  const s = points('mai-rua').map(v => v.p), y = s.map(p => p[1]), back = Math.min(...s.map(p => p[2])); assert.ok(Math.min(...y) < 1.16 && Math.max(...y) > 1.48 && Math.max(...y) < 1.56, `${Math.min(...y)} to ${Math.max(...y)}`); assert.ok(back < -0.19 && back > -0.32, `${back}`)
  assert.ok(Math.min(...s.map(ring)) > 0.002, 'it goes through the ring'); assert.ok(s.some(p => p[2] > 0.07), 'nothing holds it in front')
})
test('the star shines beside the head, clear of the hat and of the ring', () => {
  const all = points('den-ong-sao'), star = all.filter(v => v.p[1] > 1.6).map(v => v.p), top = Math.max(...star.map(p => p[1])); assert.ok(top > 1.88 && top < 2.06, `${top}`)
  assert.ok(Math.max(...star.map(p => p[0])) - Math.min(...star.map(p => p[0])) > 0.3, 'too small to be seen'); assert.ok(!star.some(underHat), 'it cuts into the hat'); assert.ok(Math.min(...all.map(v => ring(v.p))) > 0.002, 'the pole goes through the ring')
})
test('the star carries a light that goes where the star goes', () => {
  const rig = createRig(), star = points('den-ong-sao').filter(v => v.p[1] > 1.62), middle = () => { const all = star.map(v => worn(rig, v)); return [0, 1, 2].map(k => all.reduce((s, p) => s + p[k], 0) / all.length) }
  rig.update(standing, gear('den-ong-sao'), DT); assert.ok(len(sub(rig.light, middle())) < 0.03, `${rig.light} beside ${middle()}`)
  const up = [...rig.light], lying = Float64Array.from(BIND); for (let i = 0; i < lying.length; i += 3) [lying[i + 1], lying[i + 2]] = [-BIND[i + 2], BIND[i + 1]]; rig.update({ joints: lying }, gear('den-ong-sao'), DT)
  assert.ok(len(sub(rig.light, middle())) < 0.03 && len(sub(rig.light, up)) > 0.2, 'it turns with the body'); rig.update(standing, gear('mai-rua'), DT); assert.equal(rig.light, null)
})
test('the face looks out of the mouth of the lion', () => {
  const l = points('dau-lan').map(v => v.p), x = l.map(p => p[0]), y = l.map(p => p[1]); assert.ok(Math.max(...x) > 0.17 && Math.max(...x) < 0.29 && Math.min(...x) < -0.17); assert.ok(Math.max(...y) > 1.9 && Math.max(...y) < 2.06, `${Math.max(...y)}`)
  assert.ok(!l.some(p => Math.abs(p[0]) < 0.05 && p[1] > 1.56 && p[1] < 1.67 && p[2] > 0.05), 'something hangs in front of the face'); assert.ok(l.some(p => p[1] < 1.56 && p[2] > 0.12), 'no jaw under the chin'); assert.ok(l.some(p => p[1] > 1.68 && p[1] < 1.8 && p[2] > 0.18), 'no muzzle over the forehead')
})
test('the blanket is a printed sheet that hangs from the shoulders down the back', () => {
  const m = extraMesh('chan-cong'), n = m.cloth, all = points('chan-cong').slice(0, n), y = all.map(v => v.p[1]); assert.ok(n > 300 && all.every(v => v.place === PLACES.free && v.share === 0))
  assert.ok(Math.max(...y) > 1.44 && Math.max(...y) < 1.52 && Math.min(...y) < 0.72 && Math.min(...y) > 0.45, `from ${Math.max(...y)} to ${Math.min(...y)}`); assert.ok(all.every(v => v.p[2] < 0.06), 'it covers the chest')
  const uv = Array.from({ length: n }, (_, i) => at3(m.grain, i)); assert.ok(uv.every(([u, v, kind]) => u >= 0 && u <= 1 && v >= 0 && v <= 1 && kind === GRAIN.print)); for (const k of [0, 1]) assert.ok(Math.min(...uv.map(t => t[k])) < 0.001 && Math.max(...uv.map(t => t[k])) > 0.999, 'part of the picture is missing')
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
// Where the points of something worn are now: loose cloth is worked out by the rig, the rest follows its places.
const now = (rig, id, all = points(id)) => { const n = rig.cloth?.id === id ? rig.cloth.pos.length / 3 : 0; return all.map((v, i) => i < n ? at3(rig.cloth.pos, i) : worn(rig, v)) }

test('on a body that stands as it was modelled everything stays where it was modelled', () => {
  const neck = at3(BIND, J.neck), loose = { 'khan-ran': 0.07, 'vong-hoa': 0.07, 'chan-cong': 0.27 }         // the blanket falls over the ring
  for (const set of SETS) { const rig = createRig(); rig.update(standing, set, DT); for (const { id } of set.extras) { const all = points(id), far = Math.max(...now(rig, id, all).map((p, i) => len(sub(p, sub(all[i].p, neck))))); assert.ok(far < (loose[id] ?? 1e-4), `${id} moved ${far.toFixed(4)} m`) } }
})
test('through turns, tubes, jumps and a fall nothing tears, shrinks or flies away', () => {
  const rigs = SETS.map(createRig), seen = new Set(), limit = id => id === 'dep-to-ong' ? 1.75 : 1.15
  ride(createRig(), NONE, 34, { fall: 28, each(_, r, pose, t) {
    seen.add(r.state === 'fall' ? 'fall' : r.air ? 'air' : r.covered ? 'tube' : 'face')
    rigs.forEach((rig, k) => {
      rig.update(pose, SETS[k], DT); assert.ok(rig.places.every(Number.isFinite), `at ${t.toFixed(2)} s`)
      for (let i = PLACES.links; i < PLACES.count; i++) { const m = matrix(rig, i); for (const r of [0, 1, 2]) assert.ok(Math.abs(Math.hypot(m[r * 4], m[r * 4 + 1], m[r * 4 + 2]) - 1) < 1e-3, `link ${i} is stretched at ${t.toFixed(2)} s`) }
      if (Math.round(t * 60) % 20 === 0) for (const { id } of SETS[k].extras) now(rig, id).forEach((p, i) => { if (i % 23 === 0) assert.ok(len(p) < limit(id), `${id} is ${len(p).toFixed(2)} m from the neck at ${t.toFixed(2)} s`) })
    })
  } })
  assert.deepEqual([...seen].sort(), ['air', 'face', 'fall', 'tube'])
})
test('what is put on in the middle of a ride hangs there at once', () => {
  const rig = createRig(), all = points('khan-ran').filter(v => v.place >= PLACES.links); let n = 0
  ride(rig, NONE, 4); ride(rig, NONE, 3, { each(_, r, pose, t) { if (t < 2.9 || n++) return; rig.update(pose, gear('khan-ran'), DT); for (const v of all) assert.ok(len(worn(rig, v)) < 0.55, `${len(worn(rig, v))}`) } })
})
test('the blanket flies behind the rider, its light follows its folds, and it is gone when it is taken off', () => {
  const rig = createRig(), n = extraMesh('chan-cong').cloth; let back = 0, frames = 0
  ride(rig, gear('chan-cong', 'phao-vit'), 14, { each(_, r, pose, t) {
    const { pos, nrm } = rig.cloth; assert.ok(pos.length === n * 3 && nrm.length === n * 3 && pos.every(Number.isFinite)); if (t < 2 || r.air) return
    for (let i = 0; i < n; i += 37) assert.ok(Math.abs(len(at3(nrm, i)) - 1) < 1e-3); const v = Math.hypot(r.vx, r.vz), mid = [0, 1, 2].map(k => { let s = 0; for (let i = n - 25; i < n; i++) s += pos[i * 3 + k] / 25; return s }); back += (mid[0] * r.vx + mid[2] * r.vz) / v; frames++
  } })
  assert.ok(back / frames < -0.3, `the hem is ${(back / frames).toFixed(2)} m behind the neck`); rig.update(standing, NONE, DT); assert.equal(rig.cloth, null)
})
test('however fast somebody turns round, the blanket never ends up in front of them', () => {
  const rig = createRig(), spin = a => { const j = Float64Array.from(BIND); for (let i = 0; i < j.length; i += 3) { const x = BIND[i], z = BIND[i + 2]; j[i] = x * Math.cos(a) + z * Math.sin(a); j[i + 2] = z * Math.cos(a) - x * Math.sin(a) } return j }
  let front = 0; for (let t = 0; t < 3; t += DT) {
    const a = 6.5 * Math.min(1, t / 0.5); rig.update({ joints: spin(a), wind: [0, 0, 0] }, gear('chan-cong'), DT)
    for (let i = 225; i < rig.cloth.pos.length / 3; i++) { const [x, , z] = at3(rig.cloth.pos, i); front = Math.max(front, x * Math.sin(a) + z * Math.cos(a)) }
  }
  assert.ok(front < 0.12, `a point swung ${front.toFixed(2)} m to the front`)
})
test('the blanket falls over the ring, not through it', () => {
  const rig = createRig(); for (let i = 0; i < 120; i++) rig.update(standing, gear('chan-cong', 'phao-vit'), DT); const neck = at3(BIND, J.neck), deep = now(rig, 'chan-cong').map(p => ring(p.map((x, k) => x + neck[k]))); assert.ok(Math.min(...deep) > -0.012, `${(Math.min(...deep) * 1000).toFixed(0)} mm inside the ring`)
})
test('the surfer keeps the pose to themself: the rig only reads it', () => { for (const set of SETS) { const joints = Float64Array.from(BIND), rig = createRig(); rig.update({ joints }, set, DT); assert.deepEqual([...joints], [...BIND]) } })
