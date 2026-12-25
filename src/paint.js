// The artwork on the boards. Everything is drawn with a 2D canvas, in metres: nose to the right, right rail at the bottom.
// The same drawing is wrapped round the board in the scene and shown in the shop.
import { outline } from './board.js'
import { mix, random } from './math.js'

const TAU = 2 * Math.PI, EDGE = 0.3                                // the drawings run on past the rails, to z = ±EDGE
const flood = (c, half, colour) => { c.fillStyle = colour; c.fillRect(-half - 0.1, -EDGE, 2 * half + 0.2, 2 * EDGE) }
const across = (c, stops) => { const g = c.createLinearGradient(0, -EDGE, 0, EDGE); for (const [z, colour] of stops) for (const k of [-1, 1]) g.addColorStop(0.5 + k * z / EDGE / 2, colour); return g }
const trace = (c, points, shut = true) => { c.beginPath(); points.forEach(([x, z], i) => i ? c.lineTo(x, z) : c.moveTo(x, z)); if (shut) c.closePath() }
const fill = (c, colour, points) => { trace(c, points); c.fillStyle = colour; c.fill() }
const stroke = (c, colour, width, points, shut = false) => { trace(c, points, shut); c.strokeStyle = colour; c.lineWidth = width; c.stroke() }
const disc = (c, colour, x, z, r) => { c.beginPath(); c.arc(x, z, r, 0, TAU); c.fillStyle = colour; c.fill() }
const both = (c, draw) => { for (const k of [1, -1]) { c.save(); c.scale(1, k); draw(k); c.restore() } }
const span = (n, f) => Array.from({ length: n + 1 }, (_, i) => f(i / n, i))
const bend = (a, b, m) => span(14, t => [0, 1].map(k => (1 - t) ** 2 * a[k] + 2 * t * (1 - t) * m[k] + t * t * b[k]))
// The board's own edge, drawn smaller: a line that runs along the rail at the same distance everywhere.
const rim = (shape, by) => outline({ ...shape, half: shape.half - by, width: shape.width - by })

