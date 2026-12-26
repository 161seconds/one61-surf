// A board: nose along +x, deck up, right rail along +z. Its shape says how long and wide it is, how round the nose and the
// tail are, how deep the tail is cut, where the fins sit and, if it is no ordinary plank, what it is made as (gear.js).
import { BOARDS } from './gear.js'
import { clamp } from './math.js'

const THICK = 0.034
// How one stands on a board and how it lies in the water: where along it the feet go, what a hand grabs in the air (across, up), how
// far out its edge throws water some way along it, how much it banks and how far that lifts it, how high it floats, how deep it is planted
// in the sand of the shop, the skirt of foam round it (half the straight part, then how soon it ends along and across), how far down a
// face may look and still wear the paint of the deck, and its skin: how it shines when wet, 1 for wax and fins, 1 for metal, how many
// metres deep the dark parts of the pattern lie.
const round = r => x => Math.sqrt(Math.max(0, r * r - x * x))
const PLANK = { feet: [0.31, -0.42], grab: [0.24, 0.08], rail: () => 0.22, bank: 1, lift: 0.1, high: 0.01, sunk: 0.22, skirt: [0.55, 1.7, 2.9], face: -0.3, skin: [1.3, 1, 0, 0] }
const MANNERS = {
  basket: { ...PLANK, feet: [0.24, -0.3], grab: [0.74, 0.44], rail: round(0.68), bank: 0.5, lift: 0.42, sunk: 0.025, skirt: [0, 1.5, 1.5], skin: [0.3, 0, 0, 0] },
  drum: { ...PLANK, feet: [0.27, -0.33], grab: [0.6, 0.05], rail: round(0.62), bank: 0.5, lift: 0.3, high: 0.02, sunk: 0.03, skirt: [0, 1.65, 1.65], face: 0.5, skin: [1, 0, 1, 0.003] },
  mat: { ...PLANK, grab: [0.27, 0.05], rail: () => 0.26, skirt: [0.55, 2, 2.6], face: 0, skin: [0.35, 0, 0, 0.001] },
  raft: { ...PLANK, grab: [0.28, 0.05], rail: () => 0.26, bank: 0.75, lift: 0.16, high: 0.03, skirt: [0.8, 1.7, 2.6], face: 0, skin: [0.6, 0, 0, 0.001] },
  melon: { ...PLANK, grab: [0.28, 0.05], rail: () => 0.25, high: 0.03, sunk: 0.14, skirt: [0.4, 1.8, 2.6], face: 0, skin: [1.2, 0, 0, 0] },
  loaf: { ...PLANK, rail: () => 0.2, high: 0.04, sunk: 0.2, skirt: [0.75, 1.7, 2.9], face: 0, skin: [0.45, 0, 0, 0.0015] },
}
export const manner = shape => MANNERS[shape?.make] ?? PLANK
export const isRound = ({ half, width }) => half === width
const rocker = t => t > 0 ? 0.15 * t ** 2.6 : 0.06 * (-t) ** 2.4

// Half the width x metres from the middle, before the tail is cut.
export const widthAt = ({ half, width, nose, tail }, x) => { const t = clamp(x / half, -1, 1), [p, q] = t > 0 ? nose : tail; return width * (1 - Math.abs(t) ** p) ** q }
// A fish tail: the closer to the middle, the further forward the tail ends.
function cut(shape, x, z) {
  const { half, notch } = shape
  return notch ? x + notch * clamp(1 - (x + half) / (3.2 * notch), 0, 1) * Math.max(0, 1 - Math.abs(z) / widthAt(shape, -0.96 * half)) : x
}
const ALONG = 44, station = i => -Math.cos(i / ALONG * Math.PI)
// The edge as seen from above: points [x, z], from the nose down the right rail and back up the left one.
export function outline(shape) {
  const side = EDGES[shape.make]?.(shape) ?? Array.from({ length: ALONG + 1 }, (_, i) => { const x = station(ALONG - i) * shape.half, z = widthAt(shape, x); return [cut(shape, x, z), z] })
  return [...side, ...side.slice(1, -1).reverse().map(([x, z]) => [x, -z])]
}
const EDGES = {
  // The ends of the poles make steps, the threads of the mat's fringe make teeth.
  raft(shape) { const r = shape.width / POLES, right = poles(shape).slice((POLES - 1) / 2); return [[shape.half, 0], ...right.flatMap(([z, , to]) => [[to, Math.max(0, z - r)], [to, z + r]]), ...right.reverse().flatMap(([z, from]) => [[from, z + r], [from, Math.max(0, z - r)]]), [-shape.half, 0]] },
  mat({ half, width }) { const from = -half + FRINGE; return [[half, 0], [half, width], [from, width], ...threads(width).filter(z => z > 0).reverse().flatMap(z => [[from, z + THREAD], [-half, z + THREAD], [-half, z - THREAD], [from, z - THREAD]]), [from, 0]] },
}

