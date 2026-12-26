import test from 'node:test'
import assert from 'node:assert/strict'
import { createLocker } from '../src/locker.js'

const memory = (value = null) => ({ value, get() { return this.value }, set(v) { this.value = v } })
const rich = (coins, more = {}) => memory(JSON.stringify({ coins, owned: [], wear: {}, front: false, ...more }))

test('a new player has no coins and wears what is free', () => {
  const l = createLocker(memory()); assert.equal(l.coins, 0); assert.equal(l.front, false)
  assert.equal(l.wearing.board.id, 'mat-thuyen'); assert.equal(l.wearing.outfit.id, 'co-do'); assert.equal(l.wearing.scene.id, 'bai-dua'); assert.deepEqual(l.wearing.extras, []); assert.ok(l.has('board', 'mat-thuyen') && !l.has('board', 'la-chuoi') && !l.has('extra', 'non-la'))
})
test('a hundred points from tricks make one coin, what is left over makes none', () => {
  const store = memory(), l = createLocker(store)
  for (const [points, coins] of [[99, 0], [100, 1], [2713, 27], [0, 0]]) assert.equal(l.earn(points), coins, String(points))
  assert.equal(l.coins, 28); assert.equal(createLocker(store).coins, 28, 'kept for the next visit')
})
test('shells from the wave are coins as they are, on top of those from tricks', () => {
  const l = createLocker(memory()); assert.equal(l.earn(250, 4), 6); assert.equal(l.earn(0, 3), 3); assert.equal(l.coins, 9)
  for (const bad of [NaN, -2, 1.5, Infinity, '3']) assert.equal(l.earn(0, bad), 0, String(bad)); assert.equal(l.coins, 9)
})
test('points that make no sense earn nothing', () => { const l = createLocker(memory()); for (const p of [NaN, -500, Infinity, undefined]) assert.equal(l.earn(p), 0); assert.equal(l.coins, 0) })
test('buying takes the price, hands the article over and puts it on', () => {
  const store = rich(250), l = createLocker(store)
  assert.equal(l.buy('board', 'la-chuoi'), true); assert.equal(l.coins, 50); assert.equal(l.wearing.board.id, 'la-chuoi')
  const later = createLocker(store); assert.ok(later.has('board', 'la-chuoi')); assert.equal(later.coins, 50); assert.equal(later.wearing.board.id, 'la-chuoi'); assert.equal(later.wearing.outfit.id, 'co-do')
})
test('without enough coins nothing changes hands', () => {
  const l = createLocker(rich(199)); assert.equal(l.buy('board', 'la-chuoi'), false); assert.equal(l.coins, 199); assert.ok(!l.has('board', 'la-chuoi')); assert.equal(l.wearing.board.id, 'mat-thuyen')
})
test('the exact price is enough', () => { const l = createLocker(rich(200)); assert.equal(l.buy('board', 'la-chuoi'), true); assert.equal(l.coins, 0) })
test('nothing is paid for twice, and what does not exist cannot be bought', () => {
  const l = createLocker(rich(900)); l.buy('board', 'la-chuoi'); assert.equal(l.buy('board', 'la-chuoi'), false); assert.equal(l.buy('board', 'mat-thuyen'), false); assert.equal(l.buy('board', 'nonsense'), false); assert.equal(l.buy('outfit', 'la-chuoi'), false)
  assert.equal(l.coins, 700)
})
test('only what is owned can be worn', () => {
  const store = rich(300), l = createLocker(store); assert.equal(l.wear('board', 'rong-ly'), false); assert.equal(l.wearing.board.id, 'mat-thuyen')
  l.buy('board', 'la-chuoi'); assert.equal(l.wear('board', 'mat-thuyen'), true); assert.equal(createLocker(store).wearing.board.id, 'mat-thuyen'); assert.equal(l.wear('board', 'la-chuoi'), true); assert.equal(l.coins, 100)
})
test('a place is bought once, is where the next visit begins, and going back costs nothing', () => {
  const store = rich(700), l = createLocker(store); assert.equal(l.wear('scene', 'cat-den'), false); assert.equal(l.buy('scene', 'cat-den'), true); assert.equal(l.coins, 100); assert.equal(createLocker(store).wearing.scene.id, 'cat-den'); assert.equal(l.wearing.board.id, 'mat-thuyen')
  assert.equal(l.buy('scene', 'cat-den'), false); assert.equal(l.wear('scene', 'bai-dua'), true); assert.equal(createLocker(store).wearing.scene.id, 'bai-dua'); assert.equal(l.coins, 100); assert.ok(l.has('scene', 'cat-den'))
  assert.equal(createLocker(rich(0, { wear: { scene: 'ha-long' } })).wearing.scene.id, 'bai-dua', 'never paid for')
})
const names = l => l.wearing.extras.map(a => a.id)
test('several extras are worn at once, and each comes off without the others', () => {
  const store = rich(1000), l = createLocker(store); for (const id of ['non-la', 'khan-ran', 'kinh-den']) assert.equal(l.buy('extra', id), true)
  assert.equal(l.coins, 700); assert.deepEqual(names(l), ['khan-ran', 'kinh-den', 'non-la'], 'in the order of the shelf'); assert.equal(l.wear('extra', 'kinh-den', false), true); assert.deepEqual(names(createLocker(store)), ['khan-ran', 'non-la'])
  assert.ok(l.has('extra', 'kinh-den'), 'taken off, not given back'); l.wear('extra', 'kinh-den'); l.wear('extra', 'kinh-den'); assert.deepEqual(names(l), ['khan-ran', 'kinh-den', 'non-la']); assert.equal(l.wearing.outfit.id, 'co-do')
})
test('one thing fits in each place on the body: what is put on last stays, the rest is not touched', () => {
  const store = rich(1000), l = createLocker(store); for (const id of ['khan-ran', 'kinh-den', 'kinh-lan']) assert.equal(l.buy('extra', id), true)
  assert.deepEqual(names(l), ['khan-ran', 'kinh-lan'], 'the mask takes the place of the sunglasses'); assert.ok(l.has('extra', 'kinh-den'), 'they still belong to the player')
  l.wear('extra', 'kinh-den'); assert.deepEqual(names(createLocker(store)), ['khan-ran', 'kinh-den']); l.wear('extra', 'kinh-den', false); assert.deepEqual(names(l), ['khan-ran'], 'taking one off does not bring the other back')
})
test('a save that wears two things in one place shows the one that was put on last', () => {
  const owned = ['non-la', 'dau-lan', 'khan-ran']; assert.deepEqual(names(createLocker(rich(0, { owned, extras: ['non-la', 'khan-ran', 'dau-lan'] }))), ['khan-ran', 'dau-lan']); assert.deepEqual(names(createLocker(rich(0, { owned, extras: ['dau-lan', 'non-la'] }))), ['non-la'])
  assert.deepEqual(names(createLocker(rich(0, { owned: ['non-la'], extras: ['non-la', 'dau-lan'] }))), ['non-la'], 'what was never paid for takes no place')
})
test('an extra that was not paid for cannot be worn', () => {
  const l = createLocker(rich(59)); assert.equal(l.wear('extra', 'non-la'), false); assert.equal(l.buy('extra', 'khan-ran'), false); assert.deepEqual(names(l), []); assert.equal(l.coins, 59)
  assert.deepEqual(names(createLocker(rich(0, { extras: ['phao-vit'] }))), [], 'worn but never bought')
})
test('a damaged list of extras takes nothing else with it', () => {
  for (const extras of [7, 'non-la', null, { a: 1 }, [null, 3, {}]]) { const l = createLocker(rich(70, { owned: ['non-la'], extras })); assert.deepEqual(names(l), [], JSON.stringify(extras)); assert.equal(l.coins, 70); assert.equal(l.wear('extra', 'non-la'), true); assert.deepEqual(names(l), ['non-la']) }
  assert.deepEqual(names(createLocker(rich(0, { owned: ['non-la'], extras: ['non-la', 'non-la'] }))), ['non-la'])
})
test('there is music until the player turns it off, and then it stays off on the next visit as well', () => {
  const store = memory(), l = createLocker(store); assert.equal(l.music, true); l.music = false; assert.equal(l.music, false); assert.equal(createLocker(store).music, false); assert.equal(createLocker(store).coins, 0)
  l.music = true; assert.equal(createLocker(store).music, true); assert.equal(createLocker(rich(70)).music, true); assert.equal(createLocker(rich(70, { music: 'no' })).music, true)
})
test('the camera the player likes is remembered', () => { const store = memory(), l = createLocker(store); l.front = true; assert.equal(createLocker(store).front, true); assert.equal(createLocker(store).coins, 0) })
test('a damaged save loses only its damaged part', () => {
  for (const bad of ['', 'abc', 'null', '[]', '7', '"x"', '{']) { const l = createLocker(memory(bad)); assert.equal(l.coins, 0, bad); assert.equal(l.wearing.board.id, 'mat-thuyen', bad); assert.equal(l.earn(300), 3, bad) }
  for (const coins of [-5, 1.5, '90', null, 1e99]) { const l = createLocker(rich(coins, { owned: ['la-chuoi'], wear: { board: 'la-chuoi' } })); assert.equal(l.coins, 0, String(coins)); assert.equal(l.wearing.board.id, 'la-chuoi') }
  const l = createLocker(rich(70, { owned: 'la-chuoi', wear: 5, front: 'yes' })); assert.equal(l.coins, 70); assert.equal(l.wearing.board.id, 'mat-thuyen'); assert.equal(l.front, false)
  assert.equal(createLocker(rich(5, { wear: { board: 'rong-ly' } })).wearing.board.id, 'mat-thuyen', 'worn but never bought')
})
test('things a later version sells stay in the save', () => {
  const store = rich(500, { owned: ['ao-tuong-lai', 7, null], wear: { place: 'ha-long' }, extras: ['giay-tuong-lai', 7] }), l = createLocker(store); l.buy('board', 'la-chuoi'); l.buy('extra', 'khan-ran')
  const kept = JSON.parse(store.value); assert.deepEqual(kept.owned, ['ao-tuong-lai', 'la-chuoi', 'khan-ran']); assert.equal(kept.wear.place, 'ha-long'); assert.deepEqual(kept.extras, ['giay-tuong-lai', 'khan-ran'])
})
test('two open windows do not undo each other', () => {
  const store = rich(300), a = createLocker(store), b = createLocker(store)
  a.earn(1000); assert.equal(b.buy('board', 'la-chuoi'), true); assert.equal(b.coins, 110); a.earn(100); assert.equal(a.coins, 111); assert.ok(a.has('board', 'la-chuoi'))
})
test('without storage the shop works until the page closes', () => {
  const l = createLocker({ get() { throw new Error('denied') }, set() { throw new Error('denied') } })
  l.earn(30000); assert.equal(l.coins, 300); assert.equal(l.buy('board', 'la-chuoi'), true); assert.equal(l.coins, 100); assert.equal(l.wearing.board.id, 'la-chuoi')
})
