// All sound is made here, nothing is loaded: noise shaped into surf, wind and splashes, and plucked strings tuned like a
// dan tranh that play more as the ride gets better.
import { clamp, random, smooth } from './math.js'

// Ho, xu, xang, xe, cong: the five notes of the Bac mode, over two and a half octaves from G.
export const SCALE = [0, 1, 2].flatMap(o => [1, 9 / 8, 4 / 3, 3 / 2, 5 / 3].map(k => 146.83 * 2 ** o * k)).slice(0, 13)

// Karplus-Strong: a burst of noise runs round a loop as long as one period and loses its high notes on every lap.
export function pluck(freq, seconds, rate, seed = 5) {
  const rnd = random(seed), period = rate / freq, L = Math.floor(period - 0.5), f = period - 0.5 - L, n = Math.round(rate * seconds), y = new Float32Array(n), burst = Math.round(period)
  const keep = 10 ** (-3 * period / rate / clamp(620 / freq, 1.1, 2.6)), pick = Math.round(period * 0.13), noise = Array.from({ length: burst }, () => rnd() * 2 - 1)
  const at = i => i >= 0 ? y[i] : 0
  let top = 0
  for (let i = 0; i < n; i++) {
    const x = i < burst ? noise[i] - (i >= pick ? noise[i - pick] : 0) : 0            // plucked close to the bridge: bright and thin
    y[i] = x * 0.5 + keep * (0.5 * (1 - f) * at(i - L) + 0.5 * at(i - L - 1) + 0.5 * f * at(i - L - 2))
    top = Math.max(top, Math.abs(y[i]))
  }
  for (let i = 0; i < n; i++) y[i] *= 0.9 / top * Math.min(1, (n - 1 - i) / (rate * 0.08))
  return y
}

// Wanders up and down the scale, one step per half beat; null is a rest.
export function createTune(seed) {
  const rnd = random(seed); let at = 5, beat = 0, quiet = false
  return { next(heat) {
    if (beat++ % 8 === 0) quiet = rnd() > 0.55 + 0.4 * heat
    const strong = beat % 4 === 1
    if (quiet || rnd() > (strong ? 0.62 : 0.3) + 0.3 * heat) return null
    const step = Math.round((rnd() + rnd() + rnd() - 1.5) * 3.4 + (5.5 - at) * 0.12)
    return at = clamp(at + (step || (rnd() < 0.5 ? -1 : 1)), 0, SCALE.length - 1)
  } }
}

// How loud each layer is, 0..1, from what the rider is doing; the shop stands too far up the beach to hear more than the surf.
export function mixFor(r, ashore = false) {
  if (ashore) return { roar: 0.2, wind: 0.08, water: 0, tube: 0 }
  const riding = r.state === 'ride', near = Math.exp(-Math.max(0, r.ahead + 2) / 11)
  return {
    roar: clamp(0.34 + 0.66 * near, 0, 1),
    wind: clamp(smooth(5, 21, r.speed) * (r.air ? 1.25 : 1) * (riding ? 1 : 0.1), 0, 1),
    water: riding && !r.air ? clamp(0.2 + 0.8 * smooth(6, 19, r.speed), 0, 1) : 0.05,
    tube: r.covered ? 1 : 0,
  }
}

