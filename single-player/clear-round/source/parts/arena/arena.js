// The showground: the ring, everything round it, and the fences. See NOTES.md.
//   const arena = await makeArena({ renderer, base, quality }); scene.add(arena.group); each frame: arena.update(dt, time, camera, focus)
import * as T from 'three'
import { loadMaps, freeMaps, showMaterial, stillParts } from './build.js'
import { makeGround, RING, COLLECT } from './ground.js'
import { buildShow, readHorse, RAIL } from './show.js'
import { makeCrowd } from './crowd.js'
import { Fence, fenceKit } from './fences.js'
export { loadFences, Fence, makeLine } from './fences.js'

export async function makeArena({ renderer, base, quality = 1 }) {
  const sculpt = await fetch(new URL('horses.bin', new URL(base, location.href))).then(q => q.ok ? q.arrayBuffer() : null).then(b => b && readHorse(b)).catch(() => null) // the show goes on without them if they can't be had
  const group = new T.Group(), time = { value: 0 }, show = buildShow(quality, sculpt)
  const [maps, ground, crowd] = await Promise.all([loadMaps({ renderer, base, quality }), makeGround({ renderer, base, quality, solid: show.solid, paths: show.paths }), makeCrowd({ renderer, base, quality, seats: show.seats, people: show.people, time })])
  const { m, d } = showMaterial(maps, stillParts(), quality, time, true), meshes = [], prints = makePrints(quality), screen = makeScreen(); group.name = 'showground'; group.add(ground.mesh, crowd.mesh, prints.mesh, screen.mesh)
  for (const [name, pile] of Object.entries(show.parts)) { const mesh = new T.Mesh(pile.geometry(), m); mesh.customDepthMaterial = d; mesh.castShadow = quality ? name !== 'edge' : ['rail', 'north', 'east'].includes(name); mesh.receiveShadow = true; mesh.name = name; mesh.matrixAutoUpdate = false; mesh.geometry.computeBoundingBox(); mesh.userData.casts = mesh.castShadow; group.add(mesh); meshes.push(mesh) }
  // two practice fences in the collecting ring. They are real ones: they can be jumped, knocked down and put back up
  const kit = fenceKit(maps, quality, time), practice = [{ n: 0, kind: 'vertical', h: .95, spread: 0, x: COLLECT.x + 4.5, z: COLLECT.z + 2.6, heading: Math.PI / 2, style: 1 }, { n: 0, kind: 'oxer', h: 1, spread: .9, x: COLLECT.x - 4.5, z: COLLECT.z + 2.6, heading: -Math.PI / 2, style: 2 }].map(s => { const f = new Fence(kit); f.set({ width: 3.5, joker: false, ...s }); group.add(f.group); return f })
  // floodlights: dark lamps by day, and at night four beams across the ring
  const glass = new T.MeshBasicMaterial({ color: '#8f979c' }), lamps = new T.Mesh(show.lamps.geometry(), glass), beams = []; group.add(lamps); let night = null, sun = null, look = 0
  const setNight = on => { if (on === night) return; night = on; glass.color.set(on ? '#fff3d8' : '#8f979c').multiplyScalar(on ? 9 : 1); screen.bright(on ? 1.1 : 2.6); if (on && !beams.length) for (const [x, z] of quality ? [[-54, -37], [54, -37], [-54, 37], [54, 37]] : [[-54, 37], [54, -37]]) { const l = new T.SpotLight('#ffe9c4', quality ? 115 : 190, 140, .95, .7, 1); l.position.set(x, 12.6, z); l.target.position.set(x * .16, 0, z * .1); group.add(l, l.target); beams.push(l) } for (const l of beams) l.visible = on; halo.visible = on }
  const halo = makeHalo(); group.add(halo); setNight(false)
  const arena = {
    group, practice, blocks: show.blocks, gate: { x: RAIL.x, z: 0, width: RAIL.gap * 2, heading: Math.PI / 2 }, collecting: { ...COLLECT, x1: COLLECT.x - COLLECT.w, x2: COLLECT.x + COLLECT.w, z1: COLLECT.z - COLLECT.d, z2: COLLECT.z + COLLECT.d },
    // focus: where the rider is, for the crowd to look at and shadows to care about
    update(dt, now, camera, focus) {
      // only what is near enough for its shadow to be seen is drawn into the shadow picture
      if (focus) for (const m of meshes) { const b = m.geometry.boundingBox, dx = Math.max(b.min.x - focus.x, 0, focus.x - b.max.x), dz = Math.max(b.min.z - focus.z, 0, focus.z - b.max.z); m.castShadow = m.userData.casts && dx * dx + dz * dz < 1300 }
      time.value = now % 5000; crowd.update(dt); for (const f of practice) f.update(dt); screen.update(dt)
      if ((look -= dt) <= 0) { look = 1; if (!sun || !sun.parent) { sun = null; let top = group; while (top.parent) top = top.parent; top.traverse(o => { if (o.isDirectionalLight && (!sun || o.intensity > sun.intensity)) sun = o }) } if (sun) { crowd.sun.copy(sun.position).sub(sun.target.position).normalize(); setNight(sun.intensity < 4) } }
    },
    light(name) { setNight(name === 'night') }, // 'evening' | 'day' | 'night': straight away. Without it the arena notices from the sun within a second
    crowd: crowd.react,                       // crowd('clap' | 'cheer' | 'gasp' | 'aww' | 'whistle', strength 0..1)
    board: screen.show,                       // board({ points, fence, time, name }): time in seconds, or words of your own
    print: (x, z, heading, strength) => { if (Math.abs(x) < RING.x && Math.abs(z) < RING.z || Math.abs(x - COLLECT.x) < COLLECT.w && Math.abs(z - COLLECT.z) < COLLECT.d) prints.add(x, z, heading, strength) }, // a hoof has landed: leaves its mark in the sand
    people: crowd.count,
    dispose() { ground.dispose(); crowd.dispose(); prints.dispose(); screen.dispose(); for (const x of meshes) x.geometry.dispose(); lamps.geometry.dispose(); glass.dispose(); halo.geometry.dispose(); halo.material.dispose(); for (const f of practice) f.dispose(); m.dispose(); d.dispose(); freeMaps(maps); group.removeFromParent() }
  }
  return arena
}

