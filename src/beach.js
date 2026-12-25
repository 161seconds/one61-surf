// The coast: seabed, sand, dunes and the hills of the place, repeating every WORLD metres along the beach.
import { WORLD } from './wave.js'
import { Program, mesh } from './gl.js'
import { noise, smooth } from './math.js'
import { SCENES } from './scenes.js'
import { BAY_GLSL, LAMP_GLSL, LINES_GLSL, SHADOW_GLSL, SKY_GLSL } from './shaders/common.glsl.js'
import { WAVE_GLSL } from './shaders/wave.glsl.js'

const COLS = 320

// Height of the land z metres behind the shoreline. The first ninety are the same in every place.
export function landHeight(x, z, { hills } = SCENES[0]) {
  const u = x / WORLD
  const beach = 3.1 * (1 - Math.exp(-z * 0.033))
  const dunes = smooth(24, 52, z) * (1 - smooth(120, 200, z)) * (noise(u * 34, z / 17, 34) * 1.5 + noise(u * 90, z / 7, 90) * 0.35)
  return beach + dunes + hills(x, z)
}

const VERTEX = BAY_GLSL + WAVE_GLSL + /* glsl */`
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNormal;
uniform mat4 uViewProj; uniform float uTile;
out vec3 vPos, vNormal, vGround;
void main() {
  vec3 p = aPos + vec3((uTile + float(gl_InstanceID) - 1.) * ${WORLD}., 0., 0.); float d = abs(p.x - uCam.x);
  vNormal = aNormal;
  if (p.z < 0.) {                        // the seabed comes from the wave's own table, so it moves when the player shapes it
    float s = -p.z, h = lutRow(0, s).w;
    p.y -= min(h, s * .19); vNormal.z -= (lutRow(0, s + .5).w - lutRow(0, s - .5).w) * aNormal.y;
  } else p.y = mix(p.y, -6., smoothstep(1350., 1950., d));      // the bay ends in a headland
  vGround = p; vPos = bay(p); gl_Position = uViewProj * vec4(vPos, 1.);
}`

