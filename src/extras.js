// What the surfer can wear over the clothes: a checked scarf, sunglasses, a conical hat, a string of flowers, a rubber duck.
// Each is a handful of surfaces bent out of formulas on the body as it was modelled (body.js), and carried from there.
import { BONES, J, boneMatrices, skinAt } from './body.js'
import { createDangle } from './dangle.js'
import { add, clamp, cross, dot, mix, norm, random, scale, smooth, sub } from './math.js'

// Whatever is worn hangs on a place: a bone, the collar (half chest, half head), the waist, or a link of something loose.
const bone = name => BONES.indexOf(name), HEAD = bone('head'), COLLAR = BONES.length, WAIST = COLLAR + 1, LINKS = WAIST + 1
// What the shader draws on a surface (surfer.js).
export const GRAIN = { plain: 0, leaf: 1, lens: 2, check: 3, petal: 4, vinyl: 5, seam: 6 }
const TURN = 2 * Math.PI, E = 1e-3

const lean = p => { const [x, y, z] = p, d = skinAt(x, y, z); return norm([skinAt(x + E, y, z) - d, skinAt(x, y + E, z) - d, skinAt(x, y, z + E) - d]) }      // straight out of the body
const lay = (p, gap) => { for (let i = 0; i < 6; i++) p = add(p, lean(p), gap - skinAt(...p)); return p }                 // so many metres from the skin
// A smooth line through the points for t from 0 to 1; a closed one goes round and round.
const through = (points, closed = false) => t => {
  const n = points.length, x = t * (closed ? n : n - 1), i = closed ? Math.floor(x) : clamp(Math.floor(x), 0, n - 2), f = x - i, [a, b, c, d] = [-1, 0, 1, 2].map(k => points[closed ? (i + k + n) % n : clamp(i + k, 0, n - 1)])
  return b.map((_, k) => b[k] + 0.5 * f * (c[k] - a[k] + f * (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k] + f * (3 * b[k] - a[k] - 3 * c[k] + d[k]))))
}
const mirrored = half => [...half, ...half.slice(1, -1).reverse().map(([x, y, z]) => [-x, y, z])]       // a loop from its right half
const once = f => { const known = new Map(); return u => { if (!known.has(u)) known.set(u, f(u)); return known.get(u) } }          // what only depends on u is worked out once
const along = (line, u) => norm(sub(line(u + E), line(u - E)))
// Formulas for the surfaces: a pipe round a line, a ball, a band that lies flat on what it goes round.
const pipe = (line, radius, up, high = 1) => (u, v) => { const d = along(line, u), s = norm(cross(d, up)), a = TURN * v, r = radius(u, a); return add(add(line(u), s, r * Math.cos(a)), cross(s, d), r * high * Math.sin(a)) }
const ball = (c, r) => (u, v) => { const a = TURN * u, b = Math.PI * (v - 0.5); return [c[0] + r[0] * Math.sin(a) * Math.cos(b), c[1] + r[1] * Math.sin(b), c[2] + r[2] * Math.cos(a) * Math.cos(b)] }
const band = (line, width, middle) => (u, v) => { const p = line(u); return add(p, norm(cross(along(line, u), sub(p, middle))), (v - 0.5) * width) }

// Collects surfaces into one mesh.
function tailor() {
  const pos = [], nrm = [], tint = [], grain = [], place = [], index = []
  return {
    // at(u, v): the point for u and v from 0 to 1, drawn in nu by nv cells. on, colour, uv: what carries it, its paint and where it lies in the pattern.
    sheet(nu, nv, at, { on = () => [HEAD, HEAD, 0], colour, shine = 0.3, kind = GRAIN.plain, uv = () => [0, 0] }) {
      const first = pos.length / 3, slope = (u, v) => cross(sub(at(u + E, v), at(u - E, v)), sub(at(u, v + E), at(u, v - E)))
      for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
        const u = i / nu, v = j / nv, n = slope(u, v), flat = Math.hypot(...n) < 1e-11, c = typeof colour === 'function' ? colour(u, v) : colour       // the poles of a ball and the end of a wire have no slope of their own
        pos.push(...at(u, v)); nrm.push(...norm(flat ? slope(mix(u, 0.5, 0.02), mix(v, 0.5, 0.05)) : n)); tint.push(...c, shine); grain.push(...uv(u, v), kind); place.push(...on(u, v))
        if (i && j) { const a = first + (j - 1) * (nu + 1) + i - 1, b = a + 1, d = a + nu + 1; index.push(a, b, d + 1, a, d + 1, d) }
      }
    },
    done: () => ({ ...Object.fromEntries(Object.entries({ pos, nrm, tint, grain, place }).map(([k, v]) => [k, new Float32Array(v)])), index: new Uint16Array(index) }),
  }
}

