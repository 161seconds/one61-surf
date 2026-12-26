// The places one can surf. Each brings its own light, colours, land and sea; the beach in the middle is always the same one.
// look holds the values every shader reads while the place is on screen, air those the sky is painted with; facing is where
// the best of the view lies, seen from the shop: degrees from the way one surfs towards the open sea. ground names what covers
// the land (beach.js), rocks what towers over it (rocks.js), things what the place adds to the beach and without what it leaves out (props.js).
import { duskAt, moonAt, neonAt, polarAt, sunAt } from './sky.js'
import { DEFAULTS, WORLD } from './wave.js'
import { fbm, noise, random, smooth } from './math.js'

// Land beyond the dunes, z metres behind the shoreline (landHeight in beach.js adds the beach in front of it).
const forested = (x, z) => {
  const u = x / WORLD, ridge = 1 - Math.abs(fbm(u * 5, z / 330 + 3, 5, 5) * 2 - 1)
  return smooth(95, 520, z) * (18 + 165 * ridge ** 1.7 * (0.45 + 0.9 * noise(u * 3, 0.5, 3))) + smooth(90, 200, z) * 5 * noise(u * 40, z / 25, 40)
}

const DAY = {
  uGlow: [0, 0, 0], uLamp: [0, 0, 0], uFroth: [3, 3.4, 3.4],        // light of the plankton, of the lanterns, and of foam that runs over the lens
  uGrid: [0, 0, 0],                                                 // light of the lines the wave is calculated with
  uMist: [0, 1], uMirror: 0,                                        // mist on the water: how thick per metre, how fast it thins out upwards; how much of the land the water mirrors
  uHaze: [5200, 4e7],                                               // how far one sees: metres, square metres
  uAbsorb: [0.36, 0.062, 0.067], uScatter: [0.0085, 0.0235, 0.0235],  // what the water swallows and throws back per metre
  uThick: [0.42, 0.78, 0.64],                                       // colour of the light behind a thick wave
  uBounce: [0.10, 0.30, 0.29],                                      // light the water throws up at the surfer
  uStone: [0.095, 0.092, 0.085, 0.47, 0.44, 0.385],                 // rock where the rain has stained it, and where it is bare
  // Dry sand in two tones, sand under water, what is left of it when it is wet, two grasses, trees in the shade and in the light, the reef
  uGround: [0.66, 0.52, 0.35, 0.78, 0.65, 0.47, 0.80, 0.74, 0.58, 0.50, 0.47, 0.45, 0.13, 0.19, 0.05, 0.27, 0.29, 0.09, 0.018, 0.055, 0.016, 0.075, 0.15, 0.032, 0.16, 0.15, 0.10],
}
const YELLOW = ['#e4cfa4', '#a98f5c', '#3a2b12']                   // the seabed panel: sand, its edge, the words on it
// Hạ Long: junks under sail between the islands, and the village that floats between them. Kind, place, heading, size.
const BAY = [
  ['junk', 205, -176, 0.25], ['junk', 336, -262, -2.9, 1.1], ['junk', 690, -205, 0.1, 1.05], ['junk', 112, -262, 2.8], ['junk', 868, -196, 3.0, 0.95], ['junk', 630, -330, -0.2, 1.2], ['junk', 905, -345, 0.4, 1.2],
  ['house', 520, -150, 0.12], ['house', 545, -153, -0.1], ['house', 571, -149, 0.2], ['house', 531, -172, 3.2], ['house', 560, -175, 3.0], ['house', 589, -170, 0.4], ['cabin', 532.5, -151, -0.05], ['cabin', 558, -151, 0.05], ['cabin', 545, -174, 3.1], ['cabin', 576, -172, 2.9],
  ['cage', 505, -163, 0.1], ['cage', 604, -158, 0.3], ['cage', 552, -190, 0], ['sampan', 497, -137, 2.7], ['sampan', 537, -134, 0.3], ['sampan', 583, -133, 0.9], ['sampan', 612, -178, -2.2], ['sampan', 300, -148, 0.5],
]

