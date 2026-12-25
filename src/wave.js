// The breaking wave, written as maths. src/shaders/wave.glsl.js is the same model for the GPU: change both together.
//
// Ground frame: x runs along the beach (direction of travel), y is up, z points at the land.
// The shoreline is z = 0, so s = -z is the distance offshore.
//
// Every crest is a fixed curve x = crestX(s) that slides along the beach at speed V. That one rule is Snell's law:
// where the reef makes the water shallow the wave slows down, and the crest bends until it faces the beach.
export const G = 9.81
export const WORLD = 1024          // the coast repeats after this many metres
export const SPACING = 128         // metres along the beach between two crests
export const LUT_SIZE = 512, LUT_STEP = 0.5, LUT_ROWS = 3
const BREAK_RATIO = 0.78           // McCowan: a wave breaks when height / depth reaches 0.78
const PERIOD = 12                  // seconds between swells offshore
export const SHELF = 1.7, DEEP = 9 // depth on the inner reef and offshore
export const REEF = 52             // distance from the shoreline to the middle of the reef ramp
const HOLD = 0.9, COLLAPSE = 0.7   // seconds the tube stays open after the lip lands, then takes to cave in
const LIP = { tip: 0.3, back: 0.34, front: 0.45, round: 2.5 }  // slice of the crest that becomes the lip, in face widths
export const BUMPS = [[2.2, 3, 0.4], [1.3, 7, 2.1], [0.7, 13, 4.4]]  // reef bumps: metres, repeats per WORLD, phase
export const DEFAULTS = { swell: 4.3, angle: 56, slope: 0.14, reefBumps: 1 }

const clamp = (x, a, b) => Math.min(b, Math.max(a, x))
const mix = (a, b, t) => a + (b - a) * t
const smooth = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x) }
const sech2 = x => { const c = Math.cosh(clamp(x, -20, 20)); return 1 / (c * c) }

export function depthAt(s, { slope }) {
  if (s <= 0) return 0
  const ramp = smooth(-0.5, 0.5, (s - REEF) * slope / (1.5 * (DEEP - SHELF)))
  return (SHELF + (DEEP - SHELF) * ramp) * (1 - Math.exp(-s / 9))
}

export function makeSwell(params = {}) {
  const sea = { ...DEFAULTS, ...params }, n = LUT_SIZE, lut = new Float32Array(LUT_ROWS * n * 4)
  const cOff = Math.sqrt(G * DEEP), V = cOff / Math.sin(sea.angle * Math.PI / 180)
  const col = () => new Float64Array(n), X = col(), sin = col(), cos = col(), h = col(), T = col(), H = col()
  for (let i = 0; i < n; i++) {
    h[i] = Math.max(depthAt(i * LUT_STEP, sea), 0.12)
    const c = Math.sqrt(G * h[i])
    sin[i] = c / V; cos[i] = Math.sqrt(1 - sin[i] ** 2)
    if (i) {
      X[i] = X[i - 1] + 0.5 * LUT_STEP * (cos[i] / sin[i] + cos[i - 1] / sin[i - 1])
      T[i] = T[i - 1] + 0.5 * LUT_STEP * (1 / (c * cos[i]) + 1 / (Math.sqrt(G * h[i - 1]) * cos[i - 1]))
    }
    // Shoaling (Green's law) piles the wave up; refraction spreads the same energy along a longer crest.
    H[i] = sea.swell * (DEEP / h[i]) ** 0.25 * Math.sqrt(Math.cos(sea.angle * Math.PI / 180) / cos[i])
  }
  let ib = n - 2
  while (ib > 1 && H[ib] < BREAK_RATIO * h[ib]) ib--
  const over = i => H[i] - BREAK_RATIO * h[i], f = over(ib) / (over(ib) - over(ib + 1))
  const at = a => mix(a[ib], a[ib + 1], f)
  const breakS = (ib + f) * LUT_STEP, breakHeight = at(H), breakDepth = at(h), Tb = at(T), sinB = at(sin), cosB = at(cos)
  const slopeB = (depthAt(breakS + 1, sea) - depthAt(breakS - 1, sea)) / 2
  // Iribarren number: reef slope against wave steepness decides between crumbling and barrelling.
  const iribarren = slopeB / Math.sqrt(breakHeight / (G * PERIOD ** 2 / (2 * Math.PI)))
  const hollow = smooth(0.3, 0.9, iribarren)
  const throwSpeed = (0.62 + 0.15 * smooth(1.05, 1.9, iribarren)) * Math.sqrt(G * breakDepth) * hollow   // a steeper reef throws the lip further
  const fall = Math.sqrt(2 * 1.01 * breakHeight / G) * hollow   // seconds until the lip reaches the water
  const cave = fall + HOLD * hollow                             // seconds until the tube starts to cave in
  const r0 = H[n - 1] / (BREAK_RATIO * h[n - 1]), width = Math.sqrt(4 * breakDepth ** 3 / (3 * breakHeight))
  for (let i = 0; i < n; i++) {
    const s = i * LUT_STEP, broken = s < breakS
    // Broken water leans forward, and stands up straight again before it reaches the beach.
    const steep = broken ? smooth(0, 16, s) : clamp((H[i] / (BREAK_RATIO * h[i]) - r0) / (1 - r0), 0, 1)
    const ws = broken ? width : Math.sqrt(4 * h[i] ** 3 / (3 * H[i]))      // width of a solitary wave
    const bore = Math.min(0.6 * breakHeight, 0.5 * h[i] + 0.35) * (1 - Math.exp(-s / 3))
    lut.set([X[i], sin[i], cos[i], h[i]], i * 4)
    lut.set([broken ? breakHeight : H[i], ws * mix(0.95, 0.5, steep), ws * mix(1, 1.15, steep), Tb - T[i]], (n + i) * 4)
    lut.set([steep, bore, 1.5 + 2.2 * bore, 0], (2 * n + i) * 4)
  }
  const type = iribarren < 0.4 ? 'spilling' : iribarren <= 2 ? 'plunging' : 'surging'
  const w = { sea, lut, V, breakS, breakHeight, breakDepth, iribarren, type, hollow, throwSpeed, fall, cave, lipQ: LIP.tip,
    lean: mix(0.5, 0.75, hollow), sinB, cosB, bumps: sea.reefBumps,
    heightAt: s => row(w, 1, s, B)[0],
    section: s => row(w, 1, s, B)[1],                              // half width of the face
    breakLine: x => breakS + reefBump(w, x),
    shape: (P, q, out) => shape(w, P, q, 1, out) }
  return w
}

