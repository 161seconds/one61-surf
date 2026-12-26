// The shop stands on the beach: the surfer in front of the surf shack, one hand on the board planted next to them.
// It is laid out as the customer sees it, in metres from the middle of the pair: x to the right, y up from the sand,
// z towards the customer. A drag turns the pair round like a turntable, so the sun always falls on what is looked at.
// Where the places are sold the customer steps behind the pair, and all of them look out over the beach; there a drag turns the view.
import { BIND, J, LENGTH } from './body.js'
import { soleOf } from './gear.js'
import { landHeight } from './beach.js'
import { isRound, manner, widthAt } from './board.js'
import { aside, lens } from './camera.js'
import { reach } from './pose.js'
import { SPACING, WORLD, crestX } from './wave.js'
import { add, clamp, cross, ease, lerp3, mix, norm } from './math.js'

const SPOT = { x: 838, z: 23.4 }, SURFER = -0.4, HAND = 0.1        // the pair's place on the coast; the surfer and the held rail, across
const FOV = 0.62, REST = -0.14                                       // lens, the way the pair faces at first
// The view: its lens, how far behind the pair the customer stands, how high the eye is, how far to either side one can look.
const WIDE = 0.86, BACK = 4.7, EYE = 2.25, ROUND = 0.8, TAU = 2 * Math.PI
// How the customer looks at an accessory: half the height and half the width of the view, and how high its middle is. What is worn on the back is shown from behind.
const CLOSE = { feet: [0.36, 0.3, 0.3], back: [0.62, 0.42, 1.36], head: [0.6, 0.4, 1.42] }, REACH = [0.55, 0.4, 1.36], BEHIND = 2.7

// Joints and board at time t. ground(x, z) is the height of the sand; look says how far the head turns to the customer;
// ring is 1 when there is a swim ring round the waist: one hand rests on it and the other arm stays above it.
// lift: how much higher the feet are than bare ones, which sink into the sand.
function stand(shape, t, look, ground, ring, lift) {
  const sway = 0.011 * Math.sin(t * 0.9), breath = 0.004 * Math.sin(t * 1.9), at = (x, y, z) => [SURFER + x, y, z], out = {}
  const pelvis = at(0.012 + sway, 0.944 + lift, -0.01), spine = add(pelvis, [-0.004, 0.16, 0.002]), chest = add(spine, [-0.012 - sway * 0.6, 0.2, -0.01 + breath]), neck = add(chest, [-0.001, 0.15, 0])
  const facing = [Math.sin(look), -0.03, Math.cos(look)], head = add(add(neck, [0, 0.15, 0]), facing, 0.03), face = add(head, facing, 0.1)
  const shL = add(chest, [0.166, 0.082 + breath, -0.005]), shR = add(chest, [-0.166, 0.074 + breath, -0.005])
  const leg = (s, x, z, toe) => {
    const hip = add(pelvis, [s === 'L' ? 0.092 : -0.092, -0.04, 0]), ankle = at(x, 0, z); ankle[1] = ground(ankle[0], z) + 0.072 + lift
    const [kn, an] = reach(hip, ankle, LENGTH.thigh, LENGTH.shin, add(toe, [0, 0.1, 0])), to = add(an, toe, 0.15); to[1] = ground(to[0], to[2]) + 0.017 + lift
    Object.assign(out, { ['hip' + s]: hip, ['kn' + s]: kn, ['an' + s]: an, ['to' + s]: to })
  }
  leg('L', 0.115, -0.03, norm([0.32, 0, 1])); leg('R', -0.15, 0.06, norm([-0.42, 0, 1]))

  // The board leans back a little, deck to the customer, its near rail where the hand is. A basket shows its inside, and the hand is on its rim.
  const fwd = norm([-0.03, 1, -0.09]), up = norm(cross(cross(fwd, [0.3, 0, 1]), fwd)), right = cross(fwd, up), high = 1.18
  const along = (high + manner(shape).sunk) / fwd[1] - shape.half, wide = widthAt(shape, along), pos = add(add(add([HAND, high, 0.02], right, wide), fwd, -along), up, -(shape.deep ?? 0))
  const haL = add(add([HAND, high, 0.02], up, 0.05), right, 0.012), [elL, wrL] = reach(shL, add(haL, norm([0.82, 0.42, -0.2]), -0.085), LENGTH.arm, LENGTH.fore, lerp3([0.25, -1, -0.5], [0.2, 0.1, -1], ring))
  const [elR, wrR] = reach(shR, lerp3(add(shR, [-0.085, -0.495, 0.075 + breath]), add(pelvis, [-0.232, 0.211, 0.06]), ring), LENGTH.arm, LENGTH.fore, lerp3([-0.5, 0, -1], [-1, 0, -0.5], ring)), haR = add(wrR, norm(lerp3([0.12, -1, 0.3], [0.35, -0.3, 1], ring)), 0.085)
  return { joints: { ...out, pelvis, spine, chest, neck, head, face, shL, shR, elL, wrL, haL, elR, wrR, haR }, board: { pos, fwd, up, right } }
}

