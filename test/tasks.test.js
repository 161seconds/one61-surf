import test from 'node:test'
import assert from 'node:assert/strict'
import { TASKS, createTasks } from '../src/tasks.js'
import { createLocker } from '../src/locker.js'
import { RANGE } from '../src/game.js'
import { SCENES } from '../src/scenes.js'
import { makeSwell } from '../src/wave.js'
import { newRide, step } from '../src/ride.js'
import { createShells } from '../src/shells.js'
import { pilot } from '../src/pilot.js'

const memory = (value = null) => ({ value, get() { return this.value }, set(v) { this.value = v } })
const all = TASKS.flat(), sea = SCENES[0].sea, still = { speed: 0, tubeT: 0 }
const turn = { type: 'turn', points: 100, combo: 1 }, fresh = store => { const locker = createLocker(store ?? memory()), tasks = createTasks(locker); tasks.begin(); return { locker, tasks } }
// Does whatever a task of this kind asks for, a little more than needed.
const feat = ({ kind, want }, n = Math.ceil(want)) => ({
  turns: Array(n).fill(turn), tubes: Array(n).fill({ type: 'tube', seconds: 1, points: 9, combo: 1 }), airs: Array(n).fill({ type: 'air', seconds: 0.5, spins: 0, points: 9, combo: 1 }), shells: Array(n).fill({ type: 'shell', row: 1 }), high: [{ type: 'shell', row: 1, high: true }], points: [{ type: 'turn', points: want, combo: 1 }],
  hang: [{ type: 'air', seconds: want, spins: 0, points: 9, combo: 1 }], spins: [{ type: 'air', seconds: 1, spins: want, points: 9, combo: 1 }], row: [{ type: 'shell', row: want }], combo: [{ type: 'turn', points: 1, combo: want }],
})[kind] ?? []
const place = task => task.sea ? SEAS.find(task.sea) : sea
const SEAS = Object.entries(RANGE).flatMap(([k, ends]) => ends.map(v => ({ ...sea, [k]: v })))

test('three jobs a ride: an easy one, a harder one, and one for people who shape the seabed or know their tricks', () => {
  const { tasks } = fresh(); assert.equal(tasks.list.length, 3); assert.deepEqual(tasks.list.map(t => t.pay), [5, 10, 20]); assert.ok(tasks.list.every(t => !t.done && t.text))
  assert.equal(new Set(all.map(t => t.id)).size, all.length); assert.ok(TASKS.every(pool => pool.length >= 6)); for (const { text } of all) assert.ok(text.length <= 52, text)
})
test('some can only be done after the seabed has been changed, and the panel can make every sea they ask for', () => {
  const shaped = all.filter(t => t.sea); assert.ok(shaped.length >= 3); for (const t of shaped) { assert.ok(!t.sea(sea), `${t.id} needs no shaping`); assert.ok(SEAS.some(t.sea), `${t.id} cannot be made`) }
})
test('a job that is done pays once, at once, and keeps its tick until the ride is over', () => {
  const { tasks, locker } = fresh(), [easy] = tasks.list, events = feat(TASKS[0][0]); assert.ok(events.length > 1)
  assert.deepEqual(tasks.update(still, events.slice(1), sea), []); const [news] = tasks.update(still, events.slice(0, 1), sea)
  assert.deepEqual(news, { type: 'task', text: easy.text, pay: 5 }); assert.equal(locker.coins, 5); assert.ok(tasks.list[0].done); assert.equal(tasks.list[0].text, easy.text)
  assert.deepEqual(tasks.update(still, events, sea), []); assert.equal(locker.coins, 5); assert.equal(tasks.paid, 5)
})
test('the next ride has a new job in its place, and the others start from nothing', () => {
  const store = memory(), { tasks } = fresh(store), before = tasks.list.map(t => t.text); tasks.update(still, feat(TASKS[0][0]), sea); tasks.begin(); assert.equal(tasks.paid, 0)
  assert.notEqual(tasks.list[0].text, before[0]); assert.deepEqual(tasks.list.slice(1).map(t => t.text), before.slice(1)); assert.ok(tasks.list.every(t => !t.done))
  assert.deepEqual(fresh(store).tasks.list.map(t => t.text), tasks.list.map(t => t.text), 'kept for the next visit')
  tasks.update(still, Array(TASKS[0][1].want - 1).fill(turn), sea); tasks.begin(); assert.deepEqual(tasks.update(still, [turn], sea), [], 'counted over two rides')
})
test('every job can be done and pays, and after the last one the first comes back', () => {
  for (const [slot, pool] of TASKS.entries()) {
    const { tasks, locker } = fresh(); let coins = 0
    for (const task of [...pool, pool[0]]) {
      assert.equal(tasks.list[slot].text, task.text); const water = place(task); if (task.sea) { tasks.update({ speed: 30, tubeT: 9 }, feat(task), sea); assert.ok(!tasks.list[slot].done, `${task.id} in the wrong sea`) }
      tasks.update({ speed: task.kind === 'speed' ? task.want : 0, tubeT: task.kind === 'tube' ? task.want : 0 }, feat(task), water); assert.ok(tasks.list[slot].done, task.id); coins += [5, 10, 20][slot]; tasks.begin()
    }
    assert.ok(locker.coins >= coins)
  }
})
test('damaged or unknown jobs in the save are replaced', () => {
  for (const kept of [null, 'x', [1, 2, 3], ['nope'], ['nhat-5', {}, 'ong-3s', 'a', 'b']]) { const { tasks } = fresh(memory(JSON.stringify({ coins: 3, tasks: kept }))); assert.deepEqual(tasks.list.map(t => t.pay), [5, 10, 20], JSON.stringify(kept)) }
})

