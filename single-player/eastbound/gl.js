// A small WebGL2 toolkit: programs, meshes, textures and render targets. Nothing here knows about the game.
export let gl, caps

export function start(canvas) {
  gl = canvas.getContext('webgl2', { antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance', preserveDrawingBuffer: false })
  if (!gl) return false
  const f = gl.getExtension('EXT_color_buffer_float'), h = gl.getExtension('EXT_color_buffer_half_float')
  const aniso = gl.getExtension('EXT_texture_filter_anisotropic')
  caps = {
    hdr: !!(f || h),
    aniso: aniso ? { e: aniso.TEXTURE_MAX_ANISOTROPY_EXT, max: gl.getParameter(aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT) } : null,
    msaa: 1, max: gl.getParameter(gl.MAX_TEXTURE_SIZE)
  }
  const kinds = gl.getInternalformatParameter(gl.RENDERBUFFER, caps.hdr ? gl.RGBA16F : gl.RGBA8, gl.SAMPLES)
  caps.msaa = kinds && kinds.length ? Math.max(...kinds) : 1
  gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE)
  return true
}

// ---------- programs ----------
const HEAD = '#version 300 es\nprecision highp float;\nprecision highp int;\nprecision highp sampler2D;\n'
let frameSize = 0
export const FRAME = 0, BIKE = 1

export function program(name, vs, fs, defines = '') {
  const make = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, HEAD + defines + src); gl.compileShader(s); return s }
  const p = gl.createProgram(), a = make(gl.VERTEX_SHADER, vs), b = make(gl.FRAGMENT_SHADER, fs)
  gl.attachShader(p, a); gl.attachShader(p, b)
  return { name, p, a, b, u: null, slots: {} }
}
// Checking a program is the slow part, so all of them are started first and checked afterwards.
export function finish(pr) {
  gl.linkProgram(pr.p)
}
export function settle(pr) {
  if (!gl.getProgramParameter(pr.p, gl.LINK_STATUS)) {
    throw new Error(`${pr.name}: ${gl.getShaderInfoLog(pr.a) || ''}${gl.getShaderInfoLog(pr.b) || ''}${gl.getProgramInfoLog(pr.p) || ''}`)
  }
  pr.u = {}
  const n = gl.getProgramParameter(pr.p, gl.ACTIVE_UNIFORMS)
  let unit = 0
  gl.useProgram(pr.p)
  for (let i = 0; i < n; i++) {
    const info = gl.getActiveUniform(pr.p, i), nm = info.name.replace(/\[0\]$/, ''), loc = gl.getUniformLocation(pr.p, info.name)
    if (!loc) continue
    pr.u[nm] = loc
    if (info.type === gl.SAMPLER_2D) { pr.slots[nm] = unit; gl.uniform1i(loc, unit); unit++ }
  }
  const block = gl.getUniformBlockIndex(pr.p, 'Frame')
  if (block !== gl.INVALID_INDEX) gl.uniformBlockBinding(pr.p, block, FRAME)
}
export const shared = {} // pictures every program can look at, such as the shape of the road
export function use(pr, textures) {
  gl.useProgram(pr.p)
  for (const k in shared) if (k in pr.slots) { gl.activeTexture(gl.TEXTURE0 + pr.slots[k]); gl.bindTexture(gl.TEXTURE_2D, shared[k].tex) }
  if (textures) for (const k in textures) if (k in pr.slots && textures[k]) { gl.activeTexture(gl.TEXTURE0 + pr.slots[k]); gl.bindTexture(gl.TEXTURE_2D, textures[k].tex || textures[k]) }
}

// ---------- shared numbers every shader can read ----------
export function frameBuffer(floats) {
  frameSize = floats
  const b = gl.createBuffer()
  gl.bindBuffer(gl.UNIFORM_BUFFER, b)
  gl.bufferData(gl.UNIFORM_BUFFER, floats * 4, gl.DYNAMIC_DRAW)
  gl.bindBufferBase(gl.UNIFORM_BUFFER, FRAME, b)
  return { b, data: new Float32Array(floats) }
}
export function sendFrame(f, from = 0, count = frameSize) {
  gl.bindBuffer(gl.UNIFORM_BUFFER, f.b)
  gl.bufferSubData(gl.UNIFORM_BUFFER, from * 4, f.data, from, count)
}

