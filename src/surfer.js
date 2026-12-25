// Draws the surfer and the board, and the little shadow map they cast onto themselves and the water.
import { BONES, bodyMesh, boneMatrices } from './body.js'
import { boardMesh } from './board.js'
import { Program, mesh, target, texture } from './gl.js'
import { BOARDS, OUTFITS } from './gear.js'
import { add, lookAt, mul, ortho, perspective, sub } from './math.js'
import { SHEET, deckSheet } from './paint.js'
import { SHADOW_GLSL, SKY_GLSL } from './shaders/common.glsl.js'
import { WAVE_GLSL } from './shaders/wave.glsl.js'
import { GLOW_GLSL } from './water.js'

const SHADOW = 1024, REACH = 3.4
const linear = hex => [1, 3, 5].map(i => (parseInt(hex.slice(i, i + 2), 16) / 255) ** 2.2)
const dress = ({ look }) => ({ uCut: [look.sleeve, look.hem, look.leg, look.neck], uLoose: look.loose, uTint: look.colours.flatMap(linear) })
// How the clothes are cut (gear.js), measured on the body as it was modelled: standing, arms away from the sides.
const CUT = /* glsl */`
uniform vec4 uCut;                                         // end of the sleeve along the arm, heights of the shirt's hem, the trousers' hem and the collar
float alongArm(vec3 p) { return (abs(p.x) - .17) * .702 - (p.y - 1.41) * .712; }
`
const SKIN = CUT + /* glsl */`
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNormal; layout(location=2) in vec4 aBones; layout(location=3) in vec4 aWeights; layout(location=4) in vec3 aBare; layout(location=5) in vec3 aBareNormal;
uniform vec4 uBones[${BONES.length * 3}]; uniform mat4 uViewProj; uniform vec3 uShift; uniform vec4 uLoose;
out vec3 vPos, vNormal, vBind, vOut;
void main() {
  // Long trousers hang on the bare leg, shorts are part of the body.
  bool longLegs = uCut.z < .6; vec3 at = longLegs ? aBare : aPos, n = longLegs ? aBareNormal : aNormal; vBind = at; vOut = n;
  // Loose cloth stands off the skin and ends in a hem.
  float ax = abs(at.x), arm = smoothstep(.165, .2, ax) * step(.7, at.y), along = alongArm(at);
  float shirt = (1. - arm) * uLoose.x * mix(1.15, .55, smoothstep(.95, 1.3, at.y)) * smoothstep(1.46, 1.34, at.y) * smoothstep(uCut.y - .006, uCut.y + .006, at.y);
  float sleeve = arm * uLoose.y * smoothstep(.03, .12, along) * smoothstep(uCut.x + .006, uCut.x - .006, along);
  float legs = step(ax, .3) * step(at.y, uCut.y) * mix(uLoose.w, uLoose.z, smoothstep(.25, .85, at.y)) * smoothstep(uCut.z - .006, uCut.z + .006, at.y);
  vec4 p = vec4(at + n * (shirt + sleeve + legs), 1.), a = vec4(0.), b = a, c = a;
  for (int i = 0; i < 4; i++) { int k = int(aBones[i] + .5) * 3; a += uBones[k] * aWeights[i]; b += uBones[k + 1] * aWeights[i]; c += uBones[k + 2] * aWeights[i]; }
  vPos = vec3(dot(a, p), dot(b, p), dot(c, p)) + uShift; vNormal = vec3(dot(a.xyz, n), dot(b.xyz, n), dot(c.xyz, n));
  gl_Position = uViewProj * vec4(vPos, 1.);
}`
const PLANK = /* glsl */`
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNormal;
uniform mat3 uTurn; uniform vec3 uShift; uniform mat4 uViewProj; out vec3 vPos, vNormal, vBind, vOut;
void main() { vBind = aPos; vOut = aNormal; vPos = uTurn * aPos + uShift; vNormal = uTurn * aNormal; gl_Position = uViewProj * vec4(vPos, 1.); }`

