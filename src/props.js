// Everything standing on the beach, floating off it or flying over it, along one kilometre of coast that repeats.
import { WORLD } from './wave.js'
import { Program, mesh, target, texture } from './gl.js'
import { landHeight } from './beach.js'
import { waterAt } from './camera.js'
import { noise, random } from './math.js'
import { SCENES } from './scenes.js'
import { LANTERN, basket, boards, buffalo, bush, cage, dolphin, fisher, floe, gull, house, hut, igloo, junk, kite, lamp, lava, light, palm, parasol, penguin, person, rick, sampan, shell, shophouse, stilt } from './models.js'
import { stones } from './rocks.js'
import { BAY_GLSL, LAMPS, LAMP_GLSL, SKY_GLSL } from './shaders/common.glsl.js'

const wrap = x => ((x % WORLD) + WORLD) % WORLD
const apart = (a, b) => { const d = Math.abs(a.x - b.x); return Math.hypot(Math.min(d, WORLD - d), a.z - b.z) }

// Where everything stands in a place. The beach is laid out the same way everywhere; a place may add things of its own and leave some out.
export function layout(place = SCENES[0], seed = 19) {
  const rnd = random(seed), any = (a, b) => a + (b - a) * rnd()
  const all = { hut: [], parasol: [], boards: [], basket: [], hat: [], swimmer: [], local: [], palm: [], bush: [], boat: [], junk: [], house: [], cabin: [], cage: [], sampan: [], lava: [], lamp: [], squid: [],
    kite: [], rick: [], buffalo: [], stilt: [], shophouse: [], light: [], festive: [], igloo: [], penguin: [], floe: [], crew: [] }
  const put = (kind, x, z, turn = 0, size = 1, roll = 0, lift = 0) => { x = wrap(x); all[kind].push({ x, y: (z > 0 ? landHeight(x, z, place) : 0) + lift, z, turn, size, roll }) }

  // Three lively spots: a surf shack, the fishermen's landing, a row of parasols.
  put('hut', 150, 33, 0.1, 1.15); put('hut', 163, 36, -0.15, 1); put('boards', 143, 26, 0.2); put('boards', 171, 28, -0.3)
  put('hut', 842, 35, 0.05, 1.2)
  for (const [x0, n] of [[185, 5], [790, 8], [866, 5], [330, 3], [610, 2]]) for (let i = 0; i < n; i++) put('parasol', x0 + i * 5.4 + any(-0.5, 0.5), 17 + any(-0.8, 0.8) + (i % 2) * 5, any(-0.15, 0.15) - Math.PI / 2, any(0.95, 1.1))
  for (let i = 0; i < 9; i++) put('basket', 505 + i * 3.6 + any(-0.8, 0.8), 11 + any(-2.5, 4), any(0, 6.3), any(0.95, 1.15), i % 3 === 0 ? 2.85 : any(-0.08, 0.08), i % 3 === 0 ? 0.62 : 0)
  for (let i = 0; i < 3; i++) put('basket', 270 + i * 210 + any(-9, 9), 12, any(0, 6.3))
  for (const [x, z] of [[498, 8], [512, 7], [527, 13], [240, 9], [700, 6]]) put('hat', x, z, any(0, 6.3))
  for (const [x, z] of [[176, 7], [178, 7.8], [345, 6], [800, 6], [812, 9], [872, 7], [150, 20], [960, 8]]) put('swimmer', x, z, any(-2.4, -0.7))
  for (const [x, z] of [[508, 12], [519, 9], [157, 24], [801, 7], [610, 9], [70, 10]]) put('local', x, z, any(0, 6.3))
  for (const [x, z, a] of [[470, -122, 0.7], [548, -138, 0.35], [585, -116, 0.9], [96, -168, 0.5], [905, -150, 0.6]]) put('boat', x, z, a, any(1, 1.2))

  // Palms gather in groves along the dune; bushes fill the ground between them.
  const free = (p, room) => [['hut', 5.5], ['parasol', 3], ['boards', 3.5], ['palm', room]].every(([kind, r]) => all[kind].every(o => apart(p, o) > r))
  for (let i = 0; i < 1500 && all.palm.length < 190; i++) {
    const x = i < 64 ? (i + rnd()) * WORLD / 64 : rnd() * WORLD, z = 25 + 34 * rnd() ** 1.4, grove = noise(x / WORLD * 26, 4.5, 26)
    if ((i < 64 || rnd() < grove * 1.6 - 0.45) && free({ x, z }, 1.8)) put('palm', x, z, any(0, 6.3), any(1.05, 1.75), any(-0.05, 0.05), -0.1)
  }
  for (let i = 0; i < 900 && all.bush.length < 170; i++) { const x = rnd() * WORLD, z = any(29, 66); if (free({ x, z }, 0.9)) put('bush', x, z, any(0, 6.3), any(0.8, 2.1)) }
  for (let i = 0; i < (place.lava ?? 0); i++) for (let k = 0, x0 = (i + any(0.2, 0.8)) / place.lava * WORLD; k < 6; k++) {
    const p = { x: wrap(x0 + any(-7, 7)), z: any(1, 13) }; if (['hut', 'parasol', 'boards', 'basket', 'hat', 'swimmer', 'local'].every(kind => all[kind].every(o => apart(p, o) > 3.2))) put('lava', p.x, p.z, any(0, 6.3), any(0.5, 1.5), any(-0.2, 0.2), -0.12)
  }
  if (place.things) { all.boat = []; for (const p of place.things) put(...p) }
  for (const kind of place.without ?? []) all[kind] = []
  const rocks = stones(place); for (const kind of ['floe', 'crew']) all[kind] = all[kind].filter(p => rocks.every(s => apart(p, s) > s.width * 1.3 + 9.5))          // what drifts has drifted round the icebergs
  Object.values(all).forEach((list, k) => list.forEach((p, i) => { p.seed = (i * 0.618 + k * 0.37) % 1 }))
  return all
}