// What lies on the land behind the beach. Each of these starts from the sand and from noise that repeats every 49 m (n1), 7 m (n2), 1.1 m (n3)
// and 512 m (n4), 256 grains to a repeat; p is the spot along the beach and up from the water. It sets base, the colour, and may turn the normal N, make the
// ground wet (gloss) or let it shine by itself (shine).
export const GROUNDS = {
  // Vegetation creeps over the dunes and covers the hills.
  plain: /* glsl */`
  float green = smoothstep(38., 62., p.y + (n1.g - .5) * 26. + (n2.r - .5) * 12.);
  float forest = smoothstep(95., 170., p.y + (n1.b - .5) * 50.);
  vec3 grass = mix(uGround[4], uGround[5], n2.g * .6 + n1.b * .4);
  float crown = texture(uNoise, p * ${11 / 1024}).r * .5 + texture(uNoise, p * ${25 / 1024}).g * .3 + n1.a * .2;
  vec3 trees = mix(uGround[6], uGround[7], smoothstep(.25, .8, crown)) * mix(.8, 1.25, n4.r);
  base = mix(mix(sand, grass, green), trees, forest);
  N = normalize(N + vec3(n2.r - .5, 0., n2.g - .5) * .35 * near * (1. - forest) + vec3(crown - .5, 0., n1.a - .5) * 1.3 * forest);`,

  // Red sand combed by the wind, with thin scrub at the foot of it; the steep side is where it slides.
  dunes: /* glsl */`
  float red = smoothstep(40., 74., p.y + (n1.g - .5) * 26.), steep = smoothstep(.93, .80, N.y);
  float comb = sin(p.x * 1.0308350 + p.y * .21 + n1.r * 7.) * smoothstep(900., 200., dist);          // a crest every 6 m
  base = mix(sand, mix(uGround[4], uGround[5], clamp(n4.r * .5 + n1.r * .3 + n2.g * .2 + .3 * steep, 0., 1.)) * (1. + .05 * comb), red);
  float scrub = smoothstep(.56, .66, n1.b * .55 + n2.r * .45) * smoothstep(40., 52., p.y) * smoothstep(175., 105., p.y); base = mix(base, mix(uGround[6], uGround[7], n2.g), scrub);
  N = normalize(N + vec3(n2.r - .5, 0., n2.g - .5) * .35 * near + vec3(.9, 0., .3) * .10 * comb * red + vec3(n2.b - .5, 0., n2.a - .5) * .9 * scrub);`,

  // Rice on steps cut along the slopes: gold where it is ripe, green where it is not, stubble where the harvest is in, and here and there water.
  terraces: /* glsl */`
  float rice = smoothstep(86., 100., p.y + (n1.g - .5) * 8.), high = vGround.y / 4.2, level = floor(high), f = high - level, w = fwidth(high) * .8, far = smoothstep(.22, .8, w);
  float along = (p.x + .4 * p.y) / 32. + 7.31 * level, edge = fract(along), side = min(edge, 1. - edge) * 32.; vec4 kind = textureLod(uNoise, (vec2(mod(floor(along), 32.), level) + .5) / 256., 0.);
  vec3 crop = mix(uGround[4], uGround[5], kind.r); crop = mix(crop, mix(crop, vec3(.26, .34, .04), .75), step(.80, kind.b)); crop = mix(crop, vec3(.40, .29, .13), step(kind.b, .10)); float pool = step(.10, kind.b) * step(kind.b, .16) * (1. - far);
  float bank = max(smoothstep(.27 + w, .27 - w, f), .85 * smoothstep(.9, .3, side + 6. * w)), foot = smoothstep(.09 + w, 0., min(f, 1. - f)) * (1. - far);
  vec3 step1 = mix(mix(crop * mix(.80, 1.14, f) * (.9 + .2 * n2.r), vec3(.05, .07, .06), pool), mix(uGround[6], uGround[7], .4 + .6 * n2.g) * 1.2, bank) * (1. - .45 * foot), field = mix(step1, mix(crop, uGround[7], .28), far);
  float top = smoothstep(118., 150., vGround.y + (n1.b - .5) * 36.), crown = texture(uNoise, p * ${11 / 1024}).r * .5 + texture(uNoise, p * ${25 / 1024}).g * .3 + n1.a * .2; field = mix(field, mix(uGround[6], uGround[7], smoothstep(.25, .8, crown)) * .8, top);          // the woods are left standing on the summits
  vec3 grass = mix(uGround[7], uGround[5], n2.g * .35); float green = smoothstep(38., 62., p.y + (n1.g - .5) * 26. + (n2.r - .5) * 12.);
  base = mix(mix(sand, grass, green), field, rice); gloss = pool * (1. - bank) * (1. - top) * rice;
  N = normalize(mix(N, normalize(N + vec3(0., .55, 0.) * (1. - bank)), rice * (1. - far)) + vec3(n2.r - .5, 0., n2.g - .5) * .30 * near * (1. - gloss) + vec3(crown - .5, 0., n1.a - .5) * 1.2 * top * rice);`,

  // Snow, and bare rock where it is too steep for it to lie.
  snow: /* glsl */`
  float rock = smoothstep(.70, .52, N.y + (n1.r - .5) * .34 + (n2.g - .5) * .24 + (n4.b - .5) * .20) * smoothstep(100., 170., p.y);
  base = mix(mix(uGround[0], uGround[1], n1.r) * (1. + grain * .05), sand, under); base = mix(base, mix(uGround[4], uGround[5], n4.g), smoothstep(60., 130., p.y)); base = mix(base, mix(uGround[6], uGround[7], n1.g * .5 + n2.b * .5), rock);
  N = normalize(N + vec3(n1.r - .5, 0., n1.b - .5) * .16 * (1. - rock) + vec3(n2.r - .5, 0., n2.g - .5) * mix(.10 * near, 1.5, rock));
  shine = uSunColor * (vec3(.036, .040, .044) * (1. - rock) * (1. - under) + smoothstep(.955, .99, n3.b) * smoothstep(.55, .75, n2.b) * near * .10);          // light that comes back out of it, and crystals that catch the sun`,

  // Nothing but its own map.
  lines: /* glsl */`
  base = mix(uGround[4], uGround[5], smoothstep(0., 90., vGround.y)) * smoothstep(-6., 2., vGround.y);
  float net = max(lines(p / 32.), .55 * lines(p / 8.)) * smoothstep(30., 70., p.y), beach = .30 * lines(p / 2.) * smoothstep(74., 40., p.y) * smoothstep(-.6, .6, vGround.y);
  shine = mix(uGrid.zxy, uGrid, smoothstep(20., 190., vGround.y)) * (net * (.55 + smoothstep(10., 160., vGround.y)) + beach);`,
}
const FRAGMENT = ground => WAVE_GLSL + SKY_GLSL + SHADOW_GLSL + LAMP_GLSL + (ground === 'lines' ? LINES_GLSL : '') + /* glsl */`
in vec3 vPos, vNormal, vGround; out vec4 color;
uniform sampler2D uNoise, uFoam; uniform vec3 uCam, uGround[9], uGrid; uniform float uTime;
void main() {
  vec3 view = vPos - uCam; float dist = length(view); vec2 p = vGround.xz;
  if (vPos.y < -1. && dist > 110.) { color = vec4(skyAt(vec3(.2, .8, .2), 6.) * .3 + uSunColor * uSunDir.y * .05, 1.); return; }   // far seabed: nobody can see it
  vec4 n1 = texture(uNoise, p * ${21 / 1024}), n2 = texture(uNoise, p * ${140 / 1024}), n3 = texture(uNoise, p * ${931 / 1024}), n4 = texture(uNoise, p / 512.);
  vec3 N = normalize(vNormal);
  float grain = (n2.r - .5) * .5 + (n3.g - .5) * .5, near = exp(-dist / 90.);
  float under = smoothstep(.2, 1.4, -vPos.y);
  vec3 sand = mix(mix(uGround[0], uGround[1], n1.r), uGround[2], under) * (1. + grain * .22);
  vec3 base = sand, shine = vec3(0.); float gloss = 0.;${GROUNDS[ground]}
  if (p.y < 14.) {
    float wash = 1. - smoothstep(2., 7.5 + 2. * sin(uTime * .55 + p.x * .018408), p.y + (n1.r - .5) * 3.);
    base *= mix(vec3(1.), uGround[3], wash * (1. - under)); gloss = wash * smoothstep(-.3, 0., vPos.y);
  }
  float depth = max(0., -vPos.y);
  float reef = smoothstep(1., 2.6, depth) * smoothstep(.44, .62, n4.g * .5 + n1.r * .36 + n2.g * .14);
  base = mix(base, uGround[8] * (.6 + n2.r), reef * .8);
  vec3 sky = skyAt(normalize(vec3(N.x, max(N.y, .15), N.z)), 6.5);
  float sun = max(dot(N, uSunDir), 0.) * mix(.12, 1., propShade(p)) * riderShadow(vPos);
  if (depth > 0.) {   // sunlight focused by the ripples above
    float a = texture(uFoam, p * ${146 / 1024} + uTime * .017).r, b = texture(uFoam, p * ${197 / 1024} - uTime * .021).r;
    sun *= mix(1., .55 + 1.8 * pow(min(a, b) * 1.25, 3.) * exp(-depth * .25), smoothstep(0., .15, depth));
  }
  vec3 c = base * (sky * 1.05 + uSunColor * sun / PI + lampLight(vGround, N)) + shine;
  if (gloss > 0.) c += uGlow * gloss * (.10 * n2.g + 2.2 * smoothstep(.80, .97, n3.b) * smoothstep(.45, .7, n2.b)) * near;     // sparks the last ripple leaves on the sand
  vec3 V = -view / dist;
  c = mix(c, skyAt(normalize(reflect(-V, normalize(mix(N, vec3(0., 1., 0.), .7)))), 4.), gloss * (.06 + .7 * pow(1. - max(V.y, 0.), 6.)));
  color = vec4(haze(c, view, dist), 1.);
}`

