// Trying on, buying and wearing, without the page around it.
import test from 'node:test'
import assert from 'node:assert/strict'
import { createLocker } from '../src/locker.js'
import { createFitting, offer, tag } from '../src/shop.js'
import { find } from '../src/gear.js'

const withCoins = coins => { let saved = JSON.stringify({ coins }); const locker = createLocker({ get: () => saved, set: v => { saved = v } }); return { locker, fitting: createFitting(locker), saved: () => JSON.parse(saved) } }

test('trying something on costs nothing and is forgotten on the way out', () => {
  const { locker, fitting } = withCoins(1000); fitting.pick('board', 'men-lam'); fitting.pick('outfit', 'ba-ba')
  assert.equal(fitting.on.board.id, 'men-lam'); assert.equal(fitting.on.outfit.id, 'ba-ba'); assert.equal(locker.coins, 1000); assert.equal(locker.wearing.board.id, 'mat-thuyen')
  fitting.leave(); assert.equal(fitting.on.board.id, 'mat-thuyen'); assert.equal(fitting.on.outfit.id, 'co-do')
})
test('what is tried on can be bought once and is worn from then on', () => {
  const { locker, fitting, saved } = withCoins(250); fitting.pick('board', 'la-chuoi'); assert.equal(fitting.buy('board'), true); assert.equal(locker.coins, 50); assert.equal(saved().wear.board, 'la-chuoi')
  assert.equal(fitting.buy('board'), false, 'bought twice'); assert.equal(locker.coins, 50); fitting.leave(); assert.equal(fitting.on.board.id, 'la-chuoi')
})
test('without enough coins nothing changes hands', () => {
  const { locker, fitting } = withCoins(199); fitting.pick('board', 'la-chuoi'); assert.equal(fitting.buy('board'), false); assert.equal(locker.coins, 199); assert.equal(locker.has('board', 'la-chuoi'), false); assert.equal(fitting.on.board.id, 'la-chuoi', 'it stays on for another look')
})
test('picking what is already owned puts it on for good, whatever was being tried', () => {
  const { locker, fitting } = withCoins(200); fitting.pick('board', 'la-chuoi'); fitting.buy('board'); fitting.pick('board', 'rong-ly'); fitting.pick('board', 'mat-thuyen')
  assert.equal(fitting.on.board.id, 'mat-thuyen'); fitting.leave(); assert.equal(locker.wearing.board.id, 'mat-thuyen')
})
test('nonsense picks are ignored', () => { const { fitting } = withCoins(0); fitting.pick('board', 'nothing'); fitting.pick('hats', 'non-la'); assert.deepEqual(Object.keys(fitting.on), ['board', 'outfit']); assert.equal(fitting.on.board.id, 'mat-thuyen'); assert.equal(fitting.buy('board'), false); assert.equal(fitting.buy('hats'), false) })

test('the button names the price, or how much is missing, and goes once it is paid for', () => {
  const { locker, fitting } = withCoins(200)
  assert.deepEqual(offer('board', find('board', 'la-chuoi'), locker), { text: 'Mua 200 xu', enough: true }); assert.deepEqual(offer('board', find('board', 'ca-chuon'), locker), { text: 'Còn thiếu 120 xu', enough: false })
  assert.equal(offer('board', find('board', 'mat-thuyen'), locker), null); fitting.pick('board', 'la-chuoi'); fitting.buy('board'); assert.equal(offer('board', find('board', 'la-chuoi'), locker), null)
})
test('the tag says what is worn, what is owned and what the rest cost', () => {
  const { locker, fitting } = withCoins(200), say = id => tag('board', find('board', id), locker)
  assert.deepEqual(['mat-thuyen', 'la-chuoi', 'rong-ly'].map(say), ['Đang dùng', '200', '800']); fitting.pick('board', 'la-chuoi'); assert.equal(say('la-chuoi'), '200', 'only tried on')
  fitting.buy('board'); assert.deepEqual(['mat-thuyen', 'la-chuoi', 'rong-ly'].map(say), ['Đã có', 'Đang dùng', '800'])
})