// Where the lanterns hang, under the eaves of the huts and on poles.
export function lights({ hut, lamp }) {
  const at = ([x, y, z], p) => ({ x: p.x + p.size * (x * Math.cos(p.turn) - z * Math.sin(p.turn)), y: p.y + p.size * y, z: p.z + p.size * (x * Math.sin(p.turn) + z * Math.cos(p.turn)) })
  return [...hut.map(p => at([0, 1.95, -2.2], p)), ...lamp.map(p => at(LANTERN, p))]
}

const PLACE = /* glsl */`
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNormal; layout(location=2) in vec4 aTint; layout(location=3) in vec4 aPlace; layout(location=4) in vec4 aMore; layout(location=5) in vec2 aLeaf;
uniform float uTime, uFlap;
// Turns a point of the model: pitch, roll, then heading.
vec3 turned(vec3 p) {
  float a = aMore.y, b = aMore.z, c = aPlace.w;
  p.xy = mat2(cos(a), sin(a), -sin(a), cos(a)) * p.xy; p.yz = mat2(cos(b), sin(b), -sin(b), cos(b)) * p.yz; p.xz = mat2(cos(c), sin(c), -sin(c), cos(c)) * p.xz; return p;
}
vec3 local() {
  vec3 p = aPos * aMore.x; float s = aMore.w * 6.28, sway = aTint.a;
  p.y += uFlap * sway * aMore.x * (.12 + .42 * sin(uTime * 8. + s) * smoothstep(-.3, .5, sin(uTime * .37 + s * 3.)));
  p = turned(p);
  float gust = .55 + .3 * sin(uTime * .8 + aPlace.x * .04 + s) + .22 * sin(uTime * 2.7 + s * 2. + aPos.x * 1.4 + aPos.z * 1.1);
  return p + (1. - uFlap) * sway * sway * aMore.x * gust * vec3(-.22, -.05, -.38);   // the land breeze leans everything out to sea
}`

