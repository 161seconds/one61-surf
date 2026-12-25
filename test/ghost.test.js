import test from 'node:test'
import assert from 'node:assert/strict'
import { LONGEST, RATE, SIZE, createGhost, createGhosts, createTrace, points, read } from '../src/ghost.js'
import { pilot } from '../src/pilot.js'
import { newRide, step } from '../src/ride.js'
import { contact, makeSwell } from '../src/wave.js'

const DT = 1 / 60, far = (a, b) => Math.hypot(...a.map((v, i) => v - b[i])), mean = list => list.reduce((a, b) => a + b, 0) / list.length
// Rides for so many seconds and notes where the rider was at every picture.
function ride(seconds, { sea = {}, waveX = 0, rider = pilot } = {}) {
  const r = newRide(makeSwell(sea), { waveX }), trace = createTrace(), track = []
  trace.add(r); for (let i = 0; i < seconds / DT && r.state === 'ride'; i++) { for (let k = 0; k < 2; k++) step(r, rider(r), DT / 2); trace.add(r); if (r.state === 'ride') track.push({ t: r.t, at: [r.x, r.y, r.z], heading: r.yaw + r.spin, score: r.score, waveX: r.waveX, air: r.air, covered: r.covered }) }
  return { r, trace, track }
}
const LONG = ride(40), spinner = r => r.air ? { steer: r.trick && r.spin < 11 ? 1 : 0 } : { steer: r.t % 5 < 1.6 ? 1 : -1, jump: r.t % 5 > 2 && r.height > 0.7 && r.yaw < -0.35 ? 1 : 0 }

test('the ghost rides where the rider was, does the same tricks and has as many points', () => {
  for (const { r, trace, track } of [LONG, ride(30, { rider: spinner }), ride(20, { sea: { slope: 0.24 }, waveX: 5000, rider: () => ({ stall: 1 }) })]) {
    const film = read(trace.text()), ghost = createGhost(), off = [], turned = []
    for (const m of track) {
      const g = ghost.update(film, r.w, m.waveX, m.t, DT); assert.ok(g, `gone at ${m.t.toFixed(2)} s`)
      off.push(far([g.x, g.y, g.z], m.at)); turned.push(Math.abs(Math.atan2(Math.sin(g.yaw - m.heading), Math.cos(g.yaw - m.heading)))); if (Math.abs(m.t * RATE - Math.round(m.t * RATE)) < 0.03) assert.ok(Math.abs(points(film, m.t) - m.score) < 15 + 0.01 * m.score, `${points(film, m.t)} points instead of ${m.score}`)
    }
    assert.ok(mean(off) < 0.3 && Math.max(...off) < 2.5, `${mean(off).toFixed(2)} m off, at worst ${Math.max(...off).toFixed(2)}`); assert.ok(mean(turned) < 0.15, `${mean(turned).toFixed(2)} rad off`)
    assert.ok(track.filter(m => m.air).length < 20 || track.some(m => m.air && ghost.update(film, r.w, m.waveX, m.t, DT).air), 'it never leaves the water')
  }
})
test('on any other wave it stays on the water and moves like a surfer', () => {
  const film = read(LONG.trace.text())
  for (const sea of [{}, { swell: 3.2, slope: 0.06, angle: 50 }, { swell: 5.4, slope: 0.26, angle: 62 }]) for (const from of [0, 333, 77777]) {
    const w = makeSwell(sea), ghost = createGhost(); let last = null, worst = 0
    for (let t = 0; t < 39; t += DT) {
      const g = ghost.update(film, w, from + w.V * t, t, DT), c = contact(w, g.x, g.y, g.z, from + w.V * t, g.gx, g.gz, {})
      for (const k of ['x', 'y', 'z', 'yaw', 'vx', 'vy', 'vz', 'nx', 'ny', 'nz', 'ahead', 'yawRate']) assert.ok(Number.isFinite(g[k]), k)
      assert.ok(c.gap > -0.1, `${c.gap.toFixed(2)} m below the water`); if (last) worst = Math.max(worst, far([g.x, g.y, g.z], last) / DT); last = [g.x, g.y, g.z]
    }
    assert.ok(worst < 45, `${JSON.stringify(sea)}: ${worst.toFixed(0)} m/s`)
  }
})
test('it is there from the first picture to the fall and no longer', () => {
  const { r, trace } = ride(60, { rider: () => ({ steer: 1 }) }), film = read(trace.text()), end = r.t; assert.equal(r.state, 'fall'); const ghost = createGhost()
  assert.ok(ghost.update(film, r.w, 0, 0, DT)); assert.ok(ghost.update(film, r.w, 0, end - 0.3, DT)); assert.equal(ghost.update(film, r.w, 0, end + 0.3, DT), null)
  assert.equal(points(film, end + 100), points(film, end)); assert.ok(Math.abs(points(film, 1e9) - r.score) < 60)
})
test('faint near the rider and near the camera, and gone when its ride is over', () => {
  const film = read(LONG.trace.text()), { w } = LONG.r, ghost = createGhost(), g = ghost.update(film, w, 0, 10, DT), at = [g.x, g.y + 1, g.z], away = d => [at[0] + d, at[1], at[2]]
  assert.equal(ghost.shown(at, away(30)), 0); assert.equal(ghost.shown(away(30), at), 0); assert.ok(ghost.shown(away(5), away(12)) > 0.95); assert.ok(ghost.shown(away(1.6), away(12)) < 0.7)
  ghost.update(film, w, 0, film.seconds - 0.1, DT); assert.ok(ghost.shown([1e4, 0, 0], [1e4, 0, 0]) < 0.4); ghost.update(film, w, 0, film.seconds + 1, DT); assert.equal(ghost.shown([1e4, 0, 0], [1e4, 0, 0]), 0)
})
test('a ride is a short text that fits into a link', () => {
  const text = LONG.trace.text(); assert.match(text, /^[\w-]+$/); assert.equal(text.length % SIZE, 0); assert.ok(Math.abs(text.length / SIZE - LONG.r.t * RATE) <= 2)
  assert.equal(read(LONG.trace.text(20)).seconds, 20); assert.ok(LONG.trace.text(20).length <= (20 * RATE + 1) * SIZE); assert.ok(LONG.trace.text(1e9) === text)
  const trace = createTrace(), r = { ...LONG.r, c: { ...LONG.r.c } }; for (r.t = 0; r.t < LONGEST + 60; r.t += 0.1) trace.add(r); assert.equal(read(trace.text()).seconds, LONGEST)
})
test('numbers from beyond the scale do not break it', () => {
  const trace = createTrace(), wild = { t: 0, yaw: 40, spin: -900, air: true, gap: 1e9, score: 1e12, c: { tau: -1e5, q: 1e6, wf: 2 } }; for (wild.t = 0; wild.t < 3; wild.t += 0.05) trace.add(wild)
  const film = read(trace.text()), g = createGhost().update(film, makeSwell(), 0, 1, DT); assert.ok(film && Number.isFinite(g.x + g.y + g.z + g.yaw)); assert.ok(points(film, 1) > 60000)
  trace.add({ ...wild, t: 4, yaw: NaN, score: NaN, c: { tau: NaN, q: NaN, wf: 0 } }); assert.ok(read(trace.text()))
})
test('anything that is not a ride is turned away', () => {
  const good = LONG.trace.text(); for (const bad of [undefined, null, 7, {}, '', 'abc', good.slice(0, SIZE), good + 'x', good.slice(0, -1), good.slice(0, 20) + '<' + good.slice(21), ' ' + good.slice(1), 'A'.repeat(SIZE * (LONGEST * RATE + 2))]) assert.equal(read(bad), null, String(bad).slice(0, 30))
})

