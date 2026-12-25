// Small models for the beach, built from code: palms, parasols, basket boats, fishing boats, people.
// Every vertex carries a place, a normal, a colour and how much the wind moves it.
import { add, cross, norm, random, scale, sub } from './math.js'

function builder() {
  const pos = [], nrm = [], col = [], leaf = []
  const tri = (a, b, c, colour, sway = [0, 0, 0], n = norm(cross(sub(b, a), sub(c, a)))) => {
    [a, b, c].forEach((p, i) => { pos.push(...p); nrm.push(...(Array.isArray(n[0]) ? n[i] : n)); col.push(...colour.map(v => Math.round(255 * Math.min(1, v))), Math.round(255 * sway[i])) })
  }
  // Strip of a palm frond: u counts leaflets along the rib, v runs from the rib to the tips. The shader cuts out the gaps.
  const frond = (a, b, c, d, colour, sway, n, [u0, u1, v0, v1]) => { while (leaf.length < pos.length / 3 * 2) leaf.push(0); quad(a, b, c, d, colour, sway, n); leaf.push(u0, v0, u1, v0, u1, v1, u0, v0, u1, v1, u0, v1) }
  const quad = (a, b, c, d, colour, sway = [0, 0, 0, 0], n) => { tri(a, b, c, colour, [sway[0], sway[1], sway[2]], n && [n[0], n[1], n[2]]); tri(a, c, d, colour, [sway[0], sway[2], sway[3]], n && [n[0], n[2], n[3]]) }
  // Round tube along a path; radius and colour may change on the way.
  const tube = (path, radius, sides, colour, sway = () => 0) => {
    const rings = path.map((p, i) => {
      const d = norm(sub(path[Math.min(i + 1, path.length - 1)], path[Math.max(i - 1, 0)])), u = norm(cross(d, Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0])), v = cross(d, u)
      return Array.from({ length: sides + 1 }, (_, k) => { const a = k / sides * 2 * Math.PI, n = add(scale(u, Math.cos(a)), v, Math.sin(a)); return [add(p, n, radius(i / (path.length - 1))), n] })
    })
    for (let i = 0; i < rings.length - 1; i++) for (let k = 0; k < sides; k++) {
      const [a, b, c, d] = [rings[i][k], rings[i][k + 1], rings[i + 1][k + 1], rings[i + 1][k]], s = [sway(i), sway(i), sway(i + 1), sway(i + 1)]
      quad(a[0], b[0], c[0], d[0], typeof colour === 'function' ? colour(i) : colour, s, [a[1], b[1], c[1], d[1]])
    }
  }
  // Surface of revolution round the y axis: profile is a list of [radius, height].
  const turn = (profile, sides, colour, at = [0, 0, 0], wobble = () => 1) => {
    for (let i = 0; i < profile.length - 1; i++) for (let k = 0; k < sides; k++) {
      const p = (j, m) => { const a = m / sides * 2 * Math.PI, r = profile[j][0] * wobble(j, m % sides); return [at[0] + Math.cos(a) * r, at[1] + profile[j][1], at[2] + Math.sin(a) * r] }
      const slope = [profile[i + 1][1] - profile[i][1], profile[i][0] - profile[i + 1][0]], n = m => { const a = m / sides * 2 * Math.PI; return norm([Math.cos(a) * slope[0], slope[1], Math.sin(a) * slope[0]]) }
      quad(p(i, k), p(i, k + 1), p(i + 1, k + 1), p(i + 1, k), typeof colour === 'function' ? colour(i, k) : colour, undefined, [n(k), n(k + 1), n(k + 1), n(k)])
    }
  }
  const box = (c, s, colour, tilt = 0) => {
    const q = [-1, 1].flatMap(x => [-1, 1].flatMap(y => [-1, 1].map(z => { const px = x * s[0] / 2, py = y * s[1] / 2, pz = z * s[2] / 2; return [c[0] + px * Math.cos(tilt) - py * Math.sin(tilt), c[1] + px * Math.sin(tilt) + py * Math.cos(tilt), c[2] + pz] })))
    for (const [a, b, d, e] of [[0, 1, 3, 2], [4, 6, 7, 5], [0, 4, 5, 1], [2, 3, 7, 6], [0, 2, 6, 4], [1, 5, 7, 3]]) quad(q[a], q[b], q[d], q[e], colour)
  }
  const blob = (c, r, colour, sides = 7) => turn(Array.from({ length: 5 }, (_, i) => { const a = -Math.PI / 2 + i / 4 * Math.PI; return [Math.cos(a) * r[0] + 1e-4, Math.sin(a) * r[1]] }), sides, colour, c)
  return { tri, quad, frond, tube, turn, box, blob, done: () => { while (leaf.length && leaf.length < pos.length / 3 * 2) leaf.push(0); return { pos: new Float32Array(pos), nrm: new Float32Array(nrm), col: new Uint8Array(col), leaf: leaf.length ? new Float32Array(leaf) : null } } }
}

