// What the surfer can wear over the clothes, from plastic sandals to the head of a lion.
// Each is a handful of surfaces bent out of formulas on the body as it was modelled (body.js), and carried from there.
import { BONES, J, boneMatrices, skinAt } from './body.js'
import { createDangle } from './dangle.js'
import { add, clamp, cross, dot, mix, norm, random, scale, smooth, sub } from './math.js'

// Whatever is worn hangs on a place: a bone, the collar (half chest, half head), the waist, or a link of something loose.
const bone = name => BONES.indexOf(name), HEAD = bone('head'), CHEST = bone('chest'), SPINE = bone('spine'), COLLAR = BONES.length, WAIST = COLLAR + 1, LINKS = WAIST + 1
// What the shader draws on a surface (surfer.js).
export const GRAIN = { plain: 0, leaf: 1, lens: 2, check: 3, petal: 4, vinyl: 5, seam: 6, comb: 7, glass: 8, scute: 9, paper: 10, fringe: 11, print: 12, scales: 13, fur: 14 }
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
// A strap on the clothes: so wide, so far from the skin.
const strap = (points, width, gap, closed) => {
  const line = through(points.map(p => lay(p, gap)), closed), lie = once(u => { const c = line(u), n = lean(c); return [c, n, norm(cross(n, along(line, u)))] })
  return (u, v) => { const [c, n, side] = lie(u), s = 2 * v - 1; return add(add(c, side, s * width / 2), n, -0.0012 * s * s) }
}
const quilt = rows => { const lines = rows.map(row => through(row)); return (u, v) => through(lines.map(line => line(u)))(v) }        // a smooth surface through rows of points
// A square with round corners, n = 2 is a circle: how far it reaches in the direction a, as shares of its width and height.
const squarish = (a, n) => { const c = Math.sin(a), d = Math.cos(a), q = (Math.abs(c) ** n + Math.abs(d) ** n) ** (-1 / n); return [c * q, d * q] }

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
const STRANDS = [...TAILS, lei], FREE = lei.first + BEADS
// free: a place that never moves, for cloth whose points are worked out one by one.
export const PLACES = { collar: COLLAR, waist: WAIST, links: LINKS, free: FREE, count: FREE + 1 }

// The blanket: nine by twelve points that swing, held by its upper edge over the shoulders, and the finer cloth drawn between them.
const CAPE = (() => {
  const across = 9, down = 12, rest = Array.from({ length: across * down }, (_, i) => {
    // It comes over the shoulders close to the neck and then hangs round the back, the way it settles by itself. The rows lie closer together where it bends.
    const s = (i % across) / (across - 1) * 2 - 1, k = (Math.floor(i / across) / (down - 1)) ** 1.35
    const p = [s * mix(0.100, 0.225, k ** 0.6), 1.488 - 0.80 * k - 0.035 * s * s * smooth(0, 0.3, k), -0.100 - 0.030 * smooth(0, 0.15, k) - 0.07 * k + s * s * (0.045 + 0.050 * (1 - smooth(0, 0.1, k)) + 0.075 * k)]
    return skinAt(...p) < 0.027 ? lay(p, 0.027) : p
  })
  return { of: 'chan-cong', rest, across, down, held: i => i < across, holder: CHEST, drag: 0.8, room: 0.024, cells: 3 }
})()
// How much of four points in a row there is at the share f between the middle two, as in through().
const SHARES = Array.from({ length: CAPE.cells + 1 }, (_, i) => { const f = i / CAPE.cells; return [f * (-1 + f * (2 - f)) / 2, 1 + f * f * (3 * f - 5) / 2, f * (1 + f * (4 - 3 * f)) / 2, f * f * (f - 1) / 2] })
// Draws the fine cloth through the points x and works out which way it faces.
function weave(x, pos, nrm) {
  const { across, down, cells } = CAPE, wide = (across - 1) * cells + 1, high = (down - 1) * cells + 1, rows = weave.rows ??= new Float32Array(wide * down * 3)
  const run = (from, to, n, step, start, out, gap) => { for (let i = 0; i < (n - 1) * cells + 1; i++) { const b = Math.min(Math.floor(i / cells), n - 2), w = SHARES[i - b * cells]; for (let k = 0; k < 3; k++) { let sum = 0; for (let j = 0; j < 4; j++) sum += w[j] * from[start + clamp(b + j - 1, 0, n - 1) * step + k]; to[out + i * gap + k] = sum } } }
  for (let r = 0; r < down; r++) run(x, rows, across, 3, r * across * 3, r * wide * 3, 3); for (let c = 0; c < wide; c++) run(rows, pos, down, wide * 3, c * 3, c * 3, wide * 3)
  for (let j = 0; j < high; j++) for (let i = 0; i < wide; i++) {
    const o = (j * wide + i) * 3, l = i ? o - 3 : o, r = i < wide - 1 ? o + 3 : o, t = j ? o - wide * 3 : o, d = j < high - 1 ? o + wide * 3 : o
    const a = pos[r] - pos[l], b = pos[r + 1] - pos[l + 1], c = pos[r + 2] - pos[l + 2], p = pos[d] - pos[t], q = pos[d + 1] - pos[t + 1], s = pos[d + 2] - pos[t + 2], n = [b * s - c * q, c * p - a * s, a * q - b * p], len = Math.hypot(...n) || 1; nrm[o] = n[0] / len; nrm[o + 1] = n[1] / len; nrm[o + 2] = n[2] / len
  }
}
// What else the blanket cannot go through: a wall across the chest, so that it stays behind whoever turns round fast, and the rubber ring.
const WALL = { id: CHEST, ball: [0, 0, 0, Infinity, 1], at: (x, y, z) => 0.05 - z }
const RING = { id: WAIST, ball: [0, 1.045, 0, 0.311, 1], at: (x, y, z) => { const a = Math.sqrt(x * x + z * z) - 0.228, b = y - 1.045; return Math.sqrt(a * a + b * b) - 0.083 } }

