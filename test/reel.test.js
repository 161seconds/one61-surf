import test from 'node:test'
import assert from 'node:assert/strict'
import { createReel } from '../src/reel.js'
import { createPose } from '../src/pose.js'
import { newRide, step } from '../src/ride.js'
import { makeSwell } from '../src/wave.js'
import { DT, film } from './film.js'

const N = { steer: 0, pump: 0, stall: 0, jump: 0 }, w = makeSwell()
const calm = () => N, turn = (at, points) => ({ at, type: 'turn', points, combo: 1 })

test('a ride without a single trick leaves no film', () => { assert.equal(film(6, { rider: calm }).reel.clip, null) })
test('the film shows the best trick of the ride, from the run-up until after the landing', () => {
  const { reel, seen } = film(40), top = seen.reduce((a, b) => b.points > a.points ? b : a), { clip } = reel
  assert.equal(clip.points, top.points); assert.equal(clip.kind, top.type); assert.ok(clip.frames[0].t < clip.from && clip.frames.at(-1).t >= clip.to - 0.02)
  assert.ok(clip.from < clip.peak && clip.peak < clip.to); assert.ok(clip.to > top.t + 0.6, 'cut off right after the trick'); assert.ok(clip.to - clip.from > 2 && clip.to - clip.from < 7.5, `${clip.to - clip.from} s`)
})
test('a jump is filmed whole, and its peak is the highest point of the flight', () => {
  const { reel: { clip }, seen } = film(40, { keep: e => e.type === 'air' }), air = seen.filter(e => e.type === 'air').reduce((a, b) => b.points > a.points ? b : a), high = clip.frames.filter(f => f.t > air.t - air.seconds && f.t < air.t).reduce((a, b) => b.r.y > a.r.y ? b : a)
  assert.equal(clip.kind, 'air'); assert.ok(clip.from < air.t - air.seconds - 0.8); assert.ok(Math.abs(high.t - clip.peak) < 0.25, `peak ${clip.peak}, highest at ${high.t}`)
  assert.ok(clip.slow[0] <= air.t - air.seconds + 0.2 && clip.slow[1] >= air.t - 0.2 && clip.slow[0] < clip.peak && clip.peak < clip.slow[1])
})
test('only a better trick takes the place of the one kept so far', () => {
  const some = film(16, { rider: calm, awards: [turn(5, 200), turn(9, 900), turn(13, 300)] }).reel; assert.equal(some.clip.points, 900); assert.ok(some.clip.from > 5 && some.clip.to < 13)
  const same = film(16, { rider: calm, awards: [turn(5, 200), turn(11, 200)] }).reel; assert.ok(same.clip.to < 9, 'the first of two equal ones stays')
  const quick = film(12, { rider: calm, awards: [turn(5, 200), turn(5.3, 900)] }).reel; assert.equal(quick.clip.points, 900)
})
test('a tube that ends under the white water is on the film too', () => {
  const r = newRide(w), pose = createPose(), reel = createReel()
  for (let i = 0; i < 200; i++) { step(r, N, DT); pose.update(r, DT); reel.record(r, pose, [], r.t) }
  r.state = 'fall'; r.t += DT; reel.record(r, pose, [{ type: 'tube', seconds: 2, points: 500, combo: 1 }, { type: 'fall' }], r.t); assert.equal(reel.clip.kind, 'tube'); assert.ok(reel.clip.frames.every(f => f.r.state === 'ride')); assert.ok(reel.clip.peak < reel.clip.to)
})
test('only the ride can be heard on the film, not the coins and the jobs', () => {
  const { reel } = film(8, { rider: calm, awards: [turn(5, 200), { at: 5, type: 'shell', row: 1 }, { at: 5.5, type: 'task', pay: 5 }, { at: 5.6, type: 'jump' }] }); assert.deepEqual(reel.clip.frames.flatMap(f => f.events.map(e => e.type)), ['turn', 'jump'])
})
test('the film ends before the fall', () => {
  const { reel, r } = film(30, { rider: () => ({ ...N, steer: 1 }), awards: [turn(1.5, 500)] }); assert.equal(r.state, 'fall'); assert.ok(reel.clip); assert.ok(reel.clip.frames.every(f => f.r.state === 'ride'))
  const late = film(30, { rider: () => ({ ...N, steer: 1 }), awards: [turn(r.t - r.fallT - 0.1, 500)] }).reel; assert.ok(late.clip.to <= late.clip.frames.at(-1).t + 1e-9 && late.clip.peak <= late.clip.to)
})
test('what is on the film stays as it was while the ride goes on', () => {
  const { reel, r } = film(8, { rider: calm, awards: [turn(5, 200)] }), f = reel.clip.frames[3], copy = JSON.stringify([f.r.x, f.r.c.tau, [...f.joints], f.board])
  for (let i = 0; i < 100; i++) step(r, N, DT); assert.equal(JSON.stringify([f.r.x, f.r.c.tau, [...f.joints], f.board]), copy); assert.notEqual(f.r.c, reel.clip.frames[4].r.c)
})
test('a long ride needs no more memory than a short one, and the next ride starts with an empty reel', () => {
  const { reel } = film(60, { rider: calm }); assert.ok(reel.length < 10 / DT, `${reel.length} pictures`); reel.record(newRide(w), createPose(), [turn(0, 100)], 0); reel.clear(); assert.equal(reel.length, 0); assert.equal(reel.clip, null)
})
