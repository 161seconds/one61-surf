import test from 'node:test'
import assert from 'node:assert/strict'
import { makeSwell } from '../src/wave.js'
import { newRide, step } from '../src/ride.js'
import { pilot } from '../src/pilot.js'
import { createPose } from '../src/pose.js'
import { CAPACITY, createDrops } from '../src/spray.js'

const DT = 1 / 60
function play(seconds, keys = pilot, watch) {
  const w = makeSwell(), r = newRide(w), pose = createPose(), drops = createDrops(5)
  for (let i = 0; i < seconds / DT; i++) {
    const events = []
    for (let k = 0; k < 2; k++) { step(r, keys(r), DT / 2); events.push(...r.events) }
    pose.update(r, DT); drops.update(r, pose, events, DT); watch?.(r, drops, events)
  }
  return { w, r, drops }
}

test('drops stay within the pool, move and die', () => {
  let most = 0
  const { drops } = play(40, pilot, (r, d) => { most = Math.max(most, d.count) })
  assert.ok(most > 150 && most <= CAPACITY, `at most ${most}`)
  for (let i = 0; i < drops.count * 12; i++) assert.ok(Number.isFinite(drops.data[i]))
})

test('the falling lip throws up spray where it lands, close to the water', () => {
  const { r, drops } = play(8)
  let near = 0
  for (let i = 0; i < drops.count; i++) { const o = i * 12; if (Math.abs(drops.data[o] - r.x) < 45 && drops.data[o + 1] > -0.6 && drops.data[o + 1] < 9) near++ }
  assert.ok(near / drops.count > 0.9, `${near} of ${drops.count} near the wave`)
})

test('a hard turn sprays more than cruising', () => {
  const rail = keys => { let n = 0; play(9, keys, (r, d) => { n = d.fromBoard }); return n }
  const idle = { steer: 0, pump: 0, stall: 0, jump: 0 }
  assert.ok(rail(() => ({ ...idle, steer: -1 })) > 2 * rail(() => idle))
})

test('falling in makes a big splash', () => {
  let before = 0, after = 0
  play(14, () => ({ steer: 0, pump: 0, stall: 1, jump: 0 }), (r, d, e) => { if (r.state === 'ride') before = d.count; else if (e.some(x => x.type === 'fall')) after = d.count })
  assert.ok(after > before + 60, `${before} then ${after}`)
})
