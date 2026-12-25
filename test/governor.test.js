import test from 'node:test'
import assert from 'node:assert/strict'
import { createGovernor } from '../src/governor.js'

// A graphics card that needs `full` ms for a frame at full size; the screen shows a new frame every 1/60 s at best.
function play(g, full, seconds, { timer = true, base = 2, spike = () => 0 } = {}) {
  let t = 0, missed = 0, frames = 0, changes = 0
  while (t < seconds) {
    const ms = base + (full - base) * g.scale ** 2 + spike(t), dt = Math.ceil(ms / 16.67) * 16.67 / 1000, was = g.scale
    g.frame(dt, timer ? ms : null); t += dt; frames++; if (dt > 0.02) missed++; if (g.scale !== was) changes++
  }
  return { missed: missed / frames, changes }
}

test('a fast card ends up at full size', () => { const g = createGovernor(); play(g, 6, 20); assert.equal(g.scale, 1) })
test('a slow card gets fewer pixels until it keeps up', () => {
  for (const timer of [true, false]) { const g = createGovernor(); play(g, 30, 25, { timer }); assert.ok(g.scale < 0.78 && g.scale >= 0.5, `${g.scale}`); assert.ok(play(g, 30, 20, { timer }).missed < 0.08) }
})
test('it settles: no swinging between two sizes', () => {
  const g = createGovernor(); play(g, 24, 30); assert.ok(play(g, 24, 30).changes <= 4)
})
test('a card that saves power by running slowly does not lose sharpness', () => {
  // Reads 15 ms per frame at any size, yet never misses the screen.
  const g = createGovernor(); for (let i = 0; i < 60 * 30; i++) g.frame(1 / 60, 15); assert.equal(g.scale, 1)
})
test('one hiccup or a hidden tab changes nothing', () => {
  const g = createGovernor(1); for (let i = 0; i < 200; i++) g.frame(1 / 60, 8); g.frame(0.12, 8); g.frame(3, 8); for (let i = 0; i < 30; i++) g.frame(1 / 60, 8); assert.equal(g.scale, 1)
})
test('when the processor is what holds things up, fewer pixels would not help', () => {
  const g = createGovernor(1); for (let i = 0; i < 600; i++) g.frame(0.034, 5); assert.equal(g.scale, 1)
})
test('it never goes below half size', () => { const g = createGovernor(); play(g, 200, 30); assert.equal(g.scale, 0.5) })

// A screen refreshing `hz` times a second. The browser skips a refresh while the card is still busy. Returns the gaps between pictures.
function show(g, hz, work, seconds) {
  const gaps = []; let busy = 0, seen = 0, drawn = 0
  for (let i = 1; i < seconds * hz; i++) {
    const t = i / hz; if (busy > t + 1e-4) continue
    const due = g.due(t - seen); seen = t; if (!due) continue
    const ms = work(g.scale, i); g.frame(t - drawn, ms); gaps.push(t - drawn); drawn = t; busy = t + ms / 1000
  }
  return gaps
}
const even = (gaps, want) => gaps.filter(d => Math.abs(d - want) > 0.0005).length / gaps.length

test('on a fast screen pictures come at an even pace, not in fits and starts', () => {
  const g = createGovernor(1), waver = (_, i) => 6.9 + 1.5 * Math.sin(i * 1.7); show(g, 144, waver, 2)
  assert.ok(even(show(g, 144, waver, 10), 2 / 144) < 0.01); assert.equal(g.scale, 1)
})
test('a strong card uses every refresh of a fast screen', () => {
  for (const hz of [120, 144, 165]) { const g = createGovernor(); show(g, hz, () => 2, 8); assert.ok(even(show(g, hz, () => 2, 5), 1 / hz) < 0.01, `${hz} Hz`) }
})
test('an ordinary screen shows a picture at every refresh', () => {
  for (const hz of [60, 75, 90, 100]) { const g = createGovernor(); show(g, hz, () => 8, 2); assert.ok(even(show(g, hz, () => 8, 5), 1 / hz) < 0.01, `${hz} Hz`) }
})
test('a card too slow for the even pace gets fewer pixels, but no fewer than needed', () => {
  const g = createGovernor(), work = s => 2 + 15 * s * s; show(g, 144, work, 25)
  assert.ok(even(show(g, 144, work, 20), 2 / 144) < 0.08); assert.ok(g.scale >= 0.75 && g.scale < 0.95, `${g.scale}`)
})
test('a card that wakes up slowly is not punished for long', () => {
  const g = createGovernor(), work = (s, i) => i < 144 * 4 ? 21 : 2 + 8 * s * s; show(g, 144, work, 24); assert.ok(g.scale >= 0.9, `${g.scale}`)
})
test('a hopeless card reaches half size within a few seconds', () => { const g = createGovernor(); show(g, 60, s => 90 * s * s, 9); assert.equal(g.scale, 0.5) })
