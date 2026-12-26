// Draws the surfer, what they wear and the board, and the little shadow map they cast onto themselves and the water.
import { BONES, bodyMesh, boneMatrices } from './body.js'
import { boardMesh, manner } from './board.js'
import { GRAIN, PLACES, createRig, extraMesh } from './extras.js'
import { Program, mesh, target, texture } from './gl.js'
import { BOARDS, OUTFITS } from './gear.js'
import { add, dot, lookAt, mix, mul, ortho, perspective, sub } from './math.js'
import { SHEET, blanket, deckSheet, reachOf } from './paint.js'
import { SCENES } from './scenes.js'
import { LAMP_GLSL, SHADOW_GLSL, SKY_GLSL } from './shaders/common.glsl.js'
import { WAVE_GLSL } from './shaders/wave.glsl.js'
import { sunAt } from './sky.js'
import { GLOW_GLSL } from './water.js'

const SHADOW = 1024, REACH = 3.4
const linear = hex => [1, 3, 5].map(i => (parseInt(hex.slice(i, i + 2), 16) / 255) ** 2.2)
const dress = ({ look }) => ({ uCut: [look.sleeve, look.hem, look.leg, look.neck], uLoose: look.loose, uTint: look.colours.flatMap(linear) })
// How the clothes are cut (gear.js), measured on the body as it was modelled: standing, arms away from the sides.
const CUT = /* glsl */`
uniform vec4 uCut;                                         // end of the sleeve along the arm, heights of the shirt's hem, the trousers' hem and the collar
float alongArm(vec3 p) { return (abs(p.x) - .17) * .702 - (p.y - 1.41) * .712; }
`
const SKIN = CUT + LAMP_GLSL + /* glsl */`
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNormal; layout(location=2) in vec4 aBones; layout(location=3) in vec4 aWeights; layout(location=4) in vec3 aBare; layout(location=5) in vec3 aBareNormal;
uniform vec4 uBones[${BONES.length * 3}]; uniform mat4 uViewProj; uniform vec3 uShift; uniform vec4 uLoose;
out vec3 vPos, vNormal, vBind, vOut, vWarm;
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
  vPos = vec3(dot(a, p), dot(b, p), dot(c, p)) + uShift; vNormal = vec3(dot(a.xyz, n), dot(b.xyz, n), dot(c.xyz, n)); vWarm = lampLight(vPos, normalize(vNormal));
  gl_Position = uViewProj * vec4(vPos, 1.);
}`
const PLANK = LAMP_GLSL + /* glsl */`
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNormal;
uniform mat3 uTurn; uniform vec3 uShift; uniform mat4 uViewProj; out vec3 vPos, vNormal, vBind, vOut, vWarm;
void main() { vBind = aPos; vOut = aNormal; vPos = uTurn * aPos + uShift; vNormal = uTurn * aNormal; vWarm = lampLight(vPos, vNormal); gl_Position = uViewProj * vec4(vPos, 1.); }`