// The physics allows them all: riders who know their trade do each of them within a minute.
const N = { steer: 0, pump: 0, stall: 0, jump: 0 }, DT = 1 / 120
const aim = (r, h) => { const up = h - r.height - 0.25 * r.climb; return Math.abs(up) > 0.06 ? -Math.sign(up) : 0 }
const RIDERS = {
  tube: () => { let last = 0; return r => { const e = r.ahead + 0.8 * (r.ahead - last) / DT + 5.6; last = r.ahead; return { ...N, steer: aim(r, 0.24), stall: e > 0.25 ? 1 : 0, pump: e < -0.25 ? 1 : 0 } } },
  spin: turns => () => r => r.air ? { ...N, steer: r.trick && Math.abs(r.spin) < turns * 2 * Math.PI - 1 ? 1 : 0 } : { ...N, steer: r.t % 5 < 1.6 ? 1 : -1, jump: r.t % 5 > 2 && r.height > 0.7 && r.yaw < -0.35 ? 1 : 0 },
  shells: () => (r, { all }) => {
    const hoop = all.find(s => s.lift && !s.got && s.at > r.x), far = hoop ? hoop.at - r.x : 99, next = all.filter(s => !s.lift && !s.got && s.at > r.x + 1).sort((a, b) => a.at - b.at)[0]
    if (r.air) return N; if (far < 13) return { ...N, steer: -1, jump: far < 5 && r.height > 0.55 && r.climb > 0 ? 1 : 0 }; if (far < 24) return { ...N, steer: r.height > 0.3 ? 1 : 0 }
    return { ...N, steer: next ? aim(r, next.h) : r.t % 3 < 1.5 ? -1 : 1 }
  },
  autopilot: () => pilot,
}
const WHO = { tubes: RIDERS.tube, tube: RIDERS.tube, shells: RIDERS.shells, high: RIDERS.shells, row: RIDERS.shells, speed: RIDERS.spin(1) }
for (const task of all) test(`can be done on the water: ${task.text}`, () => {
  const water = makeSwell(place(task)), who = WHO[task.kind] ?? (task.kind === 'spins' ? RIDERS.spin(task.want) : RIDERS.autopilot)
  const done = [0, 300, 600].some(waveX => {
    const store = memory(JSON.stringify({ tasks: TASKS.map((pool, i) => pool.includes(task) ? task.id : TASKS[i][0].id) })), tasks = createTasks(createLocker(store)), slot = TASKS.findIndex(pool => pool.includes(task)); tasks.begin()
    const r = newRide(water, { waveX }), shells = createShells(), rider = who()
    for (let t = 0; t < 60 && r.state === 'ride' && !tasks.list[slot].done; t += DT) { step(r, rider(r, shells), DT); tasks.update(r, [...r.events, ...shells.update(r, DT)], water.sea) }
    return tasks.list[slot].done
  }); assert.ok(done, 'nobody managed it')
})
