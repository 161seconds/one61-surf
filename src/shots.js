// The cameras behind the title. Each one films the autopilot for a few seconds, then the picture cuts to the next.
import { landHeight } from './beach.js'
import { createCamera, waterAt } from './camera.js'
import { ease, mix, smooth } from './math.js'
import { layout } from './props.js'
import { anchor } from './ride.js'
import { WORLD, crestFrame } from './wave.js'

const water = (r, x, z) => waterAt(r.w, x, z, r.waveX)
// The first spot from x on along the beach with no palm trunk in front of the lens.
const palms = layout().palm, room = 7.5
function clearing(x, z) {
  const blocked = x => palms.some(p => Math.hypot(((p.x - x) % WORLD + WORLD * 1.5) % WORLD - WORLD / 2, p.z - z) < room)
  for (let i = 0; i < 200; i++) if (!blocked(x + i)) return x + i
  return x
}
// place(r, start, t) gives the eye; start is where the rider was when the shot began.
export const SHOTS = [
  // From the shallows, high enough to look into the whole face, drifting past the rider.
  { name: 'drone', seconds: 9, fov: 0.86, lead: 3, place: (r, start, t) => [r.x + mix(20, -9, smooth(0, 9, t)), 7.5 + 2.5 * Math.sin(t * 0.3), r.z + 21] },
  { name: 'chase', seconds: 8 },
  // A photographer standing at the water's edge with a long lens.
  { name: 'beach', seconds: 9, fov: 0.36, lead: 2, place: (r, start) => [start.x + 66, landHeight(start.x + 66, 11) + 1.8, 11] },
  // In the water on the shoulder, looking back into the barrel.
  { name: 'swimmer', seconds: 8, fov: 0.8, lead: -1.2, float: 0.75, place: (r, start, t) => { const [sin, cos] = crestFrame(r.w, -r.z), a = 8.5 - 0.35 * t, o = 3.4; return [r.x + a * cos + o * sin, 0, r.z - a * sin + o * cos] } },
  { name: 'palms', seconds: 9, fov: 0.62, lead: 6, place: (r, start) => { const x = start.palms ??= clearing(start.x + 44, 58); return [x, landHeight(x, 58) + 3.4, 58] } },
]

export function createDirector({ still = false, shots = SHOTS } = {}) {
  const chase = createCamera({ still }), own = { eye: [0, 0, 0], at: [0, 0, 0], up: [0, 1, 0], fov: 1 }
  const mid = [0, 0, 0]                       // the rider's place, softened
  let i = 0, t = 0, start = null, lift = 0
  const director = {
    get name() { return shots[i].name },
    get view() { return shots[i].place ? own : chase.view },
    set aspect(wide) { chase.aspect = wide },
    // Shot n begins with the next picture.
    reset(n = 0) { i = n; start = null },
    update(r, dt) {
      let cut = !start
      if (!cut && t > shots[i].seconds) { if (!still) i = (i + 1) % shots.length; cut = true }
      if (cut) { t = 0; start = { x: r.x, z: r.z }; chase.front = !!shots[i].front; chase.reset() }
      t += dt
      const shot = shots[i]
      if (!shot.place) return chase.update(r, dt)
      const k = cut ? 1 : ease(dt, shot.soft ?? 0.18), [ax, az] = anchor(r), now = [r.x - ax, r.y, r.z - az]
      for (let n = 0; n < 3; n++) mid[n] += (now[n] - mid[n]) * k
      const soft = { ...r, x: mid[0] + ax, y: mid[1], z: mid[2] + az }, eye = shot.place(soft, start, t)
      if (eye[2] < 0) {                       // over the sea: stay clear of the water, or bob on it
        const top = water(r, eye[0], eye[2]) + (shot.float ?? 1.2), want = shot.float ? top : Math.max(0, top - eye[1])
        lift = Math.max(lift + (want - lift) * (cut ? 1 : ease(dt, 0.25)), shot.float ? top - 0.45 : want - 0.9); eye[1] += lift
      }
      own.eye = eye; own.at = [soft.x + shot.lead, soft.y + 0.9, soft.z]; own.fov = shot.fov
    },
  }
  return director
}
