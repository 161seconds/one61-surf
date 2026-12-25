import test from 'node:test'
import assert from 'node:assert/strict'
import { DEFAULTS, makeSwell } from '../src/wave.js'
import { newRide, retune, step } from '../src/ride.js'
import { pilot } from '../src/pilot.js'

const DT = 1 / 120, IDLE = { steer: 0, pump: 0, stall: 0, jump: 0 }
// Rides for a while, then lets the seabed or the swell glide to new values over `seconds`.
function morph(to, { from = {}, seconds = 1.5, keys = () => IDLE, before = 4 } = {}) {
  const start = { ...DEFAULTS, ...from }, r = newRide(makeSwell(start)), worst = { ahead: 0, y: 0, x: 0 }
  for (let i = 0; i < before / DT; i++) step(r, keys(r), DT)
  for (let i = 1; i <= seconds * 60; i++) {
    const k = i / (seconds * 60), sea = Object.fromEntries(Object.keys(DEFAULTS).map(n => [n, start[n] + ((to[n] ?? start[n]) - start[n]) * k])), was = { ahead: r.ahead, y: r.y, x: r.x }
    retune(r, makeSwell(sea))
    worst.ahead = Math.max(worst.ahead, Math.abs(r.ahead - was.ahead)); worst.y = Math.max(worst.y, Math.abs(r.y - was.y)); worst.x = Math.max(worst.x, Math.abs(r.x - was.x))
    step(r, keys(r), DT); step(r, keys(r), DT)
  }
  for (let i = 0; i < 4 / DT; i++) step(r, keys(r), DT)
  return { r, worst }
}

test('nothing changes when the sea stays the same', () => {
  const r = newRide(makeSwell()); for (let i = 0; i < 400; i++) step(r, IDLE, DT)
  const was = [r.x, r.y, r.z, r.vx, r.vy, r.vz, r.ahead]
  retune(r, makeSwell())
  ;[r.x, r.y, r.z, r.vx, r.vy, r.vz, r.ahead].forEach((v, i) => assert.ok(Math.abs(v - was[i]) < 0.02, `value ${i}: ${was[i]} became ${v}`))
})
test('reshaping the seabed or the swell under a moving rider never shakes them off', () => {
  for (const [from, to] of [[{}, { slope: 0.26 }], [{}, { slope: 0.06 }], [{}, { swell: 5.4 }], [{}, { swell: 3.2 }], [{}, { angle: 62 }], [{ slope: 0.26, swell: 5.4 }, { slope: 0.06, swell: 3.2, angle: 50 }]]) {
    const { r, worst } = morph(to, { from }), name = `${JSON.stringify(from)} to ${JSON.stringify(to)}`
    assert.equal(r.state, 'ride', `${name}: ${r.cause}`)
    assert.ok(worst.ahead < 0.25 && worst.y < 0.12 && worst.x < 0.25, `${name}: jumps ${JSON.stringify(worst)}`)
  }
})
test('it also works while the autopilot carves, hides in the tube and jumps', () => {
  for (const before of [6, 12, 14, 20, 23, 25]) {
    const { r } = morph({ slope: 0.2, swell: 4.9 }, { keys: pilot, before })
    assert.equal(r.state, 'ride', `after ${before} s: ${r.cause}`)
  }
})
