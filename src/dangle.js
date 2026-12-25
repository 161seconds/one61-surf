// What hangs loose on the surfer: the tails of the scarf and the string of flowers. Points in a row that keep their distance,
// pulled by their weight, the air and what holds them, and stopped by the body. Everything is measured from the neck.
import { BONES, PARTS } from './body.js'
import { clamp, ease, smooth } from './math.js'

const STEP = 1 / 120, G = 9.81, FAST = 18, HARD = 60, ROUNDS = 24, SHOVE = 0.01          // physics step; the strongest wind and the hardest jolt it feels; how often the distances are put right; the most the body pushes at a time
const SOLID = PARTS.filter(p => /pelvis|spine|chest|arm/.test(BONES[p.id])).map(p => ({ ...p, limb: /arm/.test(BONES[p.id]) ? 1 : 0 }))

// rest: the points, on the body as it was modelled. held(i): fixed to the bone called holder. closed: the last one is tied to
// the first. drag: how hard the air takes hold, per second. room: how far the points stay off the skin, clothes not counted.
export function createDangle({ rest, held, holder, closed = false, drag, room }) {
  const n = rest.length, x = new Float64Array(n * 3), v = new Float64Array(n * 3), old = new Float64Array(n * 3), rub = new Float64Array(n), light = rest.map((_, i) => held(i) ? 0 : 1), ties = []
  for (let i = 0; i < n; i++) for (const [step, least] of [[1, false], [2, true]]) {        // neighbours keep their distance, the ones after them must not fold together
    const j = closed ? (i + step) % n : i + step; if (j >= n || !(light[i] + light[j])) continue
    const l = Math.hypot(...rest[i].map((a, k) => a - rest[j][k])); ties.push([i * 3, j * 3, least ? l * 0.85 : l, light[i] / (light[i] + light[j]), least])
  }
  let last = null, pace = [0, 0, 0], jolt = [0, 0, 0], t = 0

  function step(m, h, wind, off, calm) {
    old.set(x); rub.fill(0)
    for (let i = 0; i < n; i++) if (light[i]) {
      const o = i * 3, u = [0, 1, 2].map(k => wind[k] - pace[k] - v[o + k]), speed = Math.hypot(...u), k = drag * Math.min(1, FAST / (speed || 1)), flap = 0.55 * smooth(2.5, 9, speed) * k * i / n, l = Math.hypot(u[0], u[2]) || 1
      const wave = speed * flap * Math.sin(t * 25 - i * 0.9), lift = speed * flap * 0.6 * Math.sin(t * 33 - i * 1.1 + 1)
      const pull = [u[0] * k - jolt[0] - u[2] / l * wave, u[1] * k - jolt[1] - G + lift, u[2] * k - jolt[2] + u[0] / l * wave], slow = calm ? 0.9 : Math.exp(-1.2 * h)
      for (let a = 0; a < 3; a++) x[o + a] += (v[o + a] = (v[o + a] + pull[a] * h) * slow) * h
    }
    for (let round = 0; round < ROUNDS; round++) { for (const tie of ties) tighten(tie); if (round % 8 === 7) for (let i = 0; i < n; i++) if (light[i]) keepOut(m, i * 3, off) }
    for (let i = 0; i < n * 3; i++) v[i] = clamp((x[i] - old[i]) / h, -14, 14) * (1 - rub[i / 3 | 0])
  }
  function tighten([a, b, l, share, least]) {
    const p = x[b] - x[a], q = x[b + 1] - x[a + 1], r = x[b + 2] - x[a + 2], d = Math.sqrt(p * p + q * q + r * r) || 1e-6; if (least && d >= l) return
    const f = (d - l) / d, g = f * share, e = f - g
    x[a] += p * g; x[a + 1] += q * g; x[a + 2] += r * g; x[b] -= p * e; x[b + 1] -= q * e; x[b + 2] -= r * e
  }
  // Each part of the body is looked at from its own bone, where it stands as it was modelled. The parts count together,
  // so that a point between arm and chest is led out of the armpit and not thrown from one to the other. An arm that sweeps by pushes gently.
  function keepOut(m, o, off) {
    let sum = 0, arms = 0, gx = 0, gy = 0, gz = 0
    for (const { id, at, limb } of SOLID) {
      const b = id * 12, p = x[o] - m[b + 3], q = x[o + 1] - m[b + 7], r = x[o + 2] - m[b + 11]
      const i = p * m[b] + q * m[b + 4] + r * m[b + 8], j = p * m[b + 1] + q * m[b + 5] + r * m[b + 9], k = p * m[b + 2] + q * m[b + 6] + r * m[b + 10], d = at(i, j, k); if (d > off + 0.05) continue
      const w = Math.exp(-60 * d), e = 0.002, a = w * (at(i + e, j, k) - d), c = w * (at(i, j + e, k) - d), f = w * (at(i, j, k + e) - d); sum += w; arms += w * limb
      gx += m[b] * a + m[b + 1] * c + m[b + 2] * f; gy += m[b + 4] * a + m[b + 5] * c + m[b + 6] * f; gz += m[b + 8] * a + m[b + 9] * c + m[b + 10] * f
    }
    const deep = Math.min(off + Math.log(sum) / 60, SHOVE * (1 - 0.75 * arms / sum)), l = Math.sqrt(gx * gx + gy * gy + gz * gz); if (!(deep > 0) || !l) return
    rub[o / 3] = 0.15
    x[o] += gx / l * deep; x[o + 1] += gy / l * deep; x[o + 2] += gz / l * deep
  }
  const hold = (m, all) => rest.forEach(([a, b, c], i) => { if (all || !light[i]) for (let k = 0; k < 3; k++) { const o = holder * 12 + k * 4; x[i * 3 + k] = m[o] * a + m[o + 1] * b + m[o + 2] * c + m[o + 3] } })

  return {
    points: x,
    // m: the bones (boneMatrices) measured from the neck; neck: where that is in the world; wind: metres per second; cloth: how far the shirt stands off.
    update(m, neck, dt, wind, cloth = 0) {
      const off = room + cloth, moved = last ? neck.map((a, k) => (a - last[k]) / dt) : null
      if (!moved || Math.hypot(...moved) > 45 + 0.3 / dt) {                    // a new place: everything hangs there already
        pace = [0, 0, 0]; jolt = [0, 0, 0]; v.fill(0); hold(m, true); for (let i = 0; i < 130; i++) step(m, STEP, pace, off, true); v.fill(0); pace = moved ? [0, 0, 0] : pace
      } else {
        const by = moved.map((a, k) => (a - pace[k]) / dt), much = Math.min(1, HARD / (Math.hypot(...by) || 1)); jolt = jolt.map((a, k) => a + (by[k] * much - a) * ease(dt, 0.03)); pace = moved
      }
      last = [...neck]; hold(m, false)
      const count = Math.max(1, Math.ceil(dt / STEP - 1e-6)); for (let i = 0; i < count; i++) { t += dt / count; step(m, dt / count, wind, off, false) }
    },
  }
}