// Planks, the melon and the loaf: cut across at the share t of its length, the skin at the angle with cosine c and sine s lies so
// many half widths out and so many metres up. rock: how much of a plank's curve from nose to tail it has.
const soft = (v, p = 0.72) => Math.sign(v) * Math.abs(v) ** p
const SECTIONS = {
  plank: { sides: 20, rock: 1, at: (t, c, s) => [soft(c), THICK * (1 - Math.abs(t) ** 3.2) ** 0.6 * soft(s) * (s > 0 ? 1 : 0.8)] },
  melon: { sides: 32, rock: 0.3, at: (t, c, s) => [c, 0.036 + 0.21 * Math.min(0, s) * Math.sqrt(1 - t * t)] },
  loaf: { sides: 40, rock: 0.5, at(t, c, s) { const h = (1 - Math.abs(t) ** 2.6) ** 0.55, out = soft(c, 0.85); return [out, h * (s > 0 ? 0.044 * s ** 0.6 - 0.03 * clamp(6 - 7 * Math.abs(t), 0, 1) * Math.exp(-((out / 0.15) ** 2)) : 0.11 * s)] } },
}
function loft(shape) {
  const { half, fins } = shape, { sides, rock, at } = SECTIONS[shape.make] ?? SECTIONS.plank, pos = [], index = [], ring = (i, j) => 1 + (i - 1) * sides + (j % sides)
  const add = (x, y, z) => pos.push(x, y, z) / 3 - 1
  const tail = cut(shape, -half, 0); add(tail, rock * rocker(tail / half) + at(-1, 0, 1)[1], 0)
  for (let i = 1; i < ALONG; i++) {
    const t = station(i), w = widthAt(shape, t * half)
    for (let j = 0; j < sides; j++) {
      const a = j / sides * 2 * Math.PI, [out, up] = at(t, Math.cos(a), Math.sin(a)), z = w * out, x = cut(shape, t * half, z)
      add(x, rock * rocker(x / half) + up, z)
    }
  }
  const last = add(half, rock * rocker(1) + at(1, 0, 1)[1], 0)
  for (let j = 0; j < sides; j++) {
    index.push(0, ring(1, j), ring(1, j + 1)); index.push(last, ring(ALONG - 1, j + 1), ring(ALONG - 1, j))
    for (let i = 1; i < ALONG - 1; i++) { const a = ring(i, j), b = ring(i, j + 1), c = ring(i + 1, j), d = ring(i + 1, j + 1); index.push(a, c, b, b, c, d) }
  }
  const hull = index.length
  // Fins: thin swept wedges.
  for (const [x, z, size, toe] of fins) {
    const first = pos.length / 3, y0 = rocker(x / half) - THICK * 0.6, n = 7
    for (let k = 0; k <= n; k++) {
      const f = k / n, y = y0 - 0.13 * size * f, chord = 0.12 * size * (1 - f * 0.86) ** 0.7, mid = x + 0.05 * size - 0.1 * size * f ** 1.6, w = 0.005 * (1 - f * 0.7)
      add(mid + chord / 2, y, z + toe * chord / 2); add(mid, y, z + w); add(mid - chord / 2, y, z - toe * chord / 2); add(mid, y, z - w)
    }
    for (let k = 0; k < n; k++) for (let j = 0; j < 4; j++) { const a = first + k * 4 + j, b = first + k * 4 + (j + 1) % 4; index.push(a, b, a + 4, a + 4, b, b + 4) }
  }
  return smoothed(pos, index, hull)
}

