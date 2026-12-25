import test from 'node:test'
import assert from 'node:assert/strict'
import { DEFAULTS, LIP_Q, contact, crestFrame, crestX, curtainAt, dropTime, makeSwell, surface } from '../src/wave.js'
import { newRide, retune, step } from '../src/ride.js'
import { createDirector } from '../src/shots.js'
import { createCamera, lens, waterAt } from '../src/camera.js'
import { lookAt, mul, perspective } from '../src/math.js'
import { J } from '../src/body.js'
import { createPose } from '../src/pose.js'
import { pilot } from '../src/pilot.js'

const FRAME = 1 / 60, NONE = { steer: 0, pump: 0, stall: 0, jump: 0 }
// Which side of the falling curtain a point is on: 1 behind it, -1 in front of it, 0 where the lip has not come down.
function side(w, p, waveX) {
  const S = surface(w, p[0], p[2], waveX, {}), n = (p[0] - waveX - crestX(w, -p[2])) * crestFrame(w, -p[2])[0]
  if (S.tau < dropTime(S.H, p[1]) || S.tau > w.cave || p[1] > LIP_Q * S.H) return 0
  return n < curtainAt(w, S.H, S.wf, p[1]) ? 1 : -1
}
function hidden(w, a, b, waveX) {
  let last = 0
  for (let i = 0; i <= 80; i++) { const t = i / 80, now = side(w, a.map((v, k) => v + (b[k] - v) * t), waveX); if (now && last && now !== last) return true; if (now || i === 0) last = now; else last = 0 }
  return false
}
const fromFront = () => Object.assign(createCamera(), { front: true })
function film(w, keys, seconds, make = createCamera) {
  const r = newRide(w), cam = make(), shots = []
  for (let t = 0; t < seconds; t += FRAME) {
    for (let i = 0; i < 2; i++) step(r, typeof keys === 'function' ? keys(r) : { ...NONE, ...keys }, FRAME / 2)
    cam.update(r, FRAME)
    if (r.state !== 'ride') break
    if (t > 1) shots.push({ t, r: { ...r }, eye: [...cam.view.eye], at: [...cam.view.at], fov: cam.view.fov, hid: hidden(w, cam.view.eye, [r.x, r.y + 1, r.z], r.waveX) })
  }
  return shots
}

for (const [from, make] of [['behind', createCamera], ['the front', fromFront]]) for (const [name, keys, seconds] of [['waiting for the tube', { stall: 1 }, 14], ['the autopilot', pilot, 27]]) for (const sea of [{}, { slope: 0.24 }, { swell: 5.4 }]) {
  const w = makeSwell(sea); let done; const once = () => done ??= film(w, keys, seconds, make)
  test(`from ${from}, ${name}, ${JSON.stringify(sea)}: the lip never stays between the camera and the rider`, () => {
    const shots = once(); let run = 0, worst = 0
    for (const s of shots) { run = s.hid ? run + 1 : 0; worst = Math.max(worst, run) }
    if (keys.stall) assert.ok(shots.some(s => s.r.covered), 'never got covered')
    assert.ok(worst <= 12, `hidden for ${worst} frames in a row`)
  })
  test(`from ${from}, ${name}, ${JSON.stringify(sea)}: the camera keeps out of the water and moves smoothly`, () => {
    const shots = once()
    for (let i = 1; i < shots.length; i++) {
      const { eye, r, t } = shots[i], c = contact(w, ...eye, r.waveX, eye[0], eye[2], {}), was = shots[i - 1]
      assert.ok(eye[1] > waterAt(w, eye[0], eye[2], r.waveX) + 0.1 || c.gap > 0.12, `eye under water at ${t.toFixed(2)}`)
      const jump = Math.hypot(eye[0] - was.eye[0] - (r.x - was.r.x), eye[1] - was.eye[1], eye[2] - was.eye[2])
      assert.ok(jump < 0.45, `eye jumps ${jump.toFixed(2)} m at ${t.toFixed(2)}`)
    }
  })
}

// Beginners hold a key and see what happens; whatever that is, they must see it, on a wide screen and on a tall phone.
const HELD = { nothing: {}, right: { steer: 1 }, 'half right': { steer: 0.5 }, left: { steer: -1 }, 'right and up': { steer: 1, pump: 1 }, 'left and up': { steer: -1, pump: 1 }, down: { stall: 1 }, 'left and right in turn': r => ({ ...NONE, steer: Math.sin(r.t * 2.2) > 0 ? 1 : -1 }), 'right in the middle of a good ride': r => r.t < 6 ? pilot(r) : { ...NONE, steer: 1 }, 'the right keys': pilot }
for (const [from, make] of [['behind', createCamera], ['the front', fromFront]]) for (const [name, keys] of Object.entries(HELD)) test(`from ${from}, holding ${name}: the rider never leaves the picture and is never right in the lens`, () => {
  for (const sea of [{}, { slope: 0.24, swell: 5.2 }, { slope: 0.07, swell: 3.4 }]) for (const [wide, high] of [[1600, 900], [390, 844]]) {
    const r = newRide(makeSwell(sea)), cam = make(), pose = createPose(); cam.aspect = wide / high; let gone = 0, near = 99
    while (r.t < 20) {
      for (let i = 0; i < 2; i++) step(r, typeof keys === 'function' ? keys(r) : { ...NONE, ...keys }, FRAME / 2)
      if (r.state !== 'ride') break; pose.update(r, FRAME); const p = [0, 1, 2].map(k => pose.joints[J.chest * 3 + k]); cam.update(r, FRAME, p)
      const { eye, at, up, fov } = cam.view, m = mul(perspective(lens(fov, wide, high), wide / high, 0.1, 1e4), lookAt(eye, at, up)), [x, y, depth] = [0, 1, 3].map(k => m[k] * p[0] + m[4 + k] * p[1] + m[8 + k] * p[2] + m[12 + k])
      near = Math.min(near, Math.hypot(...p.map((v, k) => v - eye[k]))); if (depth < 1 || Math.abs(x) > 0.7 * depth || Math.abs(y) > 0.9 * depth) gone += FRAME
    }
    const where = `${JSON.stringify(sea)} at ${wide}x${high}`; assert.ok(gone < 0.1, `out of sight for ${gone.toFixed(1)} s, ${where}`); assert.ok(near > 1.6, `${near.toFixed(1)} m from the lens, ${where}`)
  }
})