// Things that hang loose: rest is their line on the standing body, out what faces away from it there.
const strand = (of, first, rest, o) => ({ of, first, rest, out: rest.map(lean), ...o })
const TAILS = [[0.017, 0.09, 10, 0.033], [-0.012, -0.17, 8, 0.034]].reduce((all, [x, slant, n, gap]) => {
  const first = LINKS + all.reduce((s, t) => s + t.rest.length, 0)
  return [...all, strand('khan-ran', first, Array.from({ length: n }, (_, i) => lay([x + slant * i * gap, 1.405 - i * gap, 0.11], 0.02)), { held: i => i < 1, holder: COLLAR, drag: 3.2, room: 0.011 })]
}, [])
const BEADS = 28, lei = (() => {
  const line = through(mirrored([[0, 1.44, -0.1], [0.075, 1.452, -0.085], [0.122, 1.475, -0.02], [0.12, 1.43, 0.05], [0.106, 1.35, 0.1], [0.078, 1.25, 0.11], [0.04, 1.19, 0.11], [0, 1.17, 0.11]]).map(p => lay(p, 0.018)), true), fine = Array.from({ length: 401 }, (_, i) => line(i / 400)), run = [0]
  for (let i = 1; i < fine.length; i++) run.push(run[i - 1] + Math.hypot(...sub(fine[i], fine[i - 1])))
  return strand('vong-hoa', LINKS + TAILS.reduce((s, t) => s + t.rest.length, 0), Array.from({ length: BEADS }, (_, i) => fine[run.findIndex(l => l >= run.at(-1) * i / BEADS)]), { held: i => Math.min(i, BEADS - i) < 5, holder: bone('chest'), closed: true, drag: 0.7, room: 0.016 })
})()
const STRANDS = [...TAILS, lei]
export const PLACES = { collar: COLLAR, waist: WAIST, links: LINKS, count: lei.first + BEADS }

