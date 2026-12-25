// Puts the pieces together: loads the scene, runs the clock, and passes what happens to the picture, the text and the sound.
import { createAudio } from './audio.js'
import { J } from './body.js'
import { aside, createCamera, lens } from './camera.js'
import { createDirector } from './shots.js'
import { createDrops } from './spray.js'
import { createGame } from './game.js'
import { createGovernor } from './governor.js'
import { createHud } from './hud.js'
import { createInput } from './input.js'
import { createLab } from './lab.js'
import { createPose } from './pose.js'
import { createRenderer } from './render.js'
import { clamp, ease } from './math.js'

// The key keeps the game's first name: a new one would forget the player's best score.
const BEST = 'trien-song.best', HOUR = 7.2, WIDEST = 2560
const $ = id => document.getElementById(id), canvas = $('sea'), still = matchMedia('(prefers-reduced-motion: reduce)').matches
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

async function load() {
  hud.loading(0); await frame(); await frame()                 // let the title appear before the heavy work starts
  const R = createRenderer(canvas), all = R.programs
  for (let i = 0; i < all.length; i++) { while (!all[i].ready) await frame(); all[i].use(); hud.loading(0.4 * (i + 1) / all.length) }
  R.water.bakeFoam(); R.setWind(5); R.setHour(HOUR)
  do { hud.loading(0.4 + 0.6 * R.sky.progress); await frame() } while (R.sky.bake(1))
  return R
}

function run(R) {
  const store = { get: () => localStorage.getItem(BEST), set: v => localStorage.setItem(BEST, v) }
  const game = createGame({ store }), input = createInput(window, canvas), pose = createPose(), drops = createDrops(), chase = createCamera({ still }), director = createDirector({ still }), governor = createGovernor(), timer = createTimer(R.gl), audio = createAudio()
  const lab = createLab(game, { hour: HOUR, onHour: h => R.setHour(h) })
  let last = performance.now(), seen = last, clock = 0, wet = 0; const shift = [0, 0]
  R.setSwell(game.w); R.wake.clear()

  function go() { game.start(); pose.reset(); chase.reset(); hud.start(); wet = Math.max(wet, 0.6); enter('ride') }
  function enter(mode) { hud.mode(mode); if (mode === 'over') { hud.over(game.result, game.best); $('again').focus({ preventScroll: true }) } else document.activeElement?.blur() }
  function sound() { const on = audio.toggle(); $('sound').firstChild.data = on ? 'Tắt tiếng ' : 'Bật tiếng '; $('sound').setAttribute('aria-pressed', String(!on)) }
  $('sound').addEventListener('click', e => { sound(); if (e.detail) e.currentTarget.blur() }); for (const t of ['pointerdown', 'keydown']) window.addEventListener(t, () => audio.wake(), { once: true })
  document.addEventListener('visibilitychange', () => audio.sleep(document.hidden))
  $('go').addEventListener('click', go); $('again').addEventListener('click', go)
  $('home').addEventListener('click', () => { game.toTitle(); pose.reset(); director.reset(); enter('title') })
  window.addEventListener('keydown', e => {
    if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return
    const onButton = e.target.matches?.('button, a')
    if ((e.code === 'Space' || e.code === 'Enter') && game.mode !== 'ride' && !onButton) go()
    else if (e.code === 'KeyR') go()
    else if (e.code === 'KeyB') lab.toggle()
    else if (e.code === 'KeyM') sound()
    else if (e.code === 'Escape') { if (lab.open) lab.toggle(false); else if (game.mode !== 'title') $('home').click() }
  })

  function tick(now) {
    if (R.gl.isContextLost()) return audio.sleep(true)           // the page already says what happened
    requestAnimationFrame(tick)
    const due = governor.due((now - seen) / 1000); seen = now; if (!due) return
    const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000)), gone = (now - last) / 1000; last = now; clock += dt
    const keys = input.read(), before = game.mode, events = game.update(keys, dt), r = game.ride
    if (events.some(e => e.type === 'sea')) R.setSwell(game.w)
    if (events.some(e => e.type === 'cut')) { pose.reset(); director.reset() }
    if (game.mode !== before) enter(game.mode)
    pose.update(r, dt); drops.update(r, pose, events, dt)
    const film = game.mode === 'title' ? director : chase
    film.update(r, dt, chest(pose))
    if (game.mode === 'ride') {
      hud.update(r, keys, dt)
      for (const e of events) {
        hud.cheer(e); audio.hit(e)
        if (e.type === 'fall') { chase.kick(1.4); wet = 1 } else if (e.type === 'air') chase.kick(0.5); else if (e.type === 'tube') wet = Math.max(wet, 0.7)
      }
    }
    audio.update(r, dt); wet = still ? 0 : wet * Math.exp(-dt / 1.1)
    while (R.sky.progress < 1 && R.sky.bake(1)) break

    const dpr = Math.min(devicePixelRatio, WIDEST / innerWidth), w = Math.max(2, Math.round(innerWidth * dpr)), h = Math.max(2, Math.round(innerHeight * dpr))
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h }
    governor.frame(gone, timer.read())
    const aim = aside(game.mode, lab.open, innerWidth, innerHeight); for (const i of [0, 1]) shift[i] += (aim[i] - shift[i]) * (still ? 1 : ease(dt, 0.35))
    const mark = r.air || r.state === 'fall' ? null : { x: r.gx, z: r.gz, width: 0.22 + 0.3 * Math.min(1, Math.abs(r.yawRate) / 3), foam: clamp(0.8 + 0.12 * Math.abs(r.yawRate) + 0.15 * r.stalling, 0, 1) }
    timer.begin()
    R.draw({ ...film.view, fov: lens(film.view.fov, w, h), shift, waveX: r.waveX, center: r.state === 'fall' ? -(film.view.eye[2] + film.view.at[2]) / 2 : -r.z, time: clock, pose, drops, rest: [r.gx, r.gz], mark, dt, wet: wet > 0.03 ? wet : 0 }, w, h, governor.scale / Math.max(1, dpr / 1.25))
    timer.end(); lab.draw()
  }
  hud.ready(); hud.mode('title'); requestAnimationFrame(tick)
  return { game, governor, R, audio }
}

canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); hud.mode('loading'); hud.failed('Card màn hình vừa khởi động lại. Tải lại trang để chơi tiếp.') })
load().then(R => { window.surf = run(R) }).catch(e => { console.error(e); hud.mode('loading'); hud.failed(e.message.startsWith('Shader') ? 'Card màn hình này không dựng được cảnh. Thử cập nhật trình duyệt hoặc driver.' : e.message) })