const A = [0, 0, 0, 0], B = [0, 0, 0, 0], C = [0, 0, 0, 0]
function row(w, r, s, out) {
  const u = clamp(s / LUT_STEP, 0, LUT_SIZE - 1), i = Math.min(Math.floor(u), LUT_SIZE - 2), f = u - i, k = (r * LUT_SIZE + i) * 4
  for (let j = 0; j < 4; j++) out[j] = mix(w.lut[k + j], w.lut[k + 4 + j], f)
  if (r === 0) out[0] += Math.max(0, s - (LUT_SIZE - 1) * LUT_STEP) * out[2] / out[1]
  return out
}
const reefBump = (w, x) => { let d = 0; for (const [a, k, p] of BUMPS) d += a * Math.sin(2 * Math.PI * k * x / WORLD + p); return d * w.bumps }

export const crestX = (w, s) => row(w, 0, s, A)[0]
// Direction the crest faces at this distance offshore: sine and cosine of its angle to the beach.
export const crestFrame = (w, s) => { row(w, 0, s, A); return [A[1], A[2]] }

// Slice of the wave at right angles to its crest. q is where the water sat before the wave came (0 = crest, + = in front).
function shape(w, P, q, lip, out) {
  const { H, wf, wb, sigma, tau, bore, reach } = P
  const Y = sech2(q / (q < 0 ? wb : wf))
  const k = smooth(w.cave, w.cave + COLLAPSE, tau)
  let n = q + w.lean * wf * sigma * sigma * Y ** 3
  let y = H * (Y - 0.12 * sigma * sech2((q - 2 * wf) / (0.85 * wf)))
  // Lip: each drop leaves the crest at throwSpeed and falls freely, so its age alone says where it is.
  const tip = LIP.tip * wf
  const e = clamp(q < tip ? 1 + (q - tip) / (LIP.back * wf) : 1 - (q - tip) / (LIP.front * wf), 0, 1)
  const age = lip * clamp(tau, 0, w.fall) * (1 - k) * (q < tip ? e : e ** LIP.round)
  n += w.throwSpeed * age
  y -= 0.5 * G * age * age
  // Bore: what is left after the tube caves in, a rolling front of white water.
  const yb = bore * (q < 0 ? sech2(q / (1.3 * wb)) : 1 - smooth(0.4 * reach, 1.05 * reach, q))
  out.n = n; out.y = mix(y, yb, k); out.age = age; out.k = k; out.q = q
  return out
}

// In the same slice: where the face stands at height y, and where the lip's water is when it has dropped to height y.
export const LIP_Q = 0.915                                       // height of the lip's tip before it falls, as a share of the crest
export const faceAt = (w, H, wf, y) => { const k = clamp(y / H, 0.02, 1); return wf * Math.acosh(1 / Math.sqrt(k)) + w.lean * wf * k ** 3 }
export const dropTime = (H, y) => Math.sqrt(Math.max(0, 2 * (LIP_Q * H - y) / G))
export const curtainAt = (w, H, wf, y, age = w.fall) => w.lipQ * wf + w.lean * wf * LIP_Q ** 3 + w.throwSpeed * Math.min(age, dropTime(H, y))

