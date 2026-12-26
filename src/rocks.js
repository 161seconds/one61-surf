// What stands taller than the palms: limestone towers in the sea and behind the beach, the pair called Trống Mái, black stacks, a smoking
// volcano, heaps of six-sided columns, icebergs.
// The shapes are grown from noise, one metre across and one metre high; every rock is one of them, stretched and turned.
import { WORLD } from './wave.js'
import { Program, mesh } from './gl.js'
import { landHeight } from './beach.js'
import { clamp, cross, mix, noise, norm, random, smooth, sub } from './math.js'
import { BAY_GLSL, SKY_GLSL } from './shaders/common.glsl.js'

const TAU = 2 * Math.PI, wrap = x => ((x % WORLD) + WORLD) % WORLD
const lump = (a, y, cells) => noise(a * cells, y, cells) * 2 - 1        // -1..1, joins up after one turn round the rock

// A closed shape from at(a, t, row): a goes once round (0..1), t from the middle of the underside (0) up the sides to the top (1).
function solid(sides, rows, at) {
  const pos = [at(0, 0, 0)], index = [], ring = (j, k) => j === 0 ? 0 : j === rows ? 1 + (rows - 1) * sides : 1 + (j - 1) * sides + k % sides
  for (let j = 1; j < rows; j++) for (let k = 0; k < sides; k++) pos.push(at(k / sides, j / rows, j))
  pos.push(at(0, 1, rows))
  for (let j = 0; j < rows; j++) for (let k = 0; k < sides; k++) {
    const p = ring(j, k), q = ring(j, k + 1), r = ring(j + 1, k + 1), s = ring(j + 1, k)
    if (j) index.push(p, s, q)
    if (j < rows - 1) index.push(q, s, r)
  }
  const nrm = pos.map(() => [0, 0, 0])
  for (let i = 0; i < index.length; i += 3) {
    const [a, b, c] = [index[i], index[i + 1], index[i + 2]], n = cross(sub(pos[b], pos[a]), sub(pos[c], pos[a]))
    for (const v of [a, b, c]) for (let m = 0; m < 3; m++) nrm[v][m] += n[m]
  }
  return { pos: new Float32Array(pos.flat()), nrm: new Float32Array(nrm.flatMap(norm)), index: new Uint32Array(index) }
}

// Limestone falls off in slabs: sheer sides up to the brow, a different height all round, and a steep crooked top that is overgrown.
const tower = (seed, low, high, sharp, long = 0) => (detail = 1) => solid(Math.round(64 * detail), Math.round(40 * detail), (a, t, row) => {
  if (t === 0) return [0, -0.5, 0]
  const side = a * TAU, brow = mix(low, high, noise(a * 5, seed * 7.1, 5)), up = Math.min(1, t / 0.56), out = 1 - Math.max(0, (t - 0.56) / 0.44)
  const foot = row === 1 ? -0.5 : mix(-0.05, brow, up), split = Math.max(0, lump(a, foot * 1.5 + seed * 2, 11)) ** 1.5
  const r = (1 + long * Math.cos(2 * side) + 0.11 * lump(a, seed * 3.3, 4) + 0.045 * lump(a, foot * 6 + seed, 9) + 0.03 * lump(a, foot * 11, 27) - 0.13 * split) * (1 - 0.17 * up ** 1.6) * out ** 0.85
  const x = Math.cos(side) * r, z = Math.sin(side) * r, knob = out < 1 ? Math.sin(out * Math.PI) * (0.34 * (1 - brow) * (noise(x * 3 + 20, z * 3 + seed * 5, 64) * 2 - 1) + 0.03 * (noise(x * 9 + 20, z * 9 + seed * 9, 64) * 2 - 1)) : 0
  return [x + 0.12 * smooth(0, 1, foot) * Math.cos(seed * 2.4), out < 1 ? brow + (1 - brow) * (1 - out ** sharp) + knob : foot, z + 0.12 * smooth(0, 1, foot) * Math.sin(seed * 2.4)]
})

