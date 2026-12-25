import test from 'node:test'
import assert from 'node:assert/strict'
import { buffalo, dolphin, floe, igloo, kite, light, penguin, rick, shell, shophouse, stilt } from '../src/models.js'

const reach = (m, axis) => { let a = Infinity, b = -Infinity; for (let i = axis; i < m.pos.length; i += 3) { a = Math.min(a, m.pos[i]); b = Math.max(b, m.pos[i]) } return [a, b] }
test('a shell turns about its middle, is about as large as a head and has a face on both sides', () => {
  const m = shell(), [x, y, z] = [0, 1, 2].map(k => reach(m, k))
  assert.ok(Math.abs(x[0] + x[1]) < 0.02 && Math.abs(z[0] + z[1]) < 0.02, 'off its axis'); assert.ok(x[1] - x[0] > 0.7 && x[1] - x[0] < 1 && y[1] - y[0] > 0.6 && y[1] - y[0] < 1); assert.ok(z[1] - z[0] > 0.12 && z[1] - z[0] < 0.4)
  assert.equal(m.leaf.length, m.pos.length / 3 * 2, 'shines at night'); for (let i = 0; i < m.nrm.length; i += 3) assert.ok(Math.abs(Math.hypot(m.nrm[i], m.nrm[i + 1], m.nrm[i + 2]) - 1) < 1e-3)
})
test('a dolphin looks along x, is the same on both sides, pale underneath, and beats its tail', () => {
  const m = dolphin(), [x, y, z] = [0, 1, 2].map(k => reach(m, k)); assert.ok(x[1] - x[0] > 2.2 && x[1] - x[0] < 2.8); assert.ok(Math.abs(z[0] + z[1]) < 0.02 && z[1] > 0.3 && z[1] < 0.6); assert.ok(y[1] > 0.4 && y[0] < -0.2, 'no fin on the back')
  let back = 0, belly = 0, n = 0, k = 0; for (let i = 0; i < m.pos.length / 3; i++) { const [px, py, ny] = [m.pos[i * 3], m.pos[i * 3 + 1], m.nrm[i * 3 + 1]], light = m.col[i * 4]; assert.ok(Math.abs(Math.hypot(...m.nrm.subarray(i * 3, i * 3 + 3)) - 1) < 1e-3); if (Math.abs(px) < 0.5 && Math.abs(py) < 0.3) { if (ny > 0.7) { back += light; n++ } else if (ny < -0.7) { belly += light; k++ } } if (px > 0) assert.equal(m.col[i * 4 + 3], 0, 'only the tail moves') }
  assert.ok(belly / k > 3 * back / n, `belly ${belly / k}, back ${back / n}`); assert.ok(m.pos.length / 9 < 1500, 'too heavy')
})
// Metres from end to end along x, up from the ground, and across; the most triangles one of them may have.
const SIZES = { penguin: [penguin, [0.3, 0.7], [0.7, 1.1], [0.35, 0.8], 700], igloo: [igloo, [4, 6.5], [1.8, 2.8], [4, 7], 1500], floe: [floe, [3, 7], [0.5, 1.2], [2.5, 6], 300], light: [light, [0.3, 0.8], [0.25, 0.7], [0.3, 0.8], 120],
  rick: [rick, [2, 4], [2.4, 4.5], [2, 4], 900], buffalo: [buffalo, [2, 3.6], [1.3, 2.4], [0.7, 1.9], 1400], stilt: [stilt, [6, 11], [5, 8], [5, 9], 900], shophouse: [() => shophouse(0), [4.4, 5.4], [6, 10], [5, 10], 1700], kite: [kite, [3, 30], [14, 32], [5, 30], 900] }
for (const [name, [build, long, high, wide, most]] of Object.entries(SIZES)) test(`${name}: as large as the real thing, whole, and light enough for the card`, () => {
  const m = build(), size = [0, 1, 2].map(k => { const [a, b] = reach(m, k); return k === 1 ? b : b - a }); assert.ok(m.pos.every(Number.isFinite))
  for (const [k, [a, b]] of [long, high, wide].entries()) assert.ok(size[k] >= a && size[k] <= b, `${size[k].toFixed(2)} m along ${'xyz'[k]}`)
  assert.ok(m.pos.length / 9 <= most, `${m.pos.length / 9} triangles`); assert.equal(m.col.length, m.pos.length / 3 * 4); if (m.leaf) assert.equal(m.leaf.length, m.pos.length / 3 * 2)
  for (let i = 0; i < m.nrm.length; i += 3) assert.ok(Math.abs(Math.hypot(m.nrm[i], m.nrm[i + 1], m.nrm[i + 2]) - 1) < 1e-3, `normal ${i / 3}`)
})
test('paper lanterns and the windows of the old houses shine after dark', () => {
  for (const m of [light(), shophouse(0), shophouse(1)]) { let lit = 0; for (let i = 0; i < m.leaf.length; i += 2) if (m.leaf[i] < -0.5 && m.leaf[i + 1] > 0) lit++; assert.ok(lit > 20, `${lit} corners shine`) }
})