const LIGHT = WAVE_GLSL + SKY_GLSL + SHADOW_GLSL + GLOW_GLSL + /* glsl */`
in vec3 vPos, vNormal, vBind, vWarm; out vec4 color;
uniform vec3 uCam, uBounce; uniform float uGloss;          // 1 for wet things, less on the dry beach
uniform float uAlone;                                      // the exposure for a picture for the shelves of the shop, or 0
float thin = 0., glow = 0.;                                // how much of the sun comes through from behind: petals, leaves, cloth; and how much wanders about inside: a ring full of air
// Sun, sky, coloured light bouncing off the water, and a wet shine.
vec3 shade(vec3 base, vec3 N, float shine, float soft) {
  shine *= uGloss;
  vec3 V = normalize(uCam - vPos), T = sunThrough(vPos) * riderShadow(vPos + N * mix(.045, .012, clamp(dot(N, uSunDir) * 2., 0., 1.)));
  float sun = max(0., (dot(N, uSunDir) + soft) / (1. + soft)), nv = max(dot(N, V), 0.);
  vec3 sky = skyAt(normalize(vec3(N.x, max(N.y, 0.) + .12, N.z)), 6.5), bounce = uBounce * dot(skyAt(vec3(.1, .9, .1), 6.), vec3(.5)) + mix(uGlow, vec3(dot(uGlow, vec3(.3, .5, .2))), .5) * .38 * smoothstep(.6, 1., uGloss);
  vec3 c = base * (uSunColor * T * (sun + thin * max(0., -dot(N, uSunDir))) / PI + uSunColor * glow + sky * (.55 + .45 * N.y) + bounce * (1.15 - .75 * N.y) + vWarm);
  vec3 H = normalize(V + uSunDir); float f = .035 + .965 * pow(1. - max(nv, .2), 5.);
  c += uSunColor * T * step(0., dot(N, uSunDir)) * shine * (.05 * pow(max(dot(N, H), 0.), 90.) * 6. + .012 * pow(max(dot(N, H), 0.), 14.));
  c += skyAt(normalize(reflect(-V, N) + vec3(0., .08, 0.)), 4.5) * f * shine * .8;
  // Light wraps round the edge when the sun stands behind.
  c += base * uSunColor * T * pow(1. - nv, 3.) * max(0., -dot(V, uSunDir)) * .35;
  return uAlone > 0. ? c : haze(c, vPos - uCam, distance(vPos, uCam));
}
float edge(float d) { float w = fwidth(d) * .7 + 1e-5; return smoothstep(-w, w, d); }     // 1 where d > 0
vec4 shown(vec3 c) { return vec4(uAlone > 0. ? pow(1. - exp(-c * uAlone), vec3(1. / 2.2)) : c, 1.); }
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
  color = shown(shade(base, N, shine, soft));
}`
const DECK = LIGHT + /* glsl */`
in vec3 vOut; uniform sampler2D uNoise, uDeck; uniform mat3 uTurn;
uniform vec3 uHalf; uniform vec4 uSkin;                    // how far the painted sheet reaches along and across, which way a face must look to belong to the deck; and the skin (board.js)
// Bronze: it has no colour of its own but that of the sky and the sea it reflects.
vec3 bronze(vec3 base, vec3 N) {
  vec3 V = normalize(uCam - vPos), R = reflect(-V, N), H = normalize(V + uSunDir), T = sunThrough(vPos) * riderShadow(vPos + N * .02), F = mix(base, vec3(1.), .5 * pow(1. - max(dot(N, V), 0.), 5.));
  vec3 around = mix(uBounce * dot(skyAt(vec3(.1, .9, .1), 6.), vec3(.5)) + uGlow * .3, skyAt(normalize(vec3(R.x, max(R.y, .03), R.z)), 3.5), smoothstep(-.3, .2, R.y)); float h = max(dot(N, H), 0.);
  return haze(F * (around + vWarm + uSunColor * T * step(0., dot(N, uSunDir)) * (5. * pow(h, 110.) + .3 * pow(h, 10.))), vPos - uCam, distance(vPos, uCam));
}
void main() {
  vec3 p = vBind, N = normalize(vNormal);
  float t = p.x / uHalf.x, lie = t > 0. ? .15 * pow(t, 2.6) : .06 * pow(-t, 2.4);
  bool deck = vOut.y > uHalf.z, disc = uHalf.y > .5;      // the paint of the deck wraps round the rail; the two sides of a round board lie next to each other on the sheet, others below each other
  vec2 at = disc ? vec2(.25 + .25 * t, .5 + .5 * p.z / uHalf.y) : vec2(.5 + .5 * t, .25 + .25 * p.z / uHalf.y), dx = dFdx(at), dy = dFdy(at); if (!deck) at += disc ? vec2(.5, 0.) : vec2(0., .5);
  vec3 c = pow(textureGrad(uDeck, at, dx, dy).rgb, vec3(2.2));
  if (uSkin.w > 0.) {                                     // what is painted darker lies deeper
    vec2 px = 1. / vec2(textureSize(uDeck, 0)), cell = px * uHalf.xy * (disc ? vec2(4., 2.) : vec2(2., 4.)); const vec3 LIT = vec3(.3, .6, .1);
    #define HIGH(d) dot(textureGrad(uDeck, at + d, dx, dy).rgb, LIT)
    vec2 slope = uSkin.w * vec2(HIGH(vec2(px.x, 0.)) - HIGH(vec2(-px.x, 0.)), HIGH(vec2(0., px.y)) - HIGH(vec2(0., -px.y))) / (2. * cell);
    N = normalize(N - uTurn * vec3(slope.x, 0., slope.y));
  }
  float wax = deck ? uSkin.y * smoothstep(.75, .2, abs(p.x + .1)) * smoothstep(.2, .1, abs(p.z)) : 0.; wax *= .4 + .6 * texture(uNoise, p.xz * 1.3).r;
  c = mix(c, c * .93 + .05, wax);
  if (uSkin.y > 0. && p.y < lie - .05) c = vec3(.02, .035, .06);      // fins
  vec3 seen = shade(c, N, mix(uSkin.x, .35, wax), .05);
  if (uSkin.z > 0.) seen = mix(seen, bronze(c * 1.5, N), .85 * smoothstep(-.02, .1, c.r - c.b));      // where it has turned green it shines no more
  color = vec4(seen, 1.);
}`
// Every point of an accessory follows two places at once, by the share it was given (extras.js).
const HANG = LAMP_GLSL + /* glsl */`
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNormal; layout(location=2) in vec4 aTint; layout(location=3) in vec3 aGrain; layout(location=4) in vec3 aPlace;
uniform vec4 uPlaces[${PLACES.count * 3}]; uniform mat4 uViewProj; uniform vec3 uShift; out vec3 vPos, vNormal, vBind, vGrain, vWarm; out vec4 vTint;
void main() {
  int i = int(aPlace.x + .5) * 3, j = int(aPlace.y + .5) * 3; vec4 p = vec4(aPos, 1.), a = mix(uPlaces[i], uPlaces[j], aPlace.z), b = mix(uPlaces[i + 1], uPlaces[j + 1], aPlace.z), c = mix(uPlaces[i + 2], uPlaces[j + 2], aPlace.z);
  vPos = vec3(dot(a, p), dot(b, p), dot(c, p)) + uShift; vNormal = vec3(dot(a.xyz, aNormal), dot(b.xyz, aNormal), dot(c.xyz, aNormal)); vWarm = lampLight(vPos, normalize(vNormal)); vBind = aPos; vTint = aTint; vGrain = aGrain; gl_Position = uViewProj * vec4(vPos, 1.);
}`
// What the accessories are made of (GRAIN in extras.js); vGrain.xy says where on the piece we are.
const TRIM = LIGHT + /* glsl */`
in vec3 vGrain; in vec4 vTint; uniform sampler2D uNoise, uPrint; uniform vec3 uLamp;
// The plates of a turtle's shell, the right half of them: five down the middle and four at the side. The middle is 0, the rim 1.
const vec2 PLATES[9] = vec2[](vec2(0., .78), vec2(0., .40), vec2(0., -.02), vec2(0., -.44), vec2(0., -.80), vec2(.52, .60), vec2(.60, .19), vec2(.60, -.24), vec2(.50, -.64));
// Ridges so many metres high that are not in the mesh.
vec3 ridged(vec3 N, float h) { vec3 x = dFdx(vPos), y = dFdy(vPos), a = cross(y, N), b = cross(N, x); float d = dot(x, a); return normalize(abs(d) * N - sign(d) * (dFdx(h) * a + dFdy(h) * b)); }
// 1 on every other stripe, half of it where the stripes are too fine to see.
float stripes(float x) { float w = fwidth(x) * 2. + 1e-4; return smoothstep(-w, w, abs(fract(x) - .5) * 2. - .5); }
float thread(float x, float w) { float f = fwidth(x) + 1e-5; return smoothstep(w + f, w - f, abs(fract(x) - .5)) * min(1., 2. * w / f); }      // a thin line in the middle of every unit
void main() {
  float clear = 1., lit = 0.;                        // glass lets the face be seen; paper with a light in it shines at night
  int kind = int(vGrain.z + .5); vec2 g = vGrain.xy; vec3 N = normalize(vNormal), base = vTint.rgb; float shine = vTint.a, soft = .15, back = gl_FrontFacing ? 0. : 1.; N *= 1. - 2. * back;
  float rough = texture(uNoise, vBind.xy * 1.7 + vBind.z).r;
  if (kind == ${GRAIN.leaf}) {
    // Leaves run from the tip to the brim, sewn onto sixteen hoops that show on the inside.
    float strip = g.x * 58., tone = texture(uNoise, vec2(floor(strip) * .137, .3 + .1 * g.y)).r, hoop = thread(g.y * 16., .07), seam = thread(strip + .5, .035);
    base *= .80 + .42 * tone; base *= 1. - .10 * thread(strip * 5., .16); base *= 1. - .34 * seam; base = mix(base, back > .5 ? vec3(.42, .26, .10) : base * .74, hoop * (.35 + .5 * back)); base *= 1. - .30 * back;
    N = ridged(N, .0011 * hoop * (1. - 2. * back) + .0007 * abs(fract(strip) - .5)); thin = .42;
  } else if (kind == ${GRAIN.check}) {
    if (g.y < .027 && stripes(g.x / .0075) > .5) discard;                              // the fringe
    float dark = .5 * (stripes(g.x / .027) + stripes(g.y / .027)); dark = max(dark * step(.034, g.y), thread(g.y / .012, .10) * step(.030, g.y) * step(g.y, .046));
    base = mix(base, vec3(.012, .012, .016), smoothstep(0., 1., dark) * .985); base *= .90 + .2 * rough; N = ridged(N, .0005 * rough); soft = .3; thin = .2;
  } else if (kind == ${GRAIN.petal}) { soft = .3; thin = .55; }
  else if (kind == ${GRAIN.vinyl}) glow = .035;
  else if (kind == ${GRAIN.seam}) {
    // Two halves of vinyl welded together, which puckers along the seams.
    glow = .035;
    float off = min(abs(fract(g.y + .5) - .5), abs(g.y - .5)) * .52; N = ridged(N, .0022 * sin(g.x * 402.) * exp(-off / .016)); base *= 1. - .35 * smoothstep(.0022, .0006, off);
  } else if (kind == ${GRAIN.comb}) {
    // Six-sided holes right through the plastic, 11 mm apart; from afar they only make it darker.
    vec2 h = g / .011, r = vec2(1., 1.7320508), a = mod(h, r) - r * .5, b = mod(h - r * .5, r) - r * .5, c = dot(a, a) < dot(b, b) ? a : b, m = (h - c) * .011;
    float wall = .5 - max(dot(abs(c), vec2(.5, .8660254)), abs(c.x)), far = smoothstep(.2, .5, fwidth(h.x) + fwidth(h.y)), hole = step(abs(m.x), .072) * step(abs(m.y), .036);
    if (hole * step(.125, wall) > far * 1.5) discard;
    base *= 1. - hole * mix(.38 * smoothstep(.04, .125, wall), .5, far); thin = .25; soft = .25;
  } else if (kind == ${GRAIN.scute}) {
    vec2 q = vec2(abs(g.x), g.y); float near = 9., next = 9., away = length(g), a = atan(g.x, g.y) * 24. / (2. * PI), rim = away - .86;
    for (int i = 0; i < 9; i++) { float d = distance(q, PLATES[i]); if (d < near) { next = near; near = d; } else next = min(next, d); }
    float seam = min(next - near, -rim * 1.6); if (rim > 0.) { near = length(vec2((fract(a) - .5) * .25, away - .97)); seam = min(rim * 1.6, (.5 - abs(fract(a) - .5)) * .5); }
    float groove = 1. - smoothstep(.012, .055 + fwidth(seam), seam), rings = thread(near * 19., .2) * smoothstep(.05, .1, near), spot = texture(uNoise, g * .9 + .3).r;
    base *= mix(1.75, .62, smoothstep(.02, .30, near)) * (.72 + .56 * spot) * (1. - .20 * rings) * (1. - .72 * groove); N = ridged(N, .0035 * (1. - groove) + .0004 * rings - .010 * near); shine *= 1. - .7 * groove;
  } else if (kind == ${GRAIN.paper}) { thin = .7; soft = .3; lit = mix(1., .28, g.x) * g.y; N = ridged(N, .0012 * rough); }
  else if (kind == ${GRAIN.fringe}) { if (g.y > .1 && stripes(g.x) > .5) discard; thin = .6; soft = .4; lit = .20; }
  else if (kind == ${GRAIN.print}) {
    // Plush: the picture on one side, the bare red of the cloth on the other, gathered in folds along the upper edge.
    base = pow(texture(uPrint, g).rgb, vec3(2.2)); if (back > .5) base = mix(base, vec3(.42, .02, .035), .72);
    base *= .86 + .28 * texture(uNoise, g * 9.).r; N = ridged(N, .006 * smoothstep(.35, 0., g.y) * sin(g.x * 88.)); soft = .35; thin = .12;
  } else if (kind == ${GRAIN.scales}) {
    // Gold scales, one row over the other.
    vec2 f = vec2(fract(g.x + .5 * mod(floor(g.y), 2.)) - .5, fract(g.y) * .5); float d = length(f), w = fwidth(g.x) + fwidth(g.y), line = smoothstep(.075 + w, .03, abs(d - .455)) / (1. + 2.5 * w);
    base *= d < .5 ? mix(.55, 1.2, d * 2.) : .62; base = mix(base, vec3(.90, .52, .05), .9 * line); shine = mix(shine, 1.4, line); soft = .2; N = ridged(N, .0014 * line);
  } else if (kind == ${GRAIN.fur}) { float s = texture(uNoise, vec2(g.x * .9, g.y * .11)).r; base *= .60 + .75 * s; soft = .5; thin = .35; N = ridged(N, .0012 * s); }
  vec3 c = shade(base, N, shine, soft);
  if (kind == ${GRAIN.lens}) { vec3 r = reflect(normalize(vPos - uCam), N); c += mix(vec3(.02, .08, .09) * uSunColor * .05, skyAt(normalize(r), 3.), smoothstep(-.06, .04, r.y)) * vec3(.30, .34, .40); }
  if (kind == ${GRAIN.glass}) { vec3 r = reflect(normalize(vPos - uCam), N); float f = pow(1. - max(dot(N, normalize(uCam - vPos)), 0.), 5.); c = mix(c, skyAt(normalize(vec3(r.x, abs(r.y), r.z)), 3.), .6); clear = .20 + .7 * f; }
  if (uLamp.x > 0. && uAlone == 0.) c += base * uLamp * lit;
  color = vec4(shown(c).rgb, clear);
}`
const NOTHING = 'void main() {}'
// A surfer made of light and spray: clear in the middle, bright along the edges.
const GHOST = SKY_GLSL + /* glsl */`
in vec3 vPos, vNormal; out vec4 color; uniform vec3 uCam; uniform float uFaint;
void main() {
  float rim = pow(1. - abs(dot(normalize(vNormal), normalize(uCam - vPos))), 1.3);
  color = vec4((skyAt(vec3(.2, .8, .2), 6.) * 1.7 + uSunColor * .09 + uGlow * .16) * mix(vec3(.62, .97, .93), vec3(1.), rim), uFaint * mix(.48, 1., rim));
}`
const SUN = sunAt(7.2), MORNING = { ...SCENES[0].look, uMist: [0, 1, 0], uSunDir: SUN.dir, uSunColor: SUN.color }      // the light for the pictures on the shelves
// Their sky is painted, pale below and blue above, so they look the same whatever the place and the hour. It is laid out like the real one: skyUv in common.glsl.js.
function paintedSky(w, h) {
  const data = new Float32Array(w * h * 4)
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const up = Math.sin(((j + 0.5) / h) ** 2 * Math.PI / 2), out = Math.sqrt(1 - up * up), a = ((i + 0.5) / w - 0.5) * 2 * Math.PI, sun = Math.max(0, dot([out * Math.cos(a), up, out * Math.sin(a)], SUN.dir)) ** 6
    data.set([0, 1, 2].map(k => mix([1, 1.15, 1.15][k], [0.10, 0.19, 0.37][k], up ** 0.45) + 0.06 * SUN.color[k] * sun), (j * w + i) * 4)
  }
  return data
}