// A rock from its outline: [height, left end, right end, half the thickness] from the bottom to the top.
const outlined = (rows, seed) => (detail = 1) => solid(Math.round(48 * detail), Math.round(72 * detail), (a, t) => {
  const last = rows.length - 1, at = t * last, i = Math.min(last - 1, Math.floor(at)), f = at - i, k = f * f * (3 - 2 * f), row = rows[i].map((v, n) => mix(v, rows[i + 1][n], n ? k : f)), [y, left, right, thick] = row
  const shut = Math.min(1, 14 * t, 14 * (1 - t)) ** 0.5, c = Math.cos(a * TAU), s = Math.sin(a * TAU), rough = shut * (1 + 0.13 * lump(a, y * 5 + seed, 6) + 0.07 * lump(a, y * 13 + seed, 13) - 0.16 * Math.max(0, lump(a, y * 2.5 + seed * 3, 9)) ** 2)
  return [(left + right) / 2 + (right - left) / 2 * Math.sign(c) * Math.abs(c) ** 0.8 * rough, y + 0.02 * shut * lump(a, y * 9, 8), thick * Math.sign(s) * Math.abs(s) ** 0.8 * rough]
})
// Hòn Trống Mái, the islets that look like a cock and a hen facing each other, each on a foot the waves have gnawed thin.
const COCK = [[-0.5, -0.5, 0.4, 0.4], [-0.02, -0.46, 0.36, 0.38], [0.025, -0.24, 0.16, 0.2], [0.07, -0.26, 0.18, 0.22], [0.13, -0.62, 0.34, 0.4], [0.22, -0.9, 0.46, 0.5], [0.33, -1, 0.52, 0.54], [0.45, -0.98, 0.55, 0.53], [0.56, -0.86, 0.54, 0.47], [0.64, -0.56, 0.5, 0.4], [0.71, -0.24, 0.46, 0.33], [0.78, -0.04, 0.5, 0.28], [0.84, 0.03, 0.78, 0.25], [0.88, 0.07, 0.72, 0.22], [0.93, 0.12, 0.5, 0.18], [0.98, 0.16, 0.44, 0.13], [1, 0.24, 0.36, 0.08]]
const HEN = [[-0.6, -0.5, 0.56, 0.42], [-0.03, -0.44, 0.5, 0.4], [0.03, -0.18, 0.26, 0.2], [0.09, -0.2, 0.3, 0.24], [0.17, -0.44, 0.72, 0.44], [0.28, -0.54, 0.96, 0.54], [0.4, -0.58, 1, 0.56], [0.52, -0.6, 0.86, 0.5], [0.61, -0.58, 0.54, 0.42], [0.69, -0.54, 0.2, 0.34], [0.77, -0.6, 0.02, 0.28], [0.84, -0.84, -0.06, 0.24], [0.89, -0.76, -0.12, 0.2], [0.95, -0.56, -0.2, 0.15], [1, -0.44, -0.3, 0.08]]

// A young cone: steep under the rim, running out in long gullies, with a hole in the top.
const volcano = (detail = 1) => solid(Math.round(110 * detail), Math.round(44 * detail), (a, t) => {
  if (t === 0) return [0, -0.1, 0]
  if (t > 0.9) { const k = (1 - t) / 0.1; return [0.07 * k * Math.cos(a * TAU), 0.9 + 0.08 * k ** 3, 0.07 * k * Math.sin(a * TAU)] }
  const f = t / 0.9, r = mix(1.05, 0.075, f ** 0.8), h = ((1.05 - r) / 0.975) ** 1.75, gully = Math.abs(lump(a, r * 2.2, 31)) * 0.6 + Math.abs(lump(a, r * 4, 67)) * 0.4, flank = Math.sin(Math.min(1, h * 1.15) * Math.PI) ** 0.7
  const y = h - 0.05 * gully * flank + 0.03 * lump(a, 3.3, 4) * smooth(0.75, 1, h), wide = r * (1 + 0.09 * lump(a, 1.7, 5) * (1 - h))
  return [wide * Math.cos(a * TAU), y - 0.1 * (1 - smooth(0, 0.12, f)), wide * Math.sin(a * TAU)]
})

