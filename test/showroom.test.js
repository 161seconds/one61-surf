// The shop on the beach: where the surfer and the board stand, and what the camera sees of them.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { BIND, J } from '../src/body.js'
import { widthAt } from '../src/board.js'
import { aside, lens } from '../src/camera.js'
import { landHeight } from '../src/beach.js'
import { PLACES, createRig } from '../src/extras.js'
import { BOARDS, EXTRAS, find } from '../src/gear.js'
import { lookAt, mul, perspective, slide } from '../src/math.js'
import { createShowroom } from '../src/showroom.js'

const DT = 1 / 60, WIDE = { w: 1500, h: 900 }, WINDOWS = [WIDE, { w: 1280, h: 640 }, { w: 844, h: 390 }, { w: 1024, h: 1366 }, { w: 390, h: 844 }, { w: 360, h: 640 }]
const at = (pose, n) => [0, 1, 2].map(k => pose.joints[J[n] * 3 + k]), dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])
const on = ({ board }, along, up, side) => [0, 1, 2].map(k => board.pos[k] + board.fwd[k] * along + board.up[k] * up + board.right[k] * side)
const look = (room, seconds, o = {}) => { for (let t = 0; t < seconds; t += DT) room.update(DT, { board: BOARDS[0], aisle: 'outfit', ...WIDE, ...o }) }
const open = (o, seconds = 1, waveX = 300) => { const room = createShowroom(); room.open(waveX); look(room, seconds, o); return room }
const seen = ({ view }, p, { w, h }) => {
  const m = mul(slide(perspective(lens(view.fov, w, h), w / h, 0.1, 1e4), ...aside('shop', false, w, h)), lookAt(view.eye, view.at, view.up)), c = [0, 1, 3].map(r => m[r] * p[0] + m[4 + r] * p[1] + m[8 + r] * p[2] + m[12 + r])
  return { x: c[0] / c[2], y: c[1] / c[2], front: c[2] > 0 }
}

