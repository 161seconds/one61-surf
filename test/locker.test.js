import test from 'node:test'
import assert from 'node:assert/strict'
import { createLocker } from '../src/locker.js'

const memory = (value = null) => ({ value, get() { return this.value }, set(v) { this.value = v } })
const rich = (coins, more = {}) => memory(JSON.stringify({ coins, owned: [], wear: {}, front: false, ...more }))

test('a new player has no coins and wears what is free', () => {
  const l = createLocker(memory()); assert.equal(l.coins, 0); assert.equal(l.front, false)
  assert.equal(l.wearing.board.id, 'mat-thuyen'); assert.equal(l.wearing.outfit.id, 'co-do'); assert.ok(l.has('board', 'mat-thuyen') && !l.has('board', 'la-chuoi'))
})
test('a hundred points from tricks make one coin, what is left over makes none', () => {
  const store = memory(), l = createLocker(store)
  for (const [points, coins] of [[99, 0], [100, 1], [2713, 27], [0, 0]]) assert.equal(l.earn(points), coins, String(points))
  assert.equal(l.coins, 28); assert.equal(createLocker(store).coins, 28, 'kept for the next visit')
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
test('the camera the player likes is remembered', () => { const store = memory(), l = createLocker(store); l.front = true; assert.equal(createLocker(store).front, true); assert.equal(createLocker(store).coins, 0) })
test('a damaged save loses only its damaged part', () => {
  for (const bad of ['', 'abc', 'null', '[]', '7', '"x"', '{']) { const l = createLocker(memory(bad)); assert.equal(l.coins, 0, bad); assert.equal(l.wearing.board.id, 'mat-thuyen', bad); assert.equal(l.earn(300), 3, bad) }
  for (const coins of [-5, 1.5, '90', null, 1e99]) { const l = createLocker(rich(coins, { owned: ['la-chuoi'], wear: { board: 'la-chuoi' } })); assert.equal(l.coins, 0, String(coins)); assert.equal(l.wearing.board.id, 'la-chuoi') }
  const l = createLocker(rich(70, { owned: 'la-chuoi', wear: 5, front: 'yes' })); assert.equal(l.coins, 70); assert.equal(l.wearing.board.id, 'mat-thuyen'); assert.equal(l.front, false)
  assert.equal(createLocker(rich(5, { wear: { board: 'rong-ly' } })).wearing.board.id, 'mat-thuyen', 'worn but never bought')
})
test('things a later version sells stay in the save', () => {
  const store = rich(500, { owned: ['non-la', 7, null], wear: { hat: 'non-la' } }), l = createLocker(store); l.buy('board', 'la-chuoi')
  const kept = JSON.parse(store.value); assert.deepEqual(kept.owned, ['non-la', 'la-chuoi']); assert.equal(kept.wear.hat, 'non-la')
})
test('two open windows do not undo each other', () => {
  const store = rich(300), a = createLocker(store), b = createLocker(store)
  a.earn(1000); assert.equal(b.buy('board', 'la-chuoi'), true); assert.equal(b.coins, 110); a.earn(100); assert.equal(a.coins, 111); assert.ok(a.has('board', 'la-chuoi'))
})
test('without storage the shop works until the page closes', () => {
  const l = createLocker({ get() { throw new Error('denied') }, set() { throw new Error('denied') } })
  l.earn(30000); assert.equal(l.coins, 300); assert.equal(l.buy('board', 'la-chuoi'), true); assert.equal(l.coins, 100); assert.equal(l.wearing.board.id, 'la-chuoi')
})