const ART = {
  // Painted eyes, as on the bows of fishing boats along this coast.
  'mat-thuyen'(c, { half }, deck) {
    const red = '#b5442d', ink = '#2b3847', cream = '#e6dcc2', white = '#f3f1e6'
    const beyond = (x, k, far, colour) => fill(c, colour, [...span(24, t => { const z = mix(-EDGE, EDGE, t); return [x - k * z * z, z] }), ...span(24, t => { const z = mix(EDGE, -EDGE, t); return [far === null ? Math.sign(x) * 2 : far - k * z * z, z] })])
    flood(c, half, deck ? cream : red)
    if (deck) { c.fillStyle = '#937251'; c.fillRect(-half, -0.004, 2 * half, 0.008); beyond(0.472, 6, 0.484, ink); beyond(0.5, 6, null, red); beyond(-0.675, -3, -0.685, ink); beyond(-0.7, -3, null, red) }
    else { c.fillStyle = cream; c.fillRect(-half - 0.1, -EDGE, half - 0.52, 2 * EDGE) }
    both(c, () => {
      c.translate(...deck ? [0.7, 0.092] : [0.55, 0.12]); c.rotate(deck ? -0.42 : -0.22); if (!deck) c.scale(1.39, 1.39)
      const almond = (l, h) => [...span(20, t => { const x = mix(-l, l, t); return [x, h * (1 - x * x / l / l)] }), ...span(20, t => { const x = mix(l, -l, t); return [x, -h * (1 - x * x / l / l)] })]
      fill(c, ink, almond(0.112, 0.05)); fill(c, white, almond(0.098, 0.04)); disc(c, ink, 0.004, 0, 0.026); disc(c, white, 0.014, 0.01, 0.007)
    })
  },

  // A banana leaf, torn by the wind along its veins.
  'la-chuoi'(c, { half, width }, deck) {
    const rnd = random(31), vein = (x, z) => x + 0.16 * (z / EDGE) ** 1.5
    flood(c, half, across(c, deck ? [[0, '#9ccb4a'], [0.05, '#6fb03c'], [0.2, '#3f8f38'], [EDGE, '#2c7430']] : [[0, '#c9dc9a'], [0.08, '#a9c97f'], [EDGE, '#86b06a']]))
    both(c, () => {
      const slope = (x, from = 0, to = EDGE) => span(12, t => { const z = mix(from, to, t); return [vein(x, z), z] })
      for (let x = -half - 0.2, dark = false; x < half; dark = !dark) {
        const next = x + mix(0.017, 0.034, rnd())
        fill(c, dark ? `rgb(16 74 34 / ${mix(0.05, deck ? 0.3 : 0.14, rnd())})` : `rgb(214 236 130 / ${mix(0, 0.2, rnd())})`, [...slope(x), ...slope(next).reverse()])
        stroke(c, deck ? 'rgb(214 236 150 / .34)' : 'rgb(70 120 60 / .3)', 0.0016, slope(x)); x = next
      }
      if (deck) for (const [x, deep, open] of [[-1.13, 0.1, 0.02], [-0.74, 0.17, 0.012], [-0.38, 0.12, 0.03], [0.1, 0.18, 0.014], [0.36, 0.1, 0.026], [0.77, 0.12, 0.018]]) {
        const from = deep + 0.03 * rnd(), at = x + 0.1 * rnd(), rest = [...slope(at, from)], gone = span(12, t => { const z = mix(EDGE, from, t); return [vein(at, z) + open * (z - from) / (EDGE - from), z] })
        fill(c, '#0f3a22', [...rest, ...gone]); stroke(c, 'rgb(190 160 80 / .8)', 0.003, rest); stroke(c, 'rgb(190 160 80 / .8)', 0.003, gone)
      }
    })
    const tip = c.createRadialGradient(half, 0, 0.02, half, 0, 0.42); tip.addColorStop(0, 'rgb(126 88 34 / .95)'); tip.addColorStop(0.45, 'rgb(176 142 52 / .5)'); tip.addColorStop(1, 'rgb(176 150 60 / 0)'); flood(c, half, tip)
    if (deck) for (const k of [1, -1]) stroke(c, 'rgb(150 116 46 / .6)', 0.012, rim({ half, width, nose: [3.4, 0.5], tail: [3.2, 0.6], notch: 0 }, 0.004).map(([x, z]) => [x, z * k]), true)
    const rib = (w, colour, z = 0) => fill(c, colour, [[-half - 0.1, z - w], [half - 0.04, z - w * 0.18], [half - 0.04, z + w * 0.18], [-half - 0.1, z + w]])
    rib(0.017, deck ? '#5c8f2f' : '#7fa35a'); rib(0.013, deck ? '#dbe89a' : '#e6efc4'); rib(0.004, 'rgb(255 255 240 / .8)', -0.004)
  },

  // A flying fish: dark back, silver belly, wings folded along its sides.
  'ca-chuon'(c, { half }, deck) {
    const rnd = random(77)
    flood(c, half, across(c, deck ? [[0, '#142a6e'], [0.09, '#1f4f9e'], [0.17, '#5aa6d2'], [0.23, '#cfe6ea'], [EDGE, '#f2f7f2']] : [[0, '#f4f7f3'], [0.14, '#dfecec'], [0.24, '#8fc0d8'], [EDGE, '#3f7fb8']]))
    const R = 0.027
    for (let i = 0, x = 0.42; x > -half - 0.05; i++, x -= R * 0.82) for (let z = -EDGE + (i % 2 ? R * 0.86 : 0); z < EDGE; z += R * 1.72) {     // scales, the front ones over the ones behind
      c.beginPath(); c.arc(x, z, R, Math.PI * 0.5, Math.PI * 1.5); c.fillStyle = `rgb(255 255 255 / ${0.16 * rnd() ** 2})`; c.fill(); c.strokeStyle = deck ? 'rgb(214 236 255 / .3)' : 'rgb(60 110 160 / .24)'; c.lineWidth = 0.0022; c.stroke()
    }
    // Head
    const head = [...span(20, t => { const z = mix(-EDGE, EDGE, t); return [0.4 + 1.5 * z * z, z] }), [2, EDGE], [2, -EDGE]]
    c.save(); trace(c, head); c.clip(); flood(c, half, across(c, deck ? [[0, '#10225c'], [0.08, '#1d4a98'], [0.15, '#7fbcdc'], [0.2, '#e4f0ef'], [EDGE, '#f6f8f2']] : [[0, '#f6f8f4'], [0.12, '#dcebec'], [EDGE, '#4d8cc0']])); c.restore()
    stroke(c, deck ? '#0c1b4c' : '#4d7fae', 0.007, head.slice(0, 21)); stroke(c, 'rgb(255 255 255 / .5)', 0.003, head.slice(0, 21).map(([x, z]) => [x + 0.009, z]))
    both(c, () => {
      if (deck) {
        disc(c, '#f7d25a', 0.6, 0.098, 0.036); disc(c, '#0b1330', 0.603, 0.098, 0.025); disc(c, '#ffffff', 0.612, 0.088, 0.008)
        // Wing: a fan of rays with skin between them
        const root = [0.36, 0.075], ray = a => [root[0] - 0.62 * Math.cos(a), root[1] + 0.3 * Math.sin(a)], rays = span(9, t => mix(0.06, 0.92, t))
        c.globalAlpha = 0.9; fill(c, '#2f7fc4', [root, ...rays.map(ray)]); c.globalAlpha = 1
        for (let i = 0; i < 9; i++) fill(c, i % 2 ? 'rgb(150 216 240 / .75)' : 'rgb(96 178 224 / .55)', [root, ray(rays[i]), ray(rays[i + 1])])
        for (const a of rays) stroke(c, '#0f2a68', 0.0045, [root, ray(a)])
        for (const a of rays.slice(0, -1)) for (const t of [0.45, 0.62, 0.79]) disc(c, 'rgb(15 42 104 / .55)', ...[0, 1].map(k => mix(root[k], ray(a + 0.05)[k], t + 0.05 * Math.sin(a * 9))), 0.006)
      }
      const fade = c.createLinearGradient(-0.5, 0, -0.68, 0), ray = deck ? '12 27 76' : '63 127 184'; fade.addColorStop(0, `rgb(${ray} / 0)`); fade.addColorStop(1, `rgb(${ray} / .75)`)
      for (let i = 0; i < 9; i++) stroke(c, fade, 0.004, bend([-0.52, 0.012 * i], [-half - 0.02, 0.03 * i], [-0.68, 0.012 * i]))
    })
  },

  // Brocade from the hills: rows of diamonds, teeth and crosses, the same from both ends.
  'tho-cam'(c, { half }, deck) {
    const night = '#1c1e3c', red = '#cf2f2a', gold = '#f3b52f', white = '#f4ecd8', green = '#2c8f62', pink = '#d5407f', sky = '#3d9ccb'
    const tile = (x, step, draw) => { for (let z = -Math.ceil(EDGE / step) * step; z <= EDGE + step; z += step) { c.save(); c.translate(x, z); draw(); c.restore() } }
    const gem = (l, w, colour) => fill(c, colour, [[-l, 0], [0, -w], [l, 0], [0, w]])
    const bar = (x, w, colour) => { c.fillStyle = colour; c.fillRect(x - w / 2, -EDGE, w, 2 * EDGE) }
    const teeth = (x, l, w, colour) => tile(x, w, () => fill(c, colour, [[0, -w / 2], [l, 0], [0, w / 2]]))
    const zigzag = (x, l, w, colour, thick) => stroke(c, colour, thick, span(Math.ceil(4 * EDGE / w), (t, i) => [x + (i % 2 ? l : -l), -EDGE + i * w / 2]))
    const star = s => { for (let i = 0; i < 8; i++) { c.save(); c.rotate(i * TAU / 8); fill(c, i % 2 ? gold : red, [[0, 0], [0.42 * s, -0.17 * s], [s, 0]]); fill(c, i % 2 ? '#c98a17' : '#96201f', [[0, 0], [0.42 * s, 0.17 * s], [s, 0]]); c.restore() } gem(0.16 * s, 0.16 * s, white) }
    flood(c, half, deck ? night : red)
    if (!deck) { for (const x of [-0.5, 0.42]) { bar(x, 0.2, night); bar(x - 0.108, 0.008, gold); bar(x + 0.108, 0.008, gold); tile(x, 0.09, () => { gem(0.075, 0.041, gold); gem(0.05, 0.027, red); gem(0.024, 0.013, white) }) } return }
    for (const k of [1, -1]) {
      c.save(); c.scale(k, 1)
      bar(0.215, 0.012, gold); bar(0.23, 0.006, white); teeth(0.236, 0.03, 0.04, red)
      tile(0.32, 0.09, () => { gem(0.052, 0.042, pink); gem(0.036, 0.029, night); gem(0.022, 0.018, gold) }); tile(0.32, 0.09, () => { c.translate(0, 0.045); gem(0.016, 0.013, white) })
      c.save(); c.translate(0.404, 0); c.scale(-1, 1); teeth(0, 0.03, 0.04, red); c.restore(); bar(0.41, 0.006, white); bar(0.424, 0.012, gold)
      bar(0.475, 0.08, green); zigzag(0.475, 0.022, 0.06, white, 0.009); zigzag(0.475, 0.022, 0.06, red, 0.003)
      bar(0.524, 0.012, gold); tile(0.585, 0.06, () => { c.fillStyle = sky; c.fillRect(-0.03, -0.006, 0.06, 0.012); c.fillRect(-0.006, -0.024, 0.012, 0.048); gem(0.01, 0.01, white) }); bar(0.645, 0.012, gold)
      bar(0.695, 0.082, red); tile(0.695, 0.07, () => { gem(0.036, 0.03, gold); gem(0.02, 0.017, night) }); bar(0.742, 0.008, white)
      teeth(0.75, 0.05, 0.05, sky); teeth(0.775, 0.05, 0.05, pink); teeth(0.8, 0.12, 0.05, night)
      c.restore()
    }
    for (const z of [-0.2, 0.2]) { c.save(); c.translate(0, z); star(0.075); c.restore() }
    star(0.15); for (const x of [-0.17, 0.17]) { c.save(); c.translate(x, 0); gem(0.02, 0.02, white); c.restore() }
  },

  // Blue and white pottery: lotus on a vine, waves at both ends, fine cracks in the glaze.
  'men-lam'(c, shape, deck) {
    const { half } = shape, rnd = random(9), blue = '#1c3f94', pale = '#7f9fd6'
    const waves = (from, to, ground) => {        // rows of arcs, each row over the one before
      c.save(); c.beginPath(); c.rect(Math.min(from, to), -EDGE, Math.abs(to - from), 2 * EDGE); c.clip(); const R = 0.046, way = Math.sign(to - from)
      for (let i = 0, x = from - way * R; Math.abs(x - from) < Math.abs(to - from) + 2 * R; i++, x += way * R * 0.5) for (let z = -EDGE - (i % 2 ? R : 0); z < EDGE + R; z += 2 * R) for (const [r, colour] of [[1, ground], [0.94, blue], [0.78, ground], [0.6, pale], [0.42, ground], [0.24, blue]]) disc(c, colour, x, z, R * r)
      c.restore()
    }
    const petal = (l, w, a, tone = 1) => { c.save(); c.rotate(a); const g = c.createLinearGradient(0, 0, l, 0), tints = ['#f3f6f2', tone ? '#a9bfe6' : '#d5dff0', blue]; if (!deck) tints.reverse(); tints.forEach((t, i) => g.addColorStop([0, 0.45, 1][i], t)); fill(c, g, [...bend([0, 0], [l, 0], [l * 0.55, -w * 2]), ...bend([l, 0], [0, 0], [l * 0.55, w * 2])]); stroke(c, blue, 0.0028, [...bend([0, 0], [l, 0], [l * 0.55, -w * 2]), ...bend([l, 0], [0, 0], [l * 0.55, w * 2])]); c.restore() }
    const lotus = (x, z, s, turn = 0) => { c.save(); c.translate(x, z); c.rotate(turn); c.scale(s, s); for (const a of [-1.45, 1.45, -1.05, 1.05]) petal(0.15, 0.03, a, 0); for (const a of [-0.72, 0.72, -0.36, 0.36]) petal(0.165, 0.032, a); petal(0.17, 0.034, 0); disc(c, blue, 0.004, 0, 0.012); c.restore() }
    const leaf = (x, z, l, a) => { c.save(); c.translate(x, z); c.rotate(a); const edge = [...bend([0, 0], [l, 0], [l * 0.4, -l * 0.6]), ...bend([l, 0], [0, 0], [l * 0.4, l * 0.6])]; fill(c, '#5b7fc6', edge); stroke(c, blue, 0.003, edge); for (const t of [0.25, 0.45, 0.65]) for (const k of [-1, 1]) stroke(c, '#dfe8f6', 0.002, [[l * t, 0], [l * (t + 0.16), k * l * 0.15 * (1.2 - t)]]); stroke(c, '#dfe8f6', 0.0026, [[0, 0], [l * 0.92, 0]]); c.restore() }
    flood(c, half, deck ? across(c, [[0, '#f3f5ef'], [0.2, '#ecf1ef'], [EDGE, '#d6e2ec']]) : across(c, [[0, '#24499f'], [EDGE, '#16317a']]))
    if (!deck) { waves(half * 0.62, half + 0.1, '#eef2ee'); waves(-half * 0.68, -half - 0.1, '#eef2ee'); stroke(c, '#eef2ee', 0.005, rim(shape, 0.03), true); lotus(-0.06, 0, 1.15); return }
    for (let i = 0; i < 46; i++) { let x = mix(-half, half, rnd()), z = mix(-0.26, 0.26, rnd()), a = rnd() * TAU; stroke(c, 'rgb(96 108 128 / .2)', 0.0013, span(5, () => { x += 0.03 * Math.cos(a); z += 0.03 * Math.sin(a); a += (rnd() - 0.5) * 1.5; return [x, z] })) }
    const vine = span(80, t => { const x = mix(-0.7, 0.68, t); return [x, 0.095 * Math.sin(x * 7.4 + 0.5)] }); stroke(c, blue, 0.0075, vine)
    vine.forEach(([x, z], i) => { if (i % 8 === 4) { const k = i % 16 === 4 ? 1 : -1, a = k * 1.05; leaf(x, z, 0.082, a); const c1 = [x - 0.02, z - k * 0.055]; stroke(c, blue, 0.0036, [...bend([x, z], c1, [x + 0.045, z - k * 0.045]), ...span(9, t => [c1[0] + 0.013 * (1 - t) * Math.cos(t * 6 + 2.4) + 0.009, c1[1] + k * 0.013 * (1 - t) * Math.sin(t * 6 + 2.4)])]) } })
    lotus(0.05, 0, 1.12); lotus(-0.5, -0.01, 0.82); lotus(0.52, 0.01, 0.72)
    waves(half * 0.735, half + 0.1, '#f1f4ef'); waves(-half * 0.76, -half - 0.1, '#f1f4ef')
    for (const x of [half * 0.735, -half * 0.76]) { c.fillStyle = blue; c.fillRect(x - 0.007, -EDGE, 0.014, 2 * EDGE); c.fillRect(x - Math.sign(x) * 0.02 - 0.0025, -EDGE, 0.005, 2 * EDGE) }
    stroke(c, blue, 0.009, rim(shape, 0.012), true); stroke(c, blue, 0.003, rim(shape, 0.026), true)
  },

  // Lacquer and gold leaf: a dragon of the Ly kings, whose body winds like a train of waves, chasing the sun.
  'rong-ly'(c, shape, deck) {
    const { half } = shape, rnd = random(5), gold = '#f1c04a', light = '#ffe9a0', dark = '#2a0806'
    const g = c.createLinearGradient(-half, 0, half, 0); for (const [t, colour] of deck ? [[0, '#1a0605'], [0.35, '#4d0f0b'], [0.7, '#6f1710'], [1, '#2b0807']] : [[0, '#7c1510'], [0.5, '#b3261b'], [1, '#7c1510']]) g.addColorStop(t, colour)
    flood(c, half, g)
    for (let i = 0; i < 620; i++) disc(c, `rgb(255 214 110 / ${mix(0.05, 0.5, rnd() ** 3)})`, mix(-half, half, rnd()), mix(-0.28, 0.28, rnd()), mix(0.0008, 0.0032, rnd() ** 2))
    if (!deck) {                                  // the sun of a bronze drum
      for (const r of [0.2, 0.188, 0.14, 0.13]) { c.beginPath(); c.arc(0, 0, r, 0, TAU); c.strokeStyle = gold; c.lineWidth = 0.0035; c.stroke() }
      for (let i = 0; i < 14; i++) { c.save(); c.rotate(i * TAU / 14); fill(c, gold, [[0.03, -0.012], [0.118, 0], [0.03, 0.012]]); c.restore() } disc(c, gold, 0, 0, 0.036)
      for (let i = 0; i < 40; i++) { c.save(); c.rotate(i * TAU / 40); stroke(c, gold, 0.004, [[0.147, 0.004], [0.181, -0.004]]); c.restore() }
      stroke(c, gold, 0.006, rim(shape, 0.022), true); return
    }
    const curl = (x, z, s, k = 1) => { c.save(); c.translate(x, z); c.scale(s, s * k); stroke(c, 'rgb(226 160 60 / .62)', 0.006, [...span(22, t => [0.045 * (1 - 0.8 * t) * Math.cos(t * 8.5), 0.045 * (1 - 0.8 * t) * Math.sin(t * 8.5)])]); stroke(c, 'rgb(226 160 60 / .62)', 0.006, bend([0.045, 0], [-0.13, 0.05], [0.02, 0.075])); stroke(c, 'rgb(226 160 60 / .4)', 0.004, bend([0.02, 0.062], [-0.17, 0.066], [-0.04, 0.1])); c.restore() }
    c.save(); trace(c, rim(shape, 0.028)); c.clip()
    for (const [x, z, s, k] of [[-0.62, 0.15, 0.9, 1], [-0.3, -0.16, 1, -1], [0.02, 0.165, 1, 1], [0.3, -0.165, 0.9, -1], [0.52, 0.135, 0.8, 1], [-0.72, -0.12, 0.7, -1]]) curl(x, z, s, k)
    c.restore()
    // Sun
    const glow = c.createRadialGradient(0.79, 0, 0.02, 0.79, 0, 0.15); glow.addColorStop(0, 'rgb(255 190 80 / .9)'); glow.addColorStop(1, 'rgb(255 120 40 / 0)'); flood(c, half, glow); disc(c, '#fbe3a0', 0.79, 0, 0.05); disc(c, '#f6b53a', 0.79, 0, 0.043)
    // Body: s runs from the tip of the tail to the neck.
    const NECK = 0.44, at = s => { const x = mix(-0.93, NECK, s), swing = (0.03 + 0.075 * Math.sin(Math.PI * Math.min(1, s * 1.08)) ** 0.7) * (1 - 0.55 * s ** 9); return [x, swing * Math.sin(34 * s ** 0.9 + 0.4)] }
    const N = 340, line = span(N, at), thick = s => 0.004 + 0.027 * Math.min(1, s * 1.6) ** 0.8, normal = i => { const a = line[Math.max(0, i - 1)], b = line[Math.min(N, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l] }
    const off = (i, d) => { const n = normal(i), r = thick(i / N) * d; return [line[i][0] + n[0] * r, line[i][1] + n[1] * r] }
    for (let i = 14; i < N - 4; i += 6) { const p = off(i, -0.9), q = off(Math.max(0, i - 7), -1.9), r = off(i + 5, -0.9); fill(c, i % 12 ? '#e59a2c' : light, [p, q, r]) }        // crest along the back
    for (const [s, k] of [[0.3, 1], [0.44, -1], [0.68, 1], [0.84, -1]]) {    // four thin legs with claws
      const i = Math.round(s * N), hip = off(i, 0.5 * k), at = (x, z) => [hip[0] + x, hip[1] + k * z], thigh = bend(hip, at(-0.034, 0.05), at(-0.04, 0.012)), shin = bend(at(-0.034, 0.05), at(0.022, 0.078), at(-0.02, 0.078)), foot = shin.at(-1)
      const claws = [-0.75, -0.2, 0.35, 0.95].map(d => bend(foot, [foot[0] + 0.03 * Math.cos(d), foot[1] + k * 0.03 * Math.sin(d)], [foot[0] + 0.02 * Math.cos(d + 0.7), foot[1] + k * 0.02 * Math.sin(d + 0.7)]))
      for (const [colour, more] of [[dark, 0.005], [gold, 0]]) { stroke(c, colour, 0.02 + more, thigh); stroke(c, colour, 0.0115 + more, shin); for (const claw of claws) stroke(c, more ? dark : light, 0.0042 + more * 0.7, claw) }
    }
    const hide = d => [...span(N, (_, i) => off(i, d)), ...span(N, (_, i) => off(N - i, -d))], sheen = across(c, [[0, '#ffdf86'], [0.07, gold], [0.16, '#d18a1e']])
    fill(c, dark, hide(1.16)); fill(c, sheen, hide(1))
    for (let i = 10; i < N; i += 4) { const s = i / N, a = off(i, 0.95), m = off(Math.max(0, i - 4), 0), b = off(i, -0.95); stroke(c, 'rgb(96 32 8 / .75)', 0.0022 + 0.001 * s, bend(a, b, m)) }          // scales
    stroke(c, 'rgb(255 244 200 / .85)', 0.0032, span(N, (_, i) => off(i, -0.45)))
    // Head, looking at the sun: mane, crest over the lip, open jaws.
    const [hx, hz] = line[N]; c.save(); c.translate(hx, hz); c.rotate(-0.06); c.scale(1.22, 1.22)
    for (const [z, l, lift] of [[-0.03, 0.17, -0.075], [-0.022, 0.2, -0.05], [-0.01, 0.19, -0.02], [0.018, 0.17, 0.035], [0.026, 0.14, 0.062]]) { const flame = [...bend([0.03, z], [-l, z + lift], [-0.05, z + lift * 1.7]), ...bend([-l, z + lift], [0.02, z + 0.013], [-0.06, z + lift * 0.9])]; fill(c, '#e8912a', flame); stroke(c, dark, 0.0022, flame, true) }
    const skull = [...bend([-0.02, -0.034], [0.07, -0.03], [0.03, -0.056]), ...bend([0.07, -0.03], [0.135, -0.012], [0.11, -0.036]), ...bend([0.135, -0.012], [0.07, 0.004], [0.1, 0.006]), ...bend([0.07, 0.004], [0.118, 0.026], [0.085, 0.022]), ...bend([0.118, 0.026], [0.03, 0.036], [0.075, 0.046]), ...bend([0.03, 0.036], [-0.02, 0.032], [0, 0.036])]
    fill(c, dark, skull.map(([x, z]) => [x * 1.05, z * 1.12])); fill(c, gold, skull); fill(c, '#a51f14', bend([0.066, 0.004], [0.116, 0.022], [0.09, 0.0])); for (const x of [0.085, 0.1, 0.114]) stroke(c, '#fff6dc', 0.003, [[x, -0.002], [x + 0.002, 0.006]])
    const plume = [...bend([0.118, -0.018], [0.15, -0.1], [0.165, -0.04]), ...bend([0.15, -0.1], [0.098, -0.022], [0.118, -0.065])]; fill(c, light, plume); stroke(c, dark, 0.002, plume, true)
    disc(c, '#fff8e6', 0.052, -0.018, 0.0105); disc(c, dark, 0.055, -0.018, 0.006); stroke(c, dark, 0.004, bend([0.034, -0.03], [0.07, -0.028], [0.05, -0.042])); stroke(c, light, 0.003, bend([0.12, -0.01], [0.02, 0.1], [0.12, 0.08])); c.restore()
    stroke(c, gold, 0.006, rim(shape, 0.012), true); stroke(c, 'rgb(241 192 74 / .5)', 0.0025, rim(shape, 0.024), true)
  },
}

// Draws one side in a box of w by h pixels at (0, y), stretched to the board's length and EDGE either way.
function sheet(c, board, deck, y, w, h) {
  c.save(); c.beginPath(); c.rect(0, y, w, h); c.clip(); c.translate(w / 2, y + h / 2); c.scale(w / 2 / board.shape.half, h / 2 / EDGE); c.lineJoin = c.lineCap = 'round'
  ART[board.id](c, board.shape, deck); c.restore()
}
// Both sides on one canvas for the graphics card: the deck in the upper half, the underside in the lower one.
export const SHEET = { w: 2048, h: 1024, edge: EDGE }
export function deckSheet(board, canvas = document.createElement('canvas')) {
  canvas.width = SHEET.w; canvas.height = SHEET.h; const c = canvas.getContext('2d')
  sheet(c, board, true, 0, SHEET.w, SHEET.h / 2); sheet(c, board, false, SHEET.h / 2, SHEET.w, SHEET.h / 2)
  return canvas
}
// The board standing on its tail, deck towards the customer; the longest one fills the height.
export function portrait(board, canvas, longest) {
  const c = canvas.getContext('2d'), { width: w, height: h } = canvas, { shape } = board, k = h * 0.97 / 2 / longest
  c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, w, h); c.translate(w / 2, h - (h * 0.015 + shape.half * k)); c.rotate(-Math.PI / 2); c.scale(k, k); c.lineJoin = c.lineCap = 'round'
  c.save(); trace(c, outline(shape)); c.clip(); ART[board.id](c, shape, true)
  // Light from the left, falling off towards the right rail.
  const g = c.createLinearGradient(0, -shape.width, 0, shape.width); for (const [t, colour] of [[0, 'rgb(255 255 255 / .1)'], [0.16, 'rgb(255 255 255 / .42)'], [0.3, 'rgb(255 255 255 / .04)'], [0.7, 'rgb(4 30 40 / 0)'], [1, 'rgb(4 30 40 / .5)']]) g.addColorStop(t, colour)
  c.fillStyle = g; c.fillRect(-shape.half, -shape.width, 2 * shape.half, 2 * shape.width); c.restore()
}
