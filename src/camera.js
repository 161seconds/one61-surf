// Chase camera. It lives in the wave's own frame (along the crest, in front of the crest, up). As the breaking lip comes
// near it closes in behind the rider and slips under the lip while that is still up in the air, so the falling water
// never comes between the two. After a fall it climbs above the white water and looks for the surfer.
// With front switched on it films from ahead instead, looking back at the rider and the lip that chases them.
import { crestFrame, curtainAt, faceAt, surface } from './wave.js'
import { clamp, ease, mix, smooth } from './math.js'
import { anchor } from './ride.js'

const S = {}
// Water height under a ground point.
export function waterAt(w, x, z, waveX) {
  let gx = x, gz = z
  for (let i = 0; i < 6; i++) { surface(w, gx, gz, waveX, S); gx += (x - S.x) * 0.7; gz += (z - S.z) * 0.7 }
  return S.y
}
// How far in front of the crest the falling water reaches, tau seconds after the lip starts to throw.
export const splashLine = (w, wf, tau) => tau < 0 ? wf * 0.9 * Math.exp(tau * 2) : wf * 0.9 + w.throwSpeed * Math.min(tau, w.fall) + 3 * smooth(w.fall, w.cave + 0.5, tau)
const BLIND = 0.32                              // seconds the white water covers the lens when the tube caves in
const ROOM = 2, SIDE = 0.62, TOP = 0.8          // metres the eye keeps from the rider, how far from the middle of the picture they may get

