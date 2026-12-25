// Going from one place to another behind a wall of foam.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createCrossing } from '../src/crossing.js'

const DT = 1 / 60, [HOME, BAY, ISLAND] = ['home', 'bay', 'island']
// Runs for some seconds and lists every place that was put up, with how much foam covered the lens at that moment.
const run = (c, seconds, ready = true) => { const up = []; for (let t = 0; t < seconds - 1e-9; t += DT) { const place = c.update(DT, ready); if (place) up.push([place, c.white]) } return up }

test('while nobody wants to go anywhere the lens stays clear', () => { const c = createCrossing(HOME); c.to(HOME); assert.deepEqual(run(c, 1), []); assert.equal(c.white, 0); assert.equal(c.held, false) })
test('the other place is put up once, and only when foam covers the whole lens', () => {
  const c = createCrossing(HOME); c.to(BAY); let before = 0, up = null
  for (let t = 0; t < 1 && !up; t += DT) { up = c.update(DT, false); assert.ok(c.white >= before); if (!up) assert.ok(c.white < 1); before = c.white }
  assert.equal(up, BAY); assert.equal(c.white, 1); c.to(BAY); assert.deepEqual(run(c, 1), [])
})
test('the foam waits until the place can be drawn, then runs off', () => {
  const c = createCrossing(HOME); c.to(BAY); assert.equal(run(c, 2, false).length, 1); assert.equal(c.white, 1); assert.equal(c.held, true)
  c.update(DT, true); assert.equal(c.held, false); let before = c.white; for (let t = 0; t < 1.2; t += DT) { c.update(DT, true); assert.ok(c.white <= before); before = c.white } assert.equal(c.white, 0)
})
test('whoever changes their mind on the way gets the place they asked for last', () => {
  const c = createCrossing(HOME); c.to(BAY); run(c, 0.1); c.to(ISLAND); assert.deepEqual(run(c, 2).map(u => u[0]), [ISLAND])
  c.to(HOME); run(c, 0.8, false); c.to(BAY); assert.deepEqual(run(c, DT, false), [[BAY, 1]], 'already covered: no need to wait')
  const back = createCrossing(HOME); back.to(BAY); run(back, 0.1); back.to(HOME); assert.deepEqual(run(back, 2), []); assert.equal(back.white, 0)
})
test('someone who runs back to the sea from a place they only looked at is home at once', () => {
  const c = createCrossing(HOME); c.to(BAY); run(c, 3); c.to(HOME, true); assert.equal(c.update(0, false), HOME); assert.equal(c.white, 1); assert.equal(c.held, true)
  c.update(DT, true); c.to(HOME, true); assert.equal(c.update(0, true), null); assert.ok(c.white <= 1); run(c, 2); c.to(HOME, true); c.update(DT, true); assert.equal(c.white, 0, 'no foam without a journey')
})
test('for players who asked for less motion the old picture is held, then it cuts', () => {
  const c = createCrossing(HOME, { still: true }); c.to(BAY); assert.equal(c.update(DT, false), BAY); assert.equal(c.white, 0); assert.equal(c.held, true); run(c, 1, false); assert.equal(c.held, true); c.update(DT, true); assert.equal(c.held, false); assert.equal(c.white, 0)
})