const VERTEX = BAY_GLSL + PLACE + LAMP_GLSL + /* glsl */`
uniform mat4 uViewProj; uniform float uPixel; out vec3 vPos, vNormal, vWarm; out vec4 vTint; out float vShade; out vec2 vLeaf;
void main() {
  vec3 p = local(); vPos = bay(aPlace.xyz) + p; vNormal = turned(aNormal); vTint = vec4(aTint.rgb * mix(.86, 1.14, fract(aMore.w * 7.7)), aTint.a);
  vWarm = lampLight(aPlace.xyz + p, vNormal); if (aTint.a > .2) vWarm = max(vWarm, lampLight(aPlace.xyz + p, -vNormal));
  if (aLeaf.x < 0. && uLamp.x > 0.) vPos += vNormal * distance(vPos, uCam) * uPixel;       // a lamp never gets too small to see
  vLeaf = aLeaf; vShade = smoothstep(-.4, 2.2, p.y); gl_Position = uViewProj * vec4(vPos, 1.);
}`
const FRAGMENT = SKY_GLSL + /* glsl */`
in vec3 vPos, vNormal, vWarm; in vec4 vTint; in float vShade; in vec2 vLeaf; out vec4 color; uniform vec3 uCam, uLamp; uniform float uFlap;
void main() {
  vec3 tint = vTint.rgb;
  if (vLeaf.x > .5) {     // a palm frond: keep the leaflets, drop the gaps between them; finer than a pixel they become a narrower strip
    float u = fract(vLeaf.x) - .5, fine = smoothstep(.22, .6, fwidth(vLeaf.x)), wide = mix(.40 * (1. - pow(vLeaf.y, 2.2)) * smoothstep(-.12, .12, vLeaf.y) + .02, .5, fine);
    if (abs(u) > wide || vLeaf.y > 1. - .4 * fine) discard;
    tint *= mix((.78 + .44 * fract(sin(floor(vLeaf.x) * 12.9) * 43758.5)) * (1. + .5 * u), 1., fine);
  }
  vec3 to = vPos - uCam, N = normalize(vNormal); float dist = length(to); if (dot(N, to) > 0.) N = -N;
  float leaf = smoothstep(.27, .5, vTint.a) * (1. - uFlap), d = dot(N, uSunDir);
  vec3 sky = skyAt(normalize(vec3(N.x, max(N.y, 0.) + .15, N.z)), 6.5), ground = uSunColor * vec3(.10, .085, .06) * max(uSunDir.y, .1) + sky * .15;
  vec3 light = uSunColor / PI * (max(d, 0.) * mix(1., .8, leaf) + leaf * (.05 + vec3(.38, .52, .12) * max(-d, 0.))) + mix(ground, sky, .5 + .5 * N.y) * mix(.62, 1., vShade) + vWarm;
  vec3 V = -to / dist, H = normalize(V + uSunDir); light += uSunColor * leaf * .035 * pow(abs(dot(N, H)), 22.);
  if (vLeaf.x < -1.5) light += skyAt(reflect(-V, N), 4.) * .9 + uSunColor * (.05 + .3 * pow(max(dot(N, H), 0.), 30.));
  if (vLeaf.x < -.5 && uLamp.x > 0. && vLeaf.y > 0.) light = vec3(vLeaf.y * (.45 + .55 * max(0., dot(N, V))));          // it shines by itself
  vec3 wet = vec3(0.); if (vLeaf.y < 0.) {          // a dolphin glistens, and the glowing sea clings to it
    float rim = 1. - max(0., dot(N, V)); wet = skyAt(reflect(-V, N), 4.) * (.03 + .45 * pow(rim, 4.)) + uSunColor * .15 * pow(max(dot(N, H), 0.), 90.); light += uGlow * rim * rim * 2.5;
  }
  color = vec4(haze(tint * light + wet, to, dist), 1.);
}`
// Shadows on the sand: every model squashed along the sunlight into a map of the beach seen from above.
const SHADE = { z0: -8, depth: 128, w: 8192, h: 1024 }
export const SHADE_GLSL = /* glsl */`
uniform sampler2D uShade;
float propShade(vec2 p) { float v = (p.y + ${-SHADE.z0}.) / ${SHADE.depth}.; return v < .004 || v > .996 ? 1. : texture(uShade, vec2(p.x / ${WORLD}., v)).r; }
`
const CAST = PLACE + /* glsl */`
uniform vec3 uSunDir; uniform float uShift; out float vDim;
void main() {
  vDim = aLeaf.x > .5 ? .42 : 0.;                       // sun gets through between the leaflets
  vec3 p = local(); vec2 at = aPlace.xz + p.xz - uSunDir.xz / max(uSunDir.y, .2) * max(p.y, 0.);
  gl_Position = vec4((at.x + uShift) / ${WORLD / 2}. - 1., (at.y + ${-SHADE.z0}.) / ${SHADE.depth / 2}. - 1., 0., 1.);
}`

