import test from 'node:test'
import assert from 'node:assert/strict'
import { createReplay, createStill } from '../src/replay.js'
import { curtainAt, crestFrame, crestX, dropTime, surface, LIP_Q } from '../src/wave.js'
import { landHeight } from '../src/beach.js'
import { waterAt } from '../src/camera.js'
import { J } from '../src/body.js'
import { SCENES } from '../src/scenes.js'
import { school } from '../src/dolphins.js'
import { film } from './film.js'

const DT = 1 / 60, KINDS = ['turn', 'tube', 'air'], SEAS = [{}, { slope: 0.24 }, { swell: 5.4 }, { slope: 0.08, swell: 4.8 }]
const clips = {}, clip = (kind, sea = {}) => clips[kind + JSON.stringify(sea)] ??= film(40, { sea, keep: e => e.type === kind }).reel.clip
// Plays one round: what every picture shows, with the pass it belongs to.
function play(replay, seconds = 40) {
  const shots = []
  for (let t = 0; t < seconds && !replay.rounds; t += DT) { replay.update(DT); if (!replay.rounds) shots.push({ pass: replay.pass, name: replay.name, clock: replay.r.t, r: replay.r, white: replay.white, peak: replay.peak, events: replay.events, chest: [...replay.pose.joints.slice(J.chest * 3, J.chest * 3 + 3)], view: { ...replay.view, eye: [...replay.view.eye], at: [...replay.view.at] }, count: replay.drops.count }) }
  return shots
}
const rounds = {}, round = (kind, sea) => rounds[kind + JSON.stringify(sea)] ??= clip(kind, sea) && play(createReplay(clip(kind, sea)))
// Water between two points: the open face, or the curtain of the lip.
function hidden(r, a, b) {
  const { w, waveX } = r; let last = 0
  for (let i = 1; i < 60; i++) {
    const p = a.map((v, k) => v + (b[k] - v) * i / 60), S = surface(w, p[0], p[2], waveX, {}), n = (p[0] - waveX - crestX(w, -p[2])) * crestFrame(w, -p[2])[0]
    if (S.tau < 0 || S.tau > w.cave) { if (p[1] < waterAt(w, p[0], p[2], waveX) - 0.15) return true; last = 0; continue }
    const now = S.tau < dropTime(S.H, p[1]) || p[1] > LIP_Q * S.H ? 0 : n < curtainAt(w, S.H, S.wf, p[1]) ? 1 : -1; if (now && last && now !== last) return true; last = now
  }
  return false
}

