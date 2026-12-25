import test from 'node:test'
import assert from 'node:assert/strict'
import { SCALE, createTune, mixFor, pluck } from '../src/audio.js'

const RATE = 44100
// Pitch by looking for the shift at which the sound repeats itself best.
function pitch(x, guess) {
  const from = 4000, n = 6000; let best = 0, at = 0
  for (let lag = Math.floor(RATE / guess * 0.9); lag < RATE / guess * 1.1; lag++) { let s = 0; for (let i = 0; i < n; i++) s += x[from + i] * x[from + i + lag]; if (s > best) { best = s; at = lag } }
  return RATE / at
}
const power = (x, a, b) => { let s = 0; for (let i = a; i < b; i++) s += x[i] * x[i]; return Math.sqrt(s / (b - a)) }

test('a plucked string sounds at the pitch asked for', () => {
  for (const f of [147, 196, 294, 440, 587]) assert.ok(Math.abs(pitch(pluck(f, 1.5, RATE), f) / f - 1) < 0.012, `${f} Hz came out as ${pitch(pluck(f, 1.5, RATE), f).toFixed(1)}`)
})
test('it is loud at once, dies away and never clips', () => {
  for (const f of [147, 440, 784]) {
    const x = pluck(f, 2.5, RATE); assert.ok(x.every(v => Math.abs(v) <= 1))
    assert.ok(power(x, 0, 4000) > 0.08, 'too quiet'); assert.ok(power(x, 80000, 100000) < 0.12 * power(x, 0, 4000), 'rings too long')
    assert.ok(Math.abs(x[x.length - 1]) < 1e-3, 'ends with a click')
  }
})
test('the tune keeps to its scale and range, and rests now and then', () => {
  const tune = createTune(4), notes = Array.from({ length: 800 }, () => tune.next(0.5)), played = notes.filter(n => n !== null)
  assert.ok(played.every(n => Number.isInteger(n) && n >= 0 && n < SCALE.length)); assert.ok(played.length > 150 && played.length < 600, `${played.length} of 800`)
  assert.ok(new Set(played).size > 6)
})
test('more excitement, more notes', () => {
  const count = heat => { const t = createTune(9); let n = 0; for (let i = 0; i < 600; i++) if (t.next(heat) !== null) n++; return n }
  assert.ok(count(1) > count(0) * 1.4)
})
test('the sea is louder near the falling lip, the wind rises with speed, the tube closes in', () => {
  const ride = o => mixFor({ state: 'ride', ahead: 8, speed: 12, covered: false, air: false, ...o })
  assert.ok(ride({ ahead: 0 }).roar > ride({ ahead: 25 }).roar); assert.ok(ride({ speed: 19 }).wind > ride({ speed: 9 }).wind); assert.ok(ride({ covered: true }).tube > 0.5 && ride({}).tube === 0)
  assert.ok(ride({ air: true }).water < ride({}).water)
  for (const o of [{}, { ahead: -30 }, { ahead: 200 }, { speed: 0 }, { state: 'fall' }]) for (const v of Object.values(ride(o))) assert.ok(v >= 0 && v <= 1)
})
test('from the shop the sea is only a murmur: no wind in the ears, no water under the board', () => {
  const ride = { state: 'ride', ahead: 0, speed: 14, covered: true, air: false }, shore = mixFor(ride, true), sea = mixFor(ride)
  assert.ok(shore.roar > 0 && shore.roar < 0.6 * sea.roar); assert.ok(shore.wind < 0.3 * sea.wind); assert.equal(shore.water, 0); assert.equal(shore.tube, 0)
})