export function createShowroom({ still = false } = {}) {
  const pose = { joints: new Float64Array(BIND.length), board: null, centre: [0, 0, 0], dry: true, ...still && { wind: [0, 0, 0] } }, view = { eye: [0, 0, 0], at: [0, 0, 1], up: [0, 1, 0], fov: FOV, flock: 0 }
  let x0 = SPOT.x, t = 0, goal = 0, turned = 0, focus = [0, 0, 0], far = 4, ring = 0, fresh = true
  let goods = 'board', spot, shown = null, sight = false, swing = 0, pace = 0, best = 0, peek = 0, peeked = 0, waveX = 0, here = null      // swing: 0 in front of the pair, 1 behind it
  return {
    pose, view,
    // The coast repeats: this is the shop nearest to where the ride was.
    open(waveX) { x0 = SPOT.x + WORLD * Math.round((waveX - SPOT.x) / WORLD); view.flock = x0 + 40; t = goal = turned = peek = 0; spot = undefined; here = null; fresh = true },
    turn(by) { if (sight) peek = clamp(peek + by * 0.17, -ROUND, ROUND); else goal += by },
    // Where the main crest is now: one after the other rolls past, and the one that throws its lip is the first in sight.
    wave(dt, place, swell) {
      const first = x0 + (SPOT.z + swell.breakS) / Math.tan(place.facing * TAU / 360 + 0.45) - crestX(swell, swell.breakS)
      if (place !== here) { here = place; waveX = first }
      waveX += swell.V * dt; return waveX -= SPACING * Math.floor((waveX - first) / SPACING)
    },
    // card: the article the customer picked last in this aisle.
    update(dt, { board, extras = [], aisle, card, scene, w, h }) {
      const now = still || fresh, k = now ? 1 : ease(dt, 0.3), quick = now ? 1 : ease(dt, 0.09)
      sight = aisle === 'scene'
      if (!sight) { const was = spot; goods = aisle; spot = aisle === 'extra' ? card?.on : undefined; if ((was === 'back') !== (spot === 'back')) { const side = spot === 'back' ? BEHIND : 0; goal = side + TAU * Math.round((goal - side) / TAU) } }
      if (!sight || scene !== shown) { shown = scene; peek = 0 }
      if (sight) best += (scene.facing * TAU / 360 - best) * (swing < 0.01 ? 1 : k)
      if (now) { swing = +sight; pace = 0 } else { pace += ((sight - swing) * 22 - pace * 9.4) * dt; swing = clamp(swing + pace * dt, 0, 1) }
      t += still ? 0 : dt; turned += (goal - turned) * (still ? 1 : ease(dt, 0.09)); peeked += (peek - peeked) * quick
      // Behind the pair: they look at the view as well, by whichever turn is the shorter one.
      const free = REST + turned + (still ? 0 : 0.16 * Math.sin(t * 0.42)), out = best - TAU / 4, a = mix(free, out + TAU * Math.round((free - out) / TAU), swing), sin = Math.sin(a), cos = Math.cos(a)
      const round = ([x, y, z]) => [x * cos + z * sin, y, z * cos - x * sin], base = landHeight(x0, SPOT.z), place = ([x, y, z]) => [x0 - x, base + y, SPOT.z - z]
      const ground = (x, z) => { const p = place(round([x, 0, z])); return landHeight(p[0], p[2]) - base }
      ring += (extras.some(e => e.id === 'phao-vit') - ring) * k
      const { joints, board: b } = stand(board.shape, t, mix(-0.7 * Math.sin(a), peeked, swing), ground, ring, 1.75 * soleOf(extras)), put = p => place(round(p)), dir = v => { const [x, y, z] = round(v); return [-x, y, -z] }
      for (const n in joints) pose.joints.set(put(joints[n]), J[n] * 3)
      pose.board = { pos: put(b.pos), fwd: dir(b.fwd), up: dir(b.up), right: dir(b.right) }; pose.centre = place([0, 1.1, 0])

      // The camera looks at the middle of what is for sale and stands as far back as the free part of the window asks for.
      const wide = w > h, long = 2 * board.shape.half - manner(board.shape).sunk, [tall, broad, mid] = {
        board: [mix(2.5, long, 0.7) / 2 + 0.06, isRound(board.shape) ? wide ? 0.94 : 1.1 : 0.46, [mix(SURFER, b.pos[0], 0.72), long / 2, b.pos[2]]],
        outfit: [0.99, 0.46, [SURFER, 0.9, 0]],
        extra: (([tall, broad, high]) => [tall, broad, [SURFER, high, 0]])(CLOSE[spot] ?? REACH),
      }[goods]
      const T = Math.tan(lens(FOV, w, h) / 2), need = Math.max(tall / (T * (wide ? 0.9 : 0.44)), broad / (T * w / h * (wide ? 0.42 : 0.9))) + 0.12
      far += (need - far) * k; focus = focus.map((x, i) => x + (round(mid)[i] - x) * k); fresh = false
      // way: where the customer looks, turning from the land by way of the direction one surfs in out to sea.
      const way = mix(-TAU / 4, best + peeked, swing), ahead = [-Math.cos(way), 0, Math.sin(way)], right = [-Math.sin(way), 0, -Math.cos(way)]
      view.fov = mix(FOV, WIDE, swing); const side = BACK * Math.tan(lens(WIDE, w, h) / 2) * w / h * (wide ? 0.33 : 0.5)      // the pair stands to the right of the view
      const mark = lerp3(focus, add([0, EYE - 0.12, 0], right, -side), swing), eye = add(add(mark, ahead, -mix(far, BACK, swing)), [0, mix(0.28, 0.12, swing), 0])
      view.at = place(mark); view.eye = place(eye)
    },
  }
}
