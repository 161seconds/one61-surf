import test from 'node:test'
import assert from 'node:assert/strict'
import { climb, praise, story, viewed, wages } from '../src/hud.js'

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
  assert.equal(wages(12, 1149), '+12 xu sò, giờ có 1.149'); assert.equal(wages(0, 149), 'Chưa được xu nào. Quẹo, chui ống hay bay mới ra xu.')
})
test('from the front the hint turns the arrows round, the way the keys are', () => {
  assert.equal(climb(false), 'Giữ ← để leo lên triền sóng, → để lao xuống'); assert.equal(climb(true), 'Giữ → để leo lên triền sóng, ← để lao xuống')
})
test('changing the view says at once which way is up, for keys and for a thumb', () => {
  assert.equal(viewed(true, false), 'Nhìn từ trước: → leo lên, ← lao xuống'); assert.equal(viewed(false, false), 'Nhìn từ sau: ← leo lên, → lao xuống')
  assert.equal(viewed(true, true), 'Nhìn từ trước: kéo phải leo lên, kéo trái lao xuống'); assert.equal(viewed(false, true), 'Nhìn từ sau: kéo trái leo lên, kéo phải lao xuống')
})
