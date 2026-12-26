import test from 'node:test'
import assert from 'node:assert/strict'
import { MODES, PHRASE, STRINGS, createMusic, pace, tuned } from '../src/music.js'
import { SCENES } from '../src/scenes.js'

const MOOD = { height: 0.5, heat: 0.6, tube: false, air: false }
// Plays so many phrases; mood is one for all half beats or tells it for each of them.
const play = (phrases, mood = {}, seed = 3) => { const music = createMusic(seed); return Array.from({ length: phrases * PHRASE }, (_, i) => ({ i, ...music.next({ ...MOOD, ...typeof mood === 'function' ? mood(i) : mood }) })) }
const tune = beats => beats.flatMap(b => b.notes.slice(0, 1).map(n => ({ ...n, beat: b.i }))), mean = (list, f) => list.reduce((s, x) => s + f(x), 0) / list.length

test('every note is one of the strings, none is louder than the splashes, and the same seed plays the same', () => {
  for (const heat of [0, 0.5, 1]) for (const height of [-0.3, 0, 0.5, 1, 1.6]) for (const tube of [false, true]) for (const { notes, clap } of play(30, { heat, height, tube })) {
    for (const n of notes) { assert.ok(Number.isInteger(n.i) && n.i >= 0 && n.i < STRINGS, `string ${n.i}`); assert.ok(n.loud > 0.02 && n.loud < 0.32, `${n.loud}`); assert.ok(n.wait >= 0 && n.wait < pace(heat)); assert.ok(Math.abs(n.slide) <= 200) }
    assert.ok(clap >= 0 && clap < 0.3)
  }
  assert.deepEqual(play(6), play(6)); assert.notDeepEqual(play(6), play(6, {}, 4))
})
test('it speaks in phrases: each closes on ho or xe, a clapper marks it, and then there is a breath', () => {
  for (const seed of [1, 2, 3, 99, 2 ** 31 - 1]) for (let p = 0, all = play(40, {}, seed); p < 40; p++) {
    const phrase = all.slice(p * PHRASE, (p + 1) * PHRASE), last = tune(phrase).at(-1); assert.ok([0, 3].includes(last.i % 5), `closes on string ${last.i}`); assert.ok(last.beat % PHRASE < PHRASE - 1, 'no breath')
    assert.deepEqual(phrase.filter(b => b.clap).map(b => b.i % PHRASE), [last.beat % PHRASE])
  }
})
test('the second half of a phrase answers the first in the same rhythm', () => {
  let same = 0; for (let p = 0, all = play(40); p < 40; p++) { const beats = [0, PHRASE / 2].map(o => all.slice(p * PHRASE + o, p * PHRASE + o + 6).map(b => +!!b.notes.length).join('')); same += beats[0] === beats[1] }
  assert.ok(same > 35, `${same} of 40`)
})
test('no two phrases in a row are the same, yet one comes back now and then', () => {
  const all = play(40), text = Array.from({ length: 40 }, (_, p) => tune(all.slice(p * PHRASE, (p + 1) * PHRASE)).map(n => `${n.beat % PHRASE}:${n.i}`).join(' ')); for (let p = 1; p < 40; p++) assert.notEqual(text[p], text[p - 1]); assert.ok(new Set(text).size > 15)
})
test('the notes climb and drop with the board on the wave, in small steps', () => {
  const at = height => mean(tune(play(30, { height })), n => n.i); assert.ok(at(0.9) - at(0.1) > 3.5, `${at(0.1).toFixed(1)} to ${at(0.9).toFixed(1)}`); assert.ok(at(0.5) > at(0.1) + 1 && at(0.5) < at(0.9) - 1)
  const wave = tune(play(30, i => ({ height: 0.5 + 0.45 * Math.sin(i / 9) }))); for (let k = 1; k < wave.length; k++) assert.ok(Math.abs(wave[k].i - wave[k - 1].i) <= 5, 'leaps about')
})
test('a better ride plays more notes and faster, a calm one only the beats that matter', () => {
  const count = heat => tune(play(30, { heat })).length; assert.ok(count(1) > 1.6 * count(0), `${count(0)} and ${count(1)}`); assert.ok(count(0) > 30 * 2); assert.ok(pace(1) < pace(0) && pace(1) > 0.2 && pace(0) < 0.45)
  const rich = heat => mean(play(30, { heat }), b => b.notes.length > 1 ? 1 : 0); assert.ok(rich(0.1) === 0 && rich(1) > 0.1, 'octaves and runs are for good rides')
})
test('inside the tube there are few notes, above the rumble however low the board is, over a droning ho', () => {
  const inside = play(30, { tube: true, height: 0.2, heat: 0.7 }), outside = play(30, { height: 0.2, heat: 0.7 }), lead = beats => beats.flatMap(b => b.notes.filter(n => n.i).slice(0, 1)); assert.ok(lead(inside).length < 0.6 * lead(outside).length); assert.ok(mean(lead(inside), n => n.i) > mean(lead(outside), n => n.i) + 1)
  for (let p = 0; p < 30; p++) assert.ok(inside[p * PHRASE].notes.some(n => n.i === 0), 'no drone')
})
test('during a jump all strings are silent, and the phrase goes on after it', () => {
  const all = play(4, i => ({ air: i > 20 && i < 26 })); assert.ok(all.filter(b => b.i > 20 && b.i < 26).every(b => !b.notes.length && !b.clap)); const plain = play(4); assert.equal(tune(all).at(-1).beat, tune(plain).at(-1).beat)
})
test('the places share the four modes, never two neighbours the same: five notes within an octave, all of them close to the strings as they are strung', () => {
  assert.deepEqual([...new Set(SCENES.map(s => s.tune))].sort(), Object.keys(MODES).sort()); SCENES.forEach((s, i) => assert.ok(!i || s.tune !== SCENES[i - 1].tune, `${s.id} sounds like the place before it`))
  for (const { id, tune: mode } of SCENES) {
    assert.ok(MODES[mode], id); assert.equal(MODES[mode].length, 5); assert.equal(MODES[mode][0], 1); MODES[mode].forEach((f, i, all) => assert.ok(i === 0 || f > all[i - 1] * 1.05 && f < 2))
    for (let i = 0; i < STRINGS; i++) { assert.ok(Math.abs(tuned(mode, i)) < 250); assert.ok(Math.abs(MODES.bac[i % 5] * 2 ** (tuned(mode, i) / 1200) - MODES[mode][i % 5]) < 1e-9) }
  }
  assert.ok(Array.from({ length: STRINGS }, (_, i) => tuned('bac', i)).every(c => c === 0))
})
