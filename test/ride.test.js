import test from 'node:test'
import assert from 'node:assert/strict'
import { makeSwell } from '../src/wave.js'
import { newRide, step } from '../src/ride.js'
import { pilot } from '../src/pilot.js'

const DT = 1 / 120, IDLE = { steer: 0, pump: 0, stall: 0, jump: 0 }
const wave = makeSwell()
// Runs a ride with input(t, ride) deciding the controls; stops early when the rider falls.
function play(seconds, input = () => ({}), { w = wave, watch } = {}) {
  const r = newRide(w), seen = []
  for (let t = 0; t < seconds && r.state === 'ride'; t += DT) {
    step(r, { ...IDLE, ...input(t, r) }, DT)
    seen.push(...r.events); watch?.(r, t)
  }
  return { r, seen }
}

test('hands off the keys, the rider cruises for a whole minute', () => {
  const { r } = play(60)
  assert.equal(r.state, 'ride', r.cause)
  assert.ok(r.distance > 600, `only travelled ${r.distance.toFixed(0)} m`)
})

test('left climbs the face and right drops down it', () => {
  const height = steer => play(1.2, t => ({ steer: t > 0.4 ? steer : 0 })).r.height
  assert.ok(height(-1) > height(0) + 0.15, `${height(-1)} vs ${height(0)}`)
  assert.ok(height(1) < height(0) - 0.08, `${height(1)} vs ${height(0)}`)
})

test('holding left draws long S-turns: up to the lip, then well back down the face', () => {
  let low = 1
  const { r, seen } = play(12, () => ({ steer: -1 }), { watch: (r, t) => { if (t > 3) low = Math.min(low, r.height) } })
  assert.equal(r.state, 'ride', r.cause)
  const turns = seen.filter(e => e.type === 'turn').length
  assert.ok(turns >= 4 && turns <= 10, `turns: ${turns}`)
  assert.ok(low < 0.62, `never came lower than ${low.toFixed(2)}`)
})

test('pointing up the wall inside the tube does not glue the rider to it', () => {
  let stuck = 0, longest = 0
  play(14, (t, r) => r.ahead > -1 ? { stall: 1 } : { steer: -1 }, { watch: r => {
    stuck = r.covered && !r.air && r.ny < 0.25 ? stuck + DT : 0
    longest = Math.max(longest, stuck)
  } })
  assert.ok(longest < 0.4, `rider hung on a vertical wall for ${longest.toFixed(2)} s`)
})

test('stalling lets the tube catch up within six seconds, and time under the lip counts', () => {
  let first = Infinity, longest = 0
  const { seen } = play(12, (t, r) => ({ stall: +(t > 2 && r.ahead > -4), pump: +(t > 2 && r.ahead < -5) }), { watch: (r, t) => {
    if (r.covered) first = Math.min(first, t)
    longest = Math.max(longest, r.tubeT)
  } })
  assert.ok(first < 8, `covered after ${first.toFixed(1)} s`)
  assert.ok(longest > 1, `longest tube ${longest.toFixed(2)} s`)
})

test('pumping out of the tube pays for the time spent inside', () => {
  const { r, seen } = play(20, (t, r) => ({ stall: +(!r.longestTube && r.ahead > -4), pump: +(r.tubeT > 0.6 || r.longestTube > 0) }))
  const tube = seen.find(e => e.type === 'tube')
  assert.ok(tube, 'never came out'); assert.ok(tube.seconds > 0.5 && tube.points > 100)
  assert.equal(r.state, 'ride', r.cause)
})

test('stalling forever ends under the white water', () => {
  const { r } = play(25, () => ({ stall: 1 }))
  assert.equal(r.state, 'fall')
  assert.equal(r.cause, 'swallowed')
})

test('a jump leaves the water, comes back down and the ride goes on', () => {
  let air = 0
  const { r } = play(6, t => ({ jump: t > 2 && t < 2.05 ? 1 : 0 }), { watch: r => { if (r.air) air += DT } })
  assert.ok(air > 0.3 && air < 2.5, `airtime ${air.toFixed(2)} s`)
  assert.equal(r.state, 'ride', r.cause)
})

// Climb, jump at the top, then spin until the board has turned by `turns`.
const spinning = turns => (t, r) => {
  if (r.t < 1.6) return { steer: r.t > 0.8 ? -1 : 0 }
  if (!r.air && !r.jumped) { r.jumped = 1; return { jump: 1 } }
  return { steer: r.air && Math.abs(r.spin) < turns * 2 * Math.PI ? -1 : 0, holdSpin: 1 }
}

test('landing a full spin scores more than a plain jump', () => {
  const score = turns => { const { r, seen } = play(5, spinning(turns)); assert.equal(r.state, 'ride', r.cause); return seen.find(e => e.type === 'air') }
  const plain = score(0), full = score(0.8)
  assert.equal(plain.spins, 0); assert.equal(full.spins, 1)
  assert.ok(full.points > plain.points + 200)
})

// Holds left to climb the whole time and jumps at `at`; `air` decides the arrow while flying.
const hop = (at, air = () => -1) => play(at + 4, (t, r) => ({ steer: r.air && r.trick ? air(r) : -1, jump: +(t >= at && t < at + 0.05) }))

test('the arrow that climbed to the lip does not spin the board, however late the jump', () => {
  for (let at = 0.6; at < 9; at += 0.3) {
    const { r, seen } = hop(at), air = seen.find(e => e.type === 'air')
    assert.equal(r.state, 'ride', `jump at ${at.toFixed(1)} s: ${r.cause}`)
    assert.equal(air?.spins ?? 0, 0, `jump at ${at.toFixed(1)} s spun`)
  }
})

