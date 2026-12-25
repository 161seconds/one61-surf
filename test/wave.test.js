import test from 'node:test'
import assert from 'node:assert/strict'
import { makeSwell, depthAt, surface, contact, section, crestX, restAt, spotAt, SPACING } from '../src/wave.js'
import { SCENES } from '../src/scenes.js'

const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg ?? ''} expected ${b} ± ${tol}, got ${a}`)
const sea = { swell: 4.3, angle: 56, slope: 0.14 }
const calm = { ...sea, reefBumps: 0 }

test('water is 0 m deep at the shoreline and keeps getting deeper offshore', () => {
  near(depthAt(0, sea), 0, 1e-9)
  let last = 0
  for (let s = 1; s <= 200; s++) { const h = depthAt(s, sea); assert.ok(h >= last, `depth drops at ${s} m`); last = h }
  near(last, 9, 0.05)
})

test('refraction follows Snell: sin(angle) / speed is the same at every depth', () => {
  const w = makeSwell(calm)
  const angle = s => Math.atan(1 / ((crestX(w, s + 0.5) - crestX(w, s - 0.5))))
  for (const s of [25, 45, 60, 120]) near(Math.sin(angle(s)) / Math.sqrt(9.81 * depthAt(s, calm)), 1 / w.V, 0.002, `at ${s} m`)
})

test('crests swing round to face the beach as the water gets shallow', () => {
  const w = makeSwell(calm), angle = s => Math.atan(1 / (crestX(w, s + 0.5) - crestX(w, s - 0.5))) * 57.2958
  near(angle(180), 56, 0.5)
  assert.ok(angle(50) < 48)
  assert.ok(angle(5) < 25)
})

test('the wave breaks where its height reaches 0.78 of the depth, and not before', () => {
  const w = makeSwell(calm)
  near(w.breakHeight / depthAt(w.breakS, calm), 0.78, 0.01)
  for (let s = w.breakS + 2; s < 200; s += 5) assert.ok(w.heightAt(s) / depthAt(s, calm) < 0.78, `already breaking at ${s} m`)
})

test('a bigger swell breaks further out', () => {
  assert.ok(makeSwell({ ...calm, swell: 5 }).breakS > makeSwell({ ...calm, swell: 3.2 }).breakS + 3)
})

test('a steep reef throws a barrel, a gentle slope only crumbles', () => {
  const overhangs = slope => {
    const w = makeSwell({ ...calm, slope }), out = {}
    let most = 0
    for (let s = w.breakS; s > w.breakS - 12; s -= 0.5) {
      let furthest = -Infinity
      for (let q = -2; q < 12; q += 0.05) {
        section(w, s, q, out)
        furthest = Math.max(furthest, out.n); most = Math.max(most, furthest - out.n)
      }
    }
    return most
  }
  assert.equal(makeSwell({ ...calm, slope: 0.14 }).type, 'plunging')
  assert.equal(makeSwell({ ...calm, slope: 0.035 }).type, 'spilling')
  assert.ok(overhangs(0.14) > 2, 'plunging wave needs a real tube')
  assert.ok(overhangs(0.035) < 0.4, 'spilling wave must not throw a lip')
})

test('the lip is in free fall: half a second after leaving the crest it has dropped 1.23 m', () => {
  const w = makeSwell(calm), P = { H: 4, wf: 3.5, wb: 8, sigma: 1, bore: 2, reach: 3 }
  const at = tau => { const out = {}; w.shape({ ...P, tau }, w.lipQ * P.wf, out); return out }
  const a = at(0), b = at(0.5)
  near(a.y - b.y, 0.5 * 9.81 * 0.25, 0.03)
  near(b.n - a.n, w.throwSpeed * 0.5, 0.05)
})

test('the whole pattern slides along the beach without changing shape', () => {
  const w = makeSwell(calm), a = {}, b = {}
  for (const [x, z] of [[3, -50], [-6, -44], [10, -70], [1, -20]]) {
    const x0 = crestX(w, -z) + x
    surface(w, x0, z, 0, a); surface(w, x0 + 7.5, z, 7.5, b)
    near(b.x - a.x, 7.5, 1e-3); near(b.y, a.y, 1e-3); near(b.z, a.z, 1e-3)
  }
})

test('the sea lies flat halfway between two waves', () => {
  const w = makeSwell(calm), out = {}
  for (const z of [-15, -50, -120]) near(surface(w, crestX(w, -z) + SPACING / 2, z, 0, out).y, 0, 0.12, `z=${z}`)
})

test('waves arrive as an endless set, one every SPACING metres along the beach', () => {
  const w = makeSwell(calm), a = {}, b = {}
  const x0 = crestX(w, 90)
  surface(w, x0, -90, 0, a); surface(w, x0 + SPACING, -90, 0, b)
  near(a.y, b.y, 0.05); assert.ok(a.y > 3)
})

test('the surface never tears: neighbouring water stays together', () => {
  const w = makeSwell(sea), a = {}, b = {}
  for (let s = 4; s < 150; s += 1.7) for (let q = -30; q < 30; q += 0.05) {
    const [x, z] = restAt(w, s, q, 40), [x2, z2] = restAt(w, s, q + 0.01, 40)
    surface(w, x, z, 40, a); surface(w, x2, z2, 40, b)
    const jump = Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z)
    assert.ok(jump < 0.2, `tear of ${jump.toFixed(2)} m at s=${s.toFixed(1)} q=${q.toFixed(2)}`)
  }
})

test('at the edge of the beach the front of a wave neither folds over nor squeezes its foam into a line', () => {
  for (const [swell, angle, slope] of [[4.3, 56, 0.14], [5, 54, 0.23], [4, 58, 0.17], [3.6, 60, 0.09], [2, 40, 0.06], [6, 65, 0.3]]) {
    const w = makeSwell({ swell, angle, slope }), out = {}; let least = 9
    for (let x = 460; x < 540; x += 0.5) for (let s = 5, last = null; s > 0; s -= 0.1) { surface(w, x, -s, 500, out); if (last !== null) least = Math.min(least, (out.z - last) / 0.1); last = out.z }
    assert.ok(least > 0.4, `a metre of water becomes ${least.toFixed(2)} m at ${swell} m, ${angle} degrees, ${slope}`)
  }
})

test('reef bumps shift where the wave breaks along the beach', () => {
  const w = makeSwell({ ...sea, reefBumps: 1 }), spots = []
  for (let x = 0; x < 1024; x += 16) spots.push(w.breakLine(x))
  assert.ok(Math.max(...spots) - Math.min(...spots) > 3)
  near(w.breakLine(0), w.breakLine(1024), 1e-6, 'the coast repeats every 1024 m')
})

test('contact measures the gap between a point and the wave face', () => {
  const w = makeSwell(calm), s = w.breakS + 6, p = {}, c = {}
  for (const q of [1.5, 3, 5, 9]) {
    const [x, z] = restAt(w, s, q, 0)
    surface(w, x, z, 0, p)
    contact(w, p.x, p.y, p.z, 0, x + 0.2, z - 0.1, c)
    near(c.gap, 0, 2e-3); near(Math.hypot(c.nx, c.ny, c.nz), 1, 1e-6); assert.ok(c.ny > 0)
    const up = { x: c.nx, y: c.ny, z: c.nz }
    contact(w, p.x + up.x * 0.4, p.y + up.y * 0.4, p.z + up.z * 0.4, 0, x, z, c)
    near(c.gap, 0.4, 0.01, `q=${q}`)
  }
})

test('the face tilts toward the beach and along the direction of travel', () => {
  const w = makeSwell(calm), c = {}, p = {}, [x, z] = restAt(w, w.breakS + 5, 3, 0)
  surface(w, x, z, 0, p); contact(w, p.x, p.y, p.z, 0, x, z, c)
  assert.ok(c.nz > 0.1 && c.nx > 0.1, `normal ${c.nx.toFixed(2)}, ${c.nz.toFixed(2)}`)
})

test('a point given by its time from the break and its place on the face is found again on any wave', () => {
  for (const { sea } of SCENES) for (const tau of [-6, -1.5, 0.4]) for (const share of [-0.6, 0.2, 1.4]) for (const waveX of [0, 333]) {
    const w = makeSwell(sea), q = share * w.section(w.breakS), [x, z] = spotAt(w, tau, q, waveX), s = surface(w, x, z, waveX, {})
    assert.ok(Math.abs(s.tau - tau) < 0.05, `${s.tau} s instead of ${tau}`); assert.ok(Math.abs(s.q - q) < 0.05, `${s.q} m instead of ${q}`)
  }
})