// Turned round its middle: from the middle of the underside outwards, round the edge and back to the middle on top, as [radius, height].
function turned(under, side, top, turns) {
  const pos = [0, under, 0], index = [], last = 1 + side.length * turns, ring = (i, j) => 1 + i * turns + j % turns
  for (const [r, y] of side) for (let j = 0; j < turns; j++) { const a = j / turns * 2 * Math.PI; pos.push(r * Math.cos(a), y, r * Math.sin(a)) }
  pos.push(0, top, 0)
  for (let j = 0; j < turns; j++) {
    index.push(0, ring(0, j), ring(0, j + 1)); index.push(last, ring(side.length - 1, j + 1), ring(side.length - 1, j))
    for (let i = 0; i < side.length - 1; i++) { const a = ring(i, j), b = ring(i, j + 1), c = ring(i + 1, j), d = ring(i + 1, j + 1); index.push(a, c, b, b, c, d) }
  }
  return smoothed(pos, index, index.length)
}
// The basket: up the outside, round the hoop of the rim, down the inside to the floor. Shares of the width and of the rim's height.
const OUTSIDE = [[0.32, -0.02], [0.54, 0.01], [0.69, 0.07], [0.795, 0.18], [0.862, 0.33], [0.91, 0.51], [0.945, 0.69], [0.968, 0.82]]
const INSIDE = [[0.933, 0.82], [0.912, 0.69], [0.878, 0.51], [0.83, 0.335], [0.765, 0.21], [0.665, 0.135], [0.52, 0.1], [0.28, 0.086]]
const HOOP = 0.024, HOOPS = 8
function basket({ width, deep }) {
  const hoop = Array.from({ length: HOOPS + 1 }, (_, i) => { const a = (i / HOOPS * 300 - 60) * Math.PI / 180; return [width - HOOP + HOOP * Math.cos(a), deep - HOOP + HOOP * Math.sin(a)] })
  return turned(-0.03 * deep, [...OUTSIDE.map(([r, y]) => [r * width, y * deep]), ...hoop, ...INSIDE.map(([r, y]) => [r * width, y * deep])], 0.081 * deep, 64)
}
// The bronze drum, hollow: under the face, down inside the bulge and the waist, round the foot, up again outside and over the face.
const DRUM = [[0.3, 0.014], [0.58, 0.014], [0.652, -0.016], [0.664, -0.056], [0.61, -0.096], [0.534, -0.136], [0.516, -0.18], [0.542, -0.224], [0.604, -0.262], [0.624, -0.274], [0.636, -0.262], [0.568, -0.22], [0.54, -0.18], [0.558, -0.14], [0.632, -0.102],
  [0.69, -0.062], [0.7, -0.024], [0.69, 0.01], [0.676, 0.03], [0.66, 0.04], [0.6, 0.04], [0.45, 0.04], [0.3, 0.04], [0.14, 0.04], [0.06, 0.043]]

// The raft: where its bars lie across it, and for every bamboo pole how far to the side it lies, how far back and how far forward it reaches.
export const BARS = [0.66, -0.06, -0.82]
const POLES = 7, bow = t => t > 0 ? 0.24 * t ** 3 : 0.04 * t * t
export const poles = ({ half, width, nose, tail }) => Array.from({ length: POLES }, (_, j) => { const z = (2 * j + 1 - POLES) * width / POLES, end = ([p, q]) => half * (1 - (Math.abs(z) / width) ** (1 / q)) ** (1 / p); return [z, -end(tail), end(nose)] })
function raft(shape) {
  const { half, width } = shape, r = width / POLES, pos = [], index = [], SIDES = 10
  // A closed tube along the points of a line, its ends rounded off and cut straight up; side: the direction across it.
  const tube = (line, r, side) => {
    const first = pos.length / 3, n = line.length, ring = (i, j) => first + 1 + i * SIDES + j % SIDES, end = first + 1 + n * SIDES
    pos.push(...line[0])
    line.forEach((p, i) => {
      const wide = i && i < n - 1 ? r : 0.8 * r
      for (let j = 0; j < SIDES; j++) { const t = j / SIDES * 2 * Math.PI; pos.push(...p.map((v, k) => v + wide * (side[k] * Math.cos(t) + (k === 1) * Math.sin(t)))) }
    })
    pos.push(...line[n - 1])
    for (let j = 0; j < SIDES; j++) {
      index.push(first, ring(0, j), ring(0, j + 1), end, ring(n - 1, j + 1), ring(n - 1, j))
      for (let i = 0; i < n - 1; i++) { const a = ring(i, j), b = ring(i, j + 1), c = ring(i + 1, j), d = ring(i + 1, j + 1); index.push(a, c, b, b, c, d) }
    }
  }
  const high = x => 0.036 + bow(x / half)
  for (const [z, from, to] of poles(shape)) tube([0, 0.01, ...Array.from({ length: 21 }, (_, i) => 0.05 + 0.045 * i), 0.99, 1].map(t => { const x = from + (to - from) * t; return [x, high(x) - r, z] }), r, [0, 0, 1])
  const hull = index.length
  for (const x of BARS) tube([-1, -0.97, 0, 0.97, 1].map(t => [x, high(x) + 0.012, t * (width - 0.02)]), 0.016, [-1, 0, 0])
  // The poles are painted round already. From far away, where each is only a pixel or two wide, their own shading would turn into beads.
  const m = smoothed(pos, index, hull), n = m.nrm, end = 3 * m.index[hull]
  for (let i = 0; i < end; i += 3) if (n[i + 1] > 0) { n[i + 2] *= 0.35; const l = Math.hypot(n[i], n[i + 1], n[i + 2]); for (const k of [i, i + 1, i + 2]) n[k] /= l }
  return m
}