const drawer = (raw = null) => ({ raw, get() { return this.raw }, set(v) { this.raw = v } })
test('the best ride of every place is kept, also until the next visit', () => {
  const store = drawer(), ghosts = createGhosts(store), short = ride(3).trace; assert.equal(ghosts.best('bai-dua'), null)
  assert.equal(ghosts.offer('bai-dua', 500, short), true); assert.equal(ghosts.offer('bai-dua', 400, LONG.trace), false); assert.equal(ghosts.offer('ha-long', 100, LONG.trace), true); assert.equal(ghosts.best('bai-dua').score, 500)
  const again = createGhosts(store); assert.equal(again.best('bai-dua').score, 500); assert.equal(again.best('bai-dua').film.seconds, read(short.text()).seconds); assert.equal(again.best('ha-long').score, 100); assert.equal(again.best('cat-den'), null)
  assert.equal(again.offer('bai-dua', 900, LONG.trace), true); assert.equal(ghosts.offer('bai-dua', 700, short), false, 'the other window has a better one'); assert.equal(createGhosts(store).best('bai-dua').score, 900)
})
test('too short a ride leaves no ghost', () => { const ghosts = createGhosts(drawer()), trace = createTrace(); trace.add(LONG.r); assert.equal(ghosts.offer('bai-dua', 5000, trace), false); assert.equal(ghosts.best('bai-dua'), null) })
test('a damaged or forbidden store means no ghosts, never a crash', () => {
  const text = LONG.trace.text()
  for (const raw of ['', '{', 'null', '7', '[]', '{"bai-dua":7}', '{"bai-dua":{"score":"9","ride":"x"}}', JSON.stringify({ 'bai-dua': { score: -5, ride: text } }), JSON.stringify({ 'bai-dua': { score: 1e400, ride: text } }), JSON.stringify({ 'bai-dua': { score: 5, ride: '<b>' } })]) assert.equal(createGhosts(drawer(raw)).best('bai-dua'), null, raw.slice(0, 40))
  assert.equal(createGhosts(drawer(JSON.stringify({ 'bai-dua': 1, 'ha-long': { score: 5, ride: text } }))).best('ha-long').score, 5); assert.equal(createGhosts(drawer('{"a":1}')).best('__proto__'), null); assert.equal(createGhosts(drawer()).best('constructor'), null)
  const shut = { get() { throw new Error('no') }, set() { throw new Error('no') } }, ghosts = createGhosts(shut); assert.equal(ghosts.best('bai-dua'), null); assert.equal(ghosts.offer('bai-dua', 500, LONG.trace), true); assert.equal(ghosts.best('bai-dua').score, 500, 'at least for this visit')
})