export function createAudio() {
  let ctx = null, on = true, bus, layers, strings, echo, tune = createTune(17), nextNote = 0, heat = 0, noise
  const param = (p, v, tau = 0.12) => p.setTargetAtTime(v, ctx.currentTime, tau)

  function build() {
    ctx = new AudioContext(); const rate = ctx.sampleRate, rnd = random(99)
    const out = ctx.createDynamicsCompressor(); out.threshold.value = -16; out.ratio.value = 5; out.connect(ctx.destination)
    bus = ctx.createGain(); bus.gain.value = 0; bus.connect(out)
    // Eight seconds of pink-ish noise, joined end to start without a click.
    const n = rate * 8, seam = rate / 2, raw = new Float32Array(n + seam); let a = 0, b = 0, c = 0
    for (let i = 0; i < raw.length; i++) { const w = rnd() * 2 - 1; a = 0.997 * a + 0.03 * w; b = 0.96 * b + 0.08 * w; c = 0.7 * c + 0.2 * w; raw[i] = a + b + c + 0.05 * w }
    noise = ctx.createBuffer(1, n, rate); const d = noise.getChannelData(0)
    for (let i = 0; i < n; i++) d[i] = i < seam ? raw[i] * Math.sqrt(i / seam) + raw[n + i] * Math.sqrt(1 - i / seam) : raw[i]
    const layer = (type, freq, q, side, speed) => {
      const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), p = ctx.createStereoPanner()
      s.buffer = noise; s.loop = true; s.playbackRate.value = speed; f.type = type; f.frequency.value = freq; f.Q.value = q; g.gain.value = 0; p.pan.value = side
      s.connect(f).connect(g).connect(p).connect(bus); s.start(0, rnd() * 7); return { f, g, p }
    }
    layers = { roar: layer('lowpass', 520, 0.4, -0.45, 0.8), wind: layer('bandpass', 900, 0.5, 0.25, 1.3), water: layer('highpass', 2300, 0.4, 0, 1), tube: layer('bandpass', 260, 2.6, -0.1, 0.7) }
    // Room for the strings: two seconds of fading noise.
    const ir = ctx.createBuffer(2, rate * 2, rate); for (const ch of [0, 1]) { const x = ir.getChannelData(ch); for (let i = 0; i < x.length; i++) x[i] = (rnd() * 2 - 1) * Math.exp(-i / rate * 3.2) }
    echo = ctx.createConvolver(); echo.buffer = ir; const wet = ctx.createGain(); wet.gain.value = 0.32; echo.connect(wet).connect(bus)
    strings = SCALE.map((f, i) => { const x = pluck(f, 2.4, rate, i + 3), buf = ctx.createBuffer(1, x.length, rate); buf.copyToChannel(x, 0); return buf })
  }

  // One string: slides into the note, then trembles, the way the left hand presses behind the bridge.
  function string(i, when, loud, slide = 0) {
    const s = ctx.createBufferSource(), g = ctx.createGain(), p = ctx.createStereoPanner(), lfo = ctx.createOscillator(), depth = ctx.createGain()
    s.buffer = strings[i]; g.gain.value = loud; p.pan.value = (i / SCALE.length - 0.5) * 0.7
    s.detune.setValueAtTime(-slide, when); s.detune.linearRampToValueAtTime(0, when + 0.09)
    lfo.frequency.value = 5.4; depth.gain.setValueAtTime(0, when + 0.22); depth.gain.linearRampToValueAtTime(16, when + 0.6); lfo.connect(depth).connect(s.detune)
    s.connect(g).connect(p); p.connect(bus); p.connect(echo); s.start(when); lfo.start(when); s.stop(when + 2.4); lfo.stop(when + 2.4)
  }
  function sweep(from, to, loud) { const n = Math.abs(to - from), dir = Math.sign(to - from), t = ctx.currentTime + 0.03; for (let k = 0; k <= n; k++) string(from + dir * k, t + k * 0.052, loud * (0.6 + 0.4 * k / n)) }

  // Water thrown about: noise through a falling filter.
  function splash(loud, seconds, from, to) {
    const t = ctx.currentTime, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain()
    s.buffer = noise; f.type = 'bandpass'; f.Q.value = 0.5; f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(to, t + seconds)
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(loud, t + 0.025); g.gain.exponentialRampToValueAtTime(0.001, t + seconds)
    s.connect(f).connect(g).connect(bus); s.start(t, Math.random() * 6); s.stop(t + seconds)
  }

  const audio = {
    get on() { return on }, get context() { return ctx }, get output() { return bus },
    // Browsers only allow sound after a key press or a click.
    wake() { if (!ctx) { try { build() } catch { return } } if (ctx.state === 'suspended' && on) ctx.resume(); param(bus.gain, on ? 0.85 : 0, 0.3) },
    toggle() { on = !on; if (ctx) { if (on) ctx.resume(); param(bus.gain, on ? 0.85 : 0, 0.05) } return on },
    sleep(hidden) { if (ctx) hidden ? ctx.suspend() : on && ctx.resume() },
    hit(e) {
      if (!ctx || !on) return
      if (e.type === 'turn') splash(0.5, 0.55, 5200, 1800)
      else if (e.type === 'jump') splash(0.35, 0.3, 2600, 5200)
      else if (e.type === 'air') { splash(0.75, 0.5, 2400, 500); if (e.spins) sweep(3, 12, 0.3) }
      else if (e.type === 'tube') sweep(2, 11, 0.26)
      else if (e.type === 'fall') { splash(1.2, 1.9, 1800, 180); sweep(8, 1, 0.16) }
      else if (e.type === 'buy') sweep(7, 11, 0.24)
    },
    update(r, dt, ashore) {
      if (!ctx || !on || ctx.state !== 'running') return
      const m = mixFor(r, ashore), { roar, wind, water, tube } = layers, t = ctx.currentTime
      param(roar.g.gain, 0.62 * m.roar * (1 - 0.35 * m.tube)); param(roar.f.frequency, 420 + 700 * m.roar * (1 - 0.6 * m.tube)); param(roar.p.pan, m.tube ? 0 : -0.45)
      param(wind.g.gain, 0.34 * m.wind * (1 - 0.7 * m.tube)); param(wind.f.frequency, 500 + 1100 * m.wind)
      param(water.g.gain, 0.16 * m.water * (1 + clamp(Math.abs(r.yawRate) / 2.7, 0, 1.5)), 0.06); param(tube.g.gain, 1.3 * m.tube, 0.2); param(tube.f.frequency, 210 + 90 * smooth(0, 3, r.tubeT))
      heat += (clamp((r.combo - 1) / 4 + (r.covered ? 0.5 : 0) + (r.air ? 0.3 : 0), 0, 1) - heat) * Math.min(1, dt)
      if (nextNote < t) nextNote = t + 0.1
      while (nextNote < t + 0.15) { const i = tune.next(heat); if (i !== null) string(i, nextNote, 0.15 + 0.06 * heat, Math.random() < 0.35 ? 180 : 0); nextNote += 0.3 }
    },
  }
  return audio
}
