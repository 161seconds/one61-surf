import test from 'node:test'
import assert from 'node:assert/strict'
import { crop, spot } from '../src/print.js'

const view = { eye: [100, 2, 0], at: [100, 2, -10], up: [0, 1, 0], fov: Math.PI / 2 }
test('what the camera looks at lies in the middle, the picture slides with the words', () => {
  const near = (a, b) => a.forEach((v, i) => assert.ok(Math.abs(v - b[i]) < 1e-6, `${a} instead of ${b}`))
  near(spot(view, [100, 2, -10], 800, 600), [400, 300]); near(spot({ ...view, shift: [0.5, 0] }, [100, 2, -10], 800, 600), [600, 300]); near(spot({ ...view, shift: [0, 0.5] }, [100, 2, -10], 800, 600), [400, 150])
  near(spot(view, [100, 12, -10], 800, 600), [400, 0]); near(spot(view, [110, 2, -10], 800, 600), [700, 300])
})
test('the paper shows the rider in the middle and never anything from beyond the picture', () => {
  for (const [w, h, shape] of [[1600, 900, 1.5], [1024, 768, 1.5], [780, 1688, 0.8], [600, 640, 0.8]]) for (const at of [[w / 2, h / 2], [0, 0], [w, h], [w * 0.6, h * 0.3], [-50, h * 2]]) {
    const [x, y, broad, tall] = crop(at, w, h); assert.ok(x >= 0 && y >= 0 && x + broad <= w + 1e-6 && y + tall <= h + 1e-6, `${w}x${h}`); assert.ok(Math.abs(broad / tall - shape) < 0.01); assert.ok(broad * tall > 0.3 * Math.min(w * h, w * w * 1.25))
  }
  const [x, y, broad, tall] = crop([900, 450], 1600, 900); assert.ok(Math.abs(x + broad / 2 - 900) < 1 && Math.abs(y + tall / 2 - 450) < 1)
})
