// Small models for the beach and the sea off it, built from code: palms, parasols, boats, floating houses, people.
// Every vertex carries a place, a normal, a colour and how much the wind moves it.
import { add, cross, norm, random, scale, sub } from './math.js'

function builder() {
  const pos = [], nrm = [], col = [], leaf = []
  const tri = (a, b, c, colour, sway = [0, 0, 0], n = norm(cross(sub(b, a), sub(c, a)))) => {
    [a, b, c].forEach((p, i) => { pos.push(...p); nrm.push(...(Array.isArray(n[0]) ? n[i] : n)); col.push(...colour.map(v => Math.round(255 * Math.min(1, v))), Math.round(255 * sway[i])) })
  }
  // Strip of a palm frond: u counts leaflets along the rib, v runs from the rib to the tips. The shader cuts out the gaps.
  const frond = (a, b, c, d, colour, sway, n, [u0, u1, v0, v1]) => { while (leaf.length < pos.length / 3 * 2) leaf.push(0); quad(a, b, c, d, colour, sway, n); leaf.push(u0, v0, u1, v0, u1, v1, u0, v0, u1, v1, u0, v1) }
  // What f draws shines after dark, so many times brighter than its colour; polished things mirror the sky as well.
  const lit = (power, f, polished) => { while (leaf.length < pos.length / 3 * 2) leaf.push(0); f(); while (leaf.length < pos.length / 3 * 2) leaf.push(polished ? -2 : -1, power) }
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
  return { tri, quad, frond, lit, tube, turn, box, blob, done: () => { while (leaf.length && leaf.length < pos.length / 3 * 2) leaf.push(0); return { pos: new Float32Array(pos), nrm: new Float32Array(nrm), col: new Uint8Array(col), leaf: leaf.length ? new Float32Array(leaf) : null } } }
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

// Bamboo pole in the sand, a silk lantern hanging from its bent tip.
export const LANTERN = [0.6, 2.06, 0]
export function lamp() {
  const b = builder(), [x, y] = LANTERN
  b.tube([[0, -0.4, 0], [0.02, 1.2, 0], [0.1, 2.15, 0], [0.32, 2.56, 0], [x, 2.54, 0]], t => 0.034 - 0.016 * t, 6, STRAW); b.tube([[x, 2.54, 0], [x, y + 0.2, 0]], () => 0.007, 3, WOOD)
  b.lit(6, () => b.turn([[0.09, -0.21], [0.18, -0.12], [0.21, 0], [0.18, 0.12], [0.09, 0.21]], 12, (i, k) => scale([0.95, 0.40, 0.10], k % 2 ? 0.8 : 1), [x, y, 0])); for (const s of [-1, 1]) b.box([x, y + s * 0.22, 0], [0.15, 0.03, 0.15], WOOD)
  b.tube([[x, y - 0.22, 0], [x, y - 0.42, 0]], t => 0.02 - 0.012 * t, 4, [0.62, 0.05, 0.03]); return b.done()
}

// Wooden fishing boat, blue with a red band and painted eyes on the bow (+x); at night it carries bright lamps that call the squid.
export function fisher(squid) {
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
  if (squid) for (const s of [-1, 1]) { b.tube([[-3.6, 3.5, s * 1.1], [3.4, 3.5, s * 1.1]], () => 0.03, 4, WOOD); for (const x of [-3.5, 3.3]) b.tube([[x, 1.2, s * 1.1], [x, 3.55, s * 1.1]], () => 0.03, 4, WOOD); b.lit(16, () => { for (let i = 0; i < 5; i++) b.blob([-3 + i * 1.5, 3.32, s * 1.1], [0.13, 0.16], [0.80, 1, 0.86], 7) }) }
  return b.done()
}

// Hạ Long junk: a broad wooden hull, high at the stern, and sails of brown cloth that fan out on their battens (+x is the bow).
export function junk() {
  const b = builder(), N = 14, wood = [0.17, 0.085, 0.04], pale = [0.40, 0.25, 0.12], cloth = [0.50, 0.185, 0.06]
  const rib = i => { const t = i / N * 2 - 1; return { x: t * 8.2, w: 2.15 * (1 - Math.max(0, t) ** 2.3) * (1 - 0.35 * Math.max(0, -t) ** 3) + 0.05, top: 1.5 + 1.1 * Math.max(0, t) ** 2.2 + 1.7 * Math.max(0, -t - 0.25) ** 1.4 } }
  for (let i = 0; i < N; i++) for (const s of [-1, 1]) {
    const p = rib(i), q = rib(i + 1), at = (r, h, f) => [r.x + 0.5 * h * Math.max(0, r.x / 8.2) ** 2, h, s * r.w * f], face = (a, c, d, e, colour) => s > 0 ? b.quad(a, e, d, c, colour) : b.quad(a, c, d, e, colour)
    face(at(p, -0.7, 0.5), at(q, -0.7, 0.5), at(q, 0.45, 0.93), at(p, 0.45, 0.93), wood); face(at(p, 0.45, 0.93), at(q, 0.45, 0.93), at(q, q.top - 0.3, 1), at(p, p.top - 0.3, 1), scale(wood, 1.35))
    face(at(p, p.top - 0.3, 1), at(q, q.top - 0.3, 1), at(q, q.top, 1.05), at(p, p.top, 1.05), pale); face(at(p, p.top - 0.18, 1), at(q, q.top - 0.18, 1), [q.x, q.top - 0.18, 0], [p.x, p.top - 0.18, 0], pale)
  }
  const back = rib(0); b.quad([back.x, -0.7, -back.w * 0.5], [back.x, -0.7, back.w * 0.5], [back.x, back.top, back.w], [back.x, back.top, -back.w], scale(wood, 1.2))
  b.box([-2.6, 2.35, 0], [6.4, 1.7, 2.9], [0.34, 0.19, 0.09]); b.box([-2.6, 3.28, 0], [7, 0.14, 3.4], pale); for (let i = 0; i < 6; i++) b.box([-5.2 + i * 1.05, 2.5, 0], [0.62, 0.7, 2.96], [0.04, 0.05, 0.06])
  // Every sail hangs on a mast at x; its battens lie flat at the foot and stand steep at the head.
  for (const [x, foot, high, long, open] of [[5.9, 2.7, 6.2, 3.6, 0.5], [1.4, 3.5, 8.8, 5.6, 0.34], [-5.4, 4.2, 5.2, 3.2, 0.42]]) {
    const n = 7, c = Math.cos(open), s = Math.sin(open)
    const at = (i, u) => { const f = i / n, a = 0.05 + 1.12 * f ** 1.5, l = long * (1 + 0.14 * Math.sin(f * Math.PI) - 0.3 * f * f) * (i % 1 ? 0.95 : 1), d = long * (0.2 - 0.12 * f) - u * l * Math.cos(a), z = 0.07 * long * Math.sin(u * Math.PI); return [x + d * c - z * s, foot + high * 0.66 * f + u * l * Math.sin(a), d * s + z * c] }
    b.tube([[x, 1, 0], [x, foot + high * 1.02, 0]], t => 0.12 - 0.07 * t, 6, WOOD)
    for (let i = 0; i < n; i++) for (const h of [0, 0.5]) for (let k = 0; k < 4; k++) b.quad(at(i + h, k / 4), at(i + h, (k + 1) / 4), at(i + h + 0.5, (k + 1) / 4), at(i + h + 0.5, k / 4), scale(cloth, 0.78 + 0.13 * ((i * 5) % 4)), [0.4, 0.4, 0.4, 0.4])
    for (let i = 0; i <= n; i++) b.tube([at(i, 0), at(i, 0.5), at(i, 1)], () => 0.045, 4, WOOD, () => 0.4)
  }
  b.quad([-8.1, 4.9, 0], [-8.1, 4.1, 0], [-9.3, 4.05, 0.1], [-9.3, 4.85, 0.1], [0.78, 0.03, 0.03], [0, 0, 0.9, 0.9]); b.tube([[-8.1, 2.6, 0], [-8.1, 5, 0]], () => 0.035, 4, WOOD)
  return b.done()
}

const BARREL = [0.02, 0.15, 0.40], PLANK = [0.34, 0.27, 0.20]
// A house of the floating village: planks on blue barrels, painted walls, a tin roof, washing on the line.
export function house(kind) {
  const b = builder(), wall = [[0.10, 0.42, 0.42], [0.66, 0.56, 0.32]][kind], tin = [[0.40, 0.13, 0.07], [0.14, 0.27, 0.40]][kind], cloths = [[0.75, 0.72, 0.68], [0.70, 0.10, 0.08], [0.85, 0.60, 0.10], [0.10, 0.28, 0.55]]
  b.box([0, 0.62, 0], [9, 0.14, 7], PLANK); for (const s of [-1, 1]) for (let i = 0; i < 7; i++) b.tube([[-3.9 + i * 1.3, 0.24, s * 3.5], [-3.9 + i * 1.3, 0.24, s * 2.5]], () => 0.31, 8, BARREL)
  b.box([-0.9, 1.95, -0.5], [5.4, 2.55, 4.2], wall); for (const x of [-2.6, 0.7]) b.box([x, 2.15, -0.5], [0.9, 0.9, 4.26], [0.05, 0.07, 0.08]); b.box([-0.95, 1.65, -0.5], [0.95, 1.95, 4.26], [0.16, 0.10, 0.06])
  for (const s of [-1, 1]) for (let i = 0; i < 9; i++) { const x0 = -4.2 + i * 0.74, x1 = x0 + 0.74, c = scale(tin, 0.8 + 0.4 * ((i * 4) % 5) / 5), q = [[x0, 4.35, -0.5], [x1, 4.35, -0.5], [x1, 3.02, -0.5 + s * 3.05], [x0, 3.02, -0.5 + s * 3.05]]; s > 0 ? b.quad(q[0], q[3], q[2], q[1], c) : b.quad(q[0], q[1], q[2], q[3], c) }
  for (const x of [-3.6, 1.8]) b.tri([x, 3.2, -2.6], [x, 3.2, 1.6], [x, 4.25, -0.5], wall); for (const z of [-3, 2]) b.tube([[2.3, 0.7, z], [2.3, 3.1, z]], () => 0.05, 5, PLANK)
  b.turn([[0.6, 0], [0.6, 1.15], [0.35, 1.35], [0.01, 1.38]], 10, BARREL, [3.5, 0.7, -2.2])
  b.tube([[2.6, 2.2, 2.9], [-3.8, 2.2, 2.9]], () => 0.012, 3, WOOD); for (const x of [2.6, -3.8]) b.tube([[x, 0.7, 2.9], [x, 2.3, 2.9]], () => 0.035, 4, WOOD); cloths.forEach((c, i) => b.quad([1.9 - i * 1.3, 2.2, 2.9], [1.2 - i * 1.3, 2.2, 2.9], [1.2 - i * 1.3, 1.25, 2.9], [1.9 - i * 1.3, 1.25, 2.9], c, [0, 0, 0.7, 0.7]))
  if (kind) { b.tube([[4.2, 0.7, 3.2], [4.2, 4.6, 3.2]], () => 0.035, 4, WOOD); b.quad([4.2, 4.5, 3.2], [4.2, 3.8, 3.2], [3.15, 3.75, 3.3], [3.15, 4.45, 3.3], [0.78, 0.03, 0.03], [0, 0, 1, 1]) }
  return b.done()
}
// Fish are kept between the planks, in nets that hang from them.
export function cage() {
  const b = builder(); for (let i = 0; i < 4; i++) b.box([-6 + i * 4, 0.42, 0], [0.45, 0.1, 8.6], PLANK); for (let i = 0; i < 3; i++) b.box([0, 0.46, -4 + i * 4], [12.6, 0.1, 0.45], PLANK)
  for (let i = 0; i < 4; i++) for (let k = 0; k < 3; k++) b.tube([[-6.4 + i * 4, 0.15, -4 + k * 4], [-5.6 + i * 4, 0.15, -4 + k * 4]], () => 0.29, 7, BARREL)
  return b.done()
}
// Little boat with a woven roof and someone rowing it.
export function sampan() {
  const b = builder(), N = 8, rib = i => { const t = i / N * 2 - 1; return { x: t * 2.9, w: 0.72 * (1 - Math.abs(t) ** 2.6) + 0.03, top: 0.42 + 0.42 * t * t } }
  for (let i = 0; i < N; i++) for (const s of [-1, 1]) { const p = rib(i), q = rib(i + 1), a = [p.x, -0.25, s * p.w * 0.5], c = [q.x, -0.25, s * q.w * 0.5], d = [q.x, q.top, s * q.w], e = [p.x, p.top, s * p.w]; s > 0 ? b.quad(a, e, d, c, [0.20, 0.12, 0.06]) : b.quad(a, c, d, e, [0.20, 0.12, 0.06]); s > 0 ? b.quad(e, [p.x, 0.2, 0], [q.x, 0.2, 0], d, WOOD) : b.quad(e, d, [q.x, 0.2, 0], [p.x, 0.2, 0], WOOD) }
  const arch = k => { const a = k / 8 * Math.PI; return [0.4 + 0.85 * Math.sin(a), 0.78 * Math.cos(a)] }
  for (let k = 0; k < 8; k++) { const [y0, z0] = arch(k), [y1, z1] = arch(k + 1); b.quad([-1.5, y0, z0], [0.5, y0, z0], [0.5, y1, z1], [-1.5, y1, z1], scale(STRAW, k % 2 ? 0.7 : 0.9)) }
  b.blob([1.45, 0.95, 0], [0.19, 0.36], [0.30, 0.10, 0.16], 7); b.blob([1.45, 1.36, 0], [0.09, 0.12], SKIN, 6); b.turn([[0.27, 1.40], [0.01, 1.62]], 12, [0.80, 0.70, 0.46], [1.45, 0, 0]); for (const s of [-1, 1]) { b.tube([[1.4, 1.1, s * 0.18], [1.75, 0.95, s * 0.4]], () => 0.035, 4, SKIN); b.tube([[1.5, 1.05, s * 0.3], [2.1, 0.1, s * 1.7]], () => 0.022, 4, WOOD) }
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
  b.lit(5, () => { for (let i = 0; i < 7; i++) { const x = -2.4 + i * 0.8, y = 2.2 - 0.28 * (1 - ((i - 3) / 3) ** 2); b.blob([x, y, -2.05], [0.15, 0.17], glow[i % 3], 8) } })
  return b.done()
}

// Lump of old lava, split into blocks.
export function lava() {
  const b = builder(), rnd = random(9), rough = Array.from({ length: 90 }, () => 0.74 + 0.5 * rnd()), rows = [[0.7, -0.5], [0.86, -0.1], [0.8, 0.22], [0.52, 0.46], [0.02, 0.56]], S = 10
  for (const [x, z, k] of [[0, 0, 1], [0.95, 0.35, 0.55], [-0.6, 0.8, 0.42]]) {
    const at = (j, m) => { const a = m / S * 2 * Math.PI, w = rough[(j * 13 + m % S + k * 20 | 0) % 90], [r, y] = rows[j]; return [x + Math.cos(a) * r * w * k, y * k * (0.7 + 0.4 * w), z + Math.sin(a) * r * w * k * 0.8] }
    for (let j = 0; j < 4; j++) for (let m = 0; m < S; m++) b.quad(at(j, m), at(j, m + 1), at(j + 1, m + 1), at(j + 1, m), scale([0.050, 0.046, 0.045], 0.7 + 0.6 * rnd()))
  }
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

// The coin of this coast: a scallop that turns about its middle, ribs and all, the same on both sides.
export function shell() {
  const b = builder(), RIBS = 9, STEPS = 2 * RIBS, WIDE = 1.2, cuts = [0.1, 0.4, 0.72, 1], swell = [0.05, 0.13, 0.105, 0.02], gold = [1, 0.62, 0.07], deep = [0.95, 0.45, 0.03]
  const at = (k, j, side) => {
    const a = (k / STEPS * 2 - 1) * WIDE, rib = k % 2 ? 1 : -1, r = cuts[j] * (0.58 - 0.07 * (a / WIDE) ** 2 + (j === 3 ? 0.02 * rib : 0))
    return [r * Math.sin(a), r * Math.cos(a) - 0.3, side * (swell[j] + (j ? 0.018 * rib * cuts[j] : 0))]
  }
  b.lit(0.9, () => {
    for (const side of [1, -1]) {
      for (let k = 0; k < STEPS; k++) for (let j = 0; j < 3; j++) b.quad(at(k, j, side), at(k + 1, j, side), at(k + 1, j + 1, side), at(k, j + 1, side), k % 4 === 1 || k % 4 === 2 ? gold : deep)
      b.quad([-0.14, -0.32, side * 0.03], [0.14, -0.32, side * 0.03], [0.08, -0.2, side * 0.09], [-0.08, -0.2, side * 0.09], gold)
    }
  }, true)
  return b.done()
}

// A bottlenose dolphin in mid leap, nose along x: rings of an oval from the beak to the tail, then its fins. sway marks what the tail beats.
export function dolphin() {
  const b = builder(), SIDES = 14, BACK = [0.07, 0.095, 0.12], FLANK = [0.2, 0.25, 0.29], BELLY = [0.62, 0.64, 0.62]
  // Along, height of the middle, half the height, half the width, and how far round from the top the dark back and the grey flank reach.
  const rings = [[1.28, -0.075, 0.012, 0.014, 0.9, 1.6], [1.24, -0.07, 0.035, 0.045, 0.9, 1.6], [1.1, -0.06, 0.05, 0.06, 0.9, 1.65], [1, -0.045, 0.07, 0.078, 0.8, 1.75], [0.95, -0.01, 0.115, 0.1, 0.7, 1.85], [0.86, 0.015, 0.16, 0.135, 0.65, 1.85], [0.7, 0.02, 0.205, 0.18, 0.7, 1.75], [0.45, 0.02, 0.245, 0.22, 0.85, 1.7], [0.15, 0.01, 0.26, 0.235, 1.05, 1.85],
    [-0.15, 0, 0.245, 0.215, 1.1, 2.05], [-0.42, 0, 0.2, 0.165, 1, 2.25], [-0.66, 0, 0.145, 0.105, 0.95, 2.45], [-0.86, -0.01, 0.098, 0.058, 1.1, 2.7], [-1.02, -0.025, 0.062, 0.032, 1.3, 2.85], [-1.12, -0.035, 0.03, 0.026, 1.4, 2.9]]
  const beat = x => 0.34 * Math.max(0, -x / 1.2) ** 1.6
  // Point k of a ring lies on the edge of a colour for k = 2 and 4, whatever the ring.
  const round = ([, , , , back, flank], k) => { const j = k > SIDES / 2 ? SIDES - k : k, a = j < 2 ? j / 2 * back : j < 4 ? back + (j - 2) / 2 * (flank - back) : flank + (j - 4) / 3 * (Math.PI - flank); return k > SIDES / 2 ? 2 * Math.PI - a : a }
  const at = (i, k) => { const [x, y, h, w] = rings[i], a = round(rings[i], k); return [x, y + h * Math.cos(a), w * Math.sin(a)] }
  const facing = (i, k) => { const p = rings[Math.max(i - 1, 0)], q = rings[Math.min(i + 1, rings.length - 1)], [, , h, w] = rings[i], a = round(rings[i], k), l = p[0] - q[0], c = Math.cos(a), s = Math.sin(a), n = norm([0, c / h, s / w]); return norm([-n[1] * (p[1] + p[2] * c - q[1] - q[2] * c) / l - n[2] * (p[3] - q[3]) * s / l, n[1], n[2]]) }
  b.lit(-1, () => {
    for (let i = 0; i < rings.length - 1; i++) for (let k = 0; k < SIDES; k++) { const j = Math.min(k, SIDES - 1 - k); b.quad(at(i, k), at(i, k + 1), at(i + 1, k + 1), at(i + 1, k), j < 2 ? BACK : j < 4 ? FLANK : BELLY, [i, i, i + 1, i + 1].map(j => beat(rings[j][0])), [facing(i, k), facing(i, k + 1), facing(i + 1, k + 1), facing(i + 1, k)]) }
    // Fins are thin lenses: an outline round a thicker middle.
    const fin = (outline, up, thick) => {
      const mid = scale(outline.reduce((s, p) => add(s, p), [0, 0, 0]), 1 / outline.length)
      for (const s of [1, -1]) outline.forEach((p, i) => { const q = outline[(i + 1) % outline.length], edge = p => norm(add(scale(up, s), norm(sub(p, mid)), 0.6)); b.tri(add(mid, up, s * thick), p, q, BACK, [mid, p, q].map(p => beat(p[0])), [scale(up, s), edge(p), edge(q)]) })
    }
    fin([[0.16, 0.2, 0], [0.05, 0.34, 0], [-0.06, 0.43, 0], [-0.17, 0.49, 0], [-0.27, 0.51, 0], [-0.22, 0.42, 0], [-0.2, 0.33, 0], [-0.22, 0.2, 0]], [0, 0, 1], 0.03)
    for (const s of [1, -1]) {
      fin([[0.62, -0.08, 0.15 * s], [0.52, -0.19, 0.29 * s], [0.4, -0.27, 0.38 * s], [0.24, -0.33, 0.44 * s], [0.27, -0.24, 0.33 * s], [0.38, -0.1, 0.17 * s]], norm([0.1, 0.75, 0.6 * s]), 0.024)
      fin([[-1, -0.03, 0], [-1.06, -0.035, 0.12 * s], [-1.18, -0.04, 0.27 * s], [-1.38, -0.045, 0.38 * s], [-1.3, -0.04, 0.2 * s], [-1.22, -0.035, 0]], [0, 1, 0], 0.018)
    }
    for (const s of [1, -1]) b.blob([0.9, 0, 0.118 * s], [0.018, 0.018], [0.01, 0.01, 0.012], 6)
  }, true)
  // Its back is arched, the way it flies.
  const m = b.done(), ARCH = 0.07
  for (let i = 0; i < m.pos.length; i += 3) { const x = m.pos[i]; m.pos[i + 1] -= ARCH * x * x; m.nrm.set(norm([m.nrm[i] + 2 * ARCH * x * m.nrm[i + 1], m.nrm[i + 1], m.nrm[i + 2]]), i) }
  return m
}
