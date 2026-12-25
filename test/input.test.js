import test from 'node:test'
import assert from 'node:assert/strict'
import { createInput } from '../src/input.js'

const fire = (el, type, props = {}) => { const e = new Event(type, { cancelable: true }); for (const k in props) Object.defineProperty(e, k, { value: props[k] }); el.dispatchEvent(e); return e }
function setup() { const win = new EventTarget(), pad = new EventTarget(); let now = 0; const input = createInput(win, pad, () => now); return { win, pad, input, wait: ms => { now += ms } } }
const NONE = { steer: 0, pump: 0, stall: 0, jump: 0 }

test('arrow keys and WASD steer, pump, stall and jump', () => {
  for (const [code, want] of [['ArrowLeft', { steer: -1 }], ['KeyA', { steer: -1 }], ['ArrowRight', { steer: 1 }], ['KeyD', { steer: 1 }], ['ArrowUp', { pump: 1 }], ['KeyW', { pump: 1 }], ['ArrowDown', { stall: 1 }], ['KeyS', { stall: 1 }], ['Space', { jump: 1 }]]) {
    const { win, input } = setup(), e = fire(win, 'keydown', { code })
    assert.deepEqual(input.read(), { ...NONE, ...want }, code); assert.ok(e.defaultPrevented, `${code} would scroll the page`)
    fire(win, 'keyup', { code }); assert.deepEqual(input.read(), NONE)
  }
})
test('with both directions held the newest one wins, and the older one returns', () => {
  const { win, input } = setup()
  fire(win, 'keydown', { code: 'ArrowLeft' }); fire(win, 'keydown', { code: 'ArrowRight' }); assert.equal(input.read().steer, 1)
  fire(win, 'keyup', { code: 'ArrowRight' }); assert.equal(input.read().steer, -1)
})
test('leaving the window lets go of every key', () => {
  const { win, input } = setup(); fire(win, 'keydown', { code: 'ArrowLeft' }); fire(win, 'blur'); assert.deepEqual(input.read(), NONE)
})
test('browser shortcuts and keys meant for a slider or a button are left alone', () => {
  const { win, input } = setup()
  assert.ok(!fire(win, 'keydown', { code: 'KeyS', ctrlKey: true }).defaultPrevented)
  assert.ok(!fire(win, 'keydown', { code: 'ArrowLeft', target: { matches: s => s.includes('input') } }).defaultPrevented)
  assert.deepEqual(input.read(), NONE)
})
test('one thumb on a touch screen: drag to steer, pump and stall, tap to jump', () => {
  const { pad, input, wait } = setup(), touch = (type, x, y) => fire(pad, type, { pointerId: 1, pointerType: 'touch', clientX: x, clientY: y })
  touch('pointerdown', 200, 300); assert.deepEqual(input.read(), NONE)
  touch('pointermove', 150, 305); assert.deepEqual(input.read(), { ...NONE, steer: -1 })
  touch('pointermove', 205, 370); assert.deepEqual(input.read(), { ...NONE, stall: 1 })
  touch('pointermove', 205, 240); assert.deepEqual(input.read(), { ...NONE, pump: 1 })
  wait(400); touch('pointerup', 205, 240); assert.deepEqual(input.read(), NONE)
  touch('pointerdown', 200, 300); wait(90); touch('pointerup', 202, 301); assert.equal(input.read().jump, 1)
  wait(200); assert.equal(input.read().jump, 0)
})
test('while one finger steers, touching with a second one jumps', () => {
  const { pad, input, wait } = setup(), touch = (type, pointerId, x) => fire(pad, type, { pointerId, pointerType: 'touch', clientX: x, clientY: 300 })
  touch('pointerdown', 1, 200); touch('pointermove', 1, 140); touch('pointerdown', 2, 500)
  assert.deepEqual(input.read(), { ...NONE, steer: -1, jump: 1 })
  touch('pointerup', 2, 500); wait(200); assert.deepEqual(input.read(), { ...NONE, steer: -1 })
})
test('a mouse on the picture does not steer', () => {
  const { pad, input } = setup(); fire(pad, 'pointerdown', { pointerId: 1, pointerType: 'mouse', clientX: 0, clientY: 0 }); fire(pad, 'pointermove', { pointerId: 1, pointerType: 'mouse', clientX: 300, clientY: 0 })
  assert.deepEqual(input.read(), NONE)
})

test('a button that still has the focus takes only Space and Enter; a slider takes every key', () => {
  const { win, input } = setup(), on = kind => ({ matches: s => s.split(',').some(x => x.trim() === kind) })
  fire(win, 'keydown', { code: 'ArrowLeft', target: on('button') }); assert.equal(input.read().steer, -1); fire(win, 'keyup', { code: 'ArrowLeft' })
  fire(win, 'keydown', { code: 'Space', target: on('button') }); assert.equal(input.read().jump, 0)
  fire(win, 'keydown', { code: 'ArrowLeft', target: on('input') }); assert.equal(input.read().steer, 0)
})

// Seen from the front, the wave stands on the right: the arrows follow the picture.
test('with the camera in front, left and right change places and nothing else does', () => {
  const { win, input } = setup(); input.mirror = true
  for (const [code, want] of [['ArrowLeft', { steer: 1 }], ['KeyD', { steer: -1 }], ['ArrowUp', { pump: 1 }], ['ArrowDown', { stall: 1 }], ['Space', { jump: 1 }]]) {
    fire(win, 'keydown', { code }); assert.deepEqual(input.read(), { ...NONE, ...want }, code); fire(win, 'keyup', { code }); assert.deepEqual(input.read(), NONE)
  }
})
test('a key or a thumb held while the camera changes sides goes on doing what it did', () => {
  const { win, pad, input } = setup(), touch = (type, x) => fire(pad, type, { pointerId: 1, pointerType: 'touch', clientX: x, clientY: 300 })
  fire(win, 'keydown', { code: 'ArrowLeft' }); input.mirror = true; assert.equal(input.read().steer, -1)
  fire(win, 'keyup', { code: 'ArrowLeft' }); assert.equal(input.read().steer, 0); fire(win, 'keydown', { code: 'ArrowLeft' }); assert.equal(input.read().steer, 1); fire(win, 'keyup', { code: 'ArrowLeft' })
  touch('pointerdown', 200); touch('pointermove', 140); assert.equal(input.read().steer, 1); input.mirror = false; assert.equal(input.read().steer, 1)
  touch('pointerup', 140); touch('pointerdown', 200); touch('pointermove', 140); assert.equal(input.read().steer, -1)
})
test('letting go of one of two keys that do the same keeps the other one working', () => {
  const { win, input } = setup(); fire(win, 'keydown', { code: 'ArrowLeft' }); fire(win, 'keydown', { code: 'KeyA' }); fire(win, 'keyup', { code: 'KeyA' }); assert.equal(input.read().steer, -1)
})
