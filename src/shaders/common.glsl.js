// The shoreline is straight for the physics; far away both ends of the beach bend round into a bay.
export const BAY_GLSL = /* glsl */`
uniform vec3 uCam;
vec3 bay(vec3 p) {
  float d = max(abs(p.x - uCam.x) - 130., 0.);
  p.z -= d < 900. ? d * d / 1650. : 490.9 + (d - 900.) * 1.0909;
  return p;
}
`
export const NOISE_GLSL = /* glsl */`
uint pcg(uint v) { uint s = v * 747796405u + 2891336453u; uint w = ((s >> ((s >> 28u) + 4u)) ^ s) * 277803737u; return (w >> 22u) ^ w; }
vec2 hash22(ivec2 p) { uint a = pcg(uint(p.x) + pcg(uint(p.y))); return vec2(a, pcg(a)) * (1. / 4294967295.); }
float hash12(ivec2 p) { return float(pcg(uint(p.x) + pcg(uint(p.y)))) * (1. / 4294967295.); }
// Value noise that repeats every "wrap" cells.
float vnoise(vec2 p, int wrap) {
  ivec2 i = ivec2(floor(p)); vec2 f = fract(p); f = f * f * f * (f * (f * 6. - 15.) + 10.);
  ivec2 a = ((i % wrap) + wrap) % wrap, b = (a + 1) % wrap;
  return mix(mix(hash12(a), hash12(ivec2(b.x, a.y)), f.x), mix(hash12(ivec2(a.x, b.y)), hash12(b), f.x), f.y);
}
float fbm(vec2 p, int wrap, int octaves) {
  float s = 0., a = .5;
  for (int i = 0; i < octaves; i++) { s += a * vnoise(p, wrap); p *= 2.; wrap *= 2; a *= .5; }
  return s / (1. - 2. * a);
}
// Distances to the nearest and second nearest cell point.
vec2 worley(vec2 p, int wrap) {
  ivec2 c = ivec2(floor(p)); vec2 f = fract(p), d = vec2(9.);
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    ivec2 o = ivec2(x, y);
    float l = length(vec2(o) + hash22(((c + o) % wrap + wrap) % wrap) - f);
    if (l < d.x) d = vec2(l, d.x); else if (l < d.y) d.y = l;
  }
  return d;
}
`
// Shadow the surfer and the board throw, from a small depth map drawn from the sun.
export const SHADOW_GLSL = /* glsl */`
uniform highp sampler2DShadow uShadow; uniform mat4 uShadowMat;
float riderShadow(vec3 p) {
  vec3 s = (uShadowMat * vec4(p, 1.)).xyz * .5 + .5;
  if (any(lessThan(s, vec3(.01))) || any(greaterThan(s, vec3(.99)))) return 1.;
  s.z -= .0035; vec2 e = vec2(.0013, .0005);
  return (texture(uShadow, vec3(s.xy + e.xy, s.z)) + texture(uShadow, vec3(s.xy - e.xy, s.z)) + texture(uShadow, vec3(s.xy + e.yx * vec2(-1., 1.) * vec2(1., 2.6), s.z)) + texture(uShadow, vec3(s.xy - e.yx * vec2(-1., 1.) * vec2(1., 2.6), s.z))) * .25;
}
`
// Lines through the whole numbers of g, as thin as a pixel; where they would run together they fade away. For fragment shaders only.
export const LINES_GLSL = /* glsl */`
float lines(vec2 g) { vec2 w = max(fwidth(g), 1e-5), l = smoothstep(1.7, .5, abs(fract(g - .5) - .5) / w) * smoothstep(.5, .16, w); return max(l.x, l.y); }
`
// Warm light of the lanterns nearest to the camera, on a surface at p that faces N.
export const LAMPS = 8
export const LAMP_GLSL = /* glsl */`
uniform vec3 uLamp, uLamps[${LAMPS}];
vec3 lampLight(vec3 p, vec3 N) {
  float sum = 0.; if (uLamp.x > 0.) for (int i = 0; i < ${LAMPS}; i++) { vec3 d = uLamps[i] - p; float r2 = dot(d, d); sum += (.25 + .75 * max(0., dot(N, d) * inversesqrt(r2))) / (r2 + .8); }
  return sum * uLamp;
}
`
export const SKY_GLSL = /* glsl */`
uniform sampler2D uSky;
uniform vec3 uSunDir, uSunColor, uMist, uGlow; uniform vec2 uHaze;   // uGlow: what plankton shines with where the water is stirred, nothing by day
const float PI = 3.14159265;
// The sky panorama keeps most of its rows near the horizon.
vec2 skyUv(vec3 d) { return vec2(atan(d.z, d.x) / (2. * PI) + .5, sqrt(asin(clamp(d.y, 0., 1.)) / (PI * .5))); }
vec3 skyAt(vec3 d, float lod) { return textureLod(uSky, skyUv(d), lod).rgb; }
// Haze: far things fade into the sky colour right behind them, sooner where mist lies on the water (thickness, how fast it thins out upwards, height of the eye).
vec3 haze(vec3 color, vec3 toPoint, float dist) {
  vec3 d = toPoint / dist; float mist = 0.;
  if (uMist.x > 0.) { float k = toPoint.y * uMist.y; mist = uMist.x * dist * exp(-uMist.y * uMist.z) * (abs(k) < .01 ? 1. - .5 * k : (1. - exp(-k)) / k); }
  float a = 1. - exp(-dist / uHaze.x - dist * dist / uHaze.y - mist);
  return mix(color, skyAt(normalize(vec3(d.x, max(d.y, 0.) + .012, d.z)), 3.), a);
}
`
