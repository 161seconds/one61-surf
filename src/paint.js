// The artwork on the boards and what else is painted by hand. Everything is drawn with a 2D canvas, the boards in metres: nose to the right, right rail at the bottom.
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

  // Split bamboo in a twill, each strip over two and under two: across the bottom, then in rows round the sides, with a bound hoop for
  // the rim. The outside is dark from the resin that keeps the sea out, under a worn band of blue paint. Seen from above, the sides
  // are narrow rings (board.js).
  'thung-chai'(c, { width: R }, deck) {
    const rnd = random(12), tone = (colour, k) => `rgb(${colour.map(v => Math.min(255, v * k)).join(' ')})`, bamboo = deck ? [216, 172, 104] : [122, 82, 46], blue = [52, 128, 164], S = 0.033, ROWS = 9, N = 124, GAP = 0.05
    const from = deck ? 0.6 : 0.55, ring = i => from + (0.734 - from) * (1 - (1 - Math.min(Math.max(i, 0) / ROWS, 1)) ** 1.5), spot = (r, a) => [r * Math.cos(a), r * Math.sin(a)], hoop = (r, w, colour) => { c.beginPath(); c.arc(0, 0, r, 0, TAU); c.strokeStyle = colour; c.lineWidth = w; c.stroke() }
    // Calls draw with the first cell of every strip that lies on top, and how many cells it covers each way.
    const twill = (i0, i1, j0, j1, draw) => { for (let i = i0; i < i1; i++) for (let j = j0; j < j1; j++) { const n = (i + j + 400) % 4; if (n === 0) draw(i, j, 1, 2); else if (n === 2) draw(i, j, 2, 1) } }
    const strip = (at, colour, i, j, di, dj) => {        // at turns cells into metres; the ends dive under the next strip
      const quad = (a, b, d, e) => [at(a, d), at(a, (d + e) / 2), at(a, e), at(b, e), at(b, (d + e) / 2), at(b, d)], [i0, i1, j0, j1] = [i + GAP, i + di - GAP, j + GAP, j + dj - GAP]
      fill(c, tone(colour, 0.8 + 0.24 * rnd()), quad(i0, i1, j0, j1)); const end = 0.24; for (const far of [0, 1]) fill(c, 'rgb(46 22 4 / .34)', dj > di ? quad(i0, i1, far ? j1 - end : j0, far ? j1 : j0 + end) : quad(far ? i1 - end : i0, far ? i1 : i0 + end, j0, j1))
    }
    c.fillStyle = tone(bamboo, 0.36); c.fillRect(-R, -R, 2 * R, 2 * R)
    twill(-20, 20, -20, 20, (i, j, di, dj) => { if (Math.hypot(i + di / 2, j + dj / 2) * S < from + S) strip((a, b) => [b * S, a * S], bamboo, i, j, di, dj) })
    if (deck) for (const [x, z, l, w] of [[0, 0, 0.58, 0.028], [0.24, 0, 0.05, 0.53], [-0.3, 0, 0.05, 0.5]]) { c.fillStyle = 'rgb(40 20 4 / .5)'; c.fillRect(x - l - 0.007, z - w - 0.007, 2 * l + 0.014, 2 * w + 0.014); c.fillStyle = '#c08f52'; c.fillRect(x - l, z - w, 2 * l, 2 * w); c.fillStyle = 'rgb(255 236 190 / .3)'; c.fillRect(x - l, z - w, 2 * l, 0.012) }      // slats to stand on
    c.save(); c.beginPath(); c.rect(-R, -R, 2 * R, 2 * R); c.arc(0, 0, from, 0, TAU, true); c.clip()
    twill(-1, ROWS, 0, N, (i, j, di, dj) => strip((a, b) => spot(ring(a), b / N * TAU), !deck && i > 2 && i < 7 && rnd() > 0.05 ? blue : bamboo, i, j, di, dj)); c.restore()
    // It gets darker towards the bottom.
    if (deck) { const g = c.createRadialGradient(0, 0, 0.3, 0, 0, 0.74); for (const [t, k] of [[0, 0.16], [0.62, 0.42], [0.75, 0.4], [1, 0]]) g.addColorStop(t, `rgb(36 16 2 / ${k})`); c.fillStyle = g; c.fillRect(-R, -R, 2 * R, 2 * R) }
    hoop(from, 0.02, tone(bamboo, 0.7)); hoop(R - 0.025, 0.054, '#d9b26a'); hoop(R - 0.045, 0.004, '#8a5f2c'); hoop(R - 0.017, 0.003, '#a87838')
    for (let i = 0; i < 44; i++) { const a = i / 44 * TAU; for (const k of [-1, 1]) stroke(c, '#5e3617', 0.007, [spot(R - 0.053, a - k * 0.016), spot(R, a + k * 0.016)]) }
  },
}

