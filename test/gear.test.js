import test from 'node:test'
import assert from 'node:assert/strict'
import { BOARDS, EXTRAS, OUTFITS, SHELVES, find, traits } from '../src/gear.js'
import { SCENES } from '../src/scenes.js'
import { RANGE } from '../src/game.js'
import { newRide, step } from '../src/ride.js'
import { pilot } from '../src/pilot.js'
import { makeSwell } from '../src/wave.js'

const DT = 1 / 120, IDLE = { steer: 0, pump: 0, stall: 0, jump: 0 }

test('every article has its own name, a word about it and a fair price; one board, one outfit and one place are free', () => {
  const all = Object.values(SHELVES).flat()
  assert.equal(new Set(all.map(a => a.id)).size, all.length); assert.equal(new Set(all.map(a => a.name)).size, all.length)
  for (const a of all) { assert.ok(/^[a-z0-9-]+$/.test(a.id) && a.name && a.say.length > 10 && Number.isInteger(a.price), a.id); assert.ok(a.say.length <= 70, `${a.id}: ${a.say.length} letters do not fit on two lines of the card`) }
  for (const [kind, shelf] of Object.entries(SHELVES)) { assert.equal(shelf[0].price === 0, kind !== 'extra', kind); assert.ok(shelf.slice(1).every((a, i) => a.price > shelf[i].price), `${kind}: dearer from left to right`) }
  const basket = BOARDS.at(-1); assert.ok(BOARDS.length === 13 && BOARDS.slice(1, -1).every(b => b.price >= 150 && b.price <= 1000)); assert.equal(basket.id, 'thung-chai'); assert.ok(all.every(a => a === basket || a.price < basket.price), 'the basket boat is the dearest thing in the shop')
  assert.ok(OUTFITS.length === 7 && OUTFITS[1].price === 40); assert.equal(SHELVES.scene, SCENES)
  assert.ok(EXTRAS.length === 11 && EXTRAS.every(a => a.price >= 40 && a.price <= 700))
})
test('every accessory says where on the body it goes, and there is something for every place', () => {
  const places = ['back', 'chest', 'eyes', 'feet', 'head', 'neck', 'waist']; assert.deepEqual([...new Set(EXTRAS.map(e => e.on))].sort(), places)
})
test('every outfit is cut to fit the body it is drawn on', () => {
  const inside = (v, a, b) => v >= a && v <= b
  for (const { id, look } of OUTFITS) {
    assert.ok(inside(look.sleeve, 0, 0.53) && inside(look.hem, 0.88, 1) && inside(look.leg, 0.1, 0.637) && inside(look.neck, 1.4, 1.53), id)
    assert.ok(look.loose.length === 4 && look.loose.every(v => inside(v, 0, 0.04)), id); assert.ok(look.colours.length === 4 && look.colours.every(c => /^#[0-9a-f]{6}$/.test(c)), id)
    assert.ok(look.leg === 0.637 || look.leg < 0.2, `${id}: either the shorts or long trousers, there is no hem in between`)
  }
})
test('an article is found by its name on the right shelf only', () => {
  assert.equal(find('board', 'la-chuoi').name, 'Lá Chuối'); assert.equal(find('outfit', 'la-chuoi'), undefined); assert.equal(find('nonsense', 'la-chuoi'), undefined)
})
test('the first board is the plain one, the others differ from it by a tenth at most', () => {
  const { turn, glide, spin } = BOARDS[0]; assert.deepEqual([turn, glide, spin], [1, 1, 1])
  for (const b of BOARDS.slice(1)) { const t = [b.turn, b.glide, b.spin]; assert.ok(t.every(v => v >= 0.9 && v <= 1.1), b.id); assert.ok(t.some(v => v > 1), `${b.id} is better at nothing`) }
})
test('nothing turns, glides or spins better than the bronze drum', () => { const drum = find('board', 'trong-dong'); for (const b of BOARDS) for (const k of ['turn', 'glide', 'spin']) assert.ok(drum[k] >= b[k], `${b.id}: ${k}`) })
test('what a board does better or worse fits on one short line, the good news first', () => {
  assert.equal(traits({ turn: 1, glide: 1, spin: 1 }), 'Việc gì cũng vừa phải.')
  assert.equal(traits({ turn: 0.93, glide: 1.1, spin: 1 }), 'Giữ tốc độ +10%, quẹo −7%')
  assert.equal(traits({ turn: 1.08, glide: 1.08, spin: 1.08 }), 'Quẹo +8%, giữ tốc độ +8%, xoay +8%')
})

const ride = (board, sea, keys, seconds) => { const r = newRide(makeSwell(sea), { board }); for (let i = 0; i < seconds / DT && r.state === 'ride'; i++) step(r, keys(r), DT); return r }
// Every corner of what the seabed panel offers.
const CORNERS = RANGE.swell.flatMap(swell => RANGE.slope.flatMap(slope => RANGE.angle.map(angle => ({ swell, slope, angle }))))
for (const board of BOARDS) {
  test(`${board.name}: can be ridden on every seabed`, () => {
    for (const sea of CORNERS) { const r = ride(board, sea, () => IDLE, 30); assert.equal(r.state, 'ride', `${JSON.stringify(sea)}: ${r.cause} after ${r.t.toFixed(1)} s`) }
  })
  test(`${board.name}: the autopilot does its tricks on it`, () => {
    for (const sea of [{}, { swell: 3.4 }, { swell: 5.2 }, { slope: 0.08 }, { slope: 0.24 }]) { const r = ride(board, sea, pilot, 40); assert.equal(r.state, 'ride', `${JSON.stringify(sea)}: ${r.cause} after ${r.t.toFixed(1)} s`); assert.ok(r.tricks > 2000, `${JSON.stringify(sea)}: ${r.tricks} points`) }
  })
}