// Lava that shrank into six-sided columns as it cooled. rise(x, z) tells how high the heap is there; each column broke off at a height of its own.
const columns = (seed, rise, fine = 0.056) => (detail = 1) => {
  const pos = [], nrm = [], index = [], rnd = random(seed), size = detail < 1 ? fine * 2.2 : fine, N = Math.ceil(1.15 / size / 1.5), tops = new Map(), at = (i, j) => [i * size * 1.5, (j + (i & 1) / 2) * size * Math.sqrt(3)]
  for (let i = -N; i <= N; i++) for (let j = -N; j <= N; j++) { const [x, z] = at(i, j), top = Math.min(1.08, rise(x, z) + 0.09 * (rnd() - 0.5)); if (Math.hypot(x, z) < 1.02 + 0.12 * rnd() && top > 0.03) tops.set(i * 1e3 + j, top) }
  // Both triangles of a face end at its first corner: that is where the card takes the tone of the face from.
  const put = (points, n) => { const first = pos.length / 3; for (const p of points) { pos.push(...p); nrm.push(...n) } for (let k = 2; k < points.length; k++) index.push(first + k - 1, first + k, first) }
  for (const [key, top] of tops) {
    const i = Math.round(key / 1e3), j = key - i * 1e3, [x, z] = at(i, j), corner = (k, y) => [x + Math.cos(k * TAU / 6) * size, y, z + Math.sin(k * TAU / 6) * size], odd = i & 1
    put([5, 4, 3, 2, 1, 0].map(k => corner(k, top)), [0, 1, 0])
    // Only as much of a side as sticks out above the column next to it.
    ;[[1, odd], [0, 1], [-1, odd], [-1, odd - 1], [0, -1], [1, odd - 1]].forEach(([di, dj], k) => { const low = tops.get((i + di) * 1e3 + j + dj) ?? -0.9, m = (k + 0.5) * TAU / 6; if (low < top) put([corner(k, low), corner(k, top), corner(k + 1, top), corner(k + 1, low)], [Math.cos(m), 0, Math.sin(m)]) })
  }
  return { pos: new Float32Array(pos), nrm: new Float32Array(nrm), index: new Uint32Array(index) }
}
const step = (v, n) => Math.floor(v * n + 0.5) / n                   // the columns of one flow broke at the same few heights

// Ice breaks: every triangle keeps corners of its own, so the light does not run round the edges.
const facets = ({ pos, index }) => {
  const out = new Float32Array(index.length * 3), nrm = new Float32Array(index.length * 3)
  for (let i = 0; i < index.length; i += 3) { const [a, b, c] = [0, 1, 2].map(k => [...pos.subarray(index[i + k] * 3, index[i + k] * 3 + 3)]), n = norm(cross(sub(b, a), sub(c, a))); [a, b, c].forEach((p, k) => { out.set(p, (i + k) * 3); nrm.set(n, (i + k) * 3) }) }
  return { pos: out, nrm, index: Uint32Array.from(index, (_, i) => i) }
}
// A berg from its height over the water at (x, z) in the middle of it: sheer sides, a foot the waves have undercut, and whatever stands on top.
const berg = (seed, crest, long = 0) => (detail = 1) => facets(solid(Math.round(26 * Math.sqrt(detail)), Math.round(15 * Math.sqrt(detail)), (a, t) => {
  if (t === 0) return [0, -0.6, 0]
  const up = Math.min(1, t / 0.5), out = 1 - Math.max(0, (t - 0.5) / 0.5), side = a * TAU, r = (0.84 + long * Math.cos(2 * side) + 0.2 * lump(a, seed * 3.7, 5) + 0.09 * lump(a, seed + up * 3, 11)) * out ** 0.8
  const x = Math.cos(side) * r, z = Math.sin(side) * r, brow = crest(x, z) * (0.9 + 0.1 * noise(x * 7 + 20, z * 7 + seed * 5, 64)), lean = 1 - 0.1 * up + 0.05 * smooth(0.1, 0, Math.abs(up - 0.25))
  return [x * lean, up < 1 ? mix(-0.5, brow, up ** 0.8) : brow, z * lean]
}))

