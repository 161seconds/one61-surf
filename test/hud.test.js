import test from 'node:test'
import assert from 'node:assert/strict'
import { createGame } from '../src/game.js'
import { challenge, climb, createHints, passed, praise, reward, story, verdict, versus, viewed, wages } from '../src/hud.js'
import { SCENES } from '../src/scenes.js'

test('praise names the trick in plain words', () => {
  assert.equal(praise({ type: 'turn' }), 'Quẹo trên mép sóng')
  assert.equal(praise({ type: 'tube', seconds: 2.34 }), 'Trong ống 2,3 giây')
  assert.equal(praise({ type: 'air', spins: 2, seconds: 1 }), 'Xoay 720 độ')
  assert.equal(praise({ type: 'air', spins: 0, seconds: 0.8 }), 'Bay 0,8 giây')
  assert.equal(praise({ type: 'fall' }), undefined)
})
test('the result tells the ride, then how to avoid that fall next time', () => {
  const run = { distance: 1234.4, seconds: 61.6, longestTube: 0 }, tube = { ...run, longestTube: 4.12 }
  assert.equal(story({ ...tube, cause: 'swallowed' }), 'Lướt 1.234 m trong 62 giây, ở trong ống lâu nhất 4,1 giây. Tăng tốc sớm hơn để kịp ra khỏi ống.')
  assert.equal(story({ ...run, cause: 'swallowed' }), 'Lướt 1.234 m trong 62 giây. Quay lên triền sóng trước khi bọt trắng đuổi kịp.')
  assert.equal(story({ ...run, cause: 'crooked' }), 'Lướt 1.234 m trong 62 giây. Thôi xoay trước khi chạm nước, ván sẽ tự thẳng lại.')
  assert.equal(story({ ...run, cause: 'lost' }), 'Lướt 1.234 m trong 62 giây. Lao xuống sớm hơn để không trượt qua lưng sóng.')
})
test('the result says what the ride brought home, or how to earn', () => {
  assert.equal(wages(12, 1149), '+12 xu sò, giờ có 1.149'); assert.equal(wages(12, 1149, 5), '+12 xu sò, 5 xu nhặt trên sóng, giờ có 1.149'); assert.equal(wages(0, 149), 'Chưa được xu nào. Quẹo, chui ống hay bay mới ra xu.')
})
test('a job that is done says so and names its reward', () => { assert.equal(reward({ type: 'task', text: 'Quẹo 3 lần trên mép sóng', pay: 5 }), 'Xong: Quẹo 3 lần trên mép sóng, +5 xu') })
test('how one stands against the ghost, or against the one who sent the challenge', () => {
  assert.equal(versus(123.4), 'Hơn bóng 120'); assert.equal(versus(-2345), 'Kém bóng 2.350'); assert.equal(versus(3), 'Ngang bóng'); assert.equal(versus(-4.9), 'Ngang bóng')
  assert.equal(versus(77, true), 'Hơn người thách 80'); assert.equal(versus(-77, true), 'Kém người thách 80')
})
test('a challenge says what there is to beat, and how it went', () => {
  assert.equal(challenge({ name: 'Vịnh Hạ Long', dare: { score: 2171 } }), 'Có người thách vượt 2.171 điểm trên đúng con sóng này, ở Vịnh Hạ Long.')
  assert.equal(verdict(1200), 'Thắng rồi, hơn người thách 1.200 điểm'); assert.equal(verdict(0), 'Hoà, bằng điểm người thách'); assert.equal(verdict(-34), 'Còn thiếu 34 điểm để thắng')
  assert.equal(passed({ dared: true }), 'Vượt điểm người thách rồi'); assert.equal(passed({ dared: false }), 'Vượt bóng rồi, đây là lượt hay nhất ở đây')
})
test('from the front the hint turns the arrows round, the way the keys are', () => {
  assert.equal(climb(false), 'Giữ ← để leo lên triền sóng, → để lao xuống'); assert.equal(climb(true), 'Giữ → để leo lên triền sóng, ← để lao xuống')
})
test('changing the view says at once which way is up', () => {
  assert.equal(viewed(true), 'Nhìn từ trước: → leo lên, ← lao xuống'); assert.equal(viewed(false), 'Nhìn từ sau: ← leo lên, → lao xuống')
})