// The night: boats fishing for squid with lamps, lanterns on poles along the beach. The one at 836.8 lights the surfer in the shop.
const NIGHT_LAMPS = [[130, 24], [177, 22.5], [232, 22], [290, 23], [352, 21], [420, 24], [498, 19], [541, 20], [603, 22], [660, 23], [730, 22], [783, 20], [836.8, 18.2], [859, 22], [896, 21], [960, 23], [1010, 22]].map(([x, z], i) => ['lamp', x, z, -1.57 + 0.8 * Math.sin(i * 2.4), 1])
const NIGHT = [['squid', 470, -122, 0.7, 1.1], ['squid', 548, -138, 0.35, 1.05], ['squid', 585, -116, 0.9, 1.15], ['squid', 96, -168, 0.5, 1.1], ['squid', 905, -150, 0.6, 1.1], ...NIGHT_LAMPS]

const FAIR = { uMie: 4.5e-6, uCover: 0, uDrift: [0, 0] }            // dust in the air, more or fewer clouds, where the wind has taken them

// Mũi Né: fishing boats by the dozen, and people who let a kite pull them over the water.
const FLEET = [...[[470, -122, 0.7], [486, -141, 0.5], [503, -118, 0.9], [548, -138, 0.35], [566, -158, 0.6], [585, -116, 0.9], [611, -134, 0.2], [96, -168, 0.5], [118, -150, 0.8], [139, -176, 0.4], [905, -150, 0.6], [928, -172, 0.9], [951, -146, 0.3], [978, -165, 0.7], [712, -186, 0.5]].map(([x, z, a], i) => ['boat', x, z, a, 1 + 0.2 * (i * 0.618 % 1)]),
  ['kite', 330, -128, 0.2], ['kite', 402, -164, -0.3], ['kite', 806, -126, 0.4], ['kite', 868, -190, -0.1], ['kite', 236, -205, 0.1], ['kite', 1015, -215, 0.3]]

// Where columns of stone stand in the sea, the boats lie further out.
const ANCHORAGE = [[380, -108, 0.7], [246, -150, 0.4], [540, -172, 0.35], [562, -187, 0.9], [690, -174, 0.6], [764, -206, 0.5], [128, -205, 0.8], [900, -212, 0.2]].map(([x, z, a], i) => ['boat', x, z, a, 1 + 0.2 * (i * 0.618 % 1)])

// Harvest time: straw drying in ricks, buffaloes on their way home, houses on stilts between the fields.
const HARVEST = [...[[186, 58], [204, 64], [262, 60], [398, 62], [421, 68], [575, 61], [690, 63], [708, 70], [873, 57], [889, 63], [905, 58], [985, 62]].map(([x, z], i) => ['rick', x, z, i, 0.85 + 0.35 * (i * 0.618 % 1)]),
  ['buffalo', 858, 26, -2.5], ['buffalo', 867, 30.5, -2.7, 0.9], ['buffalo', 330, 41, 0.4], ['buffalo', 748, 34, 2.9], ['buffalo', 442, 38, -0.3, 0.95],
  ...[[120, 142], [155, 171], [280, 128], [352, 205], [470, 150], [505, 184], [640, 133], [700, 212], [812, 160], [905, 138], [948, 187], [1000, 150], [60, 240], [420, 262], [860, 250]].map(([x, z], i) => ['stilt', x, z, 0.5 * Math.sin(i * 2.4), 0.9 + 0.25 * (i * 0.618 % 1)]), ['boat', 470, -122, 0.7], ['boat', 585, -116, 0.9], ['boat', 905, -150, 0.6]]

