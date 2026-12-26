// Frame order: the solid world and the sky into one picture, then water that looks through that picture, spray, post.
import { WORLD } from './wave.js'
import { createGL, target, texture } from './gl.js'
import { ease, invert, lookAt, mul, perspective, slide } from './math.js'
import { NOISE_GLSL, SKY_GLSL } from './shaders/common.glsl.js'
import { createBeach } from './beach.js'
import { createOcean } from './ocean.js'
import { createPost } from './post.js'
import { SHADE_GLSL, createProps } from './props.js'
import { createRocks } from './rocks.js'
import { createSky, noiseTexture } from './sky.js'
import { createSpray } from './spray.js'
import { createSurfer } from './surfer.js'
import { createWake } from './wake.js'
import { createWater } from './water.js'

const NEAR = 0.12, FAR = 30000

// wearing: what the surfer has on in the first frame, all that the opening waits for.
export function createRenderer(canvas, wearing) {
  const gl = createGL(canvas), noise = noiseTexture(gl)
  const surfer = createSurfer(gl, wearing)                  // first, because its program takes the longest to compile
  const sky = createSky(gl, NOISE_GLSL, SKY_GLSL, noise), ocean = createOcean(gl), water = createWater(gl), beach = createBeach(gl, SHADE_GLSL), props = createProps(gl), rocks = createRocks(gl), wake = createWake(gl), spray = createSpray(gl), post = createPost(gl)
  let place = null
  const settle = next => { if (next !== place) { place = next; rocks.enter(place); beach.enter(place); props.enter(place) } }
  // The place one starts in is built while the card compiles the programs.
  const start = wearing?.scene; sky.sew(start ? start.light(start.hour).sky : 'day'); if (start) settle(start)
  const programs = [sky, ocean, water, beach, props, rocks, surfer, wake, spray, post].flatMap(p => p.programs)
  let sun = null, size = null, solid = null, whole = null, froth = null

  // solid holds land, surfer and sky; whole adds the water, which looks through solid to see what lies under it.
  function resize(w, h) {
    if (size && size.w === w && size.h === h) return
    for (const t of [solid, whole]) if (t) { t.free(); t.colors[0].free(); t.depth.free() }
    const make = () => { const depth = texture(gl, w, h, 'depth', { filter: 'nearest' }); return Object.assign(target(gl, [texture(gl, w, h, 'r11')], { depth }), { depth }) }
    solid = make(); whole = make(); post.resize(w, h); size = { w, h }
  }

  let mark = () => {}, swell = null, last = null
  return {
    gl, programs, watch(f) { mark = f }, sky, water, wake, tailor: surfer.tailor, rig: surfer.rig,
    get size() { return size },
    // Programs of the place that would stop the picture if they were used now.
    get pending() { return [...sky.pending, ...rocks.pending, ...beach.pending] },
    setSwell(w) { swell = w; water.setSwell(w) },
    setWind: v => ocean.setWind(v),
    // What the shop sells without the surfer in it, drawn on a 2D canvas; needs the textures of a frame that was drawn before. False when it has to be asked again later.
    picture(article, canvas, metres) {
      const w = canvas.width * 2, h = canvas.height * 2, px = surfer.picture(last, article, w, h, metres); if (!px) return false
      const big = Object.assign(document.createElement('canvas'), { width: w, height: h }), c = canvas.getContext('2d')
      big.getContext('2d').putImageData(new ImageData(px, w, h), 0, 0); c.imageSmoothingQuality = 'high'; c.setTransform(1, 0, 0, -1, 0, canvas.height); c.drawImage(big, 0, 0, canvas.width, canvas.height); return true
    },
    // Another place, or another hour in the same one. The sky is painted again afterwards, by calls to sky.bake().
    enter(next, hour = next.hour) { settle(next); this.setHour(hour) },
    setHour(hour) { sun = place.light(hour); sky.set(sun, place.air); props.castShadows(sun.dir) },
    // view: { eye, at, up, fov, waveX, center, time, exposure, pose, gear, ghost, drops, rest, mark, dt, wet }
    draw(view, width, height, scale) {
      resize(Math.max(2, Math.round(width * scale)), Math.max(2, Math.round(height * scale)))
      const origin = Math.floor(view.eye[0] / WORLD) * WORLD, local = p => [p[0] - origin, p[1], p[2]]
      const eye = local(view.eye), proj = mul(slide(perspective(view.fov, width / height, NEAR, FAR), ...(view.shift ?? [0, 0])), lookAt(eye, local(view.at), view.up))
      mark('fft'); ocean.update(view.time); mark('shadow+wake')
      if (view.pose) { surfer.wear(view.gear); surfer.prepare(view.pose, [origin, 0, 0], sun.dir, view.gear, view.dt) }
      if (view.rest) wake.update(view.mark, [view.rest[0] - origin, view.rest[1]], view.dt)
      const lamps = props.lamps(view.eye[0], origin); if (surfer.light && view.pose) lamps.splice(-3, 3, ...surfer.light)      // one that is carried shines instead of the farthest one
      froth = place.look.uFroth.map((c, i) => c + ((froth?.[i] ?? c) - c) * (1 - ease(view.dt ?? 1, 0.12)))          // the foam on the lens may come from the place before
      const frame = last = {
        uViewProj: proj, uInvViewProj: invert(proj), uCam: eye, uTime: view.time, uWaveX: view.waveX - origin, uCenter: view.center,
        uSunDir: sun.dir, uSunColor: sun.color, uNoise: noise, uClip: [NEAR, FAR], uTexel: [1 / size.w, 1 / size.h], uExposure: view.exposure ?? 0.36, uPixel: 2 * Math.tan(view.fov / 2) / size.h,
        uScene: solid.colors[0], uSceneDepth: solid.depth, uWet: view.wet ?? 0, uWhite: view.white ?? 0, uRider: view.rest ? [view.rest[0] - origin, view.rest[1]] : [1e4, 1e4],
        uBoard: view.pose ? local(view.pose.board.pos) : [0, 1e4, 0], uAlong: view.pose ? view.pose.board.fwd : [1, 0, 0],
        uLamps: lamps, ...place.look, uFroth: froth, uMist: [...place.look.uMist, Math.max(0, eye[1])], ...sky.uniforms, ...ocean.uniforms, ...water.uniforms, ...surfer.uniforms, ...wake.uniforms, ...props.uniforms,
      }
      mark('land'); solid.bind()
      gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.depthFunc(gl.LEQUAL); gl.enable(gl.CULL_FACE)
      gl.clear(gl.DEPTH_BUFFER_BIT)
      beach.draw(frame); rocks.draw(frame, view, origin)
      gl.disable(gl.CULL_FACE); if (view.pose) surfer.draw(frame)
      mark('props'); props.draw(frame, { w: swell, ...view }, origin)
      mark('sky'); sky.draw(frame); rocks.drawSmoke(frame, view, origin)
      // Start from a copy of the solid world: its depth keeps the card from shading water that nobody sees.
      mark('copy'); const { w, h } = size
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, solid.fb); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, whole.fb); gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT, gl.NEAREST)
      mark('water'); whole.bind(); gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE); water.draw(frame); gl.disable(gl.CULL_FACE)
      if (view.drops) spray.draw(frame, view.drops, origin)
      if (view.ghost) surfer.haunt(frame, view.ghost, [origin, 0, 0])
      mark('post'); post.draw(whole.colors[0], frame, width, height); mark(null)
    },
  }
}
