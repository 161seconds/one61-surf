import test from 'node:test'
import assert from 'node:assert/strict'
import { challenge, climb, passed, praise, reward, story, verdict, versus, viewed, wages } from '../src/hud.js'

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
test('changing the view says at once which way is up, for keys and for a thumb', () => {
  assert.equal(viewed(true, false), 'Nhìn từ trước: → leo lên, ← lao xuống'); assert.equal(viewed(false, false), 'Nhìn từ sau: ← leo lên, → lao xuống')
  assert.equal(viewed(true, true), 'Nhìn từ trước: kéo phải leo lên, kéo trái lao xuống'); assert.equal(viewed(false, true), 'Nhìn từ sau: kéo trái leo lên, kéo phải lao xuống')
})
