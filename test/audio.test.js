import test from 'node:test'
import assert from 'node:assert/strict'
import { SCALE, createAudio, mixFor, pluck } from '../src/audio.js'
import { BOARDS } from '../src/gear.js'
import { tuned } from '../src/music.js'

const RATE = 44100
// Pitch by looking for the shift at which the sound repeats itself best.
function pitch(x, guess) {
  const from = 4000, n = 6000; let best = 0, at = 0
  for (let lag = Math.floor(RATE / guess * 0.9); lag < RATE / guess * 1.1; lag++) { let s = 0; for (let i = 0; i < n; i++) s += x[from + i] * x[from + i + lag]; if (s > best) { best = s; at = lag } }
  return RATE / at
}
const power = (x, a, b) => { let s = 0; for (let i = a; i < b; i++) s += x[i] * x[i]; return Math.sqrt(s / (b - a)) }

test('a plucked string sounds at the pitch asked for', () => {
  for (const f of [147, 196, 294, 440, 587]) assert.ok(Math.abs(pitch(pluck(f, 1.5, RATE), f) / f - 1) < 0.012, `${f} Hz came out as ${pitch(pluck(f, 1.5, RATE), f).toFixed(1)}`)
})
test('it is loud at once, dies away and never clips', () => {
  for (const f of [147, 440, 784]) {
    const x = pluck(f, 2.5, RATE); assert.ok(x.every(v => Math.abs(v) <= 1))
    assert.ok(power(x, 0, 4000) > 0.08, 'too quiet'); assert.ok(power(x, 80000, 100000) < 0.12 * power(x, 0, 4000), 'rings too long')
    assert.ok(Math.abs(x[x.length - 1]) < 1e-3, 'ends with a click')
  }
})
test('a string sings for a while, like steel and not like a rubber band', () => {
  for (const [i, f] of SCALE.entries()) { const x = pluck(f, 2.4, RATE, i + 3); assert.ok(power(x, 0.5 * RATE, 0.6 * RATE) > 0.05 * power(x, 0, 0.1 * RATE), `${f} Hz is gone after half a second`) }
})
test('a string can be let ring on for a jump', () => {
  for (const rate of [44100, 48000]) {
    const held = pluck(440, 5, rate, 40, 40), usual = pluck(440, 5, rate), left = x => power(x, 2 * rate, 2.1 * rate) / power(x, 0, 0.1 * rate)
    assert.ok(left(held) > 0.05, `only ${left(held).toFixed(3)} after two seconds`); assert.ok(left(usual) < 0.5 * left(held))
  }
})
test('the sea is louder near the falling lip, the wind rises with speed, the tube closes in', () => {
  const ride = o => mixFor({ state: 'ride', ahead: 8, speed: 12, covered: false, air: false, ...o })
  assert.ok(ride({ ahead: 0 }).roar > ride({ ahead: 25 }).roar); assert.ok(ride({ speed: 19 }).wind > ride({ speed: 9 }).wind); assert.ok(ride({ covered: true }).tube > 0.5 && ride({}).tube === 0)
  assert.ok(ride({ air: true }).water < ride({}).water)
  for (const o of [{}, { ahead: -30 }, { ahead: 200 }, { speed: 0 }, { state: 'fall' }]) for (const v of Object.values(ride(o))) assert.ok(v >= 0 && v <= 1)
})
test('from the shop the sea is only a murmur: no wind in the ears, no water under the board', () => {
  const ride = { state: 'ride', ahead: 0, speed: 14, covered: true, air: false }, shore = mixFor(ride, true), sea = mixFor(ride)
  assert.ok(shore.roar > 0 && shore.roar < 0.6 * sea.roar); assert.ok(shore.wind < 0.3 * sea.wind); assert.equal(shore.water, 0); assert.equal(shore.tube, 0)
})
test('strings echo in the tube', () => {
  const ride = o => mixFor({ state: 'ride', ahead: 0, speed: 12, covered: false, air: false, ...o }); assert.ok(ride({ covered: true }).echo > 2 * ride({}).echo); assert.ok(ride({}).echo > 0.2)
})

