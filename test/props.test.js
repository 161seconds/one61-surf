import test from 'node:test'
import assert from 'node:assert/strict'
import { WORLD } from '../src/wave.js'
import { landHeight } from '../src/beach.js'
import { layout } from '../src/props.js'

const all = layout(), flat = Object.entries(all).flatMap(([kind, list]) => list.map(p => ({ kind, ...p })))
const apart = (a, b) => { const d = Math.abs(a.x - b.x); return Math.hypot(Math.min(d, WORLD - d), a.z - b.z) }

test('everything has a finite place inside one kilometre of coast', () => {
  for (const p of flat) assert.ok([p.x, p.y, p.z, p.turn, p.size].every(Number.isFinite) && p.x >= 0 && p.x < WORLD, JSON.stringify(p))
})
test('things on land stand on the sand, boats lie offshore beyond the break', () => {
  for (const p of flat) {
    if (p.kind === 'boat') assert.ok(p.z < -95, `boat at ${p.z}`)
    else { assert.ok(p.z > 2 && p.z < 90, `${p.kind} at ${p.z}`); const lift = p.y - landHeight(p.x, p.z); assert.ok(lift > -0.2 && lift < (p.roll > 2 ? 0.7 : 0.01), `${p.kind} floats ${lift}`) }
  }
})
test('palms do not grow through huts, parasols or each other', () => {
  for (const palm of all.palm) {
    for (const hut of all.hut) assert.ok(apart(palm, hut) > 4, 'palm in a hut')
    for (const p of all.parasol) assert.ok(apart(palm, p) > 2.5, 'palm in a parasol')
    for (const p of all.palm) if (p !== palm) assert.ok(apart(palm, p) > 1.5, 'two palms in one spot')
  }
})
test('there is a line of palms along the whole beach', () => {
  for (let x = 0; x < WORLD; x += 64) assert.ok(all.palm.some(p => Math.abs(p.x - x - 32) <= 32), `no palm near ${x}`)
  assert.ok(all.palm.length > 120 && flat.length < 700)
})
test('the same coast comes back every time', () => assert.deepEqual(layout(), all))
