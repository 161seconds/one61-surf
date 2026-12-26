// The sea: one grid that follows the crest, so the lip gets centimetre detail and the horizon still fits in the same mesh.
import { BUMPS, LUT_ROWS, LUT_SIZE, WORLD } from './wave.js'
import { FULLSCREEN, Program, fullscreen, mesh, target, texture } from './gl.js'
import { BAY_GLSL, LINES_GLSL, NOISE_GLSL, SHADOW_GLSL, SKY_GLSL } from './shaders/common.glsl.js'
import { WAVE_GLSL } from './shaders/wave.glsl.js'
import { OCEAN_GLSL } from './ocean.js'

const ROWS = 208

// Columns are offsets from the crest in metres along the beach: 7 cm apart where the lip forms, hundreds at the horizon.
function columns() {
  const c = []
  for (let x = -1.6; x < 5.2; x += 0.075) c.push(x)
  for (let x = 5.2, d = 0.1; x < 24000; x += d, d *= x < 26 ? 1.04 : x < 420 ? 1.03 : 1.35) c.push(x)
  for (let x = -1.7, d = 0.1; x > -24000; x -= d, d *= x > -26 ? 1.06 : x > -420 ? 1.03 : 1.35) c.unshift(x)
  return c
}

function grid(gl) {
  const cols = columns(), n = cols.length, a = new Float32Array(n * (ROWS + 1) * 3), idx = new Uint32Array((n - 1) * ROWS * 6)
  for (let j = 0, k = 0; j <= ROWS; j++) for (let i = 0; i < n; i++) {
    a[k++] = cols[i]; a[k++] = j / ROWS * 2 - 1; a[k++] = i ? cols[i] - cols[i - 1] : cols[1] - cols[0]
  }
  // Nearest first: the camera stays close to the middle row. What the water itself hides is then never shaded.
  let k = 0
  for (let m = 0; m < ROWS; m++) {
    const j = ROWS / 2 + (m % 2 ? -(m + 1) / 2 : m / 2)
    for (let i = 0; i < n - 1; i++) { const p = j * n + i, q = p + n; idx.set([p, p + 1, q, q, p + 1, q + 1], k); k += 6 }
  }
  return mesh(gl, { grid: [0, 3, a] }, idx)
}

