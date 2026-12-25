// For the tests of the film: rides with the camera running.
import { createPod } from '../src/dolphins.js'
import { createPose } from '../src/pose.js'
import { createReel } from '../src/reel.js'
import { newRide, step } from '../src/ride.js'
import { pilot } from '../src/pilot.js'
import { makeSwell } from '../src/wave.js'

export const DT = 1 / 60
// Rides for so many seconds; awards are made-up tricks to slip in, keep says which of the real ones the film may know about.
// front: the player watches from ahead, which decides where the dolphins leap.
export function film(seconds, { sea = {}, rider = pilot, awards = [], keep = () => true, reel = createReel(), waveX = 0, front = false } = {}) {
  const r = newRide(makeSwell(sea), { waveX }), pose = createPose(), pod = createPod(), seen = []
  for (let i = 0; i < seconds / DT && !(r.state === 'fall' && r.fallT > 1); i++) {
    const events = []; for (let k = 0; k < 2; k++) { step(r, rider(r), DT / 2); events.push(...r.events) }
    for (const a of awards) if (r.t >= a.at && r.t - DT < a.at) events.push(a)
    const splashes = pod.update(r, DT, front); pose.update(r, DT); reel.record(r, pose, [...events.filter(keep), ...splashes], r.t, pod.leaps); seen.push(...events.filter(e => e.points).map(e => ({ ...e, t: r.t })))
  }
  return { reel, r, seen }
}