const LIGHT = WAVE_GLSL + SKY_GLSL + SHADOW_GLSL + GLOW_GLSL + /* glsl */`
in vec3 vPos, vNormal, vBind; out vec4 color;
uniform vec3 uCam; uniform float uGloss;                   // 1 for wet things, less on the dry beach
// Sun, sky, turquoise light bouncing off the water, and a wet shine.
vec3 shade(vec3 base, vec3 N, float shine, float soft) {
  shine *= uGloss;
  vec3 V = normalize(uCam - vPos), T = sunThrough(vPos) * riderShadow(vPos + N * mix(.045, .012, clamp(dot(N, uSunDir) * 2., 0., 1.)));
  float sun = max(0., (dot(N, uSunDir) + soft) / (1. + soft)), nv = max(dot(N, V), 0.);
  vec3 sky = skyAt(normalize(vec3(N.x, max(N.y, 0.) + .12, N.z)), 6.5), bounce = vec3(.10, .30, .29) * dot(skyAt(vec3(.1, .9, .1), 6.), vec3(.5));
  vec3 c = base * (uSunColor * T * sun / PI + sky * (.55 + .45 * N.y) + bounce * (1.15 - .75 * N.y));
  vec3 H = normalize(V + uSunDir); float f = .035 + .965 * pow(1. - max(nv, .2), 5.);
  c += uSunColor * T * step(0., dot(N, uSunDir)) * shine * (.05 * pow(max(dot(N, H), 0.), 90.) * 6. + .012 * pow(max(dot(N, H), 0.), 14.));
  c += skyAt(normalize(reflect(-V, N) + vec3(0., .08, 0.)), 4.5) * f * shine * .8;
  // Light wraps round the edge when the sun stands behind.
  c += base * uSunColor * T * pow(1. - nv, 3.) * max(0., -dot(V, uSunDir)) * .35;
  return haze(c, vPos - uCam, distance(vPos, uCam));
}
float edge(float d) { float w = fwidth(d) * .7 + 1e-5; return smoothstep(-w, w, d); }     // 1 where d > 0
`
const HEAD = BONES.indexOf('head') * 3
// What each print paints over the plain cloth, inside the main function of the body's shader: top, trousers, shirt (how much of it is there) and satin.
export const PRINTS = {
  // A gold star, front and back
  star: /* glsl */`
    top = mix(top, trim, max(edge(star(vec2(p.x, p.y - mix(1.285, 1.315, front)), mix(.088, .066, front))) * (1. - arm), arm * edge(along - .195)));
    trousers = mix(mix(trousers, piping, outer), trousers * 2.4, waist);`,
  // A ribbed vest with wide armholes; blossoms on the shorts
  vest: /* glsl */`
    float scoop = mix(1.415, 1.345, front) + 11. * ax * ax - p.y, hole = mix(.112, .16, smoothstep(1.36, 1.24, p.y)) - ax; shirt *= edge(min(scoop, hole)) * (1. - arm);
    top *= 1. - .10 * smoothstep(.2, .8, abs(fract(atan(p.x, p.z) * 14.) - .5) * 2.); top = mix(top, trim, edge(.006 - min(scoop, hole)));
    trousers = blossoms(p, trousers, piping, vec3(.93, .30, .42), vec3(.75, .10, .20), vec3(.10, .30, .24));`,
  // Sailor's stripes
  stripes: /* glsl */`
    float s = arm > .5 ? along - .012 : p.y - .985; top = mix(top, trim, edge(.0105 - abs(mod(s, .042) - .021))); top = mix(top, trim, edge(.009 - collar) + arm * edge(along - uCut.x + .010));
    trousers = mix(trousers, piping, max(outer * .9, front * edge(.0035 - abs(ax - .012 - .22 * abs(p.y - .965))) * step(.925, p.y) * step(p.y, .975)));`,
  // Blossoms from head to knee, open collar
  flowers: /* glsl */`
    float notch = 1.375 + 1.5 * ax - p.y, open = mix(1., edge(notch), front); shirt *= open;
    vec3 print = blossoms(p, top, vec3(.96, .26, .38), vec3(.98, .58, .13), vec3(.72, .06, .16), vec3(.02, .30, .24)); trousers = print;
    float lapel = max(edge(.013 - collar), front * edge(.026 - notch) * step(1.375, p.y)); top = mix(print, trim, lapel);
    if (front > .5 && p.y < 1.38) { top *= 1. - .35 * ink(.0016 - abs(p.x - .008), fine); top = mix(top, trim, ink(.0052 - length(vec2(p.x, mod(p.y - .965, .085) - .0425)), fine)); }`,
  // School sports kit: blue yoke and sleeves, white stripes down the legs, a name tag
  school: /* glsl */`
    float yoke = p.y - 1.345 - .32 * ax * front, stripe = max(edge(.0045 - abs(along - uCut.x + .035)), edge(.0045 - abs(along - uCut.x + .018)));
    top = mix(top, trim, max(edge(yoke), arm)); top = mix(top, uTint[0], arm * stripe); top = mix(top, trim, edge(.004 - abs(yoke + .016)) * (1. - arm));
    if (front > .5 && ax < .012) top = mix(top, vec3(.55), ink(.0022 - ax, fine) * step(1.36, p.y));
    vec2 tag = vec2(p.x - .068, p.y - 1.275); if (front > .5) { top = mix(top, trim, ink(min(.028 - abs(tag.x), .0125 - abs(tag.y)), fine)); top = mix(top, vec3(.95), ink(min(.0255 - abs(tag.x), .010 - abs(tag.y)), fine)); top = mix(top, trim, ink(min(.018 - abs(tag.x), .0016 - abs(abs(tag.y) - .0038)), fine)); }
    trousers = mix(trousers, piping, max(edge(.0045 - abs(p.z - .030)), edge(.0045 - abs(p.z - .010))) * edge(ax - mix(.10, .115, smoothstep(.2, .9, p.y))));`,
  // Wetsuit: turquoise panels, taped seams, padded knees
  wetsuit: /* glsl */`
    float side = ax - mix(.088, .062, smoothstep(1.02, 1.2, p.y)) - .04 * smoothstep(1.3, 1.42, p.y), panel = edge(side) * (1. - arm) * step(p.y, 1.40);
    top = mix(top, trim, max(panel, arm * edge(along - .30) * edge(.36 - along))); top = mix(top, piping, edge(.0018 - abs(side)) * (1. - arm) * step(p.y, 1.40));
    float crest = p.y - 1.315 - .011 * sin(p.x * 95.); top = mix(top, vec3(.92), front * edge(.0042 - abs(crest)) * edge(.044 - ax) * (1. - arm));
    trousers = mix(trousers, piping * .55, front * edge(oval(vec2(ax - .122, p.y - .485), vec2(.036, .062)))); trousers = mix(trousers, trim, edge(ax - .150 + .05 * smoothstep(.9, .5, p.y)) * step(.62, p.y)); satin = .22;`,
  // Áo bà ba: buttons down the middle, two pockets, slits at the hips; silk trousers
  'ba-ba': /* glsl */`
    shirt *= 1. - edge(ax - .152 + .36 * (.985 - p.y)) * step(p.y, .985) * step(ax, .3);
    float notch = 1.425 + 2.2 * ax - p.y; shirt *= mix(1., max(edge(notch), step(.05, ax)), front);
    if (front > .5) {
      top = mix(top, trim, ink(.0013 - abs(p.x - .011), fine) * step(p.y, 1.43)); top = mix(top, vec3(.86, .80, .74), ink(.0052 - length(vec2(p.x, mod(p.y - .93, .088) - .044)), fine) * step(p.y, 1.43));
      vec2 pocket = vec2(ax - .078, p.y - 1.005); float d = min(.036 - abs(pocket.x), .040 - abs(pocket.y)); top = mix(top, trim, ink(.0013 - abs(d), fine) * step(-.003, d)); top = mix(top, trim, ink(.0013 - abs(pocket.y - .030), fine) * step(0., d));
    }
    top = mix(top, trim, max(edge(.006 - collar), arm * edge(along - uCut.x + .012))); satin = .13;`,
}
const BODY = print => LIGHT + CUT + /* glsl */`
in vec3 vOut; uniform vec4 uBones[${BONES.length * 3}]; uniform sampler2D uNoise;
uniform vec3 uTint[4];                                     // top, its trim, trousers, their trim
uniform float uAlone;                                      // the exposure for a picture of the clothes without the surfer, or 0
float oval(vec2 p, vec2 r) { return 1. - length(p / r); }  // > 0 inside
float ink(float d, float w) { return smoothstep(-w, w, d); }                          // like edge, where the card cannot tell how fast d changes
float blot(vec2 p, vec2 r, float w) { return ink(oval(p, r) * min(r.x, r.y), w); }
float star(vec2 p, float r) {                              // > 0 inside a five-pointed star
  float a = atan(p.x, p.y), s = PI / 5.; a = abs(mod(a + s, 2. * s) - s); vec2 q = length(p) * vec2(sin(a), cos(a));
  vec2 tip = vec2(0., r), dip = r * .382 * vec2(sin(s), cos(s)), e = dip - tip; vec2 n = normalize(vec2(-e.y, e.x));
  return -dot(q - tip, n) * sign(dot(-tip, n)) * -1.;
}
vec3 any3(vec3 c) { c = fract(c * vec3(.1031, .1030, .0973)); c += dot(c, c.yxz + 33.33); return fract((c.xxy + c.yxx) * c.zyx); }
// Blossoms and leaves strewn through space, each turned to face out of the cloth it lies on, so the print has no seams.
vec3 blossoms(vec3 p, vec3 ground, vec3 one, vec3 two, vec3 heart, vec3 leaf) {
  const mat3 ASKEW = mat3(.80, .36, -.48, -.48, .86, -.16, .36, .36, .86);        // rows of flowers must not line up with the body
  const float S = .092; p = ASKEW * p; vec3 n = normalize(ASKEW * vOut), u = normalize(cross(n, vec3(.21, 1., .13))), v = cross(n, u), c = ground, g = floor(p / S - .5); float w = length(fwidth(p)) * .8 + 1e-5;
  for (int pass = 0; pass < 2; pass++) for (int i = 0; i < 8; i++) {
    vec3 cell = g + vec3(i & 1, i >> 1 & 1, i >> 2), r = any3(cell + 7.), d = p - (cell + .25 + .5 * r) * S; if (abs(dot(d, n)) > S * .62) continue;
    vec2 q = vec2(dot(d, u), dot(d, v)); float l = length(q), a = atan(q.y, q.x) + r.x * 6.28;
    if (pass == 0) { float reach = .058 * pow(abs(cos(1.5 * a)), 2.2); c = mix(c, leaf * (1. - .35 * smoothstep(w, -w, abs(sin(1.5 * a)) * l - .0012)), smoothstep(-w, w, reach - l)); continue; }
    float reach = (.026 + .007 * r.y) * (.70 + .30 * sqrt(abs(cos(2.5 * a)))); vec3 petal = mix(r.z > .5 ? one : two, heart, .75 * smoothstep(.016, .004, l));
    petal *= 1. - .22 * smoothstep(.5, 1., abs(sin(2.5 * a))) * smoothstep(.004, .02, l);
    c = mix(c, petal, smoothstep(-w, w, reach - l)); c = mix(c, vec3(.98, .78, .12), smoothstep(-w, w, .0052 - l));
  }
  return c;
}
// The mesh is too coarse for a face, so the light is told about the nose, the eye sockets and the lips instead: metres towards the viewer.
float relief(vec2 q) {
  float ax = abs(q.x), nose = .012 * exp(-q.x * q.x / 1e-4) * smoothstep(1.652, 1.608, q.y) * smoothstep(1.590, 1.603, q.y) + .0035 * exp(-(pow((ax - .009) / .006, 2.) + pow((q.y - 1.603) / .006, 2.)));
  return nose - .0055 * exp(-(pow((ax - .030) / .017, 2.) + pow((q.y - 1.637) / .011, 2.))) + .003 * exp(-(pow(q.x / .02, 2.) + pow((q.y - 1.568) / .006, 2.))) + .004 * exp(-(pow(q.x / .018, 2.) + pow((q.y - 1.541) / .013, 2.)));
}
void main() {
  vec3 p = vBind, N = normalize(vNormal); float ax = abs(p.x), front = step(0., p.z), arm = step(.186, ax) * step(.7, p.y), along = alongArm(p);
  vec3 base = mix(vec3(.43, .215, .125), vec3(.50, .265, .165), smoothstep(1.5, 1.7, p.y)); float shine = .32, soft = .28, fine = length(fwidth(p)) * .5 + 1e-5;

  // Where the shirt and the trousers are, before the print has its say.
  float collar = uCut.w - p.z * .28 - p.y, shirt = edge(p.y - uCut.y) * edge(collar) * (1. - arm * edge(along - uCut.x)), legs = (1. - edge(p.y - 1.005)) * edge(p.y - uCut.z) * step(ax, .3);
  vec3 top = uTint[0], trim = uTint[1], trousers = uTint[2], piping = uTint[3]; float satin = 0.;
  float outer = edge(.011 - abs(p.z + .004)) * step(.1, ax) * step(p.y, .95), waist = edge(p.y - .982);
  ${PRINTS[print]}
  // The shirt throws a little shade on what comes out of it.
  float under = max(arm * smoothstep(.04, 0., along - uCut.x), (1. - arm) * smoothstep(.045, 0., uCut.y - p.y) * step(p.y, uCut.y) * step(.0001, 1. - uCut.y)); base *= 1. - .4 * under * (1. - shirt); trousers *= 1. - .45 * under;
  base = mix(base, trousers, legs * (1. - shirt)); shine = mix(shine, .03 + satin, legs * (1. - shirt)); base = mix(base, top, shirt); shine = mix(shine, .03 + satin * .4, shirt);
  // Creases in the cloth
  float cloth = max(shirt, legs); N = normalize(N + cloth * .22 * (texture(uNoise, vec2(p.x + p.z, p.y * .5) * .8 + .3).rgb - .5) * (1. - satin * .5));

  if (p.y > 1.5 && shirt < .5) {
    vec2 q = p.xy; float face = smoothstep(.2, .7, vOut.z) * step(.03, p.z), left = p.x < 0. ? -1. : 1.;
    // Hair: fringe, sideburns, nape; strands catch the light.
    float fringe = 1.690 - .018 * smoothstep(.09, .04, p.z) + .012 * abs(fract(p.x * 21. + .35) - .5), nape = mix(1.545, 1.60, smoothstep(-.06, -.022, p.z));
    float line = mix(mix(nape, 1.655, smoothstep(-.030, -.020, p.z)), mix(1.618, fringe, smoothstep(.020, .040, p.z)), smoothstep(.002, .012, p.z));
    float hair = ink(p.y - line, fine), strand = texture(uNoise, vec2(atan(p.x, p.z + .02) * 1.9, p.y * .35)).r;
    if (face > 0.) {
      const float e = .0012; vec3 bump = vec3(relief(q - vec2(e, 0.)) - relief(q + vec2(e, 0.)), relief(q - vec2(0., e)) - relief(q + vec2(0., e)), 0.) / (2. * e) * face * (1. - hair);
      N = normalize(N + vec3(dot(uBones[${HEAD}].xyz, bump), dot(uBones[${HEAD + 1}].xyz, bump), dot(uBones[${HEAD + 2}].xyz, bump)));
      vec2 at = vec2(ax - .0305, q.y - 1.634); vec3 skin = base;
      base = mix(base, vec3(.62, .22, .15), .30 * smoothstep(.022, .004, length(at - vec2(.013, -.036))) + .25 * smoothstep(.016, .002, length(q - vec2(0., 1.606))));      // cheeks and nose
      base = mix(base, vec3(.025, .014, .010), blot(at - vec2(.0004, .0008), vec2(.0160, .0098), fine)); base = mix(base, vec3(.52, .50, .47), blot(at + vec2(0., .0010), vec2(.0138, .0076), fine));
      float iris = length(at + vec2(.0006, .0004)); base = mix(base, vec3(.055, .024, .012), ink(.0084 - iris, fine)); base = mix(base, vec3(.006), ink(.0046 - iris, fine)); base = mix(base, vec3(1.), ink(.0018 - length(vec2(q.x - left * .0305, at.y) - vec2(-.0024, .0026)), fine));
      vec2 brow = vec2(at.x - .001, at.y - .0185 + 7. * at.x * at.x - .06 * at.x); base = mix(base, vec3(.022, .014, .010), blot(brow, vec2(.0190, .0036), fine));
      base = mix(base, skin * vec3(.45, .32, .30), .7 * blot(vec2(ax - .0058, q.y - 1.5985), vec2(.0032, .0017), fine));                                                 // nostrils
      vec2 smile = vec2(q.x, q.y - 1.5715 - 9. * q.x * q.x); base = mix(base, vec3(.46, .15, .115), .75 * blot(smile + vec2(0., .0022), vec2(.0215, .0068), fine)); base = mix(base, vec3(.16, .035, .03), ink(.0013 - abs(smile.y), fine) * ink(.0225 - ax, fine));
    }
    base = mix(base, mix(vec3(.010, .008, .007), vec3(.045, .034, .028), strand), hair); shine = mix(shine, .55, hair); soft = mix(soft, .1, hair); N = normalize(N + hair * .5 * (strand - .5) * vec3(N.z, 0., -N.x));
  }
  if (!gl_FrontFacing) base *= .35;
  if (uAlone > 0. && max(shirt, legs) < .5) discard;
  color = vec4(shade(base, N, shine, soft), 1.); if (uAlone > 0.) color.rgb = pow(1. - exp(-color.rgb * uAlone), vec3(1. / 2.2));
}`
const DECK = LIGHT + /* glsl */`
in vec3 vOut; uniform sampler2D uNoise, uDeck; uniform float uHalf;     // the painted sheet: deck above, underside below (paint.js)
void main() {
  vec3 p = vBind, N = normalize(vNormal);
  float t = p.x / uHalf, lie = t > 0. ? .15 * pow(t, 2.6) : .06 * pow(-t, 2.4);
  bool deck = vOut.y > -.3;                               // the paint of the deck wraps round the rail
  vec2 at = vec2(.5 + .5 * t, .25 + .25 * p.z / ${SHEET.edge});
  vec3 c = pow(textureGrad(uDeck, at + vec2(0., deck ? 0. : .5), dFdx(at), dFdy(at)).rgb, vec3(2.2));
  float wax = deck ? smoothstep(.75, .2, abs(p.x + .1)) * smoothstep(.2, .1, abs(p.z)) : 0.; wax *= .4 + .6 * texture(uNoise, p.xz * 1.3).r;
  c = mix(c, c * .93 + .05, wax);
  if (p.y < lie - .05) c = vec3(.02, .035, .06);          // fins
  color = vec4(shade(c, N, mix(1.3, .35, wax), .05), 1.);
}`
const NOTHING = 'void main() {}'