const VERTEX = () => NOISE_GLSL + BAY_GLSL + WAVE_GLSL + OCEAN_GLSL + SKY_GLSL + GLOW_GLSL + /* glsl */`
layout(location=0) in vec3 aGrid;
uniform mat4 uViewProj; uniform float uCenter, uTime, uSpeed; uniform vec2 uRider; uniform sampler2D uNoise;
centroid out vec3 vPos, vNormal, vTx, vTz, vSun; centroid out vec2 vRest; centroid out vec4 vA, vB, vC;

// Heaps of foam 2.2 m, 80 cm and 33 cm across. Each size stays away where the vertices, gap metres apart, are too few to carry it.
float heap(vec2 p, float size, vec2 drift, float gap) {
  p = p / size + drift; p = floor(p) + smoothstep(0., 1., fract(p));      // rounds the noise off: plain filtering makes pyramids
  return mix(abs(textureLod(uNoise, (p + .5) / 256., 0.).r - .5), .22, smoothstep(.42, 1., gap / size));
}
float lump(vec2 p, float t, float gap) { return heap(p, 2.2, t * vec2(.9, .3), gap) * .7 + heap(p, .8, t * vec2(2.8, 1.), gap) + heap(p + 31., .33, t * vec2(-4.4, -2.3), gap) * .5; }
vec3 place(vec2 rest, float gap, out Wave w, out float rise) {
  w = wave(rest); rise = 1.;
  vec3 p = w.pos;
  if (w.k > 0.) {   // churning white water
    float body = w.k * smoothstep(-9., -1., w.q) * (1. - smoothstep(w.reach * .8, w.reach * 1.25, w.q));
    rise = lump(rest, uTime * 7., gap); p.y += body * w.H * .22 * (rise - .2); rise = mix(1., smoothstep(.02, .34, rise), w.k);
  }
  return p;
}
void main() {
  float t = aGrid.y, a = -min(t, 0.), b = max(t, 0.);
  float s = uCenter - (uCenter + 9.) * (.2 * a + .8 * a * a * (3. - 2. * a)) + 26. * b + 90. * b * b * b + 22000. * pow(b, 26.);
  float ds = (t < 0. ? (uCenter + 9.) * (.2 + 4.8 * a * (1. - a)) : 26. + 270. * b * b + 572000. * pow(b, 25.)) * ${(2 / ROWS).toFixed(6)};
  vec4 A = lutRow(0, s);
  vec2 rest = vec2(uWaveX + A.x + aGrid.x, -s);
  Wave w, w1, w2; const float E = .03;
  float gap = max(abs(aGrid.z), ds), rise, r1; vec3 p = place(rest, gap, w, rise), px = place(rest + vec2(E, 0.), gap, w1, r1), pz = place(rest + vec2(0., E), gap, w2, r1);
  vTx = (px - p) / E; vTz = (pz - p) / E; vNormal = mix(vec3(0., 1., 0.), cross(vTz, vTx), smoothstep(0., 2., s));      // the last ripple is narrower than the mesh, so its light would jump

  // Wind chop, quieter on the clean face and near the beach. Vertices only carry waves they are dense enough to show.
  float face = w.crest == 0. ? exp(-w.q * w.q / 60.) : 0.;
  float calm = mix(1., .35, face) * smoothstep(0., 2.5, A.w) * smoothstep(.2, 2.6, distance(rest, uRider));
  vec3 chop = vec3(0.);
  for (int i = 0; i < 2; i++) chop += textureLod(uChop, vec3(rest * PATCH[i], i), max(0., log2(gap * PATCH[i] * 128.))).xyz;
  p += chop * calm * (1. - w.k);
  // The last ripple breathes up and down the sand.
  p.y += (.1 + .12 * sin(uTime * .55 + rest.x * .018408) + .05 * sin(uTime * .9 - rest.x * .049087)) * (1. - smoothstep(0., 9., s));

  float psi = rest.x - uWaveX - A.x;
  float since = (psi < 0. ? -psi : SPACING - mod(psi, SPACING)) / uSpeed;     // seconds since a crest passed here
  float own = lutRow(1, s - reefBump(rest.x)).w;                               // was it broken when it did?
  float off = abs(psi - w.crest * SPACING) / (SPACING * .5), cell = 1. - smoothstep(.6, .8, off);   // keeps one wave's foam out of the next
  p = bay(p); vPos = p; vRest = rest; vSun = sunThrough(p);
  vA = vec4(w.q, mix(w.tau, -2., smoothstep(.45, .6, off)), w.k * cell, w.age); vB = vec4(w.H, w.steep * cell, w.reach, w.wb);
  vC = vec4(since, own, calm, rise);
  gl_Position = uViewProj * vec4(p, 1.);
}`

// Sunlight reaching a point has often come through the wave first; the water keeps the red and lets green and blue pass.
export const GLOW_GLSL = /* glsl */`
uniform vec3 uAbsorb, uScatter;
float acosh1(float x) { return log(x + sqrt(max(x * x - 1., 0.))); }
vec3 sunThrough(vec3 p) {
  float s = -p.z; vec4 A = lutRow(0, s);
  float psi = p.x - uWaveX - A.x;
  if (abs(psi) > SPACING * .5) return vec3(1.);
  float q = psi * A.y, qn = clamp(q, -25., 25.);
  vec4 B = lutRow(1, s + qn * A.z - reefBump(p.x - qn * A.y));
  float back = -dot(uSunDir.xz, A.yz);                       // how far the sun stands behind the crest
  if (back < .02) return vec3(1.);
  float yc = p.y + max(q, 0.) / back * uSunDir.y, H = B.x;    // height of the ray as it crosses the crest line
  float reachIn = acosh1(inversesqrt(clamp(yc / H, .02, 1.)));
  float way = min((B.y + B.z) * reachIn / back, max(H - p.y, 0.) / max(uSunDir.y, .05)) * clamp(.5 + .5 * q / (.2 + (q < 0. ? B.z : B.y) * reachIn), 0., 1.);
  vec3 T = mix(exp(-(uAbsorb + uScatter) * way), vec3(1.), smoothstep(.94, 1.1, yc / H));
  return mix(T, vec3(1.), .8 * smoothstep(uLip.z, uLip.z + .7, B.w));      // broken water is low and full of air
}
`

