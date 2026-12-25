// Three small jobs for every ride, each with a reward. What is done pays at once and makes room for another one on the next ride.
export const PAY = [5, 10, 20]

const sum = (a, b) => a + b, count = type => [sum, e => +(e.type === type)]
// What a job counts: how two findings are put together, and what one event, or the rider at that moment, is worth.
const KINDS = {
  turns: count('turn'), tubes: count('tube'), airs: count('air'), shells: count('shell'), high: [sum, e => +!!e.high], points: [sum, e => e.points ?? 0],
  tube: [Math.max, (e, r) => r.tubeT], speed: [Math.max, (e, r) => r.speed * 3.6], hang: [Math.max, e => e.type === 'air' ? e.seconds : 0],
  spins: [Math.max, e => e.spins ?? 0], row: [Math.max, e => e.row ?? 0], combo: [Math.max, e => e.combo ?? 0],
}
// sea: some only count on a sea like this, and that takes the seabed panel.
const job = (id, text, kind, want, sea) => ({ id, text, kind, want, sea })
export const TASKS = [
  [
    job('nhat-5', 'Nhặt 5 vỏ sò', 'shells', 5),
    job('queo-3', 'Quẹo 3 lần trên mép sóng', 'turns', 3),
    job('nhay-1', 'Bật nhảy rồi đáp gọn', 'airs', 1),
    job('ong-1', 'Chui vào ống một lần', 'tubes', 1),
    job('noi-2', 'Nối hai chiêu khác nhau', 'combo', 2),
    job('nhat-20', 'Nhặt 20 vỏ sò', 'shells', 20),
  ], [
    job('ong-3s', 'Ở trong ống 3 giây', 'tube', 3),
    job('xoay-1', 'Xoay trọn một vòng rồi đáp', 'spins', 1),
    job('nhan-3', 'Nối chiêu lên ×3', 'combo', 3),
    job('lien-5', 'Nhặt 5 vỏ sò liền một mạch', 'row', 5),
    job('bay-lau', 'Bay lâu 1,5 giây', 'hang', 1.5),
    job('nhanh-70', 'Lướt nhanh tới 70 km/h', 'speed', 70),
    job('tren-dau', 'Nhặt vỏ sò treo trên đầu sóng', 'high', 1),
  ], [
    job('cao-5', 'Nặn Sóng ngoài khơi lên 5 m, rồi xoay một vòng', 'spins', 1, s => s.swell > 4.94),
    job('nhan-5', 'Nối chiêu lên ×5', 'combo', 5),
    job('doc-22', 'Nặn Đáy dốc lên 22%, rồi ở trong ống 4 giây', 'tube', 4, s => s.slope > 0.214),
    job('xoay-2', 'Xoay hai vòng trong một cú bay', 'spins', 2),
    job('thoai-8', 'Nặn Đáy dốc xuống 8%, rồi quẹo 8 lần', 'turns', 8, s => s.slope < 0.086),
    job('ong-6s', 'Ở trong ống 6 giây', 'tube', 6),
    job('huong-62', 'Nặn Hướng sóng lên 62°, rồi bay 3 lần', 'airs', 3, s => s.angle > 61.4),
    job('diem-8000', 'Kiếm 8.000 điểm từ chiêu', 'points', 8000),
  ],
]

const NOTHING = {}
export function createTasks(locker) {
  let list = [], paid = 0
  // The save names one job of each kind; without a name it is the first.
  const next = () => TASKS.map(pool => pool.find(t => locker.tasks.includes(t.id)) ?? pool[0])
  const tasks = {
    get list() { return list }, get paid() { return paid },
    begin() { paid = 0; list = next().map((t, i) => ({ ...t, pay: PAY[i], have: 0, done: false })) },
    // Counts what happened and hands over the news of whatever is done now.
    update(r, events, sea) {
      const news = []
      list.forEach((t, i) => {
        if (t.done || t.sea && !t.sea(sea)) return
        const [put, worth] = KINDS[t.kind]; for (const e of [NOTHING, ...events]) t.have = put(t.have, worth(e, r))
        if (t.have < t.want) return
        const pool = TASKS[i], ids = next().map(t => t.id); ids[i] = pool[(pool.findIndex(o => o.id === t.id) + 1) % pool.length].id
        t.done = true; paid += t.pay; locker.settle(t.pay, ids); news.push({ type: 'task', text: t.text, pay: t.pay })
      })
      return news
    },
  }
  tasks.begin()
  return tasks
}
