// Everything written on top of the picture.
const $ = id => document.getElementById(id)
const number = new Intl.NumberFormat('vi-VN'), tenth = new Intl.NumberFormat('vi-VN', { minimumFractionDigits: 1, maximumFractionDigits: 1 })
const FALLS = { swallowed: 'Sóng nuốt rồi', crooked: 'Đáp lệch ván', lost: 'Tuột khỏi sóng' }
const TIPS = { swallowed: 'Quay lên triền sóng trước khi bọt trắng đuổi kịp.', crooked: 'Thôi xoay trước khi chạm nước, ván sẽ tự thẳng lại.', lost: 'Lao xuống sớm hơn để không trượt qua lưng sóng.' }
export const praise = e => ({
  turn: () => 'Quẹo trên mép sóng',
  tube: () => `Trong ống ${tenth.format(e.seconds)} giây`,
  air: () => e.spins ? `Xoay ${360 * e.spins} độ` : `Bay ${tenth.format(e.seconds)} giây`,
})[e.type]?.()
export function story({ distance, seconds, longestTube, cause }) {
  const run = `Lướt ${number.format(Math.round(distance))} m trong ${number.format(Math.round(seconds))} giây`, tube = longestTube > 0.5
  return `${run}${tube ? `, ở trong ống lâu nhất ${tenth.format(longestTube)} giây` : ''}. ${tube && cause === 'swallowed' ? 'Tăng tốc sớm hơn để kịp ra khỏi ống.' : TIPS[cause]}`
}

// Hints for a first ride: each stays until the player has done what it says.
const HINTS = [
  { text: 'Giữ ← để leo lên triền sóng, → để lao xuống', done: k => k.steer, after: 1 },
  { text: 'Giữ ↓ hãm lại, chờ sóng cuộn qua đầu rồi trốn trong ống', done: (k, r) => r.covered, after: 7 },
  { text: 'Sát mép sóng, bấm Space để bật nhảy', done: (k, r) => r.air && r.trick, after: 7 },
  { text: 'Đang bay, bấm ← hoặc → để xoay, thả ra trước khi chạm nước', done: (k, r) => Math.abs(r.spin) > 2, after: 7 },
  { text: 'Đổi chiêu liên tục để nhân điểm', done: (k, r) => r.combo > 1, after: 7 },
]
const TOUCH = ['Kéo ngang để leo lên hay lao xuống triền sóng', 'Kéo xuống để hãm lại, chờ sóng cuộn qua đầu', 'Sát mép sóng, chạm nhẹ để bật nhảy', 'Đang bay, kéo ngang để xoay, nhấc tay trước khi chạm nước', 'Đổi chiêu liên tục để nhân điểm']

export function createHud() {
  const el = Object.fromEntries(['load', 'score', 'combo', 'speed', 'toast', 'hint', 'result'].map(id => [id, $(id)])), bar = el.combo.firstElementChild, name = document.createTextNode(''), touch = matchMedia('(pointer: coarse)').matches
  el.combo.prepend(name)
  const text = (node, value) => { if (node.textContent !== value) node.textContent = value }
  let shown = 0, step = 0, wait = 0; const learnt = new Set()
  return {
    mode(m) { document.body.dataset.mode = m },
    loading(share) { el.load.dataset.share = ` ${Math.round(share * 100)}%` },
    failed(message) { el.load.dataset.share = ''; text(el.load, message) },
    ready() { document.body.toggleAttribute('data-ready', true) },
    start() { shown = 0; wait = 0; el.toast.className = '' },
    update(r, keys, dt) {
      shown += (r.score - shown) * Math.min(1, dt * 9); text(el.score, number.format(Math.round(shown)))
      text(el.speed, `${Math.round(r.speed * 3.6)} km/h`)
      el.combo.hidden = r.combo < 2; if (r.combo > 1) { if (name.data !== `×${r.combo}`) name.data = `×${r.combo}`; bar.style.transform = `scaleX(${Math.max(0, r.comboT / 4.5).toFixed(3)})` }
      HINTS.forEach((h, i) => { if (h.done(keys, r)) learnt.add(i) })
      wait += dt; while (learnt.has(step)) { step++; wait = 0 }
      const show = step < HINTS.length && wait > HINTS[step].after && r.state === 'ride' && !r.covered
      el.hint.classList.toggle('on', show); if (show) text(el.hint, touch ? TOUCH[step] : HINTS[step].text)
    },
    cheer(e) {
      const words = praise(e); if (!words) return
      el.toast.className = ''; void el.toast.offsetWidth                         // restarts the animation
      const points = document.createElement('b'); points.textContent = `+${number.format(e.points)}`; el.toast.replaceChildren(words, points); el.toast.className = 'on'
    },
    over(result, best) {
      const [h, points, record, tale] = el.result.children
      text(h, FALLS[result.cause] ?? 'Ngã rồi'); text(points, number.format(result.score)); text(record, result.record ? 'Kỷ lục mới' : `Cao nhất ${number.format(best)}`); record.classList.toggle('record', result.record); text(tale, story(result))
    },
  }
}
