// Frame order: the solid world and the sky into one picture, then water that looks through that picture, spray, post.
import { WORLD } from './wave.js'
import { createGL, target, texture } from './gl.js'
import { invert, lookAt, mul, perspective, slide } from './math.js'
import { NOISE_GLSL, SKY_GLSL } from './shaders/common.glsl.js'
import { createBeach } from './beach.js'
import { createOcean } from './ocean.js'
import { createPost } from './post.js'
import { SHADE_GLSL, createProps } from './props.js'
import { createSky, noiseTexture } from './sky.js'
import { createSpray } from './spray.js'
import { createSurfer } from './surfer.js'
import { createWake } from './wake.js'
import { createWater } from './water.js'

const NEAR = 0.12, FAR = 30000

export function createRenderer(canvas) {
  const gl = createGL(canvas), noise = noiseTexture(gl)
  const sky = createSky(gl, NOISE_GLSL, SKY_GLSL, noise), ocean = createOcean(gl), water = createWater(gl), beach = createBeach(gl, SHADE_GLSL), props = createProps(gl), surfer = createSurfer(gl), wake = createWake(gl), spray = createSpray(gl), post = createPost(gl)
  const programs = [sky, ocean, water, beach, props, surfer, wake, spray, post].flatMap(p => p.programs)
  let sun = null, size = null, solid = null, whole = null

  // solid holds land, surfer and sky; whole adds the water, which looks through solid to see what lies under it.
  function resize(w, h) {
    if (size && size.w === w && size.h === h) return
    for (const t of [solid, whole]) if (t) { t.free(); t.colors[0].free(); t.depth.free() }
    const make = () => { const depth = texture(gl, w, h, 'depth', { filter: 'nearest' }); return Object.assign(target(gl, [texture(gl, w, h, 'r11')], { depth }), { depth }) }
    solid = make(); whole = make(); post.resize(w, h); size = { w, h }
  }

  let mark = () => {}, swell = null
  return {
    gl, programs, watch(f) { mark = f }, sky, water, wake,
    get size() { return size },
    setSwell(w) { swell = w; water.setSwell(w) },
    setWind: v => ocean.setWind(v),
    setHour(hour) { sun = sky.setHour(hour); props.castShadows(sun.dir) },
    // view: { eye, at, up, fov, waveX, center, time, exposure, pose, drops, rest, mark, dt, wet }
    draw(view, width, height, scale) {
      resize(Math.max(2, Math.round(width * scale)), Math.max(2, Math.round(height * scale)))
      const origin = Math.floor(view.eye[0] / WORLD) * WORLD, local = p => [p[0] - origin, p[1], p[2]]
      const eye = local(view.eye), proj = mul(slide(perspective(view.fov, width / height, NEAR, FAR), ...(view.shift ?? [0, 0])), lookAt(eye, local(view.at), view.up))
      mark('fft'); ocean.update(view.time); mark('shadow+wake')
      if (view.pose) surfer.prepare(view.pose, [origin, 0, 0], sun.dir)
      if (view.rest) wake.update(view.mark, [view.rest[0] - origin, view.rest[1]], view.dt)
      const frame = {
        uViewProj: proj, uInvViewProj: invert(proj), uCam: eye, uTime: view.time, uWaveX: view.waveX - origin, uCenter: view.center,
        uSunDir: sun.dir, uSunColor: sun.color, uNoise: noise, uClip: [NEAR, FAR], uTexel: [1 / size.w, 1 / size.h], uExposure: view.exposure ?? 0.36, uPixel: 2 * Math.tan(view.fov / 2) / size.h,
        uScene: solid.colors[0], uSceneDepth: solid.depth, uWet: view.wet ?? 0, uWhite: view.white ?? 0, uRider: view.rest ? [view.rest[0] - origin, view.rest[1]] : [1e4, 1e4],
        uBoard: view.pose ? local(view.pose.board.pos) : [0, 1e4, 0], uAlong: view.pose ? view.pose.board.fwd : [1, 0, 0],
        ...sky.uniforms, ...ocean.uniforms, ...water.uniforms, ...surfer.uniforms, ...wake.uniforms, ...props.uniforms,
      }
      mark('land'); solid.bind()
      gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.depthFunc(gl.LEQUAL); gl.enable(gl.CULL_FACE)
      gl.clear(gl.DEPTH_BUFFER_BIT)
      beach.draw(frame)
      gl.disable(gl.CULL_FACE); if (view.pose) surfer.draw(frame)
      mark('props'); props.draw(frame, { w: swell, ...view }, origin)
      mark('sky'); sky.draw(frame)
      // Start from a copy of the solid world: its depth keeps the card from shading water that nobody sees.
      mark('copy'); const { w, h } = size
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, solid.fb); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, whole.fb); gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT, gl.NEAREST)
      mark('water'); whole.bind(); gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE); water.draw(frame); gl.disable(gl.CULL_FACE)
      if (view.drops) spray.draw(frame, view.drops, origin)
      mark('post'); post.draw(whole.colors[0], frame, width, height); mark(null)
    },
  }
}
