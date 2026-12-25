// What stands on the beach and what floats off it, place by place.
import test from 'node:test'
import assert from 'node:assert/strict'
import { landHeight } from '../src/beach.js'
import { layout, lights } from '../src/props.js'
import { stones } from '../src/rocks.js'
import { SCENES } from '../src/scenes.js'
import { WORLD } from '../src/wave.js'

const apart = (a, b) => { const d = Math.abs(a.x - b.x); return Math.hypot(Math.min(d, WORLD - d), a.z - b.z) }
const HOME = layout(SCENES[0]), BEACH = ['hut', 'parasol', 'boards', 'basket', 'hat', 'swimmer', 'local']

test('the beach itself is laid out the same way everywhere, so the shop and the cameras find their place', () => {
  for (const place of SCENES) { const all = layout(place); for (const kind of BEACH) assert.deepEqual(all[kind], HOME[kind], `${place.id}: ${kind}`) }
})
test('no place has a palm where the beach at home has none: the cameras count on the gaps', () => {
  for (const place of SCENES) for (const p of layout(place).palm) assert.ok(HOME.palm.some(q => q.x === p.x && q.z === p.z), `${place.id}: a palm at ${p.x.toFixed(0)}, ${p.z.toFixed(0)}`)
})
test('whatever floats keeps clear of the surfers, of the rocks and of each other', () => {
  for (const place of SCENES) {
    const all = layout(place), rocks = stones(place), afloat = Object.entries(all).flatMap(([kind, list]) => list.filter(p => p.z < 0).map(p => ({ ...p, kind }))); assert.ok(afloat.length > 2, place.id)
    for (const p of afloat) { assert.ok(p.z < -100, `${place.id}: ${p.kind} at ${p.z}`); for (const s of rocks) assert.ok(apart(p, s) > s.width * 1.3 + 9, `${place.id}: ${p.kind} ${p.x} ${p.z} runs into ${s.name}, ${apart(p, s).toFixed(0)} m from its middle`) }
    afloat.forEach((p, i) => afloat.slice(i + 1).forEach(q => assert.ok(apart(p, q) > (p.kind === 'sampan' || q.kind === 'sampan' ? 6 : 10), `${place.id}: ${p.kind} and ${q.kind} at ${p.x}, ${p.z}`)))
  }
})
test('lava rocks lie on the black sand, low enough to look over and out of the way of everything else there', () => {
  const { lava, ...all } = layout(SCENES.find(s => s.id === 'cat-den')); assert.ok(lava.length >= 15 && lava.length <= 60); assert.equal(HOME.lava.length, 0)
  for (const p of lava) { assert.ok(p.size <= 1.5 && p.z > 0 && p.z < 24, `${p.size} at ${p.z}`); for (const kind of BEACH) for (const q of all[kind]) assert.ok(apart(p, q) > 3, `${kind} at ${q.x}, ${q.z}`) }
})
test('at night lanterns light the beach and the boats burn lamps for the squid', () => {
  const night = SCENES.find(s => s.id === 'dem-da-quang'), all = layout(night), { lamp, squid, boat, palm } = all, burning = lights(all)
  assert.deepEqual(squid.map(p => [p.x, p.z, p.turn]), HOME.boat.map(p => [p.x, p.z, p.turn])); assert.equal(boat.length, 0); assert.ok(lamp.length >= 8 && lamp.length <= 20)
  for (const p of lamp) { assert.ok(p.z > 12 && p.z < 30, `a lamp at ${p.z}`); for (const kind of BEACH) for (const q of all[kind]) assert.ok(apart(p, q) > 1.6, `lamp ${p.x}, ${p.z}: ${kind} at ${q.x}, ${q.z}`); for (const q of palm) assert.ok(apart(p, q) > 1.2, 'inside a palm') }
  assert.equal(burning.length, all.hut.length + lamp.length)
  for (const l of burning) { const up = l.y - landHeight(l.x, l.z, night); assert.ok(up > 1.2 && up < 3.4, `${up} m above the sand`); assert.ok([...all.hut, ...lamp].some(p => apart(p, l) < 3.5), 'a light with no lantern') }
  for (const s of SCENES) if (s !== night) { const { lamp, squid } = layout(s); assert.equal(lamp.length + squid.length, 0, s.id) }
})
test('the surfer in the shop stands in the light of a lantern at night', () => {
  const near = lights(layout(SCENES.find(s => s.id === 'dem-da-quang'))).map(l => ({ ...l, far: apart(l, { x: 838, z: 23.4 }) })).sort((a, b) => a.far - b.far)[0]
  assert.ok(near.far > 2.5 && near.far < 6 && near.z < 23.4, `${near.far} m away at z ${near.z}`)
})
test('Hạ Long has its brown sails and its floating village, the other places keep their fishing boats', () => {
  const { junk, house, cage, sampan, boat } = layout(SCENES.find(s => s.id === 'ha-long')); assert.ok(junk.length >= 4 && house.length >= 6 && cage.length >= 2 && sampan.length >= 3); assert.equal(boat.length, 0)
  const xs = house.map(h => h.x); assert.ok(Math.max(...xs) - Math.min(...xs) < 110, 'a village, not single houses'); assert.equal(HOME.boat.length, 5); assert.equal(HOME.junk.length, 0)
})
