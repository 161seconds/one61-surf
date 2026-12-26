// All sound is made here, nothing is loaded: noise shaped into surf, wind and splashes, and plucked strings tuned like a
// dan tranh, which play what music.js makes up.
import { MODES, STRINGS, createMusic, pace, tuned } from './music.js'
import { clamp, random, smooth } from './math.js'

// The open strings: the Bac mode, over two and a half octaves from the G of a real dan tranh.
export const SCALE = Array.from({ length: STRINGS }, (_, i) => 196 * 2 ** Math.floor(i / 5) * MODES.bac[i % 5])

// Karplus-Strong: a burst of noise runs round a loop as long as one period and loses its high notes on every lap. ring: seconds until it is gone.
export function pluck(freq, seconds, rate, seed = 5, ring = clamp(3600 / freq, 5, 9)) {
  const rnd = random(seed), period = rate / freq, L = Math.floor(period - 0.5), f = period - 0.5 - L, n = Math.round(rate * seconds), y = new Float32Array(n), burst = Math.round(period)
  const keep = 10 ** (-3 * period / rate / ring), pick = Math.round(period * 0.13), noise = Array.from({ length: burst }, () => rnd() * 2 - 1)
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

// How loud each layer is, 0..1, from what the rider is doing; the shop stands too far up the beach to hear more than the surf.
export function mixFor(r, ashore = false) {
  if (ashore) return { roar: 0.2, wind: 0.08, water: 0, tube: 0, echo: 0.25 }
  const riding = r.state === 'ride', near = Math.exp(-Math.max(0, r.ahead + 2) / 11)
  return {
    roar: clamp(0.34 + 0.66 * near, 0, 1),
    wind: clamp(smooth(5, 21, r.speed) * (r.air ? 1.25 : 1) * (riding ? 1 : 0.1), 0, 1),
    water: riding && !r.air ? clamp(0.2 + 0.8 * smooth(6, 19, r.speed), 0, 1) : 0.05,
    tube: r.covered ? 1 : 0,
    echo: r.covered ? 1 : 0.25,
  }
}

const XE = 8                            // the string that is held during a jump

export function createAudio(seed = 17) {
  let ctx = null, on = true, playing = true, bus, layers, strings, held, voice, melody, plain, dry, wet, mode = 'bac', nextNote = 0, heat = 0, noise, aloft = null, jumps = 0, drum = false; const music = createMusic(seed)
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
    // Room for the strings: two seconds of fading noise. The tune passes plain, which a jump turns down, and then melody, the switch for all music.
    const ir = ctx.createBuffer(2, rate * 2, rate); for (const ch of [0, 1]) { const x = ir.getChannelData(ch); for (let i = 0; i < x.length; i++) x[i] = (rnd() * 2 - 1) * Math.exp(-i / rate * 3.2) }
    const echo = ctx.createConvolver(); echo.buffer = ir; [voice, melody, plain, dry, wet] = [3.2, playing ? 1 : 0, 1, 1, 2].map(v => { const g = ctx.createGain(); g.gain.value = v; return g }); plain.connect(melody).connect(voice); voice.connect(dry).connect(bus); voice.connect(echo).connect(wet).connect(bus)
    const wound = x => { const buf = ctx.createBuffer(1, x.length, rate); buf.copyToChannel(x, 0); return buf }
    strings = SCALE.map((f, i) => wound(pluck(f, 2.4, rate, i + 3))); held = wound(pluck(SCALE[XE], 5, rate, 40, 40))
  }

  // One string: slides into the note, then trembles, the way the left hand presses behind the bridge. The same hand finds the notes of the mode.
  function string(i, when, loud, slide = 0, { buffer = strings[i], cents = tuned(mode, i), tremble = 16, glide = 0.09, swell, to = voice } = {}) {
    const s = ctx.createBufferSource(), g = ctx.createGain(), p = ctx.createStereoPanner(), lfo = ctx.createOscillator(), depth = ctx.createGain()
    s.buffer = buffer; g.gain.value = loud; if (swell) g.gain.setTargetAtTime(loud * swell, when, 0.9); p.pan.value = (i / STRINGS - 0.5) * 0.7
    s.detune.setValueAtTime(cents - slide, when); s.detune.linearRampToValueAtTime(cents, when + glide)
    lfo.frequency.value = 5.4; depth.gain.setValueAtTime(0, when + 0.22); depth.gain.linearRampToValueAtTime(tremble, when + 0.6); lfo.connect(depth).connect(s.detune)
    s.connect(g).connect(p).connect(to); s.start(when); lfo.start(when); for (const x of [s, lfo]) x.stop(when + buffer.duration)
    return { fade(t) { g.gain.setTargetAtTime(0, t, 0.3); for (const x of [s, lfo]) x.stop(t + 1.5) } }
  }
  // Up in the air one note is held and left to tremble. The hand presses it up as the board leaves the water: from xe to ho, the next time to xe.
  const hold = () => { const [i, cents, slide] = jumps++ % 2 ? [XE, 0, 204] : [XE + 2, 498, 498]; return string(i, ctx.currentTime + 0.02, 0.2, slide, { buffer: held, cents, tremble: 32, glide: 0.3, swell: 2.6, to: melody }) }
  // The song loan, a wooden clapper under the foot, ends a phrase.
  function clap(when, loud) {
    for (const [f, part] of [[1180, 1], [2630, 0.45]]) { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = f; g.gain.setValueAtTime(loud * part, when); g.gain.exponentialRampToValueAtTime(0.0005, when + 0.07); o.connect(g).connect(melody); o.start(when); o.stop(when + 0.08) }
  }
  function sweep(from, to, loud) { const n = Math.abs(to - from), dir = Math.sign(to - from), t = ctx.currentTime + 0.03; for (let k = 0; k <= n; k++) string(from + dir * k, t + k * 0.052, loud * (0.6 + 0.4 * k / n)).fade(t + k * 0.052 + 0.35) }

  // Water thrown about: noise through a falling filter.
  function splash(loud, seconds, from, to) {
    const t = ctx.currentTime, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain()
    s.buffer = noise; f.type = 'bandpass'; f.Q.value = 0.5; f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(to, t + seconds)
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(loud, t + 0.025); g.gain.exponentialRampToValueAtTime(0.001, t + seconds)
    s.connect(f).connect(g).connect(bus); s.start(t, Math.random() * 6); s.stop(t + seconds)
  }

  // A bronze drum comes down on the water: deep tones that are no whole multiples of each other, each a little sharp when struck.
  function boom() {
    const t = ctx.currentTime
    for (const [f, loud, ring] of [[74, 0.075, 1.9], [117, 0.06, 1.5], [181, 0.045, 1.1], [263, 0.025, 0.7]]) {
      const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.setValueAtTime(f * 1.2, t); o.frequency.exponentialRampToValueAtTime(f, t + 0.09)
      g.gain.setValueAtTime(loud, t); g.gain.exponentialRampToValueAtTime(0.0005, t + ring); o.connect(g).connect(voice); o.start(t); o.stop(t + ring)
    }
  }

  // A dolphin calls: a whistle that climbs, dips and climbs again.
  function whistle(wait, high, side) {
    const t = ctx.currentTime + wait, o = ctx.createOscillator(), g = ctx.createGain(), p = ctx.createStereoPanner()
    o.frequency.setValueAtTime(2300 * high, t); for (const [at, f] of [[0.15, 4500], [0.3, 3000], [0.5, 5200]]) o.frequency.exponentialRampToValueAtTime(f * high, t + at)
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.03, t + 0.06); g.gain.setValueAtTime(0.03, t + 0.4); g.gain.linearRampToValueAtTime(0, t + 0.52); p.pan.value = side
    o.connect(g).connect(p).connect(voice); o.start(t); o.stop(t + 0.55)
  }

  const audio = {
    get on() { return on }, get context() { return ctx }, get output() { return bus },
    // Browsers only allow sound after a key press or a click.
    wake() { if (!ctx) { try { build() } catch { return } } if (ctx.state === 'suspended' && on) ctx.resume(); param(bus.gain, on ? 0.85 : 0, 0.3) },
    // What is heard, as a track for a video; null while there is nothing to hear.
    tap() { if (!ctx || !on) return null; const to = ctx.createMediaStreamDestination(); bus.connect(to); return { track: to.stream.getAudioTracks()[0], end() { bus.disconnect(to) } } },
    toggle() { on = !on; if (ctx) { if (on) ctx.resume(); param(bus.gain, on ? 0.85 : 0, 0.05) } return on },
    // The music alone. Strings that answer the rider, for a shell or a tube, are no part of it.
    get music() { return playing }, set music(v) { playing = v; if (ctx) param(melody.gain, v ? 1 : 0, 0.05) },
    sleep(hidden) { if (ctx) hidden ? ctx.suspend() : on && ctx.resume() },
    hit(e) {
      if (!ctx || !on) return
      if (e.type === 'turn') splash(0.33, 0.55, 5200, 1800)
      else if (e.type === 'jump') splash(0.23, 0.3, 2600, 5200)
      else if (e.type === 'air') { splash(0.5, 0.5, 2400, 500); if (drum) boom(); if (e.spins) sweep(3, 12, 0.2) }
      else if (e.type === 'tube') sweep(2, 11, 0.18)
      else if (e.type === 'fall') { splash(0.8, 1.9, 1800, 180); sweep(8, 1, 0.13) }
      else if (e.type === 'buy' || e.type === 'task' || e.type === 'passed') sweep(7, 11, 0.18)
      else if (e.type === 'pod') [[0, 1, -0.4], [0.34, 1.22, 0.3], [0.9, 0.9, 0.1]].forEach(call => whistle(...call))
      else if (e.type === 'splash') splash(0.08 * e.force, 0.4, 2800, 700)
      else if (e.type === 'shell') string(Math.min(STRINGS - 1, 4 + e.row), ctx.currentTime + 0.01, 0.17)      // every one of a line a string higher
    },
    // tune: the mode the place is played in.
    update(r, dt, ashore, tune = 'bac') {
      if (!ctx || !on || ctx.state !== 'running') return
      const m = mixFor(r, ashore), { roar, wind, water, tube } = layers, t = ctx.currentTime
      param(roar.g.gain, 0.3 * m.roar * (1 - 0.35 * m.tube)); param(roar.f.frequency, 420 + 700 * m.roar * (1 - 0.6 * m.tube)); param(roar.p.pan, m.tube ? 0 : -0.45)
      param(wind.g.gain, 0.15 * m.wind * (1 - 0.7 * m.tube)); param(wind.f.frequency, 500 + 1100 * m.wind)
      param(water.g.gain, 0.08 * m.water * (1 + clamp(Math.abs(r.yawRate) / 2.7, 0, 1.5)), 0.06); param(tube.g.gain, 0.42 * m.tube, 0.2); param(tube.f.frequency, 210 + 90 * smooth(0, 3, r.tubeT))
      param(wet.gain, 8 * m.echo, 0.25); param(dry.gain, 1 - 0.35 * m.tube, 0.25); mode = tune; drum = r.board?.shape.make === 'drum'
      const air = playing && !ashore && r.air && r.trick; if (air !== !!aloft) { if (air) aloft = hold(); else { aloft.fade(t); aloft = null }; param(plain.gain, air ? 0.12 : 1, 0.15) }
      heat += ((ashore ? 0.1 : clamp((r.combo - 1) / 4 + (r.covered ? 0.5 : 0) + (r.air ? 0.3 : 0), 0, 1)) - heat) * Math.min(1, dt)
      if (nextNote < t) nextNote = t + 0.1
      while (playing && nextNote < t + 0.15) {
        const { notes, clap: knock } = music.next({ height: ashore ? 0.5 : r.height, heat, tube: !!m.tube, air })
        for (const n of notes) string(n.i, nextNote + n.wait, n.loud, n.slide, { to: plain }); if (knock) clap(nextNote, knock); nextNote += pace(heat)
      }
    },
  }
  return audio
}