// The hints: what a beginner is told, one thing at a time.
const CALM = { state: 'ride', shells: 0, covered: false, air: false, trick: false, spin: 0, combo: 1 }, REST = { steer: 0, pump: 0, stall: 0, jump: 0 }
// Lets time pass, with the ride and the keys as given; returns what is said by then.
function pass(hints, seconds, ride = {}, keys = {}) { let now; for (let t = 0; t < seconds - 1e-9; t += 0.05) now = hints.update({ ...CALM, ...ride }, { ...REST, ...keys }, 0.05); return now }
const hintsFor = practice => { const hints = createHints(); hints.start(practice); return hints }
const DEEDS = [[{}, { steer: -1 }], [{ shells: 1 }, {}], [{ covered: true }, { stall: 1 }], [{}, { pump: 1 }], [{ air: true, trick: true }, { jump: 1 }], [{ air: true, trick: true, spin: 2.5 }, { steer: 1 }]]
const lit = now => now?.hint.press(CALM)

test('a practice ride asks for one thing at a time, waits until it is done, says so and goes on', () => {
  const hints = hintsFor(true), asked = []
  for (const deed of DEEDS) {
    const now = pass(hints, 60); asked.push(lit(now)); assert.ok(!now.done && !hints.passed); const told = pass(hints, 0.05, ...deed)
    assert.ok(told.done && told.news && told.hint === now.hint, `no word about ${lit(now)}`); assert.ok(!pass(hints, 0.05).news, 'praised twice')
  }
  assert.deepEqual(asked, ['left right', 'left right', 'stall', 'pump', 'jump', 'jump']); assert.ok(!hints.passed, 'no time to read the end'); pass(hints, 5); assert.ok(hints.passed)
})
test('on a practice ride only what was asked for counts', () => {
  const hints = hintsFor(true); pass(hints, 0.5, { shells: 3, covered: true, air: true, trick: true, spin: 3 }, { steer: 1, pump: 1, stall: 1, jump: 1 })
  assert.equal(pass(hints, 3).hint.text({}, false), climb(false)); pass(hints, 0.05, ...DEEDS[4]); assert.equal(pass(hints, 3).hint.text({}, false), climb(false), 'a jump was taken for a climb')
})
test('a real ride never mentions what the player does anyway, and is in no hurry with the rest', () => {
  const hints = hintsFor(false); for (const i of [0, 1, 3, 4, 5]) pass(hints, 0.05, ...DEEDS[i])
  assert.equal(pass(hints, 5), null); assert.equal(lit(pass(hints, 5)), 'stall'); assert.ok(!hints.passed)
  pass(hints, 0.05, ...DEEDS[2]); assert.equal(pass(hints, 9).hint.text(), 'Đổi chiêu liên tục để nhân điểm', 'asked for what was done long ago')
})
test('inside the tube only the way out of it is mentioned, and after a fall nothing', () => {
  for (const practice of [true, false]) {
    const hints = hintsFor(practice); for (const deed of DEEDS.slice(0, 2)) { pass(hints, 9); pass(hints, 0.05, ...deed) }
    assert.equal(lit(pass(hints, 9)), 'stall'); pass(hints, 0.05, ...DEEDS[2]); assert.equal(lit(pass(hints, 2, { covered: true })), 'pump'); assert.equal(pass(hints, 0.05, { state: 'fall' }), null)
    pass(hints, 0.05, ...DEEDS[3]); assert.equal(pass(hints, 9, { covered: true }), null); assert.equal(lit(pass(hints, 0.05)), 'jump')
  }
})
test('a skipped practice ride leaves the rest of the hints to the real one, and a new one begins at the beginning', () => {
  const hints = hintsFor(true); for (const deed of DEEDS.slice(0, 2)) { pass(hints, 9); pass(hints, 0.05, ...deed) }
  hints.start(false); assert.equal(pass(hints, 5), null); assert.equal(lit(pass(hints, 5)), 'stall'); hints.start(true); assert.equal(pass(hints, 9).hint.text({}, false), climb(false))
})
test('whoever presses what lights up gets through the practice ride, at every place', () => {
  for (const place of SCENES) {
    const g = createGame({ store: { get: () => null, set() {} }, place }), hints = createHints(), DT = 1 / 60; g.start('ride', true); hints.start(true); let t = 0, on = '', since = 0, keys = REST, news = 0
    for (; t < 180 && !hints.passed; t += DT) {
      g.update(keys, DT); const now = hints.update(g.ride, keys, DT), press = now && !now.done ? now.hint.press(g.ride) : ''; if (now?.news) news++
      if (press !== on) { on = press; since = t }
      const held = t - since - (g.ride.air ? 0.2 : 1.5)          // takes a moment to read the line, less to follow a light in the air
      keys = held < 0 || !on ? REST : on === 'left right' ? { ...REST, steer: g.ride.air || Math.floor(held / 0.8) % 2 ? 1 : -1 } : { ...REST, [on]: on === 'jump' ? +(held % 1.6 < 0.1) : 1 }
    }
    assert.ok(hints.passed && news === 6, `${place.id}: ${news} of 6 steps after ${t.toFixed(0)} s, now ${on}`)
  }
})