export const STONES = { 'tower 1': tower(1, 0.4, 0.8, 1.5), 'tower 2': tower(2, 0.25, 0.7, 1.25, 0.14), 'tower 3': tower(3, 0.45, 0.8, 1.8), 'tower 4': tower(4, 0.2, 0.6, 1.1, -0.12), stack: tower(7, 0.55, 0.85, 1.3, 0.1), cock: outlined(COCK, 3), hen: outlined(HEN, 8), volcano,
  // Giant's steps down to one side, a hill of them, an organ, and what the sea has left of an old heap
  'columns 1': columns(11, (x, z) => step(clamp(0.50 - 0.60 * x + 0.10 * Math.sin(z * 5), 0.05, 1), 13)), 'columns 2': columns(23, (x, z) => step(clamp(1.04 - 1.05 * Math.hypot(x, z * 1.15) ** 1.25 + 0.05 * Math.sin(x * 9 + z * 5), 0, 1), 11)),
  'columns 3': columns(37, (x, z) => 0.98 * smooth(1.05, 0.5, Math.abs(z * 1.5 + 0.12 * Math.sin(x * 4))) * (0.8 + 0.2 * Math.sin(x * 3 + 1))), 'columns 4': columns(41, (x, z) => step(clamp(0.5 + 0.45 * Math.sin(x * 4.2 + 1) * Math.cos(z * 3.1) - 0.5 * (x * x + z * z), 0.04, 1), 9), 0.075),
  // A table broken off a shelf, a castle, a sail, a wedge that has turned over
  'berg 1': berg(3, (x, z) => 0.84 + 0.1 * x + 0.04 * z, 0.12), 'berg 2': berg(8, (x, z) => Math.max(0.2, 1 - 2.1 * Math.hypot(x + 0.3, z), 0.72 - 1.9 * Math.hypot(x - 0.42, z - 0.1))), 'berg 3': berg(14, (x, z) => Math.max(0.12, 1 - 1.5 * Math.abs(x + 0.12) - 0.9 * Math.abs(z)), -0.08), 'berg 4': berg(21, (x, z) => clamp(0.5 - 0.62 * x + 0.1 * z, 0.08, 1), 0.05),
}

const LAYOUTS = {
  // Islands in three rows, each a tower or two with smaller ones leaning on them, and the same hills on land behind the palms.
  karst(put, rnd) {
    const any = (a, b) => a + (b - a) * rnd(), name = () => `tower ${1 + Math.floor(rnd() * 4)}`
    put('cock', 884, -109, 5.4, 12.6, 0.12); put('hen', 895.5, -107, 4.6, 9.2, 0.05)
    for (const [n, near, far, low, high] of [[5, -225, -330, 48, 92], [6, -400, -560, 80, 140], [6, -640, -900, 110, 180]]) for (let i = 0; i < n; i++) {
      const x = (i + any(0.12, 0.88)) / n * WORLD, z = any(near, far), h = any(low, high), w = h * any(0.36, 0.52)
      put(name(), x, z, w, h)
      for (let k = 0; k < 2; k++) if (rnd() < 0.7) { const a = any(0, TAU), s = any(0.42, 0.75); put(name(), x + Math.cos(a) * w * 1.15, Math.min(near, z + Math.sin(a) * w * 0.8), w * any(0.5, 0.85), h * s) }
    }
    for (let i = 0; i < 5; i++) put(name(), (i + any(0.1, 0.9)) / 5 * WORLD, any(-205, -170), any(5, 9), any(12, 24))
    for (let i = 0; i < 11; i++) { const h = any(45, 105), w = h * any(0.4, 0.55); put(name(), (i + any(0.1, 0.9)) / 11 * WORLD, 90 + w * 1.3 + any(10, 130), w, h) }
  },
  // Black stacks the sea has cut off from the island, in two groups.
  basalt(put) {
    for (const [x, z, w, h] of [[300, -196, 9.5, 41], [318, -187, 5.5, 25], [287, -181, 4, 14], [333, -204, 6.5, 30], [742, -262, 13, 48], [764, -250, 7, 24], [724, -246, 5, 16], [990, -220, 7, 21]]) put('stack', x, z, w, h)
  },
  // Heaps of columns one could step ashore on, walls like organ pipes further out, and the cliff they all broke from behind the beach.
  columns(put, rnd) {
    const any = (a, b) => a + (b - a) * rnd(), name = () => `columns ${1 + Math.floor(rnd() * 4)}`
    for (const [n, x, z, w, h, turn] of [[1, 962, -138, 34, 21, 1.9], [2, 1004, -118, 19, 14, 0.4], [4, 930, -109, 14, 7.5, 1], [4, 985, -106, 11, 6.5, 2.6], [3, 1050, -152, 40, 33, 0.5]]) put(`columns ${n}`, x, z, w, h, turn)
    for (let i = 0; i < 7; i++) { const x = 60 + (i + any(0.15, 0.85)) / 7 * 830, w = any(13, 27), z = -92 - w * 1.3 - any(0, 26); put(name(), x, z, w, w * any(0.55, 0.95)); if (rnd() < 0.7) { const s = any(8, 12); put('columns 4', x + (w + s) * 1.05, Math.min(-90 - s * 1.3, z + any(-6, 12)), s, any(6, 8.5)) } }
    for (let i = 0; i < 7; i++) put(i % 3 ? 'columns 3' : 'columns 2', (i + any(0.1, 0.9)) / 7 * WORLD, any(-420, -240), any(36, 62), any(34, 66), any(-0.5, 0.5))
    for (let i = 0; i < 12; i++) { const w = any(24, 44); put(i % 2 ? 'columns 3' : 'columns 2', (i + any(0.1, 0.9)) / 12 * WORLD, 82 + w * 1.3 + any(0, 46), w, any(17, 38), any(-0.35, 0.35)) }
  },
  // Ice that has come off the land: castles and wedges near enough to see the cracks, broken shelf as flat as a table at the horizon.
  ice(put, rnd) {
    const any = (a, b) => a + (b - a) * rnd(), name = () => `berg ${1 + Math.floor(rnd() * 4)}`
    for (const [n, x, z, w, h] of [[2, 905, -205, 34, 34], [4, 965, -168, 17, 14], [3, 1010, -300, 44, 46], [1, 850, -330, 62, 24]]) put(`berg ${n}`, x, z, w, h)
    for (const [n, near, far, low, high] of [[6, -130, -250, 9, 24], [5, -300, -520, 24, 52]]) for (let i = 0; i < n; i++) { const h = any(low, high), w = h * any(0.8, 1.5); put(name(), (i + any(0.1, 0.9)) / n * 780 + 20, Math.min(-92 - w * 1.3, any(near, far)), w, h) }
    for (let i = 0; i < 6; i++) put('berg 1', (i + any(0.1, 0.9)) / 6 * WORLD, any(-1250, -640), any(95, 180), any(38, 62))
  },
}
// Every rock of a place, along the kilometre of coast that repeats: which shape, where, half its width and its height in metres.
export function stones(place) {
  const all = [], rnd = random(29)
  LAYOUTS[place.rocks]?.((name, x, z, width, height, turn = rnd() * TAU) => { x = wrap(x); all.push({ name, x, y: z < 0 ? 0 : landHeight(x, z, place) - 2, z, width, height, turn, seed: all.length * 0.618 % 1 }) }, rnd)
  return all
}

