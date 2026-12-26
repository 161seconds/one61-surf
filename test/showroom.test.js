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
import { layout } from '../src/props.js'
import { SPACING, crestX, makeSwell } from '../src/wave.js'
import { SCENES } from '../src/scenes.js'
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
    // What is round stands on its edge, face to the customer; a board is stuck deeper into the sand.
    const { deep = 0, width } = board.shape, round = half === width, tail = ground(on(pose, -half, deep, 0)), nose = ground(on(pose, half, deep, 0)); assert.ok(round ? tail < -0.01 && tail > -0.12 : tail < -0.1 && tail > -0.4, `tail ${tail}`); assert.ok(nose > 1.35, `nose ${nose}`)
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
    const { half, width, deep = 0 } = board.shape, crown = at(room.pose, 'head'), from = (n, x, y, z) => at(room.pose, n).map((v, k) => v + [x, y, z][k]); crown[1] += 0.14
    const marks = aisle === 'board' ? [on(room.pose, half, deep, 0), on(room.pose, -half + 0.35, deep, 0), on(room.pose, 0, deep, width), on(room.pose, 0, deep, -width)]
      : aisle === 'extra' ? [from('head', 0, 0.21, 0), from('head', 0.2, 0.03, 0), from('head', -0.2, 0.03, 0), from('pelvis', 0.31, 0, 0), from('pelvis', -0.31, 0, 0), from('pelvis', 0, 0, -0.31)] : [crown, at(room.pose, 'toL'), at(room.pose, 'toR'), at(room.pose, 'chest')]
    const tall = size.h > size.w, spots = marks.map(p => seen(room, p, size))
    for (const p of spots) { assert.ok(p.front && Math.abs(p.x) < 0.98 && Math.abs(p.y) < 0.98, `${board.id} turned ${turn} at ${p.x.toFixed(2)}, ${p.y.toFixed(2)}`); assert.ok(tall ? p.y > -0.12 : p.x > -0.06, `${board.id} turned ${turn} is under the words: ${p.x.toFixed(2)}, ${p.y.toFixed(2)}`) }
    const ys = spots.map(p => p.y); if (aisle !== 'board') assert.ok(Math.max(...ys) - Math.min(...ys) > (tall ? 0.7 : 1.45), `only ${(Math.max(...ys) - Math.min(...ys)).toFixed(2)} high`)
  }
})
// 1 when the chest of the surfer faces the customer, -1 when it is their back.
const facing = ({ pose, view }) => { const [l, r, top, low] = ['shL', 'shR', 'neck', 'chest'].map(n => at(pose, n)), a = l.map((x, k) => x - r[k]), b = top.map((x, k) => x - low[k]), n = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], to = view.eye.map((x, k) => x - low[k]); return (n[0] * to[0] + n[1] * to[1] + n[2] * to[2]) / Math.hypot(...n) / Math.hypot(...to) }
test('what is worn on the back is shown from behind, everything else from the front', () => {
  for (const still of [false, true]) {
    const room = createShowroom({ still }), pick = (id, more) => look(room, 3, { aisle: 'extra', card: find('extra', id), extras: id ? [find('extra', id)] : [], ...more }); room.open(300)
    pick(); assert.ok(facing(room) > 0.7); pick('mai-rua'); assert.ok(facing(room) < -0.6, `${facing(room)}`); pick('chan-cong'); assert.ok(facing(room) < -0.6); pick('kinh-lan'); assert.ok(facing(room) > 0.7)
    pick('den-ong-sao'); room.turn(Math.PI); pick('den-ong-sao'); assert.ok(facing(room) > 0.5, 'a drag still turns them round'); pick('den-ong-sao', { aisle: 'outfit' }); assert.ok(facing(room) > 0.7, 'clothes are looked at from the front')
  }
})
for (const size of WINDOWS) test(`${size.w}x${size.h}: what was picked last is in the free part of the window, large enough to be looked at`, () => {
  const tall = size.h > size.w, joints = { feet: ['anL', 'anR', 'toL', 'toR'], head: ['head', 'neck'], back: ['neck', 'pelvis'], eyes: ['face'] }
  for (const card of EXTRAS.filter(e => joints[e.on])) {
    const worn = { ...size, aisle: 'extra', card, extras: [card] }, room = open(worn, 3), high = { head: [0.36], back: [0.5] }[card.on] ?? []
    for (const p of [...joints[card.on].map(n => at(room.pose, n)), ...high.map(h => at(room.pose, 'neck').map((x, k) => x + (k === 1 ? h : 0)))].map(p => seen(room, p, size))) { assert.ok(p.front && Math.abs(p.x) < 0.98 && Math.abs(p.y) < 0.98, `${card.id} at ${p.x.toFixed(2)}, ${p.y.toFixed(2)}`); assert.ok(tall ? p.y > -0.12 : p.x > -0.06, `${card.id} is under the words: ${p.x.toFixed(2)}, ${p.y.toFixed(2)}`) }
    if (card.on === 'feet') { const [a, k] = ['anL', 'knL'].map(n => seen(room, at(room.pose, n), size).y); assert.ok(k - a > 0.45 * (tall ? 0.5 : 1), `a shin is only ${(k - a).toFixed(2)} high`) }
  }
})
test('in sandals the surfer stands on the sand, not in it', () => {
  const high = extras => { const { pose } = open({ extras }, 3); return ['L', 'R'].map(s => { const p = at(pose, 'an' + s); return p[1] - landHeight(p[0], p[2]) }) }, bare = high([]), shod = high([find('extra', 'dep-to-ong')])
  shod.forEach((y, i) => assert.ok(y - bare[i] > 0.022 && y - bare[i] < 0.036, `${(y - bare[i]).toFixed(3)} m higher`))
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
// The aisle with the places: the customer looks past the surfer's back at what is for sale.
const ROOMY = { hut: 4.6, parasol: 2.3, palm: 0.9, boards: 1.6, lamp: 0.7, basket: 1.4, lava: 1.8, local: 0.6, bush: 1, igloo: 4, penguin: 0.6, rick: 2.2, buffalo: 2.2, shophouse: 4 }, far = ({ view }, degrees, up = 0) => { const a = degrees * Math.PI / 180; return [view.eye[0] + 5000 * Math.cos(a), view.eye[1] + 5000 * up, view.eye[2] - 5000 * Math.sin(a)] }
for (const scene of SCENES) test(`${scene.name}: the best of the view lies in the free part of the window, beside the surfer`, () => {
  for (const size of WINDOWS) {
    const room = open({ ...size, aisle: 'scene', scene }, 3), view = seen(room, far(room, scene.facing), size), tall = size.h > size.w, body = ['head', 'chest', 'shL', 'shR'].map(n => seen(room, at(room.pose, n), size)), board = seen(room, on(room.pose, 0.4, 0, 0), size)
    assert.ok(view.front && Math.abs(view.x - (tall ? 0 : 0.42)) < 0.06 && Math.abs(view.y - (tall ? 0.5 : 0)) < 0.2, `${size.w}x${size.h}: the view is at ${view.x.toFixed(2)}, ${view.y.toFixed(2)}`)
    for (const p of [...body, board]) { assert.ok(p.front && Math.abs(p.x) < 0.98 && Math.abs(p.y) < 0.98 && (tall ? p.y > -0.12 : p.x > -0.06), `${size.w}x${size.h}: somebody at ${p.x.toFixed(2)}, ${p.y.toFixed(2)}`); assert.ok(p.x > view.x + (tall ? 0.12 : 0.06), `${size.w}x${size.h}: in front of the view, ${p.x.toFixed(2)}`) }
  }
})
test('however far the customer looks round, nothing stands in the way of the camera', () => {
  for (const scene of SCENES) { const all = layout(scene); for (const by of [0, 9, -9]) for (const size of [WIDE, { w: 390, h: 844 }]) {
    const room = open({ ...size, aisle: 'scene', scene }, 1); room.turn(by); look(room, 3, { ...size, aisle: 'scene', scene }); const [x, y, z] = room.view.eye, chest = at(room.pose, 'chest'); assert.ok(y - landHeight(x, z) > 1.2, `${y - landHeight(x, z)} m above the sand`)
    for (const kind in ROOMY) for (const p of all[kind]) for (let i = 0; i < 9; i++) { const d = Math.hypot(p.x - x - (chest[0] - x) * i / 10, p.z - z - (chest[2] - z) * i / 10); assert.ok(d > ROOMY[kind] * (i ? 0.75 : 1), `${scene.id}, turned ${by}: ${kind} at ${p.x.toFixed(1)}, ${p.z.toFixed(1)} is ${d.toFixed(1)} m from the line of sight`) }
  } }
})
test('a drag in that aisle turns the view, not the surfer, and only so far; another place starts at its best side again', () => {
  const [home, island, bay] = ['bai-dua', 'cat-den', 'ha-long'].map(id => find('scene', id)), way = ({ view }) => Math.atan2(view.eye[2] - view.at[2], view.at[0] - view.eye[0]) * 180 / Math.PI, room = open({ aisle: 'scene', scene: bay }, 3), rail = [...room.pose.board.right]
  assert.ok(Math.abs(way(room) - bay.facing) < 1.5, `${way(room)}`); room.turn(1); look(room, 2, { aisle: 'scene', scene: bay }); assert.ok(way(room) > bay.facing + 8, 'pulling the picture to the right shows what lies to the left'); assert.ok(room.pose.board.right[0] * rail[0] + room.pose.board.right[2] * rail[2] > 0.95, 'the surfer stands still')
  room.turn(50); look(room, 3, { aisle: 'scene', scene: bay }); assert.ok(way(room) < bay.facing + 80); look(room, 3, { aisle: 'scene', scene: island }); assert.ok(Math.abs(way(room) - island.facing) < 1.5); look(room, 3, { aisle: 'outfit', scene: home }); assert.ok(way(room) < -80 && way(room) > -100, `back in front of the surfer: ${way(room)}`)
})
test('on the way round to the other side the camera swings past the surfer, never through them', () => {
  for (const scene of SCENES) { const room = open({ aisle: 'extra', scene }, 2); let eye = [...room.view.eye]
    for (const aisle of ['scene', 'extra']) for (let i = 0; i < 180; i++) { look(room, DT / 2, { aisle, scene }); assert.ok(dist(room.view.eye, at(room.pose, 'chest')) > 1.3, `${scene.id}: ${dist(room.view.eye, at(room.pose, 'chest')).toFixed(2)} m`); assert.ok(dist(eye, room.view.eye) < 0.9, `${dist(eye, room.view.eye).toFixed(2)} m in a frame`); eye = [...room.view.eye] } }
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
test('the sea rolls on past the customer, and the crest that throws its lip is always the first one in sight', () => {
  for (const scene of SCENES) {
    const room = open({ aisle: 'scene', scene }, 0.1), w = makeSwell(scene.sea), x = room.pose.centre[0], from = (23.4 + w.breakS) / Math.tan(scene.facing * Math.PI / 180 + 0.45); let last = null
    for (let t = 0; t < 40; t += DT) {
      const waveX = room.wave(DT, scene, w), at = waveX + crestX(w, w.breakS) - x; assert.ok(at > from - 1 && at < from + SPACING + 1, `${scene.id}: the lip is at ${at.toFixed(0)} m, one sees it from ${from.toFixed(0)} m on`)
      if (last === null) assert.ok(at < from + 12, `a fresh wave comes in from the left, not at ${at.toFixed(0)} m`); else { const gone = (waveX - last + SPACING) % SPACING; assert.ok(Math.abs(gone - w.V * DT) < 1e-6, `${gone} m in a frame`) }
      last = waveX
    }
  }
})
test('the gulls stay over the water in front of the shop while the waves roll past', () => {
  for (const waveX of [0, 700, -3000]) { const sight = { aisle: 'scene', scene: SCENES[0] }, room = open(sight, 0.1, waveX), { flock } = room.view; look(room, 3, sight); assert.equal(room.view.flock, flock); const ahead = flock - room.pose.centre[0]; assert.ok(ahead > 10 && ahead < 90, `${ahead} m along the beach`) }
})
test('there is a shop near every stretch of the coast', () => {
  for (const waveX of [0, 700, 5000.5, -3000]) { const room = open({}, 0.1, waveX); assert.ok(Math.abs(room.view.at[0] - waveX) <= 520, `${room.view.at[0] - waveX} m away`) }
})
