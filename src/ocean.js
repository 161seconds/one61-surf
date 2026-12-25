// Wind chop: a JONSWAP spectrum turned into displacement and slope maps by an inverse FFT on the GPU, 60 times a second.
import { G, WORLD } from './wave.js'
import { FULLSCREEN, Program, fullscreen, target, texture } from './gl.js'

const N = 128
// Three patches of different size hide the tiling; each one divides WORLD so the coast can wrap round.
export const PATCHES = [WORLD / 12, WORLD / 57, WORLD / 271]
const CUTS = [0, 12 * Math.PI / PATCHES[1], 12 * Math.PI / PATCHES[2], Infinity]
const CHOP = 0.9

export const OCEAN_GLSL = /* glsl */`
uniform sampler2DArray uChop, uSlope;   // (dx, height, dz, fold) and (slope x, slope z, slope squared, fold)
const vec3 PATCH = vec3(${PATCHES.map(p => (1 / p).toFixed(8)).join(', ')});
`

const EVOLVE = /* glsl */`
uniform sampler2D uH0; uniform float uTime;
layout(location=0) out vec4 a; layout(location=1) out vec4 b;
const float SIZE[3] = float[3](${PATCHES.map(p => p.toFixed(6)).join(', ')});
void main() {
  ivec2 p = ivec2(gl_FragCoord.xy), t = ivec2(p.x % ${N}, p.y);
  vec2 k = vec2(t.x < ${N / 2} ? t.x : t.x - ${N}, t.y < ${N / 2} ? t.y : t.y - ${N}) * 6.2831853 / SIZE[p.x / ${N}];
  float l = max(length(k), 1e-4), w = sqrt(${G} * l) * uTime;
  vec4 h0 = texelFetch(uH0, p, 0);
  vec2 e = vec2(cos(w), sin(w));
  vec2 h = vec2(h0.x * e.x - h0.y * e.y, h0.x * e.y + h0.y * e.x) + vec2(h0.z * e.x + h0.w * e.y, h0.w * e.x - h0.z * e.y);
  vec2 ih = vec2(-h.y, h.x);
  // Eight real fields packed as four complex ones.
  a = vec4(ih * k.x / l - h * k.y / l, h - ih * k.x * k.y / l);
  b = vec4(ih * k.x - h * k.y, -h * k.x * k.x / l - ih * k.y * k.y / l);
}`

const FFT = /* glsl */`
uniform sampler2D uA, uB; uniform int uAxis, uSpan;
layout(location=0) out vec4 a; layout(location=1) out vec4 b;
vec4 mul(vec2 w, vec4 z) { return vec4(w.x * z.x - w.y * z.y, w.x * z.y + w.y * z.x, w.x * z.z - w.y * z.w, w.x * z.w + w.y * z.z); }
void main() {
  ivec2 p = ivec2(gl_FragCoord.xy);
  int tile = p.x / ${N} * ${N}, i = uAxis == 0 ? p.x - tile : p.y, k = i % uSpan;
  int j = i / (2 * uSpan) * uSpan + k;
  ivec2 p0 = uAxis == 0 ? ivec2(tile + j, p.y) : ivec2(p.x, j), p1 = p0 + (uAxis == 0 ? ivec2(${N / 2}, 0) : ivec2(0, ${N / 2}));
  float t = 3.14159265 * float(k) / float(uSpan), s = i % (2 * uSpan) < uSpan ? 1. : -1.;
  vec2 w = vec2(cos(t), sin(t)) * s;
  a = texelFetch(uA, p0, 0) + mul(w, texelFetch(uA, p1, 0));
  b = texelFetch(uB, p0, 0) + mul(w, texelFetch(uB, p1, 0));
}`

const RESOLVE = /* glsl */`
uniform sampler2D uA, uB; uniform int uLayer;
layout(location=0) out vec4 chop; layout(location=1) out vec4 slope;
void main() {
  ivec2 p = ivec2(gl_FragCoord.xy) + ivec2(uLayer * ${N}, 0);
  vec4 a = texelFetch(uA, p, 0), b = texelFetch(uB, p, 0);
  vec2 d = 1. + ${CHOP} * b.zw;
  float fold = d.x * d.y - ${(CHOP * CHOP).toFixed(4)} * a.w * a.w;
  vec2 s = b.xy / max(d, .2);
  chop = vec4(${CHOP} * a.x, a.z, ${CHOP} * a.y, fold);
  slope = vec4(s, dot(s, s), fold);
}`

