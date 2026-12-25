// What the player keeps between visits: shell coins, what they bought, what they wear, where they surf, the jobs for the next ride, the camera they like, whether there is music.
import { EXTRAS, SHELVES, find } from './gear.js'

export const RATE = 100                                            // points from tricks that make one coin

const spot = id => find('extra', id)?.on                           // where on the body an extra goes
const record = v => v && typeof v === 'object' && !Array.isArray(v) ? v : {}, names = v => Array.isArray(v) ? [...new Set(v.filter(id => typeof id === 'string'))] : []
// A save may be damaged or come from a later version of the game: what cannot be right is dropped, what is only unknown stays.
function mend(raw) {
  const { coins, owned, wear, extras, tasks, front, music } = record(raw)
  return {
    coins: Number.isSafeInteger(coins) && coins > 0 ? coins : 0,
    owned: names(owned),
    wear: Object.fromEntries(Object.entries(record(wear)).filter(([, id]) => typeof id === 'string')),
    extras: names(extras),
    tasks: names(tasks),
    front: front === true,
    music: music !== false,
  }
}

// store: { get(), set(value) } holds one string; it may throw when the browser forbids it.
export function createLocker(store) {
  let now = mend()
  const read = () => { try { const raw = store.get(); if (raw) now = mend(JSON.parse(raw)) } catch {} return now }
  // Reads again before every change, so a second window with the game does not undo what this one did.
  const change = f => { now = { ...read(), ...f(now) }; try { store.set(JSON.stringify(now)) } catch {} }
  const has = (kind, id) => { const a = find(kind, id); return !!a && (a.price === 0 || now.owned.includes(id)) }
  const worn = kind => has(kind, now.wear[kind]) ? find(kind, now.wear[kind]) : SHELVES[kind][0]
  // One board, one outfit and one place at a time; extras go on next to each other, one in each place on the body.
  const put = (old, kind, id, on = true) => kind === 'extra' ? { extras: on ? [...old.extras.filter(e => e !== id && spot(e) !== spot(id)), id] : old.extras.filter(e => e !== id) } : { wear: { ...old.wear, [kind]: id } }
  read()

  return {
    has,
    get coins() { return now.coins },
    get wearing() {
      const mine = now.extras.filter(id => has('extra', id))           // of two in one place the one that was put on last
      return { board: worn('board'), outfit: worn('outfit'), scene: worn('scene'), extras: EXTRAS.filter(({ id, on }) => mine.findLast(e => spot(e) === on) === id) }
    },
    get tasks() { return now.tasks },
    // Pays for a job that is done and notes what comes after it.
    settle(coins, tasks) { change(old => ({ coins: old.coins + coins, tasks })) },
    get front() { return now.front }, set front(on) { change(() => ({ front: !!on })) },
    get music() { return now.music }, set music(on) { change(() => ({ music: !!on })) },
    // Points from tricks are changed into coins, shells caught on the wave are coins already.
    earn(points, shells = 0) {
      const coins = (Number.isFinite(points) ? Math.max(0, Math.floor(points / RATE)) : 0) + (Number.isSafeInteger(shells) && shells > 0 ? shells : 0)
      if (coins) change(old => ({ coins: old.coins + coins }))
      return coins
    },
    buy(kind, id) {
      const a = find(kind, id); read()
      if (!a || has(kind, id) || now.coins < a.price) return false
      change(old => ({ coins: old.coins - a.price, owned: [...old.owned, id], ...put(old, kind, id) }))
      return true
    },
    // on = false takes an extra off again.
    wear(kind, id, on) {
      if (!has(kind, id)) return false
      change(old => put(old, kind, id, on))
      return true
    },
  }
}