// What one travels to a place for, on a card a metre wide and a metre and a half high. The horizon lies at SEA; the wave comes on top.
const SEA = 0.8, flow = (points, shut = false, n = 8) => {               // a smooth line through the points
  const m = points.length, at = i => shut ? points[(i + m) % m] : points[Math.max(0, Math.min(m - 1, i))], out = []
  for (let i = 0; i < (shut ? m : m - 1); i++) for (let j = 0; j < n; j++) { const t = j / n, [a, b, d, e] = [at(i - 1), at(i), at(i + 1), at(i + 2)]; out.push([0, 1].map(k => 0.5 * (2 * b[k] + (d[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * d[k] - e[k]) * t * t + (3 * b[k] - a[k] - 3 * d[k] + e[k]) * t ** 3))) }
  return shut ? out : [...out, points[m - 1]]
}
const down = (c, y0, y1, colours) => { const g = c.createLinearGradient(0, y0, 0, y1); colours.forEach((colour, i) => g.addColorStop(i / (colours.length - 1), colour)); return g }
const band = (c, y0, y1, colours) => { c.fillStyle = down(c, y0, y1, colours); c.fillRect(0, y0, 1, y1 - y0) }
const ground = (points, y) => [...flow(points), [points.at(-1)[0], y], [points[0][0], y]]                    // hills down to the line y
const cloud = (c, colour, x, y, s) => { for (const [a, b, r] of [[-0.1, 0, 0.034], [-0.05, -0.018, 0.045], [0.005, -0.03, 0.055], [0.06, -0.012, 0.042], [0.105, 0.002, 0.03]]) disc(c, colour, x + a * s, y + b * s, r * s); c.fillRect(x - 0.1 * s, y - 0.002 * s, 0.205 * s, 0.034 * s) }
function palm(c, x, y, tall, lean, dark) {
  const top = [x + lean, y - tall], trunk = bend([x, y], top, [x + lean * 0.15, y - tall * 0.55]); trunk.forEach((p, i) => i && stroke(c, dark ? '#0b2033' : i % 2 ? '#7b5532' : '#8d6640', mix(0.026, 0.014, i / trunk.length), [trunk[i - 1], p]))
  for (const [a, l] of [[-3.05, 0.2], [-2.6, 0.21], [-2.1, 0.17], [-1.5, 0.15], [-0.95, 0.18], [-0.45, 0.21], [0, 0.2], [0.42, 0.15], [2.75, 0.15]]) {
    const tip = [top[0] + l * Math.cos(a), top[1] + l * Math.sin(a) * 0.62 + 0.075], rib = bend(top, tip, [top[0] + 0.6 * l * Math.cos(a), top[1] + 0.95 * l * Math.sin(a) * 0.62 - 0.05]), low = bend(tip, top, [top[0] + 0.5 * l * Math.cos(a), top[1] + 0.8 * l * Math.sin(a) * 0.62 + 0.03])
    fill(c, dark ? '#0d2a35' : a > -1.6 ? '#2f7d3a' : '#25693a', [...rib, ...low]); stroke(c, dark ? '#16404a' : '#7fbf55', 0.004, rib)
  }
}
const VIEWS = {
  'bai-dua'(c) {
    band(c, 0, SEA, ['#3f98c8', '#9fd3dc', '#f6e7c4']); disc(c, 'rgb(255 247 214 / .55)', 0.27, 0.36, 0.13); disc(c, '#fffbe6', 0.27, 0.36, 0.075); cloud(c, '#fdf6e6', 0.5, 0.24, 1); cloud(c, 'rgb(253 246 230 / .7)', 0.2, 0.6, 0.8)
    fill(c, '#7fb59a', ground([[0.36, 0.81], [0.5, 0.71], [0.6, 0.65], [0.7, 0.68], [0.83, 0.6], [1, 0.63]], SEA)); fill(c, '#4f9460', ground([[0.55, 0.81], [0.7, 0.74], [0.85, 0.7], [1, 0.72]], SEA))
    return { sea: ['#3fc0b6', '#17959a'], face: ['#8fe6cf', '#2bb3a9', '#0d7580'], hollow: '#0a5a68', lip: '#1f9fa0', foam: '#fbf8ec', shade: '#b7dcd6', wet: '#c39d68', sand: ['#ecd3a0', '#dcb878'],
      front() {
        palm(c, 0.99, 1.33, 0.78, -0.2); palm(c, 0.9, 1.38, 0.52, -0.16)
        c.save(); c.translate(0.27, 1.355); c.scale(1, 0.55); disc(c, 'rgb(120 84 40 / .35)', 0.03, 0.06, 0.13); disc(c, '#6d4a25', 0, 0, 0.125); disc(c, '#a87b43', 0, -0.03, 0.118); c.restore()      // a round basket boat, bottom up
        for (const k of [-0.075, -0.04, 0, 0.04, 0.075]) stroke(c, '#7d5529', 0.004, bend([0.27 + k * 1.2, 1.38], [0.27 + k * 0.5, 1.283], [0.27 + k * 1.15, 1.32])); for (const y of [1.31, 1.335, 1.36]) stroke(c, '#7d5529', 0.0035, bend([0.27 - 0.112, y + 0.002], [0.27 + 0.112, y + 0.002], [0.27, y + 0.05]))
      } }
  },
  'cat-den'(c) {
    const rnd = random(12)
    band(c, 0, SEA, ['#2f6fa8', '#86bcd8', '#e6eee4'])
    for (let i = 0; i < 46; i++) { const t = i / 45, x = 0.53 - 0.6 * t ** 1.25, y = 0.335 - 0.2 * t ** 0.62; for (const [dx, dy, colour] of [[0.012, 0.014, '#7d747c'], [-0.004, -0.012, '#b9aaa8']]) disc(c, colour, x + dx + 0.03 * t * (rnd() - 0.5), y + dy + 0.05 * t * (rnd() - 0.5), mix(0.02, 0.075, t) * mix(0.75, 1.15, rnd())) }
    const cone = [[-0.05, 0.8], [0.12, 0.745], [0.27, 0.645], [0.39, 0.5], [0.475, 0.355], [0.52, 0.345], [0.565, 0.352], [0.66, 0.51], [0.78, 0.65], [0.92, 0.745], [1.05, 0.79]]; fill(c, '#4a5f78', ground(cone, SEA))
    fill(c, '#33475f', [[0.52, 0.345], [0.565, 0.352], ...flow([[0.565, 0.352], [0.66, 0.51], [0.78, 0.65], [0.92, 0.745], [1.05, 0.79]]), [1.05, 0.8], [0.6, 0.8], ...flow([[0.6, 0.8], [0.56, 0.68], [0.585, 0.56], [0.535, 0.45], [0.52, 0.345]])])
    for (const [a, b, m] of [[[0.49, 0.36], [0.3, 0.7], [0.45, 0.55]], [[0.505, 0.36], [0.44, 0.74], [0.5, 0.56]], [[0.545, 0.36], [0.76, 0.72], [0.6, 0.58]]]) stroke(c, 'rgb(20 32 48 / .4)', 0.006, bend(a, b, m)); stroke(c, '#ff8a3c', 0.012, [[0.488, 0.35], [0.553, 0.35]])
    fill(c, '#3f8a58', ground([[0, 0.77], [0.2, 0.755], [0.45, 0.768], [0.75, 0.75], [1, 0.74]], SEA + 0.01))
    return { sea: ['#3a86c8', '#1d5fa0'], face: ['#7fc4ea', '#2a78bd', '#123f78'], hollow: '#0d2f5c', lip: '#2168ad', foam: '#fbfbf6', shade: '#b4cde0', wet: '#19181c', sand: ['#3c393e', '#252327'],
      front() { for (const [x, y, s] of [[0.8, 1.36, 1.1], [0.93, 1.33, 0.8], [0.16, 1.41, 0.75]]) { fill(c, '#0f0f12', flow([[-0.13, 0.03], [-0.09, -0.045], [0, -0.085], [0.08, -0.05], [0.13, 0.03], [0, 0.045]].map(([a, b]) => [x + a * s, y + b * s]), true)); fill(c, '#55525c', flow([[-0.085, -0.03], [0, -0.075], [0.05, -0.05], [-0.02, -0.03]].map(([a, b]) => [x + a * s, y + b * s]), true)) } } }
  },
  'dem-da-quang'(c) {
    const rnd = random(8)
    band(c, 0, SEA, ['#060d2b', '#0e2350', '#1d4a78']); for (let i = 0; i < 90; i++) disc(c, `rgb(226 238 255 / ${mix(0.25, 1, rnd())})`, rnd(), 0.06 + 0.66 * rnd() ** 1.3, mix(0.0015, 0.0052, rnd() ** 4))
    const glow = c.createRadialGradient(0.68, 0.32, 0.05, 0.68, 0.32, 0.34); glow.addColorStop(0, 'rgb(170 205 255 / .55)'); glow.addColorStop(1, 'rgb(80 130 220 / 0)'); c.fillStyle = glow; c.fillRect(0, 0, 1, SEA)
    disc(c, '#f6f3df', 0.68, 0.32, 0.105); for (const [x, y, r] of [[0.65, 0.29, 0.03], [0.705, 0.335, 0.036], [0.655, 0.36, 0.018], [0.72, 0.275, 0.014]]) disc(c, 'rgb(170 176 178 / .55)', x, y, r)
    fill(c, '#0c2140', ground([[0, 0.7], [0.12, 0.64], [0.25, 0.69], [0.38, 0.74], [0.52, 0.8]], SEA)); for (const x of [0.62, 0.79, 0.9]) { disc(c, 'rgb(255 238 180 / .35)', x, 0.795, 0.016); disc(c, '#fff3c4', x, 0.795, 0.006) }
    return { sea: ['#123f6c', '#0b2a52'], face: ['#37c8f0', '#0f5fa6', '#0a2650'], hollow: '#071b3d', lip: '#1580c4', foam: '#a5f3ff', shade: '#28b4ee', shine: '#35c6ff', wet: '#33405c', sand: ['#4d5468', '#343a4e'],
      front() {
        palm(c, 1.0, 1.4, 0.86, -0.17, true); const g = c.createRadialGradient(0.2, 1.1, 0.01, 0.2, 1.1, 0.3); g.addColorStop(0, 'rgb(255 176 84 / .75)'); g.addColorStop(1, 'rgb(255 150 60 / 0)'); c.fillStyle = g; c.fillRect(0, 0.75, 0.6, 0.75)
        stroke(c, '#8a5a2c', 0.014, bend([0.1, 1.42], [0.2, 0.99], [0.07, 1.05])); fill(c, '#ffc566', flow([[0.2, 1.03], [0.255, 1.055], [0.265, 1.1], [0.24, 1.145], [0.2, 1.155], [0.16, 1.145], [0.135, 1.1], [0.145, 1.055]], true)); for (const k of [-0.035, 0, 0.035]) stroke(c, '#e58a34', 0.004, bend([0.2 + k * 0.4, 1.032], [0.2 + k * 0.4, 1.153], [0.2 + k * 2.4, 1.095])); stroke(c, '#d3362a', 0.008, [[0.2, 1.155], [0.2, 1.205]])
      } }
  },
  'ha-long'(c) {
    band(c, 0, SEA, ['#7fb8bf', '#d9e4cf', '#fbeecb']); disc(c, 'rgb(255 250 226 / .6)', 0.7, 0.3, 0.1); disc(c, '#fffdf0', 0.7, 0.3, 0.058)
    const isle = (colours, x, w, h) => { const shape = [[-0.5, 0], [-0.46, -0.5], [-0.33, -0.83], [-0.14, -0.97], [0.05, -1], [0.2, -0.86], [0.31, -0.74], [0.42, -0.42], [0.5, 0]].map(([a, b]) => [x + a * w, SEA + b * h]); fill(c, down(c, SEA - h, SEA, colours), ground(shape, SEA)) }
    for (const [x, w, h] of [[0.36, 0.24, 0.32], [0.56, 0.2, 0.24], [0.88, 0.3, 0.3]]) isle(['#8fb5ac', '#dfe5cf'], x, w, h)
    for (const [x, w, h] of [[0.2, 0.3, 0.48], [0.97, 0.26, 0.42]]) isle(['#4f8a78', '#a9c6ae'], x, w, h)
    isle(['#1f5a45', '#5d9077'], 0.03, 0.34, 0.62); for (const [x, y] of [[0.02, 0.36], [0.07, 0.45], [0.12, 0.58]]) stroke(c, 'rgb(232 236 214 / .5)', 0.009, bend([x, y], [x + 0.012, y + 0.15], [x + 0.022, y + 0.07]))
    // The cock and the hen
    for (const [x, k, s] of [[0.475, 1, 1], [0.575, -1, 0.72]]) fill(c, '#5b5c4c', flow([[-0.016, 0], [-0.012, -0.03], [-0.045, -0.05], [-0.05, -0.085], [-0.02, -0.105], [0.008, -0.13], [0.012, -0.155], [0.028, -0.16], [0.048, -0.145], [0.03, -0.135], [0.035, -0.09], [0.026, -0.05], [0.012, -0.03], [0.016, 0]].map(([a, b]) => [x + a * k * s, SEA + 0.004 + b * s]), true))
    // A junk under brown sails
    c.save(); c.translate(0.77, SEA + 0.012); fill(c, '#5a2f1c', flow([[-0.105, -0.034], [-0.07, 0], [0.06, 0.002], [0.1, -0.044], [0.04, -0.022], [-0.05, -0.022]], true))
    for (const [x, w, h] of [[-0.055, 0.05, 0.11], [0.008, 0.07, 0.17], [0.066, 0.042, 0.1]]) { fill(c, '#b5562b', [...bend([x - w * 0.35, -0.03], [x + w * 0.1, -0.03 - h], [x - w * 0.62, -0.03 - h * 0.6]), ...bend([x + w * 0.1, -0.03 - h], [x + w * 0.55, -0.035], [x + w * 0.75, -0.03 - h * 0.6])]); for (const t of [0.25, 0.5, 0.75]) stroke(c, '#7a331a', 0.003, [[x - w * 0.42, -0.03 - h * t], [x + w * 0.52, -0.03 - h * t * 1.02]]) } c.restore()
    c.fillStyle = down(c, 0.68, SEA, ['rgb(251 243 214 / 0)', 'rgb(251 243 214 / .75)']); c.fillRect(0, 0.68, 1, SEA - 0.68)
    return { sea: ['#7fd0b0', '#2f9f86'], face: ['#a9ecc4', '#3fb795', '#12705f'], hollow: '#0d5549', lip: '#2f9f83', foam: '#fcfaee', shade: '#bfe0cb', wet: '#c7a36c', sand: ['#ecd6a6', '#d9b97c'], front() {} }
  },
}
function breaker(c, { sea, face, hollow, lip, foam, shade, shine, wet, sand }) {
  const rnd = random(21), puffs = (n, at, small, big) => { const all = span(n, t => [...at(t), mix(small, big, rnd())]); for (const [x, y, r] of all) disc(c, shade, x + 0.004, y + 0.013, r); for (const [x, y, r] of all) disc(c, foam, x, y, r) }
  band(c, SEA, 1.3, sea); for (let i = 0; i < 26; i++) { const y = mix(SEA + 0.01, 1.0, rnd() ** 1.6), x = rnd(), l = mix(0.02, 0.09, (y - SEA) / 0.2); stroke(c, `rgb(255 255 255 / ${mix(0.12, 0.4, rnd())})`, 0.003, [[x, y], [x + l, y]]) }
  // The face, still whole on the right, with the light coming through under its crest
  fill(c, down(c, 0.79, 1.14, face), [...flow([[0.24, 1.15], [0.32, 0.93], [0.43, 0.82], [0.56, 0.79], [0.72, 0.835], [0.88, 0.89], [1.05, 0.925]]), [1.05, 1.15]])
  for (let i = 0; i < 15; i++) { const x = 0.56 + i * 0.035, top = 0.815 + Math.max(0, x - 0.6) * 0.26; stroke(c, 'rgb(255 255 255 / .26)', 0.0035, bend([x + 0.09, 1.13], [x - 0.02, top + 0.02], [x - 0.035, 1.03])) }
  // The hollow, and the lip that is thrown over it
  fill(c, hollow, flow([[0.46, 0.93], [0.52, 0.855], [0.61, 0.85], [0.675, 0.91], [0.69, 1.0], [0.63, 1.085], [0.53, 1.1], [0.46, 1.03]], true)); for (const k of [0.022, 0.05, 0.08]) stroke(c, lip, 0.005, flow([[0.675 - k, 1.0], [0.66 - k, 0.93 + k * 0.4], [0.6 - k * 0.6, 0.87 + k * 0.7], [0.53, 0.875 + k * 0.8], [0.485 + k * 0.4, 0.94 + k * 0.4]]))
  fill(c, down(c, 0.74, 1, [face[0], lip, lip]), [...flow([[0.2, 1.03], [0.3, 0.86], [0.42, 0.765], [0.55, 0.735], [0.67, 0.785], [0.745, 0.88], [0.765, 0.985]]), ...flow([[0.765, 0.985], [0.7, 0.91], [0.63, 0.855], [0.54, 0.86], [0.47, 0.93], [0.45, 1.03]])])
  if (shine) { c.shadowColor = shine; c.shadowBlur = c.canvas.width * 0.07 }
  puffs(20, t => { const [x, y] = flow([[0.5, 0.742], [0.6, 0.752], [0.69, 0.808], [0.748, 0.89], [0.768, 0.99]], false, 5)[Math.round(t * 20)]; return [x + 0.012 * (rnd() - 0.5), y + 0.012 * (rnd() - 0.5)] }, 0.006, 0.02)
  puffs(16, t => [mix(0.66, 0.86, t), 1.1 - 0.075 * Math.sin(Math.PI * t) * rnd()], 0.016, 0.036)
  puffs(34, t => [mix(-0.04, 0.43, t), 1.1 - (0.16 * Math.sin(Math.PI * Math.min(1, t * 0.62 + 0.36)) + 0.03) * rnd()], 0.028, 0.056); c.shadowBlur = 0
  for (let i = 0; i < 16; i++) { const y = mix(1.15, 1.245, rnd()), x = rnd(); stroke(c, `rgb(255 255 255 / ${mix(0.2, 0.5, rnd())})`, 0.004, [[x, y], [x + mix(0.04, 0.13, rnd()), y]]) }
  // The beach
  const edge = by => flow([[-0.05, 1.27], [0.15, 1.245], [0.35, 1.262], [0.55, 1.235], [0.78, 1.225], [1.05, 1.2]].map(([x, y]) => [x, y + by])), shut = [[1.05, 1.55], [-0.05, 1.55]]
  fill(c, foam, [...edge(0), ...shut]); fill(c, wet, [...edge(0.024), ...shut]); fill(c, down(c, 1.27, 1.5, sand), [...edge(0.062), ...shut])
}
// A postcard, pegged to a line by its upper edge.
export function postcard({ id }, canvas) {
  const c = canvas.getContext('2d'), k = canvas.width; c.setTransform(k, 0, 0, k, 0, 0); c.clearRect(0, 0, 1, 1.5); c.lineJoin = c.lineCap = 'round'
  c.fillStyle = '#f7f1e0'; c.fillRect(0, 0.05, 1, 1.45); c.save(); c.beginPath(); c.rect(0.05, 0.1, 0.9, 1.35); c.clip()
  const view = VIEWS[id](c); breaker(c, view); view.front(); c.restore()
  for (const x of [0.2, 0.8]) { fill(c, '#8a6232', [[x - 0.028, 0], [x + 0.028, 0], [x + 0.022, 0.135], [x - 0.022, 0.135]]); fill(c, '#d2a868', [[x - 0.02, 0], [x + 0.012, 0], [x + 0.01, 0.128], [x - 0.016, 0.128]]) }
}

// How far to either side of the middle the drawing of a board reaches.
export const reachOf = ({ deep, width }) => deep ? width : EDGE
// Draws one side in a box of w by h pixels at (0, y), stretched to the board's length and that reach.
function sheet(c, board, deck, y, w, h) {
  c.save(); c.beginPath(); c.rect(0, y, w, h); c.clip(); c.translate(w / 2, y + h / 2); c.scale(w / 2 / board.shape.half, h / 2 / reachOf(board.shape)); c.lineJoin = c.lineCap = 'round'
  ART[board.id](c, board.shape, deck); c.restore()
}
// The blanket every grandmother keeps in her wardrobe: a peacock among peonies on red plush. One unit wide, the edge at the neck on top.
export function blanket(canvas = document.createElement('canvas')) {
  const W = 768, H = 7 / 6; canvas.width = W; canvas.height = W * H; const c = canvas.getContext('2d'); c.setTransform(W, 0, 0, W, 0, 0); c.lineJoin = c.lineCap = 'round'
  band(c, 0, H, ['#7a0819', '#a50f26', '#8c0b20'])
  const leaf = (x, y, a, l, colour) => { const tip = [x + l * Math.cos(a), y + l * Math.sin(a)], side = k => bend([x, y], tip, [x + l * 0.5 * Math.cos(a) - k * l * 0.42 * Math.sin(a), y + l * 0.5 * Math.sin(a) + k * l * 0.42 * Math.cos(a)]); fill(c, colour, [...side(1), ...side(-1).reverse()]); stroke(c, 'rgb(220 226 140 / .55)', l * 0.035, [[x, y], tip]) }
  const peony = (x, y, r, [dark, mid, pale]) => {
    for (let i = 0; i < 5; i++) leaf(x, y, i * TAU / 5 + x * 9, r * 1.55, i % 2 ? '#1f5a34' : '#2f7a3f')
    for (const [ring, n, size, colour] of [[0.66, 9, 0.40, dark], [0.50, 8, 0.36, mid], [0.32, 6, 0.32, pale], [0.13, 4, 0.22, mid]]) for (let i = 0; i < n; i++) { const a = i / n * TAU + ring * 7, u = x + r * ring * Math.cos(a), v = y + r * ring * Math.sin(a); disc(c, colour, u, v, r * size); c.beginPath(); c.arc(u, v, r * size * 0.92, a - 1, a + 1); c.strokeStyle = 'rgb(255 236 232 / .55)'; c.lineWidth = r * 0.03; c.stroke() }
    disc(c, '#e9b640', x, y, r * 0.12)
  }
  const pink = ['#c9305a', '#e8648a', '#f7b3c4'], cream = ['#e39a86', '#f4c9b4', '#fdeee0']
  peony(0.19, 0.24, 0.085, pink); peony(0.81, 0.24, 0.085, cream)
  // The fan: three rows of feathers, each with an eye.
  const root = [0.5, 0.80]
  for (const [far, n, size] of [[0.50, 21, 1], [0.385, 17, 0.92], [0.27, 13, 0.82]]) for (let i = 0; i < n; i++) {
    const a = mix(-1.06, 0.06, i / (n - 1)) * Math.PI, tip = [root[0] + far * 0.86 * Math.cos(a), root[1] + far * Math.sin(a)]; stroke(c, '#7c9a34', 0.005, [root, tip])
    c.save(); c.translate(...tip); c.rotate(Math.atan2(tip[1] - root[1], tip[0] - root[0])); c.scale(size, size); for (let k = -5; k <= 5; k++) stroke(c, k % 2 ? '#3d8f45' : '#8fae3c', 0.0035, [[-0.10 + 0.012 * Math.abs(k), 0], [0.040 - 0.006 * Math.abs(k), k * 0.0085]])
    c.scale(1.3, 1); for (const [colour, x, r] of [['#d9b23c', 0, 0.034], ['#2c9a5e', 0, 0.028], ['#27b7cf', -0.003, 0.021], ['#182a78', -0.006, 0.012]]) disc(c, colour, x, 0, r); c.restore()
  }
  // The bird in front of it
  const shape = (colour, points) => { fill(c, colour, points); stroke(c, 'rgb(230 214 120 / .7)', 0.003, points, true) }
  shape(down(c, 0.52, 0.94, ['#1f8fc4', '#1b57b0', '#123a86']), flow([[0.5, 0.945], [0.425, 0.88], [0.432, 0.79], [0.476, 0.70], [0.482, 0.62], [0.470, 0.575], [0.488, 0.535], [0.522, 0.535], [0.535, 0.565], [0.530, 0.62], [0.530, 0.70], [0.572, 0.79], [0.576, 0.88], [0.5, 0.945]]))
  for (let row = 0; row < 7; row++) for (let i = -3; i <= 3; i++) { const y = 0.735 + row * 0.027, x = 0.502 + (i + (row % 2) / 2) * 0.021; if (Math.abs(x - 0.502) < 0.028 + row * 0.0065) { c.beginPath(); c.arc(x, y, 0.011, 0.15, Math.PI - 0.15); c.strokeStyle = 'rgb(120 214 226 / .85)'; c.lineWidth = 0.0026; c.stroke() } }
  for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + (i - 2) * 0.28, tip = [0.504 + 0.062 * Math.cos(a), 0.538 + 0.062 * Math.sin(a)]; stroke(c, '#c9d8e0', 0.003, [[0.504, 0.538], tip]); disc(c, '#2aa9c4', ...tip, 0.0085) }
  fill(c, '#e8c25a', [[0.532, 0.552], [0.574, 0.566], [0.532, 0.574]]); disc(c, '#f6f2e4', 0.513, 0.556, 0.0095); disc(c, '#0d1020', 0.515, 0.556, 0.005)
  peony(0.23, 0.955, 0.118, cream); peony(0.77, 0.955, 0.118, pink); peony(0.5, 1.02, 0.078, pink); peony(0.09, 0.60, 0.05, pink); peony(0.91, 0.60, 0.05, cream)
  // A dark border with blossoms between gold lines
  c.strokeStyle = '#4a0414'; c.lineWidth = 0.13; c.strokeRect(0, 0, 1, H); for (const [by, w] of [[0.066, 0.005], [0.077, 0.002], [0.008, 0.004]]) { c.strokeStyle = '#d2a13c'; c.lineWidth = w; c.strokeRect(by, by, 1 - 2 * by, H - 2 * by) }
  const bloom = (x, y, i) => { for (let k = 0; k < 5; k++) disc(c, i % 2 ? '#e8648a' : '#f4c9b4', x + 0.011 * Math.cos(k * TAU / 5), y + 0.011 * Math.sin(k * TAU / 5), 0.0085); disc(c, '#e9b640', x, y, 0.005) }
  for (let i = 0; i < 12; i++) for (const y of [0.037, H - 0.037]) bloom(0.037 + i * 0.926 / 11, y, i); for (let i = 1; i < 14; i++) for (const x of [0.037, 0.963]) bloom(x, 0.037 + i * (H - 0.074) / 14, i)
  return canvas
}