const WOOD = [0.36, 0.25, 0.16], STRAW = [0.56, 0.42, 0.24], SKIN = [0.5, 0.29, 0.18]

export function palm(detail) {
  const b = builder(), rnd = random(detail ? 77 : 77), top = [1.5, 8.6, 0.3], n = detail ? 14 : 4
  const path = Array.from({ length: n + 1 }, (_, i) => { const t = i / n; return [top[0] * t * t, top[1] * t, top[2] * t * t] })
  b.tube(path, t => 0.15 - 0.06 * t + 0.1 * Math.exp(-t * 14), detail ? 9 : 4, i => scale([0.27, 0.22, 0.165], i % 2 ? 0.9 : 1.04), i => 0.25 * (i / n) ** 2)
  const FRONDS = detail ? 17 : 12
  for (let f = 0; f < FRONDS; f++) {
    const a = f * 2.399 + rnd() * 0.3, up = 1.05 - 1.5 * (f / FRONDS) + rnd() * 0.15, long = 3.3 + rnd() * 0.9, dir = [Math.cos(a), 0, Math.sin(a)], side = [-dir[2], 0, dir[0]], SEG = detail ? 11 : 3
    const spine = Array.from({ length: SEG + 1 }, (_, i) => { const t = i / SEG; return add(add(top, dir, long * t * (1 - 0.18 * t)), [0, 1, 0], long * (up * t * 0.75 - 0.95 * t * t)) })
    const shade = 0.75 + rnd() * 0.5, dry = f > FRONDS * 0.88, fold = dry ? 0.55 : 1, green = dry ? [0.24, 0.17, 0.07] : scale([0.085, 0.165, 0.032], shade)
    for (let i = 0; i < SEG; i++) {
      const t = (i + 0.5) / SEG, wide = fold * (0.82 * Math.sin(Math.min(1, t * 1.25 + 0.16) * Math.PI) ** 0.6 + 0.08), droop = 0.35 + 0.5 * t, s = [0.25 + 0.6 * t, 0.25 + 0.6 * t, 0.35 + 0.65 * t]
      for (const k of [-1, 1]) {
        if (detail) {
          // Out from the rib, swept towards the tip of the frond, then bending down under their own weight.
          const w = u => fold * (0.86 * Math.sin(Math.min(1, u * 1.05 + 0.13) * Math.PI) ** 0.55 + 0.1), at = (j, v) => { const u = j / SEG; return add(add(add(spine[j], side, k * w(u) * v * (1 - 0.12 * v)), dir, 0.4 * v), [0, 1, 0], w(u) * (0.12 * v - (0.45 + 0.65 * u) * v * v)) }
          const facing = (j, v) => { const e = 0.05, A = sub(at(Math.min(j + 1, SEG), v), at(Math.max(j - 1, 0), v)), B = sub(at(j, v + e), at(j, v)), m = norm(cross(A, B)); return m[1] < 0 ? scale(m, -1) : m }
          for (const [v0, v1] of [[0, 0.45], [0.45, 1]]) b.frond(at(i, v0), at(i + 1, v0), at(i + 1, v1), at(i, v1), green, [s[0] + 0.2 * v0, s[1] + 0.2 * v0, s[2] * (0.8 + 0.2 * v1), s[2] * (0.8 + 0.2 * v1)], [facing(i, v0), facing(i + 1, v0), facing(i + 1, v1), facing(i, v1)], [1 + i * 4, 1 + (i + 1) * 4, v0, v1])
        } else {
          const e = p => add(add(p, side, k * wide), [0, 1, 0], -wide * droop)
          b.frond(spine[i], spine[i + 1], e(spine[i + 1]), e(spine[i]), green, [0.5, 0.5, 0.8, 0.8], undefined, [1 + i * 3, 4 + i * 3, 0, 1])      // from afar: three broad leaflets for every dozen
        }
      }
    }
  }
  if (detail) for (let i = 0; i < 5; i++) b.blob(add(top, [Math.cos(i * 1.3) * 0.24, -0.25 - 0.08 * (i % 2), Math.sin(i * 1.3) * 0.24]), [0.13, 0.15], [0.30, 0.31, 0.09], 6)
  return b.done()
}