// A sound card that only writes down what it is asked to play. Seconds go by when the test says so.
function silentCard() {
  const played = [], gains = [], param = (value = 0) => { const p = { value, set: [], setValueAtTime(v, t) { p.set.push([v, t]); return p }, linearRampToValueAtTime(v, t) { p.set.push([v, t]); return p }, exponentialRampToValueAtTime(v, t) { p.set.push([v, t]); return p }, setTargetAtTime(v, t) { p.value = v; p.set.push([v, t]); return p }, cancelScheduledValues() { return p } }; return p }
  const node = more => { const n = { to: [], connect(m) { n.to.push(m); return m }, disconnect() {}, ...more }; return n }
  const sounding = kind => { const s = node({ kind, detune: param(), frequency: param(), playbackRate: param(1), start(t = 0) { s.from = t; played.push(s) }, stop(t) { s.until = t } }); return s }
  const card = { sampleRate: 8000, currentTime: 0, state: 'running', destination: node(), resume() { card.state = 'running' }, suspend() { card.state = 'suspended' },
    createGain() { const g = node({ gain: param(1) }); gains.push(g); return g }, createStereoPanner: () => node({ pan: param() }), createDynamicsCompressor: () => node({ threshold: param(), ratio: param() }), createConvolver: () => node(),
    createBiquadFilter: () => node({ frequency: param(), Q: param() }), createOscillator: () => sounding('tone'), createBufferSource: () => sounding('buffer'),
    createBuffer(channels, length) { const data = Array.from({ length: channels }, () => new Float32Array(length)); return { length, duration: length / 8000, getChannelData: c => data[c], copyToChannel(x, c) { data[c].set(x) } } } }
  return { card, played }
}
// Plays so many seconds of a ride with what is true at second t.
function listen(seconds, mood = () => ({}), { ashore = false, tune = 'bac', seed, music = true, cut } = {}) {
  const { card, played } = silentCard(); globalThis.AudioContext = function () { return card }
  try {
    const audio = createAudio(seed); if (!music) audio.music = false; audio.wake(); const before = played.length, r = { state: 'ride', ahead: 5, speed: 12, combo: 3, covered: false, air: false, trick: false, tubeT: 0, yawRate: 0, height: 0.5 }
    for (let t = 0; t < seconds; t += 1 / 60) { card.currentTime = t; Object.assign(r, { covered: false, air: false, trick: false }, mood(t)); cut?.(audio, t); audio.update(r, 1 / 60, ashore, tune) }
    return played.slice(before).map(s => ({ kind: s.kind, from: s.from, until: s.until, size: s.buffer?.length, detune: s.detune.set, now: s }))
  } finally { delete globalThis.AudioContext }
}
const strings = heard => heard.filter(s => s.kind === 'buffer')
test('music goes on through a whole ride: notes are ordered in time, never too late, and each of them ends', () => {
  assert.notDeepEqual(strings(listen(10, undefined, { seed: 3 })).map(s => s.from), strings(listen(10, undefined, { seed: 123456789 })).map(s => s.from)); const heard = strings(listen(30)); assert.ok(heard.length > 30, `${heard.length} notes`); for (const s of heard) { assert.ok(s.from >= 0); assert.ok(s.until > s.from && s.until < s.from + 7) }
  const gaps = heard.slice(1).map((s, i) => s.from - heard[i].from); assert.ok(Math.max(...gaps) < 4, 'falls silent')
})
test('a jump lets one long note ring until the board comes down, and nothing else plays meanwhile', () => {
  const heard = strings(listen(12, t => ({ air: t > 6 && t < 7.8, trick: t > 6 && t < 7.8 }))), long = heard.filter(s => s.size > 4 * 8000); assert.equal(long.length, 1); assert.ok(Math.abs(long[0].from - 6) < 0.1); assert.ok(long[0].until > 7.8 && long[0].until < 9.5, `ends at ${long[0].until}`)
  assert.deepEqual(heard.filter(s => s !== long[0] && s.from > 6.2 && s.from < 7.8), []); assert.ok(heard.some(s => s.from > 7.9 && s.from < 11))
})
test('a bump on the face is no jump', () => { assert.equal(strings(listen(8, t => ({ air: t > 4 && t < 4.3 }))).filter(s => s.size > 4 * 8000).length, 0) })
test('the strings are pressed into the mode of the place', () => {
  const notes = tune => new Set(strings(listen(30, undefined, { tune })).map(s => Math.round(s.detune.at(-1)[0]))), may = tune => new Set(SCALE.map((_, i) => Math.round(tuned(tune, i)))); assert.deepEqual([...notes('bac')], [0])
  for (const tune of ['nam', 'oan', 'xuan']) { const heard = notes(tune); assert.ok(heard.size > 1, tune); for (const c of heard) assert.ok(may(tune).has(c), `${tune}: ${c}`) }
})
test('in the shop the music is calm, whatever the rider does out there', () => { const mood = () => ({ combo: 5, covered: true }); assert.ok(strings(listen(30, mood, { ashore: true })).length < 0.6 * strings(listen(30, () => ({ combo: 5 }))).length) })
test('muted means muted, and the music comes back with the sound', () => {
  const heard = strings(listen(20, undefined, { cut(audio, t) { if (Math.abs(t - 5) < 1e-6 || Math.abs(t - 12) < 1e-6) audio.toggle() } })); assert.deepEqual(heard.filter(s => s.from > 5.2 && s.from < 12), []); assert.ok(heard.some(s => s.from > 12))
})

