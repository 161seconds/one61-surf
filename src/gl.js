// The few WebGL2 helpers everything else is built on.
export function createGL(canvas) {
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance' })
  if (!gl) throw new Error('Trình duyệt chưa bật WebGL2.')
  if (!gl.getExtension('EXT_color_buffer_float')) throw new Error('Card màn hình không vẽ được texture số thực (EXT_color_buffer_float).')
  gl.getExtension('OES_texture_float_linear')
  gl.parallel = gl.getExtension('KHR_parallel_shader_compile')
  gl.aniso = gl.getExtension('EXT_texture_filter_anisotropic')
  gl.emptyVao = gl.createVertexArray()
  return gl
}

const HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D; precision highp sampler2DArray;
`
// Covers the screen at the far plane.
export const FULLSCREEN = `out vec2 vUv;
void main() { vUv = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); gl_Position = vec4(vUv * 2. - 1., 1., 1.); }`

const SAMPLERS = new Set([0x8B5E, 0x8DC1, 0x8B62])   // sampler2D, sampler2DArray, sampler2DShadow
const SETTERS = {
  0x1404: (gl, l, v) => gl.uniform1i(l, v), 0x8B56: (gl, l, v) => gl.uniform1i(l, v),
  0x1406: (gl, l, v) => v.length ? gl.uniform1fv(l, v) : gl.uniform1f(l, v),
  0x8B50: (gl, l, v) => gl.uniform2fv(l, v), 0x8B51: (gl, l, v) => gl.uniform3fv(l, v), 0x8B52: (gl, l, v) => gl.uniform4fv(l, v),
  0x8B5B: (gl, l, v) => gl.uniformMatrix3fv(l, false, v), 0x8B5C: (gl, l, v) => gl.uniformMatrix4fv(l, false, v),
}

export class Program {
  constructor(gl, name, vs, fs) {
    this.gl = gl; this.name = name
    const p = this.p = gl.createProgram()
    this.shaders = [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]].map(([type, src]) => {
      const s = gl.createShader(type); gl.shaderSource(s, HEAD + src); gl.compileShader(s); gl.attachShader(p, s); return s
    })
    gl.linkProgram(p)
  }
  get ready() { return this.done ||= !this.gl.parallel || this.gl.getProgramParameter(this.p, 0x91B1) !== false }   // COMPLETION_STATUS_KHR
  link() {
    const { gl, p } = this
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
      const log = this.shaders.map(s => gl.getShaderInfoLog(s)).join('\n') + gl.getProgramInfoLog(p)
      throw new Error(`Shader "${this.name}" lỗi:\n${log}`)
    }
    this.uniforms = new Map(); let unit = 0
    for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) {
      const { name, type, size } = gl.getActiveUniform(p, i), loc = gl.getUniformLocation(p, name)
      this.uniforms.set(name.replace('[0]', ''), { loc, type, size, unit: SAMPLERS.has(type) ? unit++ : -1 })
    }
    gl.useProgram(p)
    for (const u of this.uniforms.values()) if (u.unit >= 0) gl.uniform1i(u.loc, u.unit)
  }
  // Values the shader does not use are skipped, so one shared set can feed every program.
  use(...sets) {
    const { gl } = this
    if (!this.uniforms) this.link()
    gl.useProgram(this.p)
    for (const set of sets) for (const name in set) {
      const u = this.uniforms.get(name), v = set[name]
      if (!u) continue
      if (u.unit >= 0) { gl.activeTexture(gl.TEXTURE0 + u.unit); gl.bindTexture(v.target, v.tex) }
      else SETTERS[u.type](gl, u.loc, v)
    }
    return this
  }
}

const FORMATS = gl => ({
  rgba32f: [gl.RGBA32F, gl.RGBA, gl.FLOAT], rgba16f: [gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT], rgba8: [gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE],
  r8: [gl.R8, gl.RED, gl.UNSIGNED_BYTE], r11: [gl.R11F_G11F_B10F, gl.RGB, gl.HALF_FLOAT],
  depth: [gl.DEPTH_COMPONENT24, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT],
})

export function texture(gl, w, h, format, { data = null, layers = 0, filter = 'linear', wrap = 'clamp', mips = false, aniso = 1, shadow = false } = {}) {
  const [internal, fmt, type] = FORMATS(gl)[format], target = layers ? gl.TEXTURE_2D_ARRAY : gl.TEXTURE_2D, tex = gl.createTexture()
  gl.bindTexture(target, tex)
  const levels = mips ? Math.floor(Math.log2(Math.max(w, h))) + 1 : 1
  if (layers) gl.texStorage3D(target, levels, internal, w, h, layers)
  else gl.texStorage2D(target, levels, internal, w, h)
  if (data) gl.texSubImage2D(target, 0, 0, 0, w, h, fmt, data instanceof Float32Array ? gl.FLOAT : type, data)      // the card packs floats into half floats by itself
  const mag = filter === 'linear' ? gl.LINEAR : gl.NEAREST
  gl.texParameteri(target, gl.TEXTURE_MAG_FILTER, mag)
  gl.texParameteri(target, gl.TEXTURE_MIN_FILTER, mips ? gl.LINEAR_MIPMAP_LINEAR : mag)
  const edge = wrap === 'repeat' ? gl.REPEAT : gl.CLAMP_TO_EDGE, [ws, wt] = wrap === 'repeatX' ? [gl.REPEAT, gl.CLAMP_TO_EDGE] : [edge, edge]
  gl.texParameteri(target, gl.TEXTURE_WRAP_S, ws); gl.texParameteri(target, gl.TEXTURE_WRAP_T, wt)
  if (aniso > 1 && gl.aniso) gl.texParameterf(target, gl.aniso.TEXTURE_MAX_ANISOTROPY_EXT, aniso)
  if (shadow) gl.texParameteri(target, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE)
  return { tex, target, w, h, layers, update(d) { gl.bindTexture(target, tex); gl.texSubImage2D(target, 0, 0, 0, w, h, fmt, type, d) },
    mipmap() { gl.bindTexture(target, tex); gl.generateMipmap(target) }, free() { gl.deleteTexture(tex) } }
}

// Framebuffer over textures; pass layer to draw into one slice of texture arrays.
export function target(gl, colors, { depth = null, layer = -1 } = {}) {
  const fb = gl.createFramebuffer(), { w, h } = colors[0] ?? depth
  gl.bindFramebuffer(gl.FRAMEBUFFER, fb)
  colors.forEach((c, i) => layer >= 0 ? gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, c.tex, 0, layer)
    : gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, c.tex, 0))
  if (depth) gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, depth.tex, 0)
  gl.drawBuffers(colors.length ? colors.map((_, i) => gl.COLOR_ATTACHMENT0 + i) : [gl.NONE])
  const status = gl.checkFramebufferStatus(gl.FRAMEBUFFER)
  if (status !== gl.FRAMEBUFFER_COMPLETE) throw new Error(`Framebuffer lỗi 0x${status.toString(16)}`)
  return { fb, w, h, colors, bind() { gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.viewport(0, 0, w, h) }, free() { gl.deleteFramebuffer(fb) } }
}

// attributes: { name: [location, size, typedArray, { divisor, normalized }] }
export function mesh(gl, attributes, index, { dynamic = [] } = {}) {
  const vao = gl.createVertexArray(), buffers = {}
  gl.bindVertexArray(vao)
  let count = 0, instances = 0
  for (const [name, [loc, size, data, { divisor = 0, normalized = false } = {}]] of Object.entries(attributes)) {
    const b = buffers[name] = gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, dynamic.includes(name) ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW)
    gl.enableVertexAttribArray(loc)
    gl.vertexAttribPointer(loc, size, data instanceof Uint8Array ? gl.UNSIGNED_BYTE : gl.FLOAT, normalized, 0, 0)
    if (divisor) { gl.vertexAttribDivisor(loc, divisor); instances = data.length / size } else count = data.length / size
  }
  if (index) { gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, buffers.index = gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, index, gl.STATIC_DRAW); count = index.length }
  gl.bindVertexArray(null)
  const type = index instanceof Uint16Array ? gl.UNSIGNED_SHORT : gl.UNSIGNED_INT
  return { count, instances,
    update(name, data) { gl.bindBuffer(gl.ARRAY_BUFFER, buffers[name]); gl.bufferSubData(gl.ARRAY_BUFFER, 0, data) },
    free() { gl.deleteVertexArray(vao); Object.values(buffers).forEach(b => gl.deleteBuffer(b)) },
    draw(n = instances) {
      gl.bindVertexArray(vao)
      if (instances) { if (n) index ? gl.drawElementsInstanced(gl.TRIANGLES, count, type, 0, n) : gl.drawArraysInstanced(gl.TRIANGLES, 0, count, n) }
      else index ? gl.drawElements(gl.TRIANGLES, count, type, 0) : gl.drawArrays(gl.TRIANGLES, 0, count)
    } }
}

export function fullscreen(gl) { gl.bindVertexArray(gl.emptyVao); gl.drawArrays(gl.TRIANGLES, 0, 3) }