// The full moon of a month in an old harbour town: houses shoulder to shoulder behind the beach, lanterns on poles, and those people put on
// the water with a wish, going out with the tide in drifts.
const STREET = [[8, 9], [66, 7], [118, 3], [196, 11], [286, 8], [352, 10], [432, 9], [500, 13], [592, 8], [660, 9], [730, 12], [860, 13], [962, 10]]
const FESTIVAL = (() => {
  const rnd = random(61), any = (a, b) => a + (b - a) * rnd(), all = [...NIGHT_LAMPS]
  const boats = [[886, -109, 0.4], [764, -116, 2.7], [512, -108, 0.3], [610, -124, -0.6], [430, -131, 2.9], [250, -112, 0.1], [136, -118, 2.6], [32, -110, 0.5], [330, -152, -0.2], [690, -160, 0.8], [960, -146, 3.0]].map(([x, z, a]) => ['festive', x, z, a, 1.1]), near = boats.map(([, x, z]) => [x, z, 5])
  for (const [x, n] of STREET) for (let i = 0, z = any(69, 74); i < n; i++) all.push(['shophouse', x + i * 5.25, z + any(-0.3, 0.3), 0, any(0.94, 1.04)])
  const float = (x, z, room, size) => { if (near.every(([a, b, r = 0]) => Math.hypot(a - x, b - z) > room + r)) { near.push([x, z]); all.push(['light', x, z, any(0, 6.3), size * any(0.85, 1.15)]) } }
  for (let i = 0; i < 300; i++) { const drift = i * 0.618 % 1, out = rnd() ** 1.5, x = 1024 * drift + 40 * Math.sin(out * 5 + drift * 9), z = -112 - 250 * out + 9 * Math.sin(x / 23); if (near.length < 214) float(x, z, 3, 1.7) }
  for (const x0 of [846, 868, 806, 512, 300, 176, 640]) for (let i = 0; i < 5; i++) float(x0 + any(-4.5, 4.5), any(5, 11), 0.9, 1)
  return [...boats, ...all]
})()

// The end of the world: floes, some with passengers, and penguins that stand about in groups or walk down to the water one behind the other.
const COLONY = (() => {
  const rnd = random(47), any = (a, b) => a + (b - a) * rnd(), all = [['igloo', 150, 33, 0.1, 1], ['igloo', 163, 36, -0.15, 0.85], ['igloo', 842, 35, 0.05, 1.05]], spots = []
  const stand = (x, z, turn, size) => { if (spots.every(([a, b]) => Math.hypot(a - x, b - z) > 0.75)) { spots.push([x, z]); all.push(['penguin', x, z, turn, size]) } }
  for (const [x, z, n, r] of [[861, 14, 9, 3.4], [886, 19, 12, 4.5], [815, 10, 7, 2.6], [920, 12, 9, 3.6], [180, 14, 10, 4], [310, 11, 12, 4.5], [424, 16, 9, 4], [560, 16, 10, 4], [676, 12, 11, 4.4], [760, 17, 7, 3], [985, 13, 10, 4]]) for (let i = 0; i < n; i++) { const a = any(0, 6.3), d = r * Math.sqrt(rnd()); stand(x + d * Math.cos(a), z + 0.7 * d * Math.sin(a), any(0, 6.3), any(0.85, 1.15)) }
  for (const [x, z, n] of [[851, 19, 10], [330, 17, 9], [700, 16, 8]]) for (let i = 0; i < n; i++) stand(x + i * 0.62 + 0.25 * Math.sin(i * 1.7), z - i * 1.35, -1.14 + 0.2 * Math.sin(i * 2.1), 0.95 + 0.1 * Math.sin(i * 3.3))
  const seen = []; for (let i = 0; i < 400 && seen.length < 46; i++) { const x = any(0, 1024), z = -103 - 190 * rnd() ** 1.6; if (seen.every(([a, b]) => Math.hypot(Math.min(Math.abs(a - x), 1024 - Math.abs(a - x)), b - z) > 11)) { seen.push([x, z]); all.push([i % 5 ? 'floe' : 'crew', x, z, any(0, 6.3), any(0.6, 1.35)]) } }
  return all
})()

