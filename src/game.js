// What happens when: the title with the autopilot riding, the run, the fall, the result, the shop, the move to another place. No WebGL and no DOM in here.
import { makeSwell } from './wave.js'
import { newRide, retune, step } from './ride.js'
import { createLocker } from './locker.js'
import { pilot } from './pilot.js'
import { clamp } from './math.js'

const STEP = 1 / 120, SPLASH = 1.9, GLIDE = 0.45          // physics step, seconds of falling before the result, seconds for the sea to follow
export const RANGE = { swell: [3.2, 5.4], slope: [0.06, 0.26], angle: [50, 62] }

// store: { get(), set(value) } keeps the best score between visits; it may throw when the browser forbids it.
export function createGame({ store, locker = createLocker({ get: () => null, set() {} }) }) {
  const seas = new Map()                                    // the seabed of every place, the way the player left it
  let place = locker.wearing.scene, goal = { ...place.sea }, sea = { ...goal }, w = makeSwell(sea), best = 0
  try { const n = Number(store.get()); if (Number.isFinite(n) && n > 0) best = Math.round(n) } catch {}

  const game = {
    mode: 'title', ride: newRide(w), result: null,
    get place() { return place }, get w() { return w }, get sea() { return sea }, get goal() { return goal }, get best() { return best },
    // The sea glides to the new shape over the next second.
    reshape(change) {
      for (const k in RANGE) if (Number.isFinite(change[k])) goal = { ...goal, [k]: clamp(change[k], ...RANGE[k]) }
    },
    // Every way out of a ride pays the coins it earned and says how many: starting over, going home, into the shop.
    start(mode = 'ride') {
      const coins = game.cash()
      game.ride = newRide(w, { waveX: game.ride.waveX, board: locker.wearing.board }); game.mode = mode; game.result = null
      return coins
    },
    toTitle: () => game.start('title'), toShop: () => game.start('shop'),
    // The sea of the other place is there at once, and the ride begins afresh on it.
    move(next) {
      seas.set(place, goal); place = next; goal = seas.get(next) ?? { ...next.sea }; sea = { ...goal }; w = makeSwell(sea)
      return game.start(game.mode)
    },
    // Changes the points from tricks into coins, once; the autopilot's do not count.
    cash() { if (game.mode !== 'ride') return 0; const coins = locker.earn(game.ride.tricks); game.ride.tricks = 0; return coins },
    update(keys, dt) {
      const events = []
      if (Object.keys(RANGE).some(k => Math.abs(goal[k] - sea[k]) > 1e-4 * goal[k])) {
        const k = 1 - Math.exp(-dt / GLIDE); sea = { ...sea }
        for (const n in RANGE) sea[n] += (goal[n] - sea[n]) * k
        w = makeSwell(sea); events.push({ type: 'sea' })
        if (game.ride.state === 'ride') retune(game.ride, w); else game.ride.w = w
      }
      const { ride, mode } = game; if (mode === 'shop') return events            // the wave waits while the customer looks around
      const n = Math.max(1, Math.ceil(dt / STEP - 1e-6))
      for (let i = 0; i < n; i++) { step(ride, mode === 'title' ? pilot(ride) : keys, dt / n); events.push(...ride.events) }
      if (ride.state === 'fall') {
        if (mode === 'title') { game.toTitle(); events.push({ type: 'cut' }) }
        else if (mode === 'ride' && ride.fallT > SPLASH) finish()
      }
      return events
    },
  }
  function finish() {
    const r = game.ride, score = Math.round(r.score), record = score > best
    if (record) { best = score; try { store.set(String(score)) } catch {} }
    game.result = { score, record, coins: game.cash(), cause: r.cause, longestTube: r.longestTube, distance: r.distance, seconds: r.t - r.fallT }
    game.mode = 'over'
  }
  return game
}
