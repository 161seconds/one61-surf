// The places one can surf. Each brings its own light, colours, land and sea; the beach in the middle is always the same one.
// look holds the values every shader reads while the place is on screen, air those the sky is painted with; facing is where
// the best of the view lies, seen from the shop: degrees from the way one surfs towards the open sea.
import { moonAt, sunAt } from './sky.js'
import { DEFAULTS, WORLD } from './wave.js'
import { fbm, noise, smooth } from './math.js'

// Land beyond the dunes, z metres behind the shoreline (landHeight in beach.js adds the beach in front of it).
const forested = (x, z) => {
  const u = x / WORLD, ridge = 1 - Math.abs(fbm(u * 5, z / 330 + 3, 5, 5) * 2 - 1)
  return smooth(95, 520, z) * (18 + 165 * ridge ** 1.7 * (0.45 + 0.9 * noise(u * 3, 0.5, 3))) + smooth(90, 200, z) * 5 * noise(u * 40, z / 25, 40)
}

const DAY = {
  uGlow: [0, 0, 0], uLamp: [0, 0, 0], uFroth: [3, 3.4, 3.4],        // light of the plankton, of the lanterns, and of foam that runs over the lens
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
const NIGHT = [
  ['squid', 470, -122, 0.7, 1.1], ['squid', 548, -138, 0.35, 1.05], ['squid', 585, -116, 0.9, 1.15], ['squid', 96, -168, 0.5, 1.1], ['squid', 905, -150, 0.6, 1.1],
  ...[[130, 24], [177, 22.5], [232, 22], [290, 23], [352, 21], [420, 24], [498, 19], [541, 20], [603, 22], [660, 23], [730, 22], [783, 20], [836.8, 18.2], [859, 22], [896, 21], [960, 23], [1010, 22]].map(([x, z], i) => ['lamp', x, z, -1.57 + 0.8 * Math.sin(i * 2.4), 1]),
]

const FAIR = { uMie: 4.5e-6, uCover: 0, uDrift: [0, 0] }            // dust in the air, more or fewer clouds, where the wind has taken them

// Old lava: long low slopes that climb towards the volcano.
const lava = (x, z) => { const u = x / WORLD; return smooth(95, 900, z) * (30 + 60 * noise(u * 6, z / 260, 6)) + smooth(90, 240, z) * 9 * fbm(u * 24, z / 40, 24, 3) }
// Flat green ground; the rocks that stand on it are props of their own.
const plain = (x, z) => { const u = x / WORLD; return smooth(95, 420, z) * (5 + 16 * noise(u * 9, z / 120, 9)) + smooth(90, 200, z) * 4 * noise(u * 40, z / 25, 40) }

export const SCENES = [
  { id: 'bai-dua', tune: 'bac', name: 'Bãi dừa', price: 0, say: 'Nắng sớm, dừa nghiêng, thúng chai úp trên cát.', label: 'Bãi biển buổi sớm, một người đang lướt trên con sóng',
    facing: 11, panel: YELLOW, sea: DEFAULTS, hour: 7.2, hours: [6.1, 9.5], light: sunAt, look: DAY, air: FAIR, hills: forested },

  { id: 'cat-den', tune: 'oan', name: 'Đảo cát đen', price: 600, say: 'Núi lửa còn bốc khói, cát đen như mực. Sóng ở đây to nhất.', label: 'Bãi cát đen dưới chân núi lửa đang bốc khói, một người đang lướt trên con sóng',
    facing: 13, panel: ['#3d393c', '#77707a', '#f3ece4'], sea: { ...DEFAULTS, swell: 5, angle: 54, slope: 0.23 }, hour: 8.2, hours: [6.1, 9.5], light: sunAt, hills: lava, rocks: 'basalt', mountain: { name: 'volcano', x: 4790, z: -1020, width: 2600, height: 1150, smoke: 0.93 }, lava: 8,
    look: { ...DAY,
      uHaze: [9000, 2.2e8], uMirror: 1, uAbsorb: [0.40, 0.075, 0.050], uScatter: [0.0040, 0.0145, 0.0240], uThick: [0.34, 0.66, 0.72], uBounce: [0.07, 0.20, 0.28],
      uGround: [0.060, 0.056, 0.058, 0.095, 0.088, 0.088, 0.045, 0.050, 0.055, 0.42, 0.44, 0.48, 0.07, 0.11, 0.03, 0.16, 0.19, 0.05, 0.010, 0.032, 0.010, 0.045, 0.092, 0.022, 0.050, 0.048, 0.045],
      uStone: [0.026, 0.025, 0.026, 0.125, 0.118, 0.115],
    },
    air: { ...FAIR, uMie: 2.5e-6, uCover: -0.09, uDrift: [31000, -14000] } },

  { id: 'dem-da-quang', tune: 'nam', name: 'Đêm dạ quang', price: 900, say: 'Trăng lên, nước chạm vào đâu là sáng xanh ở đó.', label: 'Bãi biển đêm trăng, một người đang lướt trên con sóng có bọt phát sáng xanh',
    facing: 64, panel: ['#4f5a68', '#8b98a8', '#f3f8f1'], sea: { ...DEFAULTS, swell: 4, angle: 58, slope: 0.17 }, hour: 20.2, hours: [19.5, 23.5], light: moonAt, hills: forested, things: NIGHT,
    look: { ...DAY, uGlow: [0.05, 0.90, 2.7], uLamp: [8, 3.9, 1.5], uFroth: [0.25, 0.8, 1.5], uHaze: [7000, 8e7], uMirror: 1 },
    air: { ...FAIR, uCover: -0.11 } },

  { id: 'ha-long', tune: 'xuan', name: 'Vịnh Hạ Long', price: 1200, say: 'Đảo đá trong sương sớm, hòn Trống Mái, thuyền buồm nâu.', label: 'Vịnh Hạ Long buổi sớm đầy sương, một người đang lướt trên con sóng trước những đảo đá vôi',
    facing: 72, panel: YELLOW, sea: { ...DEFAULTS, swell: 3.6, angle: 60, slope: 0.09 }, hour: 6.8, hours: [6.1, 9.5], light: sunAt, hills: plain, rocks: 'karst', things: BAY,
    look: { ...DAY,
      uHaze: [2100, 5e6], uMist: [0.0021, 0.05], uMirror: 1, uAbsorb: [0.30, 0.050, 0.085], uScatter: [0.0100, 0.0330, 0.0230], uThick: [0.44, 0.80, 0.56], uBounce: [0.12, 0.31, 0.22],
    },
    air: { ...FAIR, uMie: 1.4e-5, uCover: -0.2 } },
]
