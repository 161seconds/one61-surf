// The shop stands on the beach: the surfer in front of the surf shack, one hand on the board planted next to them.
// It is laid out as the customer sees it, in metres from the middle of the pair: x to the right, y up from the sand,
// z towards the customer. A drag turns the pair round like a turntable, so the sun always falls on what is looked at.
import { BIND, J, LENGTH } from './body.js'
import { landHeight } from './beach.js'
import { widthAt } from './board.js'
import { aside, lens } from './camera.js'
import { reach } from './pose.js'
import { WORLD } from './wave.js'
import { add, cross, ease, lerp3, mix, norm } from './math.js'

const SPOT = { x: 838, z: 23.4 }, SURFER = -0.4, HAND = 0.1        // the pair's place on the coast; the surfer and the held rail, across
const FOV = 0.62, REST = -0.14, DEEP = 0.22                         // lens, the way the pair faces at first, how far the tail sits in the sand

// Joints and board at time t. ground(x, z) is the height of the sand; look says how far the head turns to the customer;
// ring is 1 when there is a swim ring round the waist: one hand rests on it and the other arm stays above it.
function stand(shape, t, look, ground, ring) {
  const sway = 0.011 * Math.sin(t * 0.9), breath = 0.004 * Math.sin(t * 1.9), at = (x, y, z) => [SURFER + x, y, z], out = {}
  const pelvis = at(0.012 + sway, 0.944, -0.01), spine = add(pelvis, [-0.004, 0.16, 0.002]), chest = add(spine, [-0.012 - sway * 0.6, 0.2, -0.01 + breath]), neck = add(chest, [-0.001, 0.15, 0])
  const facing = [Math.sin(look), -0.03, Math.cos(look)], head = add(add(neck, [0, 0.15, 0]), facing, 0.03), face = add(head, facing, 0.1)
  const shL = add(chest, [0.166, 0.082 + breath, -0.005]), shR = add(chest, [-0.166, 0.074 + breath, -0.005])
  const leg = (s, x, z, toe) => {
    const hip = add(pelvis, [s === 'L' ? 0.092 : -0.092, -0.04, 0]), ankle = at(x, 0, z); ankle[1] = ground(ankle[0], z) + 0.072
    const [kn, an] = reach(hip, ankle, LENGTH.thigh, LENGTH.shin, add(toe, [0, 0.1, 0])), to = add(an, toe, 0.15); to[1] = ground(to[0], to[2]) + 0.017
    Object.assign(out, { ['hip' + s]: hip, ['kn' + s]: kn, ['an' + s]: an, ['to' + s]: to })
  }
  leg('L', 0.115, -0.03, norm([0.32, 0, 1])); leg('R', -0.15, 0.06, norm([-0.42, 0, 1]))

  // The board leans back a little, deck to the customer, its near rail where the hand is.
  const fwd = norm([-0.03, 1, -0.09]), up = norm(cross(cross(fwd, [0.3, 0, 1]), fwd)), right = cross(fwd, up), high = 1.18
  const along = (high + DEEP) / fwd[1] - shape.half, wide = widthAt(shape, along), tail = add(add([HAND, high, 0.02], right, wide), fwd, -(along + shape.half)), pos = add(tail, fwd, shape.half)
  const haL = add(add([HAND, high, 0.02], up, 0.05), right, 0.012), [elL, wrL] = reach(shL, add(haL, norm([0.82, 0.42, -0.2]), -0.085), LENGTH.arm, LENGTH.fore, lerp3([0.25, -1, -0.5], [0.2, 0.1, -1], ring))
  const [elR, wrR] = reach(shR, lerp3(add(shR, [-0.085, -0.495, 0.075 + breath]), add(pelvis, [-0.232, 0.211, 0.06]), ring), LENGTH.arm, LENGTH.fore, lerp3([-0.5, 0, -1], [-1, 0, -0.5], ring)), haR = add(wrR, norm(lerp3([0.12, -1, 0.3], [0.35, -0.3, 1], ring)), 0.085)
  return { joints: { ...out, pelvis, spine, chest, neck, head, face, shL, shR, elL, wrL, haL, elR, wrR, haR }, board: { pos, fwd, up, right } }
}

export function createShowroom({ still = false } = {}) {
  const pose = { joints: new Float64Array(BIND.length), board: null, centre: [0, 0, 0], dry: true, ...still && { wind: [0, 0, 0] } }, view = { eye: [0, 0, 0], at: [0, 0, 1], up: [0, 1, 0], fov: FOV }
  let x0 = SPOT.x, t = 0, goal = 0, turned = 0, focus = [0, 0, 0], far = 4, ring = 0, fresh = true
  return {
    pose, view,
    // The coast repeats: this is the shop nearest to where the ride was.
    open(waveX) { x0 = SPOT.x + WORLD * Math.round((waveX - SPOT.x) / WORLD); t = goal = turned = 0; fresh = true },
    turn(by) { goal += by },
    update(dt, { board, extras = [], aisle, w, h }) {
      t += still ? 0 : dt; turned += (goal - turned) * (still ? 1 : ease(dt, 0.09))
      const a = REST + turned + (still ? 0 : 0.16 * Math.sin(t * 0.42)), sin = Math.sin(a), cos = Math.cos(a), k = still || fresh ? 1 : ease(dt, 0.3)
      const round = ([x, y, z]) => [x * cos + z * sin, y, z * cos - x * sin], base = landHeight(x0, SPOT.z), place = ([x, y, z]) => [x0 - x, base + y, SPOT.z - z]
      const ground = (x, z) => { const p = place(round([x, 0, z])); return landHeight(p[0], p[2]) - base }
      ring += (extras.some(e => e.id === 'phao-vit') - ring) * k
      const { joints, board: b } = stand(board.shape, t, -0.7 * Math.sin(a), ground, ring), put = p => place(round(p)), dir = v => { const [x, y, z] = round(v); return [-x, y, -z] }
      for (const n in joints) pose.joints.set(put(joints[n]), J[n] * 3)
      pose.board = { pos: put(b.pos), fwd: dir(b.fwd), up: dir(b.up), right: dir(b.right) }; pose.centre = place([0, 1.1, 0])

      // The camera looks at the middle of what is for sale and stands as far back as the free part of the window asks for.
      const long = 2 * board.shape.half - DEEP, [tall, broad, mid] = { board: [mix(2.5, long, 0.7) / 2 + 0.06, 0.46, [mix(SURFER, b.pos[0], 0.72), long / 2, b.pos[2]]], outfit: [0.99, 0.46, [SURFER, 0.9, 0]], extra: [0.55, 0.4, [SURFER, 1.36, 0]] }[aisle]
      const wide = w > h, T = Math.tan(lens(FOV, w, h) / 2), need = Math.max(tall / (T * (wide ? 0.9 : 0.44)), broad / (T * w / h * (wide ? 0.42 : 0.9))) + 0.12
      far += (need - far) * k; focus = focus.map((x, i) => x + (round(mid)[i] - x) * k); fresh = false
      view.at = place(focus); view.eye = place(add(focus, [0, 0.28, far]))
    },
  }
}
