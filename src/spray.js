// Drops and mist: where the lip lands, off the crest in the wind, behind the rail in a turn, and all around a fall.
import { Program, mesh } from './gl.js'
import { manner } from './board.js'
import { restAt, surface } from './wave.js'
import { clamp, random } from './math.js'
import { SKY_GLSL } from './shaders/common.glsl.js'
import { WAVE_GLSL } from './shaders/wave.glsl.js'
import { GLOW_GLSL } from './water.js'

export const CAPACITY = 1400
const G = 9.81, WIDE = 12                    // numbers per drop: place 3, size, speed 3, age, life, kind, seed, weight
const DROPS = 0, MIST = 1

export function createDrops(seed = 11) {
  const data = new Float64Array(CAPACITY * WIDE), rnd = random(seed), any = (a, b) => a + (b - a) * rnd(), S = {}
  const pool = {
    data, count: 0, fromBoard: 0,
    clear() { pool.count = 0 },
    add(x, y, z, vx, vy, vz, size, life, kind) {
      if (pool.count === CAPACITY) return
      data.set([x, y, z, size, vx, vy, vz, 0, life, kind, rnd(), kind === MIST ? any(0.02, 0.12) : 1], pool.count++ * WIDE)
    },
    // A burst at a point: n drops thrown up and out, carried along with (cx, cz).
    splash(x, y, z, cx, cz, n, power) {
      for (let i = 0; i < n; i++) {
        const a = any(0, 6.283), out = any(0.2, 1) * power, mist = i % 3 === 0
        pool.add(x + any(-0.3, 0.3), y + any(0, 0.2), z + any(-0.3, 0.3), cx + Math.cos(a) * out, any(0.5, 1.5) * power, cz + Math.sin(a) * out, mist ? any(0.35, 0.8) : any(0.12, 0.34), any(0.5, 1.2), mist ? MIST : DROPS)
      }
    },
    update(r, pose, events, dt) {
      const { w } = r, wind = [w.sinB * -3.4, w.cosB * -3.4]
      let n = 0
      for (let i = 0; i < pool.count; i++) {
        const o = i * WIDE, age = data[o + 7] + dt
        if (age > data[o + 8] || data[o + 1] < -0.6) continue
        const mist = data[o + 9] === MIST, drag = 1 - Math.exp(-dt * (mist ? 2.2 : 0.55))
        data[o + 4] += (wind[0] - data[o + 4]) * drag; data[o + 6] += (wind[1] - data[o + 6]) * drag; data[o + 5] -= G * data[o + 11] * dt + data[o + 5] * drag
        data[o] += data[o + 4] * dt; data[o + 1] += data[o + 5] * dt; data[o + 2] += data[o + 6] * dt; data[o + 7] = age
        if (mist) data[o + 3] += dt * 0.55
        if (n !== i) data.copyWithin(n * WIDE, o, o + WIDE)
        n++
      }
      pool.count = n

      // Walk random spots along the breaking part of the crest and look what the lip is doing there.
      const tries = dt * 620, here = w.breakLine(r.x)
      for (let i = 0; i < tries; i++) {
        if (rnd() > tries - i) break
        const s = here + any(-24, 7), [ax, az] = restAt(w, s, 0, r.waveX), [x0, z0] = restAt(w, s, 0.3 * surface(w, ax, az, r.waveX, S).wf, r.waveX), { tau, H } = surface(w, x0, z0, r.waveX, S), fwd = w.V * w.sinB
        if (tau > -0.55 && tau < 0.25 && w.hollow > 0.1) {           // wind tears drops off the crest
          pool.add(S.x, H + any(-0.1, 0.15), S.z, wind[0] * any(0.6, 1.4), any(0.6, 2.4), wind[1] * any(0.6, 1.4), any(0.25, 0.7), any(0.5, 1.3), rnd() < 0.5 ? MIST : DROPS)
        } else if (tau >= w.fall * 0.92 && tau < w.fall + 0.75) {     // the lip hits the water
          const up = any(1.5, 5.8) * (1.2 - (tau - w.fall)), side = any(-1.6, 1.6)
          pool.add(S.x + any(-0.3, 0.9) * w.sinB, any(0, 0.35), S.z + any(-0.3, 0.9) * w.cosB, w.sinB * (fwd * 0.42 + any(-0.5, 2.6)) + side * w.cosB, up, w.cosB * (fwd * 0.42 + any(-0.5, 2.6)) - side * w.sinB, any(0.25, 0.85), any(0.45, 1.2), rnd() < 0.45 ? MIST : DROPS)
        } else if (tau > w.cave && tau < w.cave + 1.2) {              // the tube caves in and spits
          const [x, z] = restAt(w, s, any(0, S.reach), r.waveX), y = surface(w, x, z, r.waveX, S).y
          pool.add(S.x, y + 0.2, S.z, w.sinB * fwd * 0.7 + w.cosB * any(0, 5), any(1, 4.5), w.cosB * fwd * 0.7 - w.sinB * any(0, 5), any(0.3, 1), any(0.4, 1.1), rnd() < 0.4 ? MIST : DROPS)
        }
      }

      const { pos, right, fwd, up } = pose.board
      for (const e of events) {
        if (e.type === 'fall') pool.splash(r.x, r.y + 0.2, r.z, r.vx * 0.5, r.vz * 0.4, 130, 3.6)
        else if (e.type === 'air') pool.splash(r.x, r.y, r.z, r.vx * 0.6, r.vz * 0.6, 46, 2.4)
        else if (e.type === 'splash') pool.splash(e.x, e.y, e.z, e.vx, e.vz, e.count, e.force)          // a dolphin
      }
      if (r.state !== 'ride' || r.air) return
      // Rail in the water: a fan of drops on the outside of the turn, a thin line of them otherwise.
      const hard = clamp(Math.abs(r.yawRate) / 2.7, 0, 1.6), fast = clamp(r.speed / 13, 0.3, 1.4), rate = (14 + 300 * hard ** 1.7) * fast * dt, out = -Math.sign(r.yawRate) || 1, { rail } = manner(r.board?.shape)
      for (let i = 0; i < rate; i++) {
        if (rnd() > rate - i) break
        const back = any(-0.85, 0.25), edge = out * rail(back), v = any(0.4, 1) * (0.6 + 4.4 * hard) * fast, keep = any(0.25, 0.6)
        pool.fromBoard++
        pool.add(...[0, 1, 2].map(k => pos[k] + fwd[k] * back + right[k] * edge + up[k] * 0.04),
          r.vx * keep + right[0] * out * v + up[0] * v * 0.3, r.vy * 0.4 + any(0.4, 1) * (0.8 + 3.1 * hard), r.vz * keep + right[2] * out * v + up[2] * v * 0.3,
          any(0.07, 0.17 + 0.2 * hard), any(0.3, 0.55 + 0.4 * hard), rnd() < 0.25 ? MIST : DROPS)
      }
    },
  }
  return pool
}