for (const kind of KINDS) {
  test(`${kind}: one round shows the trick from three sides, slowly round its finest moment`, () => {
    const shots = round(kind, {}), { from, to, peak } = clip(kind); assert.deepEqual([...new Set(shots.map(s => s.pass))], [0, 1, 2]); assert.equal(new Set(shots.map(s => s.name)).size, 3)
    for (const pass of [0, 1, 2]) {
      const own = shots.filter(s => s.pass === pass), seconds = own.length * DT; assert.ok(seconds > to - from && seconds < 10, `${seconds.toFixed(1)} s`)
      assert.ok(own[0].clock < from + 0.05 && own.at(-1).clock > to - 0.1); const i = own.findIndex(s => s.clock >= peak); assert.ok(own[i].clock - own[i - 1].clock < 0.62 * DT, 'not slow'); assert.ok(own[2].clock - own[1].clock > 0.9 * DT)
    }
  })
  test(`${kind}: the finest moment comes once a round, the sounds are heard with the first camera only`, () => {
    const shots = round(kind, {}), top = shots.filter(s => s.peak); assert.equal(top.length, 1); assert.equal(top[0].pass, 0); assert.ok(Math.abs(top[0].clock - clip(kind).peak) < 0.03)
    const heard = shots.filter(s => s.events.length); assert.ok(heard.length && heard.every(s => s.pass === 0)); assert.equal(heard.flatMap(s => s.events).filter(e => e.points === clip(kind).points).length, 1)
  })
  test(`${kind}: foam covers the lens whenever the camera changes, and there is spray in the first picture`, () => {
    const shots = round(kind, {}); shots.forEach((s, i) => { if (!i || s.pass !== shots[i - 1].pass) { assert.ok(s.white > 0.9); if (i) assert.ok(shots[i - 1].white > 0.8); assert.ok(s.count > 40, `${s.count} drops`) } }); assert.ok(shots.filter(s => s.white > 0.02).length / shots.length < 0.2)
  })
  for (const sea of SEAS) test(`${kind}, ${JSON.stringify(sea)}: every number is sound, nothing jumps, the lens stays dry and the rider in the picture`, () => {
    const shots = round(kind, sea); if (!shots) return assert.notDeepEqual(sea, {}, 'no such trick on the first sea')
    let lost = 0, behind = 0
    shots.forEach((s, i) => {
      const { eye, at, fov } = s.view, was = shots[i - 1]; assert.ok([...eye, ...at, fov, ...s.chest, s.white, s.r.c.tau, s.r.waveX].every(Number.isFinite), `at ${i}`)
      const ground = eye[2] > 0 ? landHeight(eye[0], eye[2]) : waterAt(s.r.w, eye[0], eye[2], s.r.waveX); assert.ok(eye[1] > ground + 0.1, `${s.name}: ${(eye[1] - ground).toFixed(2)} m above the water at ${s.clock.toFixed(2)}`)
      if (was?.pass === s.pass) { assert.ok(Math.hypot(...s.chest.map((v, k) => v - was.chest[k])) < 0.7, `the body jumps at ${s.clock.toFixed(2)}`); assert.ok(Math.hypot(...eye.map((v, k) => v - was.view.eye[k])) < 0.9, `${s.name} jumps at ${s.clock.toFixed(2)}`) }
      const a = at.map((v, k) => v - eye[k]), b = s.chest.map((v, k) => v - eye[k]), angle = Math.acos(Math.min(1, (a[0] * b[0] + a[1] * b[1] + a[2] * b[2]) / Math.hypot(...a) / Math.hypot(...b)))
      if (angle > fov * 0.42) lost++; if (hidden(s.r, eye, s.chest)) behind++; if (s.peak) assert.ok(angle < fov * 0.25 && !hidden(s.r, eye, s.chest), `${s.name} does not see the finest moment`)
    })
    assert.ok(lost / shots.length < 0.03, `out of the picture ${(100 * lost / shots.length).toFixed(0)}%`); assert.ok(behind / shots.length < 0.12, `behind the water ${(100 * behind / shots.length).toFixed(0)}%`)
  })
}
for (const sea of [{}, { slope: 0.24 }, { slope: 0.2, swell: 3.6 }]) test(`a rider who waits in the tube until it closes, ${JSON.stringify(sea)}: only cameras that see them are used`, () => {
  const { clip } = film(30, { sea, rider: () => ({ steer: 0, pump: 0, stall: 1, jump: 0 }), keep: e => e.type === 'tube' }).reel; assert.ok(clip.seconds > 1.5); const shots = play(createReplay(clip))
  assert.ok(new Set(shots.map(s => s.name)).size >= 2); let behind = 0; for (const s of shots) { const not = hidden(s.r, s.view.eye, s.chest); behind += not; if (s.peak) assert.ok(!not, 'the finest moment is hidden') } assert.ok(behind / shots.length < 0.12, `behind the water ${(100 * behind / shots.length).toFixed(0)}%`)
})
test('at the finest moment the rider is right in the middle', () => {
  for (const kind of KINDS) { const { view: { eye, at }, chest } = round(kind, {}).find(s => s.peak), a = at.map((v, k) => v - eye[k]), b = chest.map((v, k) => v - eye[k]), angle = Math.acos((a[0] * b[0] + a[1] * b[1] + a[2] * b[2]) / Math.hypot(...a) / Math.hypot(...b)); assert.ok(angle < (kind === 'tube' ? 0.26 : 0.13), `${kind}: ${(angle * 57.3).toFixed(0)}° off`) }
})
test('a video opens with a clear picture and knows how much of it is done', () => {
  const replay = createReplay(clip('air'), { open: true }); replay.update(DT); assert.equal(replay.white, 0); assert.ok(replay.done < 0.02); let was = 0
  while (!replay.rounds) { assert.ok(replay.done >= was && replay.done <= 1); was = replay.done; replay.update(DT) } assert.ok(was > 0.98)
})
test('after the last side it starts over, and it can be sent back to the start', () => {
  const replay = createReplay(clip('turn')); play(replay); assert.equal(replay.rounds, 1); assert.equal(replay.pass, 0); for (let i = 0; i < 60; i++) replay.update(DT); assert.ok(replay.r.t > clip('turn').from)
  while (replay.pass < 1) replay.update(DT); replay.restart(); replay.update(DT); assert.equal(replay.pass, 0); assert.equal(replay.rounds, 0); assert.ok(replay.r.t < clip('turn').from + 0.1)
})
test('for people who asked for less motion it is one still picture of the finest moment', () => {
  const replay = createReplay(clip('air'), { still: true }); replay.update(DT); assert.ok(replay.peak); const first = JSON.stringify([replay.view, replay.r.x, replay.clock, [...replay.pose.joints], replay.drops.count]); assert.ok(replay.drops.count > 40); assert.equal(replay.white, 0)
  for (let i = 0; i < 300; i++) { replay.update(DT); assert.ok(!replay.peak) } assert.equal(JSON.stringify([replay.view, replay.r.x, replay.clock, [...replay.pose.joints], replay.drops.count]), first); assert.equal(replay.dt, 0)
})
test('the track of the board is drawn again from the run-up on, afresh for every camera', () => {
  let clears = 0, marks = 0; const replay = createReplay(clip('turn'), { track: { clear() { clears++; marks = 0 }, mark(r, pose, dt) { assert.ok(dt > 0 && Number.isFinite(r.gx) && pose.joints[0]); marks++ } } })
  replay.update(DT); assert.equal(clears, 1); assert.ok(marks > 20 && marks < 60, `${marks} marks`); play(replay); assert.equal(clears, 4)
})
for (const front of [false, true]) test(`the dolphins leap in the film as they did in the ride, but none comes too close to the lens: ${front ? 'watched from the front' : 'from behind'}`, () => {
  let met = 0
  for (const kind of KINDS) for (const sea of SEAS.slice(0, 2)) {
    const { clip } = film(60, { sea, front, keep: e => e.type === kind }).reel; if (!clip?.frames.some(f => f.leaps.length)) continue
    const replay = createReplay(clip), seen = new Set(), passes = new Set()
    for (let t = 0; t < 40 && !replay.rounds; t += DT) {
      replay.update(DT); if (replay.rounds) break
      for (const d of replay.dolphins) { met++; passes.add(replay.pass); seen.add(d.seed); const near = Math.hypot(...replay.view.eye.map((v, k) => v - [d.x, d.y, d.z][k])); assert.ok(near > 2.5, `${kind}, ${replay.name}: ${near.toFixed(1)} m from the lens`) }
      const now = clip.frames.findLast(f => f.t <= replay.r.t).leaps; for (const d of replay.dolphins) assert.ok(school(now, replay.r.t).some(o => Math.hypot(o.x - d.x, o.y - d.y, o.z - d.z) < 1e-6), 'not where it was')
    }
    if (kind !== 'tube') assert.ok(passes.size > 1, `${kind}: only in view of ${passes.size} cameras`)
  }
  assert.ok(met > 300, `${met} dolphins`)
})
test('the splashes of the dolphins are on the film', () => {
  const { clip } = film(60, { keep: e => e.type === 'turn' && e.combo === 5 }).reel, splashes = clip.frames.flatMap(f => f.events).filter(e => e.type === 'splash'); assert.ok(splashes.length > 1)
  const still = createReplay(clip, { still: true }); still.update(0); assert.ok(Array.isArray(still.dolphins))
})
test('the photo is taken at the finest moment, or the closest one at which the lip does not hide the face', () => {
  const face = one => [0, 1, 2].map(k => one.pose.joints[J.head * 3 + k]), veiled = one => hidden(one.r, one.view.eye, face(one)); let saved = 0
  for (const kind of KINDS) { const one = createStill(clip(kind)); assert.ok(Math.abs(one.r.t - clip(kind).peak) < 0.02, kind); assert.ok(!veiled(one)) }
  // Somebody who lets the lip catch up with them, on the wave of Ha Long: their head is in the falling water for half a second.
  const deep = r => ({ steer: r.t < 8 && r.ahead > -1 ? -1 : 0, pump: r.t > 14.5 ? 1 : 0, stall: r.t > 8 && r.t < 14.5 && r.ahead > -3 ? 1 : 0, jump: 0 })
  const c = film(24, { sea: SCENES.find(s => s.id === 'ha-long').sea, rider: deep, keep: e => e.type === 'tube' }).reel.clip; for (let peak = c.from; peak < c.to; peak += 0.1) {
    const plain = createReplay({ ...c, peak }, { still: true }); plain.update(0); if (!veiled(plain)) continue
    const one = createStill({ ...c, peak }); if (veiled(one)) assert.ok(Math.abs(one.r.t - peak) < 0.02, 'no better, so the finest'); else { saved++; assert.ok(Math.abs(one.r.t - peak) < 1) }
  }
  assert.ok(saved > 3, `${saved} photos saved`)
})