// The mat: a thin sheet that lies in slight waves and rolls itself up at the front, with the ends of its warp for a fringe.
const FRINGE = 0.045, THREAD = 0.0035, ROLL = 0.056, SHEET = 0.004, WARP = 26, threads = width => Array.from({ length: WARP }, (_, i) => ((i + 0.5) / WARP * 2 - 1) * width)
function mat({ half, width }) {
  const pos = [], index = [], ACROSS = 10, from = -half + FRINGE, to = half - ROLL - SHEET, lie = (x, z) => 0.032 + 0.03 * Math.max(0, x / half) ** 3 + 0.004 * Math.sin(7 * x + 6 * z) * clamp((to - x) / 0.3, 0, 1)
  const line = [...Array.from({ length: 31 }, (_, i) => { const x = from + (to - from) * i / 30; return z => [x, lie(x, z)] }), ...Array.from({ length: 34 }, (_, i) => { const a = (i + 1) / 34 * 7.2 - Math.PI / 2, r = ROLL * (1 - 0.075 * Math.max(0, a)); return () => [to + r * Math.cos(a), lie(to, 0) + ROLL + r * Math.sin(a)] })]
  const n = line.length, row = 2 * (ACROSS + 1), ring = (i, j) => i * row + j % row
  line.forEach((_, i) => {
    for (const face of [1, -1]) for (let k = 0; k <= ACROSS; k++) {
      const z = face * (2 * k / ACROSS - 1) * width, [x, y] = line[i](z), [ax, ay] = line[Math.max(0, i - 1)](z), [bx, by] = line[Math.min(n - 1, i + 1)](z), l = Math.hypot(bx - ax, by - ay)
      pos.push(x - face * SHEET * (by - ay) / l, y + face * SHEET * (bx - ax) / l, z)
    }
  })
  for (let j = 0; j < row; j++) for (let i = 0; i < n - 1; i++) { const a = ring(i, j), b = ring(i, j + 1), c = ring(i + 1, j), d = ring(i + 1, j + 1); index.push(a, b, c, b, d, c) }
  for (let k = 0; k < ACROSS; k++) for (const [i, turn] of [[0, 0], [n - 1, 1]]) { const a = ring(i, k), b = ring(i, k + 1), c = ring(i, row - 1 - k), d = ring(i, row - 2 - k); index.push(...turn ? [a, b, c, b, d, c] : [a, c, b, b, c, d]) }
  const hull = index.length
  threads(width).forEach((z, i) => { const first = pos.length / 3, y = lie(from, z), stray = 0.003 * Math.sin(i * 2.4); pos.push(from, y, z + THREAD, from, y, z - THREAD, -half, y - 0.012, z + stray + THREAD * 0.6, -half, y - 0.012, z + stray - THREAD * 0.6); index.push(first, first + 1, first + 2, first + 1, first + 3, first + 2) })
  return smoothed(pos, index, hull)
}

const MESHES = { basket, raft, mat, drum: () => turned(0.014, DRUM, 0.046, 96) }
export const boardMesh = (shape = BOARDS[0].shape) => (MESHES[shape.make] ?? loft)(shape)
// Every point takes the mean direction of the faces round it.
function smoothed(pos, index, hull) {
  const p = new Float32Array(pos), nrm = new Float32Array(pos.length)
  for (let i = 0; i < index.length; i += 3) {
    const [a, b, c] = [index[i] * 3, index[i + 1] * 3, index[i + 2] * 3]
    const ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2]
    for (const v of [a, b, c]) { nrm[v] += uy * vz - uz * vy; nrm[v + 1] += uz * vx - ux * vz; nrm[v + 2] += ux * vy - uy * vx }
  }
  for (let i = 0; i < nrm.length; i += 3) { const l = Math.hypot(nrm[i], nrm[i + 1], nrm[i + 2]) || 1; nrm[i] /= l; nrm[i + 1] /= l; nrm[i + 2] /= l }
  return { pos: p, nrm, index: new Uint16Array(index), hull }
}
