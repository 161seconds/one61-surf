// A board: nose along +x, deck up, right rail along +z. Its shape says how long and wide it is, how round the nose and the
// tail are, how deep the tail is cut and where the fins sit (gear.js).
import { BOARDS } from './gear.js'
import { clamp } from './math.js'

const THICK = 0.034
// How one stands on a board and how it lies in the water: where along it the feet go, what a hand grabs in the air (across, up), how
// far out its edge throws water some way along it, how much it banks and how far that lifts it, how deep it is planted in the sand of the
// shop, and the skirt of foam round it (half the straight part, then how soon it ends along and across). In a basket all is rounder.
const PLANK = { feet: [0.31, -0.42], grab: [0.24, 0.08], rail: () => 0.22, bank: 1, lift: 0.1, sunk: 0.22, skirt: [0.55, 1.7, 2.9] }
const BASKET = { feet: [0.24, -0.3], grab: [0.74, 0.44], rail: x => Math.sqrt(Math.max(0, 0.68 ** 2 - x * x)), bank: 0.5, lift: 0.42, sunk: 0.025, skirt: [0, 1.5, 1.5] }
export const manner = shape => shape?.deep ? BASKET : PLANK
const rocker = t => t > 0 ? 0.15 * t ** 2.6 : 0.06 * (-t) ** 2.4

// Half the width x metres from the middle, before the tail is cut.
export const widthAt = ({ half, width, nose, tail }, x) => { const t = clamp(x / half, -1, 1), [p, q] = t > 0 ? nose : tail; return width * (1 - Math.abs(t) ** p) ** q }
// A fish tail: the closer to the middle, the further forward the tail ends.
function cut(shape, x, z) {
  const { half, notch } = shape
  return notch ? x + notch * clamp(1 - (x + half) / (3.2 * notch), 0, 1) * Math.max(0, 1 - Math.abs(z) / widthAt(shape, -0.96 * half)) : x
}
const ALONG = 44, ROUND = 20, station = i => -Math.cos(i / ALONG * Math.PI)
// The edge as seen from above: points [x, z], from the nose down the right rail and back up the left one.
export function outline(shape) {
  const side = Array.from({ length: ALONG + 1 }, (_, i) => { const x = station(ALONG - i) * shape.half, z = widthAt(shape, x); return [cut(shape, x, z), z] })
  return [...side, ...side.slice(1, -1).reverse().map(([x, z]) => [x, -z])]
}

// The basket is turned round its middle: from under the bottom up the outside, round the hoop of the rim, down the inside to the
// middle of the floor. Shares of the width and of the rim's height.
const OUTSIDE = [[0.32, -0.02], [0.54, 0.01], [0.69, 0.07], [0.795, 0.18], [0.862, 0.33], [0.91, 0.51], [0.945, 0.69], [0.968, 0.82]]
const INSIDE = [[0.933, 0.82], [0.912, 0.69], [0.878, 0.51], [0.83, 0.335], [0.765, 0.21], [0.665, 0.135], [0.52, 0.1], [0.28, 0.086]]
const HOOP = 0.024, HOOPS = 8, TURNS = 64
function basketMesh({ width, deep }) {
  const hoop = Array.from({ length: HOOPS + 1 }, (_, i) => { const a = (i / HOOPS * 300 - 60) * Math.PI / 180; return [width - HOOP + HOOP * Math.cos(a), deep - HOOP + HOOP * Math.sin(a)] })
  const side = [...OUTSIDE.map(([r, y]) => [r * width, y * deep]), ...hoop, ...INSIDE.map(([r, y]) => [r * width, y * deep])], pos = [0, -0.03 * deep, 0], index = [], last = 1 + side.length * TURNS, ring = (i, j) => 1 + i * TURNS + j % TURNS
  for (const [r, y] of side) for (let j = 0; j < TURNS; j++) { const a = j / TURNS * 2 * Math.PI; pos.push(r * Math.cos(a), y, r * Math.sin(a)) }
  pos.push(0, 0.081 * deep, 0)
  for (let j = 0; j < TURNS; j++) {
    index.push(0, ring(0, j), ring(0, j + 1)); index.push(last, ring(side.length - 1, j + 1), ring(side.length - 1, j))
    for (let i = 0; i < side.length - 1; i++) { const a = ring(i, j), b = ring(i, j + 1), c = ring(i + 1, j), d = ring(i + 1, j + 1); index.push(a, c, b, b, c, d) }
  }
  return smoothed(pos, index, index.length)
}

export function boardMesh(shape = BOARDS[0].shape) {
  if (shape.deep) return basketMesh(shape)
  const { half, fins } = shape, pos = [], index = [], ring = (i, j) => 1 + (i - 1) * ROUND + (j % ROUND)
  const add = (x, y, z) => pos.push(x, y, z) / 3 - 1
  const tail = cut(shape, -half, 0); add(tail, rocker(tail / half), 0)
  for (let i = 1; i < ALONG; i++) {
    const t = station(i), w = widthAt(shape, t * half), h = THICK * (1 - Math.abs(t) ** 3.2) ** 0.6
    for (let j = 0; j < ROUND; j++) {
      const a = j / ROUND * 2 * Math.PI, c = Math.cos(a), s = Math.sin(a), soft = v => Math.sign(v) * Math.abs(v) ** 0.72
      const z = w * soft(c), x = cut(shape, t * half, z)
      add(x, rocker(x / half) + h * soft(s) * (s > 0 ? 1 : 0.8), z)
    }
  }
  const last = add(half, rocker(1), 0)
  for (let j = 0; j < ROUND; j++) {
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
