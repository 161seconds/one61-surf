import assert from 'node:assert/strict'
import { test } from 'node:test'
import { BOARDS } from '../src/gear.js'
import { deckSheet, portrait } from '../src/paint.js'

// A canvas that only takes notes. A real one leaves out whatever has a number or a colour that is none, without a word; this one complains.
function sketch(width = 0, height = 0) {
  const seen = { marks: 0, open: 0 }, sound = (name, values) => { for (const v of values) assert.ok(typeof v === 'number' ? Number.isFinite(v) : !/NaN|undefined/.test(String(v)), `${name}: ${values}`) }
  const context = new Proxy({}, {
    set(own, name, value) { sound(name, [value]); own[name] = value; return true },
    get: (own, name) => own[name] ?? ((...values) => {
      sound(name, values)
      if (name === 'save') seen.open++; else if (name === 'restore') assert.ok(seen.open-- > 0, 'more is put back than was put aside')
      if (/^(fill|stroke)/.test(name)) seen.marks++
      if (name.startsWith('create')) return { addColorStop(at, colour) { sound('addColorStop', [at, colour]); assert.ok(at >= 0 && at <= 1, `a stop at ${at}`) } }
    }),
  })
  return { width, height, getContext: () => context, seen }
}

for (const board of BOARDS) test(`${board.name} is painted above and below, and for the shelf`, () => {
  const sheet = deckSheet(board, sketch()), picture = sketch(124, 544); portrait(board, picture, 1.36)
  for (const { seen } of [sheet, picture]) { assert.ok(seen.marks > 5, `only ${seen.marks} marks`); assert.equal(seen.open, 0) }
  assert.ok(sheet.seen.marks > picture.seen.marks, 'the underside is left bare')
})