const CLOSE = 75                  // metres from which a palm is drawn with fewer leaves
// What there is to draw: the list in layout(), its model, and how it is drawn. The beach has gulls over it as well, which are not laid out.
// Loose things are nowhere in particular: every picture says where they are. odd: this model is for every other one of them.
const KINDS = [
  ['palm', () => palm(true), { far: CLOSE }], ['palm', () => palm(false), { near: CLOSE }], ['bush', bush], ['parasol', parasol], ['hut', hut], ['boards', boards],
  ['basket', basket], ['hat', () => person(0)], ['swimmer', () => person(1)], ['local', () => person(2)], ['boat', fisher, { afloat: true }], ['junk', junk, { afloat: true }],
  ['house', () => house(0), { afloat: true }], ['cabin', () => house(1), { afloat: true }], ['cage', cage, { afloat: true }], ['sampan', () => sampan(), { afloat: true }], ['lava', lava], ['lamp', lamp], ['squid', () => fisher(true), { afloat: true }], ['gull', gull, { flap: 1 }],
  ['shell', shell, { loose: true }], ['dolphin', dolphin, { loose: true, flap: 1 }],
  ['kite', kite, { afloat: true }], ['rick', rick], ['buffalo', buffalo], ['stilt', stilt], ['shophouse', () => shophouse(0), { odd: 0 }], ['shophouse', () => shophouse(1), { odd: 1 }], ['light', light, { afloat: true }], ['festive', () => sampan(true), { afloat: true }],
  ['igloo', igloo], ['penguin', penguin], ['floe', floe, { afloat: true }], ['crew', () => floe(true), { afloat: true }],
]
export const ROOM = 256           // as many of one kind as there may be
export function createProps(gl) {
  const draw = new Program(gl, 'props', VERTEX, FRAGMENT), cast = new Program(gl, 'props shadow', CAST, 'in float vDim; out vec4 color; void main() { color = vec4(vDim); }')
  const gulls = Array.from({ length: 9 }, (_, i) => ({ x: 0, y: 0, z: 0, turn: 0, size: 1.25, roll: 0, pitch: 0, seed: i * 0.618 % 1 }))
  const kind = (name, model, { near = 0, far = 1e9, flap = 0, afloat = false, loose = false } = {}) => {
    const place = new Float32Array(ROOM * 4), more = new Float32Array(ROOM * 4)
    const m = mesh(gl, { pos: [0, 3, model.pos], nrm: [1, 3, model.nrm], tint: [2, 4, model.col, { normalized: true }], place: [3, 4, place, { divisor: 1 }], more: [4, 4, more, { divisor: 1 }], ...(model.leaf && { leaf: [5, 2, model.leaf] }) }, null, { dynamic: ['place', 'more'] })
    return { name, list: [], near, far, flap, afloat, loose, m, place, more, n: 0 }
  }
  const made = []; let kinds = [], burning = []            // every kind that was ever needed, and those of this place; its lanterns
  const shade = texture(gl, SHADE.w, SHADE.h, 'r8', { wrap: 'repeatX', mips: true }), fb = target(gl, [shade])
  const put = (k, p, x) => { const o = k.n++ * 4; k.place[o] = x; k.place[o + 1] = p.y; k.place[o + 2] = p.z; k.place[o + 3] = p.turn; k.more[o] = p.size; k.more[o + 1] = p.pitch || 0; k.more[o + 2] = p.roll || 0; k.more[o + 3] = p.seed }
  const send = k => { k.m.update('place', k.place.subarray(0, k.n * 4)); k.m.update('more', k.more.subarray(0, k.n * 4)) }
  return {
    programs: [draw, cast], uniforms: { uShade: shade },
    // The first visit to a place builds the models it needs.
    enter(place) {
      const all = layout(place); burning = place.look.uLamp[0] > 0 ? lights(all) : []; all.gull = burning.length ? [] : gulls          // gulls sleep at night
      kinds = KINDS.flatMap(([name, model, how], i) => all[name]?.length || how?.loose ? [Object.assign(made[i] ??= kind(name, model(), how), { list: (all[name] ?? []).filter((_, n) => how?.odd === undefined || n % 2 === how.odd) })] : [])
    },
    // The lanterns nearest to x, three numbers each.
    lamps(x, origin) {
      const near = burning.map(l => { const at = l.x + WORLD * Math.round((x - l.x) / WORLD); return [at - origin, l.y, l.z, Math.abs(at - x)] }).sort((a, b) => a[3] - b[3])
      return Array.from({ length: LAMPS }, (_, i) => near[i]?.slice(0, 3) ?? [0, -1e4, 0]).flat()
    },
    // Run again whenever the sun moves.
    castShadows(sunDir) {
      fb.bind(); gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendEquation(gl.MIN); gl.disable(gl.CULL_FACE); gl.clearColor(1, 1, 1, 1); gl.clear(gl.COLOR_BUFFER_BIT)
      for (const k of kinds) {
        if (k.flap || k.afloat || k.near || k.loose) continue
        k.n = 0; for (const p of k.list) put(k, p, p.x)
        send(k)
        for (const shift of [-WORLD, 0, WORLD]) { cast.use({ uSunDir: sunDir, uShift: shift, uTime: 0, uFlap: 0 }); k.m.draw(k.n) }
      }
      gl.blendEquation(gl.FUNC_ADD); gl.disable(gl.BLEND); shade.mipmap()
    },
    // view: the frame's eye and look direction in world space; origin: where the frame's x starts.
    // flock: where the gulls circle; without it they fly along with the main crest. loose: lists of loose things by name.
    draw(frame, { w, eye, at, waveX, flock, time, loose }, origin) {
      const dx = at[0] - eye[0], dz = at[2] - eye[2], l = Math.hypot(dx, dz) || 1
      for (const b of kinds.flatMap(k => k.afloat ? k.list : [])) if (b.z < 0) {
        const y = (x, z) => waterAt(w, x, z, waveX), c = Math.cos(b.turn), s = Math.sin(b.turn), mid = y(b.x, b.z)
        b.pitch = Math.atan2(y(b.x + c * 3, b.z + s * 3) - mid, 3) * 0.7; b.roll = Math.atan2(y(b.x - s * 2, b.z + c * 2) - mid, 2) * 0.5 + 0.04 * Math.sin(time * 1.1 + b.seed * 9); b.y = mid - 0.05
      }
      gulls.forEach((g, i) => {
        const a = time * (0.10 + 0.012 * i) + i * 2.4, k = 30 + 4 * i, ox = (flock ?? waveX + 95) + i * 9 + k * Math.sin(a), oz = -34 + 0.7 * k * Math.sin(a * 0.73 + i)
        const vx = (flock === undefined ? w.V : 0) + k * (0.10 + 0.012 * i) * Math.cos(a), vz = 0.51 * k * (0.10 + 0.012 * i) * Math.cos(a * 0.73 + i)
        g.x = ox; g.z = oz; g.y = 8.5 + i * 0.9 + 2.5 * Math.sin(time * 0.21 + i * 1.9); g.turn = Math.atan2(vz, vx); g.roll = 0.35 * Math.sin(a * 0.73 + i); g.pitch = 0.1 * Math.cos(time * 0.21 + i * 1.9)
      })
      for (const k of kinds) {
        k.n = 0; if (k.loose) k.list = loose?.[k.name] ?? []
        for (const p of k.list) {
          // The nearest repeat of this thing, counting what lies ahead as nearer than what lies behind.
          const x = k.flap || k.loose ? p.x : p.x + WORLD * Math.round((eye[0] + dx / l * 330 - p.x) / WORLD), ex = x - eye[0], ez = p.z - eye[2], dist = Math.hypot(ex, ez)
          if (dist < k.near || dist >= k.far || (ex * dx + ez * dz) / l < -18 - dist * 0.05) continue
          put(k, p, x - origin)
        }
        if (!k.n) continue
        send(k); draw.use(frame, { uFlap: k.flap }); k.m.draw(k.n)
      }
    },
  }
}
