// Trying on, buying and wearing, without the page around it.
import test from 'node:test'
import assert from 'node:assert/strict'
import { createLocker } from '../src/locker.js'
import { createFitting, offer, tag, waves } from '../src/shop.js'
import { find } from '../src/gear.js'
import { SCENES } from '../src/scenes.js'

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
test('nonsense picks are ignored', () => { const { fitting } = withCoins(0); fitting.pick('board', 'nothing'); fitting.pick('hats', 'non-la'); fitting.pick('extra', 'nothing'); assert.deepEqual(Object.keys(fitting.on), ['board', 'outfit', 'scene', 'extras']); assert.equal(fitting.on.board.id, 'mat-thuyen'); assert.deepEqual(fitting.on.extras, []); for (const kind of ['board', 'extra', 'hats']) assert.equal(fitting.buy(kind), false) })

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

test('a place can be looked at for nothing, together with new clothes, and the way out leads back home', () => {
  const { locker, fitting } = withCoins(100); fitting.pick('outfit', 'ba-ba'); fitting.pick('scene', 'ha-long'); assert.equal(fitting.on.scene.id, 'ha-long'); assert.equal(fitting.on.outfit.id, 'ba-ba'); assert.equal(fitting.card('scene').id, 'ha-long')
  assert.deepEqual(offer('scene', find('scene', 'ha-long'), locker), { text: 'Còn thiếu 1.100 xu', enough: false }); assert.equal(fitting.buy('scene'), false); fitting.leave(); assert.equal(fitting.on.scene.id, 'bai-dua'); assert.equal(locker.coins, 100)
})

test('the card of a place says what its waves are like', () => {
  const calm = 'ống còn hẹp', round = 'cuộn thành ống', steep = 'ống rộng và gắt'
  assert.deepEqual(Object.fromEntries(SCENES.map(s => [s.id, waves(s)])), Object.fromEntries(Object.entries({
    'bai-dua': ['4,3', round], 'mui-ne': ['4,6', steep], 'cat-den': ['5', steep], 'da-dia': ['4,7', steep], 'mua-vang': ['4,1', round],
    'dem-da-quang': ['4', round], 'hoa-dang': ['3,8', round], 'vinh-bang': ['4,8', steep], 'ha-long': ['3,6', calm], 'song-so': ['4,5', round],
  }).map(([id, [high, kind]]) => [id, `Sóng ${high} m, ${kind}.`])))
})

