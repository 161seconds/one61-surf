// The postcards of the places, drawn on a canvas that only takes notes.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { postcard } from '../src/paint.js'
import { SCENES } from '../src/scenes.js'

// A real canvas leaves out whatever has a number or a colour that is none, without a word; this one complains.
function sketch(width, height) {
  const seen = { fills: [], open: 0 }, sound = (name, values) => { for (const v of values) assert.ok(typeof v === 'number' ? Number.isFinite(v) : !/NaN|undefined/.test(String(v)), `${name}: ${values}`) }
  const context = new Proxy({ canvas: { width, height } }, {
    set(own, name, value) { sound(name, [value]); own[name] = value; return true },
    get: (own, name) => own[name] ?? ((...values) => {
      sound(name, values)
      if (name === 'save') seen.open++; else if (name === 'restore') assert.ok(seen.open-- > 0, 'more is put back than was put aside')
      if (/^(fill|stroke)/.test(name)) seen.fills.push(String(own.fillStyle))
      if (name.startsWith('create')) return { addColorStop(at, colour) { sound('addColorStop', [at, colour]); assert.ok(at >= 0 && at <= 1, `a stop at ${at}`) }, toString: () => 'gradient' }
      if (name === 'measureText') return { width: 1 }
    }),
  })
  return { width, height, getContext: () => context, seen }
}

const pictures = new Map(SCENES.map(s => { const card = sketch(268, 402); postcard(s, card); return [s.id, card.seen] }))
for (const { id, name } of SCENES) test(`${name} has a postcard of its own`, () => {
  const { fills, open } = pictures.get(id); assert.ok(fills.length > 120, `only ${fills.length} strokes of the brush`); assert.equal(open, 0)
  const mine = new Set(fills), alike = SCENES.filter(s => s.id !== id && [...new Set(pictures.get(s.id).fills)].filter(c => c !== 'gradient' && mine.has(c)).length > 0.5 * mine.size); assert.deepEqual(alike.map(s => s.id), [], 'the same colours as another one')
})
