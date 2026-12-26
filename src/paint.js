// The artwork on the boards and what else is painted by hand. Everything is drawn with a 2D canvas, the boards in metres: nose to the right, right rail at the bottom.
// The same drawing is wrapped round the board in the scene and shown in the shop.
import { BARS, isRound, outline, poles, widthAt } from './board.js'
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

  // A sedge mat, printed as for a wedding: chrysanthemums round the sign for twofold joy. Stems across, warp along.
  'chieu-hoa'(c, { half }, deck) {
    const rnd = random(14), red = '#bf1f2c', pink = '#e2657f', green = '#2b8351', plum = '#74357f', gold = '#eeb52f'
    const band = (x, w, colour) => { c.fillStyle = colour; c.fillRect(x - w / 2, -EDGE, w, 2 * EDGE) }, line = (z, w, colour) => both(c, () => { c.fillStyle = colour; c.fillRect(-half, z - w / 2, 2 * half, w) })
    const petals = (n, from, to, w, colour, turn = 0) => { for (let i = 0; i < n; i++) { c.save(); c.rotate((i + turn) * TAU / n); fill(c, colour, [...bend([from, 0], [to, 0], [mix(from, to, 0.7), -w]), ...bend([to, 0], [from, 0], [mix(from, to, 0.7), w])]); c.restore() } }
    const mum = (x, z, s, outer, inner) => { c.save(); c.translate(x, z); c.scale(s, s); disc(c, inner, 0, 0, 0.05); petals(18, 0.03, 0.1, 0.017, outer); petals(18, 0.045, 0.092, 0.004, inner); petals(12, 0.012, 0.062, 0.014, inner, 0.5); petals(9, 0, 0.034, 0.01, gold); disc(c, inner, 0, 0, 0.007); c.restore() }
    const spray = (x, z, a, s, n = 5) => { c.save(); c.translate(x, z); c.rotate(a); c.scale(s, s); stroke(c, green, 0.006, bend([0, 0], [0.036 * n, 0.012], [0.02 * n, -0.018])); for (let i = 0; i < n; i++) for (const k of [1, -1]) { c.save(); c.translate(0.03 + 0.032 * i, -0.004); c.rotate(k * 0.85); fill(c, green, [...bend([0, 0], [0.058, 0], [0.028, -0.03]), ...bend([0.058, 0], [0, 0], [0.028, 0.03])]); c.restore() } c.restore() }
    flood(c, half, '#dac587')
    if (deck) {
      for (const [z, w, colour] of [[0.274, 0.016, red], [0.254, 0.007, green], [0.243, 0.003, red]]) line(z, w, colour)
      for (const [k, x] of [[1, 0.77], [-1, -0.8]]) { band(x, 0.05, red); band(x - k * 0.036, 0.007, green); band(x - k * 0.047, 0.003, red); for (let z = -0.27; z < 0.29; z += 0.045) fill(c, gold, [[x - 0.017, z], [x, z - 0.0165], [x + 0.017, z], [x, z + 0.0165]]) }
      for (const [x, z, a, s, n] of [[0.44, 0.075, 1.0, 0.85, 4], [0.44, -0.075, -1.0, 0.85, 4], [0.33, 0.06, 2.2, 0.8, 4], [0.33, -0.06, -2.2, 0.8, 4], [-0.53, 0.075, 2.1, 0.85, 4], [-0.53, -0.075, -2.1, 0.85, 4], [-0.42, 0.06, 0.95, 0.8, 4], [-0.42, -0.06, -0.95, 0.8, 4]]) spray(x, z, a, s, n)
      both(c, () => { for (const [x, z, s] of [[0.64, 0.17, 0.62], [-0.67, 0.17, 0.62]]) { spray(x, z, Math.sign(x) * 0.25 + (x > 0 ? Math.PI : 0), 0.8, 3); mum(x, z, s, plum, '#c79ad0') } spray(-0.05, 0.215, 0, 0.55, 5); spray(-0.05, 0.215, Math.PI, 0.55, 5); disc(c, pink, -0.05, 0.215, 0.022); disc(c, gold, -0.05, 0.215, 0.009) })
      mum(0.385, 0, 1.18, pink, red); mum(-0.475, 0, 1.18, pink, red)
      // Twofold joy, upright when the mat stands on its end
      for (const [r, w, colour] of [[0.17, 0.011, red], [0.156, 0.004, green]]) { c.beginPath(); c.arc(-0.05, 0, r, 0, TAU); c.strokeStyle = colour; c.lineWidth = w; c.stroke() }
      c.save(); c.translate(-0.05, 0); c.rotate(TAU / 4); c.scale(0.0232, 0.0232); c.fillStyle = red
      for (const k of [1, -1]) for (const [x, y, w, h] of [[2.3, -4.6, 0.62, 2.5], [0.55, -3.9, 3.5, 0.55], [0.95, -2.5, 2.7, 0.5], [0.95, -1.5, 0.55, 1.6], [3.1, -1.5, 0.55, 1.6], [0.95, -1.5, 2.7, 0.45], [0.95, -0.35, 2.7, 0.45], [1.35, 0.45, 0.5, 0.7], [2.75, 0.45, 0.5, 0.7], [0, 1.1, 4.7, 0.58], [0.95, 2.2, 0.55, 2.2], [3.1, 2.2, 0.55, 2.2], [0.95, 2.2, 2.7, 0.5], [0.95, 3.9, 2.7, 0.5]]) c.fillRect(k > 0 ? x : -x - w, y, w, h)
      c.restore()
    }
    for (let x = -half; x < half; x += 0.0046) { c.fillStyle = `rgb(${rnd() < 0.5 ? '92 70 20' : '255 248 214'} / ${mix(0.02, 0.2, rnd() ** 2)})`; c.fillRect(x, -EDGE, 0.0046, 2 * EDGE); c.fillStyle = 'rgb(84 60 18 / .42)'; c.fillRect(x, -EDGE, 0.0011, 2 * EDGE) }
    for (let z = -EDGE; z < EDGE; z += 0.0223) { c.fillStyle = 'rgb(90 66 22 / .3)'; c.fillRect(-half, z, 2 * half, 0.0016) }
    band(half - 0.03, 0.2, red); for (const x of [0.135, 0.12]) band(half - x, 0.005, gold); c.fillStyle = '#efe0b4'; c.fillRect(-half - 0.1, -EDGE, 0.147, 2 * EDGE); band(-half + 0.052, 0.012, red)
  },

  // Half a watermelon: flesh and seeds on top, the striped rind below, its stripes running together at both ends.
  'dua-hau'(c, shape, deck) {
    const { half, width } = shape, rnd = random(8), green = '#28622f'
    flood(c, half, deck ? green : '#94c25e')
    if (!deck) {
      const at = (x, a) => [x, widthAt(shape, x) * Math.cos(a)], N = 9
      for (let k = 0; k < N; k++) {
        const a = (k + 0.5) / N * Math.PI, side = d => span(90, t => { const x = mix(-half, half, t); return at(x, a + d * (0.075 + 0.055 * Math.sin(t * 40 + k * 3) * rnd() + 0.05 * rnd())) })
        fill(c, green, [...side(1), ...side(-1).reverse()]); fill(c, '#173f20', span(60, t => { const x = mix(-half, half, t); return at(x, a + 0.03 * Math.sin(t * 31 + k)) }).flatMap(([x, z], i, all) => i % 2 ? [[x, z - 0.004]] : [[x, z + 0.002]]).concat(span(60, t => { const x = mix(half, -half, t); return at(x, a + 0.05) })))
      }
      for (let i = 0; i < 420; i++) disc(c, `rgb(226 240 180 / ${mix(0.05, 0.3, rnd())})`, mix(-half, half, rnd()), mix(-width, width, rnd()), mix(0.001, 0.004, rnd()))
      return
    }
    for (const [by, colour] of [[0.007, '#6ea04a'], [0.013, '#c5dc97'], [0.02, '#f0f3d8'], [0.03, '#fbe9da'], [0.037, '#f8c4b4'], [0.044, '#f29a90'], [0.053, '#ec6a6a'], [0.065, '#e64c55'], [0.085, '#e03c49']]) fill(c, colour, rim(shape, by))
    const ripe = (r, a) => [half * r * Math.cos(a), width * r * Math.sin(a)]
    c.save(); trace(c, rim(shape, 0.055)); c.clip(); c.save(); c.scale(half, width); const heart = c.createRadialGradient(0, 0, 0, 0, 0, 0.8); heart.addColorStop(0, 'rgb(214 26 52 / .95)'); heart.addColorStop(0.55, 'rgb(222 38 58 / .7)'); heart.addColorStop(1, 'rgb(236 84 88 / 0)'); c.fillStyle = heart; c.fillRect(-1, -1, 2, 2); c.restore()
    for (let i = 0; i < 2600; i++) { const r = Math.sqrt(rnd()) * 0.86, a = rnd() * TAU, [x, z] = ripe(r, a), l = mix(0.004, 0.014, rnd()), d = Math.atan2(z, x); stroke(c, rnd() < 0.55 ? `rgb(255 186 178 / ${mix(0.1, 0.42, rnd())})` : `rgb(150 6 28 / ${mix(0.08, 0.3, rnd())})`, mix(0.001, 0.0032, rnd()), [[x, z], [x + l * Math.cos(d), z + l * Math.sin(d)]]) }
    c.restore()
    for (const [r, n, off] of [[0.71, 26, 0], [0.56, 19, 0.4], [0.4, 11, 0.1]]) for (let i = 0; i < n; i++) {
      const a = (i + off + 0.35 * (rnd() - 0.5)) / n * TAU, [x, z] = ripe(r + 0.07 * (rnd() - 0.5), a); c.save(); c.translate(x, z); c.rotate(Math.atan2(z * 2.4, x) + 0.5 * (rnd() - 0.5)); const s = mix(0.85, 1.15, rnd()); c.scale(s, s)
      c.globalAlpha = 0.45; fill(c, '#a80f26', [...bend([-0.021, 0], [0.018, 0], [0.006, -0.024]), ...bend([0.018, 0], [-0.021, 0], [0.006, 0.024])]); c.globalAlpha = 1
      fill(c, '#1f100e', [...bend([-0.0165, 0], [0.013, 0], [0.007, -0.0165]), ...bend([0.013, 0], [-0.0165, 0], [0.007, 0.0165])]); stroke(c, 'rgb(255 238 220 / .8)', 0.0017, [[-0.004, -0.0035], [0.006, -0.0042]]); c.restore()
    }
  },

  // A long loaf with everything in it: pâté, two kinds of sausage, cucumber, pickles, coriander and chilli.
  'banh-mi'(c, { half }, deck) {
    const rnd = random(19), any = (a, b) => mix(a, b, rnd()), L = 0.9 * half, gape = x => 0.066 * Math.max(0, 1 - Math.abs(x / L) ** 5) ** 0.6
    flood(c, half, across(c, deck ? [[0, '#e3a552'], [0.09, '#dc963f'], [0.15, '#c67c2d'], [0.205, '#9c591f'], [EDGE, '#7b4116']] : [[0, '#c98b42'], [0.1, '#bd7a34'], [0.19, '#93541f'], [EDGE, '#7b4116']]))
    const ends = c.createLinearGradient(-half, 0, half, 0); for (const [t, a] of [[0, 0.75], [0.1, 0.35], [0.24, 0], [0.76, 0], [0.9, 0.35], [1, 0.75]]) ends.addColorStop(t, `rgb(104 50 14 / ${a})`); flood(c, half, ends)
    for (let i = 0; i < 900; i++) disc(c, rnd() < 0.5 ? `rgb(255 226 160 / ${any(0.03, 0.22)})` : `rgb(96 44 10 / ${any(0.03, 0.2)})`, any(-half, half), any(-0.25, 0.25), any(0.001, 0.009) * rnd())
    for (let i = 0; i < 100; i++) { let x = any(-half, half), z = any(-0.23, 0.23), a = any(-0.5, 0.5) + (rnd() < 0.3 ? 1.4 : 0); const crack = span(6, () => { x += any(0.008, 0.024) * Math.cos(a); z += 0.016 * Math.sin(a); a += any(-0.7, 0.7); return [x, z] }); stroke(c, 'rgb(84 36 8 / .55)', any(0.001, 0.0026), crack); stroke(c, 'rgb(255 224 160 / .4)', 0.001, crack.map(([x, z]) => [x, z + 0.0022])) }
    if (!deck) { for (let x = -half; x < half; x += 0.034) for (let z = -0.13; z < 0.14; z += 0.034) { disc(c, 'rgb(92 46 14 / .5)', x, z, 0.0085); disc(c, 'rgb(236 190 120 / .4)', x - 0.002, z + 0.003, 0.005) } return }
    const slit = by => [...span(60, t => { const x = mix(-L, L, t) * (1 + by / L); return [x, gape(x / (1 + by / L)) + by] }), ...span(60, t => { const x = mix(L, -L, t) * (1 + by / L); return [x, -gape(x / (1 + by / L)) - by] })]
    // Lettuce hangs out over the crust, then the torn crumb, then the dark inside
    both(c, () => { for (let i = 0; i < 17; i++) { const x = -L * 0.93 + i * L * 0.116 + any(-0.02, 0.02), r = any(0.05, 0.075), leaf = span(26, t => { const a = t * Math.PI, k = r * (1 + 0.14 * Math.sin(t * 34 + i)); return [x + 1.15 * k * Math.cos(a), gape(x) - 0.012 + 0.62 * k * Math.sin(a)] }); if (rnd() < 0.24) continue; c.save(); c.translate(0.004, 0.007); fill(c, 'rgb(70 30 6 / .45)', leaf); c.restore(); fill(c, rnd() < 0.5 ? '#6fae3c' : '#84bf49', leaf); stroke(c, '#b7dd7c', 0.0045, leaf.slice(1, -1)); for (const k of [-0.6, 0, 0.6]) stroke(c, 'rgb(214 236 160 / .7)', 0.002, bend([x, gape(x)], [x + k * r, gape(x) + 0.5 * r], [x + 0.3 * k * r, gape(x) + 0.4 * r])) } })
    fill(c, 'rgb(74 32 8 / .5)', slit(0.0135)); fill(c, '#f4e0b4', slit(0.0095)); for (let i = 0; i < 260; i++) { const x = any(-L, L), k = rnd() < 0.5 ? 1 : -1; disc(c, rnd() < 0.5 ? 'rgb(202 156 92 / .6)' : 'rgb(255 248 224 / .8)', x, k * (gape(x) + any(0, 0.009)), any(0.001, 0.0035)) }
    fill(c, '#5a2c14', slit(0)); c.save(); trace(c, slit(0)); c.clip()
    for (let i = 0; i < 70; i++) disc(c, rnd() < 0.5 ? '#8c5534' : '#a26a44', any(-L, L), any(-0.05, 0.05), any(0.008, 0.02))
    const round = (x, z, r, parts) => { disc(c, 'rgb(50 18 6 / .55)', x + 0.006, z + 0.004, r * 1.05); for (const [k, colour] of parts) disc(c, colour, x, z, r * k) }
    for (let i = 0, x = -L; x < L; i++, x += 0.052) { round(x, -0.052, 0.05, i % 2 ? [[1, '#c08a58'], [0.95, '#efd9ba'], [0.7, '#f4e3c8']] : [[1, '#9e2a34'], [0.94, '#f6e6de'], [0.84, '#d9727a']]); if (!(i % 2)) for (let k = 0; k < 9; k++) disc(c, 'rgb(250 224 216 / .8)', x + any(-0.03, 0.03), -0.045 + any(-0.02, 0.03), any(0.001, 0.0035)) }
    for (let x = -L + 0.03; x < L; x += 0.067) { round(x, 0.054, 0.047, [[1, '#2f6e2c'], [0.93, '#a9cf7a'], [0.84, '#dcecb9'], [0.5, '#c9e09c']]); for (let k = 0; k < 7; k++) disc(c, '#f3f4d4', x + 0.016 * Math.cos(k * 0.5 + 3.2), 0.054 + 0.018 * Math.sin(k * 0.5 + 3.2), 0.0028) }
    for (let i = 0; i < 270; i++) { const x = any(-L, L), z = any(-0.026, 0.028), a = any(-0.65, 0.65), l = any(0.018, 0.045), path = bend([x - l * Math.cos(a), z - l * Math.sin(a)], [x + l * Math.cos(a), z + l * Math.sin(a)], [x + any(-0.012, 0.012), z + any(-0.012, 0.012)]); stroke(c, 'rgb(70 26 6 / .4)', 0.0085, path.map(([x, z]) => [x + 0.002, z + 0.003])); const orange = rnd() < 0.56; stroke(c, orange ? '#ea7419' : '#efe8cf', 0.0068, path); stroke(c, orange ? '#ffa24a' : '#fffdf0', 0.002, path.map(([x, z]) => [x, z - 0.0016])) }
    for (let i = 0; i < 30; i++) { const x = any(-L, L), z = any(-0.03, 0.03), a = rnd() * TAU, tip = [x + 0.055 * Math.cos(a), z + 0.03 * Math.sin(a)]; stroke(c, '#3f8a34', 0.0032, bend([x, z], tip, [x + 0.02, z - 0.012])); for (const [k, r] of [[0, 0.0105], [-0.9, 0.0085], [0.9, 0.0085]]) for (const j of [-0.5, 0, 0.5]) disc(c, i % 2 ? '#3a9138' : '#57ad45', tip[0] + 0.011 * Math.cos(a + k + j), tip[1] + 0.011 * Math.sin(a + k + j), r * 0.62) }
    for (let i = 0; i < 24; i++) { const x = any(-L, L), z = any(-0.032, 0.032), r = any(0.0075, 0.0115); c.save(); c.translate(x, z); c.rotate(rnd() * 3); c.scale(1, 0.72); disc(c, 'rgb(60 10 4 / .5)', 0.0025, 0.004, r); disc(c, '#c3140f', 0, 0, r); disc(c, '#f0563a', 0, 0, r * 0.72); disc(c, '#8e1a0c', 0, 0, r * 0.5); for (const k of [0, 2, 4]) disc(c, '#f7dd9c', r * 0.38 * Math.cos(k), r * 0.38 * Math.sin(k), r * 0.17); c.restore() }
    c.restore(); stroke(c, 'rgb(60 24 6 / .55)', 0.004, slit(0), true); stroke(c, 'rgb(255 236 190 / .75)', 0.003, slit(0.0118), true)
  },

  // A carp as the woodcutters of Đông Hồ print it: flat colours a little beside a thick black line, on paper that glitters with ground shells.
  'dong-ho'(c, shape, deck) {
    const { half } = shape, rnd = random(52), any = (a, b) => mix(a, b, rnd()), ink = '#241d19', red = '#c4371f', gold = '#eaa92a', green = '#4c8a5c', blue = '#3f7288'
    // A line cut in wood: it swells, wavers and runs out in a point.
    const gouge = (width, points, colour = ink) => { const n = points.length - 1, side = points.map((p, i) => { const a = points[Math.max(0, i - 1)], b = points[Math.min(n, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, w = width / 2 * (0.25 + 0.75 * Math.sin(Math.PI * Math.min(1, 0.06 + i / n * 0.9)) ** 0.5) * any(0.84, 1.12); return [-(b[1] - a[1]) / l * w, (b[0] - a[0]) / l * w] }); fill(c, colour, [...points.map((p, i) => [p[0] + side[i][0], p[1] + side[i][1]]), ...points.map((p, i) => [p[0] - side[i][0], p[1] - side[i][1]]).reverse()]) }
    const print = (colour, points) => { c.save(); c.translate(0.004, -0.0035); fill(c, colour, points); c.restore() }          // the colour block never sits quite right
    flood(c, half, deck ? '#efe2c4' : '#b8321e')
    for (let i = 0; i < 420; i++) { const z = any(-0.28, 0.28), x = any(-half - 0.2, half), l = any(0.15, 0.8); stroke(c, `rgb(255 252 240 / ${any(0.04, deck ? 0.42 : 0.13)})`, any(0.0008, 0.0028), [[x, z], [x + l, z + any(-0.003, 0.003)]]) }
    for (let i = 0; i < 900; i++) disc(c, `rgb(255 255 255 / ${any(0.2, 0.95)})`, any(-half, half), any(-0.28, 0.28), any(0.0005, 0.0016))
    // Waves in rows, each a fan of lines
    const fans = (points, colour, paper) => { for (const [x, z, r] of points) { disc(c, paper, x, z, r); for (const k of [0.96, 0.68, 0.4]) gouge(0.0055, span(18, t => [x + k * r * Math.cos(1.2 + t * 3.9), z + k * r * Math.sin(1.2 + t * 3.9)]), colour) } }
    if (!deck) { const R = 0.075, all = []; for (let i = 0, x = -half - R; x < half + R; i++, x += R * 0.62) for (let z = -0.3 + (i % 2 ? R : 0); z < 0.38; z += 2 * R) all.push([x, z, R]); fans(all, '#f0c85e', '#b8321e'); stroke(c, ink, 0.012, rim(shape, 0.016), true); return }
    c.save(); trace(c, rim(shape, 0.026)); c.clip()
    // The moon in the water, lotus leaves
    print(gold, span(40, t => [0.735 + 0.082 * Math.cos(t * TAU), 0.02 + 0.082 * Math.sin(t * TAU)])); gouge(0.008, span(50, t => [0.735 + 0.084 * Math.cos(t * 6.6), 0.02 + 0.084 * Math.sin(t * 6.6)])); gouge(0.013, span(30, t => [0.735 + 0.064 * Math.cos(1.3 + t * 3.2), 0.02 + 0.064 * Math.sin(1.3 + t * 3.2)]), red); gouge(0.007, span(20, t => [0.735 + 0.044 * Math.cos(1.7 + t * 2.4), 0.02 + 0.044 * Math.sin(1.7 + t * 2.4)]), red)
    for (const [x, z, r, a] of [[0.3, -0.2, 0.085, 2.0], [-0.12, 0.225, 0.095, -1.9], [-0.5, -0.215, 0.08, 1.2]]) { const pad = span(40, t => { const b = a + 0.22 + t * (TAU - 0.44), k = r * (1 + 0.05 * Math.sin(t * 40)); return [x + k * Math.cos(b), z + k * Math.sin(b)] }); print(green, [[x, z], ...pad]); gouge(0.007, [[x, z], ...pad, [x, z]]); for (let i = 1; i < 8; i++) { const b = a + 0.22 + i / 8 * (TAU - 0.44); gouge(0.0036, bend([x, z], [x + 0.86 * r * Math.cos(b), z + 0.86 * r * Math.sin(b)], [x + 0.4 * r * Math.cos(b + 0.15), z + 0.4 * r * Math.sin(b + 0.15)])) } }
    fans([[-0.8, 0.06, 0.055], [-0.86, -0.03, 0.055], [-0.8, -0.12, 0.05], [-0.72, 0.15, 0.05], [-0.72, -0.02, 0.05]], blue, '#efe2c4')
    // The carp: s runs from the root of the tail to the snout, d from its back to its belly
    const N = 60, line = flow([[-0.46, 0.055], [-0.28, 0.0], [-0.02, -0.035], [0.22, -0.008], [0.41, 0.03], [0.555, 0.03]], false, 24), spine = s => line[Math.round(Math.min(1, Math.max(0, s)) * (line.length - 1))], thick = s => 0.112 * Math.sin(Math.PI * Math.min(1, s) ** 1.3) ** 0.72 + 0.03 * (1 - s) ** 1.5
    const on = (s, d) => { const a = spine(s - 0.012), b = spine(s + 0.012), l = Math.hypot(b[0] - a[0], b[1] - a[1]), p = spine(s), r = thick(s) * d; return [p[0] - (b[1] - a[1]) / l * r, p[1] + (b[0] - a[0]) / l * r] }, edge = (d, from = 0, to = 1, n = N) => span(n, t => on(mix(from, to, t), d))
    const fin = (colour, points, rays) => { print(colour, points); gouge(0.0085, [...points, points[0]]); for (const r of rays) gouge(0.0042, r) }
    const tail = [on(0.03, -1), ...bend([-0.52, 0.02], [-0.74, -0.075], [-0.63, -0.06]), ...bend([-0.74, -0.075], [-0.62, 0.07], [-0.63, 0.02]), ...bend([-0.62, 0.07], [-0.71, 0.205], [-0.63, 0.14]), ...bend([-0.71, 0.205], [-0.47, 0.095], [-0.56, 0.2]), on(0.03, 1)]
    fin(red, tail, [[-0.7, -0.062], [-0.69, -0.03], [-0.655, 0.012], [-0.63, 0.052], [-0.635, 0.1], [-0.665, 0.145], [-0.685, 0.18]].map(p => bend([-0.475, 0.058], p, [-0.57, p[1] * 0.45 + 0.05])))
    const back = [...edge(-0.95, 0.72, 0.28, 16), ...flow([on(0.28, -1), on(0.3, -1.75), on(0.4, -1.66), on(0.52, -1.72), on(0.63, -1.75), on(0.72, -1)], false, 6)]; fin(red, back, [0.33, 0.39, 0.45, 0.51, 0.57, 0.63, 0.68].map(s => bend(on(s, -1), on(s - 0.035, -1.55), on(s - 0.035, -1.2))))
    for (const [s, l, w] of [[0.42, 0.12, 0.055], [0.17, 0.085, 0.04]]) { const root = on(s, 0.9), tip = [root[0] - l, root[1] + w], low = [root[0] - l * 0.25, root[1] + w * 1.25]; fin(red, [...bend(on(s + 0.03, 0.9), low, [root[0] + 0.02, root[1] + w * 0.7]), ...bend(low, tip, [root[0] - l * 0.6, root[1] + w * 1.35]), ...bend(tip, on(s - 0.05, 0.9), [root[0] - l * 0.5, root[1] + w * 0.4])], [0.25, 0.5, 0.75].map(k => bend(root, low.map((v, i) => mix(v, tip[i], k)), [root[0] - l * 0.25, root[1] + w * 0.5]))) }
    print(red, [...edge(-1), ...edge(0.15).reverse()]); print(gold, [...edge(0.12), ...edge(1).reverse()])
    for (let i = 0; i < 19; i++) for (let j = -3; j <= 3; j++) { const s = 0.775 - i * 0.039, d = (j + (i % 2 ? 0.5 : 0)) * 0.29; if (Math.abs(d) > 0.93 || s < 0.06) continue; const [a, m, b] = [on(s, d - 0.155), on(s - 0.05, d), on(s, d + 0.155)], arc = [...bend(a, m, on(s - 0.05, d - 0.15)), ...bend(m, b, on(s - 0.05, d + 0.15))]; fill(c, d < 0.1 ? 'rgb(234 169 42 / .85)' : 'rgb(255 243 210 / .75)', arc); gouge(0.0052, arc); gouge(0.0032, bend(on(s - 0.004, d), on(s - 0.034, d), on(s - 0.02, d + 0.03))) }
    // Head
    const gill = [...bend(on(0.73, -0.98), on(0.765, 0.1), on(0.8, -0.5)), ...bend(on(0.765, 0.1), on(0.72, 0.98), on(0.79, 0.62))]; fill(c, gold, [...gill, ...edge(1, 0.72, 1, 24), ...edge(-1, 0.73, 1, 24).reverse()]); fill(c, red, [...gill.slice(0, 11), ...edge(-0.3, 0.8, 1, 24), ...edge(-1, 0.73, 1, 24).reverse()]); gouge(0.0095, gill); gouge(0.005, bend(on(0.765, -0.5), on(0.76, 0.66), on(0.83, 0.15)))
    const [ex, ez] = on(0.875, -0.32); disc(c, ink, ex, ez, 0.0235); disc(c, '#f7efda', ex, ez, 0.0185); disc(c, ink, ex + 0.003, ez, 0.0105); disc(c, '#f7efda', ex + 0.006, ez - 0.004, 0.003)
    gouge(0.01, edge(-1)); gouge(0.01, edge(1)); gouge(0.007, bend(on(0.995, 0.1), on(0.93, 0.52), on(0.955, 0.2))); for (const [a, b, m] of [[on(0.985, 0.5), [0.6, 0.115], [0.63, 0.06]], [on(0.95, 0.9), [0.52, 0.14], [0.55, 0.115]], [on(0.995, -0.4), [0.62, -0.045], [0.63, 0.0]]]) gouge(0.0062, bend(a, b, m))
    const side = on(0.69, 0.55); fin(gold, [...bend(side, [side[0] - 0.13, side[1] + 0.07], [side[0] - 0.03, side[1] + 0.075]), ...bend([side[0] - 0.13, side[1] + 0.07], side, [side[0] - 0.09, side[1] - 0.012])], [0.3, 0.6].map(k => bend(side, [side[0] - 0.105, side[1] + 0.075 - 0.05 * k], [side[0] - 0.05, side[1] + 0.045 - 0.03 * k])))
    // The seal of the workshop
    c.save(); c.translate(0.52, -0.155); c.rotate(TAU / 4); print(red, [[-0.024, -0.024], [0.024, -0.024], [0.024, 0.024], [-0.024, 0.024]]); for (const l of [[[-0.013, -0.012], [0.017, -0.012]], [[-0.013, 0.004], [0.017, 0.004]], [[0.002, -0.018], [0.002, 0.014]], [[-0.013, 0.014], [0.017, 0.014]]]) stroke(c, '#f4e8cc', 0.0042, l); c.restore(); c.restore()
    stroke(c, ink, 0.011, rim(shape, 0.017), true); stroke(c, ink, 0.0032, rim(shape, 0.03), true)
  },

  // Seven bamboo poles bleached by salt and sun, tied to three bars with rope.
  'be-tre'(c, shape, deck) {
    const { half } = shape, rnd = random(33), any = (a, b) => mix(a, b, rnd()), all = poles(shape), r = shape.width / all.length, tones = ['#bfa553', '#a79f4a', '#cbb064', '#b89d4c', '#a3a254', '#c9ae5e', '#b0a052']
    flood(c, half, '#22180b')
    all.forEach(([z, from, to], j) => {
      c.save(); c.beginPath(); c.rect(from, z - r, to - from, 2 * r); c.clip(); c.fillStyle = deck ? tones[j] : '#8d7a3c'; c.fillRect(-half, z - r, 2 * half, 2 * r)
      for (let i = 0; i < 70; i++) { const x = any(-half - 0.3, half), at = z + any(-r, r); stroke(c, rnd() < 0.5 ? `rgb(255 244 196 / ${any(0.05, 0.3)})` : `rgb(70 62 18 / ${any(0.05, 0.28)})`, any(0.0008, 0.0036), [[x, at], [x + any(0.1, 0.5), at + any(-0.002, 0.002)]]) }
      for (let i = 0; i < 9; i++) { const x = any(from, to), l = any(0.03, 0.1), g = c.createRadialGradient(0, 0, 0, 0, 0, 1); g.addColorStop(0, `rgb(${rnd() < 0.5 ? '96 116 52' : '120 82 34'} / ${any(0.15, 0.4)})`); g.addColorStop(1, 'rgb(100 90 40 / 0)'); c.save(); c.translate(x, z + any(-0.02, 0.02)); c.scale(l, 0.024); c.fillStyle = g; c.fillRect(-1, -1, 2, 2); c.restore() }
      for (let x = from + any(0.08, 0.26); x < to; x += any(0.25, 0.34)) { const bar = (d, w, colour) => { c.fillStyle = colour; c.fillRect(x + d - w / 2, z - r, w, 2 * r) }; bar(-0.012, 0.02, 'rgb(250 246 224 / .28)'); bar(0.008, 0.012, 'rgb(60 44 12 / .25)'); bar(0, 0.0052, '#4b3712'); bar(-0.0045, 0.0036, '#efe0a6') }
      const g = c.createLinearGradient(0, z - r, 0, z + r); for (const [t, colour] of [[0, 'rgb(28 18 4 / .85)'], [0.12, 'rgb(40 28 6 / .45)'], [0.32, 'rgb(255 250 214 / .22)'], [0.5, 'rgb(255 250 214 / .05)'], [0.86, 'rgb(40 28 6 / .42)'], [1, 'rgb(28 18 4 / .85)']]) g.addColorStop(t, colour); c.fillStyle = g; c.fillRect(-half, z - r, 2 * half, 2 * r)
      for (const [x, w] of [[from, 0.014], [to - 0.014, 0.014]]) { c.fillStyle = '#ead9a2'; c.fillRect(x, z - r, w, 2 * r) } c.restore()
    })
    const rope = (points, w = 0.0085) => { stroke(c, '#3a2a10', w + 0.004, points); stroke(c, '#dccb9c', w, points); const n = points.length - 1; for (let i = 0; i < n; i++) for (const t of [0.25, 0.75]) { const [x, z] = [0, 1].map(k => mix(points[i][k], points[i + 1][k], t)), d = Math.atan2(points[i + 1][1] - points[i][1], points[i + 1][0] - points[i][0]) + 0.9; stroke(c, '#8f7a48', 0.0016, [[x - w * 0.42 * Math.cos(d), z - w * 0.42 * Math.sin(d)], [x + w * 0.42 * Math.cos(d), z + w * 0.42 * Math.sin(d)]]) } }
    for (const x of BARS) {
      const w = shape.width - 0.02; if (deck) { const g = c.createLinearGradient(x - 0.019, 0, x + 0.019, 0); for (const [t, colour] of [[0, '#4d3a16'], [0.3, '#8f7636'], [0.55, '#b99f56'], [1, '#54401a']]) g.addColorStop(t, colour); c.fillStyle = 'rgb(20 12 2 / .5)'; c.fillRect(x - 0.03, -w, 0.052, 2 * w); c.fillStyle = g; c.fillRect(x - 0.018, -w, 0.036, 2 * w); for (const z of [-0.19, 0.045, 0.235]) { c.fillStyle = '#3f2e10'; c.fillRect(x - 0.018, z, 0.036, 0.004); c.fillStyle = '#e4d294'; c.fillRect(x - 0.018, z + 0.004, 0.036, 0.003) } }
      for (const [z] of all) for (const d of [-0.005, 0.005]) { if (!deck) { rope(span(4, t => [x + 3 * d + 0.004 * Math.sin(t * 3), z + mix(-r, r, t)])); continue } rope(span(4, t => [x + mix(-0.032, 0.032, t) + d, z + mix(-0.03, 0.03, t)])); rope(span(4, t => [x + mix(-0.032, 0.032, t) + d, z + mix(0.03, -0.03, t)])) }
    }
  },

  // The face of a drum of the Đông Sơn people: a star of fourteen rays, rings of circles, teeth and feathers, a dance, and the
  // birds that fly against the clock round all of it. What is raised is polished, what lies deeper has turned green.
  'trong-dong'(c, { half: R }, deck) {
    const rnd = random(14), any = (a, b) => mix(a, b, rnd()), line = '#f0c578', field = deck ? '#8a6430' : '#6d5630', deep = '#3b2a10'
    const circle = (x, y, r, w, colour = line) => { c.beginPath(); c.arc(x, y, r, 0, TAU); c.strokeStyle = colour; c.lineWidth = w; c.stroke() }, ring = (r, w) => { circle(0, 0, r - w * 0.4, w * 1.5, deep); circle(0, 0, r, w) }
    // draw sees x point outwards and y along the ring, with the clock; off by a little and dark first, for the shadow in the mould
    const round = (n, r, draw, turn = 0) => { for (let i = 0; i < n; i++) for (const lit of [0, 1]) { c.save(); c.rotate((i + turn) / n * TAU); c.translate(r - (lit ? 0 : 0.0022), lit ? 0 : 0.0022); draw(lit ? line : deep, i); c.restore() } }
    c.fillStyle = field; c.fillRect(-R, -R, 2 * R, 2 * R)
    for (let i = 0; i < 160; i++) { const a = rnd() * TAU, r = R * Math.sqrt(rnd()), s = any(0.02, 0.1), g = c.createRadialGradient(0, 0, 0, 0, 0, s); g.addColorStop(0, `rgb(${rnd() < 0.6 ? '52 132 112' : rnd() < 0.5 ? '40 92 96' : '64 40 14'} / ${any(0.12, deck ? 0.42 : 0.6)})`); g.addColorStop(1, 'rgb(52 120 104 / 0)'); c.save(); c.translate(r * Math.cos(a), r * Math.sin(a)); c.fillStyle = g; c.fillRect(-s, -s, 2 * s, 2 * s); c.restore() }
    if (!deck) { round(32, 0.5, colour => { c.fillStyle = colour; for (const z of [-0.0135, 0.0135]) c.fillRect(0, z - 0.0025, 0.2, 0.005); for (let x = 0; x < 0.2; x += 0.012) c.fillRect(x, -0.011, 0.0045, 0.022) }); ring(0.647, 0.006); ring(0.668, 0.004); return }
    // The sun, with peacock feathers between its rays
    round(14, 0, colour => { fill(c, colour, [[0.03, -0.0128], [0.132, 0], [0.03, 0.0128]]) }); round(14, 0, colour => { for (const x of [0.082, 0.1, 0.118]) stroke(c, colour, 0.0032, [[x - 0.004, -(x - 0.066) * 0.2], [x + 0.008, 0], [x - 0.004, (x - 0.066) * 0.2]]) }, 0.5); disc(c, deep, -0.002, 0.002, 0.05); disc(c, line, 0, 0, 0.049); disc(c, '#ffe0a0', 0, 0, 0.03)
    for (const [r, w] of [[0.142, 0.005], [0.152, 0.003], [0.176, 0.003], [0.21, 0.003], [0.221, 0.006], [0.33, 0.006], [0.341, 0.003], [0.371, 0.003], [0.381, 0.006], [0.516, 0.006], [0.527, 0.003], [0.561, 0.003], [0.598, 0.006], [0.656, 0.009]]) ring(r, w)
    round(48, 0.164, colour => disc(c, colour, 0, 0, 0.0048))
    const eyes = (n, r, s) => round(n, r, colour => { circle(0, 0, s, 0.0032, colour); disc(c, colour, 0, 0, s * 0.33); stroke(c, colour, 0.0028, [[-s * 0.8, s * 0.6], [s * 0.8, Math.PI * 2 * r / n - s * 0.6]]) }); eyes(32, 0.193, 0.0118); eyes(88, 0.544, 0.0118)
    round(120, 0.356, colour => fill(c, colour, [[-0.0105, -0.007], [0.0105, 0.001], [0.0105, 0.005], [-0.0105, -0.003]])); round(116, 0.567, colour => fill(c, colour, [[0, -0.0135], [0.024, 0], [0, 0.0135]])); round(150, 0.664, colour => { c.fillStyle = colour; c.fillRect(0, -0.004, 0.04, 0.008) })
    // Dancers in feathers: heads to the outside, walking against the clock, every third one beats a small drum
    round(18, 0.23, (colour, i) => {
      const s = (w, ...p) => stroke(c, colour, w, p); for (const [h, u] of [[0.086, 0.02], [0.092, 0.006], [0.092, -0.008], [0.085, -0.02]]) stroke(c, colour, 0.0036, bend([0.058, 0], [h, u], [0.076, u * 0.3])); disc(c, colour, 0.055, -0.001, 0.0066); s(0.0024, [0.056, -0.006], [0.0585, -0.0125])
      fill(c, colour, [[0.05, -0.004], [0.046, 0.005], [0.026, 0.005], [0.004, 0.021], [0.004, 0.0125], [0.017, 0.002], [0.004, -0.003], [0.004, -0.0115], [0.026, -0.005]]); s(0.004, [0.044, -0.002], [0.035, -0.013], [0.04, -0.021])
      if (i % 3) { s(0.0034, [0.002, -0.022], [0.074, -0.022]); fill(c, colour, [[0.066, -0.026], [0.086, -0.022], [0.066, -0.018]]) } else { fill(c, colour, [[0.004, -0.032], [0.02, -0.03], [0.027, -0.034], [0.027, -0.014], [0.02, -0.018], [0.004, -0.016]]) }
    })
    // The birds
    round(12, 0.45, colour => {
      c.scale(1.12, -1.12); const dark = colour === deep ? deep : '#6b4c20'
      for (const k of [1, -1]) { fill(c, colour, [[0.006, 0.014], [0.05, -0.026], [0.047, -0.044], [0.006, -0.034]].map(([v, u]) => [k * v, u])); for (const t of [0.25, 0.5, 0.75]) stroke(c, dark, 0.0022, [[k * mix(0.008, 0.046, t), mix(0.006, -0.026, t)], [k * mix(0.008, 0.044, t), mix(-0.03, -0.041, t)]]) }
      fill(c, colour, [[0.006, -0.03], [0.024, -0.094], [0.011, -0.086], [0, -0.1], [-0.011, -0.086], [-0.024, -0.094], [-0.006, -0.03]]); for (const k of [-0.5, 0.5]) stroke(c, dark, 0.0022, [[k * 0.008, -0.044], [k * 0.022, -0.084]])
      fill(c, colour, [...bend([0, 0.052], [0, -0.05], [0.019, 0.002]), ...bend([0, -0.05], [0, 0.052], [-0.019, 0.002])]); disc(c, colour, 0.001, 0.05, 0.0105); fill(c, colour, [[0.0085, 0.052], [0.002, 0.112], [-0.006, 0.054]])
      for (const [v, u, b] of [[0.036, 0.004, 0.03], [0.028, 0.014, 0.022]]) stroke(c, colour, 0.0042, bend([0.008, 0.047], [v, u], [b, 0.046])); disc(c, dark, 0.0025, 0.053, 0.0034); disc(c, colour, 0.0025, 0.053, 0.0014)
    })
    for (let i = 0; i < 700; i++) { const a = rnd() * TAU, r = R * Math.sqrt(rnd()); disc(c, rnd() < 0.6 ? `rgb(70 150 126 / ${any(0.1, 0.5)})` : `rgb(40 24 6 / ${any(0.1, 0.5)})`, r * Math.cos(a), r * Math.sin(a), any(0.0008, 0.0045) * rnd()) }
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
  'mui-ne'(c) {
    band(c, 0, SEA, ['#4f8cb8', '#f3c08c', '#ffe7b0']); disc(c, 'rgb(255 240 196 / .5)', 0.23, 0.55, 0.125); disc(c, '#fff4d2', 0.23, 0.55, 0.072)
    // Each dune has a side in the light and one in the shade, with a sharp ridge between them
    const dune = (light, dark, back, ridge) => { fill(c, light, ground(back, SEA)); const top = ridge[0], i = back.findIndex(p => p[0] === top[0]); fill(c, dark, [...flow(ridge), [back.at(-1)[0], SEA], ...flow(back.slice(i)).reverse()]) }
    dune('#efa673', '#d98650', [[0.18, 0.8], [0.34, 0.715], [0.48, 0.66], [0.6, 0.7], [0.8, 0.74]], [[0.48, 0.66], [0.46, 0.72], [0.52, 0.76], [0.5, 0.8]])
    dune('#e2662c', '#a53c18', [[0.3, 0.8], [0.46, 0.69], [0.62, 0.51], [0.76, 0.36], [0.9, 0.45], [1.05, 0.52]], [[0.76, 0.36], [0.715, 0.47], [0.79, 0.58], [0.7, 0.69], [0.74, 0.8]])
    for (let i = 0; i < 7; i++) stroke(c, 'rgb(255 196 130 / .45)', 0.004, bend([0.71 - i * 0.052, 0.44 + i * 0.052], [0.765 - i * 0.022, 0.52 + i * 0.043], [0.72 - i * 0.03, 0.5 + i * 0.05]))
    dune('#ee7d3a', '#bd4a1f', [[0.52, 0.81], [0.7, 0.75], [0.86, 0.665], [0.97, 0.7], [1.06, 0.73]], [[0.86, 0.665], [0.83, 0.72], [0.88, 0.76], [0.85, 0.8]])
    // Three women carry their baskets over the ridge
    for (const [x, y] of [[0.5, 0.65], [0.57, 0.574], [0.635, 0.497]]) { stroke(c, '#3b1a22', 0.016, [[x, y - 0.006], [x + 0.002, y - 0.045]]); fill(c, '#8c4a24', [[x - 0.028, y - 0.05], [x + 0.003, y - 0.08], [x + 0.034, y - 0.05]]); stroke(c, '#3b1a22', 0.004, bend([x - 0.042, y - 0.036], [x + 0.046, y - 0.036], [x + 0.002, y - 0.054])); for (const d of [-0.042, 0.046]) { stroke(c, '#3b1a22', 0.002, [[x + d, y - 0.036], [x + d, y - 0.014]]); disc(c, '#3b1a22', x + d, y - 0.01, 0.01) } }
    // A kite with nobody but the wind to hold it, and boats
    const wing = i => { const a = -2.75 + i / 8 * 1.9; return [0.52 + 0.12 * Math.cos(a), 0.36 + 0.12 * Math.sin(a)] }, under = i => { const [x, y] = wing(i); return [x + (0.52 - x) * 0.3, y + 0.028 * Math.sin(i / 8 * Math.PI) + 0.006] }; for (const i of [0, 8]) stroke(c, 'rgb(60 34 44 / .6)', 0.0022, [wing(i), [0.35, 0.79]])
    for (let i = 0; i < 8; i++) fill(c, ['#d8232a', '#fff3dc', '#f7a823'][i % 3], [wing(i), wing(i + 1), under(i + 1), under(i)])
    for (const [x, s] of [[0.09, 1], [0.28, 0.8]]) { fill(c, '#1f5f96', flow([[-0.07, -0.026], [-0.045, 0.006], [0.04, 0.006], [0.075, -0.034], [0.03, -0.016], [-0.03, -0.016]].map(([a, b]) => [x + a * s, SEA + b * s]), true)); fill(c, '#d9402b', [[x - 0.045 * s, SEA - 0.02 * s], [x - 0.012 * s, SEA - 0.02 * s], [x - 0.014 * s, SEA - 0.05 * s], [x - 0.043 * s, SEA - 0.05 * s]]); stroke(c, '#4a2a22', 0.004 * s, [[x + 0.012 * s, SEA - 0.02 * s], [x + 0.012 * s, SEA - 0.09 * s]]) }
    return { sea: ['#74c9ac', '#2c9c89'], face: ['#c4efc6', '#45b797', '#136a59'], hollow: '#0c4d44', lip: '#2f9f88', foam: '#fff7e6', shade: '#e0cfae', wet: '#a9612f', sand: ['#e9ac6c', '#cf8145'],
      front() {      // dragon fruit, which this coast is known for
        for (const [x, y, s, turn] of [[0.8, 1.375, 1, 0.5], [0.67, 1.4, 0.8, -0.35]]) {
          c.save(); c.translate(x, y); disc(c, 'rgb(110 50 20 / .3)', 0.012, 0.045 * s, 0.058 * s); c.rotate(turn); c.scale(s, s); fill(c, '#d81e63', flow([[-0.085, 0.005], [-0.05, -0.052], [0.03, -0.056], [0.082, -0.012], [0.06, 0.044], [-0.03, 0.054]], true))
          for (const [a, b, l] of [[-0.05, -0.02, 0.04], [-0.01, 0.018, 0.044], [0.022, -0.024, 0.042], [0.048, 0.014, 0.046], [-0.052, 0.024, 0.036]]) fill(c, '#7ab648', [...bend([a, b - 0.012], [a + l, b - 0.03], [a + l * 0.6, b - 0.026]), ...bend([a + l, b - 0.03], [a, b + 0.014], [a + l * 0.5, b + 0.002])])
          stroke(c, 'rgb(255 190 210 / .8)', 0.006, bend([-0.05, -0.036], [0.02, -0.042], [-0.016, -0.05])); c.restore()
        }
      } }
  },
  'da-dia'(c) {
    const rnd = random(33), sides = ['#46525e', '#2f3944', '#202831'], tops = ['#a9a58f', '#8f8f82', '#c0b896']
    const pillar = (x, y, w, foot) => {          // six-sided, seen a little from above
      const d = w * 0.42, P = [[x - w, y], [x - w / 2, y + d], [x + w / 2, y + d], [x + w, y]]; for (let i = 0; i < 3; i++) fill(c, sides[i], [P[i], P[i + 1], [P[i + 1][0], foot], [P[i][0], foot]])
      for (let k = y + d + 0.05 + 0.04 * rnd(); k < foot - 0.02; k += 0.07 + 0.05 * rnd()) stroke(c, 'rgb(12 16 22 / .55)', 0.0032, [[x - w, k - d], [x - w / 2, k], [x + w / 2, k], [x + w, k - d]]); fill(c, tops[Math.floor(rnd() * 3)], [...P, [x + w / 2, y - d], [x - w / 2, y - d]])
    }
    band(c, 0, SEA, ['#2f86c4', '#8ccbe2', '#eaf4e4']); cloud(c, '#ffffff', 0.55, 0.3, 1.35); cloud(c, 'rgb(255 255 255 / .75)', 0.72, 0.52, 0.8)
    for (let j = 0; j < 4; j++) for (let i = -1; i < 21; i++) {
      const w = 0.034, x = (i + j % 2 / 2) * 3 * w * 0.5 + 0.004, left = Math.max(0, 0.62 - 1.42 * x - 0.075 * j), right = Math.max(0, 1.15 * (x - 0.66) - 0.04 * j), tall = Math.max(left, right); if (tall > 0.03) pillar(x, SEA - Math.max(0.03, tall + 0.06 * (rnd() - 0.5)) + 0.006 * j, w, SEA + 0.006 * j)
    }
    for (let i = 0; i < 26; i++) { const x = i < 17 ? 0.024 * i : 0.7 + 0.034 * (i - 17); disc(c, '#f4fbf8', x, SEA + 0.02 + 0.008 * rnd(), mix(0.008, 0.02, rnd())) }
    return { sea: ['#38bcc8', '#1487a8'], face: ['#8ceae0', '#22a9c0', '#0b5f86'], hollow: '#084a6b', lip: '#1793b2', foam: '#fdffff', shade: '#a9d4dc', wet: '#ab8a5a', sand: ['#ead4a4', '#d6b678'],
      front() { for (const [x, y] of [[0.05, 1.33], [0.15, 1.355], [0.25, 1.33], [0.0, 1.39], [0.1, 1.415], [0.2, 1.39], [0.3, 1.415], [0.05, 1.47], [0.15, 1.475], [0.25, 1.45]]) { pillar(x, y - 0.03 * rnd(), 0.066, 1.52); stroke(c, 'rgb(255 255 255 / .35)', 0.005, [[x - 0.02, y - 0.03], [x + 0.02, y - 0.034]]) } } }
  },
  'mua-vang'(c) {
    const rnd = random(5), gold = ['#f4bb2d', '#e9a51f', '#f8cd52', '#efb024', '#d3bf3a']
    band(c, 0, SEA, ['#6fb3cc', '#d5e6cf', '#fdebb6']); disc(c, 'rgb(255 250 220 / .6)', 0.24, 0.32, 0.12); disc(c, '#fffce8', 0.24, 0.32, 0.068); cloud(c, 'rgb(255 253 240 / .85)', 0.47, 0.44, 0.9)
    // A hill is a pile of fields, each a little smaller than the one below, with a bank round it
    const hill = (x, y, wide, high, n, bank, fade = 0) => { for (let k = 0; k < n; k++) { const t = k / n, w = wide * (1 - t ** 1.7) + 0.03, lean = 0.05 * wide * Math.sin(k * 1.3), at = dy => flow([[x - w + lean, y - high * t + dy], [x - 0.4 * w, y - high * t + dy + 0.13 * w], [x + 0.35 * w + lean, y - high * t + dy + 0.11 * w], [x + w, y - high * t + dy], [x + 0.3 * w, y - high * (t + 0.7 / n) + dy], [x - 0.4 * w, y - high * (t + 0.7 / n) + dy]], true); fill(c, bank, at(0.55 * high / n)); fill(c, gold[Math.floor(rnd() * 5)], at(0)) } if (fade) { c.fillStyle = `rgb(253 238 196 / ${fade})`; c.fillRect(0, y - high - 0.08, 1, SEA - y + high + 0.08) } }
    hill(0.36, 0.79, 0.3, 0.2, 8, '#86a552', 0.34); hill(0.66, 0.79, 0.34, 0.3, 11, '#6f9743', 0.2); hill(0.97, 0.78, 0.44, 0.48, 15, '#4d8236'); hill(0.02, 0.78, 0.3, 0.27, 9, '#4d8236')
    const hut = (x, y, s) => { for (const d of [-0.05, -0.018, 0.018, 0.05]) stroke(c, '#5a3820', 0.007 * s, [[x + d * s, y], [x + d * s, y - 0.05 * s]]); c.fillStyle = '#9a6a38'; c.fillRect(x - 0.06 * s, y - 0.085 * s, 0.12 * s, 0.04 * s); fill(c, '#6b4a2b', [[x - 0.088 * s, y - 0.075 * s], [x - 0.04 * s, y - 0.15 * s], [x + 0.04 * s, y - 0.15 * s], [x + 0.088 * s, y - 0.075 * s]]); stroke(c, '#c69a5c', 0.005 * s, [[x - 0.04 * s, y - 0.15 * s], [x + 0.04 * s, y - 0.15 * s]]) }
    hut(0.86, 0.6, 1); hut(0.6, 0.62, 0.62); for (const [x, y, r] of [[0.95, 0.3, 0.04], [1.0, 0.27, 0.05], [0.9, 0.325, 0.028], [0.02, 0.5, 0.036], [0.07, 0.52, 0.024]]) disc(c, '#3d6f35', x, y, r)
    return { sea: ['#6ccfb4', '#279c88'], face: ['#aff0c6', '#33b592', '#0e6d5a'], hollow: '#0a5246', lip: '#239a80', foam: '#fffdf0', shade: '#c4dfc6', wet: '#b98f52', sand: ['#ecd296', '#d8b56c'],
      front() {
        // On the way home, with an egret for company
        const ink = '#33292a', X = 0.74, Y = 1.4; for (const [a, b] of [[-0.088, -0.1], [-0.06, -0.052], [0.05, 0.044], [0.078, 0.086]]) stroke(c, ink, 0.02, [[X + a, Y - 0.05], [X + b, Y + 0.016]]); fill(c, ink, flow([[-0.13, -0.09], [-0.06, -0.128], [0.03, -0.122], [0.096, -0.128], [0.15, -0.1], [0.19, -0.066], [0.175, -0.044], [0.13, -0.054], [0.09, -0.032], [-0.08, -0.03], [-0.125, -0.05]].map(([a, b]) => [X + a, Y + b]), true)); stroke(c, ink, 0.006, bend([X - 0.125, Y - 0.085], [X - 0.15, Y - 0.02], [X - 0.155, Y - 0.07]))
        for (const [a, m] of [[[0.07, -0.165], [0.14, -0.18]], [[0.205, -0.15], [0.2, -0.108]]]) stroke(c, '#8b8078', 0.011, bend([X + 0.142, Y - 0.105], a.map((v, i) => v + [X, Y][i]), m.map((v, i) => v + [X, Y][i])))
        fill(c, '#fffdf4', flow([[-0.05, -0.125], [-0.03, -0.155], [0.0, -0.165], [0.004, -0.2], [0.016, -0.2], [0.012, -0.155], [-0.01, -0.13]].map(([a, b]) => [X + a, Y + b]), true)); stroke(c, '#eaa21f', 0.005, [[X + 0.014, Y - 0.196], [X + 0.034, Y - 0.19]])
        // Ears of rice, bent by their own weight
        for (const [x, tall, lean] of [[0.06, 0.4, 0.1], [0.1, 0.33, 0.15], [0.14, 0.42, 0.13], [0.2, 0.3, 0.16], [0.25, 0.36, 0.17]]) { const line = bend([x, 1.5], [x + lean, 1.53 - tall], [x, 1.42 - tall]); stroke(c, '#7d9a34', 0.007, line); stroke(c, '#94ad3c', 0.008, bend([x, 1.5], [x - 0.07, 1.42 - tall * 0.3], [x - 0.02, 1.4 - tall * 0.4])); line.slice(9).forEach(([a, b], i) => { for (const k of [-1, 1]) fill(c, i % 2 ? '#f0b429' : '#d9921a', flow([[a, b], [a + 0.006 * k + 0.008, b + 0.008], [a + 0.012 * k + 0.008, b + 0.028], [a + 0.002 * k, b + 0.02]], true, 3)) }) }
      } }
  },
  'hoa-dang'(c) {
    const rnd = random(19), glow = (x, y, r, colour) => { const g = c.createRadialGradient(x, y, 0.002, x, y, r); g.addColorStop(0, colour + 'cc'); g.addColorStop(1, colour + '00'); c.fillStyle = g; c.fillRect(x - r, y - r, 2 * r, 2 * r) }
    band(c, 0, SEA, ['#1d2350', '#4a3a78', '#a9577a', '#f0965a']); for (let i = 0; i < 50; i++) disc(c, `rgb(255 240 220 / ${mix(0.25, 0.9, rnd())})`, rnd(), 0.08 + 0.36 * rnd(), mix(0.0015, 0.004, rnd() ** 3))
    glow(0.27, 0.46, 0.27, '#ffd9a0'); disc(c, '#ffeec6', 0.27, 0.46, 0.105); for (const [x, y, r] of [[0.235, 0.43, 0.026], [0.3, 0.475, 0.032], [0.25, 0.51, 0.016]]) disc(c, 'rgb(214 170 120 / .5)', x, y, r)
    // The old town: ochre walls, tiles gone brown, every window lit
    for (let i = 0; i < 6; i++) {
      const s = mix(0.42, 1.12, i / 5), x = 0.4 + 0.52 * (i / 5) ** 1.35, w = 0.17 * s, h = 0.31 * s, y = SEA + 0.004; c.fillStyle = ['#d99a36', '#c98528', '#e3a940'][i % 3]; c.fillRect(x, y - h, w, h); c.fillStyle = 'rgb(90 40 30 / .28)'; c.fillRect(x, y - h, w * 0.1, h)
      for (const [a, b] of [[0.2, 0.62], [0.6, 0.62]]) { c.fillStyle = '#fff0b4'; c.fillRect(x + a * w, y - b * h - 0.2 * h, 0.2 * w, 0.2 * h); c.fillStyle = '#2f6a62'; for (const d of [-0.07, 0.2]) c.fillRect(x + (a + d) * w, y - b * h - 0.2 * h, 0.07 * w, 0.2 * h) } for (const a of [0.14, 0.42, 0.7]) { c.fillStyle = a === 0.42 ? '#ffe08a' : '#fff0b4'; c.fillRect(x + a * w, y - 0.36 * h, 0.17 * w, 0.36 * h) }
      for (const [top, over] of [[1, 0.1], [0.52, 0.05]]) { fill(c, '#6e3428', [[x - over * w, y - top * h], [x + 0.1 * w, y - top * h - 0.13 * h], [x + 0.95 * w, y - top * h - 0.13 * h], [x + w + over * w, y - top * h]]); for (let k = 1; k < 7; k++) stroke(c, '#93503a', 0.003 * s, [[x + k / 7 * w, y - top * h], [x + (0.1 + 0.85 * k / 7) * w, y - top * h - 0.13 * h]]) }
      for (let k = 0; k < 3; k++) disc(c, ['#ff5a36', '#ffc23d', '#4fc79a', '#ff7fa8'][(i + k) % 4], x + (0.22 + 0.29 * k) * w, y - 0.45 * h, 0.017 * s)
    }
    // Silk lanterns over the street
    const rope = t => [mix(-0.02, 1.02, t), 0.2 + 0.3 * (t - 0.5) ** 2 * -1 + 0.075]; stroke(c, '#2a1c38', 0.004, span(20, rope))
    ;[['#ff4b33', 0], ['#ffc13b', 1], ['#3fbf95', 2], ['#ff7aa6', 0], ['#5a8cf0', 1], ['#ffa02e', 2], ['#ff4b33', 1]].forEach(([colour, kind], i) => { const [x, y0] = rope((i + 0.6) / 7.2), y = y0 + 0.06, [w, h] = [[0.034, 0.03], [0.023, 0.044], [0.04, 0.021]][kind]; glow(x, y, 0.085, colour); stroke(c, '#2a1c38', 0.003, [[x, y0], [x, y - h]]); fill(c, colour, flow([[x, y - h], [x + w, y - 0.25 * h], [x + 0.8 * w, y + 0.6 * h], [x, y + h], [x - 0.8 * w, y + 0.6 * h], [x - w, y - 0.25 * h]], true)); for (const k of [-0.45, 0, 0.45]) stroke(c, 'rgb(90 20 20 / .4)', 0.0026, bend([x + k * w * 0.4, y - h], [x + k * w * 0.4, y + h], [x + k * w * 2.6, y])); stroke(c, '#d8323a', 0.004, [[x, y + h], [x, y + h + 0.03]]) })
    const lotus = (x, y, s, petals) => { glow(x, y - 0.03 * s, 0.17 * s, '#ffb45a'); for (const [a, h, colour] of [[-1, 0.045, 0], [1, 0.045, 0], [-0.5, 0.062, 1], [0.5, 0.062, 1], [0, 0.07, 2]]) fill(c, petals[colour], [...bend([x + a * 0.03 * s, y], [x + a * 0.082 * s, y - h * s], [x + a * 0.088 * s - 0.012 * s, y - 0.01 * s]), ...bend([x + a * 0.082 * s, y - h * s], [x + a * 0.012 * s, y], [x + a * 0.02 * s + 0.012 * s, y - h * 0.7 * s])]); disc(c, '#fff6cf', x, y - 0.032 * s, 0.013 * s) }, pink = ['#f0648c', '#f98fae', '#ffc0cf'], amber = ['#f39a35', '#fbb955', '#ffdc96']
    return { sea: ['#5b4f8f', '#23295e'], face: ['#8fa4e6', '#3f5cb0', '#1a2458'], hollow: '#10173f', lip: '#4866bd', foam: '#ffeede', shade: '#cfa3b8', wet: '#6d4650', sand: ['#b98062', '#8a5848'],
      front() { for (const [x, y, s] of [[0.09, 0.86, 0.36], [0.21, 0.9, 0.44], [0.13, 0.95, 0.5]]) lotus(x, y, s, amber); lotus(0.19, 1.4, 1.25, pink); lotus(0.44, 1.425, 0.95, amber); lotus(0.79, 1.4, 1.35, amber) } }
  },
  'vinh-bang'(c) {
    const rnd = random(27)
    band(c, 0, SEA, ['#7f97d8', '#c5cdf0', '#ffe4d8']); disc(c, 'rgb(255 250 240 / .55)', 0.72, 0.5, 0.115); disc(c, '#fffdf6', 0.72, 0.5, 0.062); for (const [y, x, l] of [[0.24, 0.3, 0.4], [0.28, 0.44, 0.34], [0.36, 0.12, 0.3], [0.4, 0.55, 0.26]]) stroke(c, 'rgb(255 255 255 / .5)', 0.012, bend([x, y], [x + l, y - 0.02], [x + l / 2, y - 0.03]))
    const facet = (colour, ...points) => fill(c, colour, points)
    // A table as large as a town, far off; a tower the sun has eaten into, nearer
    facet('#b9dcea', [0.42, 0.8], [0.44, 0.69], [1.02, 0.67], [1.02, 0.8]); facet('#f4fbfd', [0.44, 0.69], [0.5, 0.668], [1.02, 0.645], [1.02, 0.67]); for (let i = 0; i < 11; i++) stroke(c, 'rgb(94 168 200 / .55)', 0.005, [[0.47 + i * 0.052, 0.7 - 0.0017 * i], [0.462 + i * 0.053 + 0.008 * rnd(), 0.79]])
    facet('#d9f1f7', [0.0, 0.8], [0.02, 0.6], [0.12, 0.42], [0.2, 0.29], [0.26, 0.47], [0.24, 0.8]); facet('#8fd0e4', [0.2, 0.29], [0.26, 0.47], [0.24, 0.8], [0.45, 0.8], [0.4, 0.66], [0.33, 0.55], [0.29, 0.4]); facet('#ffffff', [0.12, 0.42], [0.2, 0.29], [0.215, 0.345], [0.175, 0.47], [0.13, 0.5]); facet('#b4e2ee', [0.02, 0.6], [0.12, 0.42], [0.13, 0.5], [0.09, 0.64], [0.05, 0.8], [0.0, 0.8]); facet('#5fb3d2', [0.29, 0.4], [0.33, 0.55], [0.4, 0.66], [0.45, 0.8], [0.37, 0.8], [0.33, 0.68], [0.285, 0.53])
    facet('#e9f8fb', [0.175, 0.47], [0.215, 0.345], [0.26, 0.47], [0.25, 0.66], [0.19, 0.62]); for (const [a, b, m] of [[[0.09, 0.64], [0.24, 0.72], [0.17, 0.7]], [[0.26, 0.58], [0.36, 0.7], [0.3, 0.66]], [[0.03, 0.7], [0.12, 0.75], [0.08, 0.735]]]) stroke(c, '#4aa7cc', 0.006, bend(a, b, m))
    for (const [x, w] of [[0.55, 0.06], [0.68, 0.04], [0.9, 0.07], [0.5, 0.03]]) { fill(c, '#9fd3e6', flow([[x - w, SEA + 0.012], [x - 0.8 * w, SEA + 0.03], [x + 0.8 * w, SEA + 0.03], [x + w, SEA + 0.012]], true)); fill(c, '#ffffff', flow([[x - w, SEA + 0.01], [x - 0.4 * w, SEA + 0.002], [x + 0.5 * w, SEA + 0.003], [x + w, SEA + 0.01], [x, SEA + 0.02]], true)) }
    return { sea: ['#56b9e4', '#1c7abb'], face: ['#c3f1fa', '#46aee2', '#0f5a99'], hollow: '#0a4479', lip: '#2b94d6', foam: '#fefefe', shade: '#b3d5ec', wet: '#9db9d0', sand: ['#f6fafd', '#d5e3f0'],
      front() {
        for (let i = 0; i < 9; i++) fill(c, '#b7cbe0', flow([[0, 0], [0.009, -0.007], [0.018, 0], [0.009, 0.006]].map(([a, b]) => [0.45 + i * 0.052 + a, 1.4 - i * 0.012 + (i % 2) * 0.018 + b]), true, 3))
        const penguin = (x, y, s, k, young) => {
          const at = points => flow(points.map(([a, b]) => [x + a * s * k, y + b * s]), true), coat = young ? '#8d949e' : '#1b2330'; disc(c, 'rgb(90 120 160 / .25)', x + 0.03 * s, y + 0.004, 0.05 * s); for (const a of [-0.024, 0.02]) fill(c, '#e08a2a', at([[a - 0.018, 0.006], [a, -0.008], [a + 0.026, 0.004]]))
          fill(c, coat, at([[-0.052, -0.02], [-0.064, -0.11], [-0.042, -0.19], [-0.03, -0.235], [0.002, -0.258], [0.034, -0.238], [0.042, -0.19], [0.06, -0.11], [0.05, -0.02], [0, 0]])); fill(c, young ? '#eef0f2' : '#ffffff', at([[-0.022, -0.012], [-0.022, -0.1], [0.0, -0.18], [0.03, -0.186], [0.05, -0.11], [0.042, -0.02]])); if (young) fill(c, '#ffffff', at([[-0.004, -0.2], [0.012, -0.236], [0.034, -0.222], [0.034, -0.2]])); else fill(c, '#f6b32c', at([[-0.012, -0.176], [-0.004, -0.214], [0.014, -0.2], [0.032, -0.176], [0.02, -0.158]]))
          fill(c, coat, at([[-0.05, -0.17], [-0.078, -0.09], [-0.062, -0.052], [-0.044, -0.1]])); fill(c, young ? '#3a4048' : '#e8862a', at([[0.03, -0.226], [0.066, -0.214], [0.032, -0.21]])); disc(c, young ? '#1b2330' : '#ffffff', x + 0.016 * s * k, y - 0.227 * s, 0.0055 * s)
        }
        penguin(0.15, 1.38, 0.98, 1); penguin(0.36, 1.4, 1.02, -1); penguin(0.255, 1.42, 0.56, 1, true)
      } }
  },
  'song-so'(c) {
    const net = (colour, w, lines, light) => { if (light) for (const line of lines) stroke(c, light, w * 3.6, line); for (const line of lines) stroke(c, colour, w, line) }
    band(c, 0, SEA, ['#0d0630', '#3a0f63', '#b0257f', '#ff6f91']); for (const [x, y] of [[0.1, 0.24], [0.9, 0.2], [0.78, 0.36], [0.14, 0.46], [0.88, 0.5], [0.36, 0.17]]) for (const [a, b] of [[0.016, 0], [0, 0.016]]) stroke(c, '#cfe6ff', 0.0032, [[x - a, y - b], [x + a, y + b]])
    // The sun as the first computers drew it
    c.save(); c.beginPath(); c.arc(0.5, 0.5, 0.215, 0, TAU); c.clip(); c.fillStyle = down(c, 0.29, 0.715, ['#ffe45c', '#ff9a4d', '#ff2f92']); c.beginPath(); let y = 0.28; for (const [bar, gap] of [[0.2, 0.008], [0.036, 0.012], [0.032, 0.016], [0.028, 0.02], [0.024, 0.024], [0.03, 0]]) { c.rect(0.25, y, 0.5, bar); y += bar + gap } c.fill(); c.restore()
    // Mountains of triangles
    for (const [x0, k] of [[-0.02, 1], [1.02, -1]]) {
      const tops = [[0, 0.5], [0.07, 0.43], [0.15, 0.56], [0.22, 0.5], [0.3, 0.68], [0.36, 0.64], [0.43, 0.8]].map(([a, b]) => [x0 + a * k, b]), feet = tops.map(([a], i) => [a + 0.02 * k, 0.8]), waist = tops.map(([a, b], i) => [a + 0.035 * k * (i % 2 ? 1 : -1), mix(b, 0.8, 0.5)]); fill(c, '#1c0a45', [...tops, [x0, 0.8]])
      net('#36e0ff', 0.0045, [tops, waist]); net('#c04bff', 0.0032, tops.flatMap((p, i) => [[p, waist[i], feet[i]], ...(tops[i + 1] ? [[p, waist[i + 1]], [waist[i], feet[i + 1]]] : [])]))
    }
    c.fillStyle = '#7fefff'; c.font = 'italic 0.062px Cambria, "Times New Roman", serif'; c.textAlign = 'center'; c.fillText('y = H·sech²(q/w)', 0.5, 0.235)
    return { sea: ['#4a1a8c', '#160838'], face: ['#ff6ad5', '#6a2fe0', '#180a4c'], hollow: '#0b0428', lip: '#a03cff', foam: '#ffd3fb', shade: '#b445e6', shine: '#ff4fd8', wet: '#2a0f55', sand: ['#1d0c40', '#0f0626'],
      front() {
        const blue = 'rgb(63 200 255 / .26)', pink = 'rgb(255 79 216 / .26)'
        net('#4be4ff', 0.0045, [0.012, 0.03, 0.055, 0.09, 0.135].map(d => span(14, t => { const [x, y] = flow([[0.22, 1.03], [0.31, 0.87], [0.42, 0.775], [0.55, 0.745]], false, 8)[Math.round(t * 24)]; return [x + d * 0.9, y + d * 0.75] })), blue); net('#4be4ff', 0.0045, [0.1, 0.3, 0.5, 0.7, 0.9].map(t => { const [x, y] = flow([[0.22, 1.03], [0.31, 0.87], [0.42, 0.775], [0.55, 0.745]], false, 8)[Math.round(t * 24)]; return [[x, y], [x + 0.13, y + 0.11]] }), blue)
        net('#36c9ff', 0.004, [0.84, 0.9, 0.98].map(h => [[0, h], [0.24, h]]), blue); net('#36c9ff', 0.004, [0, 1, 2, 3].map(i => [[0.24 - i * 0.07, SEA], [0.2 - i * 0.13, 1.02]]), blue)
        net('#ff5fd6', 0.0055, [1.325, 1.355, 1.4, 1.46].map(h => [[0, h], [1, h]]), pink); net('#ff5fd6', 0.0045, Array.from({ length: 13 }, (_, i) => [[0.5 + (i - 6) * 0.088, 1.315], [0.5 + (i - 6) * 0.19, 1.5]]), pink)
      } }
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
export const reachOf = ({ width }) => Math.max(EDGE, width)
// Draws one side in a box of w by h pixels at (x, y), stretched to the board's length and that reach.
function sheet(c, board, deck, x, y, w, h) {
  c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip(); c.translate(x + w / 2, y + h / 2); c.scale(w / 2 / board.shape.half, h / 2 / reachOf(board.shape)); c.lineJoin = c.lineCap = 'round'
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
  canvas.width = SHEET.w; canvas.height = SHEET.h; const c = canvas.getContext('2d'), disc = isRound(board.shape), w = SHEET.w / (disc ? 2 : 1), h = SHEET.h / (disc ? 1 : 2)
  // A round board has them side by side: the deck on the left, the underside on the right.
  sheet(c, board, true, 0, 0, w, h); sheet(c, board, false, SHEET.w - w, SHEET.h - h, w, h)
  return canvas
}
// The board standing on its tail, deck towards the customer; the longest one fills the height, and so does a round one.
export function portrait(board, canvas, longest) {
  const c = canvas.getContext('2d'), { width: w, height: h } = canvas, { shape } = board, k = h * 0.97 / 2 / (isRound(shape) ? shape.half : longest)
  c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, w, h); c.translate(w / 2, h - (h * 0.015 + shape.half * k)); c.rotate(-Math.PI / 2); c.scale(k, k); c.lineJoin = c.lineCap = 'round'
  c.save(); trace(c, outline(shape)); c.clip(); ART[board.id](c, shape, true)
  // Light from the left, falling off towards the right rail; in a basket it falls on the far side.
  const g = c.createLinearGradient(0, -shape.width, 0, shape.width); for (const [t, colour] of shape.deep ? [[0, 'rgb(30 14 2 / .5)'], [0.3, 'rgb(30 14 2 / .12)'], [0.72, 'rgb(255 236 190 / 0)'], [1, 'rgb(255 236 190 / .4)']] : [[0, 'rgb(255 255 255 / .1)'], [0.16, 'rgb(255 255 255 / .42)'], [0.3, 'rgb(255 255 255 / .04)'], [0.7, 'rgb(4 30 40 / 0)'], [1, 'rgb(4 30 40 / .5)']]) g.addColorStop(t, colour)
  c.fillStyle = g; c.fillRect(-shape.half, -shape.width, 2 * shape.half, 2 * shape.width); c.restore()
}
