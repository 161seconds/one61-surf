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

// What the ride brought home.
export const wages = (coins, total, shells = 0) => coins ? `+${number.format(coins)} xu sò, ${shells ? `${number.format(shells)} xu nhặt trên sóng, ` : ''}giờ có ${number.format(total)}` : 'Chưa được xu nào. Quẹo, chui ống hay bay mới ra xu.'
// How one stands against the ghost, or against the one who sent the challenge.
export function versus(lead, dared) { const n = Math.round(Math.abs(lead) / 10) * 10, who = dared ? 'người thách' : 'bóng'; return n ? `${lead > 0 ? 'Hơn' : 'Kém'} ${who} ${number.format(n)}` : `Ngang ${who}` }
// The challenge that came with a link, and how it went.
export const challenge = ({ name, dare }) => `Có người thách vượt ${number.format(dare.score)} điểm trên đúng con sóng này, ở ${name}.`
export const verdict = by => by > 0 ? `Thắng rồi, hơn người thách ${number.format(by)} điểm` : by ? `Còn thiếu ${number.format(-by)} điểm để thắng` : 'Hoà, bằng điểm người thách'
export const passed = ({ dared }) => dared ? 'Vượt điểm người thách rồi' : 'Vượt bóng rồi, đây là lượt hay nhất ở đây'
export const reward = ({ text, pay }) => `Xong: ${text}, +${number.format(pay)} xu`
// Seen from the front the wave is on the other side of the picture, and the keys change places with it.
export const climb = front => front ? 'Giữ → để leo lên triền sóng, ← để lao xuống' : 'Giữ ← để leo lên triền sóng, → để lao xuống'
export const viewed = front => front ? 'Nhìn từ trước: → leo lên, ← lao xuống' : 'Nhìn từ sau: ← leo lên, → lao xuống'

// What a beginner is told, in this order: each stays until the player has done it. press: the buttons that do it, after: seconds of
// silence before it is said on a real ride, tube: worth saying under the lip too. A touch screen has buttons with names instead of keys.
const KEYS = { stall: '↓ hãm lại', pump: '↑ lấy đà', jump: 'Space để bật nhảy' }, BUTTONS = { stall: 'Hãm', pump: 'Lấy đà', jump: 'Nhảy' }, ARROWS = 'left right'
const HINTS = [
  { text: (names, front) => climb(front), press: () => ARROWS, done: k => k.steer, after: 1 },
  { text: () => 'Lượn lên xuống theo đường vỏ sò để nhặt xu', press: () => ARROWS, done: (k, r) => r.shells, after: 3 },
  { text: names => `Giữ ${names.stall}, chờ sóng cuộn qua đầu rồi trốn trong ống`, press: () => 'stall', done: (k, r) => r.covered, after: 7 },
  { text: names => `Giữ ${names.pump} để lao ra khỏi ống`, press: () => 'pump', done: k => k.pump, after: 1, tube: true },
  { text: names => `Sát mép sóng, bấm ${names.jump}`, press: () => 'jump', done: (k, r) => r.air && r.trick, after: 7 },
  { text: () => 'Nhảy rồi bấm ← hoặc → để xoay, thả ra trước khi chạm nước', press: r => r.air ? ARROWS : 'jump', done: (k, r) => Math.abs(r.spin) > 2, after: 7 },
  { text: () => 'Đổi chiêu liên tục để nhân điểm', press: () => '', done: (k, r) => r.combo > 1, after: 7 },
]
// A practice ride goes through all but the last of them, with so many seconds in between, and says goodbye.
const LESSON = HINTS.length - 1, PAUSE = 1.2, GOODBYE = { text: () => 'Xong bài tập, giờ lướt thật nhé!', press: () => '', tube: true }

// Which of them to show. On a practice ride each has to be done when it is asked for; on a real one nobody hears about what they do anyway.
export function createHints() {
  let step = 0, wait = 0, practice = false; const learnt = new Set()
  return {
    // The practice ride is over, and there was time to read so.
    get passed() { return practice && step === LESSON && wait > 3 },
    start(learning) { practice = learning; wait = 0; if (practice) { step = 0; learnt.clear() } },
    // { hint, n: which one it is, done: it has just been done, news: at this very moment }, or null when there is nothing to say.
    update(r, keys, dt) {
      const riding = r.state === 'ride'; let news = false; wait += dt
      if (!practice) { HINTS.forEach((h, i) => { if (h.done(keys, r)) learnt.add(i) }); while (learnt.has(step)) { step++; wait = 0 } }
      else if (riding && step < LESSON && wait > PAUSE && HINTS[step].done(keys, r)) { step++; wait = 0; news = true }
      if (!riding) return null
      if (practice && step && wait <= PAUSE) return { hint: HINTS[step - 1], n: step, done: true, news }
      const hint = practice && step === LESSON ? GOODBYE : HINTS[step]
      return hint && wait > (practice ? PAUSE : hint.after) && (!r.covered || hint.tube) ? { hint, n: step + 1, done: false, news } : null
    },
  }
}

// One line of the list of jobs, ticked off when it is done. Those that need another seabed are marked for style.css.
function line({ text, pay, done, sea }) {
  const li = document.createElement('li'), b = document.createElement('b'), sr = document.createElement('span'); li.classList.toggle('done', done); li.classList.toggle('sea', !!sea); b.textContent = ` +${number.format(pay)} xu`; sr.className = 'sr'; sr.textContent = done ? ' đã xong' : ''
  li.append(text, b, sr); return li
}