const P = {}
function profile(w, s, x) {
  const sp = s - reefBump(w, x)
  row(w, 1, sp, B); row(w, 2, sp, C)
  P.H = B[0]; P.wf = B[1]; P.wb = B[2]; P.tau = B[3]; P.sigma = C[0]; P.bore = C[1]; P.reach = C[2]
  return P
}
export const section = (w, s, q, out) => shape(w, profile(w, s, 0), q, 1, out)

// Where the water that rests at (x0, z0) is now, with the main crest at waveX.
export function surface(w, x0, z0, waveX, out) {
  const s = -z0
  row(w, 0, s, A)
  let psi = x0 - waveX - A[0]
  const crest = Math.round(psi / SPACING); psi -= crest * SPACING
  const q = psi * A[1], qn = clamp(q, -25, 25)
  profile(w, s + qn * A[2], x0 - qn * A[1])
  shape(w, P, q, crest === 0 ? 1 : 0, out)
  const fade = 1 - smooth(0.7, 1, Math.abs(psi) / (SPACING / 2)), push = (out.n - q) * fade
  out.x = x0 + push * A[1]; out.z = z0 + push * A[2]; out.y *= fade
  out.H = P.H; out.wf = P.wf; out.tau = P.tau; out.steep = P.sigma; out.reach = P.reach
  return out
}

// Distance offshore where a crest is tau seconds past breaking (before the reef bumps move it).
export function placeAt(w, tau) {
  let a = 0, b = LUT_SIZE - 1
  while (b - a > 1) { const m = (a + b) >> 1; if (w.lut[(LUT_SIZE + m) * 4 + 3] > tau) a = m; else b = m }
  const ta = w.lut[(LUT_SIZE + a) * 4 + 3], tb = w.lut[(LUT_SIZE + b) * 4 + 3]
  return (a + clamp((ta - tau) / (ta - tb), 0, 1)) * LUT_STEP
}
export const bumpAt = reefBump

export function restAt(w, s, q, waveX) {
  row(w, 0, s, A)
  return [waveX + A[0] + q * A[1], -s + q * A[2]]
}

// Rest position of the water that is tau seconds past breaking and q metres in front of the crest: surface() backwards.
// The wave reads its table where the crest is, so walk there square to the crest, over and over until both ends agree.
export function spotAt(w, tau, q, waveX) {
  const line = placeAt(w, tau); let s = line, x = 0
  for (let i = 0; i < 8; i++) { row(w, 0, s, A); x = waveX + A[0] + q / A[1]; s = line + reefBump(w, x - q * A[1]) - q * A[2] }
  return [x, -s]
}

// Closest point of the water surface to (x, y, z), searched from the rest position (gx, gz) by Gauss-Newton.
const EPS = 0.02, S0 = {}, S1 = {}, S2 = {}
export function contact(w, x, y, z, waveX, gx, gz, out) {
  for (let i = 0; ; i++) {
    surface(w, gx, gz, waveX, S0); surface(w, gx + EPS, gz, waveX, S1); surface(w, gx, gz + EPS, waveX, S2)
    const ax = (S1.x - S0.x) / EPS, ay = (S1.y - S0.y) / EPS, az = (S1.z - S0.z) / EPS
    const bx = (S2.x - S0.x) / EPS, by = (S2.y - S0.y) / EPS, bz = (S2.z - S0.z) / EPS
    const dx = x - S0.x, dy = y - S0.y, dz = z - S0.z
    if (i === 6) {
      let nx = by * az - bz * ay, ny = bz * ax - bx * az, nz = bx * ay - by * ax
      const l = 1 / Math.hypot(nx, ny, nz); nx *= l; ny *= l; nz *= l
      Object.assign(out, S0); out.gx = gx; out.gz = gz
      out.nx = nx; out.ny = ny; out.nz = nz; out.gap = dx * nx + dy * ny + dz * nz
      return out
    }
    const aa = ax * ax + ay * ay + az * az, bb = bx * bx + by * by + bz * bz, ab = ax * bx + ay * by + az * bz
    const ra = ax * dx + ay * dy + az * dz, rb = bx * dx + by * dy + bz * dz, det = aa * bb - ab * ab
    if (det < 1e-9) continue
    gx += clamp((ra * bb - rb * ab) / det, -1, 1); gz += clamp((rb * aa - ra * ab) / det, -1, 1)
  }
}
