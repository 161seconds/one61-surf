// The music of a ride, made up note by note: phrases for a dan tranh that climb and drop with the board on the wave.
// Only what to play is decided here, audio.js plays it.
import { clamp, random } from './math.js'

// Ho, xu, xang, xe, cong in the modes of Vietnamese music, as parts of ho: bright, calm, sad, grave.
export const MODES = { bac: [1, 9 / 8, 4 / 3, 3 / 2, 5 / 3], xuan: [1, 9 / 8, 4 / 3, 3 / 2, 16 / 9], nam: [1, 6 / 5, 4 / 3, 3 / 2, 9 / 5], oan: [1, 5 / 4, 4 / 3, 3 / 2, 5 / 3] }
export const STRINGS = 13, PHRASE = 16               // strings, five to an octave; half beats in a phrase
// The strings are strung for Bac. How far the left hand has to press string i for another mode, in cents.
export const tuned = (mode, i) => 1200 * Math.log2(MODES[mode][i % 5] / MODES.bac[i % 5])
// Seconds from one half beat to the next.
export const pace = heat => 0.33 - 0.07 * heat

// How much each half beat matters: 9 is always heard, 0 never. A phrase has the same rhythm twice.
const RHYTHMS = [[9, 0, 5, 3, 8, 0, 6, 2], [9, 4, 6, 0, 8, 3, 0, 5], [9, 0, 4, 7, 0, 5, 8, 3], [9, 3, 0, 6, 8, 0, 5, 4], [9, 5, 7, 0, 3, 8, 0, 6]], HALF = PHRASE / 2, CLOSE = PHRASE - 2

export function createMusic(seed = 17) {
  const rnd = random(seed), any = list => list[Math.floor(rnd() * list.length)]
  let beat = 0, phrases = 0, kept = null, motif = null, centre = 5, at = 5
  const invent = () => ({ rhythm: any(RHYTHMS), steps: Array.from({ length: HALF }, () => Math.round((rnd() + rnd() - 1) * 3)), answer: any([-2, -1, 1, 2]) })
  return {
    // The next half beat. mood: { height on the face 0..1, heat 0..1, tube, air }. Gives { notes: [{ i, loud, slide, wait }], clap }, the tune first.
    next({ height, heat, tube, air }) {
      const k = beat++ % PHRASE, notes = [], loud = 0.19 + 0.05 * heat
      if (!k) { phrases++; motif = phrases % 4 === 3 && kept ? { ...kept, answer: -motif.answer } : invent(); if (phrases % 4 === 1) kept = motif }          // the third phrase of four recalls the first
      centre += ((tube ? 6 : 2 + 8.5 * clamp(height || 0, 0, 1)) - centre) * 0.3
      if (air) return { notes, clap: 0 }
      const weight = k === CLOSE ? 9 : k > CLOSE ? 0 : motif.rhythm[k % HALF]
      if (weight > (tube ? 7 : 5 - 3.5 * heat)) {
        let i = clamp(Math.round(centre) + motif.steps[k % HALF] + (k < HALF ? 0 : motif.answer), Math.max(0, at - 4), Math.min(STRINGS - 1, at + 4))
        if (k === CLOSE) i += [0, -1, 1, 2, -2].find(d => [0, 3].includes((i + d) % 5) && i + d < STRINGS)          // home to ho or xe
        notes.push({ i: at = i, loud: loud * (0.7 + 0.033 * weight), slide: rnd() < 0.35 ? 180 : 0, wait: 0 })
        if (heat > 0.5 && weight > 7 && i > 4 && !tube) notes.push({ i: i - 5, loud: loud * 0.55, slide: 0, wait: 0.018 })          // the thumb adds the octave below
      }
      if (tube && !(k % HALF)) notes.push({ i: 0, loud: loud * 0.9, slide: 0, wait: 0 })
      // A run up the strings leads into the next phrase.
      if (k > CLOSE && heat > 0.75 && !tube && phrases % 2 === 0) for (let n = 0; n < 4; n++) notes.push({ i: clamp(Math.round(centre) - 3 + n, 0, STRINGS - 1), loud: loud * (0.4 + 0.1 * n), slide: 0, wait: 0.05 * n })
      return { notes, clap: k === CLOSE ? 0.05 + 0.08 * heat : 0 }
    },
  }
}