export function createHud() {
  const el = Object.fromEntries(['load', 'score', 'combo', 'speed', 'duel', 'caught', 'todo', 'toast', 'hint', 'thumbs', 'result', 'view', 'dare'].map(id => [id, $(id)])), bar = el.combo.firstElementChild, name = document.createTextNode(''), names = matchMedia('(pointer: coarse)').matches ? BUTTONS : KEYS
  el.combo.prepend(name)
  const text = (node, value) => { if (node.textContent !== value) node.textContent = value }
  let shown = 0, notice = 0, calm = 0; const hints = createHints()
  return {
    get passed() { return hints.passed },
    mode(m) { document.body.dataset.mode = m },
    // Which way the camera looks; the button offers the other one.
    front(on, news = false) { document.body.toggleAttribute('data-front', on); el.view.firstChild.data = on ? 'Nhìn từ sau ' : 'Nhìn từ trước '; if (news) this.say(viewed(on)) },
    purse(coins) { for (const node of document.querySelectorAll('.coins')) text(node, number.format(coins)) },
    // The title speaks of the challenge while there is one; broken: the link that brought it was no good.
    dared(place, broken = false) {
      document.body.toggleAttribute('data-dared', !!place); el.dare.hidden = !place && !broken; text(el.dare, place ? challenge(place) : 'Link thách đấu này bị hỏng hoặc bị cắt cụt. Xin bạn gửi lại nhé.')
      text($('go'), place ? 'Nhận lời' : 'Lướt'); $('decline').hidden = !place
    },
    // A short message where the hints stand.
    say(message) { text(el.hint, message); notice = 3 },
    loading(share) { el.load.dataset.share = ` ${Math.round(share * 100)}%` },
    failed(message) { el.load.dataset.share = ''; text(el.load, message) },
    ready() { document.body.toggleAttribute('data-ready', true) },
    // The jobs stand under the score for a while and then make way for the wave. learning: a practice ride, which has none.
    start(tasks, learning) { document.body.toggleAttribute('data-practice', learning); hints.start(learning); shown = 0; notice = 0; calm = 0; el.toast.className = ''; el.todo.replaceChildren(...tasks.map(line)); el.todo.className = 'tasks'; void el.todo.offsetWidth; el.todo.className = 'tasks on' },
    // lead: points ahead of the ghost, or null when there is nobody to race; dared: it is the one who sent the challenge. Tells when a step of a practice ride is done.
    update(r, keys, dt, lead = null, dared = false) {
      shown += (r.score - shown) * Math.min(1, dt * 9); text(el.score, number.format(Math.round(shown)))
      text(el.speed, `${Math.round(r.speed * 3.6)} km/h`); el.caught.hidden = !r.shells; if (r.shells) text(el.caught.lastElementChild, number.format(r.shells))
      calm -= dt; if (calm <= 0) { calm = 0.25; el.duel.hidden = lead === null; if (lead !== null) { text(el.duel, versus(lead, dared)); el.duel.classList.toggle('ahead', lead >= 5) } }
      el.combo.hidden = r.combo < 2; if (r.combo > 1) { if (name.data !== `×${r.combo}`) name.data = `×${r.combo}`; bar.style.transform = `scaleX(${Math.max(0, r.comboT / 4.5).toFixed(3)})` }
      const now = hints.update(r, keys, dt), { practice, front } = document.body.dataset, press = now && !now.done ? now.hint.press(r) : ''
      notice -= dt; el.hint.classList.toggle('on', !!now || notice > 0); el.hint.classList.toggle('done', !!now?.done && notice <= 0)
      if (now && notice <= 0) text(el.hint, (practice !== undefined && now.n <= LESSON ? `${now.n}/${LESSON}. ` : '') + now.hint.text(names, front !== undefined))
      for (const b of el.thumbs.children) b.classList.toggle('now', press.includes(b.value))
      return !!now?.news
    },
    cheer(e) {
      if (e.type === 'fall' && 'practice' in document.body.dataset) return this.say(TIPS[e.cause])
      if (e.type === 'task') return this.say(reward(e)); if (e.type === 'passed') return this.say(passed(e)); if (e.type === 'pod') return e.first && this.say('Cả đàn cá heo ra lướt cùng!')
      const words = praise(e); if (!words) return
      el.toast.className = ''; void el.toast.offsetWidth                         // restarts the animation
      const points = document.createElement('b'); points.textContent = `+${number.format(e.points)}`; el.toast.replaceChildren(words, points); el.toast.className = 'on'
    },
    over(result, best, coins) {
      const [h, points, record, pay, tale] = ['h2', '.points', '.best', '.wages', '.story'].map(s => el.result.querySelector(s))
      text(h, FALLS[result.cause] ?? 'Ngã rồi'); text(points, number.format(result.score)); text(record, result.by !== null ? verdict(result.by) : result.record ? 'Kỷ lục mới' : `Cao nhất ${number.format(best)}`); record.classList.toggle('record', result.by !== null ? result.by >= 0 : result.record); text(pay.lastElementChild, wages(result.coins, coins, result.shells)); text(tale, story(result)); el.result.querySelector('.tasks').replaceChildren(...result.tasks.map(line))
    },
  }
}
