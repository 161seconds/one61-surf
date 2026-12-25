// Draws the surfer and the board, and the little shadow map they cast onto themselves and the water.
import { BONES, bodyMesh, boneMatrices } from './body.js'
import { BOARD, boardMesh } from './board.js'
import { Program, mesh, target, texture } from './gl.js'
import { add, lookAt, mul, ortho } from './math.js'
import { SHADOW_GLSL, SKY_GLSL } from './shaders/common.glsl.js'
import { WAVE_GLSL } from './shaders/wave.glsl.js'
import { GLOW_GLSL } from './water.js'

const SHADOW = 1024, REACH = 3.4
const SKIN = /* glsl */`
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNormal; layout(location=2) in vec4 aBones; layout(location=3) in vec4 aWeights;
uniform vec4 uBones[${BONES.length * 3}]; uniform mat4 uViewProj; uniform vec3 uShift;
out vec3 vPos, vNormal, vBind;
void main() {
  vec4 a = vec4(0.), b = a, c = a;
  for (int i = 0; i < 4; i++) { int k = int(aBones[i] + .5) * 3; a += uBones[k] * aWeights[i]; b += uBones[k + 1] * aWeights[i]; c += uBones[k + 2] * aWeights[i]; }
  vec4 p = vec4(aPos, 1.); vBind = aPos;
  vPos = vec3(dot(a, p), dot(b, p), dot(c, p)) + uShift; vNormal = vec3(dot(a.xyz, aNormal), dot(b.xyz, aNormal), dot(c.xyz, aNormal));
  gl_Position = uViewProj * vec4(vPos, 1.);
}`
const PLANK = /* glsl */`
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNormal;
uniform mat3 uTurn; uniform vec3 uShift; uniform mat4 uViewProj; out vec3 vPos, vNormal, vBind;
void main() { vBind = aPos; vPos = uTurn * aPos + uShift; vNormal = uTurn * aNormal; gl_Position = uViewProj * vec4(vPos, 1.); }`

