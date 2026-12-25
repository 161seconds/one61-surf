import test from 'node:test'
import assert from 'node:assert/strict'
import { createShells } from '../src/shells.js'
import { SCENES } from '../src/scenes.js'
import { makeSwell } from '../src/wave.js'
import { newRide, step } from '../src/ride.js'

const DT = 1 / 60, IDLE = { steer: 0, pump: 0, stall: 0, jump: 0 }
// Rides for so many seconds; input(r, shells) says what is pressed. Returns the events of the shells.
function play(seconds, input = () => ({}), { sea, watch } = {}) {
  const r = newRide(makeSwell(sea)), shells = createShells(), seen = []
  for (let t = 0; t < seconds && r.state === 'ride'; t += DT) {
    const keys = { ...IDLE, ...input(r, shells) }; for (let i = 0; i < 2; i++) step(r, keys, DT / 2)
    seen.push(...shells.update(r, DT)); watch?.(r, shells, t)
  }
  return { r, shells, seen }
}
// Somebody who goes up and down the face, and once there are shells aims at the next one, a moment too late.
const follow = (r, { all }) => {
  const next = all.filter(s => !s.lift && !s.got && s.at > r.x + 1.5).sort((a, b) => a.at - b.at)[0], off = next ? next.h - r.height - 0.3 * r.climb : r.t % 3 < 1.5 ? 1 : -1
  return { steer: Math.abs(off) > 0.07 ? -Math.sign(off) : 0 }
}

test('shells lie on the open face ahead, just above the water, and stay where they are along the beach', () => {
  for (const { id, sea } of SCENES) {
    const first = new Map(); let most = 0
    play(20, follow, { sea, watch(r, { all }) {
      most = Math.max(most, all.length)
      for (const s of all) {
        if (s.got) continue                                          // caught: it flies off with the rider
        if (!first.has(s)) { first.set(s, s.x); assert.ok(s.at > r.x + 5, `${id}: a shell appears ${s.at - r.x} m ahead`) }
        assert.ok(Math.abs(s.x - s.at) < 0.3, `${id}: slid ${s.x - s.at} m along the beach`); assert.ok([s.x, s.y, s.z, s.turn, s.size, s.seed].every(Number.isFinite), 'cannot be drawn')
      }
    } })
    assert.ok(first.size > 12 && most <= 24, `${id}: ${first.size} shells, ${most} at once`)
  }
})

test('whoever steers along the line gets most of it, in every place', () => {
  for (const { id, sea } of SCENES) {
    const { seen, r } = play(45, follow, { sea }); assert.ok(r.t > 30, `${id}: fell after ${r.t} s`)
    assert.ok(r.shells >= 16, `${id}: ${r.shells} shells in ${r.t.toFixed(0)} s`); assert.equal(seen.length, r.shells)
  }
})

test('shells of one line are counted, so that each can sound higher than the last', () => {
  const { seen } = play(20, follow); assert.ok(seen.every(e => e.type === 'shell' && e.row >= 1)); assert.ok(seen.some(e => e.row >= 4)); assert.equal(seen[0].row, 1)
})

test('nothing for somebody who lets go of the keys, or only taps one now and then', () => {
  for (const { id, sea } of SCENES) for (const [name, input] of [['idle', () => ({})], ['tapping', r => ({ steer: r.t % 3.5 < 0.15 ? -1 : 0 })]]) {
    const { r } = play(60, input, { sea }); assert.ok(r.t > 59); assert.equal(r.shells, 0, `${id}, ${name}: ${r.shells} shells`)
  }
})

test('the tube has shells of its own, for as long as one is inside', () => {
  // Waits for the tube, as the autopilot does.
  let inside = 0, there = 0
  const { r } = play(40, r => ({ stall: r.ahead > -2.5 && r.t % 20 > 6 && r.t % 20 < 13 ? 1 : 0, pump: r.t % 20 > 14 ? 1 : 0 }), { sea: SCENES.find(s => s.id === 'cat-den').sea, watch(r, { all }) { if (r.covered) inside += DT; if (all.some(s => s.tube)) there += DT } })
  assert.ok(inside > 1, `only ${inside.toFixed(1)} s in the tube`); assert.ok(there > 1); assert.ok(r.shells > 3)
})

test('some hang over the lip, where only a jump gets them', () => {
  const climber = () => ({ steer: -1 }), jumper = (r, { all }) => {
    const hoop = all.filter(s => s.lift && !s.got && s.at > r.x).sort((a, b) => a.at - b.at)[0]
    const far = hoop ? hoop.at - r.x : 99
    if (r.air) return {}
    if (far < 13) return { steer: -1, jump: far < 5 && r.height > 0.55 && r.climb > 0 ? 1 : 0 }           // a run up from below
    return far < 24 ? { steer: r.height > 0.3 ? 1 : 0 } : follow(r, { all })
  }
  const caught = (input, sea) => { const high = new Set(); let hung = 0; play(60, input, { sea, watch: (_, { all }) => all.forEach(s => { if (s.lift) { hung++; if (s.got) high.add(s) } }) }); assert.ok(hung, 'none in a minute'); return high.size }
  for (const { id, sea } of SCENES) { assert.equal(caught(climber, sea), 0, `${id}: caught from the face`); assert.ok(caught(jumper, sea) >= 2, `${id}: out of reach for a jump as well`) }
})

test('a new ride starts with a clean face', () => { const { shells } = play(8, follow); assert.ok(shells.all.length); shells.clear(); assert.equal(shells.all.length, 0) })
