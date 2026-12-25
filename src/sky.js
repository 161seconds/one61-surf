// The sky of a place, baked into a panorama: scattering in the air, then clouds marched on top. Re-baked when the hour or the place changes.
import { FULLSCREEN, Program, fullscreen, target, texture } from './gl.js'

const W = 4096, H = 768, STRIPS = 32
const SUN_POWER = 22, MOON = [0.095, 0.150, 0.265], NIGHT_AIR = [0.040, 0.072, 0.135]     // how much weaker the moon lights the land and the air: at night the eye takes white light for blue

const AIR = /* glsl */`
in vec2 vUv; out vec4 color; uniform vec3 uSunDir, uPower; uniform float uMie;
const float R = 6360e3, TOP = 6430e3; const vec3 BR = vec3(5.8e-6, 13.5e-6, 33.1e-6), BO = vec3(.65e-6, 1.88e-6, .085e-6);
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
    vec3 q = od + depth(p, uSunDir), T = exp(-(BR * q.x + uMie * 1.1 * q.y + BO * q.z));
    vec3 soft = exp(-(BR * (od.x + .35 * q.x) + uMie * (od.y + .3 * q.y) + BO * od.z));   // light that has bounced more than once
    sum += T * (BR * r.x * pr + uMie * r.y * pm) + soft * (BR * r.x + uMie * r.y) * .028;
  }
  color = vec4(sum * uPower, 1.);
}`

// What only the night has, in programs of its own, so that nobody waits for them on the way to a sunny beach.
const MILKY_WAY = /* glsl */`{         // with its lanes of dust
    const vec3 POLE = vec3(.130, .356, .925); float b = dot(d, POLE), n = 0., a = .5; vec3 q = d * 4.; for (int i = 0; i < 6; i++) { n += a * noise(q); q = q * 2.13 + 7.7; a *= .5; }
    float lane = smoothstep(.40, .62, n + .1 * noise(d * 23.)) * exp(-pow((b + .015) / .075, 2.)), grain = .7 + .6 * noise(d * 170.) * noise(d * 90. + 5.);
    sky += (vec3(.50, .64, 1.) * exp(-pow(b / .21, 2.)) * (.25 + n) + vec3(1., .80, .62) * exp(-pow(b / .075, 2.)) * n) * (1. - .85 * lane) * grain * smoothstep(0., .35, d.y) * .30;
  }`
const BOATS = /* glsl */`for (int i = 0; i < 9; i++) {      // squid boats with bright lamps, strung along the horizon
    float at = -.30 - .17 * float(i) - .11 * hash12(ivec2(i, 3)), x = (az - at) / .0016, y = (el - .0030 - .0016 * hash12(ivec2(i, 7))) / .0013;
    light += vec3(.80, 1., .86) * (14. * exp(-x * x - y * y) + .22 * exp(-(x * x + y * y) * .012)) * (.35 + hash12(ivec2(i, 11)));
  }`
const STARS = /* glsl */`
// Stars: one in each cell of a grid laid over a cube round the eye. Most are too faint to see, as in the real sky.
vec3 stars(vec3 d) {
  vec3 a = abs(d); int k = a.x > a.y && a.x > a.z ? 0 : a.y > a.z ? 1 : 2; vec2 q = (k == 0 ? d.yz / a.x : k == 1 ? d.xz / a.y : d.xy / a.z) * 60., c = floor(q); if (d[k] < 0.) k += 3;
  ivec2 id = ivec2(c) + 400 * (k + 1); vec2 place = hash22(id), kind = hash22(id + 9000), o = (q - c - .2 - .6 * place) / 60. / max(uPixel, .0009);
  float shine = clamp(.05 * pow(1. - .9999 * kind.x, -.8) - .16, 0., 8.) * (1. - .3 * (1. - d.y) * (1. + sin(uTime * (2. + 5. * kind.y) + 40. * place.x)));
  return shine * exp(-dot(o, o) * 1.2) * mix(vec3(1., .78, .58), vec3(.62, .78, 1.), kind.y) * smoothstep(.0, .22, d.y);
}
// The moon stands larger than it is, as it does in memory, with its dark seas.
vec4 moon(vec3 d) {
  vec3 side = normalize(cross(uSunDir, vec3(0., 1., 0.))); vec2 p = vec2(dot(d, side), dot(d, cross(side, uSunDir))) / .026; float r = length(p), rim = uPixel / .026; if (r > 1. + rim || dot(d, uSunDir) < 0.) return vec4(0.);
  vec2 q = p / (1. + .35 * sqrt(max(0., 1. - r * r))) * 2.6 + 40.; float seas = smoothstep(.47, .66, fbm(q, 256, 5) + .10 * (p.y - p.x)), craters = fbm(q * 5., 256, 3);
  return vec4(vec3(1., .97, .90) * mix(1.15, .42, seas) * mix(.80, 1.10, craters) * (.72 + .28 * sqrt(max(0., 1. - r * r))), smoothstep(1. + rim, 1. - rim, r));
}`

