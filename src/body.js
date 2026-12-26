// The surfer's body: capsules and ellipsoids melted together as a distance field, turned into one skin with surface nets,
// then bent by bones. Everything is modelled standing, facing +z, arms away from the sides.
import { cross, dot, norm, sub } from './math.js'

const NAMES = ['pelvis', 'spine', 'chest', 'neck', 'head', 'shL', 'elL', 'wrL', 'haL', 'shR', 'elR', 'wrR', 'haR',
  'hipL', 'knL', 'anL', 'toL', 'hipR', 'knR', 'anR', 'toR', 'face']
export const J = Object.fromEntries(NAMES.map((n, i) => [n, i]))

const go = (p, d, l) => { const n = norm(d); return [p[0] + n[0] * l, p[1] + n[1] * l, p[2] + n[2] * l] }
const flip = p => [-p[0], p[1], p[2]]
const hyp = (x, y, z) => Math.sqrt(x * x + y * y + z * z)      // Math.hypot is several times slower, and this runs a million times
const B = { pelvis: [0, 0.96, 0], spine: [0, 1.12, 0], chest: [0, 1.32, -0.01], neck: [0, 1.47, -0.01], head: [0, 1.62, 0.02], face: [0, 1.62, 0.12], shL: [0.17, 1.41, -0.015], hipL: [0.092, 0.92, 0] }
B.elL = go(B.shL, [0.7, -0.71, -0.06], 0.285); B.wrL = go(B.elL, [0.68, -0.7, 0.2], 0.255); B.haL = go(B.wrL, [0.66, -0.7, 0.25], 0.085)
B.knL = go(B.hipL, [0.07, -1, 0.04], 0.43); B.anL = go(B.knL, [0.03, -1, -0.07], 0.42); B.toL = [B.anL[0] + 0.02, B.anL[1] - 0.055, B.anL[2] + 0.15]
for (const n of ['sh', 'el', 'wr', 'ha', 'hip', 'kn', 'an', 'to']) B[n + 'R'] = flip(B[n + 'L'])
export const BIND = new Float64Array(NAMES.flatMap(n => B[n]))
export const LENGTH = { arm: 0.285, fore: 0.255, thigh: 0.43, shin: 0.42 }

// Bones and the axis each one follows: from joint, to joint, then what keeps it from twisting.
const RIG = [
  ['pelvis', 'pelvis', 'spine', 'hips'], ['spine', 'spine', 'chest', 'waist'], ['chest', 'chest', 'neck', 'shoulders'], ['head', 'neck', 'head', 'face'],
  ...['L', 'R'].flatMap(s => [['arm' + s, 'sh' + s, 'el' + s, 'elbow' + s], ['fore' + s, 'el' + s, 'wr' + s, 'elbow' + s], ['hand' + s, 'wr' + s, 'ha' + s, 'elbow' + s]]),
  ...['L', 'R'].flatMap(s => [['thigh' + s, 'hip' + s, 'kn' + s, 'knee' + s], ['shin' + s, 'kn' + s, 'an' + s, 'knee' + s], ['foot' + s, 'an' + s, 'to' + s, 'sole' + s]]),
]
export const BONES = RIG.map(b => b[0])

