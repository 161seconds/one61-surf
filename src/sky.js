// Morning sky baked once into a panorama: scattering in the air, then clouds marched on top. Re-baked when the hour changes.
import { FULLSCREEN, Program, fullscreen, target, texture } from './gl.js'

const W = 4096, H = 768, STRIPS = 32
const SUN_POWER = 22

const AIR = /* glsl */`
in vec2 vUv; out vec4 color; uniform vec3 uSunDir;
const float R = 6360e3, TOP = 6430e3; const vec3 BR = vec3(5.8e-6, 13.5e-6, 33.1e-6), BO = vec3(.65e-6, 1.88e-6, .085e-6); const float BM = 4.5e-6;
float hit(vec3 o, vec3 d) { float b = dot(o, d); return -b + sqrt(max(0., b * b - dot(o, o) + TOP * TOP)); }
vec3 depth(vec3 o, vec3 d) { vec3 s = vec3(0.); float ds = hit(o, d) / 8.;
  for (int i = 0; i < 8; i++) { float h = length(o + d * ds * (float(i) + .5)) - R; s += vec3(exp(-h / 8000.), exp(-h / 1200.), max(0., 1. - abs(h - 25e3) / 15e3)) * ds; } return s; }
void main() {
  float az = (vUv.x - .5) * 6.2831853, el = vUv.y * vUv.y * 1.5707963;
  vec3 d = vec3(cos(az) * cos(el), sin(el), sin(az) * cos(el)), o = vec3(0., R + 5., 0.);
  float len = hit(o, d), mu = dot(d, uSunDir), last = 0.; vec3 sum = vec3(0.), od = vec3(0.);
  float g = .78, pr = .0597 * (1. + mu * mu), pm = .119 * ((1. - g * g) * (1. + mu * mu)) / ((2. + g * g) * pow(1. + g * g - 2. * g * mu, 1.5));
  for (int i = 0; i < 32; i++) {
    float t = len * pow((float(i) + 1.) / 32., 2.4), ds = t - last; vec3 p = o + d * (last + ds * .5); last = t;
    float h = length(p) - R; vec3 r = vec3(exp(-h / 8000.), exp(-h / 1200.), max(0., 1. - abs(h - 25e3) / 15e3)) * ds; od += r;
    vec3 q = od + depth(p, uSunDir), T = exp(-(BR * q.x + BM * 1.1 * q.y + BO * q.z));
    vec3 soft = exp(-(BR * (od.x + .35 * q.x) + BM * (od.y + .3 * q.y) + BO * od.z));   // light that has bounced more than once
    sum += T * (BR * r.x * pr + BM * r.y * pm) + soft * (BR * r.x + BM * r.y) * .028;
  }
  color = vec4(sum * ${SUN_POWER}., 1.);
}`

const CLOUDS = /* glsl */`
in vec2 vUv; out vec4 color; uniform sampler2D uAir, uNoise; uniform vec3 uSunDir, uSunColor;
float noise(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); vec2 rg = textureLod(uNoise, (i.xy + vec2(37., 239.) * i.z + f.xy + .5) / 256., 0.).rg; return mix(rg.x, rg.y, f.z); }
float density(vec3 p, int detail) {
  float h = (p.y - 800.) / 1500.;
  if (h < 0. || h > 1.) return 0.;
  float cover = noise(vec3(p.xz / 5200., 3.)) * .6 + noise(vec3(p.xz / 1900., 7.)) * .4;
  cover -= .22 * smoothstep(.86, .985, dot(normalize(p), uSunDir));   // leave the sun a gap
  float d = smoothstep(.5, .78, cover) * smoothstep(0., .12, h) * (1. - smoothstep(.25, 1., h));
  if (d <= 0.) return 0.;
  float n = 0., a = .5; vec3 q = p / 520.;
  for (int i = 0; i < detail; i++) { n += a * noise(q); q = q * 2.17 + 5.3; a *= .5; }
  return clamp(d - (1. - n / (1. - 2. * a)) * .62, 0., 1.);
}
void main() {
  float az = (vUv.x - .5) * 6.2831853, el = vUv.y * vUv.y * 1.5707963;
  vec3 d = vec3(cos(az) * cos(el), sin(el), sin(az) * cos(el));
  vec3 air = texture(uAir, vUv).rgb; float mu = dot(d, uSunDir);
  // Thin high cirrus.
  vec2 c = d.xz / (d.y + .16); float streak = 0., a = .5; vec2 q = c * vec2(.9, 2.6) + 3.;
  for (int i = 0; i < 6; i++) { streak += a * noise(vec3(q, 1.)); q = mat2(1.7, 1.1, -1.1, 1.7) * q; a *= .5; }
  vec3 sky = air + uSunColor * smoothstep(.52, .95, streak) * smoothstep(.04, .3, d.y) * (.022 + .05 * pow(max(mu, 0.), 6.));
  // Trade-wind cumulus.
  float t0 = 800. / max(d.y, .012), t1 = 2300. / max(d.y, .012), far = 34000.;
  vec3 light = vec3(0.); float T = 1.;
  if (t0 < far) {
    t1 = min(t1, far); float ds = (t1 - t0) / 48., t = t0 + ds * hash12(ivec2(gl_FragCoord.xy));
    vec3 amb = textureLod(uAir, vec2(.5, .75), 0.).rgb; float g1 = .72, g2 = -.2;
    float ph = mix((1. - g1 * g1) / pow(1. + g1 * g1 - 2. * g1 * mu, 1.5), (1. - g2 * g2) / pow(1. + g2 * g2 - 2. * g2 * mu, 1.5), .45) * .0796;
    for (int i = 0; i < 48 && T > .02; i++) {
      vec3 p = d * t; float s = density(p, 5);
      if (s > 0.) {
        float shade = 0.; for (int j = 1; j <= 4; j++) shade += density(p + uSunDir * 110. * float(j), 3) * 110.;
        float st = s * .011, sun = exp(-shade * .012) + .22 * exp(-shade * .0025);
        vec3 s0 = uSunColor * sun * (ph + .05) * 1.25 + amb * (.55 + .6 * (p.y - 800.) / 1500.);
        float pass = exp(-st * ds); light += T * (1. - pass) * mix(s0, air, 1. - exp(-t / 26000.)); T *= pass;
      }
      t += ds;
    }
  }
  color = vec4(sky * T + light, T);
}`

