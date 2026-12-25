// Puts the pieces together: loads the scene, runs the clock, and passes what happens to the picture, the text and the sound.
import { createAudio } from './audio.js'
import { J } from './body.js'
import { aside, createCamera, lens } from './camera.js'
import { createCrossing } from './crossing.js'
import { createDirector } from './shots.js'
import { createDrops } from './spray.js'
import { createGame } from './game.js'
import { createGovernor } from './governor.js'
import { createHud } from './hud.js'
import { createInput } from './input.js'
import { createLab } from './lab.js'
import { createLocker } from './locker.js'
import { createPose } from './pose.js'
import { createRenderer } from './render.js'
import { createShop } from './shop.js'
import { createShowroom } from './showroom.js'
import { clamp, ease } from './math.js'

// The key keeps the game's first name: a new one would forget the player's best score.
const BEST = 'trien-song.best', KEPT = 'luot-song.tu-do', WIDEST = 2560
const $ = id => document.getElementById(id), canvas = $('sea'), still = matchMedia('(prefers-reduced-motion: reduce)').matches
const keep = key => ({ get: () => localStorage.getItem(key), set: v => localStorage.setItem(key, v) })
const chest = ({ joints }) => [0, 1, 2].map(k => joints[J.chest * 3 + k])
const hud = createHud(), frame = () => new Promise(requestAnimationFrame)

// Milliseconds the graphics card spent on recent frames, where the browser is willing to tell.
function createTimer(gl) {
  const ext = gl.getExtension('EXT_disjoint_timer_query_webgl2'), open = []; let running = false
  return {
    begin() { if (!ext || open.length > 3) return; const q = gl.createQuery(); gl.beginQuery(ext.TIME_ELAPSED_EXT, q); open.push(q); running = true },
    end() { if (running) gl.endQuery(ext.TIME_ELAPSED_EXT); running = false },
    read() {
      if (!ext) return null
      let ms = null
      while (open.length && gl.getQueryParameter(open[0], gl.QUERY_RESULT_AVAILABLE)) { const q = open.shift(); if (!gl.getParameter(ext.GPU_DISJOINT_EXT)) ms = gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6; gl.deleteQuery(q) }
      return ms
    },
  }
}

async function load(locker) {
  hud.loading(0); await frame(); await frame()                 // let the title appear before the heavy work starts
  const R = createRenderer(canvas, locker.wearing), all = R.programs
  for (let i = 0; i < all.length; i++) { while (!all[i].ready) await frame(); all[i].use(); hud.loading(0.4 * (i + 1) / all.length) }
  R.water.bakeFoam(); R.setWind(5); R.enter(locker.wearing.scene)
  do { hud.loading(0.4 + 0.6 * R.sky.progress); await frame() } while (R.sky.bake(1))
  return R
}