// Old lava: long low slopes that climb towards the volcano.
const lava = (x, z) => { const u = x / WORLD; return smooth(95, 900, z) * (30 + 60 * noise(u * 6, z / 260, 6)) + smooth(90, 240, z) * 9 * fbm(u * 24, z / 40, 24, 3) }
// Dunes that run inland side by side, each climbing gently and falling off steeply on the side the wind blows to, higher the further back.
const dunes = (x, z) => {
  const u = x / WORLD, at = u * 8 + z / 380 + 0.9 * fbm(u * 4, z / 260 + 5, 4, 2), f = at - Math.floor(at), climb = f < 0.7 ? smooth(-0.1, 0.72, f) : 1 - smooth(0.7, 1.02, f) * 0.97, tall = 14 + 50 * noise(u * 6, z / 210, 6)
  return smooth(92, 250, z) * (tall * climb + 6 * noise(u * 17, z / 60, 17)) + smooth(150, 700, z) * (30 + 60 * noise(u * 4, z / 330 + 9, 4))
}
// A plateau of grass that breaks off towards the sea.
const headland = (x, z) => { const u = x / WORLD; return smooth(92, 185, z) * (14 + 20 * noise(u * 7, z / 150, 7)) + smooth(180, 760, z) * (24 + 105 * fbm(u * 5, z / 300 + 2, 5, 3) ** 1.5) }
// Round hills side by side, each soft enough to be cut into steps from its foot to the top.
const KNOLLS = (() => { const rnd = random(83), all = []; for (let j = 0; j < 6; j++) for (let i = 0; i < 7; i++) { const r = 66 + 40 * rnd() + 8 * j; all.push([(i + 0.5 * (j % 2) + 0.7 * rnd()) * WORLD / 7, 95 + r + j * 92 + 34 * rnd(), r, (0.44 + 0.3 * rnd()) * r]) } return all })()
const paddies = (x, z) => {
  const u = x / WORLD; let h = smooth(91, 300, z) * (5 + 20 * noise(u * 5 + 0.2, z / 230, 5)) + smooth(230, 800, z) * 135 * noise(u * 4 + 0.6, z / 390 + 3, 4) ** 1.2
  for (const [a, b, r, high] of KNOLLS) { const d = Math.abs(x - a) % WORLD, t = ((Math.min(d, WORLD - d)) ** 2 + (z - b) ** 2) / r ** 2; if (t < 1) h += high * (1 - t) ** 2 }
  return h
}
// Gentle ground with room for a town.
const harbour = (x, z) => { const u = x / WORLD; return smooth(110, 640, z) * (6 + 78 * noise(u * 5, z / 340 + 6, 5) ** 1.3) }
// Mountains the ice has sharpened.
const glacier = (x, z) => { const u = x / WORLD, ridge = 1 - Math.abs(fbm(u * 5, z / 310 + 8, 5, 5) * 2 - 1); return smooth(92, 620, z) * (26 + 290 * ridge ** 2.6 * (0.35 + 0.9 * noise(u * 3, z / 700, 3))) + smooth(92, 200, z) * 7 * noise(u * 21, z / 48, 21) }
// Heights at the corners of a net, flat triangles between them.
const CELL = 64, corner = (i, j) => j < 2 ? 0 : (0.18 + 0.82 * noise(i, j + 40, WORLD / CELL) ** 1.7) * Math.min(1, (j - 1) / 5)
const net = (x, z) => {
  const i = Math.floor(x / CELL), j = Math.floor(z / CELL), f = x / CELL - i, g = z / CELL - j, [a, b, c, d] = [corner(i, j), corner(i + 1, j), corner(i, j + 1), corner(i + 1, j + 1)]
  return 215 * (f + g < 1 ? a + (b - a) * f + (c - a) * g : d + (c - d) * (1 - f) + (b - d) * (1 - g)) * smooth(90, 128, z)
}
// Flat green ground; the rocks that stand on it are props of their own.
const plain = (x, z) => { const u = x / WORLD; return smooth(95, 420, z) * (5 + 16 * noise(u * 9, z / 120, 9)) + smooth(90, 200, z) * 4 * noise(u * 40, z / 25, 40) }