function frames(joints, o) {
  const at = n => { const i = J[n] * 3; return [joints[i] - o[0], joints[i + 1] - o[1], joints[i + 2] - o[2]] }
  const hips = sub(at('hipL'), at('hipR')), shoulders = sub(at('shL'), at('shR'))
  const axes = { hips, shoulders, waist: norm(hips).map((x, i) => x + norm(shoulders)[i]), face: cross(sub(at('head'), at('neck')), sub(at('face'), at('head'))) }
  const bend = (a, b, c, side, k) => { const n = cross(norm(sub(b, a)), norm(sub(c, b))), s = norm(side); return n.map((x, i) => x + s[i] * k) }
  for (const s of ['L', 'R']) {
    axes['elbow' + s] = bend(at('sh' + s), at('el' + s), at('wr' + s), shoulders, -0.03)
    axes['knee' + s] = bend(at('hip' + s), at('kn' + s), at('an' + s), hips, 0.03)
    axes['sole' + s] = cross(sub(at('to' + s), at('an' + s)), sub(at('an' + s), at('kn' + s)))
  }
  return RIG.map(([, a, b, axis]) => {
    const p = at(a), y = norm(sub(at(b), p)), s = axes[axis], d = dot(s, y), x = norm([s[0] - d * y[0], s[1] - d * y[1], s[2] - d * y[2]])
    return { p, x, y, z: cross(x, y) }
  })
}
const REST = frames(BIND, [0, 0, 0])

// 3x4 matrices (rows) that carry the modelled skin to the joints, relative to origin.
export function boneMatrices(joints, out, origin = [0, 0, 0]) {
  frames(joints, origin).forEach((f, b) => {
    const r = REST[b]
    for (let i = 0; i < 3; i++) {
      let t = f.p[i]
      for (let j = 0; j < 3; j++) { const m = f.x[i] * r.x[j] + f.y[i] * r.y[j] + f.z[i] * r.z[j]; out[b * 12 + i * 4 + j] = m; t -= m * r.p[j] }
      out[b * 12 + i * 4 + 3] = t
    }
  })
  return out
}

