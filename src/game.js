// What happens when: the title with the autopilot riding, the run, the fall, the result, the shop, the move to another place. No WebGL and no DOM in here.
import { makeSwell } from './wave.js'
import { newRide, retune, step } from './ride.js'
import { createGhosts, createTrace, points } from './ghost.js'
import { createLocker } from './locker.js'
import { createShells } from './shells.js'
import { createTasks } from './tasks.js'
import { pilot } from './pilot.js'
import { clamp } from './math.js'

const NOTHING = { get: () => null, set() {} }, STEP = 1 / 120, SPLASH = 1.9, GLIDE = 0.45          // physics step, seconds of falling before the result, seconds for the sea to follow
export const RANGE = { swell: [3.2, 5.4], slope: [0.06, 0.26], angle: [50, 62] }

// store: { get(), set(value) } keeps the best score between visits; it may throw when the browser forbids it.
// first: the place to open with, maybe the one of a challenge (dare.js).
export function createGame({ store, locker = createLocker(NOTHING), ghosts = createGhosts(NOTHING), place: first = locker.wearing.scene }) {
  const seas = new Map(), shells = createShells(), tasks = createTasks(locker)          // seas: the seabed of every place, the way the player left it
  let place = first, goal = { ...place.sea }, sea = { ...goal }, w = makeSwell(sea), best = 0, rival = null, passed = false, trace = null, practice = false
  try { const n = Number(store.get()); if (Number.isFinite(n) && n > 0) best = Math.round(n) } catch {}

  const game = {
    mode: 'title', ride: newRide(w), result: null,
    get place() { return place }, get w() { return w }, get sea() { return sea }, get goal() { return goal }, get best() { return best },
    get shells() { return shells.all }, get tasks() { return tasks.list }, get practice() { return practice },
    // Whom to beat, { score, film }: the one who sent the challenge, or the best ride so far of the place, or null; and how many points the player is ahead of it by now.
    get rival() { return rival }, get lead() { return rival && game.ride.score - (game.ride.t < rival.film.seconds ? points(rival.film, game.ride.t) : rival.score) },
    // The sea glides to the new shape over the next second.
    reshape(change) {
      for (const k in RANGE) if (Number.isFinite(change[k])) goal = { ...goal, [k]: clamp(change[k], ...RANGE[k]) }
    },
    // Every way out of a ride pays the coins it earned and says how many: starting over, going home, into the shop.
    // learning: a practice ride. A fall starts it again; it races nobody, does no jobs and leaves no score.
    start(mode = 'ride', learning = false) {
      const coins = game.cash(); shells.clear(); tasks.begin(); practice = learning
      game.ride = newRide(w, { waveX: game.ride.waveX, board: locker.wearing.board }); game.mode = mode; game.result = null
      rival = mode === 'ride' && !practice ? place.dare ?? ghosts.best(place.id) : null; passed = false; trace = createTrace(); trace.add(game.ride)
      return coins
    },
    toTitle: () => game.start('title'), toShop: () => game.start('shop'),
    // The sea of the other place is there at once, and the ride begins afresh on it.
    move(next) {
      seas.set(place, goal); place = next; goal = seas.get(next) ?? { ...next.sea }; sea = { ...goal }; w = makeSwell(sea)
      return game.start(game.mode)
    },
    // Changes points from tricks and shells into coins, once; the autopilot's do not count.
    cash() { const { ride } = game; if (game.mode !== 'ride') return 0; const coins = locker.earn(ride.tricks, ride.shells); ride.tricks = ride.shells = 0; return coins },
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
      for (let i = 0; i < n; i++) { step(ride, mode === 'title' ? pilot(ride) : keys, dt / n); events.push(...ride.events); if (mode === 'ride' && ride.state === 'ride') trace.add(ride) }
      if (mode === 'ride') { events.push(...shells.update(ride, dt)); if (!practice) events.push(...tasks.update(ride, events, sea)) }
      if (rival && !passed && ride.score > rival.score) { passed = true; events.push({ type: 'passed', dared: !!place.dare }) }
      if (ride.state === 'fall') {
        if (mode === 'title' || practice && ride.fallT > SPLASH) { game.start(mode, practice); events.push({ type: 'cut' }) }
        else if (mode === 'ride' && ride.fallT > SPLASH) finish()
      }
      return events
    },
  }
  function finish() {
    const r = game.ride, score = Math.round(r.score), record = score > best
    if (record) { best = score; try { store.set(String(score)) } catch {} }
    ghosts.offer(place.id, score, trace)
    game.result = { score, record, shells: r.shells, tasks: tasks.list, coins: game.cash() + tasks.paid, cause: r.cause, longestTube: r.longestTube, distance: r.distance, seconds: r.t - r.fallT, trace, by: place.dare ? score - place.dare.score : null }
    game.mode = 'over'
  }
  return game
}