for (const board of BOARDS) test(`${board.name} stands planted in the sand and the surfer beside it holds its rail`, () => {
  for (const seconds of [0.1, 2, 5]) {
    const { pose } = open({ board }, seconds), { half } = board.shape, ground = p => p[1] - landHeight(p[0], p[2])
    const tail = ground(on(pose, -half, 0, 0)), nose = ground(on(pose, half, 0, 0)); assert.ok(tail < -0.1 && tail > -0.4, `tail ${tail}`); assert.ok(nose > 1.35, `nose ${nose}`)
    for (const s of ['L', 'R']) { assert.ok(Math.abs(ground(at(pose, 'an' + s)) - 0.072) < 0.012, `ankle ${ground(at(pose, 'an' + s))}`); assert.ok(ground(at(pose, 'to' + s)) < 0.035 && ground(at(pose, 'to' + s)) > 0.005) }
    // Bones keep their length
    for (const [a, b] of [['shL', 'elL'], ['elL', 'wrL'], ['shR', 'elR'], ['elR', 'wrR'], ['hipL', 'knL'], ['knL', 'anL'], ['hipR', 'knR'], ['knR', 'anR'], ['neck', 'head'], ['chest', 'neck']])
      assert.ok(Math.abs(dist(at(pose, a), at(pose, b)) - dist(at({ joints: BIND }, a), at({ joints: BIND }, b))) < 0.012, `${a}-${b} is ${dist(at(pose, a), at(pose, b)).toFixed(3)} m`)
    // Where each joint lies seen from the board: only the hand that holds it touches it.
    const from = n => { const d = at(pose, n).map((x, k) => x - pose.board.pos[k]), along = d.reduce((t, x, k) => t + x * pose.board.fwd[k], 0), side = d.reduce((t, x, k) => t + x * pose.board.right[k], 0); return { along, rail: Math.abs(side) - widthAt(board.shape, along) } }
    assert.ok(Math.abs(from('haL').rail) < 0.05, `the hand is ${from('haL').rail.toFixed(3)} m from the rail`)
    for (const n of Object.keys(J)) if (n !== 'haL') assert.ok(from(n).rail > 0.02, `${n} is inside the board`)
  }
})
for (const size of WINDOWS) for (const aisle of ['board', 'outfit', 'extra']) test(`${size.w}x${size.h}, ${aisle}: what is for sale fills the free part of the window`, () => {
  for (const board of BOARDS) for (const turn of [0, 1.6, 3.1]) {
    const worn = { ...size, aisle, board, extras: aisle === 'extra' ? EXTRAS : [] }, room = open(worn); room.turn(turn); look(room, 2, worn)
    const { half } = board.shape, crown = at(room.pose, 'head'), from = (n, x, y, z) => at(room.pose, n).map((v, k) => v + [x, y, z][k]); crown[1] += 0.14
    const marks = aisle === 'board' ? [on(room.pose, half, 0, 0), on(room.pose, -half + 0.35, 0, 0), on(room.pose, 0, 0, board.shape.width), on(room.pose, 0, 0, -board.shape.width)]
      : aisle === 'extra' ? [from('head', 0, 0.21, 0), from('head', 0.2, 0.03, 0), from('head', -0.2, 0.03, 0), from('pelvis', 0.31, 0, 0), from('pelvis', -0.31, 0, 0), from('pelvis', 0, 0, -0.31)] : [crown, at(room.pose, 'toL'), at(room.pose, 'toR'), at(room.pose, 'chest')]
    const tall = size.h > size.w, spots = marks.map(p => seen(room, p, size))
    for (const p of spots) { assert.ok(p.front && Math.abs(p.x) < 0.98 && Math.abs(p.y) < 0.98, `${board.id} turned ${turn} at ${p.x.toFixed(2)}, ${p.y.toFixed(2)}`); assert.ok(tall ? p.y > -0.12 : p.x > -0.06, `${board.id} turned ${turn} is under the words: ${p.x.toFixed(2)}, ${p.y.toFixed(2)}`) }
    const ys = spots.map(p => p.y); if (aisle !== 'board') assert.ok(Math.max(...ys) - Math.min(...ys) > (tall ? 0.7 : 1.45), `only ${(Math.max(...ys) - Math.min(...ys)).toFixed(2)} high`)
  }
})
test('with the rubber duck on, no arm goes through the ring, whatever board is held', () => {
  for (const board of BOARDS) {
    const extras = [find('extra', 'phao-vit')], { pose } = open({ board, extras, aisle: 'extra' }, 3), rig = createRig(), neck = rig.update(pose, { extras }, DT), m = rig.places.subarray(PLACES.waist * 12, PLACES.waist * 12 + 12)
    // From the beach back to the body as it was modelled, where the ring lies flat: 0.228 m from its middle to the middle of the tube, which is 0.083 m thick.
    const tube = p => { const d = [0, 1, 2].map(k => p[k] - neck[k] - m[k * 4 + 3]), [x, y, z] = [0, 1, 2].map(c => d[0] * m[c] + d[1] * m[4 + c] + d[2] * m[8 + c]); return Math.hypot(Math.hypot(x, z) - 0.228, y - 1.045) - 0.083 }
    for (const s of ['L', 'R']) for (const [a, b] of [['sh', 'el'], ['el', 'wr'], ['wr', 'ha']]) for (let i = 0; i <= 8; i++) { const p = at(pose, a + s).map((x, k) => x + (at(pose, b + s)[k] - x) * i / 8); assert.ok(tube(p) > 0.018, `${board.id}: ${a}-${b} ${s} is ${(tube(p) * 100).toFixed(1)} cm from the ring`) }
    assert.ok(tube(at(pose, 'haR')) < 0.05, 'the free hand rests on it')
  }
})
test('a drag turns the surfer round on the spot; a whole turn ends where it began', () => {
  const still = createShowroom({ still: true }), chest = () => { const c = at(still.pose, 'shL'), d = at(still.pose, 'shR'); return Math.atan2(c[2] - d[2], c[0] - d[0]) }
  still.open(0); look(still, 1); const a = chest(); still.turn(1); look(still, 2); const b = chest(); assert.ok(Math.abs(Math.atan2(Math.sin(b - a), Math.cos(b - a))) > 0.9)
  still.turn(2 * Math.PI - 1); look(still, 4); assert.ok(Math.abs(Math.atan2(Math.sin(chest() - a), Math.cos(chest() - a))) < 0.02)
})
test('for players who asked for less motion nothing sways and the camera cuts', () => {
  const room = createShowroom({ still: true }); room.open(500); look(room, 0.1); const before = [...room.pose.joints], eye = [...room.view.eye]; look(room, 3); assert.deepEqual([...room.pose.joints], before); assert.deepEqual([...room.view.eye], eye); assert.deepEqual(room.pose.wind, [0, 0, 0])
  look(room, DT, { aisle: 'board' }); const cut = [...room.view.eye]; look(room, 1, { aisle: 'board' }); assert.deepEqual([...room.view.eye], cut)
})
test('the camera glides from one aisle to the other, and the pose never jumps when the board changes', () => {
  const room = open({ aisle: 'outfit' }, 2); let eye = [...room.view.eye]
  for (let i = 0; i < 120; i++) { look(room, DT / 2, { aisle: 'board' }); assert.ok(dist(eye, room.view.eye) < 0.12, `${dist(eye, room.view.eye)} m in a frame`); eye = [...room.view.eye] }
  const feet = at(room.pose, 'anL'); look(room, DT / 2, { aisle: 'board', board: BOARDS[1] }); assert.ok(dist(feet, at(room.pose, 'anL')) < 0.02)
})
test('there is a shop near every stretch of the coast', () => {
  for (const waveX of [0, 700, 5000.5, -3000]) { const room = open({}, 0.1, waveX); assert.ok(Math.abs(room.view.at[0] - waveX) <= 520, `${room.view.at[0] - waveX} m away`) }
})
