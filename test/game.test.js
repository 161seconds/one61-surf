import test from 'node:test'
import assert from 'node:assert/strict'
import { createGame } from '../src/game.js'
import { createLocker } from '../src/locker.js'
import { SCENES } from '../src/scenes.js'

const DT = 1 / 60, IDLE = { steer: 0, pump: 0, stall: 0, jump: 0 }, STALL = { ...IDLE, stall: 1 }
const memory = (start = null) => ({ value: start, get() { return this.value }, set(v) { this.value = v } })
const run = (g, seconds, keys = IDLE) => { const events = []; for (let i = 0; i < seconds / DT; i++) events.push(...g.update(keys, DT)); return events }

test('behind the title the autopilot rides on for as long as nobody plays', () => {
  const g = createGame({ store: memory() })
  assert.equal(g.mode, 'title')
  run(g, 100)
  assert.equal(g.mode, 'title'); assert.equal(g.ride.state, 'ride')
})
test('start hands the board over with a fresh score', () => {
  const g = createGame({ store: memory() }); run(g, 20); g.start()
  assert.equal(g.mode, 'ride'); assert.equal(g.ride.score, 0); assert.ok(g.ride.t === 0)
  const before = g.ride.x; run(g, 2); assert.ok(g.ride.x > before + 10)
})
test('the keys steer the rider, not the autopilot', () => {
  const height = steer => { const g = createGame({ store: memory() }); g.start(); run(g, 1); run(g, 0.8, { ...IDLE, steer }); return g.ride.height }
  assert.ok(height(-1) > height(1) + 0.15)
})
test('a fall ends the run a moment later and shows the result', () => {
  const g = createGame({ store: memory() }); g.start(); g.ride.score = 500
  let fell = false
  for (let i = 0; i < 40 / DT && !fell; i++) fell = g.update(STALL, DT).some(e => e.type === 'fall')
  assert.ok(fell); assert.equal(g.mode, 'ride', 'the splash is still on screen')
  run(g, 3)
  assert.equal(g.mode, 'over')
  assert.equal(g.result.cause, 'swallowed'); assert.equal(g.result.score, Math.round(g.ride.score)); assert.ok(g.result.seconds > 1 && g.result.distance > 10)
})
test('the best score is kept, and only a better one replaces it', () => {
  const store = memory('90000'), finish = (g, score) => { g.start(); g.ride.score = score; for (let i = 0; i < 60 / DT && g.mode === 'ride'; i++) g.update(STALL, DT); return g.result }
  const g = createGame({ store }); assert.equal(g.best, 90000)
  assert.equal(finish(g, 0).record, false); assert.equal(Number(store.value), 90000)
  assert.equal(finish(g, 95000).record, true); assert.ok(Number(store.value) >= 95000); assert.equal(g.best, Number(store.value))
})
test('a damaged or missing best score counts as zero', () => {
  for (const bad of [null, '', 'abc', '-5', 'Infinity', '{}']) assert.equal(createGame({ store: memory(bad) }).best, 0, String(bad))
})
test('storage that refuses to work does not stop the game', () => {
  const broken = { get() { throw new Error('denied') }, set() { throw new Error('denied') } }, g = createGame({ store: broken })
  g.start(); g.ride.score = 50; for (let i = 0; i < 60 / DT && g.mode === 'ride'; i++) g.update(STALL, DT)
  assert.equal(g.mode, 'over'); assert.ok(g.best > 0)
})
test('the same ride comes out at 30, 60 and 144 frames a second', () => {
  const where = fps => { const g = createGame({ store: memory() }); g.start(); for (let i = 0; i < 5 * fps; i++) g.update(IDLE, 1 / fps); return g.ride }
  const a = where(60)
  for (const fps of [30, 144]) { const b = where(fps); assert.ok(Math.abs(a.x - b.x) < 0.7 && Math.abs(a.height - b.height) < 0.08, `${fps}: ${a.x - b.x}, ${a.height - b.height}`) }
})
test('the sea can be reshaped in every mode and glides to the new shape', () => {
  const g = createGame({ store: memory() }); g.start(); run(g, 3)
  g.reshape({ slope: 0.24, swell: 5 }); assert.ok(Math.abs(g.sea.slope - 0.14) < 1e-9, 'not at once')
  run(g, 4); assert.ok(Math.abs(g.sea.slope - 0.24) < 1e-3 && Math.abs(g.sea.swell - 5) < 1e-2); assert.equal(g.ride.state, 'ride')
  assert.equal(g.ride.w, g.w)
})
test('impossible seas are held inside the range that can be ridden', () => {
  const g = createGame({ store: memory() }); g.reshape({ slope: 9, swell: -3, angle: NaN, nonsense: 4 }); run(g, 5)
  assert.ok(g.sea.slope <= 0.26 && g.sea.swell >= 3.2 && g.sea.angle === 56 && !('nonsense' in g.sea))
})