const FRAGMENT = NOISE_GLSL + WAVE_GLSL + OCEAN_GLSL + SKY_GLSL + SHADOW_GLSL + GLOW_GLSL + LINES_GLSL + /* glsl */`
centroid in vec3 vPos, vNormal, vTx, vTz, vSun; centroid in vec2 vRest; centroid in vec4 vA, vB, vC;
out vec4 color;
uniform sampler2D uScene, uSceneDepth, uFoam, uWake, uNoise; uniform vec3 uCam; uniform vec2 uTexel, uClip; uniform vec4 uWakeBox, uFlow; uniform float uTime, uPixel; uniform vec2 uRider; uniform vec3 uBoard, uAlong, uSkirt, uThick, uGrid; uniform mat4 uViewProj; uniform float uMirror;
float linear(float d) { return 2. * uClip.x * uClip.y / (uClip.y + uClip.x - (d * 2. - 1.) * (uClip.y - uClip.x)); }
void main() {
  // The solid world was drawn first, into its own picture, so the water can look through it.
  vec2 uv = gl_FragCoord.xy * uTexel; float solid = textureLod(uSceneDepth, uv, 0.).r;
  float here = linear(gl_FragCoord.z), q = vA.x, tau = vA.y, k = vA.z, age = vA.w, H = vB.x;
  vec3 toCam = uCam - vPos; float dist = length(toCam); vec3 V = toCam / dist;

  // Surface detail.
  vec4 s0 = texture(uSlope, vec3(vRest * PATCH.x, 0.)), s1 = texture(uSlope, vec3(vRest * PATCH.y, 1.)), s2 = texture(uSlope, vec3(vRest * PATCH.z, 2.));
  float face = smoothstep(.15, 1., vB.y) * smoothstep(-3., 1., q) * (1. - smoothstep(3., 9., q)), fine = mix(vC.z, max(vC.z, .6), face);
  vec2 slope = (s0.xy + s1.xy) * vC.z + s2.xy * .8 * fine;
  float lost = max(0., s0.z + s1.z + s2.z * .64 - dot(s0.xy, s0.xy) - dot(s1.xy, s1.xy) - dot(s2.xy, s2.xy) * .64) * vC.z * vC.z;
  vec3 tx = normalize(vTx), tz = normalize(vTz), N = normalize(vNormal);
  N = normalize(N - tx * slope.x - tz * slope.y);

  // Foam: how much of it is left at this spot, then which bubbles that leaves standing.
  float landed = smoothstep(uLip.y * .75, max(uLip.y * 1.15, .7), tau), beach = smoothstep(12., 0., -vRest.y);
  float trail = smoothstep(-.1, 1.1, vC.y) * exp(-vC.x / 5.) * (1. - smoothstep(-3.5, 0., q) * (1. - smoothstep(4., 9., q)));      // left behind the crest, not on it
  float churn = k * smoothstep(-10., -2., q) * (1. - smoothstep(vB.z * .85, vB.z * 1.35, q));
  float drop = uLip.x * uLip.y + 1.9;
  float splash = landed * (1. - k) * smoothstep(drop - 1.6, drop + .3, q) * (1. - smoothstep(drop + 1., drop + 3.4, q));
  float tipness = age / max(uLip.y, .01), curl = smoothstep(.3, 1., tipness);
  float wf = vB.w * mix(.95, .5, vB.y) / mix(1., 1.15, vB.y);                   // half width of the face
  float feather = smoothstep(.72, 1., vB.y) * smoothstep(-2.6, -.2, q) * (1. - smoothstep(.0, 1.2, q)) * .55;
  feather = max(feather, smoothstep(.02, .3, tau) * (1. - k) * smoothstep(.14, .02, abs(q - .3 * wf) / wf));          // the edge of the lip breaks into spray
  float amount = max(max(trail * .85, churn * 1.15), max(splash, feather));
  vec2 inBox = (vRest - uWakeBox.xy) / uWakeBox.z; vec2 wake = vec2(0.);
  if (max(abs(inBox.x), abs(inBox.y)) < .48) wake = texture(uWake, vRest / uWakeBox.z).rg;
  // Streaks of tiny bubbles, drawn out up the face as the wave pulls the water over itself.
  float streak = 0., veil = 0., px = dist * uPixel / max(dot(V, normalize(vNormal)), .25);          // metres one pixel covers here
  if (face > .02 || curl > 0.) {
    vec2 grain = vec2(dot(vRest, uFlow.xy), dot(vRest, uFlow.zw)); float lod = log2(px * 18.);
    streak = textureLod(uNoise, grain, lod).r * .5 + textureLod(uNoise, grain * vec2(2., 3.) + .37, lod + 1.).g * .3 + textureLod(uNoise, grain * vec2(5., 4.) + .71, lod + 2.3).b * .2;
    veil = curl * smoothstep(.4, .72, streak + .16 * tipness);                                   // the falling sheet tears into strands
    streak = smoothstep(.5, .85, streak + .1 * vB.y) * face * (.3 + 1.1 * smoothstep(.35, .7, textureLod(uNoise, grain * vec2(.21, .5), lod - 1.).a));
  }
  amount = max(amount, smoothstep(.55, .2, s0.w) * .5 * vC.z);
  float drift = uTime * .02;
  vec4 f0 = texture(uFoam, vRest * ${114 / 1024} + drift * .3), f1 = texture(uFoam, vRest * ${394 / 1024} - drift);
  float bubbles = f0.r * .68 + f1.r * .32;
  float mask = smoothstep(1. - amount, 1.22 - amount * .75, bubbles) * smoothstep(0., .08, amount);
  mask = max(mask, smoothstep(.75, 1.05, amount) * (.75 + .25 * f1.g));
  mask = max(mask, max(min(streak * .24, .34), veil * .8));
  if (wake.r > .01) mask = max(mask, smoothstep(1. - wake.r, 1.3 - wake.r * .85, f1.r * .6 + f1.g * .25 + f0.r * .3) * smoothstep(0., .12, wake.r));   // the board's trail: finer bubbles, gone sooner
  // Where the board lies in the water: a skirt of foam along its rails, thickest at the tail, and less light below it.
  vec3 toBoard = vPos - uBoard; float along = dot(toBoard, uAlong), hull = 9.;
  if (abs(along) < 3.) hull = length(vec2(max(abs(along) - uSkirt.x, 0.) * uSkirt.y, length(toBoard - uAlong * along) * uSkirt.z));      // round for a basket boat (board.js)
  float skirt = smoothstep(1.75, .85, hull) * mix(.62, 1., smoothstep(.7, -.7, along));
  if (skirt > 0.) mask = max(mask, smoothstep(1. - skirt, 1.35 - skirt * .8, f1.r * .55 + f1.b * .2 + f0.g * .4));

  vec2 bend = (N - normalize(vNormal)).xz * .05 + N.xz * .012; bend *= clamp(6. / dist, 0., 1.);
  bend *= clamp((linear(solid) - here) * .8, 0., 1.);
  float d1 = linear(textureLod(uSceneDepth, uv + bend, 0.).r) - here;
  if (d1 < 0.) { bend = vec2(0.); d1 = linear(solid) - here; }
  float ray = dist / here;                                       // view depth to distance along the ray
  float body = vB.w * acosh1(inversesqrt(clamp(vPos.y / H, .03, 1.))) + max(q, 0.);
  float inWave = q > -12. && abs(vRest.x - uWaveX) < 400. ? 1. : 0.;
  // The lip is a sheet that thins as it falls. Its outside is the part that left the crest behind the tip.
  float thrown = age / max(uLip.y, .01), sheet = smoothstep(0., .35, thrown); bool outside = age > .02 && q < .3 * wf;
  float level = 1. - smoothstep(.06, .34, V.y);                    // looking along the water, a ray leaves through the back of the wave; looking down, it hits the bottom
  float path = min(max(d1, 0.) * ray, mix(1e3, body * 1.2 + .1, level * smoothstep(.1, .5, vPos.y)));
  if (age > .0) path = mix(path, min(path, (outside ? .6 + 1.4 * thrown : .05 + 4. * pow(1. - min(thrown, 1.), 2.)) / max(abs(dot(V, normalize(vNormal))), .3)), sheet);
  vec3 ext = uAbsorb + uScatter, clear = exp(-ext * path);
  vec3 behind = textureLod(uScene, uv + bend, 0.).rgb;
  // A thick wave blurs what stands behind it into a glow.
  float thick = smoothstep(.2, 1.3, path) * smoothstep(.2, .9, vPos.y) * inWave * step(q, 12.) * level;
  if (thick > .004) behind = mix(behind, skyAt(normalize(vec3(-V.x, .22, -V.z)), 5.5) * uThick, thick);

  float off = distance(vRest, uRider), shadow = off < 3.4 ? mix(riderShadow(vPos), 1., smoothstep(.4, 3.4, off)) : 1.; vec3 through = vSun, T = through * mix(.45, 1., shadow), up = skyAt(vec3(.2, .8, .2), 6.);
  float mu = dot(-V, uSunDir), phase = .32 + 1.5 * pow(max(mu, 0.), 5.) + .25 * mu * mu;
  vec3 lit = uScatter / ext * (up * mix(1.45, .85, face) + uSunColor * through * mix(.86, 1., shadow) * phase * (.125 + .12 * smoothstep(.1, 1., vPos.y / H)));
  // Inside the tube the roof hides most of the sky.
  float inside = outside ? 0. : landed * (1. - k) * smoothstep(-.5, 1., q) * (1. - smoothstep(drop - .8, drop + .4, q));
  inside = max(inside, smoothstep(.1, .5, tipness) * smoothstep(.1, -.1, normalize(vNormal).y));
  lit *= mix(1., .62, inside) * (1. - .42 * smoothstep(2.6, .5, hull));
  vec3 seen = behind;
  if (outside) behind = lit * .75;                                  // through the lip one sees the hollow wall, not the sky
  else if (age > .02) {                                             // from inside, the sea beyond the curtain, not the bare sand
    float down = max(V.y, .003), far = max(vPos.y, 0.) / down, under = smoothstep(.3, -.5, vPos.y - V.y * d1 * ray); vec2 p = vRest - V.xz * far;
    float lod = max(0., log2(far * uPixel / down * 4.)); vec2 r = textureLod(uSlope, vec3(p * PATCH.y, 1.), lod).xy + textureLod(uSlope, vec3(p * PATCH.z, 2.), max(0., lod - 2.)).xy;
    vec3 n = normalize(vec3(-r.x, 1., -r.y)), m = reflect(-V, n); float f = .02 + .98 * pow(1. - max(dot(n, V), .02), 5.);
    behind = mix(behind, mix(lit * mix(.95, .6, exp(-far * .05)), skyAt(normalize(vec3(m.x, abs(m.y) + .05, m.z)), 3.), f), under);
    behind = mix(lit * .8, behind, smoothstep(-.35, .75, -V.z));       // looking in from the front, the wall of the wave stands behind the lip
  }
  behind = mix(seen, behind, sheet);
  vec3 water = behind * clear + lit * (1. - clear);

  // Mirror of the sky.
  float nv = max(dot(N, V), .02), rough = clamp(sqrt(lost * .5 + .0012), .03, .6);
  float F = .02 + .98 * pow(1. - nv, 5.) / (1. + 3.5 * rough);
  vec3 R = reflect(-V, N);
  vec3 mirror = skyAt(normalize(vec3(R.x, abs(R.y) + rough * .12, R.z)), 1. + rough * 9.);
  if (uMirror > 0. && here > 20.) {        // islands stand upside down in the water: look where the ray leaves the picture, and take what is there if it lies behind this spot
    vec4 at = uViewProj * vec4(vPos + normalize(vec3(R.x, abs(R.y) + rough * .12, R.z)) * 500., 1.); vec2 to = at.xy / at.w * .5 + .5, edge = smoothstep(vec2(0.), vec2(.06), to) * smoothstep(vec2(1.), vec2(.94), to); edge.x *= smoothstep(20., 60., here);
    if (at.w > 0. && edge.x * edge.y > 0.) { float d = textureLod(uSceneDepth, to, 0.).r; if (d < 1. && linear(d) > here) mirror = mix(mirror, textureLod(uScene, to, 0.).rgb, edge.x * edge.y * uMirror); }
  }
  mirror = mix(lit * .8, mirror, smoothstep(-.35, .08, R.y));
  mirror *= mix(1., .3, inside);
  vec3 h = normalize(V + uSunDir); float nh = max(dot(N, h), 0.), a2 = rough * rough * rough * rough + 2e-5, dd = nh * nh * (a2 - 1.) + 1.;
  float spec = min(a2 / (PI * dd * dd), 900.) * .25 * max(dot(N, uSunDir), 0.) / max(nv * .5 + .2, .1) * (.02 + .98 * pow(1. - max(dot(V, h), 0.), 5.));
  vec3 c = mix(water, mirror, F) + uSunColor * spec * T * T * (1. - inside);

  // Foam is lit like a rough white cloud.
  vec2 dent = slope * 1.5;
  if (churn > .02) {        // heaps of bubbles, read as a height map
    vec2 at0 = vRest * .27 + drift, at1 = vRest * .74 - drift; const vec2 E = vec2(.006, 0.); float h0 = texture(uFoam, at0).a, h1 = texture(uFoam, at1).a;
    dent += churn * (vec2(texture(uFoam, at0 + E.xy).a - h0, texture(uFoam, at0 + E.yx).a - h0) * 7. + vec2(texture(uFoam, at1 + E.xy).a - h1, texture(uFoam, at1 + E.yx).a - h1) * 4.);
  }
  vec3 nf = normalize(normalize(vNormal) - tx * dent.x - tz * dent.y + vec3(f1.a - .5, .3, f0.a - .5) * .36);
  float deep = mix(1., .5 + .5 * vC.w, churn);                          // little light gets between the heaps
  float wrap = max(0., dot(nf, uSunDir) * .7 + .3);
  vec3 foam = (up * (.75 + .5 * nf.y) + uSunColor * T * (wrap * .3 + .05 + .12 * pow(max(mu, 0.), 3.))) * vec3(.93, .95, .95) * (.62 + .38 * bubbles) * mix(vec3(.66, .84, .84), vec3(1.), deep) * mix(vec3(1.), vec3(.46, .68, .66), inside);
  c = mix(c, foam, clamp(mask, 0., 1.) * .96);
  if (uGlow.z > 0.) {   // plankton flares up where the water is torn and dies away behind it
    float torn = max(max(churn, splash), max(feather * 1.4, veil)), stir = max(max(torn, trail * trail), max(wake.r * wake.r * 1.3, skirt));
    float rise = face * smoothstep(.35, 1.1, vPos.y / H);                 // the wave stirs it by drawing up its face
    c += uGlow * (clamp(mask, 0., 1.) * (.08 + stir * (.16 + 1.5 * bubbles * bubbles * bubbles)) + .20 * stir * stir + rise * (.05 + .7 * streak) + .10 * inside);
  }
  if (uGrid.z > 0.) {   // the net the wave is worked out on: the water carries it along, and it changes colour with the height
    float net = max(max(lines(vRest / 4.), .32 * lines(vRest)), .5 * lines(vRest / 32.)), up = smoothstep(.12, .92, vPos.y / H);
    c += mix(uGrid, uGrid.zxy * 1.25, up) * net * (.34 + .8 * up) * (1. - .55 * clamp(mask, 0., 1.)) * mix(1., .55, inside);
  }

  // Where the sea thins out to nothing, the sand shows through.
  float shallow = max(d1, 0.) * ray; c = mix(behind, c, smoothstep(0., mix(.05, .35, beach * mask), shallow));
  color = vec4(haze(c, -toCam, dist), 1.);
}`