const VERTEX = BAY_GLSL + /* glsl */`
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNormal; layout(location=2) in vec4 aPlace; layout(location=3) in vec4 aSize;    // x, y, z, turn; half the width, height, seed, how coarse the pattern on it is: 24 for a mountain, 1 for an island, less for a small rock
uniform mat4 uViewProj; out vec3 vPos, vNormal, vRock; flat out float vScale, vAshore, vTone;
void main() {
  vAshore = step(0., aPlace.z); vTone = fract(sin(dot(aPos.xz, vec2(127.1, 311.7))) * 43758.5); mat2 turn = mat2(cos(aPlace.w), sin(aPlace.w), -sin(aPlace.w), cos(aPlace.w));
  vec3 p = aPos * aSize.xyx, n = normalize(aNormal / aSize.xyx); vRock = p + aSize.z * 397.; vScale = aSize.w;
  p.xz = turn * p.xz; n.xz = turn * n.xz; vNormal = n;
  vPos = (vScale > 9. ? aPlace.xyz : bay(aPlace.xyz)) + p; gl_Position = uViewProj * vec4(vPos, 1.);
}`
const HEAD = SKY_GLSL + /* glsl */`
in vec3 vPos, vNormal, vRock; flat in float vScale, vAshore, vTone; out vec4 color; uniform sampler2D uNoise; uniform vec3 uCam, uBounce, uThick, uGround[9], uStone[2]; uniform float uPixel;
float noise(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); vec2 rg = textureLod(uNoise, (i.xy + vec2(37., 239.) * i.z + f.xy + .5) / 256., 0.).rg; return mix(rg.x, rg.y, f.z); }
// A lump of so many metres fades away before it gets smaller than a pixel.
#define ROUGH(at, size) mix(noise((at) / size), .5, smoothstep(.3, 1., px / size))
void main() {
  vec3 to = vPos - uCam, N = normalize(vNormal), p = vRock / vScale; float dist = length(to), px = dist * uPixel / vScale, y = vPos.y / vScale;
`
const STONE = /* glsl */`
  bool mountain = vScale > 9.;
  float a = noise(p / 14.), b = ROUGH(p + 40., 5.), c = ROUGH(p + 80., 1.8), d = ROUGH(p + 17., .6), n = a * .42 + b * .3 + c * .18 + d * .1;
  float tears = ROUGH(p * vec3(1., .10, 1.) + 20., 2.1) * .5 + ROUGH(p * vec3(1., .16, 1.) + 60., .8) * .3 + d * .2, crack = smoothstep(.055, .0, abs(ROUGH(p * vec3(1., .35, 1.) + 9., 4.) - .5)) * smoothstep(1.6, .5, px);
  // Stone with dark tears where the rain runs down, cracks, and rust in places.
  vec3 stone = mix(uStone[0], uStone[1], smoothstep(.32, .66, tears * .65 + b * .35)); stone = mix(stone, uStone[1] * vec3(.86, .62, .39), .5 * smoothstep(.58, .78, noise(p / 9. + 7.) * .7 + tears * .3)) * (1. - .6 * crack);
  // Bushes: round heads with dark gaps between them.
  float crown = abs(ROUGH(p + 11., 4.2) * 2. - 1.) * .6 + abs(ROUGH(p + 33., 1.7) * 2. - 1.) * .4; vec3 leaves = mix(uGround[6], uGround[7], smoothstep(.02, .55, crown)) * mix(.75, 1.35, a);
  float green = smoothstep(.34, .48, N.y * .8 + (n - .5) * 1.8 + .30);
  if (mountain) { stone = mix(vec3(.060, .055, .056), vec3(.20, .115, .085), smoothstep(.35, .7, tears) * smoothstep(300., 1000., vPos.y)); green = smoothstep(620., 260., vPos.y + (n - .5) * 900.); }
  else if (y < 18.) {                      // black where the sea reaches, bleached above it, bushes from there up
    float wet = vPos.y + (c - .5) * 1.4; stone *= mix(.25, 1., smoothstep(1.2, 2.1, wet)) * (1. + .4 * smoothstep(1.7, 2.3, wet) * smoothstep(5., 2.6, wet)); green *= smoothstep(3., 15., y + (b - .5) * 14.);
  }
  vec3 base = mix(stone, leaves, green);
  N = normalize(N + mix(vec3(tears - .5, (b - .5) * .7, c - .5) * 1.2, vec3(c - .5, crown * .9 - .1, d - .5) * 1.2, green));
  float sun = max(dot(N, uSunDir), 0.); vec3 sky = skyAt(normalize(vec3(N.x, max(N.y, .12), N.z)), 6.5);
  vec3 low = uBounce * dot(skyAt(vec3(.1, .9, .1), 6.), vec3(.5)) * (.5 - .5 * N.y) * exp(-max(vPos.y, 0.) / 22.);     // light thrown up by the water
  float deep = mix(.55, 1., smoothstep(.25, .55, n)) * mix(1., smoothstep(.0, .3, crown), .55 * green);
  color = vec4(haze(base * (sky * deep + low + uSunColor * sun * deep / PI), to, dist), 1.);
}`
// Columns: smooth sides, cut across where they cooled in steps, black where the sea washes them and gold with lichen where it does not reach.
const COLUMN = /* glsl */`
  p = vRock; px = dist * uPixel; float a = noise(p / 11.), b = ROUGH(p + 40., 2.6), c = ROUGH(p + 80., .7), flank = 1. - smoothstep(.3, .7, N.y);
  float cut = p.y / 1.7 + 1.3 * noise(vec3(p.xz / 2.3, 5.)), joint = flank * smoothstep(.07, .0, abs(fract(cut) - .5)) * smoothstep(.35, .08, px);
  vec3 stone = mix(uStone[0], uStone[1], smoothstep(.25, .75, a * .45 + b * .35 + c * .2)) * mix(1.35, 1., flank) * (1. - .55 * joint) * mix(.62, 1.38, vTone);
  float dry = smoothstep(2.4, 5.5, vPos.y + (b - .5) * 3.), lichen = smoothstep(.46, .70, noise(p / 5.) * .6 + c * .4) * dry; stone = mix(stone, vec3(.40, .25, .06), lichen * mix(.72, .34, flank));
  stone *= mix(.32, 1., smoothstep(1.1, 2.2, vPos.y + (c - .5) * 1.4)); float green = vAshore * (1. - flank) * smoothstep(9., 15., vPos.y + (b - .5) * 8.);
  vec3 base = mix(stone, mix(uGround[4], uGround[5], c) * mix(.8, 1.2, a), green); N = normalize(N + vec3(b - .5, (c - .5) * .6, a - .5) * .22);
  float sun = max(dot(N, uSunDir), 0.); vec3 sky = skyAt(normalize(vec3(N.x, max(N.y, .12), N.z)), 6.5), low = uBounce * dot(skyAt(vec3(.1, .9, .1), 6.), vec3(.5)) * (.5 - .5 * N.y) * exp(-max(vPos.y, 0.) / 14.);
  color = vec4(haze(base * (sky * mix(1., .62, flank) + low + uSunColor * sun / PI), to, dist), 1.);
}`
// Ice: snow on whatever is flat, blue in the cracks and where it is old, and the light that went in comes out on the other side.
const ICE = /* glsl */`
  p = vRock; px = dist * uPixel; float a = noise(p / 17.), b = ROUGH(p * vec3(1., .22, 1.) + 40., 3.4), c = ROUGH(p + 80., 1.1), snow = smoothstep(.42, .72, N.y + (c - .5) * .3);
  float crack = smoothstep(.06, .0, abs(ROUGH(p * vec3(1., .3, 1.) + 9., 7.) - .5)) * (1. - snow), foot = smoothstep(3.4, .4, vPos.y + (b - .5) * 2.);
  vec3 ice = mix(uStone[1], uStone[0], clamp(.75 * smoothstep(.35, .8, a * .5 + b * .5) + .7 * crack + .55 * foot, 0., 1.)), base = mix(ice, vec3(.86, .89, .93), snow);
  N = normalize(N + vec3(b - .5, (c - .5) * .5, a - .5) * mix(.45, .25, snow)); float sun = dot(N, uSunDir); vec3 V = -to / dist, sky = skyAt(normalize(vec3(N.x, max(N.y, .12), N.z)), 6.5);
  vec3 low = uBounce * dot(skyAt(vec3(.1, .9, .1), 6.), vec3(.6)) * (.5 - .5 * N.y) * exp(-max(vPos.y, 0.) / 12.), through = uSunColor * uThick * (1. - snow) * (.022 + .05 * max(-sun, 0.) + .05 * pow(max(dot(-V, uSunDir), 0.), 4.)) + uSunColor * vec3(.036, .040, .044) * snow;
  vec3 c0 = base * (sky + low + uSunColor * max(sun, 0.) / PI) + through; c0 = mix(c0, skyAt(normalize(vec3(reflect(-V, N).x, abs(reflect(-V, N).y) + .02, reflect(-V, N).z)), 3.), (1. - snow) * (.03 + .5 * pow(1. - max(dot(N, V), 0.), 4.)));
  color = vec4(haze(c0, to, dist), 1.);
}`
const PAINT = { columns: COLUMN, ice: ICE }