function run(R, locker) {
  const game = createGame({ store: keep(BEST), locker }), input = createInput(window, canvas), pose = createPose(), drops = createDrops(), chase = createCamera({ still }), director = createDirector({ still }), governor = createGovernor(), timer = createTimer(R.gl), audio = createAudio()
  const hours = new Map(), hourOf = place => hours.get(place) ?? place.hour, crossing = createCrossing(game.place, { still })
  const lab = createLab(game, { hourOf, onHour(h) { hours.set(game.place, h); R.setHour(h) } })
  const room = createShowroom({ still }), shop = createShop(locker, { photo: R.picture, bought() { audio.hit({ type: 'buy' }); hud.purse(locker.coins) } })
  let last = performance.now(), seen = last, clock = 0, wet = 0, cut = true, grip = null; const shift = [0, 0]
  R.setSwell(game.w); R.wake.clear(); canvas.setAttribute('aria-label', game.place.label)

  function arrive(place) { R.enter(place, hourOf(place)); game.move(place); R.setSwell(game.w); R.wake.clear(); lab.move(); canvas.setAttribute('aria-label', place.label) }
  // Whatever was only tried on stays in the shop, and that may be the place itself.
  function leave() { if (game.mode !== 'shop') return; shop.close(); crossing.to(locker.wearing.scene, true); const back = crossing.update(0, false); if (back) arrive(back) }
  function go() { leave(); const coins = game.start(); pose.reset(); chase.reset(); hud.start(); if (coins) hud.say(`+${coins} xu sò`); wet = Math.max(wet, 0.6); enter('ride') }
  function home() { leave(); game.toTitle(); pose.reset(); director.reset(); enter('title') }
  function visit() { game.toShop(); room.open(game.ride.waveX); lab.toggle(false); wet = 0; enter('shop') }
  function enter(mode) {
    const was = document.body.dataset.mode; cut = mode === 'shop' || was === 'shop'
    hud.mode(mode); hud.purse(locker.coins)
    if (mode === 'over') { hud.over(game.result, game.best, locker.coins); $('again').focus({ preventScroll: true }) } else if (mode === 'shop') shop.open(); else document.activeElement?.blur()
  }
  function look(front, news) { chase.front = input.mirror = front; chase.reset(); hud.front(front, news) }
  function turn() { if (game.mode === 'ride') { locker.front = !locker.front; look(locker.front, true) } }
  function sound() { const on = audio.toggle(); $('sound').firstChild.data = on ? 'Tắt tiếng ' : 'Bật tiếng '; $('sound').setAttribute('aria-pressed', String(!on)) }
  $('sound').addEventListener('click', e => { sound(); if (e.detail) e.currentTarget.blur() }); for (const t of ['pointerdown', 'keydown']) window.addEventListener(t, () => audio.wake(), { once: true })
  document.addEventListener('visibilitychange', () => audio.sleep(document.hidden))
  for (const id of ['go', 'again', 'ride']) $(id).addEventListener('click', go)
  for (const id of ['home', 'leave']) $(id).addEventListener('click', home)
  for (const id of ['visit', 'spend']) $(id).addEventListener('click', visit)
  $('view').addEventListener('click', e => { turn(); if (e.detail) e.currentTarget.blur() })
  window.addEventListener('pagehide', () => game.cash())         // closing the page ends the ride, and that pays too
  // In the shop a drag turns the surfer round.
  canvas.addEventListener('pointerdown', e => { if (game.mode === 'shop' && !grip) { grip = { id: e.pointerId, x: e.clientX }; canvas.setPointerCapture(e.pointerId) } })
  canvas.addEventListener('pointermove', e => { if (e.pointerId === grip?.id) { room.turn((e.clientX - grip.x) * 0.01); grip.x = e.clientX } })
  for (const t of ['pointerup', 'pointercancel']) canvas.addEventListener(t, e => { if (e.pointerId === grip?.id) grip = null })
  window.addEventListener('keydown', e => {
    if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return
    const onButton = e.target.matches?.('button, a')
    const shopping = game.mode === 'shop'
    if ((e.code === 'Space' || e.code === 'Enter') && game.mode !== 'ride' && !shopping && !onButton) go()
    else if (e.code === 'KeyR') go()
    else if (e.code === 'KeyC') shopping ? home() : visit()
    else if (e.code === 'KeyV') turn()
    else if (e.code === 'KeyB') { if (!shopping) lab.toggle() }
    else if (e.code === 'KeyM') sound()
    else if (e.code === 'Escape') { if (lab.open) lab.toggle(false); else if (game.mode !== 'title') home() }
  })

  function tick(now) {
    if (R.gl.isContextLost()) return audio.sleep(true)           // the page already says what happened
    requestAnimationFrame(tick)
    const due = governor.due((now - seen) / 1000); seen = now; if (!due) return
    const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000)), gone = (now - last) / 1000; last = now; clock += dt
    if (game.mode === 'shop') crossing.to(shop.on.scene)
    const there = crossing.update(dt, R.sky.progress === 1 && !R.pending.length); if (there) arrive(there)
    // Nobody can see the wave while the next place is being painted, so it waits.
    const keys = input.read(), before = game.mode, events = crossing.held ? [] : game.update(keys, dt), r = game.ride, shopping = game.mode === 'shop'
    if (events.some(e => e.type === 'sea')) R.setSwell(game.w)
    if (events.some(e => e.type === 'cut')) { pose.reset(); director.reset() }
    if (game.mode !== before) enter(game.mode)
    const film = shopping ? room : game.mode === 'title' ? director : chase
    if (shopping) room.update(dt, { ...shop.on, aisle: shop.aisle, w: innerWidth, h: innerHeight })
    else { pose.update(r, dt); drops.update(r, pose, events, dt); film.update(r, dt, chest(pose)) }
    if (game.mode === 'ride') {
      hud.update(r, keys, dt)
      for (const e of events) {
        hud.cheer(e); audio.hit(e)
        if (e.type === 'fall') { chase.kick(1.4); wet = 1 } else if (e.type === 'air') chase.kick(0.5); else if (e.type === 'tube') wet = Math.max(wet, 0.7)
      }
    }
    audio.update(r, dt, shopping); wet = still ? 0 : wet * Math.exp(-dt / 1.1)
    R.sky.bake(crossing.held ? 2 : 1); if (still && crossing.held) return

    const dpr = Math.min(devicePixelRatio, WIDEST / innerWidth), w = Math.max(2, Math.round(innerWidth * dpr)), h = Math.max(2, Math.round(innerHeight * dpr))
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h }
    if (!crossing.white) governor.frame(gone, timer.read())
    const aim = aside(game.mode, lab.open, innerWidth, innerHeight); for (const i of [0, 1]) shift[i] += (aim[i] - shift[i]) * (still || cut ? 1 : ease(dt, 0.35)); cut = false
    const mark = r.air || r.state === 'fall' ? null : { x: r.gx, z: r.gz, width: 0.22 + 0.3 * Math.min(1, Math.abs(r.yawRate) / 3), foam: clamp(0.8 + 0.12 * Math.abs(r.yawRate) + 0.15 * r.stalling, 0, 1) }
    timer.begin()
    const scene = shopping ? { pose: room.pose } : { pose, drops, rest: [r.gx, r.gz], mark, wet: wet > 0.03 ? wet : 0 }
    R.draw({ ...film.view, ...scene, fov: lens(film.view.fov, w, h), white: Math.max(film.view.white ?? 0, crossing.white), shift, waveX: shopping ? room.wave(dt, game.place, game.w) : r.waveX, center: shopping ? game.w.breakS : r.state === 'fall' ? -(film.view.eye[2] + film.view.at[2]) / 2 : -r.z, time: clock, gear: shop.on, dt }, w, h, governor.scale / Math.max(1, dpr / 1.25))
    timer.end(); lab.draw(); if (shopping) shop.draw()
  }
  look(locker.front); hud.ready(); hud.mode('title'); hud.purse(locker.coins); requestAnimationFrame(tick)
  return { game, governor, R, audio, locker, room, shop, eye: () => chase.view.eye }
}

canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); hud.mode('loading'); hud.failed('Card màn hình vừa khởi động lại. Tải lại trang để chơi tiếp.') })
const locker = createLocker(keep(KEPT))
load(locker).then(R => { window.surf = run(R, locker) }).catch(e => { console.error(e); hud.mode('loading'); hud.failed(e.message.startsWith('Shader') ? 'Card màn hình này không dựng được cảnh. Thử cập nhật trình duyệt hoặc driver.' : e.message) })