const VERTEX = WAVE_GLSL + SKY_GLSL + GLOW_GLSL + /* glsl */`
layout(location=0) in vec2 aCorner; layout(location=1) in vec4 aPlace; layout(location=2) in vec4 aMove; layout(location=3) in vec2 aLook;
uniform mat4 uViewProj; uniform vec3 uCam; out vec2 vUv; out vec4 vLight; out vec4 vInfo; out float vDepth;
void main() {
  vec3 p = aPlace.xyz, view = normalize(p - uCam), side = normalize(cross(view, vec3(0., 1., 0.))), top = cross(side, view);
  float dist = distance(p, uCam), t = aMove.w, mist = aLook.x, size = aPlace.w * mix(1., .75 + .5 * t, mist);
  // Fast drops stretch along their path.
  vec2 fly = vec2(dot(aMove.xyz, side), dot(aMove.xyz, top)); float v = length(fly); vec2 along = v > .01 ? fly / v : vec2(0., 1.); float pull = (1. - mist) * min(v * .055, .9);
  vec2 c = aCorner; float turn = aLook.y * 6.28 * mist; c = mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * c;
  vec2 o = mix(c, along * c.y * (1. + pull) + vec2(-along.y, along.x) * c.x, 1. - mist) * size;
  p += side * o.x + top * o.y; vUv = aCorner; vInfo = vec4(mist, aLook.y, t, clamp(size / dist * 16., 1., 4.));      // seen from close by, the same lump falls into more and finer drops
  vec3 T = sunThrough(aPlace.xyz); float mu = max(dot(view, uSunDir), 0.);
  vec3 sky = skyAt(vec3(.2, .8, .2), 6.);
  float a = smoothstep(0., .08, t) * pow(1. - t, mist > .5 ? 1.3 : .7) * mix(.95, .30, mist) * smoothstep(.35, 1.3, dist);
  vLight = vec4(haze(sky * .85 + uSunColor * T * (.16 + .9 * pow(mu, 9.)) + uGlow * mix(1.1, .35, mist) * (1. - t) * (1. - t), aPlace.xyz - uCam, dist), a);
  gl_Position = uViewProj * vec4(p, 1.); vDepth = gl_Position.w;
}`
const FRAGMENT = /* glsl */`
in vec2 vUv; in vec4 vLight; in vec4 vInfo; in float vDepth; out vec4 color; uniform sampler2D uFoam, uNoise, uSceneDepth; uniform vec2 uTexel, uClip;
void main() {
  float r2 = dot(vUv, vUv); if (r2 > 1.) discard;
  float d = textureLod(uSceneDepth, gl_FragCoord.xy * uTexel, 0.).r, behind = 2. * uClip.x * uClip.y / (uClip.y + uClip.x - (d * 2. - 1.) * (uClip.y - uClip.x)) - vDepth;
  if (behind < 0.) discard;
  vec2 at = vUv * .09 + vec2(vInfo.y, fract(vInfo.y * 7.31)); float body;
  // A torn sheet of water falling apart into drops: ragged lumps first, fine specks later.
  if (vInfo.x < .5) { vec4 a = texture(uFoam, at * 1.9 * vInfo.w), b = texture(uNoise, at * 1.3); float g = a.g * (.5 + .05 * vInfo.w) + b.r * .3 + a.r * .35 + (1. - r2) * .25 - .025 * (vInfo.w - 1.); body = smoothstep(.66 + .22 * vInfo.z, .95 + .1 * vInfo.z, g) * smoothstep(1., .5, r2); }
  else { float n = texture(uNoise, at * .55).r * .6 + texture(uNoise, at * 1.7).g * .4; body = pow(1. - r2, 1.5) * smoothstep(.15, .85, n); }
  float a = clamp(body * vLight.a, 0., 1.) * smoothstep(0., .25, behind);
  color = vec4(vLight.rgb * a, a);
}`