const DRAW = /* glsl */`
in vec2 vUv; out vec4 color; uniform mat4 uInvViewProj; uniform vec3 uCam;
void main() {
  vec4 p = uInvViewProj * vec4(vUv * 2. - 1., 1., 1.); vec3 d = normalize(p.xyz / p.w - uCam);
  vec4 s = textureLod(uSky, skyUv(vec3(d.x, max(d.y, .0005), d.z)), 0.); vec3 c = s.rgb;
  float mu = dot(d, uSunDir), disc = smoothstep(.99991, .99997, mu);
  c += uSunColor * s.a * (disc * 40. + .5 * pow(max(mu, 0.), 2600.) + .035 * pow(max(mu, 0.), 220.));
  color = vec4(c, 1.);
}`

export function noiseTexture(gl) {
  let seed = 7; const S = 256, r = new Uint8Array(S * S), data = new Uint8Array(S * S * 4), rnd = () => (seed = seed * 16807 % 2147483647) >> 8 & 255
  for (let i = 0; i < S * S; i++) r[i] = rnd()
  // G repeats R shifted by one slice, so a single fetch blends two layers of 3D noise.
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) data.set([r[y * S + x], r[(y + 239 & 255) * S + (x + 37 & 255)], rnd(), rnd()], (y * S + x) * 4)
  const t = texture(gl, S, S, 'rgba8', { data, wrap: 'repeat', mips: true }); t.mipmap()
  return t
}

// The sun climbs out of the sea ahead and to the left; hour is local time.
export function sunAt(hour) {
  const el = (hour - 5.75) * 13.5 * Math.PI / 180, az = 54 * Math.PI / 180
  const dir = [Math.cos(az) * Math.cos(el), Math.sin(el), -Math.sin(az) * Math.cos(el)]
  const air = 1 / (Math.sin(el) + 0.15 * (el * 180 / Math.PI + 3.885) ** -1.253)
  const color = [0.052, 0.121, 0.266].map(d => SUN_POWER * Math.exp(-(d * 0.85 + 0.012) * air))
  return { dir, color }
}

export function createSky(gl, noiseGlsl, skyGlsl, noise) {
  const air = new Program(gl, 'air', FULLSCREEN, AIR), clouds = new Program(gl, 'clouds', FULLSCREEN, noiseGlsl + CLOUDS), draw = new Program(gl, 'sky', FULLSCREEN, skyGlsl + DRAW)
  const airTex = texture(gl, 512, 128, 'rgba16f', { wrap: 'repeatX' }), airFb = target(gl, [airTex])
  const pano = texture(gl, W, H, 'rgba16f', { wrap: 'repeatX', mips: true }), fb = target(gl, [pano])
  let strip = STRIPS, sun = null
  return {
    programs: [air, clouds, draw], uniforms: { uSky: pano },
    get progress() { return strip / STRIPS },
    setHour(hour) { sun = sunAt(hour); strip = 0; return sun },
    // Draws a few strips per call so the page never freezes.
    bake(strips = 1) {
      if (strip >= STRIPS) return false
      gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND)
      const u = { uSunDir: sun.dir, uSunColor: sun.color, uNoise: noise, uAir: airTex }
      if (strip === 0) { airFb.bind(); air.use(u); fullscreen(gl) }
      fb.bind(); clouds.use(u); gl.enable(gl.SCISSOR_TEST)
      for (; strips-- && strip < STRIPS; strip++) { gl.scissor(strip * W / STRIPS, 0, W / STRIPS, H); fullscreen(gl) }
      gl.disable(gl.SCISSOR_TEST)
      if (strip === STRIPS) pano.mipmap()
      return true
    },
    draw(frame) { draw.use(frame); fullscreen(gl) },
  }
}
