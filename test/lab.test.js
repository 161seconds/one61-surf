import test from 'node:test'
import assert from 'node:assert/strict'
import { depthAt, makeSwell } from '../src/wave.js'
import { RANGE } from '../src/game.js'
import { reefHandle, slopeAt, sliceOf, wording } from '../src/lab.js'
import { newRide, step } from '../src/ride.js'

test('dragging the reef handle gives back the slope it stands for', () => {
  for (let slope = RANGE.slope[0]; slope <= RANGE.slope[1]; slope += 0.01) assert.ok(Math.abs(slopeAt(reefHandle({ slope }).s) - slope) < 1e-6)
})
test('the handle sits on the seabed', () => {
  for (const slope of [0.06, 0.14, 0.26]) { const h = reefHandle({ slope }); assert.ok(Math.abs(h.depth - depthAt(h.s, { slope })) < 1e-9) }
})
test('dragging past the ends stays inside the range', () => {
  for (const s of [-50, 0, 52, 53, 400, 1e6]) { const v = slopeAt(s); assert.ok(v >= RANGE.slope[0] && v <= RANGE.slope[1], `${s} gave ${v}`) }
  assert.equal(slopeAt(60), RANGE.slope[1]); assert.equal(slopeAt(1e6), RANGE.slope[0])
})
test('the words under the picture follow the wave', () => {
  assert.match(wording(makeSwell({ slope: 0.06 })), /thoải/); assert.match(wording(makeSwell({ slope: 0.2 })), /ống/)
  assert.notEqual(wording(makeSwell({ slope: 0.06 })), wording(makeSwell({ slope: 0.26 })))
})
test('the cut through the sea shows the wave the rider is on', () => {
  const r = newRide(makeSwell()); for (let i = 0; i < 600; i++) step(r, { steer: 0, pump: 0, stall: 0, jump: 0 }, 1 / 120)
  const line = sliceOf(r, 130), top = line.reduce((a, b) => b[1] > a[1] ? b : a), near = line.filter(p => Math.abs(p[0] + r.z) < 0.6)
  assert.ok(line.every(p => p.every(Number.isFinite))); assert.ok(top[1] > 0.7 * r.c.H, `highest point ${top[1]}`)
  assert.ok(near.some(p => Math.abs(p[1] - r.y) < 0.6), `rider at ${r.y.toFixed(2)}, water at ${near.map(p => p[1].toFixed(2))}`)
})