export const SCENES = [
  { id: 'bai-dua', tune: 'bac', name: 'Bãi dừa', price: 0, say: 'Nắng sớm, dừa nghiêng, thúng chai úp trên cát.', label: 'Bãi biển buổi sớm, một người đang lướt trên con sóng',
    facing: 11, panel: YELLOW, sea: DEFAULTS, hour: 7.2, hours: [6.1, 9.5], light: sunAt, look: DAY, air: FAIR, hills: forested },

  { id: 'mui-ne', tune: 'nam', name: 'Đồi cát Mũi Né', price: 500, say: 'Cồn cát đỏ rực trong nắng sớm, thuyền câu đậu kín vịnh.', label: 'Bãi biển dưới chân những cồn cát đỏ, một người đang lướt trên con sóng',
    facing: 12, panel: ['#dda271', '#9c5f34', '#33180a'], sea: { ...DEFAULTS, swell: 4.6, angle: 57, slope: 0.19 }, hour: 6.35, hours: [6, 8.2], light: sunAt, hills: dunes, ground: 'dunes', things: FLEET,
    look: { ...DAY,
      uHaze: [6400, 6e7], uMirror: 1, uAbsorb: [0.33, 0.060, 0.080], uScatter: [0.0115, 0.0260, 0.0215], uBounce: [0.14, 0.29, 0.25],
      uGround: [0.66, 0.46, 0.28, 0.77, 0.58, 0.38, 0.80, 0.70, 0.52, 0.52, 0.46, 0.42, 0.50, 0.165, 0.050, 0.68, 0.280, 0.095, 0.050, 0.070, 0.022, 0.150, 0.165, 0.055, 0.17, 0.15, 0.10],
    },
    air: { ...FAIR, uMie: 8e-6, uCover: -0.10, uDrift: [-22000, 9000] } },

  { id: 'cat-den', tune: 'oan', name: 'Đảo cát đen', price: 600, say: 'Núi lửa còn bốc khói, cát đen như mực. Sóng ở đây to nhất.', label: 'Bãi cát đen dưới chân núi lửa đang bốc khói, một người đang lướt trên con sóng',
    facing: 13, panel: ['#3d393c', '#77707a', '#f3ece4'], sea: { ...DEFAULTS, swell: 5, angle: 54, slope: 0.23 }, hour: 8.2, hours: [6.1, 9.5], light: sunAt, hills: lava, rocks: 'basalt', mountain: { name: 'volcano', x: 4790, z: -1020, width: 2600, height: 1150, smoke: 0.93 }, lava: 8,
    look: { ...DAY,
      uHaze: [9000, 2.2e8], uMirror: 1, uAbsorb: [0.40, 0.075, 0.050], uScatter: [0.0040, 0.0145, 0.0240], uThick: [0.34, 0.66, 0.72], uBounce: [0.07, 0.20, 0.28],
      uGround: [0.060, 0.056, 0.058, 0.095, 0.088, 0.088, 0.045, 0.050, 0.055, 0.42, 0.44, 0.48, 0.07, 0.11, 0.03, 0.16, 0.19, 0.05, 0.010, 0.032, 0.010, 0.045, 0.092, 0.022, 0.050, 0.048, 0.045],
      uStone: [0.026, 0.025, 0.026, 0.125, 0.118, 0.115],
    },
    air: { ...FAIR, uMie: 2.5e-6, uCover: -0.09, uDrift: [31000, -14000] } },

  { id: 'da-dia', tune: 'bac', name: 'Gành Đá Đĩa', price: 700, say: 'Hàng vạn cột đá sáu cạnh, bậc nối bậc, xuống tận mép sóng.', label: 'Bờ biển đầy những cột đá đen sáu cạnh, một người đang lướt trên con sóng',
    facing: 40, panel: ['#cdb68c', '#8b754c', '#2f2410'], sea: { ...DEFAULTS, swell: 4.7, angle: 55, slope: 0.2 }, hour: 8.6, hours: [6.5, 9.5], light: sunAt, hills: headland, rocks: 'columns', things: ANCHORAGE,
    look: { ...DAY,
      uHaze: [7600, 1.2e8], uMirror: 1, uAbsorb: [0.38, 0.058, 0.046], uScatter: [0.0055, 0.0200, 0.0265], uThick: [0.36, 0.76, 0.72], uBounce: [0.08, 0.27, 0.31],
      uGround: [0.60, 0.48, 0.33, 0.72, 0.60, 0.43, 0.70, 0.66, 0.53, 0.50, 0.47, 0.45, 0.15, 0.23, 0.05, 0.34, 0.37, 0.10, 0.018, 0.055, 0.016, 0.075, 0.15, 0.032, 0.10, 0.10, 0.08],
      uStone: [0.034, 0.032, 0.033, 0.135, 0.125, 0.112],
    },
    air: { ...FAIR, uMie: 3e-6, uCover: 0.03, uDrift: [12000, 26000] } },

  { id: 'mua-vang', tune: 'xuan', name: 'Mùa vàng', price: 800, say: 'Ruộng bậc thang chín vàng, từ chân đồi lên tới lưng mây.', label: 'Bãi biển dưới những thửa ruộng bậc thang chín vàng, một người đang lướt trên con sóng',
    facing: -8, panel: ['#e2c98f', '#a5863f', '#352708'], sea: { ...DEFAULTS, swell: 4.1, angle: 57, slope: 0.12 }, hour: 6.9, hours: [6.1, 9], light: sunAt, hills: paddies, ground: 'terraces', things: HARVEST,
    look: { ...DAY,
      uHaze: [4600, 3e7], uMist: [0.0006, 0.018], uMirror: 1, uAbsorb: [0.33, 0.055, 0.078], uScatter: [0.0100, 0.0270, 0.0215], uThick: [0.46, 0.79, 0.56], uBounce: [0.12, 0.30, 0.24],
      uGround: [0.64, 0.50, 0.32, 0.76, 0.63, 0.44, 0.80, 0.74, 0.58, 0.50, 0.47, 0.45, 0.66, 0.340, 0.014, 0.84, 0.500, 0.030, 0.020, 0.052, 0.012, 0.085, 0.160, 0.028, 0.16, 0.15, 0.10],
    },
    air: { ...FAIR, uMie: 7e-6, uCover: 0.05, uDrift: [-9000, -31000] } },

  { id: 'dem-da-quang', tune: 'nam', name: 'Đêm dạ quang', price: 900, say: 'Trăng lên, nước chạm vào đâu là sáng xanh ở đó.', label: 'Bãi biển đêm trăng, một người đang lướt trên con sóng có bọt phát sáng xanh',
    facing: 64, panel: ['#4f5a68', '#8b98a8', '#f3f8f1'], sea: { ...DEFAULTS, swell: 4, angle: 58, slope: 0.17 }, hour: 20.2, hours: [19.5, 23.5], light: moonAt, hills: forested, things: NIGHT,
    look: { ...DAY, uGlow: [0.05, 0.90, 2.7], uLamp: [8, 3.9, 1.5], uFroth: [0.25, 0.8, 1.5], uHaze: [7000, 8e7], uMirror: 1 },
    air: { ...FAIR, uCover: -0.11 } },

  { id: 'hoa-dang', tune: 'xuan', name: 'Đêm hoa đăng', price: 1000, say: 'Phố cổ lên đèn, trăng vừa mọc, hoa đăng trôi ra biển.', label: 'Phố cổ thắp đèn lồng bên bãi biển đêm rằm, một người đang lướt trên con sóng',
    facing: -16, panel: ['#6a5a58', '#a08a76', '#fff3dd'], sea: { ...DEFAULTS, swell: 3.8, angle: 59, slope: 0.12 }, hour: 18.3, hours: [17.9, 18.9], light: duskAt, hills: harbour, things: FESTIVAL,
    look: { ...DAY, uLamp: [8.5, 3.9, 1.3], uFroth: [1.3, 1, 0.9], uHaze: [6400, 7e7], uMirror: 1, uAbsorb: [0.32, 0.075, 0.070], uScatter: [0.0100, 0.0190, 0.0230], uBounce: [0.62, 0.52, 0.56] },
    air: { ...FAIR, uMie: 3e-6, uCover: -0.15, uDrift: [17000, 5000] } },

  { id: 'vinh-bang', tune: 'oan', name: 'Vịnh băng', price: 1100, say: 'Băng trôi xanh ngắt, nắng thấp cả ngày, cánh cụt đứng xem.', label: 'Vịnh đầy núi băng trôi, chim cánh cụt trên bãi tuyết, một người đang lướt trên con sóng',
    facing: 48, panel: ['#dce8f0', '#8fa9ba', '#12303f'], sea: { ...DEFAULTS, swell: 4.8, angle: 55, slope: 0.21 }, hour: 10.6, hours: [9, 15], light: polarAt, hills: glacier, ground: 'snow', rocks: 'ice', things: COLONY, without: ['hut', 'parasol', 'basket', 'hat', 'swimmer', 'local', 'palm', 'bush'],
    look: { ...DAY,
      uHaze: [8200, 1.6e8], uMirror: 1, uAbsorb: [0.42, 0.085, 0.045], uScatter: [0.0045, 0.0155, 0.0250], uThick: [0.28, 0.63, 0.92], uBounce: [0.10, 0.24, 0.32],
      uGround: [0.80, 0.84, 0.90, 0.88, 0.91, 0.95, 0.26, 0.31, 0.33, 0.60, 0.66, 0.72, 0.78, 0.83, 0.90, 0.88, 0.91, 0.95, 0.040, 0.046, 0.060, 0.120, 0.126, 0.142, 0.09, 0.11, 0.12],
      uStone: [0.055, 0.30, 0.46, 0.52, 0.72, 0.84],
    },
    air: { ...FAIR, uMie: 1.6e-6, uCover: -0.04, uDrift: [5000, 41000] } },

  { id: 'ha-long', tune: 'xuan', name: 'Vịnh Hạ Long', price: 1200, say: 'Đảo đá trong sương sớm, hòn Trống Mái, thuyền buồm nâu.', label: 'Vịnh Hạ Long buổi sớm đầy sương, một người đang lướt trên con sóng trước những đảo đá vôi',
    facing: 72, panel: YELLOW, sea: { ...DEFAULTS, swell: 3.6, angle: 60, slope: 0.09 }, hour: 6.8, hours: [6.1, 9.5], light: sunAt, hills: plain, rocks: 'karst', things: BAY,
    look: { ...DAY,
      uHaze: [2100, 5e6], uMist: [0.0021, 0.05], uMirror: 1, uAbsorb: [0.30, 0.050, 0.085], uScatter: [0.0100, 0.0330, 0.0230], uThick: [0.44, 0.80, 0.56], uBounce: [0.12, 0.31, 0.22],
    },
    air: { ...FAIR, uMie: 1.4e-5, uCover: -0.2 } },

  { id: 'song-so', tune: 'bac', name: 'Sóng số', price: 1350, say: 'Bỏ nước đi, con sóng còn lại đúng những công thức này.', label: 'Biển làm bằng lưới số phát sáng dưới mặt trời sọc, một người đang lướt trên con sóng',
    facing: 54, panel: ['#2a1440', '#7a3f9a', '#ffd9f6'], sea: { ...DEFAULTS, swell: 4.5, angle: 55, slope: 0.16 }, hour: 20.5, hours: [19, 23], light: neonAt, hills: net, ground: 'lines',
    look: { ...DAY,
      uGrid: [0.10, 0.75, 1.5], uFroth: [2.4, 0.9, 2.2], uHaze: [9000, 2e8], uMirror: 1, uAbsorb: [0.55, 0.62, 0.30], uScatter: [0.0100, 0.0040, 0.0280], uThick: [0.30, 0.10, 0.46], uBounce: [6.2, 4.4, 9.6],
      uGround: [0.055, 0.030, 0.090, 0.075, 0.042, 0.115, 0.050, 0.030, 0.090, 0.60, 0.60, 0.70, 0.012, 0.007, 0.024, 0.030, 0.012, 0.050, 0.008, 0.010, 0.020, 0.030, 0.034, 0.060, 0.030, 0.016, 0.050],
    },
    air: { ...FAIR } },
]