// ---------- meshes ----------
// parts: [{loc, size, type, norm, data|buffer, stride, offset, div}]
export function mesh(parts, index, opts = {}) {
  const vao = gl.createVertexArray()
  gl.bindVertexArray(vao)
  const buffers = []
  for (const a of parts) {
    let b = a.buffer
    if (!b) { b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, a.data, a.usage || gl.STATIC_DRAW) }
    else gl.bindBuffer(gl.ARRAY_BUFFER, b)
    buffers.push(b)
    gl.enableVertexAttribArray(a.loc)
    gl.vertexAttribPointer(a.loc, a.size, a.type || gl.FLOAT, !!a.norm, a.stride || 0, a.offset || 0)
    if (a.div) gl.vertexAttribDivisor(a.loc, a.div)
  }
  let ib = null, type = 0
  if (index) {
    ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, index, gl.STATIC_DRAW)
    type = index instanceof Uint32Array ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT
  }
  gl.bindVertexArray(null)
  return { vao, count: opts.count ?? (index ? index.length : 0), type, indexed: !!index, buffers, instances: opts.instances ?? 0, start: 0, ib }
}
export function draw(m, instances = m.instances) {
  gl.bindVertexArray(m.vao)
  if (m.instances || instances) {
    if (!instances) return
    if (m.indexed) gl.drawElementsInstanced(gl.TRIANGLES, m.count, m.type, m.start, instances)
    else gl.drawArraysInstanced(gl.TRIANGLES, 0, m.count, instances)
  } else if (m.indexed) gl.drawElements(gl.TRIANGLES, m.count, m.type, m.start)
  else gl.drawArrays(gl.TRIANGLES, 0, m.count)
}
export function update(buffer, data, count) {
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
  gl.bufferSubData(gl.ARRAY_BUFFER, 0, data, 0, count)
}

// ---------- textures ----------
export function texture(source, o = {}) {
  const t = gl.createTexture()
  gl.bindTexture(gl.TEXTURE_2D, t)
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false)
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, !!o.premultiply)
  const inner = o.srgb ? gl.SRGB8_ALPHA8 : gl.RGBA8
  if (source instanceof Uint8Array) gl.texImage2D(gl.TEXTURE_2D, 0, inner, o.w, o.h, 0, gl.RGBA, gl.UNSIGNED_BYTE, source)
  else gl.texImage2D(gl.TEXTURE_2D, 0, inner, gl.RGBA, gl.UNSIGNED_BYTE, source)
  const mips = o.mips !== false
  if (mips) gl.generateMipmap(gl.TEXTURE_2D)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mips ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, o.nearest ? gl.NEAREST : gl.LINEAR)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, o.wrapS || o.wrap || gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, o.wrap || gl.CLAMP_TO_EDGE)
  if (o.aniso && caps.aniso) gl.texParameterf(gl.TEXTURE_2D, caps.aniso.e, Math.min(o.aniso, caps.aniso.max))
  return { tex: t, inner, mips, w: source.width || o.w, h: source.height || o.h }
}
// A picture used as a table of numbers, four to a dot. There are three copies, used in turn, so the card is never kept waiting for one it is still reading.
export function table(w, h) {
  const all = [0, 1, 2].map(() => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32F, w, h); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE); return t })
  return { all, turn: 0, tex: all[0], w, h, data: new Float32Array(w * h * 4) }
}
export function fill(t) {
  t.tex = t.all[t.turn = (t.turn + 1) % 3]; gl.bindTexture(gl.TEXTURE_2D, t.tex); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false)
  gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, t.w, t.h, gl.RGBA, gl.FLOAT, t.data)
}
export function repaint(t, source) {
  gl.bindTexture(gl.TEXTURE_2D, t.tex)
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false)
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false)
  gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, source)
  if (t.mips) gl.generateMipmap(gl.TEXTURE_2D)
}