// Both sides on one canvas for the graphics card: the deck in the upper half, the underside in the lower one.
export const SHEET = { w: 2048, h: 1024 }
export function deckSheet(board, canvas = document.createElement('canvas')) {
  canvas.width = SHEET.w; canvas.height = SHEET.h; const c = canvas.getContext('2d')
  sheet(c, board, true, 0, SHEET.w, SHEET.h / 2); sheet(c, board, false, SHEET.h / 2, SHEET.w, SHEET.h / 2)
  return canvas
}
// The board standing on its tail, deck towards the customer; the longest one fills the height, and so does a basket.
export function portrait(board, canvas, longest) {
  const c = canvas.getContext('2d'), { width: w, height: h } = canvas, { shape } = board, k = h * 0.97 / 2 / (shape.deep ? shape.half : longest)
  c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, w, h); c.translate(w / 2, h - (h * 0.015 + shape.half * k)); c.rotate(-Math.PI / 2); c.scale(k, k); c.lineJoin = c.lineCap = 'round'
  c.save(); trace(c, outline(shape)); c.clip(); ART[board.id](c, shape, true)
  // Light from the left, falling off towards the right rail; in a basket it falls on the far side.
  const g = c.createLinearGradient(0, -shape.width, 0, shape.width); for (const [t, colour] of shape.deep ? [[0, 'rgb(30 14 2 / .5)'], [0.3, 'rgb(30 14 2 / .12)'], [0.72, 'rgb(255 236 190 / 0)'], [1, 'rgb(255 236 190 / .4)']] : [[0, 'rgb(255 255 255 / .1)'], [0.16, 'rgb(255 255 255 / .42)'], [0.3, 'rgb(255 255 255 / .04)'], [0.7, 'rgb(4 30 40 / 0)'], [1, 'rgb(4 30 40 / .5)']]) g.addColorStop(t, colour)
  c.fillStyle = g; c.fillRect(-shape.half, -shape.width, 2 * shape.half, 2 * shape.width); c.restore()
}