const CLOUDS = night => /* glsl */`
in vec2 vUv; out vec4 color; uniform sampler2D uAir, uNoise; uniform vec3 uSunDir, uSunColor; uniform float uCover; uniform vec2 uDrift;
float noise(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); vec2 rg = textureLod(uNoise, (i.xy + vec2(37., 239.) * i.z + f.xy + .5) / 256., 0.).rg; return mix(rg.x, rg.y, f.z); }
float density(vec3 p, int detail) {
  float h = (p.y - 800.) / 1500.;
  if (h < 0. || h > 1.) return 0.;
  vec2 at = p.xz + uDrift; float cover = noise(vec3(at / 5200., 3.)) * .6 + noise(vec3(at / 1900., 7.)) * .4;
  cover -= .22 * smoothstep(.86, .985, dot(normalize(p), uSunDir));   // leave the sun a gap
  float d = smoothstep(.5, .78, cover + uCover) * smoothstep(0., .12, h) * (1. - smoothstep(.25, 1., h));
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
  ${night ? MILKY_WAY : ''}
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
  ${night ? BOATS : ''}
  color = vec4(sky * T + light, T);
}`

const DRAW = night => /* glsl */`
in vec2 vUv; out vec4 color; uniform mat4 uInvViewProj; uniform vec3 uCam; uniform float uTime, uPixel;
${night ? STARS : ''}
void main() {
  vec4 p = uInvViewProj * vec4(vUv * 2. - 1., 1., 1.); vec3 d = normalize(p.xyz / p.w - uCam);
  vec4 s = textureLod(uSky, skyUv(vec3(d.x, max(d.y, .0005), d.z)), 0.); vec3 c = s.rgb;
  float mu = max(dot(d, uSunDir), 0.);
  ${night ? 'vec4 m = moon(d); c = mix(c + stars(d) * s.a, uSunColor * m.rgb * .75, m.a * s.a) + uSunColor * s.a * (.10 * pow(mu, 1400.) + .022 * pow(mu, 90.));'
    : 'c += uSunColor * s.a * (smoothstep(.99991, .99997, mu) * 40. + .5 * pow(mu, 2600.) + .035 * pow(mu, 220.));'}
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
  return { dir, color, power: [SUN_POWER, SUN_POWER, SUN_POWER], night: 0 }
}
// The moon follows the same way in the evening, a great deal weaker.
export function moonAt(hour) {
  const { dir, color } = sunAt(5.75 + (hour - 18.6) * 0.85)
  return { dir, color: color.map((c, i) => c * MOON[i]), power: NIGHT_AIR.map(c => c * SUN_POWER), night: 1 }
}

export function createSky(gl, noiseGlsl, skyGlsl, noise) {
  const air = new Program(gl, 'air', FULLSCREEN, AIR), sewn = []
  const sew = night => sewn[night] ??= { clouds: new Program(gl, night ? 'night clouds' : 'clouds', FULLSCREEN, noiseGlsl + CLOUDS(night)), draw: new Program(gl, night ? 'night sky' : 'sky', FULLSCREEN, (night ? noiseGlsl : '') + skyGlsl + DRAW(night)) }
  const airTex = texture(gl, 512, 128, 'rgba16f', { wrap: 'repeatX' }), airFb = target(gl, [airTex])
  const pano = texture(gl, W, H, 'rgba16f', { wrap: 'repeatX', mips: true }), fb = target(gl, [pano])
  let strip = STRIPS, paint = null, now = null
  return {
    uniforms: { uSky: pano },
    // The programs for a day (0) or a night (1), as soon as somebody needs them.
    sew,
    get programs() { return [air, ...sewn.flatMap(Object.values)] },
    // Those that cannot be used yet without stopping the picture.
    get pending() { return this.programs.filter(p => !p.ready) },
    get progress() { return strip / STRIPS },
    // light: where the sun or the moon stands, its colour, how bright it is above the air, and whether it is night.
    set({ dir, color, power, night }, air) { now = sew(night); paint = { uSunDir: dir, uSunColor: color, uPower: power, uNoise: noise, uAir: airTex, ...air }; strip = 0 },
    // Draws a few strips per call so the page never freezes. True as long as there is something left to do.
    bake(strips = 1) {
      if (strip >= STRIPS) return false
      if (this.pending.length) return true
      gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND)
      if (strip === 0) { airFb.bind(); air.use(paint); fullscreen(gl) }
      fb.bind(); now.clouds.use(paint); gl.enable(gl.SCISSOR_TEST)
      for (; strips-- && strip < STRIPS; strip++) { gl.scissor(strip * W / STRIPS, 0, W / STRIPS, H); fullscreen(gl) }
      gl.disable(gl.SCISSOR_TEST)
      if (strip === STRIPS) pano.mipmap()
      return true
    },
    draw(frame) { if (!now.draw.ready) return; now.draw.use(frame); fullscreen(gl) },
  }
}
