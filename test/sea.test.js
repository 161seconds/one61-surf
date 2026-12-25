import test from 'node:test'
import assert from 'node:assert/strict'
import { WORLD } from '../src/wave.js'
import { PATCHES, spectrum } from '../src/ocean.js'
import { sunAt } from '../src/sky.js'

const energy = data => data.reduce((sum, v) => sum + v * v, 0)
test('the chop is the same on every visit and has no holes', () => {
  const a = spectrum(5); assert.ok(a.every(Number.isFinite) && energy(a) > 0); assert.deepEqual(spectrum(5), a)
})
test('stronger wind raises more chop', () => { const all = [3, 5, 8].map(v => energy(spectrum(v))); assert.ok(all[0] < all[1] && all[1] < all[2], all.join(', ')) })
test('every patch of chop fits the coast a whole number of times', () => { for (const L of PATCHES) assert.ok(Math.abs(WORLD / L - Math.round(WORLD / L)) < 1e-9, `${L}`) })
test('the sun climbs out of the sea and turns from red to white', () => {
  const day = [6.1, 7.2, 8.4, 9.5].map(sunAt), warmth = s => s.color[0] / s.color[2]
  for (const { dir } of day) { assert.ok(Math.abs(Math.hypot(...dir) - 1) < 1e-9); assert.ok(dir[1] > 0 && dir[2] < 0, 'above the horizon, over the water') }
  for (let i = 1; i < day.length; i++) assert.ok(day[i].dir[1] > day[i - 1].dir[1] && warmth(day[i]) < warmth(day[i - 1]))
})
