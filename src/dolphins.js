// A pod of dolphins that leaps along with whoever keeps a combo of five going. No WebGL, no DOM.
// Every leap is settled when it begins: a flight in the wave's own frame, so any second of it can be looked up later, for a film as well.
import { splashLine, waterAt } from './camera.js'
import { random } from './math.js'
import { crestFrame, crestX } from './wave.js'

const G = 9.81, UNDER = 0.4, DEEP = 0.5            // seconds a dolphin is on its way under water before and after a leap, metres down where the leap is reckoned from
const STAY = 2.5, GAP = 0.24, REST = [0.9, 1.4]      // seconds they stay on after the combo, between one and the next, that each needs between two leaps
// Metres ahead of the rider, metres out from where the lip lands. Whoever watches from the front sees them behind the rider,
// some beside the falling water, the others higher and right over the wave: for those the second number counts from the crest, out to sea.
const LANES = { behind: [[6.5, 5.5], [8.5, 3.5], [8, 8.5], [11.5, 6], [14.5, 3.5]], front: [[-4.5, -0.9], [-7, -1.1], [-8, 1.4], [-9.5, -0.9], [-12, -1]] }

export function createPod(seed = 5) {
  const rnd = random(seed), any = (a, b) => a + (b - a) * rnd()
  let leaps = [], until = -1, next = [], ahead = false, came = false

  function begin(r, i, [far, room]) {
    const { w, c } = r, [sin, cos] = crestFrame(w, -r.z), side = Math.sign(far)
    // Whoever is on their way towards the dolphins finds them farther off.
    const along = far + side * Math.max(0, side * ((r.vx - w.V) * cos - r.vz * sin)) * 1.2, out = (room < 0 ? 0 : splashLine(w, c.wf, c.tau - along / (w.V * w.cosB))) + room
    const z = r.z - along * sin + (out - c.n) * cos, x = r.waveX + crestX(w, -z) + out / crestFrame(w, -z)[0]
    const high = any(1.6, 2.1) + (room < 0) * (0.6 + 0.35 * c.H), up = Math.sqrt(2 * G * (DEEP + high)), root = Math.sqrt(2 * G * high), from = r.t + UNDER
    return { from, x: x + w.V * UNDER, z, level: waterAt(w, x, z, r.waveX), up, speed: w.V, drift: any(-0.3, 0.3), roll: any(-0.3, 0.3), leaves: from + (up - root) / G, enters: from + (up + root) / G, to: from + 2 * up / G + UNDER, seed: i * 0.618 % 1 }
  }
  return {
    // The leaps going on; a new list whenever that changes.
    get leaps() { return leaps },
    clear() { leaps = []; until = -1; next = []; came = false },
    // front: the player watches from ahead; whoever changes that gets new leaps, away from the lens. Tells when the pod arrives and where the water splashes.
    update(r, dt, front) {
      const { t } = r, events = [], riding = r.state === 'ride', lanes = LANES[front ? 'front' : 'behind']
      if (front !== ahead) { ahead = front; leaps = []; next = next.map((_, i) => t + GAP * i) }
      if (riding && r.combo === 5) { if (t > until) { events.push({ type: 'pod', first: !came }); came = true; next = lanes.map((_, i) => t + GAP * i) } until = t + STAY }
      if (riding && t < until) lanes.forEach((lane, i) => { if (t < next[i]) return; const leap = begin(r, i, lane); leaps = [...leaps, leap]; next[i] = leap.to + any(...REST) - UNDER })
      for (const l of leaps) for (const [at, count, force] of [[l.leaves, 12, 1.5], [l.enters, 30, 2.3]]) if (at > t - dt && at <= t) { const { x, y, z } = place(l, at); events.push({ type: 'splash', x, y, z, vx: l.speed * 0.6, vz: l.drift, count, force }) }
      if (leaps.some(l => t > l.to)) leaps = leaps.filter(l => t <= l.to)
      return events
    },
  }
}

function place(l, t) {
  const s = t - l.from, rise = l.up - G * s
  return { x: l.x + l.speed * s, y: l.level - DEEP + l.up * s - G / 2 * s * s, z: l.z + l.drift * s, turn: Math.atan2(l.drift, l.speed), pitch: Math.atan2(rise, 8), roll: l.roll, size: 1, seed: l.seed }
}
// Where they all are at second t, as props.js wants it.
export const school = (leaps, t) => leaps.filter(l => t >= l.from - UNDER && t <= l.to).map(l => place(l, t))
