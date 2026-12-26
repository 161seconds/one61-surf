import test from 'node:test'
import assert from 'node:assert/strict'
import { depthAt, makeSwell } from '../src/wave.js'
import { newRide, step } from '../src/ride.js'
import { pilot } from '../src/pilot.js'
import { BIND, BONES, J, bodyMesh, boneMatrices } from '../src/body.js'
import { boardMesh, manner, outline, widthAt } from '../src/board.js'
import { BOARDS, find } from '../src/gear.js'
import { createPose } from '../src/pose.js'
import { waterAt } from '../src/camera.js'
import { landHeight } from '../src/beach.js'
import { SCENES } from '../src/scenes.js'

const DT = 1 / 120
const at = (joints, i) => [joints[i * 3], joints[i * 3 + 1], joints[i * 3 + 2]]
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])
const [BASKET, DRUM, RAFT, MAT, MELON, LOAF] = ['thung-chai', 'trong-dong', 'be-tre', 'chieu-hoa', 'dua-hau', 'banh-mi'].map(id => find('board', id)), PLANKS = BOARDS.filter(b => b.shape.fins.length)
const RIDDEN = [BOARDS[0], BASKET, DRUM, RAFT]
const LIMBS = [['shL', 'elL'], ['elL', 'wrL'], ['shR', 'elR'], ['elR', 'wrR'], ['hipL', 'knL'], ['knL', 'anL'], ['hipR', 'knR'], ['knR', 'anR']]