// Thatched parasol with two loungers underneath.
export function parasol() {
  const b = builder(), rnd = random(5), edge = Array.from({ length: 40 }, () => 0.93 + rnd() * 0.16)
  b.tube([[0, -0.3, 0], [0, 2.5, 0]], () => 0.045, 6, WOOD)
  for (const [r0, y0, r1, y1] of [[1.65, 1.98, 0.75, 2.5], [0.98, 2.42, 0.04, 2.95]]) b.turn([[r0, y0], [r1, y1]], 20, (_, k) => scale(STRAW, 0.72 + 0.4 * ((k * 7) % 5) / 5), [0, 0, 0], (j, m) => j ? 1 : edge[m])
  for (const z of [-0.85, 0.85]) {
    b.box([0.35, 0.34, z], [1.35, 0.07, 0.62], [0.80, 0.74, 0.62]); b.box([-0.62, 0.55, z], [0.75, 0.07, 0.62], [0.80, 0.74, 0.62], -0.62)
    b.box([0.38, 0.40, z], [1.3, 0.05, 0.54], [0.10, 0.42, 0.44]); b.box([-0.60, 0.61, z], [0.72, 0.05, 0.54], [0.10, 0.42, 0.44], -0.62)
    for (const x of [-0.2, 0.9]) b.box([x, 0.15, z], [0.06, 0.32, 0.55], WOOD)
  }
  return b.done()
}

// Thung chai: the round woven boat of the central coast, pulled up on the sand.
export function basket() {
  const b = builder(), bowl = t => [Math.sin(t) * 0.98 + 0.001, 0.62 - Math.cos(t) * 0.62], steps = [0, 0.35, 0.7, 1.05, 1.35, 1.57].map(bowl), weave = (i, k) => scale([0.34, 0.20, 0.09], (i + k) % 2 ? 0.8 : 1.12)
  b.turn(steps.slice().reverse().map(([r, y]) => [r * 0.94, y + 0.05]), 22, weave); b.turn(steps, 22, weave)
  b.turn([[0.93, 0.62], [0.98, 0.70], [1.04, 0.62], [0.98, 0.56]], 22, [0.52, 0.36, 0.17])
  b.box([0, 0.47, 0], [1.8, 0.04, 0.2], WOOD); b.tube([[-0.7, 0.66, -0.55], [1.3, 0.92, 0.25]], () => 0.025, 5, WOOD)
  return b.done()
}

