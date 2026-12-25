import test from 'node:test'
import assert from 'node:assert/strict'
import { dolphin, shell } from '../src/models.js'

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