// Wind speed in m/s at 10 m, blowing from the land out to sea.
export function spectrum(wind, seed = 1) {
  const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647
  const gauss = () => Math.sqrt(-2 * Math.log(rnd() + 1e-12)) * Math.cos(2 * Math.PI * rnd())
  const fetch = 6000, alpha = 0.076 * (wind * wind / (fetch * G)) ** 0.22, peak = 22 * (G * G / (wind * fetch)) ** (1 / 3)
  const h0 = PATCHES.map((L, c) => {
    const out = new Float32Array(N * N * 2), dk = 2 * Math.PI / L
    for (let m = 0; m < N; m++) for (let n = 0; n < N; n++) {
      const kx = (n < N / 2 ? n : n - N) * dk, kz = (m < N / 2 ? m : m - N) * dk, k = Math.hypot(kx, kz), g1 = gauss(), g2 = gauss()
      if (k < CUTS[c] || k >= CUTS[c + 1] || k === 0 || n === N / 2 || m === N / 2) continue
      const w = Math.sqrt(G * k), r = Math.exp(-((w - peak) ** 2) / (2 * ((w <= peak ? 0.07 : 0.09) * peak) ** 2))
      const S = alpha * G * G / w ** 5 * Math.exp(-1.25 * (peak / w) ** 4) * 3.3 ** r
      const cos = -kz / k                                          // 1 = straight out to sea
      const spread = (cos > 0 ? 0.55 * cos * cos : 0) + 0.045 * (1 + kx / k)
      const amp = Math.sqrt(S * spread * G / (2 * w) / k * dk * dk / 2) * Math.exp(-((k * 0.012) ** 2))
      out[(m * N + n) * 2] = Math.SQRT1_2 * g1 * amp; out[(m * N + n) * 2 + 1] = Math.SQRT1_2 * g2 * amp
    }
    return out
  })
  const data = new Float32Array(3 * N * N * 4)
  h0.forEach((h, c) => {
    for (let m = 0; m < N; m++) for (let n = 0; n < N; n++) {
      const i = (m * N + n) * 2, j = ((N - m) % N * N + (N - n) % N) * 2
      data.set([h[i], h[i + 1], h[j], -h[j + 1]], (m * 3 * N + c * N + n) * 4)
    }
  })
  return data
}

export function createOcean(gl) {
  const evolve = new Program(gl, 'evolve', FULLSCREEN, EVOLVE), fft = new Program(gl, 'fft', FULLSCREEN, FFT), resolve = new Program(gl, 'resolve', FULLSCREEN, RESOLVE)
  const work = () => { const t = [0, 1].map(() => texture(gl, 3 * N, N, 'rgba16f', { filter: 'nearest' })); return { t, fb: target(gl, t) } }
  const h0 = texture(gl, 3 * N, N, 'rgba32f', { filter: 'nearest' })
  const opts = { layers: 3, wrap: 'repeat', mips: true, aniso: 2 }
  const chop = texture(gl, N, N, 'rgba16f', opts), slope = texture(gl, N, N, 'rgba16f', opts)
  const slices = [0, 1, 2].map(layer => target(gl, [chop, slope], { layer }))
  let a = work(), b = work()
  return {
    programs: [evolve, fft, resolve], uniforms: { uChop: chop, uSlope: slope }, slices,
    setWind(wind) { h0.update(spectrum(wind)) },
    update(time) {
      gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND)
      a.fb.bind(); evolve.use({ uH0: h0, uTime: time }); fullscreen(gl)
      for (const uAxis of [0, 1]) for (let uSpan = 1; uSpan < N; uSpan *= 2) {
        b.fb.bind(); fft.use({ uA: a.t[0], uB: a.t[1], uAxis, uSpan }); fullscreen(gl);
        [a, b] = [b, a]
      }
      slices.forEach((s, uLayer) => { s.bind(); resolve.use({ uA: a.t[0], uB: a.t[1], uLayer }); fullscreen(gl) })
      chop.mipmap(); slope.mipmap()
    },
  }
}
