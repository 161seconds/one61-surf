// GPU twin of src/wave.js. Same names, same formulas: change both together (test/gpu.html compares them).
export const WAVE_GLSL = /* glsl */`
uniform sampler2D uLut;
uniform float uWaveX;
uniform vec4 uLip;        // throw speed, fall time, cave-in time, lean
uniform vec3 uBumps[3];   // amplitude, angular frequency, phase
const float SPACING = 128., LUT_STEP = .5, LUT_LAST = 511., GRAVITY = 9.81;

struct Wave { vec3 pos; float q, n, tau, k, age, H, wf, wb, steep, reach, s, crest; };

float sech2(float x) { float c = cosh(clamp(x, -20., 20.)); return 1. / (c * c); }
vec4 lutRow(int r, float s) {
  float u = clamp(s / LUT_STEP, 0., LUT_LAST), i = min(floor(u), LUT_LAST - 1.);
  vec4 v = mix(texelFetch(uLut, ivec2(int(i), r), 0), texelFetch(uLut, ivec2(int(i) + 1, r), 0), u - i);
  if (r == 0) v.x += max(0., s - LUT_LAST * LUT_STEP) * v.z / v.y;
  return v;
}
float reefBump(float x) {
  float d = 0.;
  for (int i = 0; i < 3; i++) d += uBumps[i].x * sin(uBumps[i].y * x + uBumps[i].z);
  return d;
}
Wave wave(vec2 rest) {
  Wave w;
  float s = -rest.y;
  vec4 A = lutRow(0, s);
  float psi = rest.x - uWaveX - A.x;
  w.crest = floor(psi / SPACING + .5); psi -= w.crest * SPACING;
  float q = psi * A.y, qn = clamp(q, -25., 25.);
  float sp = s + qn * A.z - reefBump(rest.x - qn * A.y);
  vec4 B = lutRow(1, sp), C = lutRow(2, sp);
  float H = B.x, wf = B.y, wb = B.z, tau = B.w, sigma = C.x, bore = C.y, reach = C.z;
  float Y = sech2(q / (q < 0. ? wb : wf));
  float k = smoothstep(uLip.z, uLip.z + .7, tau);
  float n = q + uLip.w * wf * sigma * sigma * Y * Y * Y;
  float y = H * (Y - .12 * sigma * sech2((q - 2. * wf) / (.85 * wf)));
  float tip = .3 * wf;
  float e = clamp(q < tip ? 1. + (q - tip) / (.34 * wf) : 1. - (q - tip) / (.45 * wf), 0., 1.);
  float age = (w.crest == 0. ? 1. : 0.) * clamp(tau, 0., uLip.y) * (1. - k) * (q < tip ? e : pow(e, 2.5));
  n += uLip.x * age;
  y -= .5 * GRAVITY * age * age;
  float yb = bore * (q < 0. ? sech2(q / (1.3 * wb)) : 1. - smoothstep(.4 * reach, 1.05 * reach, q));
  y = mix(y, yb, k);
  float fade = 1. - smoothstep(.7, 1., abs(psi) / (SPACING * .5)), push = (n - q) * fade;
  w.pos = vec3(rest.x + push * A.y, y * fade, rest.y + push * A.z);
  w.q = q; w.n = n; w.tau = tau; w.k = k; w.age = age; w.H = H; w.wf = wf; w.wb = wb; w.steep = sigma; w.reach = reach; w.s = sp;
  return w;
}
`
