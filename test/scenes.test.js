// The places one can surf: each brings its own light, colours, land and sea.
import test from 'node:test'
import assert from 'node:assert/strict'
import { GROUNDS, landHeight } from '../src/beach.js'
import { RANGE } from '../src/game.js'
import { BOARDS } from '../src/gear.js'
import { pilot } from '../src/pilot.js'
import { newRide, step } from '../src/ride.js'
import { SCENES } from '../src/scenes.js'
import { DEFAULTS, WORLD, makeSwell } from '../src/wave.js'

const DT = 1 / 120, IDLE = { steer: 0, pump: 0, stall: 0, jump: 0 }, place = id => SCENES.find(s => s.id === id)

test('the coconut beach is free and still the sea everybody knows', () => {
  const [first, ...rest] = SCENES; assert.equal(first.id, 'bai-dua'); assert.equal(first.price, 0); assert.deepEqual(first.sea, DEFAULTS); assert.equal(first.hour, 7.2); assert.deepEqual(first.hours, [6.1, 9.5])
  assert.deepEqual(rest.map(s => s.id), ['mui-ne', 'cat-den', 'da-dia', 'mua-vang', 'dem-da-quang', 'hoa-dang', 'vinh-bang', 'ha-long', 'song-so']); assert.ok(rest.every(s => s.price >= 500 && s.price <= 1350))
})
test('the postcards hang in the order of their prices, each with a line that says what is there', () => {
  SCENES.forEach((s, i) => { assert.ok(!i || s.price > SCENES[i - 1].price, s.id); assert.ok(s.name.length < 20 && s.say.length > 30 && s.say.length < 90, `${s.id}: ${s.say.length} letters`) }); for (const k of ['name', 'say']) assert.equal(new Set(SCENES.map(s => s[k])).size, SCENES.length)
})
test('every place says what the picture shows, for those who cannot see it', () => {
  const labels = SCENES.map(s => s.label); assert.equal(new Set(labels).size, SCENES.length); for (const l of labels) assert.ok(l.length > 25 && /lướt/.test(l), l)
})
test('the words on the sand of the seabed panel can be read in every place', () => {
  const light = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255).map(c => c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4).reduce((t, c, i) => t + c * [0.2126, 0.7152, 0.0722][i], 0)
  for (const { id, panel } of SCENES) { const [sand, , ink] = panel.map(light), k = (Math.max(sand, ink) + 0.05) / (Math.min(sand, ink) + 0.05); assert.equal(panel.length, 3); assert.ok(k >= 4.5, `${id}: contrast ${k.toFixed(1)}`) }
  assert.notEqual(place('cat-den').panel[0], SCENES[0].panel[0], 'black sand is not yellow')
})
test('every place has a sea of its own that the seabed panel can shape further', () => {
  for (const { id, sea } of SCENES) { assert.deepEqual(Object.keys(sea).sort(), Object.keys(DEFAULTS).sort(), id); for (const k in RANGE) assert.ok(sea[k] >= RANGE[k][0] && sea[k] <= RANGE[k][1], `${id}: ${k} ${sea[k]}`) }
  assert.equal(new Set(SCENES.map(s => JSON.stringify(s.sea))).size, SCENES.length)
})
for (const { id, sea } of SCENES) test(`${id}: every board rides its waves, with hands off and with the autopilot`, () => {
  for (const board of BOARDS) for (const [keys, seconds] of [[() => IDLE, 20], [pilot, 45]]) {
    const r = newRide(makeSwell(sea), { board }); for (let i = 0; i < seconds / DT && r.state === 'ride'; i++) step(r, keys(r), DT)
    assert.equal(r.state, 'ride', `${board.id}: ${r.cause} after ${r.t.toFixed(1)} s`)
  }
})
test('whatever the hour, the light stands above the sea in front of the beach', () => {
  for (const { id, hour, hours: [from, to], light } of SCENES) {
    assert.ok(from < to && hour >= from && hour <= to, id)
    for (let h = from; h <= to + 1e-9; h += (to - from) / 20) { const { dir, color } = light(h); assert.ok(Math.abs(Math.hypot(...dir) - 1) < 1e-9 && dir[1] > 0.05 && dir[2] < 0, `${id} at ${h}`); assert.ok(color.every(c => c > 0 && Number.isFinite(c)), `${id} at ${h}`) }
  }
})
test('lanterns burn after dark only, the sea glows in one place, and in one it shows its lines', () => {
  const skies = { 'dem-da-quang': 'night', 'hoa-dang': 'night', 'song-so': 'numbers' }, only = { uGlow: ['dem-da-quang'], uLamp: ['dem-da-quang', 'hoa-dang'], uGrid: ['song-so'] }
  for (const { id, light, look, hours } of SCENES) { assert.equal(light(hours[0]).sky, skies[id] ?? 'day', id); for (const name in only) assert.ok(look[name].every(v => only[name].includes(id) ? v > 0 : v === 0), `${id}: ${name}`) }
  const [r, g, b] = place('dem-da-quang').look.uGlow; assert.ok(b > g && g > r * 2, 'plankton shines blue')
})
test('the lantern festival begins when the sun has gone down behind the land and the full moon comes up out of the sea', () => {
  const { light, hours: [from, to] } = place('hoa-dang'), early = light(from), late = light(to); assert.ok(from > 17.5 && to < 20)
  for (const { dir, color, dusk } of [early, late]) { assert.ok(dusk.dir[1] < 0 && dusk.dir[1] > -0.25 && dusk.dir[2] > 0, `the sun stands at ${dusk.dir}`); assert.ok(Math.abs(Math.hypot(...dusk.dir) - 1) < 1e-9); assert.ok(color[0] > color[2], 'a low moon is yellow'); assert.ok(dir[2] < 0) }
  assert.ok(late.dir[1] > early.dir[1] && late.dusk.dir[1] < early.dusk.dir[1]); assert.ok(late.dusk.color[0] < early.dusk.color[0], 'the glow goes out')
  for (const s of SCENES) if (s.id !== 'hoa-dang') assert.equal(s.light(s.hour).dusk, undefined, s.id)
})
test('at the end of the world the sun goes round along the horizon and never climbs', () => {
  const { light, hours: [from, to] } = place('vinh-bang'), all = Array.from({ length: 21 }, (_, i) => light(from + (to - from) * i / 20).dir), high = all.map(d => Math.asin(d[1]) * 180 / Math.PI), way = all.map(d => Math.atan2(-d[2], d[0]) * 180 / Math.PI)
  assert.ok(Math.max(...high) < 14 && Math.min(...high) > 5, `${Math.min(...high)} to ${Math.max(...high)} degrees high`); for (let i = 1; i < way.length; i++) assert.ok(way[i] > way[i - 1]); assert.ok(way.at(-1) - way[0] > 25, `only ${(way.at(-1) - way[0]).toFixed(0)} degrees round`)
})
test('every place names patterns of ground that exist', () => {
  for (const { id, ground } of SCENES) assert.ok(ground === undefined || GROUNDS[ground], `${id}: ${ground}`); const named = SCENES.map(s => s.ground).filter(Boolean); assert.deepEqual([...new Set(named)].sort(), Object.keys(GROUNDS).filter(g => g !== 'plain').sort(), 'a pattern that nobody walks on')
})
// Uniforms keep their last value, so a colour that one place sets and another forgets would travel along.
test('all places set the same colours, or one would leave its own behind in the next', () => {
  const shape = o => Object.entries(o).map(([k, v]) => `${k}:${v.length ?? 1}`).sort(), [first, ...rest] = SCENES
  for (const s of rest) { assert.deepEqual(shape(s.look), shape(first.look), s.id); assert.deepEqual(shape(s.air), shape(first.air), s.id) }
  for (const { id, look, air } of SCENES) for (const [k, v] of Object.entries({ ...look, ...air })) assert.ok([v].flat().every(Number.isFinite), `${id}: ${k}`)
})
test('the beach itself is the same everywhere, the land behind it is not', () => {
  const [first, ...rest] = SCENES, at = (s, x, z) => landHeight(x, z, s)
  for (let x = 3; x < WORLD; x += 41) for (const z of [0, 4, 11, 23.4, 35, 58, 90]) for (const s of rest) assert.ok(Math.abs(at(s, x, z) - at(first, x, z)) < 1e-9, `${s.id} at ${x}, ${z}`)
  for (const s of rest) { let far = 0; for (let x = 3; x < WORLD; x += 41) far = Math.max(far, Math.abs(at(s, x, 400) - at(first, x, 400))); assert.equal(far > 10, s.id !== 'dem-da-quang', `${s.id} differs by ${far} m`) }
})
test('the land has no holes and joins up with itself every kilometre', () => {
  for (const s of SCENES) for (let z = 0; z < 900; z += 37) {
    assert.ok(Math.abs(landHeight(0, z, s) - landHeight(WORLD, z, s)) < 1e-6, `${s.id}: a step at ${z}`)
    for (let x = 0; x < WORLD; x += 23) { const y = landHeight(x, z, s); assert.ok(y >= 0 && y < 400, `${s.id}: ${y} at ${x}, ${z}`) }
  }
})