// Another place, another sea.
const [HOME, BLACK] = SCENES
const near = (a, b) => Object.keys(b).every(k => Math.abs(a[k] - b[k]) < 1e-9)
test('a new place brings its own sea at once, and a fresh ride on it', () => {
  const g = createGame({ store: memory() }); assert.equal(g.place, HOME); g.start(); run(g, 3); const x = g.ride.waveX
  g.move(BLACK); assert.equal(g.place, BLACK); assert.ok(near(g.sea, BLACK.sea) && near(g.goal, BLACK.sea)); assert.equal(g.ride.w, g.w); assert.equal(g.ride.waveX, x, 'the coast jumped'); assert.equal(g.ride.t, 0); run(g, 5); assert.equal(g.ride.state, 'ride')
})
test('every place keeps the seabed the way the player left it', () => {
  const g = createGame({ store: memory() }); g.reshape({ slope: 0.2, swell: 3.6 }); run(g, 4); g.move(BLACK); g.reshape({ angle: 60 }); run(g, 4)
  g.move(HOME); assert.ok(Math.abs(g.sea.slope - 0.2) < 1e-9 && Math.abs(g.sea.swell - 3.6) < 1e-9, JSON.stringify(g.sea)); g.move(BLACK); assert.equal(g.sea.angle, 60); assert.equal(g.sea.swell, BLACK.sea.swell)
})
test('the game opens at the place the player lives in', () => {
  const locker = createLocker(memory(JSON.stringify({ coins: 0, owned: ['cat-den'], wear: { scene: 'cat-den' } }))), g = createGame({ store: memory(), locker }); assert.equal(g.place, BLACK); assert.ok(near(g.sea, BLACK.sea)); assert.equal(g.ride.w, g.w)
})
test('moving in the middle of a ride pays what it earned', () => {
  const locker = createLocker(memory()), g = createGame({ store: memory(), locker }); g.start(); run(g, 1); g.ride.tricks = 500; assert.equal(g.move(BLACK), 5); assert.equal(locker.coins, 5)
})

// Coins: a hundred points from tricks are worth one, however the ride ends.
const withLocker = (coins = 0) => { const locker = createLocker(memory(JSON.stringify({ coins }))); return { locker, g: createGame({ store: memory(), locker }) } }
const fallOff = g => { for (let i = 0; i < 60 / DT && g.mode === 'ride'; i++) g.update(STALL, DT) }

test('a fall pays the coins once and the result says how many', () => {
  const { g, locker } = withLocker(5); g.start(); g.ride.tricks = 1234; fallOff(g)
  const got = g.result.coins; assert.ok(got === 12 || got > 12 && g.ride.longestTube > 0.5, `${got} coins`); assert.equal(locker.coins, 5 + got)
  g.start(); g.toTitle(); g.toShop(); assert.equal(locker.coins, 5 + got, 'paid again')
})
test('starting over, going home or into the shop in the middle of a ride pays as well', () => {
  for (const leave of ['start', 'toTitle', 'toShop']) { const { g, locker } = withLocker(); g.start(); run(g, 1); g.ride.tricks = 777; assert.equal(g[leave](), 7, leave); assert.equal(locker.coins, 7, leave); assert.equal(g.ride.tricks, 0) }
})
test('the autopilot behind the title earns nothing', () => {
  const { g, locker } = withLocker(); run(g, 40); assert.ok(g.ride.tricks > 500); assert.equal(g.start(), 0); assert.equal(locker.coins, 0)
})
test('the ride that is abandoned leaves the best score as it was', () => { const { g } = withLocker(); g.start(); g.ride.score = 9000; g.start(); assert.equal(g.best, 0) })
test('the sea waits while the customer looks around, and earns nothing', () => {
  const { g, locker } = withLocker(); g.toShop(); const { t } = g.ride, x = g.ride.waveX
  const events = run(g, 90, { ...IDLE, steer: -1, stall: 1 }); assert.equal(g.mode, 'shop'); assert.equal(g.ride.t, t); assert.equal(g.ride.waveX, x); assert.deepEqual(events, []); assert.equal(locker.coins, 0)
  g.toTitle(); assert.equal(g.ride.waveX, x, 'the coast jumped'); run(g, 2); assert.ok(g.ride.waveX > x)
})
test('the ride uses the board that is worn', () => {
  const { g, locker } = withLocker(300); g.start(); assert.equal(g.ride.board.id, 'mat-thuyen'); locker.buy('board', 'la-chuoi'); g.start(); assert.equal(g.ride.board.id, 'la-chuoi')
})