// Turns the points a little to the side and forward, puts their middle at the given place and returns how much of a square they fill. m is a 3x4 matrix in rows.
function present(points, on, m, place) {
  const a = (on === 'back' ? 0 : Math.PI) + 0.42, b = on === 'feet' ? -0.75 : -0.2, [c, s, d, e] = [Math.cos(a), Math.sin(a), Math.cos(b), Math.sin(b)], low = [9, 9, 9], high = [-9, -9, -9]
  m.splice(0, 12, c, 0, s, 0, e * s, d, -e * c, 0, -d * s, e, d * c, 0)
  for (let i = 0; i < points.length; i += 3) for (let r = 0; r < 3; r++) { const x = m[r * 4] * points[i] + m[r * 4 + 1] * points[i + 1] + m[r * 4 + 2] * points[i + 2]; low[r] = Math.min(low[r], x); high[r] = Math.max(high[r], x) }
  place.forEach((x, r) => { m[r * 4 + 3] = x - (low[r] + high[r]) / 2 }); return Math.max(high[0] - low[0], high[1] - low[1]) * 1.12
}

// One program for each print: all of them in one kept a first visitor waiting for a second. What is worn comes first,
// the others follow while the game runs, one at a time.
export function createTailor(sew, prints) {
  const sewn = {}; let latest = null
  const get = print => sewn[print] ??= latest = sew(print)
  return { get, ahead() { const next = prints.find(p => !sewn[p]); if (next && latest.ready) get(next) } }
}