function closed(index) {
  const edges = new Map()
  for (let i = 0; i < index.length; i += 3) for (let k = 0; k < 3; k++) {
    const a = index[i + k], b = index[i + (k + 1) % 3]
    edges.set(a + '>' + b, (edges.get(a + '>' + b) || 0) + 1)
  }
  for (const [e, n] of edges) { const [a, b] = e.split('>'); if (edges.get(b + '>' + a) !== n) return false }
  return true
}
const volume = (p, index) => {
  let v = 0
  for (let i = 0; i < index.length; i += 3) {
    const [a, b, c] = [0, 1, 2].map(k => at(p, index[i + k]))
    v += (a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6
  }
  return v
}

test('the body is one closed skin with the size and volume of a grown person', () => {
  const m = bodyMesh()
  assert.ok(closed(m.index), 'the skin has holes')
  const v = volume(m.pos, m.index) * 1000
  assert.ok(v > 45 && v < 85, `volume ${v.toFixed(1)} litres`)
  let top = 0; for (let i = 1; i < m.pos.length; i += 3) top = Math.max(top, m.pos[i])
  assert.ok(top > 1.62 && top < 1.85, `height ${top.toFixed(2)} m`)
})

test('under the shorts are bare legs for long trousers to hang on', () => {
  const m = bodyMesh(), wide = (p, from, to) => { let most = 0; for (let i = 0; i < p.length / 3; i++) { const [x, y, z] = at(p, i); if (y > from && y < to && x > 0 && x < 0.3) most = Math.max(most, Math.hypot(x - 0.092 - (0.92 - y) * 0.07, z - (0.92 - y) * 0.04)) } return most }
  assert.ok(wide(m.pos, 0.64, 0.67) > wide(m.pos, 0.6, 0.63) + 0.012, 'the shorts have a hem')
  assert.ok(Math.abs(wide(m.bare, 0.64, 0.67) - wide(m.bare, 0.6, 0.63)) < 0.011, `a ledge of ${(wide(m.bare, 0.64, 0.67) - wide(m.bare, 0.6, 0.63)).toFixed(3)} m is left`)
  let moved = 0
  for (let i = 0; i < m.pos.length / 3; i++) {
    const p = at(m.pos, i), d = dist(p, at(m.bare, i)), n = at(m.bareNrm, i); if (d > 0.01) moved++
    assert.ok(d < 0.07 && Math.abs(Math.hypot(...n) - 1) < 1e-3); if (p[1] > 1.05 || p[1] < 0.6 || Math.abs(p[0]) > 0.3) assert.equal(d, 0)
  }
  assert.ok(moved > 400, `${moved} points moved`)
})
test('skin weights add up to one and only use real bones', () => {
  const m = bodyMesh()
  for (let i = 0; i < m.weights.length; i += 4) {
    const sum = m.weights[i] + m.weights[i + 1] + m.weights[i + 2] + m.weights[i + 3]
    assert.ok(Math.abs(sum - 255) <= 2, `vertex ${i / 4} sums to ${sum}`)
    for (let k = 0; k < 4; k++) assert.ok(m.bones[i + k] < BONES.length)
  }
})

test('in the pose it was modelled in, no bone moves', () => {
  const m = boneMatrices(BIND, new Float32Array(BONES.length * 12))
  for (let b = 0; b < BONES.length; b++) {
    const p = [0.1, 1.2, 0.05], q = [0, 1, 2].map(r => m[b * 12 + r * 4] * p[0] + m[b * 12 + r * 4 + 1] * p[1] + m[b * 12 + r * 4 + 2] * p[2] + m[b * 12 + r * 4 + 3])
    assert.ok(dist(p, q) < 1e-4, `${BONES[b]} moved ${dist(p, q)}`)
  }
})

for (const { name, shape } of PLANKS) test(`${name} is a closed hull that would float, with room for both feet and its fins under water`, () => {
  const m = boardMesh(shape), { half } = shape
  assert.ok(closed(m.index.slice(0, m.hull)), 'the hull leaks')
  const v = volume(m.pos, m.index.slice(0, m.hull)) * 1000
  assert.ok(v > 26 && v < 75, `volume ${v.toFixed(1)} litres`)
  for (let i = 0; i < m.pos.length; i += 3) { assert.ok(Math.abs(m.pos[i]) <= half + 1e-6 && Math.abs(m.pos[i + 2]) <= shape.width + 1e-6); assert.ok(Number.isFinite(m.nrm[i]) && Math.abs(Math.hypot(m.nrm[i], m.nrm[i + 1], m.nrm[i + 2]) - 1) < 1e-3) }
  // The feet stand across the board.
  for (const x of manner(shape).feet) { const w = widthAt(shape, x); assert.ok(w > 0.2, `only ${(w * 200).toFixed(0)} cm wide at ${x}`) }
  const rest = [...m.index.slice(m.hull)]; assert.ok(rest.length > 0); for (const [x, z] of shape.fins) { assert.ok(Math.abs(z) < widthAt(shape, x) - 0.02, `a fin at ${x} sticks out sideways`); assert.ok(rest.some(i => Math.abs(m.pos[i * 3] - x) < 0.2 && m.pos[i * 3 + 1] < -0.06), `no fin at ${x}`) }
})
// The inside of the basket as [distance from the middle, height], from the middle of the floor to the rim.
const inside = m => { const all = new Map(); for (let i = 0; i < m.pos.length; i += 3) { const r = Math.hypot(m.pos[i], m.pos[i + 2]), up = m.nrm[i + 1], out = (m.pos[i] * m.nrm[i] + m.pos[i + 2] * m.nrm[i + 2]) / (r || 1); if (r < 1e-6 ? up > 0 : out < -0.2 || up > 0.8 && r < 0.6) all.set(r.toFixed(4), [r, m.pos[i + 1]]) } return [...all.values()].sort((a, b) => a[0] - b[0]) }
test('the basket boat is a round, closed bowl of bamboo that would float', () => {
  const m = boardMesh(BASKET.shape), { half, width, deep } = BASKET.shape; assert.equal(half, width); assert.ok(closed(m.index), 'it leaks'); const v = volume(m.pos, m.index) * 1000; assert.ok(v > 40 && v < 100, `volume ${v.toFixed(1)} litres`)
  let top = 0; for (let i = 0; i < m.pos.length; i += 3) { top = Math.max(top, m.pos[i + 1]); assert.ok(Math.hypot(m.pos[i], m.pos[i + 2]) <= half + 1e-6); assert.ok(m.pos[i + 1] > -0.03); assert.ok(Math.abs(Math.hypot(m.nrm[i], m.nrm[i + 1], m.nrm[i + 2]) - 1) < 1e-3) }
  assert.ok(Math.abs(top - deep) < 0.03, `rim at ${top}`); const floor = inside(m); assert.ok(floor.length > 6); for (const [r, y] of floor) if (r < 0.42) assert.ok(y > 0.025 && y < 0.055, `the floor is ${y} m high ${r} m from the middle`)
  for (let i = 1; i < floor.length && floor[i][0] < 0.73; i++) assert.ok(floor[i][1] >= floor[i - 1][1] - 1e-9, 'the sides rise all the way up to the hoop')
})
// The highest point of a mesh right above or below (x, z).
const topAt = ({ pos, index }, x, z) => {
  let top = -Infinity
  for (let i = 0; i < index.length; i += 3) {
    const [a, b, c] = [0, 1, 2].map(k => at(pos, index[i + k])), d = (b[2] - c[2]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[2] - c[2]); if (Math.abs(d) < 1e-12) continue
    const u = ((b[2] - c[2]) * (x - c[0]) + (c[0] - b[0]) * (z - c[2])) / d, v = ((c[2] - a[2]) * (x - c[0]) + (a[0] - c[0]) * (z - c[2])) / d
    if (u >= -1e-9 && v >= -1e-9 && u + v <= 1 + 1e-9) top = Math.max(top, u * a[1] + v * b[1] + (1 - u - v) * c[1])
  }
  return top
}
test('both feet stand on every board, neither in it nor above it', () => {
  // The soles are 4.3 cm above the middle of the board (pose.js).
  for (const { id, shape } of BOARDS) { const m = boardMesh(shape); for (const x of manner(shape).feet) { const high = Math.max(...[-0.09, -0.06, -0.03, 0, 0.03, 0.06, 0.09].map(z => topAt(m, x, z))); assert.ok(high > 0.03 && high < 0.052, `${id}: the deck is ${(high * 100).toFixed(1)} cm high at ${x}`) } }
})
test('water flies off the edge of the board, not out of its middle and not from beside it', () => {
  for (const { id, shape } of BOARDS) for (const x of [-0.4, 0, 0.2]) { const gap = widthAt(shape, x) - manner(shape).rail(x); assert.ok(gap > -0.01 && gap < 0.12, `${id}: ${(gap * 100).toFixed(0)} cm inside the edge at ${x}`) }
})
for (const { name, shape } of [MELON, LOAF]) test(`${name} is a thick, closed body that floats high, without fins`, () => {
  const m = boardMesh(shape), v = volume(m.pos, m.index) * 1000; assert.ok(closed(m.index), 'it leaks'); assert.ok(v > 50 && v < 130, `volume ${v.toFixed(1)} litres`); assert.equal(m.index.length, m.hull)
  let low = 0; for (let i = 0; i < m.pos.length; i += 3) { low = Math.min(low, m.pos[i + 1]); assert.ok(Math.abs(m.pos[i]) <= shape.half + 1e-6 && Math.abs(m.pos[i + 2]) <= shape.width + 1e-6); assert.ok(Math.abs(Math.hypot(m.nrm[i], m.nrm[i + 1], m.nrm[i + 2]) - 1) < 1e-3) } assert.ok(low < -0.07, `only ${(-low * 100).toFixed(1)} cm deep`)
})
test('the melon is cut flat, the loaf is cut open along the middle', () => {
  const m = boardMesh(MELON.shape), flat = [-0.2, -0.1, 0, 0.1, 0.2].map(z => topAt(m, 0, z)); assert.ok(Math.max(...flat) - Math.min(...flat) < 0.002)
  const l = boardMesh(LOAF.shape); for (const x of [-0.8, -0.3, 0.1, 0.7]) assert.ok(topAt(l, x, 0) < Math.min(topAt(l, x, 0.07), topAt(l, x, -0.07)) - 0.008, `no cut at ${x}`)
})
test('the bronze drum is round, closed and hollow, with a flat face to stand on', () => {
  const m = boardMesh(DRUM.shape), { half, width } = DRUM.shape; assert.equal(half, width); assert.ok(closed(m.index.slice(0, m.hull)), 'the bronze has a hole')
  let low = 0, roof = -1; for (let i = 0; i < m.hull; i++) { const [x, y, z] = at(m.pos, m.index[i]), r = Math.hypot(x, z); assert.ok(r <= half + 1e-6); low = Math.min(low, y); if (r < 0.4) roof = roof < 0 ? y : Math.min(roof, y) }
  assert.ok(low < -0.2, `only ${(-low * 100).toFixed(0)} cm high`); assert.ok(roof > -0.01, 'it is full'); for (const r of [0.15, 0.3, 0.45, 0.55]) for (let a = 0.1; a < 6.2; a += 0.7) assert.ok(Math.abs(topAt({ pos: m.pos, index: m.index.slice(0, m.hull) }, r * Math.cos(a), r * Math.sin(a)) - 0.04) < 0.004, `not flat ${r} m from the middle`)
})
// The parts of a mesh that hang together, each as its lowest and highest corner.
const parts = (m, from, to) => {
  const root = Array.from({ length: m.pos.length / 3 }, (_, i) => i), top = i => { while (root[i] !== i) i = root[i] = root[root[i]]; return i }, boxes = new Map()
  for (let i = from; i < to; i += 3) { const a = top(m.index[i]); root[top(m.index[i + 1])] = a; root[top(m.index[i + 2])] = a }
  for (let i = from; i < to; i++) { const k = top(m.index[i]), p = at(m.pos, m.index[i]), box = boxes.get(k) ?? [[9, 9, 9], [-9, -9, -9]]; boxes.set(k, [box[0].map((v, j) => Math.min(v, p[j])), box[1].map((v, j) => Math.max(v, p[j]))]) }
  return [...boxes.values()].sort((a, b) => a[0][2] - b[0][2])
}
test('the raft is made of closed bamboo poles that lie side by side, turned up at the bow and tied to bars', () => {
  const m = boardMesh(RAFT.shape), poles = parts(m, 0, m.hull), bars = parts(m, m.hull, m.index.length), v = volume(m.pos, m.index.slice(0, m.hull)) * 1000
  assert.equal(poles.length, 7); assert.ok(closed(m.index), 'a pole leaks'); assert.ok(v > 60 && v < 130, `volume ${v.toFixed(1)} litres`); poles.slice(1).forEach(([low], i) => assert.ok(Math.abs(low[2] - poles[i][1][2]) < 0.003, `poles ${i} and ${i + 1}`))
  assert.ok(poles[3][1][1] > 0.15 && poles[3][1][0] > poles[0][1][0] + 0.2, 'the bow is pointed and rises'); assert.equal(bars.length, 3); for (const [low, high] of bars) for (const x of manner(RAFT.shape).feet) assert.ok(low[0] > x + 0.07 || high[0] < x - 0.07, `a foot on the bar at ${low[0].toFixed(2)}`)
})
test('the mat is a thin sheet with its front rolled up and a fringe at the back', () => {
  const m = boardMesh(MAT.shape), { half, width } = MAT.shape, sheet = { pos: m.pos, index: m.index.slice(0, m.hull) }; assert.ok(closed(sheet.index), 'it has a hole'); const v = volume(m.pos, sheet.index) * 1000; assert.ok(v > 5 && v < 20, `${v.toFixed(1)} litres of straw`)
  let high = [0, 0]; for (const i of sheet.index) { const [x, y] = at(m.pos, i); if (y > high[1]) high = [x, y] } assert.ok(high[1] > 0.1 && high[1] < 0.2 && high[0] > half - 0.12, `highest at ${high.map(v => v.toFixed(2))}`)
  const fringe = parts(m, m.hull, m.index.length); assert.ok(fringe.length > 15); for (const [low, up] of fringe) assert.ok(low[0] < -half + 0.02 && up[0] > -half + 0.03 && Math.abs(low[2]) <= width && up[2] - low[2] < 0.01)
})
test('the outline drawn in the shop is the edge of the board itself', () => {
  for (const { id, shape } of BOARDS) {
    const m = boardMesh(shape), line = outline(shape), wide = Math.max(...line.map(p => p[1])), long = Math.max(...line.map(p => p[0]))
    let z = 0, x = 0; for (let i = 0; i < m.pos.length; i += 3) { x = Math.max(x, m.pos[i]); z = Math.max(z, m.pos[i + 2]) }
    assert.ok(Math.abs(wide - z) < 0.004 && Math.abs(long - x) < 0.004, id); assert.ok(line.every(([a, b]) => line.some(([c, d]) => Math.abs(a - c) < 1e-9 && Math.abs(b + d) < 1e-9)), `${id} is lopsided`)
  }
})

test('soles under the feet lift them off the deck, and nothing else moves', () => {
  const r = newRide(makeSwell()), bare = createPose(), shod = createPose(); for (let i = 0; i < 400; i++) { step(r, pilot(r), DT); if (i % 2) { bare.update(r, DT * 2); shod.update(r, DT * 2, 0.017) } }
  for (const n of ['anL', 'anR', 'toL', 'toR']) { const by = at(shod.joints, J[n]).map((x, k) => x - at(bare.joints, J[n])[k]); assert.ok(Math.abs(by.reduce((s, x, k) => s + x * bare.board.up[k], 0) - 0.017) < 1e-6 && Math.abs(Math.hypot(...by) - 0.017) < 1e-6, n) }
  for (const n of ['pelvis', 'chest', 'head', 'haL']) assert.ok(dist(at(shod.joints, J[n]), at(bare.joints, J[n])) < 1e-9, n)
})
for (const board of RIDDEN) test(`through a whole ride the limbs keep their length and both feet stay on the board: ${board.name}`, () => {
  const w = makeSwell(), r = newRide(w, { board }), pose = createPose()
  for (let i = 0; i < 80 / DT; i++) {
    step(r, pilot(r), DT)
    if (i % 2) continue
    pose.update(r, DT * 2)
    const { joints, board } = pose
    assert.ok(joints.every(Number.isFinite), `broken joint at ${r.t.toFixed(2)} s`)
    for (const [a, b] of LIMBS) {
      const want = dist(at(BIND, J[a]), at(BIND, J[b])), got = dist(at(joints, J[a]), at(joints, J[b]))
      assert.ok(Math.abs(got - want) < 0.012, `${a}-${b} is ${got.toFixed(3)} m instead of ${want.toFixed(3)} at ${r.t.toFixed(2)} s`)
    }
    for (const foot of ['anL', 'anR']) {
      const p = at(joints, J[foot]), d = p.map((x, k) => x - board.pos[k]), up = d[0] * board.up[0] + d[1] * board.up[1] + d[2] * board.up[2]
      assert.ok(up > 0.08 && up < 0.2, `${foot} is ${up.toFixed(2)} m above the deck at ${r.t.toFixed(2)} s`)
    }
    const head = at(joints, J.head), hip = at(joints, J.pelvis)
    assert.ok(dist(head, board.pos) > dist(hip, board.pos), 'head below the hips')
  }
})

test('whoever rides the basket boat stands inside it, no limb goes through its side and no water comes over the rim', () => {
  const wall = inside(boardMesh(BASKET.shape)), room = y => { const i = wall.findIndex(p => p[1] >= y); return i < 0 ? 9 : i ? wall[i - 1][0] + (wall[i][0] - wall[i - 1][0]) * (y - wall[i - 1][1]) / (wall[i][1] - wall[i - 1][1]) : 0 }, { half, deep } = BASKET.shape
  for (const [sea, stall] of [[{}, 0], [{}, 1], [{ swell: 5, slope: 0.22 }, 0], [{ swell: 3.4, slope: 0.1 }, 0]]) {
    const w = makeSwell(sea), r = newRide(w, { board: BASKET }), pose = createPose(); let tight = 9, looks = 0, over = 0, wet = 0
    for (let i = 0; i < 40 / DT && r.state === 'ride'; i++) {
      step(r, { ...pilot(r), ...stall && { steer: 0, stall: +(i % 400 < 200), jump: 0 } }, DT); if (i % 2) continue; pose.update(r, DT * 2); if (i % 8 || r.t < 0.3 || r.state !== 'ride') continue
      const { pos, fwd, up, right } = pose.board, seen = p => { const d = p.map((x, k) => x - pos[k]), on = v => d[0] * v[0] + d[1] * v[1] + d[2] * v[2]; return [Math.hypot(on(fwd), on(right)), on(up)] }
      for (const [a, b] of [['knL', 'anL'], ['knR', 'anR'], ['anL', 'toL'], ['anR', 'toR'], ['hipL', 'knL'], ['hipR', 'knR'], ['elL', 'wrL'], ['elR', 'wrR']]) for (let j = 0; j <= 6; j++) { const [far, high] = seen(at(pose.joints, J[a]).map((x, k) => x + (at(pose.joints, J[b])[k] - x) * j / 6)); if (high > 0.05 && high < deep) tight = Math.min(tight, room(high) - far) }
      if (r.air) continue; looks++
      const lowest = (far, high) => Math.min(...Array.from({ length: 16 }, (_, j) => { const a = j * Math.PI / 8, p = pos.map((x, k) => x + fwd[k] * far * Math.cos(a) + right[k] * far * Math.sin(a) + up[k] * high); return p[1] - waterAt(w, p[0], p[2], r.waveX) }))
      if (lowest(half, deep) < 0.05) over++; if (lowest(0.42, 0.045) < -0.03) wet++
    }
    // A hard landing may take a splash of it for a picture or two.
    assert.ok(tight > 0.05, `a limb is ${(tight * 100).toFixed(1)} cm from the side`); assert.ok(over / looks < 0.004, `over the rim for ${(over / looks * 100).toFixed(1)} % of the ride`); assert.ok(wet / looks < 0.015, `the floor is under water for ${(wet / looks * 100).toFixed(1)} % of the ride`)
  }
})
test('the board never turns by a jerk, not even when a jump comes down crooked', () => {
  const r = newRide(makeSwell()), pose = createPose(); let was = null, worst = 0, at = 0
  for (let i = 0; i < 40 / DT; i++) {
    step(r, pilot(r), DT); if (i % 2) continue
    pose.update(r, DT * 2); const nose = [...pose.board.fwd]; if (was) { const by = dist(nose, was); if (by > worst) [worst, at] = [by, r.t] } was = nose
  }
  assert.ok(worst < 0.3, `turns by ${(worst * 57.3).toFixed(0)}° in one picture at ${at.toFixed(2)} s`)
})
test('the rider crouches lower in the tube than on the open face', () => {
  const w = makeSwell(), r = newRide(w), pose = createPose(), tall = { open: [], tube: [] }
  for (let i = 0; i < 60 / DT; i++) {
    step(r, pilot(r), DT); if (i % 2) continue
    pose.update(r, DT * 2)
    if (!r.air) tall[r.covered ? 'tube' : 'open'].push(dist(at(pose.joints, J.head), pose.board.pos))
  }
  const mean = a => a.reduce((x, y) => x + y, 0) / a.length
  assert.ok(mean(tall.tube) < mean(tall.open) - 0.08, `${mean(tall.tube).toFixed(2)} vs ${mean(tall.open).toFixed(2)}`)
})

test('after a fall the body tumbles as a ragdoll, holds together and comes back up', () => {
  const w = makeSwell(), r = newRide(w), pose = createPose()
  for (let i = 0; i < 14 / DT; i++) { step(r, { steer: 0, pump: 0, stall: 1, jump: 0 }, DT); if (i % 2) pose.update(r, DT * 2) }
  assert.equal(r.state, 'fall')
  const { joints } = pose
  assert.ok(joints.every(Number.isFinite))
  for (const [a, b] of LIMBS) {
    const want = dist(at(BIND, J[a]), at(BIND, J[b])), got = dist(at(joints, J[a]), at(joints, J[b]))
    assert.ok(Math.abs(got - want) < 0.05, `${a}-${b} stretched to ${got.toFixed(2)}`)
  }
  const chest = at(joints, J.chest), depth = waterAt(w, chest[0], chest[2], r.waveX) - chest[1]
  assert.ok(depth < 0.6 && depth > -0.7, `chest is ${depth.toFixed(2)} m under water`)
})

// On a gentle seabed the wave breaks so near the beach that the white water carries people out of the sea.
for (const { id, sea } of SCENES) test(`whoever rides straight for the beach is washed up on the sand, not into it: ${id}`, () => {
  const w = makeSwell(sea), r = newRide(w), pose = createPose(), ground = (x, z) => z > 0 ? landHeight(x, z) : -depthAt(-z, sea); let deepest = -Infinity, before = null
  for (let i = 0; i < 30 / DT && !(r.fallT > 6); i++) {
    step(r, { steer: 1, pump: 0, stall: 0, jump: 0 }, DT); if (i % 2 === 0) continue
    before = at(pose.joints, J.chest); pose.update(r, DT * 2); if (r.state !== 'fall') continue
    for (const [x, y, z] of [...Array.from({ length: pose.joints.length / 3 }, (_, k) => at(pose.joints, k)), pose.board.pos]) deepest = Math.max(deepest, ground(x, z) - y)
  }
  const chest = at(pose.joints, J.chest); assert.equal(r.state, 'fall'); assert.ok(deepest < 0, `${deepest.toFixed(2)} m under the sand`)
  assert.ok(dist(chest, before) / (DT * 2) < 0.5, 'still sliding after six seconds'); assert.ok(chest[2] < 7, `carried ${chest[2].toFixed(1)} m up the dry sand`)
})