// Smoke from the mountain, on a sheet that faces the eye: it climbs from the vent, bends over in the land breeze and drifts out to sea.
const SHEET = /* glsl */`
layout(location=0) in vec2 aCorner; uniform mat4 uViewProj; uniform vec3 uCam, uVent; out vec2 vAt; out vec3 vPos; flat out vec2 vSun; uniform vec3 uSunDir;
void main() {
  vec3 to = uVent - uCam, left = normalize(vec3(to.z, 0., -to.x)); vAt = mix(vec2(-420., -260.), vec2(3300., 1800.), aCorner); vSun = normalize(vec2(dot(uSunDir, left), uSunDir.y));
  vPos = uVent + left * vAt.x + vec3(0., vAt.y, 0.); gl_Position = uViewProj * vec4(vPos, 1.);
}`
const SMOKE = SKY_GLSL + /* glsl */`
in vec2 vAt; in vec3 vPos; flat in vec2 vSun; out vec4 color; uniform sampler2D uNoise; uniform vec3 uCam; uniform float uTime;
float noise(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); vec2 rg = textureLod(uNoise, (i.xy + vec2(37., 239.) * i.z + f.xy + .5) / 256., 0.).rg; return mix(rg.x, rg.y, f.z); }
float thick(vec2 at) {
  float s = max(at.x, 0.), wide = 100. + .19 * s, off = abs(at.x - at.y * at.y / 374.) / sqrt(1. + at.y * at.y * 2.86e-5);      // from the middle of the plume, a parabola lying on its side
  vec3 q = vec3((at - uTime * vec2(16., 9.)) / 210., uTime * .012); float n = 0., a = .5;
  for (int i = 0; i < 4; i++) { n += a * noise(q); q = q * 2.07 + 3.1; a *= .5; }
  return smoothstep(.05, .6, 1. - off / wide + (n / .9375 - .5) * 2.1) * exp(-s / 2200.) * smoothstep(3300., 1500., s) * smoothstep(-260., -60., at.y) * smoothstep(1800., 1350., at.y);
}
void main() {
  float a = thick(vAt); if (a < .004) discard;
  vec3 to = vPos - uCam; float lit = exp(-1.8 * thick(vAt + vSun * 130.) - 1.2 * thick(vAt + vSun * 320.));
  color = vec4(haze(vec3(.30, .27, .26) * (skyAt(vec3(.1, .9, .1), 6.) * .8 + uSunColor * (.03 + .30 * lit)), to, length(to) * .35), min(a * 1.2, .96));
}`

