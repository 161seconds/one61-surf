// Puts the pieces together: loads the scene, runs the clock, and passes what happens to the picture, the text and the sound.
import { createAudio } from './audio.js'
import { manner } from './board.js'
import { J } from './body.js'
import { aside, createCamera, lens } from './camera.js'
import { createCrossing } from './crossing.js'
import { createPod, school } from './dolphins.js'
import { isDare, readDare, send, writeDare } from './dare.js'
import { createDirector } from './shots.js'
import { createDrops } from './spray.js'
import { createEncore } from './encore.js'
import { createGame } from './game.js'
import { soleOf } from './gear.js'
import { createGhost, createGhosts } from './ghost.js'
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
const BEST = 'trien-song.best', KEPT = 'luot-song.tu-do', GHOSTS = 'luot-song.bong', WIDEST = 2560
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

// place: where the game opens, the player's own or the one of a challenge.
async function load(locker, place) {
  hud.loading(0); await frame(); await frame()                 // let the title appear before the heavy work starts
  const R = createRenderer(canvas, { ...locker.wearing, scene: place }), all = R.programs
  for (let i = 0; i < all.length; i++) { while (!all[i].ready) await frame(); all[i].use(); hud.loading(0.4 * (i + 1) / all.length) }
  R.water.bakeFoam(); R.setWind(5); R.enter(place)
  do { hud.loading(0.4 + 0.6 * R.sky.progress); await frame() } while (R.sky.bake(1))
  return R
}