// Shapes: [bone, 'cap', a, b, ra, rb] is a tapered capsule, [bone, 'ell', centre, radii] an ellipsoid.
function shapes() {
  const list = [], both = (bone, kind, a, b, ...r) => {
    list.push([bone + 'L', kind, a, b, ...r], [bone + 'R', kind, flip(a), kind === 'cap' ? flip(b) : b, ...r])
  }
  const mid = (a, b, t, o = [0, 0, 0]) => a.map((x, i) => x + (b[i] - x) * t + o[i])
  const pair = (bone, c, r) => list.push([bone, 'ell', c, r], [bone, 'ell', flip(c), r])
  list.push(['pelvis', 'ell', [0, 0.965, -0.005], [0.138, 0.105, 0.098]], ['spine', 'ell', [0, 1.11, -0.002], [0.118, 0.15, 0.082]],
    ['chest', 'ell', [0, 1.29, -0.005], [0.145, 0.15, 0.096]], ['chest', 'ell', [0, 1.392, -0.018], [0.158, 0.06, 0.066]],
    ['chest', 'cap', [0, 1.42, -0.018], [0, 1.49, -0.008], 0.052, 0.043], ['head', 'cap', [0, 1.49, -0.008], [0, 1.57, 0.004], 0.043, 0.043],
    ['head', 'ell', [0, 1.648, -0.002], [0.072, 0.09, 0.09]], ['head', 'ell', [0, 1.595, 0.034], [0.052, 0.074, 0.058]], ['head', 'ell', [0, 1.618, 0.097], [0.011, 0.02, 0.014]],
    ['head', 'ell', [0, 1.686, -0.018], [0.083, 0.084, 0.097]], ['head', 'ell', [0, 1.72, 0.046], [0.06, 0.028, 0.042]])      // hair
  pair('head', [0.081, 1.625, -0.006], [0.011, 0.03, 0.02]); both('chest', 'cap', [0.03, 1.462, -0.022], [0.145, 1.418, -0.02], 0.036, 0.034)
  pair('pelvis', [0.066, 0.92, -0.042], [0.074, 0.082, 0.07]); pair('chest', [0.066, 1.335, 0.052], [0.066, 0.05, 0.036]); pair('chest', [0.08, 1.27, -0.045], [0.06, 0.12, 0.042])
  both('arm', 'cap', B.shL, B.elL, 0.046, 0.034); both('arm', 'ell', [0.172, 1.395, -0.015], [0.051, 0.052, 0.05]); both('arm', 'ell', mid(B.shL, B.elL, 0.5, [0, 0, 0.012]), [0.04, 0.052, 0.036])
  both('fore', 'cap', B.elL, B.wrL, 0.035, 0.022); both('fore', 'ell', mid(B.elL, B.wrL, 0.27), [0.036, 0.055, 0.036])
  const palm = B.haL, tip = go(palm, [0.62, -0.72, 0.3], 0.085)
  both('hand', 'cap', B.wrL, palm, 0.02, 0.026); both('hand', 'cap', palm, [tip[0], tip[1], tip[2] + 0.018], 0.02, 0.011); both('hand', 'cap', palm, [tip[0], tip[1], tip[2] - 0.022], 0.02, 0.01)
  both('hand', 'cap', mid(B.wrL, palm, 0.5), [palm[0] - 0.012, palm[1] - 0.01, palm[2] + 0.055], 0.017, 0.011)
  both('thigh', 'cap', B.hipL, B.knL, 0.078, 0.047); both('thigh', 'ell', mid(B.hipL, B.knL, 0.42, [0.006, 0, 0.016]), [0.066, 0.13, 0.064])
  both('shin', 'cap', B.knL, B.anL, 0.043, 0.03); both('shin', 'ell', mid(B.knL, B.anL, 0.3, [0, 0, -0.018]), [0.042, 0.1, 0.044]); both('shin', 'ell', [B.knL[0], B.knL[1], B.knL[2] + 0.012], [0.043, 0.05, 0.042])
  const heel = [B.anL[0], B.anL[1] - 0.04, B.anL[2] - 0.035]
  both('foot', 'cap', heel, B.toL, 0.033, 0.026); both('foot', 'cap', B.anL, mid(B.anL, B.toL, 0.75), 0.032, 0.026)
  both('foot', 'cap', [B.toL[0] - 0.018, B.toL[1], B.toL[2]], [B.toL[0] - 0.016, B.toL[1] - 0.008, B.toL[2] + 0.062], 0.024, 0.017); both('foot', 'cap', [B.toL[0] + 0.018, B.toL[1], B.toL[2] - 0.01], [B.toL[0] + 0.024, B.toL[1] - 0.008, B.toL[2] + 0.034], 0.024, 0.016)
  return list.map(([bone, kind, a, b, ra, rb]) => {
    const id = BONES.indexOf(bone)
    if (kind === 'ell') return { id, ball: [...a, Math.max(...b), Math.max(...b) / Math.min(...b)], at: (x, y, z) => {
      const px = (x - a[0]) / b[0], py = (y - a[1]) / b[1], pz = (z - a[2]) / b[2], k = hyp(px, py, pz)
      return k < 1e-6 ? -Math.min(...b) : k * (k - 1) / hyp(px / b[0], py / b[1], pz / b[2])
    } }
    const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], l2 = dx * dx + dy * dy + dz * dz
    return { id, ball: [...mid(a, b, 0.5), Math.sqrt(l2) / 2 + Math.max(ra, rb), 1], at: (x, y, z) => {
      x -= a[0]; y -= a[1]; z -= a[2]; const t = Math.min(1, Math.max(0, (x * dx + y * dy + z * dz) / l2))
      return hyp(x - t * dx, y - t * dy, z - t * dz) - ra - (rb - ra) * t
    } }
  })
}

export const PARTS = shapes()                                   // { id: the bone that carries it, at(x, y, z): metres to its skin, less than 0 inside, ball: middle, radius and k; nothing outside a ball of radius + k d is nearer than d }
const MELT = 75
// Metres from a point to the skin of all these parts melted together.
const melted = parts => (x, y, z) => { let sum = 1e-30; for (const p of parts) sum += Math.exp(-MELT * p.at(x, y, z)); return -Math.log(sum) / MELT }
export const skinAt = melted(PARTS)

