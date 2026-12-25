import test from 'node:test'
import assert from 'node:assert/strict'
import { contact, makeSwell } from '../src/wave.js'
import { newRide, step } from '../src/ride.js'
import { pilot } from '../src/pilot.js'
import { createCamera } from '../src/camera.js'

const DT = 1 / 120
function watch(seconds, each, swell) {
  const w = makeSwell(swell), r = newRide(w), counts = {}
  for (let i = 0; i < seconds / DT; i++) {
    step(r, pilot(r), DT)
    for (const e of r.events) counts[e.type] = (counts[e.type] || 0) + 1
    each?.(r, i)
  }
  return { r, counts }
}

test('the autopilot rides for three minutes without falling', () => {
  const { r } = watch(180)
  assert.equal(r.state, 'ride', `fell after ${r.t.toFixed(1)} s: ${r.cause}`)
})

test('the autopilot shows off: turns, tubes and jumps', () => {
  const { counts } = watch(90)
  assert.ok(counts.turn >= 8, `turns: ${counts.turn}`)
  assert.ok(counts.tube >= 1, `tubes: ${counts.tube}`)
  assert.ok(counts.air >= 1, `airs: ${counts.air}`)
})

test('the autopilot copes with other waves from the lab', () => {
  for (const swell of [{ swell: 3.4 }, { swell: 5.2 }, { slope: 0.08 }, { slope: 0.24 }]) {
    const { r } = watch(40, null, swell)
    assert.equal(r.state, 'ride', `${JSON.stringify(swell)}: fell after ${r.t.toFixed(1)} s: ${r.cause}`)
  }
})

test('the chase camera stays out of the water and keeps the rider in the frame', () => {
  const cam = createCamera(), c = {}
  let lowest = 9, widest = 0, wet = 0, frames = 0
  watch(90, (r, i) => {
    if (i % 2) return
    cam.update(r, DT * 2)
    if (i < 120) return
    const { eye, at } = cam.view, dir = [at[0] - eye[0], at[1] - eye[1], at[2] - eye[2]], to = [r.x - eye[0], r.y + 0.8 - eye[1], r.z - eye[2]]
    const cos = (dir[0] * to[0] + dir[1] * to[1] + dir[2] * to[2]) / Math.hypot(...dir) / Math.hypot(...to)
    widest = Math.max(widest, Math.acos(Math.min(1, cos)) * 180 / Math.PI)
    contact(r.w, ...eye, r.waveX, eye[0], eye[2], c)
    const height = eye[1] - surfaceBelow(r, eye)
    lowest = Math.min(lowest, height); frames++; if (height < 0.15) wet++
  })
  assert.ok(widest < 34, `rider drifts ${widest.toFixed(1)} degrees off centre`)
  assert.ok(wet / frames < 0.02, `under water ${(100 * wet / frames).toFixed(1)}% of the time, lowest ${lowest.toFixed(2)}`)
})

test('the camera moves smoothly', () => {
  const cam = createCamera()
  let last = null, lastV = null, jerk = 0
  watch(60, (r, i) => {
    if (i % 2) return
    cam.update(r, DT * 2)
    const p = cam.view.eye.slice()
    if (last && i > 120) {
      const v = p.map((x, k) => (x - last[k]) / (DT * 2))
      if (lastV) jerk = Math.max(jerk, Math.hypot(...v.map((x, k) => x - lastV[k])))
      lastV = v
    }
    last = p
  })
  assert.ok(jerk < 1.6, `speed jumps by ${jerk.toFixed(2)} m/s in one frame`)
})

// Height of the water under a point, walking the surface in front of the crest (the lip above does not count).
import { surface } from '../src/wave.js'
function surfaceBelow(r, [x, y, z]) {
  const s = {}; let best = -9
  let gx = x, gz = z
  for (let i = 0; i < 12; i++) { surface(r.w, gx, gz, r.waveX, s); gx += (x - s.x) * 0.7; gz += (z - s.z) * 0.7 }
  if (Math.hypot(s.x - x, s.z - z) < 0.4) best = s.y
  return best
}