// Extras go on and come off one by one, and as many as wanted at a time.
const extras = fitting => fitting.on.extras.map(a => a.id)
test('several extras can be tried on together and are forgotten on the way out', () => {
  const { locker, fitting } = withCoins(1000); assert.equal(fitting.card('extra'), null, 'nothing picked yet'); for (const id of ['non-la', 'khan-ran', 'phao-vit']) fitting.pick('extra', id)
  assert.deepEqual(extras(fitting), ['khan-ran', 'non-la', 'phao-vit']); assert.equal(fitting.card('extra').id, 'phao-vit'); assert.equal(locker.coins, 1000); fitting.leave(); assert.deepEqual(extras(fitting), []); assert.equal(fitting.card('extra'), null)
})
test('a second pick takes an extra off; one that is only tried on tells its price first', () => {
  const { fitting } = withCoins(1000); fitting.pick('extra', 'non-la'); fitting.pick('extra', 'non-la'); assert.deepEqual(extras(fitting), []); assert.equal(fitting.card('extra').id, 'non-la', 'the card still talks about it')
  fitting.pick('extra', 'non-la'); fitting.pick('extra', 'kinh-den'); fitting.pick('extra', 'non-la'); assert.deepEqual(extras(fitting), ['kinh-den', 'non-la'], 'still on, ready to be bought'); assert.equal(fitting.card('extra').id, 'non-la')
  fitting.pick('extra', 'non-la'); assert.deepEqual(extras(fitting), ['kinh-den'])
})
test('an extra is bought from the card and stays on, what else is being tried stays too', () => {
  const { locker, fitting, saved } = withCoins(300); fitting.pick('extra', 'kinh-den'); fitting.pick('extra', 'non-la'); assert.equal(fitting.buy('extra'), true); assert.equal(locker.coins, 150); assert.deepEqual(saved().extras, ['non-la']); assert.deepEqual(extras(fitting), ['kinh-den', 'non-la'])
  assert.equal(fitting.buy('extra'), false, 'bought twice'); assert.equal(locker.coins, 150); fitting.leave(); assert.deepEqual(extras(fitting), ['non-la'])
})
test('buying puts on what was just taken off', () => { const { fitting } = withCoins(300); fitting.pick('extra', 'non-la'); fitting.pick('extra', 'non-la'); assert.equal(fitting.buy('extra'), true); assert.deepEqual(extras(fitting), ['non-la']) })
test('an extra that is owned goes on and off with every pick, and stays that way', () => {
  const { locker, fitting } = withCoins(300); fitting.pick('extra', 'non-la'); fitting.buy('extra'); fitting.pick('extra', 'kinh-den'); fitting.pick('extra', 'non-la'); assert.deepEqual(extras(fitting), ['kinh-den'], 'off at once, whatever the card showed'); assert.deepEqual(locker.wearing.extras, [])
  fitting.pick('extra', 'non-la'); fitting.leave(); assert.deepEqual(extras(fitting), ['non-la'])
})
test('trying something on covers what is worn in the same place, and leaving brings that back', () => {
  const { locker, fitting } = withCoins(400); for (const id of ['non-la', 'khan-ran']) { fitting.pick('extra', id); fitting.buy('extra') }
  fitting.pick('extra', 'dau-lan'); assert.deepEqual(extras(fitting), ['khan-ran', 'dau-lan']); assert.deepEqual(locker.wearing.extras.map(a => a.id), ['khan-ran', 'non-la'], 'nothing changed in the locker'); fitting.leave(); assert.deepEqual(extras(fitting), ['khan-ran', 'non-la'])
})
test('picking what is owned and covered brings it into sight again', () => {
  const { locker, fitting } = withCoins(400); fitting.pick('extra', 'non-la'); fitting.buy('extra'); fitting.pick('extra', 'dau-lan'); fitting.pick('extra', 'non-la')
  assert.deepEqual(extras(fitting), ['non-la'], 'on, not off'); assert.deepEqual(locker.wearing.extras.map(a => a.id), ['non-la']); fitting.pick('extra', 'non-la'); assert.deepEqual(extras(fitting), [])
})
test('of two things tried on for the same place the second one stays, and can be bought', () => {
  const { locker, fitting } = withCoins(700); for (const id of ['mai-rua', 'phao-vit', 'den-ong-sao']) fitting.pick('extra', id)
  assert.deepEqual(extras(fitting), ['den-ong-sao', 'phao-vit']); assert.equal(fitting.buy('extra'), true); assert.equal(locker.coins, 420); assert.deepEqual(extras(fitting), ['den-ong-sao', 'phao-vit'])
})
test('without enough coins an extra stays on for another look only', () => { const { locker, fitting } = withCoins(149); fitting.pick('extra', 'non-la'); assert.equal(fitting.buy('extra'), false); assert.deepEqual(extras(fitting), ['non-la']); assert.equal(locker.coins, 149); assert.deepEqual(locker.wearing.extras, []) })
test('the tag of an extra says whether it is worn, owned or for sale', () => {
  const { locker, fitting } = withCoins(300), say = id => tag('extra', find('extra', id), locker); fitting.pick('extra', 'non-la'); assert.equal(say('non-la'), '150', 'only tried on'); fitting.buy('extra'); assert.deepEqual(['non-la', 'phao-vit'].map(say), ['Đang dùng', '350'])
  fitting.pick('extra', 'non-la'); assert.equal(say('non-la'), 'Đã có'); assert.deepEqual(offer('extra', find('extra', 'phao-vit'), locker), { text: 'Còn thiếu 200 xu', enough: false }); assert.equal(offer('extra', find('extra', 'non-la'), locker), null)
})
