import test from 'node:test'
import assert from 'node:assert/strict'
import { G, LIP_Q, LUT_SIZE, LUT_STEP, WORLD, depthAt, dropTime, makeSwell, section } from '../src/wave.js'
import { PATCHES, spectrum } from '../src/ocean.js'
import { SCENES } from '../src/scenes.js'
import { FORMULAS, sunAt } from '../src/sky.js'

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

// What each line in the sky of the numbers says, worked out again from the wave the game rides on.
const SAYS = {
  'c = √(g·h)': (w, s) => { const at = s => lut(w, 1, s)[3], [, , cos, h] = lut(w, 0, s); return [1 / ((at(s - 0.5) - at(s + 0.5)) * cos), Math.sqrt(G * h)] },
  'sin α / c = const': (w, s) => { const by = s => { const [, sin, , h] = lut(w, 0, s); return sin / Math.sqrt(G * h) }; return [by(s), by(20)] },
  'H = H₀·⁴√(h₀/h)·√(cos α₀/cos α)': (w, s) => { const [, , cos, h] = lut(w, 0, s), [, , cos0, h0] = lut(w, 0, 250); return [w.heightAt(s), w.heightAt(250) * (h0 / h) ** 0.25 * Math.sqrt(cos0 / cos)] },
  'H/h = 0,78': w => [w.breakHeight / w.breakDepth, 0.78],
  'y = H·sech²(q/w)': (w, s) => [section(w, 250, -4, {}).y, w.heightAt(250) / Math.cosh(4 / width(w, 250)) ** 2],
  'w = √(4h³/3H)': (w, s) => [lut(w, 1, 250)[2], width(w, 250)],
  'ξ = tan β / √(H/L₀)': w => [w.iribarren, (depthAt(w.breakS + 0.5, w.sea) - depthAt(w.breakS - 0.5, w.sea)) / Math.sqrt(w.breakHeight / (G * 12 ** 2 / (2 * Math.PI)))],
  'y = y₀ − ½·g·t²': w => { const y = 0.5 * w.breakHeight, t = dropTime(w.breakHeight, y); return [y, LIP_Q * w.breakHeight - 0.5 * G * t * t] },
}
const lut = (w, row, s) => w.lut.subarray((row * LUT_SIZE + s / LUT_STEP) * 4, (row * LUT_SIZE + s / LUT_STEP) * 4 + 4), width = (w, s) => { const h = lut(w, 0, s)[3], H = w.heightAt(s); return Math.sqrt(4 * h ** 3 / (3 * H)) }
test('the formulas in the sky of the numbers are the ones the wave is calculated with', () => {
  assert.equal(FORMULAS.length, 8); assert.deepEqual([...FORMULAS].sort(), Object.keys(SAYS).sort())
  const w = makeSwell(SCENES.find(s => s.id === 'song-so').sea); for (const line of FORMULAS) for (const s of [70, 90, 140]) { const [is, should] = SAYS[line](w, s); assert.ok(Math.abs(is / should - 1) < 0.02, `${line} at ${s} m: ${is} against ${should}`) }
})