const FAR = 620, SIGHT = 2900           // metres from which a rock is drawn with fewer triangles, and from which the haze hides it
export function createRocks(gl) {
  let draw = null, smoke = null, sheet = null, all = [], mountain = null; const kinds = {}, drawn = {}, ROOM = 128
  const kind = (name, detail) => kinds[name + detail] ??= (({ pos, nrm, index }) => {
    const place = new Float32Array(ROOM * 4), size = new Float32Array(ROOM * 4)
    return { n: 0, place, size, m: mesh(gl, { pos: [0, 3, pos], nrm: [1, 3, nrm], place: [2, 4, place, { divisor: 1 }], size: [3, 4, size, { divisor: 1 }] }, index, { dynamic: ['place', 'size'] }) }
  })(STONES[name](detail))
  return {
    get programs() { return [...Object.values(drawn), smoke].filter(Boolean) },
    // Those that cannot be used yet without stopping the picture.
    get pending() { return this.programs.filter(p => !p.ready) },
    // Only places with rocks need the programs that paint them, each kind of rock one of its own.
    sew(place) { const paint = PAINT[place.rocks] ? place.rocks : 'stone'; if (place.rocks || place.mountain) draw = drawn[paint] ??= new Program(gl, `rocks: ${paint}`, VERTEX, HEAD + (PAINT[paint] ?? STONE)); if (place.mountain) smoke ??= new Program(gl, 'smoke', SHEET, SMOKE) },
    enter(place) { this.sew(place); all = stones(place); mountain = place.mountain },
    // After the sky, which stands behind it.
    drawSmoke(frame, { eye }, origin) {
      if (!mountain || !smoke.ready) return
      sheet ??= mesh(gl, { corner: [0, 2, new Float32Array([0, 0, 1, 0, 0, 1, 0, 1, 1, 0, 1, 1])] })
      gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.enable(gl.DEPTH_TEST); gl.depthMask(false)
      smoke.use(frame, { uVent: [eye[0] - origin + mountain.x, mountain.height * mountain.smoke, mountain.z] }); sheet.draw(); gl.depthMask(true); gl.disable(gl.BLEND)
    },
    draw(frame, { eye, at }, origin) {
      if (!all.length && !mountain || !draw.ready) return
      const dx = at[0] - eye[0], dz = at[2] - eye[2], l = Math.hypot(dx, dz) || 1, used = new Set()
      const put = (s, x, far) => { const k = kind(s.name, far ? 0.5 : 1), o = k.n * 4; if (k.n === ROOM) return; k.n++; used.add(k); k.place.set([x - origin, s.y ?? 0, s.z, s.turn ?? 0], o); k.size.set([s.width, s.height, s.seed ?? 0, s === mountain ? 24 : clamp(s.height / 60, 0.28, 1)], o) }
      for (const s of all) for (let x = s.x + WORLD * Math.ceil((eye[0] - SIGHT - s.x) / WORLD); x < eye[0] + SIGHT; x += WORLD) {
        const ex = x - eye[0], ez = s.z - eye[2], dist = Math.hypot(ex, ez)
        if ((ex * dx + ez * dz) / l > -s.width * 1.3 - dist * 0.05) put(s, x, dist > FAR)
      }
      if (mountain) put(mountain, eye[0] + mountain.x)
      draw.use(frame); for (const k of used) { k.m.update('place', k.place.subarray(0, k.n * 4)); k.m.update('size', k.size.subarray(0, k.n * 4)); k.m.draw(k.n); k.n = 0 }
    },
  }
}
