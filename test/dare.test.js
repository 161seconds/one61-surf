import test from 'node:test'
import assert from 'node:assert/strict'
import { RIDE, isDare, readDare, writeDare } from '../src/dare.js'
import { RANGE, createGame } from '../src/game.js'
import { createTrace } from '../src/ghost.js'
import { pilot } from '../src/pilot.js'
import { newRide, step } from '../src/ride.js'
import { SCENES } from '../src/scenes.js'
import { makeSwell } from '../src/wave.js'

const BAY = SCENES.find(s => s.id === 'ha-long'), SEA = { swell: 4.35, slope: 0.215, angle: 57.5 }
const trace = createTrace(); { const r = newRide(makeSwell(SEA)); while (r.t < 60 && r.state === 'ride') { trace.add(r); step(r, pilot(r), 1 / 120) } }
const link = (more = {}) => writeDare({ place: BAY, sea: SEA, hour: 7.25, score: 2171, trace, ...more })
// The same text with something else in it and a checksum that fits: what somebody would send who knows how it works.
const forge = (from, to) => { const text = link().slice('#thach='.length).replace(/\.\d+$/, ''), next = text.replace(from, to); assert.notEqual(next, text); let n = 7; for (const ch of next) n = (n * 31 + ch.charCodeAt()) % 997; return `#thach=${next}.${n}` }

test('whoever opens the link gets the same wave, the same hour and the points to beat', () => {
  const place = readDare(link()); assert.equal(place.id, 'ha-long'); assert.equal(place.name, BAY.name); assert.equal(place.dare.score, 2171); assert.ok(Math.abs(place.hour - 7.25) < 1e-9)
  for (const k in SEA) assert.ok(Math.abs(place.sea[k] - SEA[k]) < 1e-9, `${k} ${place.sea[k]}`); assert.ok(place.dare.film.seconds > 40 && place.dare.film.seconds <= RIDE)
  for (const place of SCENES) assert.equal(readDare(link({ place, hour: place.hour, sea: place.sea })).id, place.id)
})
test('the places themselves stay as they are', () => { const before = JSON.stringify(BAY.sea); const place = readDare(link()); assert.notEqual(place, BAY); place.sea.swell = 1; assert.equal(JSON.stringify(BAY.sea), before); assert.ok(!('dare' in BAY)) })
test('the link is short, survives a chat and ends in something no chat cuts off', () => {
  assert.match(link(), /^#thach=[\w.-]+\d$/); assert.ok(link().length < 1400, `${link().length} letters`); assert.equal(readDare(link().replace('=', '%3D')).id, 'ha-long')
})
test('a link that lost its end, or a letter on the way, is noticed', () => {
  const text = link(); for (let n = 7; n < text.length; n += n < text.length - 30 ? 97 : 1) assert.equal(readDare(text.slice(0, n)), null, `cut after ${n}`)
  const at = Math.floor(text.length / 2); assert.equal(readDare(text.slice(0, at) + (text[at] === 'A' ? 'B' : 'A') + text.slice(at + 1)), null)
})
test('nothing but a challenge is read as one', () => {
  for (const bad of ['', '#', '#thach=', '#lab', '#thach=1', '#thach=%', 'thach=1.ha-long', undefined, null]) assert.equal(readDare(bad), null)
  assert.ok(isDare(link()) && isDare('#thach=') && !isDare('') && !isDare('#lab') && !isDare(undefined))
  assert.ok(readDare(forge('2171', '2172'))); for (const [from, to] of [['ha-long', 'ha-noi'], ['ha-long', '__proto__'], ['ha-long', 'constructor'], [/^1/, '2'], ['2171', '0'], ['2171', '99999999'], ['2171', '-5'], ['2171', '1e9'], [/\.[\w-]{50}/, '.<b>'], [/\.[\w-]{50}/, '.']]) assert.equal(readDare(forge(from, to)), null, `${to}`)
})
test('seas and hours that do not exist are pulled back to those that do', () => {
  const place = readDare(link({ sea: { swell: 9.99, slope: 0.001, angle: 99.9 }, hour: 23 })); for (const k in RANGE) assert.ok(place.sea[k] >= RANGE[k][0] && place.sea[k] <= RANGE[k][1], k); assert.equal(place.hour, BAY.hours[1])
})

test('a ride that was over at once is not worth a link, every other one can be read back', () => {
  for (const [seconds, worth] of [[0, false], [0.5, false], [0.8, true], [3, true]]) {
    const short = createTrace(), r = newRide(makeSwell(SEA)); while (r.t < seconds) { short.add(r); step(r, pilot(r), 1 / 120) }
    const text = link({ trace: short, score: 3 }); if (worth) assert.equal(readDare(text)?.dare.score, 3, `${seconds} s`); else assert.equal(text, null, `${seconds} s`)
  }
  assert.equal(link({ score: 0 }), null); assert.equal(readDare(link({ score: 123456789 })).dare.score, 9999999)
})

const STALL = { steer: 0, pump: 0, stall: 1, jump: 0 }, memory = () => ({ get: () => null, set() {} }), ride = g => { const all = []; for (let i = 0; i < 4000 && g.mode === 'ride'; i++) all.push(...g.update(STALL, 1 / 60)); return all }
test('the game opens on the wave of the challenge and races the one who sent it', () => {
  const place = readDare(link()), g = createGame({ store: memory(), place }); assert.equal(g.place, place); for (const k in SEA) assert.ok(Math.abs(g.sea[k] - SEA[k]) < 1e-9)
  g.start(); assert.equal(g.rival.score, 2171); assert.equal(g.rival.film, place.dare.film); g.ride.score = 500; ride(g); assert.equal(g.result.by, g.result.score - 2171); assert.ok(g.result.by < 0); assert.ok(g.result.trace.text().length > 20)
  g.start(); assert.equal(g.rival.score, 2171, 'the own ghost took their place'); g.ride.score = 2100; const news = ride(g).filter(e => e.type === 'passed'); assert.equal(news.length, 1, 'said once, at the moment of passing'); assert.equal(news[0].dared, true); assert.ok(g.result.by > 0)
})
test('without a challenge there is nothing to win, but passing the ghost is news too', () => {
  const g = createGame({ store: memory() }); g.start(); g.ride.score = 1000; assert.equal(ride(g).filter(e => e.type === 'passed').length, 0); assert.equal(g.result.by, null)
  g.start(); g.ride.score = g.rival.score - 5; const news = ride(g).filter(e => e.type === 'passed'); assert.equal(news.length, 1); assert.equal(news[0].dared, false)
})
