// The board: an egg-shaped mid-length, nose along +x, deck up, right rail along +z. Three fins under the tail.
export const BOARD = { half: 1.02, width: 0.265, thick: 0.034 }
const { half, width, thick } = BOARD

const outline = t => width * (1 - Math.abs(t) ** (t > 0 ? 2.3 : 2.9)) ** (t > 0 ? 0.62 : 0.56)
const rocker = t => t > 0 ? 0.15 * t ** 2.6 : 0.06 * (-t) ** 2.4

export function boardMesh() {
  const ALONG = 44, ROUND = 20, pos = [], index = [], ring = (i, j) => 1 + (i - 1) * ROUND + (j % ROUND)
  const add = (x, y, z) => pos.push(x, y, z) / 3 - 1
  add(-half, rocker(-1), 0)
  for (let i = 1; i < ALONG; i++) {
    const t = -Math.cos(i / ALONG * Math.PI), w = outline(t), h = thick * (1 - Math.abs(t) ** 3.2) ** 0.6
    for (let j = 0; j < ROUND; j++) {
      const a = j / ROUND * 2 * Math.PI, c = Math.cos(a), s = Math.sin(a), soft = v => Math.sign(v) * Math.abs(v) ** 0.72
      add(t * half, rocker(t) + h * soft(s) * (s > 0 ? 1 : 0.8), w * soft(c))
    }
  }
  const last = add(half, rocker(1), 0)
  for (let j = 0; j < ROUND; j++) {
    index.push(0, ring(1, j), ring(1, j + 1)); index.push(last, ring(ALONG - 1, j + 1), ring(ALONG - 1, j))
    for (let i = 1; i < ALONG - 1; i++) { const a = ring(i, j), b = ring(i, j + 1), c = ring(i + 1, j), d = ring(i + 1, j + 1); index.push(a, c, b, b, c, d) }
  }
  const hull = index.length
  // Fins: thin swept wedges.
  for (const [x, z, size, toe] of [[-0.84, 0, 1.15, 0], [-0.62, 0.15, 0.8, -0.05], [-0.62, -0.15, 0.8, 0.05]]) {
    const first = pos.length / 3, y0 = rocker(x / half) - thick * 0.6, n = 7
    for (let k = 0; k <= n; k++) {
      const f = k / n, y = y0 - 0.13 * size * f, chord = 0.12 * size * (1 - f * 0.86) ** 0.7, mid = x + 0.05 * size - 0.1 * size * f ** 1.6, w = 0.005 * (1 - f * 0.7)
      add(mid + chord / 2, y, z + toe * chord / 2); add(mid, y, z + w); add(mid - chord / 2, y, z - toe * chord / 2); add(mid, y, z - w)
    }
    for (let k = 0; k < n; k++) for (let j = 0; j < 4; j++) { const a = first + k * 4 + j, b = first + k * 4 + (j + 1) % 4; index.push(a, b, a + 4, a + 4, b, b + 4) }
  }
  const p = new Float32Array(pos), nrm = new Float32Array(pos.length)
  for (let i = 0; i < index.length; i += 3) {
    const [a, b, c] = [index[i] * 3, index[i + 1] * 3, index[i + 2] * 3]
    const ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2]
    for (const v of [a, b, c]) { nrm[v] += uy * vz - uz * vy; nrm[v + 1] += uz * vx - ux * vz; nrm[v + 2] += ux * vy - uy * vx }
  }
  for (let i = 0; i < nrm.length; i += 3) { const l = Math.hypot(nrm[i], nrm[i + 1], nrm[i + 2]) || 1; nrm[i] /= l; nrm[i + 1] /= l; nrm[i + 2] /= l }
  return { pos: p, nrm, index: new Uint16Array(index), hull }
}