// Wooden fishing boat, blue with a red band and painted eyes on the bow (+x).
export function fisher() {
  const b = builder(), N = 12, blue = [0.03, 0.20, 0.42], red = [0.56, 0.05, 0.03], deck = [0.42, 0.30, 0.18]
  const rib = i => { const t = i / N * 2 - 1, w = 1.55 * (1 - Math.abs(t) ** (t > 0 ? 2.2 : 5)) + 0.04, top = 1.15 + 0.95 * Math.max(0, t) ** 2 + 0.25 * t * t; return { x: t * 5.4, w, top } }
  for (let i = 0; i < N; i++) for (const s of [-1, 1]) {
    const p = rib(i), q = rib(i + 1), at = (r, h, f) => [r.x + (h > 0.5 ? 0.25 * Math.max(0, r.x / 5.4) : 0), h, s * r.w * f], face = (a, c, d, e, colour) => s > 0 ? b.quad(a, e, d, c, colour) : b.quad(a, c, d, e, colour)
    face(at(p, -0.5, 0.45), at(q, -0.5, 0.45), at(q, 0.3, 0.92), at(p, 0.3, 0.92), red); face(at(p, 0.3, 0.92), at(q, 0.3, 0.92), at(q, q.top - 0.22, 1), at(p, p.top - 0.22, 1), blue)
    face(at(p, p.top - 0.22, 1), at(q, q.top - 0.22, 1), at(q, q.top, 1.04), at(p, p.top, 1.04), red); face(at(p, p.top - 0.12, 1), at(q, q.top - 0.12, 1), [q.x, q.top - 0.12, 0], [p.x, p.top - 0.12, 0], deck)
  }
  for (const s of [-1, 1]) { b.blob([4.55, 1.42, s * 0.52], [0.24, 0.17], [0.9, 0.9, 0.86], 8); b.blob([4.6, 1.42, s * 0.60], [0.11, 0.11], [0.01, 0.01, 0.01], 7) }
  b.box([-2.4, 2.0, 0], [2.4, 1.6, 1.7], [0.10, 0.36, 0.42]); b.box([-2.4, 2.86, 0], [2.9, 0.12, 2.1], [0.75, 0.70, 0.56]); b.box([-1.15, 2.2, 0], [0.06, 0.6, 1.3], [0.05, 0.07, 0.09])
  b.tube([[0.6, 1, 0], [0.6, 5.4, 0]], t => 0.07 - 0.03 * t, 6, WOOD); b.tube([[0.6, 5.3, 0], [4.9, 2.1, 0]], () => 0.015, 4, WOOD); b.tube([[0.6, 5.3, 0], [-3.7, 2.9, 0]], () => 0.015, 4, WOOD)
  b.quad([0.62, 5.3, 0], [0.62, 4.75, 0], [-0.25, 4.7, 0.1], [-0.25, 5.25, 0.1], [0.78, 0.03, 0.03], [0, 0, 1, 1])
  return b.done()
}