// Board shorts: a loose sleeve round each thigh with a clean hem. Long trousers hang on the leg inside it instead (bare).
const HEM = 0.66, dirL = norm(sub(B.knL, B.hipL)), dirR = flip(dirL)
function shorts(x, y, z) {
  const side = x < 0 ? -1 : 1, d = side > 0 ? dirL : dirR, a = side > 0 ? B.hipL : B.hipR
  const px = x - a[0], py = y - a[1], pz = z - a[2], t = px * d[0] + py * d[1] + pz * d[2]
  const r = hyp(px - t * d[0], py - t * d[1], (pz - t * d[2]) * 0.96), tube = r - 0.094 + 0.02 * Math.min(1, Math.max(0, t / 0.3))
  return Math.max(tube, t - HEM * LENGTH.thigh, -0.03 - t)
}

const CELL = 0.0125, LOW = [-0.7, -0.06, -0.2], SIZE = [113, 150, 40]
let cached = null
export function bodyMesh() {
  if (cached) return cached
  const [nx, ny, nz] = SIZE, parts = PARTS, d = new Float32Array(nx * ny * nz).fill(1), id = (i, j, k) => (k * ny + j) * nx + i
  // Blocks far from the skin are filled with one value; near it only the shapes within reach are evaluated.
  const K = 4, diag = K * CELL * 0.87, near = new Float64Array(parts.length)
  for (let c = 0; c < nz; c += K) for (let b = 0; b < ny; b += K) for (let a = 0; a < nx; a += K) {
    const x = LOW[0] + (a + K / 2) * CELL, y = LOW[1] + (b + K / 2) * CELL, z = LOW[2] + (c + K / 2) * CELL
    let least = 1; for (let i = 0; i < parts.length; i++) least = Math.min(least, near[i] = parts[i].at(x, y, z))
    const all = Math.min(least, shorts(x, y, z)), far = all > diag + 0.04 ? 1 : all < -diag - 0.03 ? -1 : 0
    if (far > 0) { a += K * Math.floor(Math.max(0, all * 0.7 - diag - 0.04) / (K * CELL)); continue }   // open air: leap ahead
    const depth = far ? null : melted(parts.filter((_, i) => near[i] < Math.max(least, 0) + 2 * diag + 0.04))
    for (let k = c; k < Math.min(c + K, nz); k++) for (let j = b; j < Math.min(b + K, ny); j++) for (let i = a; i < Math.min(a + K, nx); i++) {
      if (far) { d[id(i, j, k)] = far; continue }
      const px = LOW[0] + i * CELL, py = LOW[1] + j * CELL, pz = LOW[2] + k * CELL
      d[id(i, j, k)] = Math.min(depth(px, py, pz), shorts(px, py, pz))
    }
  }
  // Surface nets: one vertex per cell the skin passes through, one quad per grid edge it crosses.
  const vert = new Int32Array(d.length).fill(-1), pos = [], index = [], v = new Float32Array(8), away = at => Math.abs(d[at]) > 3 * CELL
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    if (away(id(i, j, k))) continue
    let inside = 0, n = 0, x = 0, y = 0, z = 0
    for (let c = 0; c < 8; c++) if ((v[c] = d[id(i + (c & 1), j + (c >> 1 & 1), k + (c >> 2))]) < 0) inside++
    if (inside === 0 || inside === 8) continue
    for (let c = 0; c < 8; c++) for (let axis = 1; axis < 8; axis *= 2) {
      if (c & axis || v[c] < 0 === v[c | axis] < 0) continue
      const f = v[c] / (v[c] - v[c | axis])
      x += (c & 1) + (axis === 1 ? f : 0); y += (c >> 1 & 1) + (axis === 2 ? f : 0); z += (c >> 2) + (axis === 4 ? f : 0); n++
    }
    vert[id(i, j, k)] = pos.length / 3; pos.push(LOW[0] + (i + x / n) * CELL, LOW[1] + (j + y / n) * CELL, LOW[2] + (k + z / n) * CELL)
  }
  const quad = (a, b, c, e, out) => out ? index.push(a, b, c, a, c, e) : index.push(a, c, b, a, e, c)
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    if (away(id(i, j, k))) continue
    const s = d[id(i, j, k)] < 0
    if (s !== d[id(i + 1, j, k)] < 0) quad(vert[id(i, j - 1, k - 1)], vert[id(i, j, k - 1)], vert[id(i, j, k)], vert[id(i, j - 1, k)], s)
    if (s !== d[id(i, j + 1, k)] < 0) quad(vert[id(i - 1, j, k - 1)], vert[id(i - 1, j, k)], vert[id(i, j, k)], vert[id(i, j, k - 1)], s)
    if (s !== d[id(i, j, k + 1)] < 0) quad(vert[id(i - 1, j - 1, k)], vert[id(i, j - 1, k)], vert[id(i, j, k)], vert[id(i - 1, j, k)], s)
  }
  const n = pos.length / 3, nrm = new Float32Array(n * 3), bones = new Uint8Array(n * 4), weights = new Uint8Array(n * 4), w = new Float64Array(BONES.length)
  const sample = (x, y, z) => {
    const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), f = x - i, g = y - j, h = z - k, at = (a, b, c) => d[id(i + a, j + b, k + c)]
    const edge = (b, c) => at(0, b, c) * (1 - f) + at(1, b, c) * f
    return (edge(0, 0) * (1 - g) + edge(1, 0) * g) * (1 - h) + (edge(0, 1) * (1 - g) + edge(1, 1) * g) * h
  }
  for (let i = 0; i < n; i++) {
    const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2]
    const gx = (x - LOW[0]) / CELL, gy = (y - LOW[1]) / CELL, gz = (z - LOW[2]) / CELL, e = 0.7
    nrm.set(norm([sample(gx + e, gy, gz) - sample(gx - e, gy, gz), sample(gx, gy + e, gz) - sample(gx, gy - e, gz), sample(gx, gy, gz + e) - sample(gx, gy, gz - e)]), i * 3)
    w.fill(0); for (const p of parts) w[p.id] += Math.exp(-38 * p.at(x, y, z))
    const top = [0, 0, 0], share = [0, 0, 0]
    for (let k = 0; k < 3; k++) { for (let b = 1; b < w.length; b++) if (w[b] > w[top[k]]) top[k] = b; share[k] = w[top[k]]; w[top[k]] = 0 }
    const sum = share[0] + share[1] + share[2]
    let left = 255
    top.forEach((b, k) => { const v = Math.round(share[k] / sum * 255); bones[i * 4 + k] = b; weights[i * 4 + k] = v; left -= v })
    weights[i * 4] += left
  }
  // The same skin with the shorts taken off: their points sink to the leg along the slope of its distance field.
  const bare = new Float32Array(pos), bareNrm = new Float32Array(nrm), depth = melted(parts.filter(p => /pelvis|spine|thigh|shin/.test(BONES[p.id])))
  const slope = (x, y, z, d) => norm([depth(x + 0.002, y, z) - d, depth(x, y + 0.002, z) - d, depth(x, y, z + 0.002) - d])
  for (let i = 0; i < n; i++) {
    let x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2], d = 0, s = null
    if (y > 1.02 || y < 0.6 || Math.abs(x) > 0.3 || (d = depth(x, y, z)) < 0.0015) continue
    for (let k = 0; k < 3; k++) { s = slope(x, y, z, d); x -= s[0] * d; y -= s[1] * d; z -= s[2] * d; d = depth(x, y, z) }
    bare.set([x, y, z], i * 3); bareNrm.set(slope(x, y, z, d), i * 3)
  }
  return cached = { pos: new Float32Array(pos), nrm, bare, bareNrm, bones, weights, index: new Uint16Array(index) }
}
