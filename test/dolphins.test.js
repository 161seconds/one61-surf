import test from 'node:test'
import assert from 'node:assert/strict'
import { createCamera, lens, waterAt } from '../src/camera.js'
import { createPod, school } from '../src/dolphins.js'
import { lookAt, mix, mul, perspective } from '../src/math.js'
import { pilot } from '../src/pilot.js'
import { newRide, step } from '../src/ride.js'
import { crestFrame, crestX, curtainAt, dropTime, makeSwell, surface } from '../src/wave.js'

const DT = 1 / 60, SEAS = [{}, { slope: 0.24, swell: 5.2 }, { slope: 0.07, swell: 3.4 }]
// Rides along with the autopilot; combo(t) says how good the game thinks it is.
function ride(sea, combo, seconds, front = false, look = () => {}) {
  const w = makeSwell(sea), r = newRide(w), pod = createPod(), events = []
  for (let i = 0; i < seconds / DT && r.state === 'ride'; i++) { for (let k = 0; k < 2; k++) step(r, pilot(r), DT / 2); r.combo = combo(r.t); for (const e of pod.update(r, DT, front)) events.push({ ...e, t: r.t }); look(r, pod) }
  return { r, w, pod, events }
}

test('the dolphins come when the combo reaches five and leave some seconds after it ends', () => {
  const seen = []; const { events } = ride({}, t => t < 4 ? 4 : t < 10 ? 5 : 1, 20, false, (r, pod) => { if (pod.leaps.length) seen.push(r.t) })
  assert.deepEqual(events.filter(e => e.type === 'pod').map(e => Math.round(e.t)), [4]); assert.ok(seen[0] > 4 && seen[0] < 4.6, `first at ${seen[0]}`); assert.ok(seen.at(-1) > 10.5 && seen.at(-1) < 16, `last at ${seen.at(-1)}`)
  const again = ride({}, t => t > 2 && t < 4 || t > 12 ? 5 : 1, 14).events.filter(e => e.type === 'pod'); assert.equal(again.length, 2, 'they come back for the next one')
})
test('the whole pod leaps, one after the other, again and again', () => {
  const who = new Map(), most = []; ride({}, () => 5, 9, false, (r, pod) => { for (const l of pod.leaps) who.set(l, l.seed); most.push(school(pod.leaps, r.t).filter(d => d.y > 0.6).length) })
  const count = {}; for (const seed of who.values()) count[seed] = (count[seed] ?? 0) + 1
  assert.equal(Object.keys(count).length, 5); assert.ok(Object.values(count).every(n => n >= 3), JSON.stringify(count)); assert.ok(Math.max(...most) >= 2, 'never two in the air at a time'); assert.equal(new Set([...who.keys()].map(l => l.from.toFixed(2))).size, who.size, 'no two take off together')
})
for (const front of [false, true]) for (const sea of SEAS) test(`every leap leads from the water high into the air and back, nose first, ${front ? 'behind the rider' : 'ahead of the rider'}, ${JSON.stringify(sea)}`, () => {
  const paths = new Map(); const { w, events } = ride(sea, () => 5, 12, front, (r, pod) => { for (const l of pod.leaps) for (const d of school([l], r.t)) { if (!paths.has(l)) paths.set(l, []); paths.get(l).push({ ...d, t: r.t, over: d.y - waterAt(r.w, d.x, d.z, r.waveX) }) } })
  const whole = [...paths.values()].filter(p => p.at(-1).t < 11.8 && p.at(-1).over < 0); assert.ok(whole.length > 8)
  for (const p of whole) {
    assert.ok(p[0].over < -0.8 && p.at(-1).over < -0.8, `it appears ${p[0].over.toFixed(1)} m and goes ${p.at(-1).over.toFixed(1)} m from the surface`); const top = Math.max(...p.map(d => d.over)); assert.ok(top > 1 && top < 4.5, `${top.toFixed(1)} m high`)
    for (let i = 1; i < p.length; i++) { const [a, b] = [p[i - 1], p[i]], rise = (b.y - a.y) / DT; if (Math.abs(rise) > 1) assert.equal(Math.sign(b.pitch), Math.sign(rise)); assert.ok(Math.abs((b.x - a.x) / DT - w.V) < 0.5, 'they keep up with the wave'); assert.ok(Math.abs(b.pitch) < 1.1) }
  }
  const splashes = events.filter(e => e.type === 'splash'); assert.ok(splashes.length >= whole.length * 2); for (const e of splashes) assert.ok(Number.isFinite(e.x + e.y + e.z) && e.force > 0 && e.count > 0)
})
test('they splash where they break through the surface', () => {
  const w = makeSwell(), r = newRide(w), pod = createPod(); let n = 0
  for (let i = 0; i < 8 / DT; i++) { for (let k = 0; k < 2; k++) step(r, pilot(r), DT / 2); r.combo = 5; for (const e of pod.update(r, DT, false)) if (e.type === 'splash') { n++; assert.ok(Math.abs(e.y - waterAt(w, e.x, e.z, r.waveX)) < 0.35); assert.ok(school(pod.leaps, r.t).some(d => Math.hypot(d.x - e.x, d.y - e.y, d.z - e.z) < 0.6)) } }
  assert.ok(n > 12)
})
for (const front of [false, true]) for (const sea of SEAS) test(`they leap where the player can see them, out of reach of the lip: ${front ? 'from the front' : 'from behind'}, ${JSON.stringify(sea)}`, () => {
  const S = {}; for (const [wide, high] of [[1600, 900], [390, 844]]) {
    const cam = Object.assign(createCamera(), { front, aspect: wide / high }); let seen = 0, all = 0, hit = 0, near = 99, lensed = 99, bare = 0, time = 0, gap = 0, longest = 0
    ride(sea, () => 5, 24, front, (r, pod) => {
      const before = seen
      cam.update(r, DT); const { eye, at, up, fov } = cam.view, m = mul(perspective(lens(fov, wide, high), wide / high, 0.1, 1e4), lookAt(eye, at, up))
      for (const d of school(pod.leaps, r.t)) {
        if (d.y - waterAt(r.w, d.x, d.z, r.waveX) < 0.4) continue
        const [x, y, depth] = [0, 1, 3].map(k => m[k] * d.x + m[4 + k] * d.y + m[8 + k] * d.z + m[12 + k]); all++; if (depth > 0 && Math.abs(x) < depth && Math.abs(y) < depth && [0.2, 0.35, 0.5, 0.6, 0.7, 0.8, 0.9].every(k => mix(eye[1], d.y, k) > waterAt(r.w, mix(eye[0], d.x, k), mix(eye[2], d.z, k), r.waveX))) seen++
        lensed = Math.min(lensed, Math.hypot(d.x - eye[0], d.y - eye[1], d.z - eye[2])); near = Math.min(near, Math.hypot(d.x - r.x, d.y - r.y - 0.9, d.z - r.z))
        const { tau, H, wf } = surface(r.w, d.x, d.z, r.waveX, S), n = (d.x - r.waveX - crestX(r.w, -d.z)) * crestFrame(r.w, -d.z)[0]; if (tau > dropTime(H, d.y) && tau < r.w.cave && n > -0.5 && n < curtainAt(r.w, H, wf, d.y)) hit++
      }
      if (r.t > 1.5) { time++; if (seen === before) { bare++; gap += DT } else gap = 0; longest = Math.max(longest, gap) }
    })
    assert.ok(all > 200); assert.ok(longest < 2.5, `nobody for ${longest.toFixed(1)} s`); assert.ok(bare / time < (front ? 0.45 : 0.35), `for ${Math.round(bare / time * 100)} % of the time there is none to be seen at ${wide}x${high}`); assert.ok(hit / all < 0.02, `${Math.round(hit / all * 100)} % go through the lip`); assert.ok(lensed > 2.5, `${lensed.toFixed(1)} m from the lens`); assert.ok(near > 2, `${near.toFixed(1)} m from the rider`)
  }
})
test('somebody who falls gets no more leaps, and a new ride begins without them', () => {
  const { r, pod } = ride({}, () => 5, 6); r.state = 'fall'; const mine = pod.leaps.length; for (let i = 0; i < 60; i++) { r.t += DT; pod.update(r, DT, false); assert.ok(pod.leaps.length <= mine) }
  pod.clear(); assert.deepEqual(pod.leaps, []); r.state = 'ride'; r.combo = 1; r.t = 0.5; assert.deepEqual(pod.update(r, DT, false), []); r.combo = 5; assert.equal(pod.update(r, DT, false)[0].type, 'pod')
})
test('a film may keep the leaps: a list that was handed out never changes', () => {
  const kept = []; ride({}, () => 5, 5, false, (r, pod) => kept.push([pod.leaps, JSON.stringify(pod.leaps)])); for (const [list, was] of kept) assert.equal(JSON.stringify(list), was)
})
test('whoever turns the camera round finds the pod where that camera looks', () => {
  const w = makeSwell(), r = newRide(w), pod = createPod(), ahead = () => pod.leaps.map(l => Math.sign(l.x + l.speed * (r.t - l.from) - r.x))
  const go = (seconds, front) => { for (let i = 0; i < seconds / DT; i++) { for (let k = 0; k < 2; k++) step(r, pilot(r), DT / 2); r.combo = 5; pod.update(r, DT, front) } }
  go(4, false); assert.ok(ahead().length && ahead().every(s => s > 0)); go(DT, true); assert.ok(ahead().every(s => s < 0), 'still ahead of the rider, where the lens is'); go(1.5, true); assert.ok(ahead().length > 2 && ahead().every(s => s < 0))
})
test('only the first visit of a ride is announced as such', () => {
  const visits = ride({}, t => t > 2 && t < 4 || t > 12 ? 5 : 1, 14).events.filter(e => e.type === 'pod'); assert.deepEqual(visits.map(e => e.first), [true, false])
})