// People: standing, one with a conical hat and a shoulder pole.
export function person(kind) {
  const b = builder(), shirt = [[0.78, 0.70, 0.55], [0.16, 0.36, 0.46], [0.62, 0.20, 0.30]][kind], legs = [[0.06, 0.07, 0.09], SKIN, [0.05, 0.05, 0.06]][kind]
  for (const s of [-1, 1]) { b.tube([[0, 0, s * 0.11], [0.02, 0.45, s * 0.1], [0, 0.88, s * 0.08]], t => 0.05 + 0.03 * t, 6, legs); b.tube([[0, 1.38, s * 0.18], [0.03, 1.12, s * 0.26], [0.2, 1.0 + (kind === 0 ? 0.35 : 0), s * 0.2]], () => 0.036, 5, SKIN) }
  b.blob([0, 1.13, 0], [0.19, 0.34], shirt, 8); if (kind === 1) b.blob([0, 0.82, 0], [0.18, 0.16], [0.6, 0.12, 0.06], 8)
  b.blob([0, 1.58, 0], [0.095, 0.125], SKIN, 8)
  if (kind === 0) {
    b.turn([[0.27, 1.60], [0.01, 1.84]], 14, [0.80, 0.70, 0.46])
    b.tube([[-1, 1.38, 0.13], [0, 1.47, 0.13], [1, 1.38, 0.13]], () => 0.02, 5, WOOD)
    for (const x of [-0.95, 0.95]) { b.turn([[0.05, 0.28], [0.26, 0.32], [0.31, 0.46]], 10, STRAW, [x, 0, 0.13]); b.blob([x, 0.46, 0.13], [0.22, 0.1], x > 0 ? [0.75, 0.42, 0.05] : [0.25, 0.42, 0.08], 7); for (const a of [0, 2.1, 4.2]) b.tube([[x + Math.cos(a) * 0.3, 0.45, 0.13 + Math.sin(a) * 0.3], [x, 1.36, 0.13]], () => 0.006, 3, STRAW) }
  } else b.blob([-0.015, 1.63, 0], [0.105, 0.1], [0.02, 0.016, 0.014], 8)
  return b.done()
}

// Boards standing in the sand against a bamboo rail.
export function boards() {
  const b = builder(), tints = [[0.80, 0.72, 0.55], [0.62, 0.10, 0.04], [0.05, 0.36, 0.40], [0.86, 0.55, 0.08], [0.75, 0.75, 0.70]]
  tints.forEach((c, i) => {
    const x = (i - 2) * 0.62, h = 1.95 + (i * 7 % 3) * 0.14, n = 9, ring = Array.from({ length: n + 1 }, (_, k) => { const t = k / n; return [0.255 * Math.max(0, 1 - Math.abs(t * 2 - 1) ** 2.6) ** 0.6, t * h - 0.15] })
    for (let k = 0; k < n; k++) for (const s of [1, -1]) {
      const p = (r, y, m) => [x + m * r, y, -0.35 * (y / h) + s * 0.025], [a, d] = [ring[k], ring[k + 1]], stripe = k % 4 === 1 && i % 2 ? scale(c, 0.5) : c
      s > 0 ? b.quad(p(a[0], a[1], -1), p(a[0], a[1], 1), p(d[0], d[1], 1), p(d[0], d[1], -1), stripe) : b.quad(p(a[0], a[1], 1), p(a[0], a[1], -1), p(d[0], d[1], -1), p(d[0], d[1], 1), stripe)
    }
  })
  b.tube([[-1.9, 1.25, -0.28], [1.9, 1.25, -0.28]], () => 0.04, 6, STRAW); for (const x of [-1.8, 1.8]) b.tube([[x, -0.3, -0.28], [x, 1.35, -0.28]], () => 0.045, 6, STRAW)
  return b.done()
}

// Bamboo hut with a palm-leaf roof and a string of lanterns.
export function hut() {
  const b = builder(), roof = (k, i) => scale(STRAW, 0.65 + 0.35 * ((k * 5 + i * 3) % 7) / 7)
  for (const x of [-2.6, 2.6]) for (const z of [-1.9, 1.9]) b.tube([[x, -0.4, z], [x, 2.6, z]], () => 0.07, 6, STRAW)
  for (const s of [-1, 1]) for (let k = 0; k < 12; k++) for (let i = 0; i < 3; i++) {
    const x0 = -3.4 + k * 6.8 / 12, x1 = x0 + 6.8 / 12 + 0.05, y = t => 4.3 - 2.05 * t, z = t => s * 2.75 * t, t0 = i / 3, t1 = (i + 1.18) / 3, up = 0.05 * (3 - i) * 0
    const q = [[x0, y(t0) + up, z(t0)], [x1, y(t0) + up, z(t0)], [x1, y(t1) + 0.06, z(t1)], [x0, y(t1) + 0.06 - 0.05 * (k % 3), z(t1)]]
    s > 0 ? b.quad(q[0], q[3], q[2], q[1], roof(k, i)) : b.quad(q[0], q[1], q[2], q[3], roof(k, i))
  }
  b.box([0, 0.95, -1.7], [4.6, 0.1, 0.7], WOOD); b.box([0, 0.45, -1.9], [4.5, 0.95, 0.08], scale(STRAW, 0.8)); b.box([0, 1.6, 1.85], [5.0, 1.9, 0.06], scale(STRAW, 0.7))
  const glow = [[0.85, 0.08, 0.04], [0.95, 0.62, 0.08], [0.10, 0.50, 0.45]]
  for (let i = 0; i < 7; i++) { const x = -2.4 + i * 0.8, y = 2.2 - 0.28 * (1 - ((i - 3) / 3) ** 2); b.blob([x, y, -2.05], [0.15, 0.17], glow[i % 3], 8) }
  return b.done()
}