export function createCamera({ still = false } = {}) {
  const view = { eye: [0, 0, 0], at: [0, 0, 1], up: [0, 1, 0], fov: 1, white: 0 }           // white: how much the foam covers the lens
  // Springs: the rider's place on the wave (softened, so landings do not jolt the picture) and the eye's offset from it.
  const mid = [0, 0, 0], midV = [0, 0, 0], pos = [0, 0, 0], vel = [0, 0, 0], aim = [0, 0, 0]
  let inside = 0, roll = 0, fresh = true, shake = 0, t = 0, lift = 0, blind = 0, look0 = null
  const spring = (p, v, want, stiff, dt) => {
    for (let i = 0; i < 3; i++) {
      if (fresh) { p[i] = want[i]; v[i] = 0 }
      v[i] += ((want[i] - p[i]) * stiff - v[i] * 2 * Math.sqrt(stiff)) * dt; p[i] += v[i] * dt
    }
  }
  const camera = {
    view, front: false, aspect: 16 / 9,             // of the window: how far to either side one sees
    get inside() { return inside },
    reset() { fresh = true },
    kick(k) { if (!still) shake = Math.max(shake, k) },
    // focus: the surfer's chest; after a fall the white water carries it off.
    update(r, dt, focus = [r.x, r.y + (r.state === 'ride') * 0.9, r.z]) {
      if (r.state === 'fall') return fallen(r, dt, focus)
      const { w, c } = r, [sin, cos] = crestFrame(w, -r.z), pace = w.V * w.cosB, { front } = camera
      t += dt; view.white = Math.max(0, view.white - dt * 1.6); blind = 0; look0 = null
      // Under the lip, unless the rider is already out on the flat where it is going to land. From ahead the mouth of the
      // tube stays open a while longer.
      const under = (front ? smooth(0, 0.45, c.tau) : smooth(-0.42, -0.04, c.tau)) * (1 - smooth(-0.6, 0.6, c.n - curtainAt(w, c.H, c.wf, r.y + 0.8)))
      inside += (under - inside) * (fresh ? 1 : ease(dt, 0.1))
      // Somebody who runs away to the beach is soon out in front of all falling water: no need to stand close, the eye stays behind them.
      const soon = c.n + 0.4 * ((r.vx - w.V) * sin + r.vz * cos), away = front ? 0 : smooth(0, 4, soon - c.wf * 0.9 - w.throwSpeed * w.fall)
      // Where the eye should be, relative to the rider: along the crest, out from the crest, up.
      const near = smooth(-1, -0.25, c.tau) * (1 - away), along = front ? mix(5.6, 4.4, inside) : -mix(mix(6.1 + 0.1 * (r.speed - 11), 3.1, near), 2.4, smooth(0.8, 1.5, c.tau) * (1 - away)), tau = c.tau - along / pace
      const out = Math.max(c.n + mix(1.5, -1.5, away), splashLine(w, c.wf, tau) + 1.7) - c.n
      const eyeY = clamp(r.y + 0.75, 1, 0.5 * c.H), mid0 = mix(faceAt(w, c.H, c.wf, eyeY), curtainAt(w, c.H, c.wf, eyeY, front ? w.fall : clamp(tau, 0, w.fall)), 0.5) - c.n
      const want = [along, mix(out, mid0, inside), mix((front ? 1.4 : 1.75) - 0.35 * r.y, eyeY - r.y, inside)]
      const k = fresh ? 1 : 0, [ax, az] = anchor(r), lead = away * 2 / Math.sqrt(70)       // makes up for the lag of the spring
      spring(mid, midV, [r.x - ax + (r.vx - w.V) * lead, r.y, r.z - az + r.vz * lead], 70, dt); spring(pos, vel, want, 44, dt)
      const mx = mid[0] + ax, mz = mid[2] + az, spot = () => [mx + pos[0] * cos + pos[1] * sin, mz - pos[0] * sin + pos[1] * cos]
      // Who comes too close pushes the eye along.
      const [x0, z0] = spot(), px = x0 - focus[0], pz = z0 - focus[2], gap = Math.hypot(px, pz) || 1, push = Math.max(0, ROOM / gap - 1)
      pos[0] += (px * cos - pz * sin) * push; pos[1] += (px * sin + pz * cos) * push; const [x, z] = spot()
      const need = waterAt(w, x, z, r.waveX) + mix(0.85, 0.45, inside) - mid[1] - pos[2]
      lift += (Math.max(0, need) - lift) * (k || ease(dt, 0.12))
      const y = mid[1] + pos[2] + lift
      const look = front ? [-0.8, 0.95 - 0.12 * r.y + 0.1 * r.vy, 0.14 * r.vz - 0.3] : [mix(mix(2.9, 1.1, near), 5 * cos, inside), mix(0.95 - 0.25 * r.y, 0.9 - 0.2 * r.y, inside), mix(0.2 + 0.7 * r.yaw, -5 * sin + 1, inside)]
      for (let i = 0; i < 3; i++) aim[i] += (look[i] - aim[i]) * (k || ease(dt, 0.22))
      shake *= Math.exp(-dt * 4)
      const jig = f => shake * (Math.sin(t * f) + Math.sin(t * f * 1.7 + 1)) * 0.06
      view.eye[0] = x + jig(31); view.eye[1] = y + jig(37); view.eye[2] = z + jig(29)
      view.at[0] = mx + aim[0]; view.at[1] = mid[1] + aim[1]; view.at[2] = mz + aim[2]
      roll += ((still ? 0 : clamp(r.yawRate * (front ? -0.02 : 0.02), -0.05, 0.05)) - roll) * ease(dt, 0.25)
      const dx = view.at[0] - x, dz = view.at[2] - z, l = Math.hypot(dx, dz)
      view.up[0] = -dz / l * roll; view.up[2] = dx / l * roll
      view.fov = front ? mix(0.88 + 0.1 * smooth(11, 19, r.speed), 1.05, inside) : mix(1.0 + 0.14 * smooth(11, 19, r.speed), 1.25, inside)
      follow(focus); fresh = false
    },
  }
  return camera

  // Turns the view just far enough to keep a point inside the picture.
  function follow(p) {
    const { eye, at } = view, tan = Math.tan(lens(view.fov, camera.aspect, 1) / 2), [d, g] = [p, at].map(q => { const v = q.map((x, i) => x - eye[i]), flat = Math.hypot(v[0], v[2]); return { turn: Math.atan2(v[2], v[0]), rise: Math.atan2(v[1], flat), flat } })
    const over = (a, most) => a - clamp(a, -most, most), turn = g.turn + over(Math.atan2(Math.sin(d.turn - g.turn), Math.cos(d.turn - g.turn)), Math.atan(tan * camera.aspect * SIDE)), rise = g.rise + over(d.rise - g.rise, Math.atan(tan * TOP * Math.cos(d.turn - turn)))
    at[0] = eye[0] + g.flat * Math.cos(turn); at[1] = eye[1] + g.flat * Math.tan(rise); at[2] = eye[2] + g.flat * Math.sin(turn)
  }
  function fallen(r, dt, focus) {
    const { w } = r, way = camera.front ? 1 : -1; t += dt; blind += dt
    const swallowed = inside > 0.5 && !still
    if (swallowed && blind < BLIND) { view.white = smooth(0, BLIND * 0.8, blind); return }       // the tube closes over the lens
    const cut = swallowed || !look0 && still
    if (!look0) look0 = [...view.at]
    view.white = Math.max(0, view.white - dt * 1.6); inside = 0
    const age = Math.max(0, r.fallT - BLIND), turn = 0.35 - 0.035 * age, far = mix(8.5, 6.2, smooth(0.5, 5, age))
    const goal = [focus[0] + way * far * Math.cos(turn), mix(5.4, 2.1, smooth(1, 5.5, age)), focus[2] + far * Math.sin(turn)]
    const floor = waterAt(w, goal[0], goal[2], r.waveX) + 1.1; goal[1] = Math.max(goal[1], floor)
    const k = cut ? 1 : ease(dt, 0.45), eye = view.eye
    for (let i = 0; i < 3; i++) { eye[i] += (goal[i] - eye[i]) * k; view.at[i] += ([focus[0] - way * 1.5, Math.max(focus[1], 0) + 0.5, focus[2] - 2.2][i] - view.at[i]) * (cut ? 1 : ease(dt, 0.3)) }
    eye[1] = Math.max(eye[1], waterAt(w, eye[0], eye[2], r.waveX) + 0.7)
    view.up[0] *= 1 - ease(dt, 0.3); view.up[2] *= 1 - ease(dt, 0.3); view.fov += (0.95 - view.fov) * k
  }
}

// Tall windows get a wider lens.
export const lens = (fov, w, h) => 2 * Math.atan(Math.tan(fov / 2) * Math.max(1, 1.25 * h / w) ** 0.7)
// Words stand on the left of a wide window and at the foot of a tall one, the shop takes half of either, the seabed panel is always at the bottom:
// how far the picture slides out from under them, right and up.
export function aside(mode, lab, w, h) {
  const wide = w > h, title = mode === 'title'
  if (mode === 'shop') return wide ? [0.42, 0] : [0, 0.5]
  const over = mode === 'over'
  return [!wide ? 0 : title ? 0.32 : over ? h < 560 ? 0.2 : 0.12 : 0, lab ? 0.3 : wide ? 0 : title ? 0.15 : over ? 0.55 : 0]
}
