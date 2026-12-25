// Bloom, exposure and tone curve: turns HDR light into the picture on screen.
import { FULLSCREEN, Program, fullscreen, target, texture } from './gl.js'

const LEVELS = 4
const DOWN = /* glsl */`
in vec2 vUv; out vec4 color; uniform sampler2D uSrc; uniform vec2 uTexel; uniform float uFirst;
vec3 at(vec2 o) { vec3 c = min(textureLod(uSrc, vUv + o * uTexel, 0.).rgb, vec3(60.)); return uFirst > .5 ? c / (1. + max(c.r, max(c.g, c.b)) * .06) : c; }
void main() { color = vec4(at(vec2(0.)) * .25 + (at(vec2(-1., -1.)) + at(vec2(1., -1.)) + at(vec2(-1., 1.)) + at(vec2(1., 1.))) * .125
  + (at(vec2(-2., 0.)) + at(vec2(2., 0.)) + at(vec2(0., -2.)) + at(vec2(0., 2.))) * .0625, 1.); }`
const UP = /* glsl */`
in vec2 vUv; out vec4 color; uniform sampler2D uSrc; uniform vec2 uTexel;
vec3 at(vec2 o) { return textureLod(uSrc, vUv + o * uTexel, 0.).rgb; }
void main() { color = vec4((at(vec2(-1., 0.)) + at(vec2(1., 0.)) + at(vec2(0., -1.)) + at(vec2(0., 1.))) / 6. + (at(vec2(-.6, -.6)) + at(vec2(.6, -.6)) + at(vec2(-.6, .6)) + at(vec2(.6, .6))) / 12., 1.); }`
const FINAL = /* glsl */`
in vec2 vUv; out vec4 color; uniform sampler2D uHdr, uBloom, uNoise; uniform float uExposure, uTime, uWet, uAspect, uWhite; uniform vec2 uTexel; uniform vec3 uFroth;
// Hill's fit of the ACES film curve.
const mat3 IN = mat3(.59719, .076, .0284, .35458, .90834, .13383, .04823, .01566, .83777), OUT = mat3(1.60475, -.10208, -.00327, -.53108, 1.10813, -.07276, -.07367, -.00605, 1.07602);
vec3 film(vec3 c) { c = IN * c; c = (c * (c + .0245786) - .000090537) / (c * (.983729 * c + .432951) + .238081); return clamp(OUT * c, 0., 1.); }
vec3 at(vec2 uv) { return min(textureLod(uHdr, uv, 0.).rgb, vec3(40.)); }
float luma(vec3 c) { float l = dot(c, vec3(.3, .6, .1)) * uExposure * 1.7; return sqrt(l / (1. + l)); }
void main() {
  vec2 uv = vUv;
  if (uWet > .01) {   // drops running down the lens
    for (float k = 0.; k < 2.; k++) {
      float n = 3.2 + 3.7 * k; vec2 g = vec2(uv.x * uAspect, uv.y) * n; g.y += uTime * (.10 + .22 * textureLod(uNoise, vec2((floor(g.x) + 9. * k + .5) / 256., .3), 0.).g) * (1. + k) + k * 5.;
      vec2 id = floor(g), f = fract(g) - .5; vec4 r = textureLod(uNoise, (id + .5 + k * 31.) / 256., 0.);
      vec2 o = (f - (r.rg - .5) * .4) * vec2(1., .74); float size = .22 * (.4 + .6 * r.b) * smoothstep(1.05 - .8 * uWet, 1.25 - .8 * uWet, r.a) + 1e-4, d = length(o) / size;
      if (d < 1.) uv -= o * (1.6 - 1.1 * d * d) * smoothstep(1., .75, d) / n * vec2(1. / uAspect, 1.) * 2.2;     // each drop is a small lens that turns the view over
    }
  }
  // Smooth jagged edges: look for an edge in brightness and blend along it.
  vec3 c = at(uv), n = at(uv + uTexel * vec2(-.5, -.5)), e = at(uv + uTexel * vec2(.5, -.5)), s = at(uv + uTexel * vec2(-.5, .5)), w = at(uv + uTexel * vec2(.5, .5));
  float lc = luma(c), ln = luma(n), le = luma(e), ls = luma(s), lw = luma(w), low = min(lc, min(min(ln, le), min(ls, lw))), high = max(lc, max(max(ln, le), max(ls, lw)));
  if (high - low > max(.03, high * .1)) {
    vec2 d = vec2(-((ln + le) - (ls + lw)), (ln + ls) - (le + lw));
    d = clamp(d / (min(abs(d.x), abs(d.y)) + max((ln + le + ls + lw) * .03, .008)), -6., 6.) * uTexel;
    vec3 a1 = .5 * (at(uv - d / 6.) + at(uv + d / 6.)), a2 = a1 * .5 + .25 * (at(uv - d * .5) + at(uv + d * .5)); float l2 = luma(a2);
    c = l2 < low || l2 > high ? a1 : a2;
  }
  vec3 b = textureLod(uBloom, uv, 0.).rgb;
  c = mix(c, b, .11);
  if (uWhite > 0.) {   // a wall of foam over the lens
    vec2 p = vec2(vUv.x * uAspect, vUv.y); float n = textureLod(uNoise, p * .021 + uTime * vec2(.05, .11), 0.).r * .65 + textureLod(uNoise, p * .06 - uTime * vec2(.09, .16), 0.).g * .35;
    c = mix(c, uFroth * (.6 + .8 * n), smoothstep(1. - uWhite, 1.35 - uWhite, n * .75 + .35 * uWhite));
  }
  vec2 v = (vUv - .5) * vec2(1.1, 1.); c *= 1. - dot(v, v) * .5;
  c = film(c * uExposure * 1.7);
  float l = dot(c, vec3(.3, .6, .1)); c = mix(vec3(l), c, 1.1);
  c = pow(max(c, 0.), vec3(1. / 2.2));
  color = vec4(c + (textureLod(uNoise, gl_FragCoord.xy / 256., 0.).b - .5) / 255., 1.);
}`

