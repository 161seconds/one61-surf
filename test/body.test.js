import test from 'node:test'
import assert from 'node:assert/strict'
import { makeSwell } from '../src/wave.js'
import { newRide, step } from '../src/ride.js'
import { pilot } from '../src/pilot.js'
import { BIND, BONES, J, bodyMesh, boneMatrices } from '../src/body.js'
import { boardMesh } from '../src/board.js'
import { createPose } from '../src/pose.js'
import { waterAt } from '../src/camera.js'

const DT = 1 / 120
const at = (joints, i) => [joints[i * 3], joints[i * 3 + 1], joints[i * 3 + 2]]
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])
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

test('the board is a closed hull that would float', () => {
  const m = boardMesh()
  assert.ok(closed(m.index.slice(0, m.hull)), 'the hull leaks')
  const v = volume(m.pos, m.index.slice(0, m.hull)) * 1000
  assert.ok(v > 30 && v < 65, `volume ${v.toFixed(1)} litres`)
})

test('through a whole ride the limbs keep their length and both feet stay on the board', () => {
  const w = makeSwell(), r = newRide(w), pose = createPose()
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