// The star lantern in its own directions: its middle, where its right and its tip point, and the lower end of its pole.
const STAR = (() => { const mid = [-0.2, 1.80, -0.27], foot = [0.055, 1.13, -0.142], up = norm(sub(mid, foot)); return { mid, foot, up, side: norm(cross(up, [0, 0, 1])) } })()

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
  // Moulded plastic, all of one piece: a sole with a raised edge and a strap full of holes.
  'dep-to-ong'(b) {
    const mid = z => mix(0.134, 0.157, smooth(-0.04, 0.14, z)), half = z => mix(0.040, 0.052, smooth(-0.03, 0.13, z))
    // How deep the foot lies at z; the outline of the sole from the middle of the bed over the edge to the middle of the underside: how far out, how high between underside and bed, and the raised rim.
    const deep = through([-0.003, -0.0045, -0.0075, -0.0125, -0.0205, -0.0225, -0.0190, -0.0135].map(y => [y])), bed = z => deep(clamp((z + 0.09) / 0.32, 0, 1))[0], edge = through([[0, 1, 0], [0.45, 1, 0], [0.75, 1, 0], [0.9, 1, 0.5], [0.975, 1, 1], [1.012, 0.86, 0.5], [0.995, 0.62, 0], [1.012, 0.38, 0], [0.99, 0.12, 0], [0.94, 0, 0], [0.8, 0, 0], [0.45, 0, 0], [0, 0, 0]])
    // The strap lies over the instep in two skins with a front and a back edge; at both ends it goes into the sole.
    const rows = gap => [0.044, 0.066, 0.090, 0.114, 0.138].map(z => [[mid(z) - half(z) * 0.985, bed(z) - 0.004, z], ...[-75, -52, -28, 0, 28, 52, 75].map(w => { const a = w * TURN / 360; return lay([mid(z) + 0.062 * Math.sin(a), 0.012 + 0.075 * Math.cos(a), z], gap) }), [mid(z) + half(z) * 0.985, bed(z) - 0.004, z]])
    const inner = quilt(rows(0.0035)), outer = quilt(rows(0.0068)), round = v => { const [x, y] = squarish(TURN * v, 6); return [0.5 + x / 2, 0.5 + y / 2] }
    for (const s of [-1, 1]) {
      const foot = bone(s > 0 ? 'footL' : 'footR'), ivory = { on: () => [foot, foot, 0], colour: [0.80, 0.70, 0.50], shine: 0.5 }, turned = ([x, y, z]) => [s * x, y, z]
      b.sheet(36, 24, (u, v) => { const [x, y] = squarish(-s * TURN * u, 2.6), [r, h, up] = edge(v), z = 0.069 + 0.160 * y * r; return [s * (mid(z) + half(z) * x * r), mix(-0.037, bed(z), h) + 0.006 * up, z] }, ivory)
      b.sheet(26, 16, (u, v) => { const [w, h] = round(s * v), a = inner(u, w), c = outer(u, w); return turned(a.map((x, k) => mix(x, c[k], h))) }, { ...ivory, kind: GRAIN.comb, uv: (u, v) => [(u - 0.5) * 0.20, (round(s * v)[0] - 0.5) * 0.10] })
    }
  },
  // A window in a turquoise frame, rubber down to the face, and a snorkel under the strap.
  'kinh-lan'(b) {
    const rubber = { colour: [0.014, 0.015, 0.018], shine: 0.7 }, teal = { colour: [0.004, 0.27, 0.33], shine: 1.1 }, orange = { colour: [0.88, 0.15, 0.008], shine: 0.9 }, front = x => 0.134 - 3.2 * x * x
    const nose = x => Math.exp(-((x / 0.017) ** 2)), rim = (u, r = 1) => { const [x, y] = squarish(TURN * u, 3).map(k => k * r), low = Math.max(0, -y); return [0.071 * x, 1.643 + 0.0285 * y + 0.011 * low * nose(0.071 * x), front(0.071 * x)] }
    // Where the rubber touches the face, below the nose.
    const face = once(u => { const [x, y] = squarish(TURN * u, 3), low = Math.max(0, -y); let z = 0.13; const p = [0.071 * x, 1.640 + 0.036 * y - 0.017 * low * nose(0.071 * x)]; for (let i = 0; i < 24; i++) z -= 0.8 * (skinAt(...p, z) - 0.0025); return [...p, z] })
    b.sheet(40, 5, (u, v) => { const a = rim(u), c = face(u); return [mix(a[0], c[0], v) * (1 + 0.05 * Math.sin(Math.PI * v)), mix(a[1], c[1], v), mix(a[2] - 0.002, c[2], v) + 0.005 * nose(a[0]) * Math.max(0, 1.643 - a[1]) / 0.0285 * Math.sin(Math.PI * v)] }, rubber)
    b.sheet(40, 8, pipe(u => rim(u), () => 0.0046, [0, 0, 1], 1.35), teal); b.sheet(6, 5, pipe(through([[0, 1.634, 0.1368], [0, 1.652, 0.1368], [0, 1.6715, 0.134]]), () => 0.0022, [0, 0, 1]), teal)
    const back = [[0.079, 1.643, 0.082], [0.094, 1.646, 0.03], [0.101, 1.649, -0.02], [0.086, 1.655, -0.075], [0.046, 1.660, -0.108], [0, 1.662, -0.118]]; b.sheet(44, 2, strap([...back, ...back.slice(0, -1).reverse().map(([x, y, z]) => [-x, y, z])], 0.021, 0.004), rubber)
    for (const s of [-1, 1]) b.sheet(8, 6, ball([s * 0.079, 1.643, 0.086], [0.0055, 0.0115, 0.0135]), teal)
    b.sheet(8, 6, ball([0.004, 1.5715, 0.112], [0.019, 0.0095, 0.007]), rubber)
    const tube = through([[0.008, 1.5715, 0.116], [0.036, 1.560, 0.118], [0.074, 1.563, 0.098], [0.105, 1.595, 0.062], [0.121, 1.66, 0.022], [0.124, 1.76, -0.006], [0.119, 1.85, -0.024], [0.110, 1.905, -0.040]]), part = (from, to, r) => pipe(u => tube(mix(from, to, u)), r, [0, 0.2, 1])
    b.sheet(26, 9, part(0, 0.5, u => 0.0092 + 0.0011 * Math.sin(TURN * 11 * u)), rubber); b.sheet(16, 10, part(0.5, 0.93, () => 0.0108), orange); b.sheet(4, 10, part(0.86, 0.90, () => 0.0114), { colour: [0.86, 0.86, 0.80], shine: 0.8 }); b.sheet(4, 10, part(0.93, 1, u => 0.0118 - 0.002 * u), rubber); b.sheet(8, 6, ball([0.111, 1.650, 0.004], [0.008, 0.011, 0.011]), rubber)
    b.sheet(28, 4, (u, v) => rim(-u, 0.985 * v), { colour: [0.10, 0.34, 0.40], shine: 1.7, kind: GRAIN.glass })        // last, so that the face is there to be seen through it
  },
  // A turtle's shell carried like a satchel.
  'mai-rua'(b) {
    const MID = 1.305, HIGH = 0.200, WIDE = 0.165, FLAT = -0.131, on = () => [CHEST, SPINE, 0.3], out = (a, r) => [WIDE * (1 - 0.09 * Math.cos(a)) * r * Math.sin(a), MID + HIGH * r * Math.cos(a)], shell = { on, colour: [0.24, 0.20, 0.055], shine: 0.95, kind: GRAIN.scute }
    b.sheet(56, 18, (u, v) => { const r = 0.99 * Math.sin(v * TURN / 4), [x, y] = out(-TURN * u, r); return [x, y, FLAT - 0.004 - 0.098 * (1 - Math.abs(r) ** 2.3) ** 0.62] }, { ...shell, uv: (u, v) => { const r = 0.99 * Math.sin(v * TURN / 4), a = -TURN * u; return [r * Math.sin(a), r * Math.cos(a)] } })
    b.sheet(56, 8, (u, v) => { const a = TURN * u, w = TURN * v, r = 1 + 0.062 * Math.cos(w); return [...out(a, r), FLAT + 0.0075 * Math.sin(w) - 0.004 * Math.cos(w)] }, { ...shell, uv: (u, v) => { const a = TURN * u, r = 1.0 + 0.062 * Math.cos(TURN * v); return [r * Math.sin(a), r * Math.cos(a)] } })
    b.sheet(40, 3, (u, v) => [...out(TURN * u, 0.98 * v), FLAT + 0.0068], { on, colour: [0.60, 0.47, 0.20], shine: 0.5 })
    const web = { on: () => [CHEST, SPINE, 0.1], colour: [0.075, 0.13, 0.045], shine: 0.12 }
    for (const s of [-1, 1]) b.sheet(44, 2, strap([[0.062, 1.462, -0.108], [0.074, 1.502, -0.045], [0.084, 1.488, 0.025], [0.090, 1.415, 0.088], [0.098, 1.31, 0.105], [0.134, 1.235, 0.062], [0.146, 1.215, 0], [0.128, 1.21, -0.072], [0.092, 1.205, -0.108]].map(([x, y, z]) => [s * x, y, z]), 0.027, 0.0215), web)
    b.sheet(16, 2, strap([[-0.09, 1.375, 0.1], [0, 1.378, 0.1], [0.09, 1.375, 0.1]], 0.017, 0.0235), web); b.sheet(8, 6, ball(lay([0, 1.378, 0.1], 0.027), [0.017, 0.012, 0.006]), { ...web, colour: [0.62, 0.40, 0.09], shine: 1.2 })
  },
  // The star of the mid-autumn night: cellophane on bamboo in a ring with a paper fringe, tied to the back with a red sash.
  'den-ong-sao'(b) {
    const on = () => [CHEST, CHEST, 0], { mid, side, up } = STAR, out = cross(side, up), put = ([x, y, z]) => add(add(add(mid, side, x), up, y), out, z), R = 0.180, flat = (r, k, z = 0) => [r * Math.sin(k * TURN / 10), r * Math.cos(k * TURN / 10), z], tip = k => flat(k % 2 ? 0.071 : R, k)
    const bamboo = { on, colour: [0.80, 0.50, 0.10], shine: 0.4 }, stick = (p, q, r) => b.sheet(1, 5, pipe(u => add(p, sub(q, p), u), () => r, [0.3, 0.1, 1]), bamboo)
    for (const z of [0.036, -0.036]) for (let k = 0; k < 10; k++) {
      const [p, q] = z > 0 ? [tip(k + 1), tip(k)] : [tip(k), tip(k + 1)]
      b.sheet(2, 4, (u, v) => put([0, 0, z].map((x, i) => mix(x, mix(p[i], q[i], u), v))), { on, colour: k % 2 ? [0.80, 0.012, 0.030] : [0.88, 0.05, 0.020], shine: 1.2, kind: GRAIN.paper, uv: (u, v) => [v, 1] }); stick(put([0, 0, z * 1.03]), put(tip(k)), 0.0016)
    }
    for (let k = 0; k < 10; k++) stick(put(tip(k)), put(tip(k + 1)), 0.0026)
    const hoop = { on, shine: 0.3, kind: GRAIN.paper }; b.sheet(48, 2, (u, v) => put(flat(R + 0.003, -10 * u, (v - 0.5) * 0.026)), { ...hoop, colour: [0.90, 0.58, 0.03], uv: () => [0.8, 0.6] })
    for (const z of [0.011, -0.011]) b.sheet(60, 2, (u, v) => put(flat(R + 0.003 + 0.030 * v, z > 0 ? -10 * u : 10 * u, z * (1 + v))), { ...hoop, colour: z > 0 ? [0.92, 0.62, 0.04] : [0.10, 0.45, 0.12], kind: GRAIN.fringe, uv: (u, v) => [u * 150, v] })
    b.sheet(3, 7, pipe(through([put([0, -R - 0.002, 0]), put([0, -0.42, 0.012]), STAR.foot]), () => 0.0062, [0, 0, 1]), bamboo)
    b.sheet(60, 2, strap([[-0.092, 1.495, -0.03], [-0.080, 1.40, 0.09], [-0.01, 1.30, 0.105], [0.072, 1.20, 0.095], [0.125, 1.145, 0.03], [0.112, 1.15, -0.065], [0.045, 1.21, -0.105], [-0.03, 1.33, -0.115], [-0.078, 1.45, -0.085]], 0.036, 0.0215, true), { on: () => [CHEST, SPINE, 0.25], colour: [0.52, 0.010, 0.022], shine: 0.45 })
  },
  // The head of the unicorn-lion that dances at the mid-autumn feast; whoever wears it looks out of its mouth.
  'dau-lan'(b) {
    const MID = [0, 1.775, 0], WIDE = 0.176, HIGH = 0.150, DEEP = 0.186, rnd = random(7), red = [0.66, 0.014, 0.012], gold = [0.86, 0.46, 0.035], white = [0.88, 0.85, 0.76], black = [0.012, 0.011, 0.012], leaf = [0.02, 0.27, 0.12]
    // The lower edge: high over the face, low at the jaw and at the neck. a runs round the head from the front.
    const hem = a => { const s = Math.abs(((a / TURN + 0.5) % 1 + 1) % 1 - 0.5) * 2; return mix(mix(1.700, 1.600, smooth(0.18, 0.42, s)), 1.560, smooth(0.6, 1, s)) }
    const lump = (p, [x, y, z], w, h) => h * Math.exp(-((Math.abs(p[0]) - x) ** 2 + (p[1] - y) ** 2 + (p[2] - z) ** 2) / (w * w))
    // The skull: a dome that goes straight down below its widest line, with a forehead, cheeks and a muzzle pushed out.
    const skull = (a, v) => {
      const t = Math.min(1, v / 0.55) * TURN / 4, low = Math.max(0, (v - 0.55) / 0.45), r = Math.sin(t) * (1 - 0.10 * low * low), y = v < 0.55 ? MID[1] + HIGH * Math.cos(t) : mix(MID[1], hem(a), low), p = [WIDE * r * Math.sin(a), y, DEEP * r * Math.cos(a)]
      const out = norm([Math.sin(a) * r, Math.cos(t) * (v < 0.55 ? 1 : 0), Math.cos(a) * r + 1e-6]), by = lump(p, [0, 1.875, 0.115], 0.062, 0.030) + lump(p, [0.105, 1.735, 0.145], 0.052, 0.024) + lump(p, [0, 1.735, 0.180], 0.075, 0.036)
      return add(p, out, by)
    }
    const at = (a, v, off = 0) => { const p = skull(a, v), d = 0.004, n = norm(cross(sub(skull(a + d, v), skull(a - d, v)), sub(skull(a, v - d), skull(a, v + d)))); return { p: add(p, n, off), n } }
    // The face is painted, red above and orange round the mouth; the rest is covered with scales.
    const FACE = 0.19; b.sheet(24, 18, (u, v) => skull(TURN * FACE * (2 * u - 1), 1 - v), { colour: (u, v) => { const k = smooth(0.46, 0.16, v) * smooth(1, 0.55, Math.abs(2 * u - 1)); return [mix(red[0], 0.88, k), mix(red[1], 0.20, k), mix(red[2], 0.015, k)] }, shine: 0.5 })
    b.sheet(28, 18, (u, v) => skull(TURN * mix(FACE, 1 - FACE, u), 1 - v), { colour: red, shine: 0.6, kind: GRAIN.scales, uv: (u, v) => [mix(FACE, 1 - FACE, u) * 24, (1 - v) * 20] })
    // A tuft of fur: a pointed blade that starts at p, runs along dir and curls away.
    const tuft = (p, dir, n, long, wide, colour, curl = 0.35) => { const side = norm(cross(dir, n)), seed = rnd(); b.sheet(2, 3, (u, v) => add(add(add(p, dir, long * v), n, long * curl * v * v + 0.003 * Math.sin(Math.PI * u)), side, (2 * u - 1) * wide * Math.max(0, 1 - v) ** 0.7), { colour, shine: 0.1, kind: GRAIN.fur, uv: (u, v) => [u * 0.4 + seed, v] }) }
    const mirror = f => { for (const s of [-1, 1]) f(s) }, down = [0, -1, 0]
    // Fur all round the edge: short over the face, long at the back.
    for (let i = 0; i < 60; i++) { const a = (i + 0.5) / 60 * TURN, face = Math.cos(a) > 0.45, { p, n } = at(a, 0.985); tuft(p, norm(add(face ? [0, -0.25, 0.2] : down, n, face ? 0.9 : 0.55)), n, (face ? 0.030 : 0.062) * (0.85 + 0.3 * rnd()), 0.013, i % 3 ? white : gold, face ? -0.1 : 0.2) }
    const eye = s => [s * 0.074, 1.806, 0.150]
    mirror(s => {
      const c = eye(s), ahead = norm([s * 0.17, 0, 1]); b.sheet(18, 12, ball(c, [0.043, 0.045, 0.043]), { colour: white, shine: 1.5, kind: GRAIN.vinyl })
      const pupil = add(c, ahead, 0.0315); b.sheet(12, 8, ball(pupil, [0.021, 0.024, 0.0155]), { colour: black, shine: 1.8 }); b.sheet(6, 5, ball(add(add(pupil, ahead, 0.0135), [s * -0.006, 0.009, 0]), [0.0052, 0.0052, 0.003]), { colour: [0.95, 0.95, 0.95], shine: 1 })
      const x = norm(cross([0, 1, 0], ahead)), y = cross(ahead, x), hoop = (r, z) => u => add(add(add(c, x, r * Math.cos(TURN * u)), y, r * Math.sin(TURN * u)), ahead, z); b.sheet(22, 6, pipe(hoop(0.0455, 0.008), () => 0.0065, ahead), { colour: leaf, shine: 1 })
      // Brows like flames
      for (let i = 0; i < 9; i++) { const k = i / 8, a = mix(2.75, 0.45, k), q = add(add(add(c, x, s * 0.050 * Math.cos(a)), y, 0.050 * Math.sin(a) + 0.004), ahead, 0.010); tuft(q, norm(add(add(scale(y, 1), x, s * (0.75 * Math.cos(a) + 0.35)), ahead, 0.35)), ahead, 0.052 + 0.016 * Math.sin(Math.PI * k), 0.015, i % 2 ? gold : white, -0.25) }
      // Ears, open to the front
      const root = [s * 0.150, 1.852, -0.020], tall = norm([s * 0.80, 0.62, -0.05]), flat = norm([s * 0.12, -0.05, 1]), wide = cross(tall, flat), cup = (z, k) => (u, v) => { const w = (2 * u - 1), r = 0.040 * k * Math.sin(Math.PI * (0.12 + 0.88 * v) ** 0.8); return add(add(add(root, tall, 0.100 * v), wide, r * w), flat, z + 0.016 * (w * w - 1) * Math.sin(Math.PI * v)) }
      b.sheet(8, 8, cup(0, 1), { colour: red, shine: 0.6 }); b.sheet(8, 8, cup(0.004, 0.68), { colour: gold, shine: 0.5 }); for (let i = 0; i < 5; i++) tuft(add(add(root, wide, (i - 2) * 0.014), tall, -0.012), norm(add(tall, wide, (i - 2) * 0.25)), flat, 0.046, 0.011, white, 0.15)
      for (const [q, r] of [[[s * 0.062, 1.905, 0.118], 0.019], [[s * 0.158, 1.728, 0.098], 0.021]]) b.sheet(12, 8, (u, v) => { const p = ball(q, [r, r, r])(u, v); return add(p, norm(sub(p, q)), 0.0022 * Math.sin(TURN * 4 * u) * Math.sin(Math.PI * 5 * v)) }, { colour: s > 0 === q[1] > 1.8 ? gold : leaf, shine: 0.1, kind: GRAIN.fur, uv: (u, v) => [u * 3, v * 3] })
    })
    // Nose, horn, and the mirror on the forehead that keeps bad spirits away
    b.sheet(16, 9, (u, v) => { const p = ball([0, 1.762, 0.226], [0.037, 0.023, 0.022])(u, v); return [p[0], p[1] - 9 * p[0] * p[0], p[2]] }, { colour: leaf, shine: 1.2 }); mirror(s => b.sheet(8, 6, ball([s * 0.026, 1.752, 0.228], [0.017, 0.015, 0.017]), { colour: leaf, shine: 1.2 }))
    b.sheet(8, 12, pipe(through([[0, 1.905, 0.055], [0, 1.955, 0.052], [0, 1.995, 0.032], [0, 2.022, 0.002]]), u => 0.030 * (1 - 0.86 * u) * (1 + 0.07 * Math.sin(TURN * 5 * u)), [1, 0, 0]), { colour: gold, shine: 1 })
    const glass = at(0, 0.36, 0.004), gx = [1, 0, 0], gy = cross(glass.n, gx), disc = (r, z) => (u, v) => add(add(add(glass.p, gx, r * v * Math.sin(-TURN * u)), gy, r * v * Math.cos(TURN * u)), glass.n, z)
    b.sheet(20, 2, disc(0.021, 0.006), { colour: [0.05, 0.06, 0.07], shine: 1.8, kind: GRAIN.lens }); b.sheet(20, 6, pipe(u => disc(0.0225, 0.005)(u, 1), () => 0.0048, glass.n), { colour: gold, shine: 1.2 })
    // The jaw hangs under the chin, with a beard
    const chin = [[0.132, 1.606, 0.004], [0.126, 1.572, 0.050], [0.104, 1.543, 0.115], [0.062, 1.526, 0.172]], jaw = through([...chin.map(([x, y, z]) => [-x, y, z]), [0, 1.522, 0.190], ...chin.reverse()])
    b.sheet(40, 9, pipe(jaw, u => 0.0145 * Math.min(1, 0.2 + 10 * Math.min(u, 1 - u)), [0, 1, 0], 1.25), { colour: red, shine: 0.7 }); b.sheet(40, 5, pipe(u => add(jaw(u), [0, 0.0165, -0.002]), () => 0.0058, [0, 1, 0]), { colour: gold, shine: 0.9 })
    for (let i = 0; i < 34; i++) { const u = 0.14 + 0.72 * (i + 0.5) / 34, p = jaw(u), n = norm([p[0] * 0.9, -0.15, p[2]]), mid = 1 - Math.abs(2 * u - 1); tuft(add(add(p, n, 0.010), down, 0.006), norm(add(down, n, 0.55)), n, mix(0.030, 0.082, mid) * (0.85 + 0.3 * rnd()), 0.0125, i % 4 === 1 ? gold : white, -0.18) }
  },
  // Tied round the neck by two of its corners. The cloth comes first, so that it can be moved point by point.
  'chan-cong'(b) {
    const { rest, across, down, cells } = CAPE, plush = { colour: [1, 1, 1], shine: 0.06, kind: GRAIN.print }, corner = s => rest[s > 0 ? across - 1 : 0]
    b.sheet((across - 1) * cells, (down - 1) * cells, quilt(Array.from({ length: down }, (_, r) => rest.slice(r * across, (r + 1) * across))), { ...plush, on: () => [FREE, FREE, 0], uv: (u, v) => [clamp(u, 0, 1), clamp(v, 0, 1)] })
    const knot = lay([0, 1.424, 0.1], 0.024), on = () => [CHEST, CHEST, 0], uv = (u, v) => [0.03 + 0.02 * u, 0.3 + 0.2 * v]
    for (const s of [-1, 1]) {
      const c = corner(s), line = through([c, lay([s * 0.098, 1.475, 0.040], 0.0245), lay([s * 0.052, 1.440, 0.085], 0.024), knot])
      b.sheet(14, 8, pipe(line, u => mix(0.017, 0.0085, smooth(0, 0.6, u)), [0, 1, 0]), { ...plush, on, uv })
      const tail = through([knot, add(knot, [s * 0.022, -0.030, 0.014]), add(knot, [s * 0.040, -0.078, 0.022])]); b.sheet(8, 4, (u, v) => { const p = tail(u), w = mix(0.008, 0.030, u); return [p[0] + (v - 0.5) * w * 2 * 0.9, p[1] + (v - 0.5) * s * 0.02 * u, p[2] + 0.006 * Math.cos(TURN * v)] }, { ...plush, on, uv: (u, v) => [0.10 * v, 0.02 + 0.08 * u] })
    }
    b.sheet(12, 9, (u, v) => { const p = ball(knot, [0.021, 0.018, 0.016])(u, v); return add(p, sub(p, knot), 0.12 * Math.sin(TURN * 2 * u + 5 * v)) }, { ...plush, on, uv })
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
// { pos, nrm, tint: colour and shine, grain: place in the pattern and which pattern, place: two places and the share of the second, index, cloth: how many of the first points hang loose one by one }
export const extraMesh = id => { if (!made[id]) { const b = tailor(); MODELS[id](b); made[id] = Object.assign(b.done(), id === CAPE.of && { cloth: ((CAPE.across - 1) * CAPE.cells + 1) * ((CAPE.down - 1) * CAPE.cells + 1) }) } return made[id] }

const BREEZE = [-1, 0, -2.4]                                       // the light wind off the land, in metres per second
export function createRig() {
  const places = new Float32Array(PLACES.count * 12), swings = STRANDS.map(() => null); let t = 0, cape = null, light = null
  places.set([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0], FREE * 12)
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
    get cloth() { return cape && { id: CAPE.of, pos: cape.pos, nrm: cape.nrm } },      // the points of the cloth that is worn, measured from the neck too, or null
    get light() { return light },                                 // where the lantern is that is worn, or null
    // Reads the pose, lets swing what is worn and returns where the neck is in the world.
    update({ joints, wind = BREEZE }, { extras = [], outfit }, dt) {
      const neck = [0, 1, 2].map(k => joints[J.neck * 3 + k]), cloth = 0.8 * (outfit?.look.loose[0] ?? 0), has = id => extras.some(e => e.id === id), gust = 1 + 0.6 * Math.sin((t += dt) * 1.1) * Math.sin(t * 0.43 + 1)
      boneMatrices(joints, places, neck); halfway(COLLAR, bone('chest'), HEAD); halfway(WAIST, bone('pelvis'), bone('spine'))
      STRANDS.forEach((s, i) => {
        if (!has(s.of)) { swings[i] = null; return }
        swings[i] ??= createDangle(s); swings[i].update(places, neck, dt, scale(wind, gust), cloth + (s !== lei && has(lei.of) ? 0.024 : 0)); link(s, swings[i].points)       // the scarf falls over the flowers
      })
      light = has('den-ong-sao') ? [0, 1, 2].map(r => { const o = CHEST * 12 + r * 4, [x, y, z] = STAR.mid; return places[o] * x + places[o + 1] * y + places[o + 2] * z + places[o + 3] }) : null
      if (!has(CAPE.of)) cape = null
      else {
        cape ??= { swing: createDangle(CAPE), pos: new Float32Array(extraMesh(CAPE.of).cloth * 3), nrm: new Float32Array(extraMesh(CAPE.of).cloth * 3) }
        cape.swing.update(places, neck, dt, scale(wind, gust), cloth, has('phao-vit') ? [WALL, RING] : [WALL]); weave(cape.swing.points, cape.pos, cape.nrm)
      }
      return neck
    },
  }
}