export function createBeach(gl, shadeGlsl) {
  let draw = null; const drawn = {}, rows = []
  const sew = ({ ground = 'plain' }) => { draw = drawn[ground] ??= new Program(gl, `land: ${ground}`, VERTEX, shadeGlsl + FRAGMENT(ground)) }
  for (let z = -22000; z < -140; z *= 0.62) rows.push(z)
  for (let z = -130; z < -12; z += 4) rows.push(z)
  for (let z = -12; z < 0; z += 1.6) rows.push(z)
  for (let z = 0; z < 26; z += 1.6) rows.push(z)
  for (let z = 26, d = 2; z < 900; z += d, d *= 1.055) rows.push(z)
  const R = rows.length, C = COLS + 1, idx = new Uint32Array((R - 1) * COLS * 6)
  for (let j = 0, k = 0; j < R - 1; j++) for (let i = 0; i < COLS; i++) { const p = j * C + i, q = p + C; idx.set([p, q, p + 1, p + 1, q, q + 1], k); k += 6 }
  const built = new Map()                                           // land by the shape of its hills
  function build(place) {
    const pos = new Float32Array(R * C * 3), nrm = new Float32Array(R * C * 3), height = (x, z) => z < 0 ? -0.35 * noise(x / WORLD * 60, z / 9, 60) * smooth(4, 20, -z) : landHeight(x, z, place)
    rows.forEach((z, j) => {
      for (let i = 0; i < C; i++) {
        const x = i / COLS * WORLD, k = (j * C + i) * 3, y = height(x, z), e = z > 95 ? 6 : 1.2
        pos.set([x, y, z], k)
        const nx = height(x - e, z) - height(x + e, z), nz = height(x, z - e) - height(x, z + e), l = Math.hypot(nx, 2 * e, nz)
        nrm.set([nx / l, 2 * e / l, nz / l], k)
      }
    })
    return mesh(gl, { pos: [0, 3, pos], nrm: [1, 3, nrm], tile: [2, 1, new Float32Array(3), { divisor: 1 }] }, idx)
  }
  let land = null
  return {
    get programs() { return Object.values(drawn) },
    // Those that cannot be used yet without stopping the picture.
    get pending() { return this.programs.filter(p => !p.ready) },
    // The first visit to a place builds its land, which takes a moment.
    enter(place) { sew(place); land = built.get(place.hills) ?? build(place); built.set(place.hills, land) },
    draw(frame) { if (!draw.ready) return; draw.use(frame, { uTile: Math.round(frame.uCam[0] / WORLD - 0.35) }); land.draw(3) },
  }
}