function run(R, locker, place) {
  const game = createGame({ store: keep(BEST), locker, ghosts: createGhosts(keep(GHOSTS)), place }), input = createInput(window, canvas, $('thumbs')), pose = createPose(), drops = createDrops(), pod = createPod(), chase = createCamera({ still }), director = createDirector({ still }), governor = createGovernor(), timer = createTimer(R.gl), audio = createAudio(1 + Math.floor(Math.random() * 1e9))
  const hours = new Map(), hourOf = place => hours.get(place) ?? place.hour, crossing = createCrossing(game.place, { still })
  const lab = createLab(game, { hourOf, onHour(h) { hours.set(game.place, h); R.setHour(h) } })
  const room = createShowroom({ still }), shop = createShop(locker, { photo: R.picture, bought() { audio.hit({ type: 'buy' }); hud.purse(locker.coins) } })
  // The track of the board on the water, and what swings on the surfer, while a camera of the replay is getting ready.
  const trail = r => r.air || r.state === 'fall' ? null : { x: r.gx, z: r.gz, width: manner(r.board.shape).rail(0) + 0.3 * Math.min(1, Math.abs(r.yawRate) / 3), foam: clamp(0.8 + 0.12 * Math.abs(r.yawRate) + 0.15 * r.stalling, 0, 1) }
  const encore = createEncore(canvas, { still, audio, place: () => game.place.name, track: { clear() { R.wake.clear() }, mark(r, pose, dt) { R.wake.update(trail(r), [r.gx, r.gz], dt); R.rig.update(pose, shop.on, dt) } } })
  let last = performance.now(), seen = last, clock = 0, wet = 0, cut = true, grip = null, sea = null, film = null, ghost = null, shade = null, own = null, link = null, dare = place.dare ? place : null; const shift = [0, 0]
  R.wake.clear(); canvas.setAttribute('aria-label', game.place.label)

  function arrive(place) { R.enter(place, hourOf(place)); game.move(place); R.wake.clear(); lab.move(); canvas.setAttribute('aria-label', place.label) }
  // Whatever was only tried on stays in the shop, and that may be the place itself. Whoever picks another place there wants to see it,
  // so that ends a challenge.
  function leave() { if (game.mode === 'shop') { shop.close(); if (locker.wearing.scene !== own) decline() } crossing.to(dare ?? locker.wearing.scene, true); const back = crossing.update(0, false); if (back) arrive(back) }
  // A challenge goes out as a link, and one that came in can be turned down.
  async function challenge() {
    const button = $('send'), told = await send(location.origin + location.pathname + link, `Vượt được ${game.result.score.toLocaleString('vi-VN')} điểm trên con sóng này không?`)
    if (told) { button.textContent = told; setTimeout(() => { button.textContent = 'Thách bạn bè' }, 2500) }
  }
  function decline() { if (!dare) return; dare = null; history.replaceState(null, '', location.pathname + location.search); hud.dared(null); crossing.to(locker.wearing.scene) }
  // Whoever has never finished a ride learns on a practice ride first, until that is done or skipped.
  let novice = !game.best
  function go(practice = novice || game.practice) { leave(); const coins = game.start('ride', practice); ghost = game.rival && createGhost(game.ride.board); shade = createPose(); pose.reset(); chase.reset(); hud.start(game.tasks, practice); if (coins) hud.say(`+${coins} xu sò`); wet = Math.max(wet, 0.6); enter('ride') }
  function graduate() { novice = false; go(false) }
  function home() { leave(); game.toTitle(); pose.reset(); director.reset(); enter('title') }
  function visit() { own = locker.wearing.scene; game.toShop(); room.open(game.ride.waveX); lab.toggle(false); wet = 0; enter('shop') }
  function enter(mode) {
    const was = document.body.dataset.mode; cut = mode === 'shop' || was === 'shop'; pod.clear()
    hud.mode(mode); hud.purse(locker.coins); if (mode === 'over') encore.open(); else encore.close(); if (mode !== 'ride') ghost = null
    // The link keeps the wave that was ridden, whatever is done to the seabed afterwards.
    if (mode === 'over') { link = writeDare({ ...game.result, place: game.place, sea: game.goal, hour: hourOf(game.place) }); $('send').hidden = !link; hud.over(game.result, game.best, locker.coins); $('again').focus({ preventScroll: true }) } else if (mode === 'shop') shop.open(); else document.activeElement?.blur()
  }
  function look(front, news) { chase.front = input.mirror = front; chase.reset(); hud.front(front, news) }
  function turn() { if (game.mode === 'ride') { locker.front = !locker.front; look(locker.front, true) } }
  // These buttons say what they will do. Whether there is music is remembered until the next visit.
  function label(id, on, what) { $(id).firstChild.data = `${on ? 'Tắt' : 'Bật'} ${what} ` }
  function sound() { label('sound', audio.toggle(), 'tiếng') }
  function tune(on) { audio.music = on; label('music', on, 'nhạc') }
  function music() { tune(locker.music = !locker.music) }
  for (const [id, press] of Object.entries({ view: turn, music, sound })) $(id).addEventListener('click', e => { press(); if (e.detail) e.currentTarget.blur() })
  // A browser lets sound begin when a mouse button goes down, but only once a finger is lifted.
  for (const t of ['pointerdown', 'pointerup', 'keydown']) window.addEventListener(t, () => audio.wake(), { once: true })
  document.addEventListener('visibilitychange', () => audio.sleep(document.hidden))
  for (const id of ['go', 'again', 'ride']) $(id).addEventListener('click', () => go())
  $('learn').addEventListener('click', () => go(true)); $('skip').addEventListener('click', graduate)
  for (const id of ['home', 'leave']) $(id).addEventListener('click', home)
  for (const id of ['visit', 'spend']) $(id).addEventListener('click', visit)
  $('send').addEventListener('click', challenge); $('decline').addEventListener('click', () => { decline(); $('go').focus({ preventScroll: true }) }); window.addEventListener('hashchange', () => { if (isDare(location.hash)) location.reload() })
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
    else if (e.code === 'KeyB') { if (!shopping && !dare) lab.toggle() }        // the wave of a challenge stays as it is
    else if (e.code === 'KeyN') music()
    else if (e.code === 'KeyM') sound()
    else if (e.code === 'Escape') { if (lab.open) lab.toggle(false); else if (game.mode !== 'title') home() }
  })

  // Everything the renderer has to know for one picture. A clip is a film of what is over: no coins on the wave, no drops on the lens.
  function stage({ clip, r, pose, drops, dolphins, view, white = 0, clock: time = clock, dt }, w, h) {
    const shopping = game.mode === 'shop'; if (sea !== r.w) R.setSwell(sea = r.w)
    return {
      ...view, pose, shift, time, gear: shop.on, dt: Math.max(dt, 1e-3), fov: lens(view.fov, w, h), white: Math.max(view.white ?? 0, white, crossing.white), loose: { shell: clip ? [] : game.shells, dolphin: dolphins },
      waveX: shopping ? room.wave(dt, game.place, game.w) : r.waveX, center: shopping ? game.w.breakS : r.state === 'fall' ? -(view.eye[2] + view.at[2]) / 2 : -r.z,
      ghost: !clip && ghost ? { pose: shade, faint: ghost.shown(chest(pose), view.eye) } : null,
      ...!shopping && { drops, rest: [r.gx, r.gz], mark: trail(r), wet: !clip && wet > 0.03 ? wet : 0 },
    }
  }

  function tick(now) {
    if (R.gl.isContextLost()) return audio.sleep(true)           // the page already says what happened
    requestAnimationFrame(tick)
    const due = governor.due((now - seen) / 1000); seen = now; if (!due) return
    const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000)), gone = (now - last) / 1000; last = now; clock += dt
    if (game.mode === 'shop') crossing.to(shop.on.scene)
    const there = crossing.update(dt, R.sky.progress === 1 && !R.pending.length); if (there) arrive(there)
    if (game.practice && hud.passed && game.ride.state === 'ride') graduate()
    // Nobody can see the wave while the next place is being painted, so it waits.
    const keys = input.read(), before = game.mode, events = crossing.held ? [] : game.update(keys, dt), shopping = game.mode === 'shop'
    if (events.some(e => e.type === 'cut')) { pose.reset(); director.reset(); chase.reset(); pod.clear() }
    if (game.mode !== before) enter(game.mode)
    const dpr = Math.min(devicePixelRatio, WIDEST / innerWidth), w = Math.max(2, Math.round(innerWidth * dpr)), h = Math.max(2, Math.round(innerHeight * dpr))
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h }
    encore.develop(one => { const view = stage(one, w, h); R.draw(view, w, h, 1); return view })
    // The film to show: the shop, the ride as it goes on, or its best trick once more.
    const live = game.ride, camera = game.mode === 'title' ? director : chase, again = game.mode === 'over' && !lab.open && encore.film
    if (again ? again !== film : film?.clip) cut = true
    if (again) { again.update(dt); for (const e of again.events) audio.hit(e) }
    else if (shopping) room.update(dt, { ...shop.on, aisle: shop.aisle, card: shop.card, w: innerWidth, h: innerHeight })
    else { if (film?.clip) R.wake.clear(); if (game.mode === 'ride') events.push(...pod.update(live, dt, chase.front)); pose.update(live, dt, soleOf(shop.on.extras)); drops.update(live, pose, events, dt); camera.aspect = innerWidth / innerHeight; camera.update(live, dt, chest(pose)) }
    film = again || { r: live, pose: shopping ? room.pose : pose, drops, dolphins: school(pod.leaps, live.t), view: shopping ? room.view : camera.view, dt }
    if (game.mode === 'ride') {
      const other = ghost?.update(game.rival.film, live.w, live.waveX, live.t, dt); if (other) shade.update(other, dt); else ghost = null
      if (!game.practice) encore.record(live, pose, events, clock, pod.leaps)
      if (hud.update(live, keys, dt, game.lead, !!dare)) audio.hit({ type: 'task' })
      for (const e of events) {
        hud.cheer(e); audio.hit(e)
        if (e.type === 'fall') { chase.kick(1.4); wet = 1 } else if (e.type === 'air') chase.kick(0.5); else if (e.type === 'tube') wet = Math.max(wet, 0.7)
      }
    }
    audio.update(film.r, dt, shopping, game.place.tune); wet = still ? 0 : wet * Math.exp(-dt / 1.1)
    R.sky.bake(crossing.held ? 2 : 1); if (still && crossing.held) return

    if (!crossing.white) governor.frame(gone, timer.read())
    const aim = encore.filming ? [0, 0] : aside(game.mode, lab.open, innerWidth, innerHeight); for (const i of [0, 1]) shift[i] += (aim[i] - shift[i]) * (still || cut ? 1 : ease(dt, 0.35)); cut = false
    timer.begin(); R.draw(stage(film, w, h), w, h, governor.scale / Math.max(1, dpr / 1.25))
    timer.end(); encore.drawn(!!again); lab.draw(); if (shopping) shop.draw()
  }
  look(locker.front); tune(locker.music); hud.ready(); hud.mode('title'); hud.dared(dare, !dare && isDare(location.hash)); hud.purse(locker.coins); requestAnimationFrame(tick)
  return { game, governor, R, audio, locker, room, shop, pod, eye: () => chase.view.eye }
}

canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); hud.mode('loading'); hud.failed('Card màn hình vừa khởi động lại. Tải lại trang để chơi tiếp.') })
const locker = createLocker(keep(KEPT)), place = readDare(location.hash) ?? locker.wearing.scene
load(locker, place).then(R => { window.surf = run(R, locker, place) }).catch(e => { console.error(e); hud.mode('loading'); hud.failed(e.message.startsWith('Shader') ? 'Card màn hình này không dựng được cảnh. Thử cập nhật trình duyệt hoặc driver.' : e.message) })