// ---------- places to draw into ----------
export function target(w, h, o = {}) {
  w = Math.max(1, Math.round(w)); h = Math.max(1, Math.round(h))
  const inner = o.hdr && caps.hdr ? gl.RGBA16F : gl.RGBA8, type = o.hdr && caps.hdr ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE
  const samples = Math.min(o.samples || 1, caps.msaa)
  const r = { w, h, tex: gl.createTexture(), fb: gl.createFramebuffer(), draw: null, rb: [], samples, mips: !!o.mips }
  gl.bindTexture(gl.TEXTURE_2D, r.tex)
  const levels = o.mips ? Math.floor(Math.log2(Math.max(w, h))) + 1 : 1
  gl.texStorage2D(gl.TEXTURE_2D, levels, inner, w, h)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, o.mips ? gl.LINEAR_MIPMAP_LINEAR : o.nearest ? gl.NEAREST : gl.LINEAR)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, o.nearest ? gl.NEAREST : gl.LINEAR)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
  gl.bindFramebuffer(gl.FRAMEBUFFER, r.fb)
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, r.tex, 0)
  const depth = (fb, n) => {
    const d = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, d)
    if (n > 1) gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, gl.DEPTH_COMPONENT24, w, h)
    else gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h)
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, d); r.rb.push(d)
  }
  if (samples > 1) {
    r.draw = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, r.draw)
    const c = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, c)
    gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, inner, w, h)
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, c); r.rb.push(c)
    if (o.depth) depth(r.draw, samples)
  } else if (o.depth) depth(r.fb, 1)
  r.ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE
  gl.bindFramebuffer(gl.FRAMEBUFFER, null)
  return r
}
export function into(r, clear) {
  gl.bindFramebuffer(gl.FRAMEBUFFER, r ? r.draw || r.fb : null)
  gl.viewport(0, 0, r ? r.w : gl.drawingBufferWidth, r ? r.h : gl.drawingBufferHeight)
  if (clear) { gl.depthMask(true); gl.clearColor(...clear); gl.clear(gl.COLOR_BUFFER_BIT | (r && r.rb.length ? gl.DEPTH_BUFFER_BIT : 0)) }
}
export function resolve(r) {
  if (r.draw) {
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, r.draw); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, r.fb)
    gl.blitFramebuffer(0, 0, r.w, r.h, 0, 0, r.w, r.h, gl.COLOR_BUFFER_BIT, gl.NEAREST)
    // The many-sample copy has done its job, so phones don't need to write it out to memory.
    gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, [gl.COLOR_ATTACHMENT0, gl.DEPTH_ATTACHMENT])
  }
  if (r.mips) { gl.bindTexture(gl.TEXTURE_2D, r.tex); gl.generateMipmap(gl.TEXTURE_2D) }
}
export function drop(r) {
  if (!r) return
  gl.deleteTexture(r.tex); gl.deleteFramebuffer(r.fb); if (r.draw) gl.deleteFramebuffer(r.draw); r.rb.forEach(b => gl.deleteRenderbuffer(b))
}
let empty
export function screen() { empty ||= gl.createVertexArray(); gl.bindVertexArray(empty); gl.drawArrays(gl.TRIANGLES, 0, 3) }

// ---------- a little matrix maths (column order, as the graphics card wants it) ----------
export function perspective(fovY, aspect, near, far) {
  const f = 1 / Math.tan(fovY / 2)
  return new Float32Array([f / aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) / (near - far), -1, 0, 0, 2 * far * near / (near - far), 0])
}
export function times(a, b) {
  const o = new Float32Array(16)
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]
  return o
}
// Turns yaw, pitch and roll into the three directions a camera needs: right, up and back.
export function axes(yaw, pitch, roll) {
  const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch), cr = Math.cos(roll), sr = Math.sin(roll)
  const f = [sy * cp, sp, -cy * cp], r0 = [cy, 0, sy], u0 = [-sy * sp, cp, cy * sp]
  const r = [0, 1, 2].map(i => r0[i] * cr - u0[i] * sr), u = [0, 1, 2].map(i => u0[i] * cr + r0[i] * sr)
  return { r, u, b: [-f[0], -f[1], -f[2]], f }
}
export function view(p, a) {
  const d = v => -(v[0] * p[0] + v[1] * p[1] + v[2] * p[2])
  return new Float32Array([a.r[0], a.u[0], a.b[0], 0, a.r[1], a.u[1], a.b[1], 0, a.r[2], a.u[2], a.b[2], 0, d(a.r), d(a.u), d(a.b), 1])
}