export function bush() {
  const b = builder(), rnd = random(31)
  for (let i = 0; i < 26; i++) {
    const a = rnd() * 6.283, r = 0.25 + rnd() * 0.75, h = 0.5 + rnd() * 0.9 * (1.2 - r * 0.6), c = scale([0.13, 0.22, 0.05], 0.6 + rnd() * 0.8), foot = [Math.cos(a) * r * 0.35, -0.1, Math.sin(a) * r * 0.35], tip = [Math.cos(a) * r, h, Math.sin(a) * r], side = [-Math.sin(a) * 0.16, 0, Math.cos(a) * 0.16], mid = add(foot, sub(tip, foot), 0.55)
    b.tri(add(foot, side, 0.4), add(mid, side, 1), tip, c, [0, 0.3, 0.7]); b.tri(add(foot, side, -0.4), tip, add(mid, side, -1), c, [0, 0.7, 0.3]); b.tri(add(foot, side, 0.4), tip, add(foot, side, -0.4), c, [0, 0.7, 0])
  }
  return b.done()
}

// A gull with long bent wings and dark tips; sway drives the flap.
export function gull() {
  const b = builder(), white = [0.86, 0.87, 0.88], grey = [0.44, 0.47, 0.52], dark = [0.05, 0.05, 0.06]
  b.tube([[-0.30, 0.0, 0], [-0.16, 0, 0], [0.0, 0, 0], [0.13, 0.01, 0], [0.22, 0.025, 0], [0.27, 0.03, 0]], t => 0.065 * Math.sin(Math.min(1, 0.12 + t * 0.95) * Math.PI) ** 0.7 + 0.004, 7, white)
  b.tri([0.26, 0.04, 0.012], [0.26, 0.04, -0.012], [0.33, 0.02, 0], [0.75, 0.42, 0.05]); b.quad([-0.2, 0.01, 0.03], [-0.42, 0.01, 0.09], [-0.42, 0.01, -0.09], [-0.2, 0.01, -0.03], white)
  // Leading and trailing edge of the wing at points along its span.
  const wing = [[0, 0.11, -0.09, 0], [0.18, 0.15, -0.08, 0.045], [0.38, 0.16, -0.03, 0.06], [0.58, 0.07, -0.08, 0.04], [0.78, -0.05, -0.15, 0.0], [0.92, -0.19, -0.22, -0.03]]
  for (const s of [-1, 1]) for (let i = 0; i < 5; i++) {
    const [z0, a0, b0, y0] = wing[i], [z1, a1, b1, y1] = wing[i + 1], w0 = (z0 / 0.92) ** 1.4, w1 = (z1 / 0.92) ** 1.4
    b.quad([a0, 0.02 + y0, s * z0], [a1, 0.02 + y1, s * z1], [b1, 0.02 + y1, s * z1], [b0, 0.02 + y0, s * z0], i > 3 ? dark : i > 1 ? grey : white, [w0, w1, w1, w0])
  }
  return b.done()
}