const MODELS = {
  // A folded cloth of black and white squares, knotted in front.
  'khan-ran'(b) {
    const cloth = { colour: [0.80, 0.78, 0.72], shine: 0.04, kind: GRAIN.check }, on = () => [COLLAR, COLLAR, 0]
    // Twice round the neck, flat on the shoulders, with folds that run round slowly.
    for (const [gap, thick, wide, ...half] of [[0.0135, 0.0105, 0.024, [0, 1.462, 0.06], [0.045, 1.475, 0.045], [0.068, 1.50, 0], [0.05, 1.505, -0.05], [0, 1.495, -0.08]], [0.018, 0.0125, 0.027, [0, 1.418, 0.085], [0.05, 1.436, 0.07], [0.092, 1.474, 0.018], [0.088, 1.486, -0.035], [0.045, 1.476, -0.085], [0, 1.464, -0.1]]]) {
      const line = through(mirrored(half).map(p => lay(p, gap)), true), turns = Math.round(gap * 200), lie = once(u => { const c = line(u), n = lean(c); return [c, n, norm(cross(n, along(line, u)))] })
      b.sheet(52, 14, (u, v) => { const [c, n, down] = lie(u), a = TURN * v, f = 1 + 0.16 * Math.sin(3 * a + TURN * turns * u) + 0.10 * Math.sin(5 * a - TURN * 5 * u); return add(add(c, n, thick * f * Math.cos(a)), down, wide * f * Math.sin(a)) }, { ...cloth, on, uv: (u, v) => [0.13 * v + 0.10 * u, 0.5 * u + 1] })
    }
    const knot = lay([0.004, 1.415, 0.1], 0.021)
    b.sheet(14, 9, (u, v) => { const p = ball(knot, [0.026, 0.021, 0.018])(u, v); return add(p, sub(p, knot), 0.10 * Math.sin(TURN * 2 * u + 5 * v)) }, { ...cloth, on, uv: (u, v) => [0.14 * u, 0.06 * v + 1] })
    for (const { rest, first } of TAILS) {
      const line = through(rest), n = rest.length - 1, gap = Math.hypot(...sub(rest[1], rest[0])), long = n + 0.03 / gap       // counted in links; the fringe goes on past the last one
      b.sheet(Math.ceil(long * 2), 8, (u, v) => {
        const x = u * long, t = Math.min(x, n) / n, end = Math.max(0, x - n) * gap, wide = mix(0.04, 0.108, smooth(0, 4, x)), p = add(line(t), along(line, Math.min(t, 1 - E)), end)
        return add(p, [(v - 0.5) * wide, 0, 0.0075 * Math.cos(TURN * 1.6 * v + 0.6 + first) * mix(1, 0.45, u)])
      }, { ...cloth, on: u => { const x = Math.min(u * long, n), i = Math.min(Math.floor(x), n - 1); return [first + i, first + i + 1, x - i] }, uv: (u, v) => [0.13 * v, (1 - u) * long * gap] })
    }
  },
  // Thick black frames; the lenses mirror the sky.
  'kinh-den'(b) {
    const frame = { colour: [0.012, 0.011, 0.012], shine: 1.5 }, wrap = x => 0.1175 - 1.9 * x * x, spot = (x, y, z = 0) => [x, 1.637 + y, wrap(x) + z]
    for (const s of [-1, 1]) {
      // A rounded square, wider on top
      const edge = (a, r) => { const c = Math.cos(a), d = Math.sin(a), q = r * (Math.abs(c) ** 3 + Math.abs(d) ** 3) ** (-1 / 3), y = 0.0205 * d * q; return [s * (0.0355 + (0.0252 + 0.11 * y) * c * q), y] }
      b.sheet(26, 4, (u, v) => spot(...edge(-TURN * u, v), 0.0014 * (1 - v * v)), { colour: [0.010, 0.012, 0.016], shine: 1.7, kind: GRAIN.lens })
      b.sheet(30, 7, pipe(u => spot(...edge(TURN * u, 1)), (u, a) => 0.0033 + 0.0016 * smooth(0, 1, Math.sin(TURN * u)), [0, 0, 1], 1.1), frame)
      b.sheet(16, 6, pipe(through([[s * 0.0605, 1.6485, 0.1095], [s * 0.078, 1.65, 0.075], [s * 0.0935, 1.651, 0.035], [s * 0.1012, 1.65, 0], [s * 0.102, 1.643, -0.022], [s * 0.0985, 1.618, -0.04]]), u => 0.0023 * Math.sqrt(Math.max(0, 1 - (2 * u - 1) ** 12)), [0, 1, 0], 2.1), frame)
    }
    b.sheet(6, 6, pipe(u => { const x = (u - 0.5) * 0.024; return spot(x, 0.0075 - 14 * x * x) }, () => 0.0032, [0, 0, 1]), frame)
  },
  // Palm leaves sewn onto bamboo hoops, tied under the chin with a ribbon of purple silk.
  'non-la'(b) {
    const RIM = 0.205, HIGH = 0.186, LOW = 1.642, TILT = 0.15, mid = [0, 1.72, -0.012], tip = ([x, y, z]) => { const h = y - mid[1], c = Math.cos(TILT), s = Math.sin(TILT); return [x, mid[1] + h * c + z * s, mid[2] + z * c - h * s] }
    b.sheet(64, 8, (u, v) => { const r = RIM * (1 - 0.985 * v); return tip([r * Math.sin(TURN * u), LOW + HIGH * v, r * Math.cos(TURN * u)]) }, { colour: [0.80, 0.70, 0.46], shine: 0.22, kind: GRAIN.leaf, uv: (u, v) => [u, v] })
    b.sheet(64, 6, pipe(u => tip([RIM * Math.sin(TURN * u), LOW, RIM * Math.cos(TURN * u)]), () => 0.0042, [0, 1, 0]), { colour: [0.50, 0.34, 0.15] })
    b.sheet(8, 6, ball(tip([0, LOW + HIGH, 0]), [0.007, 0.008, 0.007]), { colour: [0.56, 0.42, 0.22] })
    const half = [[0.112, 1.70, 0.01], [0.104, 1.65, 0.014], [0.101, 1.61, 0.018], [0.084, 1.57, 0.028], [0.058, 1.533, 0.045], [0.028, 1.511, 0.064]], line = through([...half, [0, 1.506, 0.070], ...half.map(([x, y, z]) => [-x, y, z]).reverse()])
    b.sheet(40, 2, band(line, 0.017, [0, 1.62, 0]), { colour: [0.24, 0.05, 0.30], shine: 0.5 })
  },
  // White frangipani and pink bougainvillea in turns, here and there a leaf.
  'vong-hoa'(b) {
    const rnd = random(41), clear = p => skinAt(...p) < 0.003 ? lay(p, 0.003) : p, between = (a, c, t) => a.map((x, k) => mix(x, c[k], t))
    lei.rest.forEach((c, i) => {
      const on = () => [lei.first + i, lei.first + i, 0], out = lei.out[i], run = norm(sub(lei.rest[(i + 1) % BEADS], lei.rest[(i - 1 + BEADS) % BEADS])), side = cross(out, run), hand = i % 2 ? 1 : -1
      const flower = (petals, long, wide, cup, at, colour) => {
        const face = norm(add(add(out, side, hand * at), run, (rnd() - 0.5) * 0.9)), x = norm(cross(face, run)), y = cross(face, x), a0 = rnd() * TURN, heart = add(add(c, side, hand * at * 0.014), face, 0.006)
        for (let k = 0; k < petals; k++) {
          const a = a0 + k / petals * TURN, dir = add(scale(x, Math.cos(a)), y, Math.sin(a)), across = cross(face, dir)
          b.sheet(2, 4, (u, v) => clear(add(add(add(heart, dir, long * v), across, (2 * u - 1) * wide * Math.sin(Math.PI * Math.max(0, 0.1 + 0.88 * v) ** 1.25)), face, cup * Math.sin(2.4 * v) + (u - 0.5) * 0.007)), { on, colour: (u, v) => colour(v), shine: 0.12, kind: GRAIN.petal })
        }
      }
      flower(5, 0.027, 0.0118, 0.007, 0.55, v => between([0.93, 0.50, 0.03], [0.86, 0.84, 0.76], smooth(0.12, 0.55, v)))
      flower(3, 0.024, 0.0150, 0.011, -0.75, v => between([0.80, 0.42, 0.42], [0.66, 0.025, 0.25], smooth(0.02, 0.3, v)))
      if (i % 3 === 0) flower(2, 0.036, 0.0100, 0.002, -0.2, v => between([0.10, 0.20, 0.04], [0.04, 0.13, 0.03], v))
    })
  },
  'phao-vit'(b) {
    const yellow = [0.93, 0.58, 0.025], orange = [0.86, 0.20, 0.015], C = 1.045, R = 0.228, r = 0.083, on = () => [WAIST, WAIST, 0], skin = { on, colour: yellow, shine: 0.75, kind: GRAIN.seam }, smoothly = { on, shine: 0.8, kind: GRAIN.vinyl }
    b.sheet(56, 20, (u, v) => { const a = TURN * u, c = TURN * v, k = R + r * Math.cos(c); return [k * Math.sin(a), C + r * Math.sin(c), k * Math.cos(a)] }, { ...skin, uv: (u, v) => [u, v] })
    b.sheet(8, 16, pipe(through([[0, C + 0.03, R - 0.005], [0, C + 0.10, R + 0.018], [0, C + 0.16, R + 0.042], [0, C + 0.21, R + 0.055]]), u => mix(0.066, 0.046, smooth(0, 0.8, u)), [1, 0, 0]), { ...smoothly, colour: yellow })
    const head = [0, C + 0.222, R + 0.062]; b.sheet(20, 14, ball(head, [0.064, 0.060, 0.065]), { ...smoothly, colour: yellow })
    b.sheet(14, 8, ball(add(head, [0, -0.012, 0.070]), [0.034, 0.012, 0.036]), { ...smoothly, colour: orange }); b.sheet(12, 6, ball(add(head, [0, -0.025, 0.060]), [0.026, 0.008, 0.027]), { ...smoothly, colour: scale(orange, 0.75) })
    for (const s of [-1, 1]) {
      const eye = add(head, norm([s * 0.56, 0.32, 0.76]), 0.0605); b.sheet(10, 8, ball(eye, [0.0125, 0.0145, 0.009]), { ...smoothly, colour: [0.008, 0.008, 0.010], shine: 1.6 }); b.sheet(6, 5, ball(add(eye, [s * 0.001, 0.005, 0.008]), [0.0036, 0.0036, 0.003]), { ...smoothly, colour: [0.95, 0.95, 0.95] })
      b.sheet(14, 10, (u, v) => { const p = ball([s * (R + 0.050), C + 0.042, 0], [0.043, 0.034, 0.105])(u, v); return [p[0], p[1] + 3.2 * Math.min(0, p[2]) ** 2, p[2]] }, { ...smoothly, colour: [0.88, 0.45, 0.02] })
    }
    b.sheet(10, 10, pipe(through([[0, C + 0.04, -R], [0, C + 0.085, -R - 0.045], [0, C + 0.135, -R - 0.065]]), u => 0.044 * (1 - 0.92 * u), [1, 0, 0]), { ...smoothly, colour: yellow })
  },
}
const made = {}
// { pos, nrm, tint: colour and shine, grain: place in the pattern and which pattern, place: two places and the share of the second, index }
export const extraMesh = id => { if (!made[id]) { const b = tailor(); MODELS[id](b); made[id] = b.done() } return made[id] }

