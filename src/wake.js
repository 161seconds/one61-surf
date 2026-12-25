// Foam the board leaves behind, painted into a map that lies on the water at rest, so the trail rides up and over the wave.
import { Program, mesh, target, texture } from './gl.js'

const SIZE = 512, SPAN = 51.2, LIFE = 6.5
const VERTEX = /* glsl */`
layout(location=0) in vec2 aCorner; uniform vec4 uFrom, uTo; uniform vec2 uTile; out vec2 vAt;
void main() {
  vec2 a = uFrom.xy, b = uTo.xy, d = b - a; float l = length(d); d = l > 1e-4 ? d / l : vec2(1., 0.); vec2 n = vec2(-d.y, d.x);
  float w = mix(uFrom.z, uTo.z, aCorner.x);
  vec2 p = mix(a - d * .06, b + d * .06, aCorner.x) + n * w * aCorner.y; vAt = aCorner;
  gl_Position = vec4((p + uTile) * 2. / ${SPAN} - 1., 0., 1.);
}`
const PAINT = /* glsl */`
in vec2 vAt; out vec4 color; uniform vec4 uFrom, uTo;
void main() {
  float y = abs(vAt.y), rail = smoothstep(.5, .8, y) * smoothstep(1., .85, y), mid = smoothstep(1., .45, y);
  color = vec4(mix(uFrom.w, uTo.w, vAt.x) * max(rail, mid * .88), mid, 0., 1.);
}`
const FADE = 'out vec4 color; uniform float uLoss; void main() { color = vec4(uLoss); }', FULL = 'layout(location=0) in vec2 aCorner; void main() { gl_Position = vec4(aCorner.x * 2. - 1., aCorner.y, 0., 1.); }'

export function createWake(gl) {
  const paint = new Program(gl, 'wake', VERTEX, PAINT), fade = new Program(gl, 'wake fade', FULL, FADE), quad = mesh(gl, { corner: [0, 2, new Float32Array([0, -1, 1, -1, 0, 1, 0, 1, 1, -1, 1, 1])] })
  const map = texture(gl, SIZE, SIZE, 'rgba8', { wrap: 'repeat', mips: true }), fb = target(gl, [map])
  let last = null, owed = 0
  const wrap = v => ((v % SPAN) + SPAN) % SPAN
  return {
    programs: [paint, fade], uniforms: { uWake: map },
    clear() { fb.bind(); gl.disable(gl.SCISSOR_TEST); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); map.mipmap(); last = null },
    // mark: { x, z, width, foam } at the board, or null while it is off the water.
    update(mark, centre, dt) {
      fb.bind(); gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.enable(gl.BLEND)
      owed += dt / LIFE * 255; const loss = Math.floor(owed); owed -= loss
      if (loss) { gl.blendEquation(gl.FUNC_REVERSE_SUBTRACT); gl.blendFunc(gl.ONE, gl.ONE); fade.use({ uLoss: loss / 255 }); quad.draw(); gl.blendEquation(gl.FUNC_ADD) }
      if (mark && last && Math.hypot(mark.x - last.x, mark.z - last.z) < 3) {
        gl.blendEquation(gl.MAX)
        const x = wrap(last.x), z = wrap(last.z), from = [x, z, last.width, last.foam], to = [x + mark.x - last.x, z + mark.z - last.z, mark.width, mark.foam]
        for (const i of [-SPAN, 0, SPAN]) for (const j of [-SPAN, 0, SPAN]) {
          if (x + i < -2 || x + i > SPAN + 2 || z + j < -2 || z + j > SPAN + 2) continue
          paint.use({ uFrom: from, uTo: to, uTile: [i, j] }); quad.draw()
        }
        gl.blendEquation(gl.FUNC_ADD)
      }
      gl.disable(gl.BLEND); map.mipmap()
      last = mark
      this.uniforms.uWakeBox = [centre[0], centre[1], SPAN, 0]
    },
  }
}