// first: what the surfer wears at the start.
export function createSurfer(gl, { outfit: first = OUTFITS[0], extras: more = [] } = {}) {
  const trimmings = { extras: [HANG, TRIM], 'extras shadow': [HANG, NOTHING] }, trimmed = () => Object.keys(trimmings).map(name => tailor.get(name)), ready = () => trimmed().every(p => p.ready)
  const ghostly = { ghost: [SKIN, GHOST], 'ghost board': [PLANK, GHOST] }, later = { ...trimmings, ...ghostly }
  const tailor = createTailor(name => new Program(gl, name, ...later[name] ?? [SKIN, BODY(name)]), [...Object.keys(ghostly), ...Object.keys(PRINTS), ...Object.keys(trimmings)])
  const deck = new Program(gl, 'board', PLANK, DECK), bodyDark = new Program(gl, 'surfer shadow', SKIN, NOTHING), deckDark = new Program(gl, 'board shadow', PLANK, NOTHING)
  const b = bodyMesh(), morning = { ...MORNING, uSky: texture(gl, 64, 32, 'rgba16f', { data: paintedSky(64, 32), wrap: 'repeatX' }) }
  const skin = mesh(gl, { pos: [0, 3, b.pos], nrm: [1, 3, b.nrm], bones: [2, 4, b.bones], weights: [3, 4, b.weights, { normalized: true }], bare: [4, 3, b.bare], bareNrm: [5, 3, b.bareNrm] }, b.index)
  const paint = texture(gl, SHEET.w, SHEET.h, 'rgba8', { mips: true, aniso: 8 })
  const rig = createRig(), models = {}, model = ({ id }) => models[id] ??= (m => {
    if (m.cloth) { print = texture(gl, 768, 896, 'rgba8', { mips: true, aniso: 8 }); print.update(blanket()); print.mipmap() }
    return mesh(gl, { pos: [0, 3, m.pos], nrm: [1, 3, m.nrm], tint: [2, 4, m.tint], grain: [3, 3, m.grain], place: [4, 3, m.place] }, m.index, { dynamic: m.cloth ? ['pos', 'nrm'] : [] })
  })(extraMesh(id))
  const bend = (id, { pos, nrm }) => { models[id].update('pos', pos); models[id].update('nrm', nrm) }          // cloth is moved point by point
  let plank = null, board = null, body = tailor.get(first.look.print), worn = first, clothes = dress(first)
  const plain = texture(gl, 1, 1, 'rgba8', { data: new Uint8Array([150, 20, 40, 255]) }); let print = plain
  const depth = texture(gl, SHADOW, SHADOW, 'depth', { shadow: true }), fb = target(gl, [], { depth }), bones = new Float32Array(BONES.length * 12), others = new Float32Array(BONES.length * 12)
  let one = {}, two = {}, three = {}, trims = [], light = null
  const sheer = on => { on ? gl.enable(gl.BLEND) : gl.disable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA) }       // for what one can see through
  return {
    tailor, rig, programs: [body, deck, bodyDark, deckDark, ...more.length ? trimmed() : []], uniforms: { uShadow: depth, uShadowMat: ortho(1, 1, 0, 1), uDeck: paint, uHalf: [1, 1], uSkirt: manner().skirt },
    // Where the lantern is that the surfer carries, from the frame's origin, or null.
    get light() { return light },
    // gear: the board, the clothes and the extras, as listed in gear.js. Changing the board paints it, which takes a moment; the rest goes on when its program is ready.
    wear({ board: next = BOARDS[0], outfit = OUTFITS[0], extras = [] } = {}) {
      if (outfit !== worn && tailor.get(outfit.look.print).ready) { worn = outfit; clothes = dress(outfit); body = tailor.get(outfit.look.print) }
      trims = extras.length && ready() ? extras.map(model) : []
      if (gl.parallel) tailor.ahead()                       // other cards would stop the picture while they compile
      if (next === board) return
      const d = boardMesh(next.shape); board = next; plank?.free()
      plank = mesh(gl, { pos: [0, 3, d.pos], nrm: [1, 3, d.nrm] }, d.index)
      const { face, skin, skirt } = manner(next.shape); Object.assign(this.uniforms, { uHalf: [next.shape.half, reachOf(next.shape), face], uSkin: skin, uSkirt: skirt }); paint.update(deckSheet(next)); paint.mipmap()
    },
    // Takes the pose for this frame, dt seconds after the last one, and draws the shadow map.
    prepare(pose, origin, sunDir, gear = {}, dt = 1 / 60) {
      const { board } = pose, at = board.pos.map((x, i) => x - origin[i]), mid = pose.centre ? sub(pose.centre, origin) : add(at, board.up, 0.6)      // the shadow map covers a few metres round this
      boneMatrices(pose.joints, bones, board.pos)
      one = { uBones: bones, uShift: at, uGloss: pose.dry ? 0.4 : 1, uAlone: 0, ...clothes }
      two = { uTurn: [...board.fwd, ...board.up, ...board.right], uShift: at, uGloss: pose.dry ? 0.5 : 1 }
      three = { uShift: sub(rig.update(pose, gear, dt), origin), uPlaces: rig.places, uPrint: print, uGloss: pose.dry ? 0.6 : 1, uAlone: 0 }
      light = rig.light && trims.length ? add(rig.light, three.uShift) : null; if (rig.cloth && models[rig.cloth.id]) bend(rig.cloth.id, rig.cloth)
      const m = this.uniforms.uShadowMat = mul(ortho(REACH, REACH, 0.1, 14), lookAt(add(mid, sunDir, 5), mid))
      fb.bind(); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.depthFunc(gl.LEQUAL); gl.disable(gl.CULL_FACE); gl.clear(gl.DEPTH_BUFFER_BIT)
      bodyDark.use(one, { uViewProj: m }); skin.draw(); deckDark.use(two, { uViewProj: m }); plank.draw()
      if (trims.length) { tailor.get('extras shadow').use(three, { uViewProj: m }); for (const w of trims) w.draw() }
    },
    draw(frame) { body.use(frame, one); skin.draw(); deck.use(frame, two); plank.draw(); if (trims.length) { sheer(true); tailor.get('extras').use(frame, three); for (const w of trims) w.draw(); sheer(false) } },
    // Somebody else on the water, over everything that is drawn by now: { pose, faint }, faint = how much of them there is to be seen.
    haunt(frame, { pose, faint }, origin) {
      const parts = Object.keys(ghostly).map(tailor.get); if (!parts.every(p => p.ready)) return
      const { board } = pose, look = { uShift: sub(board.pos, origin), uFaint: faint, uTurn: [...board.fwd, ...board.up, ...board.right], uBones: others, ...clothes }; boneMatrices(pose.joints, others, board.pos)
      // First only how far away they are, so that no arm shows through the chest.
      gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.depthFunc(gl.LEQUAL); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA)
      for (const seen of [false, true]) { gl.colorMask(seen, seen, seen, seen); if (seen) gl.enable(gl.BLEND); parts[0].use(frame, look); skin.draw(); parts[1].use(frame, look); plank.draw() }
      gl.disable(gl.BLEND)
    },
    // An article without the person in it, for the shelves of the shop: w by h pixels, lowest row first, null while its program is not ready.
    // It faces the morning sun, wherever the surfer is by now. Clothes are shown so many metres down from the collar, an extra as large as it fits.
    picture(frame, article, w, h, metres) {
      const { look } = article, program = tailor.get(look ? look.print : 'extras'); if (!program.ready) return null
      const it = look ? skin : model(article), { cloth } = look ? {} : extraMesh(article.id), paint = texture(gl, w, h, 'rgba8'), depth = texture(gl, w, h, 'depth', { filter: 'nearest' }), fb = target(gl, [paint], { depth }), px = new Uint8ClampedArray(w * h * 4); let mid = 3 + 1.55 - metres / 2
      const turn = [-1, 0, 0, 0, 0, 1, 0, 3, 0, 0, -1, 24], everywhere = n => Float32Array.from({ length: n * 12 }, (_, i) => turn[i % 12])
      if (!look) { mid = 4; metres = present(extraMesh(article.id).pos, article.on, turn, [0, mid, 24]) }
      fb.bind(); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.depthFunc(gl.LEQUAL); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
      const eye = [0, mid, 20.8], view = { uShift: [0, 0, 0], uGloss: 0.4, uAlone: 0.62, uCam: eye, uViewProj: mul(perspective(2 * Math.atan(metres / 2 / 3.2), w / h, 0.1, 50), lookAt(eye, [0, mid, 24])) }
      program.use(frame, morning, view, look ? { ...dress(article), uBones: everywhere(BONES.length) } : { uPlaces: everywhere(PLACES.count), uPrint: print })
      if (cloth) bend(article.id, extraMesh(article.id)); sheer(true); it.draw(); sheer(false)
      gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(px.buffer)); for (const t of [fb, paint, depth]) t.free()
      return px
    },
  }
}