// How far the way from a note to the loudspeaker is open, its own loudness left out.
const way = s => { let k = 1; for (let n = s.now.to[0].to[0]; n; n = n.to?.[0]) k *= n.gain?.value ?? 1; return k }
const when = heard => heard.map(s => s.from), once = (s, f) => (audio, t) => { if (Math.abs(t - s) < 1e-6) f(audio) }, clapper = heard => heard.filter(s => s.kind === 'tone' && s.until - s.from < 0.1)
test('the music can be turned off alone: what rings goes silent at once, nothing new is played, and it comes back when asked', () => {
  const cut = once(20, audio => { audio.music = false }), heard = listen(30, undefined, { cut }); assert.ok(strings(heard).some(s => s.until > 20.5), 'nothing was ringing'); assert.ok(clapper(heard).length)
  assert.deepEqual(when(heard).filter(t => t > 20.2), []); for (const s of [...strings(heard), ...clapper(heard)]) assert.equal(way(s), 0)
  const back = strings(listen(40, undefined, { cut(audio, t) { cut(audio, t); once(30, a => { a.music = true })(audio, t) } })).filter(s => s.from > 20.2); assert.ok(back[0].from >= 30 && back[0].from < 32, `back at ${back[0].from}`); for (const s of back) assert.ok(way(s) > 0)
})
test('music that was turned off on an earlier visit stays off from the first click on', () => { assert.deepEqual(when(listen(20, undefined, { music: false })), []); assert.deepEqual(when(listen(20, undefined, { music: false, ashore: true })), []) })
test('with the music off the sea and whatever answers the rider can still be heard', () => {
  for (const type of ['shell', 'tube', 'air', 'fall', 'task', 'buy', 'pod', 'turn', 'jump']) { const heard = listen(1, undefined, { music: false, cut: once(0, audio => audio.hit({ type, row: 2, spins: 1 })) }); assert.ok(heard.length, type); for (const s of heard) assert.ok(way(s) > 0, type) }
  listen(1, undefined, { music: false, cut: once(0.5, audio => { assert.equal(audio.on, true); assert.ok(audio.output.gain.value > 0) }) })
})
test('no note is held during a jump while the music is off, and one that is held already goes silent', () => {
  const mood = t => ({ air: t > 6 && t < 7.8, trick: t > 6 && t < 7.8 }), long = heard => strings(heard).filter(s => s.size > 4 * 8000); assert.deepEqual(when(long(listen(12, mood, { music: false }))), [])
  const [held, more] = long(listen(7.5, mood, { cut: once(7, audio => { audio.music = false }) })); assert.equal(more, undefined); assert.equal(way(held), 0)
})
test('the bronze drum booms when it lands, also with the music off, and no other board does', () => {
  for (const board of BOARDS) {
    const deep = listen(2, () => ({ board }), { music: false, cut: once(1, audio => audio.hit({ type: 'air', spins: 0 })) }).filter(s => s.kind === 'tone' && s.now.frequency.set.at(-1)[0] < 120)
    assert.equal(deep.length > 0, board.id === 'trong-dong', board.id); for (const s of deep) assert.ok(Math.abs(s.from - 1) < 0.02 && s.until > 1.8 && way(s) > 0)
  }
})
test('a shell caught during a jump is as loud as one caught on the face', () => {
  const shell = air => strings(listen(7.2, t => ({ air: air && t > 6, trick: air && t > 6 }), { cut: once(7, audio => audio.hit({ type: 'shell', row: 2 })) })).find(s => Math.abs(s.from - 7.01) < 1e-6); assert.ok(way(shell(false)) > 0); assert.equal(way(shell(true)), way(shell(false)))
})
