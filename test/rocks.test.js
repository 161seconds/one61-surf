// Limestone towers, the pair called Trống Mái and the volcano: solid shapes that keep out of the way of the surfers.
import test from 'node:test'
import assert from 'node:assert/strict'
import { landHeight } from '../src/beach.js'
import { STONES, stones } from '../src/rocks.js'
import { SCENES } from '../src/scenes.js'
import { WORLD } from '../src/wave.js'

const apart = (a, b) => { const d = Math.abs(a.x - b.x); return Math.hypot(Math.min(d, WORLD - d), a.z - b.z) }

for (const [name, build] of Object.entries(STONES)) test(`${name} is a closed shape without folds or holes`, () => {
  const { pos, nrm, index } = build(); assert.ok(pos.every(Number.isFinite) && nrm.every(Number.isFinite)); assert.ok(index.every(i => i < pos.length / 3)); assert.ok(index.length / 3 < 16000, `${index.length / 3} triangles`)
  for (let i = 0; i < pos.length; i += 3) assert.ok(Math.hypot(pos[i], pos[i + 2]) < 1.3 && pos[i + 1] <= 1.1, `reaches ${Math.hypot(pos[i], pos[i + 2]).toFixed(2)} out and ${pos[i + 1].toFixed(2)} up`)      // what the layout counts on
  let out = 0, all = 0
  for (let k = 0; k < nrm.length; k += 3) assert.ok(Math.abs(Math.hypot(nrm[k], nrm[k + 1], nrm[k + 2]) - 1) < 1e-3, `normal ${k / 3}`)
  // Triangles turn their outside the way their normals point, or the card would throw them away as the back of something.
  for (let i = 0; i < index.length; i += 3) {
    const [a, b, c] = [0, 1, 2].map(k => index[i + k] * 3), u = [0, 1, 2].map(k => pos[b + k] - pos[a + k]), v = [0, 1, 2].map(k => pos[c + k] - pos[a + k]), n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]
    if (Math.hypot(...n) < 1e-9) continue
    all++; if (n[0] * nrm[a] + n[1] * nrm[a + 1] + n[2] * nrm[a + 2] > 0) out++
  }
  assert.ok(out / all > 0.97, `${(100 * out / all).toFixed(1)}% face outwards`)
})
test('no rock stands where people surf, and those on land leave the beach free', () => {
  for (const place of SCENES) for (const { name, x, z, width, height } of stones(place)) {
    assert.ok(STONES[name] && [x, z, width, height].every(Number.isFinite) && x >= 0 && x < WORLD && height > 0, `${place.id}: ${name}`)
    assert.ok(z < 0 ? z + width * 1.3 < -88 : z - width * 1.3 > 78, `${place.id}: ${name} at ${z.toFixed(0)}, ${width.toFixed(0)} m wide`)
  }
})
test('Hạ Long is full of islands, near and far, and the pair Trống Mái stands free of them', () => {
  const all = stones(SCENES.find(s => s.id === 'ha-long')), isles = all.filter(s => s.z < 0 && s.name.startsWith('tower')), pair = all.filter(s => s.name === 'cock' || s.name === 'hen')
  assert.ok(isles.length >= 24 && all.length <= 110, `${isles.length} of ${all.length}`); assert.ok(isles.some(s => s.z > -300) && isles.some(s => s.z < -550)); assert.equal(pair.length, 2)
  for (const s of isles) for (const p of pair) assert.ok(apart(s, p) > s.width * 1.3 + 25, `an island ${apart(s, p).toFixed(0)} m from Trống Mái`)
  for (let x = 0; x < WORLD; x += 128) assert.ok(isles.some(s => Math.min(Math.abs(s.x - x - 64), WORLD - Math.abs(s.x - x - 64)) < 90), `an empty sea near ${x}`)
})
test('the feet of the rocks go down below the water and into the ground', () => {
  for (const place of SCENES) for (const { name, x, y, z, height } of stones(place)) { const low = STONES[name]().pos.reduce((m, v, i) => i % 3 === 1 ? Math.min(m, v) : m, 9) * height + y; assert.ok(low < (z < 0 ? -5 : landHeight(x, z, place) - 2), `${place.id}: ${name} ends at ${low.toFixed(1)}`) }
})
test('the coconut beach has no rocks in its sea, the black island a few tall ones, and the same ones come back every time', () => {
  assert.deepEqual(stones(SCENES[0]), []); assert.deepEqual(stones(SCENES[3]), stones(SCENES[3]))
  const black = stones(SCENES.find(s => s.id === 'cat-den')).filter(s => s.z < 0); assert.ok(black.length >= 4 && black.length <= 14 && Math.max(...black.map(s => s.height / s.width)) > 3)
})
test('the volcano stands far off, beside the way the surfer looks, and its smoke starts at the rim', () => {
  const { mountain } = SCENES.find(s => s.id === 'cat-den'), far = Math.hypot(mountain.x, mountain.z), rim = STONES.volcano().pos.reduce((m, v, i) => i % 3 === 1 ? Math.max(m, v) : m, 0)
  assert.ok(far > 3000 && far < 9000); assert.ok(Math.atan2(-mountain.z, mountain.x) > 0 && Math.atan2(-mountain.z, mountain.x) < 0.5); assert.ok(mountain.height / far > 0.18, 'too low to see'); assert.ok(Math.abs(mountain.smoke * mountain.height - rim * mountain.height) < 120)
})
