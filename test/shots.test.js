import test from 'node:test'
import assert from 'node:assert/strict'
import { WORLD, makeSwell } from '../src/wave.js'
import { landHeight } from '../src/beach.js'
import { newRide, step } from '../src/ride.js'
import { pilot } from '../src/pilot.js'
import { aside, lens, waterAt } from '../src/camera.js'
import { lookAt, mul, perspective, slide } from '../src/math.js'
import { layout } from '../src/props.js'
import { SHOTS, createDirector } from '../src/shots.js'

const DT = 1 / 60
function film(seconds, each) {
  const r = newRide(makeSwell()), d = createDirector()
  for (let i = 0; i < seconds / DT; i++) { step(r, pilot(r), DT / 2); step(r, pilot(r), DT / 2); d.update(r, DT); each(r, d, i) }
}

test('every camera behind the title gets its turn', () => {
  const seen = new Set(); film(120, (r, d) => seen.add(d.name))
  assert.deepEqual([...seen].sort(), SHOTS.map(s => s.name).sort())
})
test('the cameras stay above the water and the sand', () => {
  film(150, (r, d) => {
    const [x, y, z] = d.view.eye, ground = z > 0 ? landHeight(x, z) : waterAt(r.w, x, z, r.waveX)
    assert.ok(y - ground > 0.12, `${d.name} at ${r.t.toFixed(1)} s is ${(y - ground).toFixed(2)} m above the ground`)
  })
})
test('the rider stays in the picture', () => {
  const lost = {}, all = {}
  film(150, (r, d) => {
    const { eye, at, fov } = d.view, a = at.map((v, i) => v - eye[i]), b = [r.x - eye[0], r.y + 0.8 - eye[1], r.z - eye[2]]
    const angle = Math.acos(Math.min(1, (a[0] * b[0] + a[1] * b[1] + a[2] * b[2]) / Math.hypot(...a) / Math.hypot(...b)))
    all[d.name] = (all[d.name] || 0) + 1; if (angle > fov * 0.62) lost[d.name] = (lost[d.name] || 0) + 1
  })
  for (const n in all) assert.ok((lost[n] || 0) / all[n] < 0.04, `${n}: out of the picture ${(100 * lost[n] / all[n]).toFixed(0)}% of the time`)
})
// The words keep to the left half of a wide window and to the lower half of a tall one (style.css).
test('the words on the title never hide the rider, however the screen is held', () => {
  const windows = [[1500, 900], [1024, 768], [844, 390], [667, 375], [390, 844], [360, 640]], hidden = windows.map(() => 0); let all = 0
  film(45, (r, d, i) => {
    if (i % 6) return
    all++
    windows.forEach(([w, h], n) => {
      const { eye, at, up, fov } = d.view, m = mul(slide(perspective(lens(fov, w, h), w / h, 0.1, 500), ...aside('title', false, w, h)), lookAt(eye, at, up))
      const [x, y] = [0, 1].map(k => m[k] * r.x + m[k + 4] * (r.y + 0.8) + m[k + 8] * r.z + m[k + 12])
      if (w > h ? x < 0 : y < 0) hidden[n]++
    })
  })
  windows.forEach((size, n) => assert.ok(hidden[n] / all < 0.1, `${size.join(' x ')}: behind the words ${Math.round(100 * hidden[n] / all)}% of the time`))
})
test('no palm trunk stands right in front of a camera on the beach', () => {
  const palms = layout().palm
  film(300, (r, d) => {
    const [x, , z] = d.view.eye; if (z < 5) return
    for (const p of palms) { const dx = ((p.x - x) % WORLD + WORLD * 1.5) % WORLD - WORLD / 2; assert.ok(Math.hypot(dx, p.z - z) > 6, `${d.name}: a palm ${Math.hypot(dx, p.z - z).toFixed(1)} m away`) }
  })
})