const FOAM = /* glsl */`
in vec2 vUv; out vec4 color;
void main() {
  vec2 p = vUv * 7. + (vec2(fbm(vUv * 5., 5, 4), fbm(vUv * 5. + 2.7, 5, 4)) - .5) * 1.5;
  vec2 a = worley(p, 7), b = worley(vUv * 17. + (vec2(vnoise(vUv * 14., 14), vnoise(vUv * 14. + 5., 14)) - .5) * 1.3, 17), c = worley(vUv * 41., 41);
  float big = a.y - a.x, mid = b.y - b.x, small = c.y - c.x, gaps = fbm(vUv * 6. + 1.3, 6, 5);
  // Bubble walls: bright along the borders of big and small cells, thinner where the patchiness is low.
  float lace = exp(-big * 5.) * .55 + exp(-mid * 4.5) * .32 + exp(-small * 4.) * .13;
  lace = clamp(lace * 1.05 + (gaps - .5) * .5 + .02, 0., 1.);
  float lumps = fbm(vUv * 12., 12, 5) * .6 + (1. - b.x) * .4;
  color = vec4(lace, 1. - c.x * 1.1, fbm(vUv * 4., 4, 6), lumps);
}`

export function createWater(gl) {
  const draw = new Program(gl, 'water', VERTEX(), FRAGMENT), bake = new Program(gl, 'foam', FULLSCREEN, NOISE_GLSL + FOAM), g = grid(gl)
  const lut = texture(gl, LUT_SIZE, LUT_ROWS, 'rgba32f', { filter: 'nearest' })
  const foam = texture(gl, 1024, 1024, 'rgba8', { wrap: 'repeat', mips: true, aniso: 2 })
  return {
    programs: [draw, bake], grid: g,
    uniforms: { uLut: lut, uFoam: foam, uLip: [0, 0, 0, 0], uFlow: [0, 0, 0, 0], uBumps: [], uSpeed: 0 },
    bakeFoam() { const t = target(gl, [foam]); t.bind(); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); bake.use(); fullscreen(gl); t.free(); foam.mipmap() },
    setSwell(w) {
      lut.update(w.lut)
      this.uniforms.uLip = [w.throwSpeed, w.fall, w.cave, w.lean]; this.uniforms.uSpeed = w.V
      // Texture directions along and across the crest where it breaks, nudged so the pattern repeats with the coast.
      const whole = v => Math.round(v * WORLD) / WORLD
      this.uniforms.uFlow = [whole(w.cosB * 0.09), -w.sinB * 0.09, whole(w.sinB * 0.0045), w.cosB * 0.0045]
      this.uniforms.uBumps = BUMPS.flatMap(([a, k, p]) => [a * w.bumps, 2 * Math.PI * k / WORLD, p])
    },
    draw(frame) { draw.use(frame, this.uniforms); g.draw() },
  }
}