// The player drags the seabed as fast as they like; the sea follows within a second or so.
for (const [name, make] of [['the chase camera', createCamera], ['the camera in front', fromFront], ['every title camera', createDirector]]) for (const [from, to] of [[{ slope: 0.06, swell: 5.4 }, { slope: 0.26 }], [{ slope: 0.26, swell: 5.4 }, { slope: 0.06, swell: 3.2 }], [{ angle: 50 }, { angle: 62 }]]) {
  test(`${name} keeps the rider in the picture from ${JSON.stringify(from)} to ${JSON.stringify(to)}`, () => {
    for (let at = 4; at < 44; at += 5) {
      let sea = { ...DEFAULTS, ...from }; const goal = { ...sea, ...to }, r = newRide(makeSwell(sea)), cam = make()
      for (let t = 0; t < at + 3; t += FRAME) {
        if (t > at) { for (const k in goal) sea[k] += (goal[k] - sea[k]) * (1 - Math.exp(-FRAME / 0.45)); retune(r, makeSwell(sea)) }
        step(r, pilot(r), FRAME / 2); step(r, pilot(r), FRAME / 2); if (r.state !== 'ride') break
        if (t < at - 3 && make !== createDirector) continue                          // these two forget the past within a second
        cam.update(r, FRAME); if (t < at) continue
        const { eye, at: to, fov } = cam.view, a = to.map((v, i) => v - eye[i]), b = [r.x - eye[0], r.y + 0.8 - eye[1], r.z - eye[2]]
        const angle = Math.acos(Math.min(1, (a[0] * b[0] + a[1] * b[1] + a[2] * b[2]) / Math.hypot(...a) / Math.hypot(...b)))
        assert.ok(angle < fov * 0.72, `${(angle * 57.3).toFixed(0)}° away, ${(t - at).toFixed(2)} s into the change at ${at} s`)
        assert.ok(eye[2] > 0 || eye[1] > waterAt(r.w, eye[0], eye[2], r.waveX) + 0.1 || contact(r.w, ...eye, r.waveX, eye[0], eye[2], {}).gap > 0.12, `eye under water ${(t - at).toFixed(2)} s into the change at ${at} s`)
      }
    }
  })
}

for (const sea of [{}, { slope: 0.06 }, { slope: 0.26 }, { swell: 3.2 }, { swell: 5.4 }]) test(`from the front, ${JSON.stringify(sea)}: the rider comes towards the camera and stays in the middle of the picture`, () => {
  const shots = film(makeSwell(sea), pilot, 27, fromFront); assert.ok(shots.length > 600)
  let off = 0
  for (const { r, eye, at, fov, t } of shots) {
    const away = Math.hypot(eye[0] - r.x, eye[1] - r.y - 0.8, eye[2] - r.z); assert.ok(eye[0] - r.x > 1.5, `not in front at ${t.toFixed(2)} s`); assert.ok(away > 2.2 && away < 10, `${away.toFixed(1)} m away at ${t.toFixed(2)} s`)
    const a = at.map((v, i) => v - eye[i]), b = [r.x - eye[0], r.y + 0.8 - eye[1], r.z - eye[2]], angle = Math.acos(Math.min(1, (a[0] * b[0] + a[1] * b[1] + a[2] * b[2]) / Math.hypot(...a) / Math.hypot(...b)))
    if (angle > fov * 0.42) off++
  }
  assert.ok(off / shots.length < 0.03, `near the edge ${(100 * off / shots.length).toFixed(0)}% of the time`)
})
for (const [from, make, way] of [['behind', createCamera, -1], ['the front', fromFront, 1]]) test(`after a fall the camera stays on its own side, above the water: from ${from}`, () => {
  const w = makeSwell(), r = newRide(w), cam = make(); let t = 0
  for (; t < 40 && !(r.state === 'fall' && r.fallT > 5); t += FRAME) {
    for (let i = 0; i < 2; i++) step(r, { ...NONE, stall: 1 }, FRAME / 2)
    const chest = [r.x, 0.3, r.z]; cam.update(r, FRAME, chest); if (r.state !== 'fall' || cam.view.white > 0.9) continue
    const { eye } = cam.view; assert.ok(eye[1] > waterAt(w, eye[0], eye[2], r.waveX) + 0.1, `under water ${r.fallT.toFixed(2)} s after the fall`)
    if (r.fallT > 1) assert.ok((eye[0] - chest[0]) * way > 1, `on the wrong side ${r.fallT.toFixed(2)} s after the fall`)
  }
  assert.ok(r.fallT > 4)
})
