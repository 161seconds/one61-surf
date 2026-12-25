// The coast: seabed, sand, dunes and forested hills, repeating every WORLD metres along the beach.
import { WORLD } from './wave.js'
import { Program, mesh } from './gl.js'
import { fbm, mix, noise, smooth } from './math.js'
import { BAY_GLSL, SHADOW_GLSL, SKY_GLSL } from './shaders/common.glsl.js'
import { WAVE_GLSL } from './shaders/wave.glsl.js'

const COLS = 320

// Height of the land z metres behind the shoreline.
export function landHeight(x, z) {
  const u = x / WORLD
  const beach = 3.1 * (1 - Math.exp(-z * 0.033))
  const dunes = smooth(24, 52, z) * (1 - smooth(120, 200, z)) * (noise(u * 34, z / 17, 34) * 1.5 + noise(u * 90, z / 7, 90) * 0.35)
  const ridge = 1 - Math.abs(fbm(u * 5, z / 330 + 3, 5, 5) * 2 - 1)
  const hills = smooth(95, 520, z) * (18 + 165 * ridge ** 1.7 * (0.45 + 0.9 * noise(u * 3, 0.5, 3)))
  return beach + dunes + hills + smooth(90, 200, z) * 5 * noise(u * 40, z / 25, 40)
}

const VERTEX = BAY_GLSL + WAVE_GLSL + /* glsl */`
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNormal;
uniform mat4 uViewProj; uniform float uTile;
out vec3 vPos, vNormal, vGround;
void main() {
  vec3 p = aPos + vec3((uTile + float(gl_InstanceID) - 1.) * ${WORLD}., 0., 0.); float d = abs(p.x - uCam.x);
  vNormal = aNormal;
  if (p.z < 0.) {                        // the seabed comes from the wave's own table, so it moves when the player shapes it
    float s = -p.z, h = lutRow(0, s).w;
    p.y -= min(h, s * .19); vNormal.z -= (lutRow(0, s + .5).w - lutRow(0, s - .5).w) * aNormal.y;
  } else p.y = mix(p.y, -6., smoothstep(1350., 1950., d));      // the bay ends in a headland
  vGround = p; vPos = bay(p); gl_Position = uViewProj * vec4(vPos, 1.);
}`