const LIGHT = WAVE_GLSL + SKY_GLSL + SHADOW_GLSL + GLOW_GLSL + /* glsl */`
in vec3 vPos, vNormal, vBind; out vec4 color;
uniform vec3 uCam;
// Sun, sky, turquoise light bouncing off the water, and a wet shine.
vec3 shade(vec3 base, vec3 N, float shine, float soft) {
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
const BODY = LIGHT + /* glsl */`
float star(vec2 p, float r) {      // > 0 inside a five-pointed star
  float a = atan(p.x, p.y), s = PI / 5.; a = abs(mod(a + s, 2. * s) - s); vec2 q = length(p) * vec2(sin(a), cos(a));
  vec2 tip = vec2(0., r), dip = r * .382 * vec2(sin(s), cos(s)), e = dip - tip; vec2 n = normalize(vec2(-e.y, e.x));
  return -dot(q - tip, n) * sign(dot(-tip, n)) * -1.;
}
void main() {
  vec3 p = vBind, N = normalize(vNormal); float ax = abs(p.x), front = step(0., p.z);
  float arm = step(.186, ax) * step(.7, p.y), alongArm = (ax - .17) * .702 - (p.y - 1.41) * .712;
  vec3 skin = mix(vec3(.50, .27, .165), vec3(.56, .31, .20), smoothstep(1.5, 1.7, p.y));
  vec3 base = skin; float shine = .75, soft = .25;
  // Red rash guard with a gold star, dark board shorts with a gold side seam.
  float shirt = edge(p.y - 1.0) * edge(1.476 - p.z * .28 - p.y) * (1. - arm * edge(alongArm - .215));
  vec3 cloth = vec3(.60, .016, .022);
  cloth = mix(cloth, vec3(.95, .60, .03), edge(star(vec2(p.x, p.y - mix(1.285, 1.315, front)), mix(.088, .066, front))) * (1. - arm));
  cloth = mix(cloth, vec3(.95, .60, .03), arm * edge(alongArm - .195));
  base = mix(base, cloth, shirt); shine = mix(shine, .22, shirt);
  float shorts = (1. - edge(p.y - 1.0)) * edge(p.y - .637) * step(ax, .3);
  vec3 trunk = mix(vec3(.018, .032, .070), vec3(.95, .60, .03), edge(.011 - abs(p.z + .004)) * step(.1, ax) * step(p.y, .95));
  trunk = mix(trunk, vec3(.05, .09, .17), edge(p.y - .982));
  base = mix(base, trunk, shorts); shine = mix(shine, .3, shorts);
  // Head: hair, brows, eyes, mouth.
  if (p.y > 1.5) {
    float hair = max(max(edge(p.y - 1.692 + max(0., .06 - p.z) * .35), edge(.004 - p.z) * edge(p.y - 1.612)), edge(-.03 - p.z) * edge(p.y - 1.552));
    base = mix(base, vec3(.012, .010, .009), hair); shine = mix(shine, .9, hair); soft = mix(soft, .05, hair);
    if (p.z > .04) {
      vec2 e = vec2(ax - .030, p.y - 1.632);
      base = mix(base, vec3(.75), edge(1. - length(e / vec2(.0145, .0065)))); base = mix(base, vec3(.02, .012, .01), edge(1. - length(e / vec2(.0062, .0066))));
      base = mix(base, vec3(.03, .02, .015), edge(1. - length((e - vec2(.002, .0165 - ax * .08)) / vec2(.018, .0042))));
      base = mix(base, vec3(.38, .13, .10), edge(1. - length(vec2(p.x, p.y - 1.572) / vec2(.022, .0055))));
    }
  }
  color = vec4(shade(base, N, shine, soft), 1.);
}`
const DECK = LIGHT + /* glsl */`
uniform sampler2D uNoise;
float almond(vec2 p, float l, float h) { p = abs(p); return h * (1. - p.x * p.x / (l * l)) - p.y; }
void main() {
  vec3 p = vBind, N = normalize(vNormal);
  float t = p.x / ${BOARD.half}, az = abs(p.z), lie = t > 0. ? .15 * pow(t, 2.6) : .06 * pow(-t, 2.4);
  bool deck = p.y > lie + .004;
  vec3 cream = vec3(.80, .72, .55), ochre = vec3(.47, .055, .022), ink = vec3(.02, .035, .06), gold = vec3(.86, .50, .05);
  float bow = p.x - .50 + az * az * 6., stern = -p.x - .70 + az * az * 3.;
  vec3 c = deck ? cream : ochre;
  if (deck) {
    c = mix(c, vec3(.30, .17, .08), edge(.004 - az));                                     // stringer
    c = mix(c, ochre, edge(bow)); c = mix(c, ink, edge(.006 - abs(bow + .022))); c = mix(c, ochre, edge(stern)); c = mix(c, ink, edge(.005 - abs(stern + .02)));
  } else c = mix(c, cream, edge(-.62 - p.x));
  // Painted eyes, as on the bows of fishing boats along this coast.
  vec2 e = deck ? vec2(p.x - .70, az - .092) : vec2(p.x - .55, az - .12); float turn = deck ? -.42 : -.22; e = mat2(cos(turn), -sin(turn), sin(turn), cos(turn)) * e; if (!deck) e *= .72;
  c = mix(c, ink, edge(almond(e, .112, .050))); c = mix(c, vec3(.9, .88, .8), edge(almond(e, .098, .040))); c = mix(c, ink, edge(.026 - length(e - vec2(.004, 0.)))); c = mix(c, vec3(.9), edge(.007 - length(e - vec2(.014, .010))));
  float wax = deck ? smoothstep(.75, .2, abs(p.x + .1)) * smoothstep(.2, .1, az) : 0.; wax *= .4 + .6 * texture(uNoise, p.xz * 1.3).r;
  c = mix(c, c * .93 + .05, wax);
  if (p.y < lie - .05) c = ink;
  color = vec4(shade(c, N, mix(1.3, .35, wax), .05), 1.);
}`
const NOTHING = 'void main() {}'

export function createSurfer(gl) {
  const body = new Program(gl, 'surfer', SKIN, BODY), deck = new Program(gl, 'board', PLANK, DECK), bodyDark = new Program(gl, 'surfer shadow', SKIN, NOTHING), deckDark = new Program(gl, 'board shadow', PLANK, NOTHING)
  const b = bodyMesh(), d = boardMesh()
  const skin = mesh(gl, { pos: [0, 3, b.pos], nrm: [1, 3, b.nrm], bones: [2, 4, b.bones], weights: [3, 4, b.weights, { normalized: true }] }, b.index)
  const plank = mesh(gl, { pos: [0, 3, d.pos], nrm: [1, 3, d.nrm] }, d.index)
  const depth = texture(gl, SHADOW, SHADOW, 'depth', { shadow: true }), fb = target(gl, [], { depth }), bones = new Float32Array(BONES.length * 12)
  let one = {}, two = {}
  return {
    programs: [body, deck, bodyDark, deckDark], uniforms: { uShadow: depth, uShadowMat: ortho(1, 1, 0, 1) },
    // Takes the pose for this frame and draws the shadow map.
    prepare(pose, origin, sunDir) {
      const { board } = pose, at = board.pos.map((x, i) => x - origin[i]), mid = add(at, board.up, 0.6)
      boneMatrices(pose.joints, bones, board.pos)
      one = { uBones: bones, uShift: at }
      two = { uTurn: [...board.fwd, ...board.up, ...board.right], uShift: at }
      const m = this.uniforms.uShadowMat = mul(ortho(REACH, REACH, 0.1, 14), lookAt(add(mid, sunDir, 5), mid))
      fb.bind(); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.depthFunc(gl.LEQUAL); gl.disable(gl.CULL_FACE); gl.clear(gl.DEPTH_BUFFER_BIT)
      bodyDark.use(one, { uViewProj: m }); skin.draw(); deckDark.use(two, { uViewProj: m }); plank.draw()
    },
    draw(frame) { body.use(frame, one); skin.draw(); deck.use(frame, two); plank.draw() },
  }
}