export function createPost(gl) {
  const down = new Program(gl, 'down', FULLSCREEN, DOWN), up = new Program(gl, 'up', FULLSCREEN, UP), final = new Program(gl, 'final', FULLSCREEN, FINAL)
  let chain = []
  return {
    programs: [down, up, final],
    resize(w, h) {
      chain.forEach(c => { c.free(); c.colors[0].free() }); chain = []
      w >>= 1; h >>= 1
      for (let i = 0; i < LEVELS; i++) { w = Math.max(1, w >> 1); h = Math.max(1, h >> 1); chain.push(target(gl, [texture(gl, w, h, 'r11')])) }
    },
    draw(hdr, frame, width, height) {
      gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND)
      let src = hdr
      chain.forEach((c, i) => { c.bind(); down.use({ uSrc: src, uTexel: [1 / src.w, 1 / src.h], uFirst: i ? 0 : 1 }); fullscreen(gl); src = c.colors[0] })
      gl.enable(gl.BLEND); gl.blendFunc(gl.CONSTANT_ALPHA, gl.ONE_MINUS_CONSTANT_ALPHA); gl.blendColor(0, 0, 0, 0.62)
      for (let i = LEVELS - 2; i >= 0; i--) { chain[i].bind(); up.use({ uSrc: chain[i + 1].colors[0], uTexel: [1 / chain[i + 1].w, 1 / chain[i + 1].h] }); fullscreen(gl) }
      gl.disable(gl.BLEND)
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, width, height)
      final.use(frame, { uHdr: hdr, uBloom: chain[0].colors[0], uTexel: [1 / hdr.w, 1 / hdr.h], uAspect: width / height }); fullscreen(gl)
    },
  }
}