// One program for each print: all of them in one kept a first visitor waiting for a second. The worn one comes first,
// the others follow while the game runs, one at a time.
export function createTailor(sew, prints) {
  const sewn = {}; let latest = null
  const get = print => sewn[print] ??= latest = sew(print)
  return { get, ahead() { const next = prints.find(p => !sewn[p]); if (next && latest.ready) get(next) } }
}

export function createSurfer(gl, first = OUTFITS[0]) {
  const tailor = createTailor(print => new Program(gl, `surfer (${print})`, SKIN, BODY(print)), Object.keys(PRINTS))
  const deck = new Program(gl, 'board', PLANK, DECK), bodyDark = new Program(gl, 'surfer shadow', SKIN, NOTHING), deckDark = new Program(gl, 'board shadow', PLANK, NOTHING)
  const b = bodyMesh()
  const skin = mesh(gl, { pos: [0, 3, b.pos], nrm: [1, 3, b.nrm], bones: [2, 4, b.bones], weights: [3, 4, b.weights, { normalized: true }], bare: [4, 3, b.bare], bareNrm: [5, 3, b.bareNrm] }, b.index)
  const paint = texture(gl, SHEET.w, SHEET.h, 'rgba8', { mips: true, aniso: 8 })
  let plank = null, board = null, body = tailor.get(first.look.print), worn = first, clothes = dress(first)
  const depth = texture(gl, SHADOW, SHADOW, 'depth', { shadow: true }), fb = target(gl, [], { depth }), bones = new Float32Array(BONES.length * 12)
  let one = {}, two = {}
  return {
    tailor, programs: [body, deck, bodyDark, deckDark], uniforms: { uShadow: depth, uShadowMat: ortho(1, 1, 0, 1), uDeck: paint, uHalf: 1 },
    // gear: the board and the clothes, as listed in gear.js. Changing the board paints it, which takes a moment; clothes go on when their program is ready.
    wear({ board: next = BOARDS[0], outfit = OUTFITS[0] } = {}) {
      if (outfit !== worn && tailor.get(outfit.look.print).ready) { worn = outfit; clothes = dress(outfit); body = tailor.get(outfit.look.print) }
      if (gl.parallel) tailor.ahead()                       // other cards would stop the picture while they compile
      if (next === board) return
      const d = boardMesh(next.shape); board = next; plank?.free()
      plank = mesh(gl, { pos: [0, 3, d.pos], nrm: [1, 3, d.nrm] }, d.index)
      this.uniforms.uHalf = next.shape.half; paint.update(deckSheet(next)); paint.mipmap()
    },
    // Takes the pose for this frame and draws the shadow map.
    prepare(pose, origin, sunDir) {
      const { board } = pose, at = board.pos.map((x, i) => x - origin[i]), mid = pose.centre ? sub(pose.centre, origin) : add(at, board.up, 0.6)      // the shadow map covers a few metres round this
      boneMatrices(pose.joints, bones, board.pos)
      one = { uBones: bones, uShift: at, uGloss: pose.dry ? 0.4 : 1, uAlone: 0, ...clothes }
      two = { uTurn: [...board.fwd, ...board.up, ...board.right], uShift: at, uGloss: pose.dry ? 0.5 : 1 }
      const m = this.uniforms.uShadowMat = mul(ortho(REACH, REACH, 0.1, 14), lookAt(add(mid, sunDir, 5), mid))
      fb.bind(); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.depthFunc(gl.LEQUAL); gl.disable(gl.CULL_FACE); gl.clear(gl.DEPTH_BUFFER_BIT)
      bodyDark.use(one, { uViewProj: m }); skin.draw(); deckDark.use(two, { uViewProj: m }); plank.draw()
    },
    draw(frame) { body.use(frame, one); skin.draw(); deck.use(frame, two); plank.draw() },
    // The clothes alone, facing the morning sun on the beach, for the shelves of the shop: w by h pixels, lowest row first, so many metres down from the collar.
    // Null while their program is not ready.
    picture(frame, outfit, w, h, metres) {
      const body = tailor.get(outfit.look.print); if (!body.ready) return null
      const paint = texture(gl, w, h, 'rgba8'), depth = texture(gl, w, h, 'depth', { filter: 'nearest' }), fb = target(gl, [paint], { depth }), px = new Uint8ClampedArray(w * h * 4), mid = 3 + 1.55 - metres / 2, eye = [0, mid, 20.8]
      const round = Float32Array.from({ length: BONES.length * 12 }, (_, i) => [-1, 0, 0, 0, 0, 1, 0, 3, 0, 0, -1, 24][i % 12])
      fb.bind(); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.depthFunc(gl.LEQUAL); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
      body.use(frame, dress(outfit), { uBones: round, uShift: [0, 0, 0], uGloss: 0.4, uAlone: 0.62, uCam: eye, uViewProj: mul(perspective(2 * Math.atan(metres / 2 / 3.2), w / h, 0.1, 50), lookAt(eye, [0, mid, 24])) }); skin.draw()
      gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(px.buffer)); for (const t of [fb, paint, depth]) t.free()
      return px
    },
  }
}