const FRAGMENT = WAVE_GLSL + SKY_GLSL + SHADOW_GLSL + /* glsl */`
in vec3 vPos, vNormal, vGround; out vec4 color;
uniform sampler2D uNoise, uFoam; uniform vec3 uCam; uniform float uTime;
void main() {
  vec3 view = vPos - uCam; float dist = length(view); vec2 p = vGround.xz;
  if (vPos.y < -1. && dist > 110.) { color = vec4(skyAt(vec3(.2, .8, .2), 6.) * .3 + uSunColor * uSunDir.y * .05, 1.); return; }   // far seabed: nobody can see it
  vec4 n1 = texture(uNoise, p * ${21 / 1024}), n2 = texture(uNoise, p * ${140 / 1024}), n3 = texture(uNoise, p * ${931 / 1024}), n4 = texture(uNoise, p / 512.);
  vec3 N = normalize(vNormal);
  float grain = (n2.r - .5) * .5 + (n3.g - .5) * .5, near = exp(-dist / 90.);
  float under = smoothstep(.2, 1.4, -vPos.y);
  vec3 sand = mix(mix(vec3(.66, .52, .35), vec3(.78, .65, .47), n1.r), vec3(.80, .74, .58), under) * (1. + grain * .22);
  // Vegetation creeps over the dunes and covers the hills.
  float green = smoothstep(38., 62., p.y + (n1.g - .5) * 26. + (n2.r - .5) * 12.);
  float forest = smoothstep(95., 170., p.y + (n1.b - .5) * 50.);
  vec3 grass = mix(vec3(.13, .19, .05), vec3(.27, .29, .09), n2.g * .6 + n1.b * .4);
  float crown = texture(uNoise, p * ${11 / 1024}).r * .5 + texture(uNoise, p * ${25 / 1024}).g * .3 + n1.a * .2;
  vec3 trees = mix(vec3(.018, .055, .016), vec3(.075, .15, .032), smoothstep(.25, .8, crown)) * mix(.8, 1.25, n4.r);
  vec3 base = mix(mix(sand, grass, green), trees, forest);
  N = normalize(N + vec3(n2.r - .5, 0., n2.g - .5) * .35 * near * (1. - forest) + vec3(crown - .5, 0., n1.a - .5) * 1.3 * forest);
  float gloss = 0.;
  if (p.y < 14.) {
    float wash = 1. - smoothstep(2., 7.5 + 2. * sin(uTime * .55 + p.x * .018408), p.y + (n1.r - .5) * 3.);
    base *= mix(vec3(1.), vec3(.50, .47, .45), wash * (1. - under)); gloss = wash * step(0., vPos.y + .25);
  }
  float depth = max(0., -vPos.y);
  float reef = smoothstep(1., 2.6, depth) * smoothstep(.44, .62, n4.g * .5 + n1.r * .36 + n2.g * .14);
  base = mix(base, vec3(.16, .15, .10) * (.6 + n2.r), reef * .8);
  vec3 sky = skyAt(normalize(vec3(N.x, max(N.y, .15), N.z)), 6.5);
  float sun = max(dot(N, uSunDir), 0.) * mix(.12, 1., propShade(p)) * riderShadow(vPos);
  if (depth > 0.) {   // sunlight focused by the ripples above
    float a = texture(uFoam, p * ${146 / 1024} + uTime * .017).r, b = texture(uFoam, p * ${197 / 1024} - uTime * .021).r;
    sun *= .55 + 1.8 * pow(min(a, b) * 1.25, 3.) * exp(-depth * .25);
  }
  vec3 c = base * (sky * 1.05 + uSunColor * sun / PI);
  vec3 V = -view / dist;
  c = mix(c, skyAt(normalize(reflect(-V, normalize(mix(N, vec3(0., 1., 0.), .7)))), 4.), gloss * (.06 + .7 * pow(1. - max(V.y, 0.), 6.)));
  color = vec4(haze(c, view, dist), 1.);
}`

export function createBeach(gl, shadeGlsl) {
  const draw = new Program(gl, 'land', VERTEX, shadeGlsl + FRAGMENT)
  const rows = []
  for (let z = -22000; z < -140; z *= 0.62) rows.push(z)
  for (let z = -130; z < -12; z += 4) rows.push(z)
  for (let z = -12; z < 0; z += 1.6) rows.push(z)
  for (let z = 0; z < 26; z += 1.6) rows.push(z)
  for (let z = 26, d = 2; z < 900; z += d, d *= 1.055) rows.push(z)
  const R = rows.length, C = COLS + 1, pos = new Float32Array(R * C * 3), nrm = new Float32Array(R * C * 3), idx = new Uint32Array((R - 1) * COLS * 6)
  const height = (x, z) => z < 0 ? -0.35 * noise(x / WORLD * 60, z / 9, 60) * smooth(4, 20, -z) : landHeight(x, z)
  rows.forEach((z, j) => {
    for (let i = 0; i < C; i++) {
      const x = i / COLS * WORLD, k = (j * C + i) * 3, y = height(x, z), e = z > 95 ? 6 : 1.2
      pos.set([x, y, z], k)
      const nx = height(x - e, z) - height(x + e, z), nz = height(x, z - e) - height(x, z + e), l = Math.hypot(nx, 2 * e, nz)
      nrm.set([nx / l, 2 * e / l, nz / l], k)
    }
  })
  for (let j = 0, k = 0; j < R - 1; j++) for (let i = 0; i < COLS; i++) { const p = j * C + i, q = p + C; idx.set([p, q, p + 1, p + 1, q, q + 1], k); k += 6 }
  const land = mesh(gl, { pos: [0, 3, pos], nrm: [1, 3, nrm], tile: [2, 1, new Float32Array(3), { divisor: 1 }] }, idx)
  return {
    programs: [draw],
    draw(frame) { draw.use(frame, { uTile: Math.round(frame.uCam[0] / WORLD - 0.35) }); land.draw(3) },
  }
}