export function createSpray(gl) {
  const draw = new Program(gl, 'spray', VERTEX, FRAGMENT), place = new Float32Array(CAPACITY * 4), move = new Float32Array(CAPACITY * 4), look = new Float32Array(CAPACITY * 2)
  const quads = mesh(gl, { corner: [0, 2, new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1])], place: [1, 4, place, { divisor: 1 }], move: [2, 4, move, { divisor: 1 }], look: [3, 2, look, { divisor: 1 }] }, null, { dynamic: ['place', 'move', 'look'] })
  return {
    programs: [draw],
    draw(frame, drops, origin) {
      const { data, count } = drops
      if (!count) return
      for (let i = 0; i < count; i++) {
        const o = i * WIDE
        place[i * 4] = data[o] - origin; place[i * 4 + 1] = data[o + 1]; place[i * 4 + 2] = data[o + 2]; place[i * 4 + 3] = data[o + 3]
        move[i * 4] = data[o + 4]; move[i * 4 + 1] = data[o + 5]; move[i * 4 + 2] = data[o + 6]; move[i * 4 + 3] = data[o + 7] / data[o + 8]
        look[i * 2] = data[o + 9]; look[i * 2 + 1] = data[o + 10]
      }
      quads.update('place', place.subarray(0, count * 4)); quads.update('move', move.subarray(0, count * 4)); quads.update('look', look.subarray(0, count * 2))
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false)
      draw.use(frame); quads.draw(count)
      gl.depthMask(true); gl.disable(gl.BLEND)
    },
  }
}
