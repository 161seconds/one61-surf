// The programs that draw the clothes are compiled one by one, so that nobody waits for prints they do not wear.
import test from 'node:test'
import assert from 'node:assert/strict'
import { OUTFITS } from '../src/gear.js'
import { PRINTS, createTailor } from '../src/surfer.js'

const setup = () => { const sewn = []; return { sewn, tailor: createTailor(print => { const p = { print, ready: false }; sewn.push(p); return p }, ['a', 'b', 'c']), names: () => sewn.map(p => p.print).join('') } }

test('every outfit has a print the shader knows, and every print an outfit', () => assert.deepEqual(OUTFITS.map(o => o.look.print), Object.keys(PRINTS)))
test('a print is sewn when it is first asked for, and only once', () => {
  const { tailor, names } = setup(); assert.equal(tailor.get('b').print, 'b'); assert.equal(tailor.get('b'), tailor.get('b')); assert.equal(names(), 'b')
})
test('the others follow one at a time, each when the one before it is done', () => {
  const { tailor, sewn, names } = setup(); tailor.get('b'); tailor.ahead(); assert.equal(names(), 'b', 'the first is still being sewn')
  sewn[0].ready = true; tailor.ahead(); tailor.ahead(); assert.equal(names(), 'ba'); sewn[1].ready = true; tailor.ahead(); assert.equal(names(), 'bac')
  sewn[2].ready = true; tailor.ahead(); assert.equal(names(), 'bac', 'nothing left to do')
})
test('what somebody wants to try on does not wait in the queue', () => {
  const { tailor, sewn, names } = setup(); tailor.get('a'); tailor.get('c'); assert.equal(names(), 'ac'); sewn[1].ready = true; tailor.ahead(); assert.equal(names(), 'acb')
})
