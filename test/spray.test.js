import test from 'node:test'
import assert from 'node:assert/strict'
import { makeSwell } from '../src/wave.js'
import { newRide, step } from '../src/ride.js'
import { pilot } from '../src/pilot.js'
import { createPose } from '../src/pose.js'
import { CAPACITY, createDrops } from '../src/spray.js'
import { find } from '../src/gear.js'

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

test('a basket boat throws its water from further out than a board, and none of it starts inside', () => {
  const out = board => { const w = makeSwell(), r = newRide(w, { board }), pose = createPose(), drops = createDrops(5); let far = 0, near = 9; for (let i = 0; i < 120; i++) { for (let k = 0; k < 2; k++) step(r, { steer: -1, pump: 0, stall: 0, jump: 0 }, DT / 2); pose.update(r, DT); const before = drops.count; drops.update(r, pose, [], DT); for (let j = before; j < drops.count; j++) { const d = [0, 1, 2].map(k => drops.data[j * 12 + k] - pose.board.pos[k]); far = Math.max(far, Math.abs(d[0] * pose.board.right[0] + d[2] * pose.board.right[2])); const on = v => d[0] * v[0] + d[1] * v[1] + d[2] * v[2]; if (on(pose.board.up) > -0.03) near = Math.min(near, Math.hypot(on(pose.board.fwd), on(pose.board.right))) } } return { far, near } }
  const basket = out(find('board', 'thung-chai')); assert.ok(basket.far > out(find('board', 'mat-thuyen')).far + 0.2); assert.ok(basket.near > 0.53, `a drop starts ${basket.near.toFixed(2)} m from the middle`)
})
test('the drops leave from the edge of the board, however it is tilted', () => {
  for (const board of [find('board', 'mat-thuyen'), find('board', 'thung-chai')]) {
    const r = newRide(makeSwell(), { board }), pose = createPose(), drops = createDrops(5); let off = 0
    for (let i = 0; i < 300; i++) { for (let k = 0; k < 2; k++) step(r, { steer: Math.sin(i / 30), pump: 0, stall: 0, jump: 0 }, DT / 2); pose.update(r, DT); const before = drops.count, from = drops.fromBoard; drops.update(r, pose, [], DT); for (let j = drops.count - (drops.fromBoard - from); j < drops.count && drops.count > before; j++) off = Math.max(off, Math.abs([0, 1, 2].reduce((sum, k) => sum + (drops.data[j * 12 + k] - pose.board.pos[k]) * pose.board.up[k], 0))) }
    assert.ok(off < 0.06, `${board.name}: a drop starts ${off.toFixed(2)} m above or below the board`)
  }
})
test('falling in makes a big splash', () => {
  let before = 0, after = 0
  play(14, () => ({ steer: 0, pump: 0, stall: 1, jump: 0 }), (r, d, e) => { if (r.state === 'ride') before = d.count; else if (e.some(x => x.type === 'fall')) after = d.count })
  assert.ok(after > before + 60, `${before} then ${after}`)
})
