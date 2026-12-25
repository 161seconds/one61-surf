// What the player keeps between visits: shell coins, the boards and clothes they bought, what they wear, the camera they like.
import { SHELVES, find } from './gear.js'

export const RATE = 100                                            // points from tricks that make one coin

const record = v => v && typeof v === 'object' && !Array.isArray(v) ? v : {}
// A save may be damaged or come from a later version of the game: what cannot be right is dropped, what is only unknown stays.
function mend(raw) {
  const { coins, owned, wear, front } = record(raw)
  return {
    coins: Number.isSafeInteger(coins) && coins > 0 ? coins : 0,
    owned: Array.isArray(owned) ? [...new Set(owned.filter(id => typeof id === 'string'))] : [],
    wear: Object.fromEntries(Object.entries(record(wear)).filter(([, id]) => typeof id === 'string')),
    front: front === true,
  }
}

// store: { get(), set(value) } holds one string; it may throw when the browser forbids it.
export function createLocker(store) {
  let now = mend()
  const read = () => { try { const raw = store.get(); if (raw) now = mend(JSON.parse(raw)) } catch {} return now }
  // Reads again before every change, so a second window with the game does not undo what this one did.
  const change = f => { now = { ...read(), ...f(now) }; try { store.set(JSON.stringify(now)) } catch {} }
  const has = (kind, id) => { const a = find(kind, id); return !!a && (a.price === 0 || now.owned.includes(id)) }
  read()

  return {
    has,
    get coins() { return now.coins },
    get wearing() { return Object.fromEntries(Object.keys(SHELVES).map(kind => [kind, has(kind, now.wear[kind]) ? find(kind, now.wear[kind]) : SHELVES[kind][0]])) },
    get front() { return now.front }, set front(on) { change(() => ({ front: !!on })) },
    earn(points) {
      const coins = Number.isFinite(points) ? Math.max(0, Math.floor(points / RATE)) : 0
      if (coins) change(old => ({ coins: old.coins + coins }))
      return coins
    },
    buy(kind, id) {
      const a = find(kind, id); read()
      if (!a || has(kind, id) || now.coins < a.price) return false
      change(old => ({ coins: old.coins - a.price, owned: [...old.owned, id], wear: { ...old.wear, [kind]: id } }))
      return true
    },
    wear(kind, id) {
      if (!has(kind, id)) return false
      change(old => ({ wear: { ...old.wear, [kind]: id } }))
      return true
    },
  }
}