// ---- the scoreboard: a small picture made of lamps, each dot one lamp
function makeScreen() {
  const W = 168, H = 76, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d', { willReadFrequently: false }), t = new T.CanvasTexture(c), power = { value: 2.6 }, res = { value: new T.Vector2(W, H) }; t.colorSpace = T.SRGBColorSpace; t.generateMipmaps = true; t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter
  const m = new T.MeshBasicMaterial({ map: t }); m.onBeforeCompile = s => { s.uniforms.power = power; s.uniforms.res = res; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float power; uniform vec2 res;').replace('#include <map_fragment>', 'vec2 q = vMapUv * res; float far = smoothstep(.22, .75, fwidth(q.y)); vec3 lamp = textureLod(map, (floor(q) + .5) / res, 0.).rgb * smoothstep(.52, .3, length(fract(q) - .5)) * 1.7; diffuseColor.rgb = (mix(lamp, texture2D(map, vMapUv).rgb, far)) * power + vec3(.006, .007, .009);') }; m.customProgramCacheKey = () => 'lamps'
  const mesh = new T.Mesh(new T.PlaneGeometry(7.92, 3.58), m); mesh.position.set(15, 3.7, 37.42); mesh.rotation.y = Math.PI; mesh.name = 'scoreboard'; let last = '', next = null, wait = 0
  const F = (px, w = 700) => { g.font = `${w} ${px}px "Arial Narrow","Helvetica Neue Condensed","Roboto Condensed",Arial,Helvetica,sans-serif` }, fit = (text, px, room) => { do F(px); while (g.measureText(text).width > room && --px > 7) }
  const draw = o => {
    g.fillStyle = '#000'; g.fillRect(0, 0, W, H); g.textBaseline = 'alphabetic'; const has = k => o[k] !== undefined && o[k] !== null && o[k] !== ''
    if (!has('points') && !has('fence') && !has('time')) { g.textAlign = 'center'; g.fillStyle = '#ffffff'; const a = has('name') ? String(o.name) : 'MAIN RING'; fit(a, 30, W - 8); g.fillText(a, W / 2, 34); g.fillStyle = '#ffb52e'; const b = has('note') ? String(o.note) : 'SHOW JUMPING'; fit(b, 20, W - 8); g.fillText(b, W / 2, 62); return }
    g.textAlign = 'left'; g.fillStyle = '#ffffff'; const name = String(o.name ?? '').toUpperCase(); fit(name, 18, W - 8); g.fillText(name, 4, 16); g.fillStyle = '#1f6b45'; g.fillRect(0, 20, W, 1)
    const label = (t, x, y, al = 'left') => { g.textAlign = al; F(10, 400); g.fillStyle = '#8fd6ff'; g.fillText(t, x, y) }, big = (t, x, y, px, col, al = 'left', room = 80) => { g.textAlign = al; g.fillStyle = col; fit(t, px, room); g.fillText(t, x, y) }
    label('POINTS', 4, 33); big(String(o.points ?? 0), 4, 72, 48, '#ffb52e', 'left', 92); label('FENCE', W - 4, 33, 'right'); big(o.joker ? 'JOKER' : String(o.fence ?? ''), W - 4, 50, 20, '#ffffff', 'right', 62)
    const s = typeof o.time === 'number' ? (o.time >= 1000 ? o.time / 1000 : o.time) : null; big(s === null ? String(o.time ?? '') : s < 60 ? s.toFixed(1) : Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0'), W - 4, 72, 20, '#ff5a3c', 'right', 66)
  }
  draw({}); t.needsUpdate = true
  return { mesh, show(o) { next = { ...(o || {}) } }, bright(v) { power.value = v }, update(dt) { wait -= dt; if (!next || wait > 0) return; const k = JSON.stringify(next); if (k !== last) { last = k; draw(next); t.needsUpdate = true; wait = .1 } next = null }, dispose() { t.dispose(); m.dispose(); mesh.geometry.dispose() } }
}

// ---- hoofprints: the last few hundred stay in the sand, darker than it is
function makePrints(quality) {
  const n = [90, 260, 420][quality], c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 64, 64); const ring = (r, w, col, a = .75, e = Math.PI * 2 + .75 - .0) => { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.ellipse(32, 33, r * .9, r, 0, Math.PI / 2 + a, Math.PI / 2 + Math.PI * 2 - a); g.stroke() }
  for (let i = 9; i > 0; i--) { g.fillStyle = 'rgba(150,120,88,.075)'; g.beginPath(); g.ellipse(32, 33, 15 + i * 1.3, 16.5 + i * 1.35, 0, 0, 7); g.fill() } for (let i = 6; i > 0; i--) ring(16.5, 2 + i * 1.5, 'rgba(92,68,44,.12)', .62) // a soft hollow with a deeper horseshoe in it, open at the heel
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4
  const geo = new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2)), at = new T.InstancedBufferAttribute(new Float32Array(n * 4), 4); at.setUsage(T.DynamicDrawUsage); geo.setAttribute('at', at); geo.instanceCount = 0; const m = new T.MeshBasicMaterial({ map: t, blending: T.MultiplyBlending, premultipliedAlpha: true, transparent: true, depthWrite: false, toneMapped: false, fog: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -3 })
  m.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 at; varying float vDeep;').replace('#include <begin_vertex>', 'vDeep = at.w; float cs = cos(at.z), sn = sin(at.z); vec3 transformed = vec3(at.x + (position.x * cs + position.z * sn) * .2, .006, at.y + (-position.x * sn + position.z * cs) * .2);'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vDeep;').replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb = mix(vec3(1.), diffuseColor.rgb, vDeep);') }; m.customProgramCacheKey = () => 'prints'
  const mesh = new T.Mesh(geo, m); mesh.frustumCulled = false; mesh.renderOrder = -1; mesh.name = 'hoofprints'; let i = 0, count = 0
  return { mesh, add(x, z, heading = 0, strength = .7) { at.setXYZW(i, x, z, heading, Math.max(.25, Math.min(1, .35 + strength * .6))); at.addUpdateRange(i * 4, 4); at.needsUpdate = true; i = (i + 1) % n; count = Math.min(n, count + 1); geo.instanceCount = count }, dispose() { geo.dispose(); m.dispose(); t.dispose() } }
}

// ---- the glow round each bank of floodlights at night
function makeHalo() {
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), k = g.createRadialGradient(32, 32, 0, 32, 32, 32); k.addColorStop(0, 'rgba(255,240,205,.95)'); k.addColorStop(.12, 'rgba(255,228,180,.42)'); k.addColorStop(.4, 'rgba(255,215,160,.09)'); k.addColorStop(1, 'rgba(255,215,160,0)'); g.fillStyle = k; g.fillRect(0, 0, 64, 64); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace
  const p = new T.BufferGeometry(); p.setAttribute('position', new T.BufferAttribute(new Float32Array([-54, 12.7, -37, 54, 12.7, -37, -54, 12.7, 37, 54, 12.7, 37]), 3)); const m = new T.Points(p, new T.PointsMaterial({ map: t, size: 15, sizeAttenuation: true, transparent: true, depthWrite: false, blending: T.AdditiveBlending, fog: false })); m.name = 'glow'; m.renderOrder = 5; m.visible = false; return m
}