test('letting go and pressing an arrow again in the air spins the board', () => {
  const { r, seen } = hop(1.6, r => r.airT < 0.05 || Math.abs(r.spin) > 5 ? 0 : -1)
  assert.equal(r.state, 'ride', r.cause); assert.equal(seen.find(e => e.type === 'air').spins, 1)
})

test('chaining different moves raises the multiplier, and it runs out when nothing happens', () => {
  let best = 1
  const { r } = play(20, (t, r) => t < 10 ? { steer: -1, jump: +(t % 2 < 0.05 && !r.air) } : {}, { watch: r => { best = Math.max(best, r.combo) } })
  assert.ok(best >= 3, `best combo ${best}`)
  assert.equal(r.state, 'ride', r.cause); assert.equal(r.combo, 1)
})

test('the same move over and over pays less each time and never raises the multiplier', () => {
  const turns = play(30, () => ({ steer: -1 })).seen.filter(e => e.type === 'turn')
  assert.ok(turns.length > 8, `turns: ${turns.length}`)
  assert.ok(turns.every(e => e.combo === 1), turns.map(e => e.combo).join(' '))
  assert.ok(turns[1].points < turns[0].points && turns[6].points < turns[0].points / 3, turns.map(e => e.points).join(' '))
})

test('riding with variety beats leaning on one key', () => {
  const lazy = play(60, () => ({ steer: -1 })).r.score, lively = play(60, (t, r) => pilot(r)).r.score
  assert.ok(lively > 3 * lazy, `${lively.toFixed(0)} against ${lazy.toFixed(0)}`)
})

test('mashing random keys for two minutes never breaks the physics', () => {
  let seed = 11
  const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647
  for (let run = 0; run < 12; run++) {
    let keys = {}, next = 0
    play(120, t => {
      if (t > next) { next = t + 0.1 + rnd(); keys = { steer: Math.floor(rnd() * 3) - 1, pump: +(rnd() < 0.3), stall: +(rnd() < 0.3), jump: +(rnd() < 0.15) } }
      return keys
    }, { watch: r => {
      for (const k of ['x', 'y', 'z', 'vx', 'vy', 'vz', 'yaw', 'score']) assert.ok(Number.isFinite(r[k]), `${k} is ${r[k]} after ${r.t.toFixed(2)} s`)
      assert.ok(r.speed < 22.1, `speed ${r.speed.toFixed(1)} m/s`)
      assert.ok(r.gap > -0.05, `rider is ${r.gap} m under water`)
    } })
  }
})

test('every swell the wave lab offers can be ridden', () => {
  for (const swell of [3.2, 4.3, 5.4]) for (const slope of [0.06, 0.14, 0.26]) for (const angle of [50, 56, 62]) {
    const w = makeSwell({ swell, slope, angle }), { r } = play(30, undefined, { w })
    assert.equal(r.state, 'ride', `swell ${swell} slope ${slope} angle ${angle}: ${r.cause} at ${r.t.toFixed(1)} s`)
  }
})

// Boards differ in how fast they turn, how well they keep their speed and how fast they spin.
const LIVELY = { turn: 1.1, glide: 1.1, spin: 1.1 }
const ride = (board, seconds, input) => { const r = newRide(wave, { board }); for (let t = 0; t < seconds && r.state === 'ride'; t += DT) step(r, { ...IDLE, ...input(r) }, DT); return r }
test('a board that turns harder comes round sooner', () => {
  const yaw = board => ride(board, 0.9, r => ({ steer: r.t > 0.6 ? -1 : 0 })).yaw
  assert.ok(yaw(LIVELY) < yaw() - 0.03, `${yaw(LIVELY)} against ${yaw()}`)
})
test('a board that glides better carries more speed', () => {
  const GLIDER = { turn: 1, glide: 1.1, spin: 1 }
  const top = board => { let best = 0; ride(board, 6, r => { best = Math.max(best, r.speed); return { steer: r.t < 0.8 ? 0 : r.t < 2.2 ? -1 : r.t < 3.3 ? 1 : 0 } }); return best }
  assert.ok(top(GLIDER) > top() + 0.1, `down the face: ${top(GLIDER)} against ${top()}`)
  const lead = board => ride(board, 30, () => ({ pump: 1 })).ahead
  assert.ok(lead(GLIDER) > lead() + 1, `away from the white water: ${lead(GLIDER)} against ${lead()}`)
})
test('a board that spins faster turns further in the air', () => {
  const spin = board => { let last = 0; ride(board, 3, r => { if (r.air) last = r.spin; return { steer: r.air ? 1 : r.t > 0.8 && r.t < 1.6 ? -1 : 0, jump: +(r.t >= 1.6 && r.t < 1.65) } }); return Math.abs(last) }
  assert.ok(spin(LIVELY) > spin() * 1.04, `${spin(LIVELY)} against ${spin()}`)
})
test('points from tricks are counted apart from the distance', () => {
  const { r, seen } = play(30, (t, r) => pilot(r)), paid = seen.reduce((n, e) => n + (e.points ?? 0), 0)
  assert.ok(paid > 1000); assert.equal(r.tricks, paid); assert.ok(r.score > r.tricks)
  assert.equal(play(30).r.tricks, 0, 'gliding along earns none')
})