const BREEZE = [-1, 0, -2.4]                                       // the light wind off the land, in metres per second
export function createRig() {
  const places = new Float32Array(PLACES.count * 12), swings = STRANDS.map(() => null); let t = 0
  const halfway = (to, a, b) => { for (let i = 0; i < 12; i++) places[to * 12 + i] = (places[a * 12 + i] + places[b * 12 + i]) / 2 }
  // Turns each link the shortest way from how it lay on the body to where the line runs now.
  function link({ rest, out, first, holder, closed }, x) {
    const n = rest.length, h = holder * 12, turned = v => norm([0, 4, 8].map(r => places[h + r] * v[0] + places[h + r + 1] * v[1] + places[h + r + 2] * v[2])), at = i => [x[i * 3], x[i * 3 + 1], x[i * 3 + 2]]
    const run = (p, i) => { const [a, b] = closed ? [(i - 1 + n) % n, (i + 1) % n] : [Math.max(i - 1, 0), Math.min(i + 1, n - 1)]; return norm(sub(p(b), p(a))) }
    for (let i = 0; i < n; i++) {
      const t0 = run(k => rest[k], i), n0 = norm(add(out[i], t0, -dot(out[i], t0))), s0 = cross(t0, n0), t = run(at, i), was = turned(t0), up = turned(n0), k = dot(was, t)
      const bent = add(up, add(was, t), -dot(t, up) / Math.max(1e-4, 1 + k)), nrm = norm(add(bent, t, -dot(bent, t))), side = cross(t, nrm), p = at(i), o = (first + i) * 12
      for (let r = 0; r < 3; r++) { let far = p[r]; for (let c = 0; c < 3; c++) { const m = t[r] * t0[c] + nrm[r] * n0[c] + side[r] * s0[c]; places[o + r * 4 + c] = m; far -= m * rest[i][c] } places[o + r * 4 + 3] = far }
    }
  }
  return {
    places,                                                       // 3x4 matrices (rows) from the modelled body to where things are now, measured from the neck
    // Reads the pose, lets swing what is worn and returns where the neck is in the world.
    update({ joints, wind = BREEZE }, { extras = [], outfit }, dt) {
      const neck = [0, 1, 2].map(k => joints[J.neck * 3 + k]), cloth = 0.8 * (outfit?.look.loose[0] ?? 0), has = id => extras.some(e => e.id === id), gust = 1 + 0.6 * Math.sin((t += dt) * 1.1) * Math.sin(t * 0.43 + 1)
      boneMatrices(joints, places, neck); halfway(COLLAR, bone('chest'), HEAD); halfway(WAIST, bone('pelvis'), bone('spine'))
      STRANDS.forEach((s, i) => {
        if (!has(s.of)) { swings[i] = null; return }
        swings[i] ??= createDangle(s); swings[i].update(places, neck, dt, scale(wind, gust), cloth + (s !== lei && has(lei.of) ? 0.024 : 0)); link(s, swings[i].points)       // the scarf falls over the flowers
      })
      return neck
    },
  }
}
