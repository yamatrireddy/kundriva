import * as THREE from 'three'
import { mandala } from './rashiArt'
import type { Cast } from './rashiSculpture'
import type { Skin } from './sculpt'
import { openStage, picture, type Model } from './stage3d'

/** From the drawing's 200 units to the model's 5. */
const UNIT = 1 / 40

/** Finished figures are kept, so each is sculpted once. */
const casts = new Map<number, Promise<Cast>>()
function castOf(sign: number): Promise<Cast> {
  let c = casts.get(sign)
  if (!c) {
    c = new Promise<Cast>((resolve, reject) => {
      const w = new Worker(new URL('./castWorker.ts', import.meta.url), { type: 'module' })
      w.onmessage = ({ data }: MessageEvent<{ cast: Cast }>) => { resolve(data.cast); w.terminate() }
      w.onerror = (e) => { casts.delete(sign); w.terminate(); reject(new Error(e.message)) }
      w.postMessage(sign)
    })
    casts.set(sign, c)
  }
  return c
}

const geometryOf = (s: Skin) => {
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.BufferAttribute(s.position, 3))
  g.setAttribute('normal', new THREE.BufferAttribute(s.normal, 3))
  g.setAttribute('color', new THREE.BufferAttribute(s.colour, 3))
  g.setAttribute('flow', new THREE.BufferAttribute(s.flow, 3))
  g.setAttribute('surface', new THREE.BufferAttribute(s.surface, 2))
  g.setIndex(new THREE.BufferAttribute(s.index, 1))
  return g
}

/** A dark film set: one warm window high on the left, cold strips behind, nearly nothing in front. */
function studio(renderer: THREE.WebGLRenderer) {
  const room = new THREE.Scene()
  room.background = new THREE.Color(0x03070c)
  const lamp = (color: number, power: number, w: number, h: number, x: number, y: number, z: number) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power), side: THREE.DoubleSide }))
    m.position.set(x, y, z)
    m.lookAt(0, 0, 0)
    room.add(m)
  }
  lamp(0xffdcb4, 13, 5, 4, -7, 7, 5); lamp(0x9cd0ff, 10, 1.6, 9, 9, 3, -5); lamp(0x9cd0ff, 7, 1.4, 9, -8, 2, -7); lamp(0x9fc4e0, 1.1, 9, 6, 6, 3, 9); lamp(0x24527a, 0.8, 12, 12, 0, -9, 0)
  const maker = new THREE.PMREMGenerator(renderer)
  const map = maker.fromScene(room, 0.02).texture
  room.traverse((x) => { if (x instanceof THREE.Mesh) { x.geometry.dispose(); (x.material as THREE.Material).dispose() } })
  maker.dispose()
  return map
}

/** Noise in a block that repeats on every side: its slope in red, green and blue and its height in alpha. */
function noiseBlock() {
  const n = 64, v = new Uint8Array(n ** 3), data = new Uint8Array(n ** 3 * 4)
  let seed = 1234567
  for (let i = 0; i < v.length; i++) { seed = (Math.imul(seed, 1664525) + 1013904223) | 0; v[i] = seed >>> 24 }
  const at = (x: number, y: number, z: number) => v[(x & 63) + n * ((y & 63) + n * (z & 63))]!
  for (let z = 0, i = 0; z < n; z++) for (let y = 0; y < n; y++) for (let x = 0; x < n; x++, i += 4) {
    data[i] = 128 + (at(x + 1, y, z) - at(x - 1, y, z)) / 4; data[i + 1] = 128 + (at(x, y + 1, z) - at(x, y - 1, z)) / 4; data[i + 2] = 128 + (at(x, y, z + 1) - at(x, y, z - 1)) / 4; data[i + 3] = at(x, y, z)
  }
  const t = new THREE.Data3DTexture(data, n, n, n)
  t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping
  t.minFilter = THREE.LinearMipmapLinearFilter
  t.magFilter = THREE.LinearFilter
  t.generateMipmaps = true
  t.needsUpdate = true
  return t
}

/** Red holds the engraved mandalas and green the relief of overlapping scales, both seen from the side. */
const engraving = (c: Cast) => picture(2048, 2048, (g) => {
  g.fillStyle = '#000'; g.fillRect(0, 0, 2048, 2048)
  g.scale(10.24, 10.24)
  g.globalCompositeOperation = 'lighter'
  g.strokeStyle = '#f00'; g.lineWidth = 0.62; g.lineJoin = 'round'
  for (const m of c.lace ?? []) g.stroke(new Path2D(mandala(m)))
  g.globalCompositeOperation = 'source-over'
  for (const [x, y, rx, ry, slant] of c.scales ?? []) {
    g.save()
    g.translate(x, y); g.rotate((slant * Math.PI) / 180)
    g.beginPath(); g.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2); g.clip()
    // From the tail forward, so that each scale lies over the one behind it.
    for (let col = 0, u = -rx - 4; u <= rx + 4; col++, u += 2.9) for (let v = -ry - 4 + (col % 2) * 2.3; v <= ry + 4; v += 4.6) {
      const f = g.createRadialGradient(u + 1.6, v, 0, u + 1.6, v, 3.6)
      f.addColorStop(0, 'rgb(0 120 0)'); f.addColorStop(0.75, 'rgb(0 235 0)'); f.addColorStop(0.92, 'rgb(0 190 0)'); f.addColorStop(1, 'rgb(0 40 0)')
      g.fillStyle = f
      g.beginPath(); g.ellipse(u + 1.2, v, 3.7, 2.7, 0, 0, Math.PI * 2); g.fill()
    }
    g.restore()
  }
})

const DECLARE = /* glsl */ `
  varying vec3 vSpot; varying vec3 vFace; varying vec3 vFlow; varying vec2 vSurface;
  uniform highp sampler3D uNoise; uniform sampler2D uMarks; uniform float uRise; uniform mat3 normalMatrix;
  /** Slope per drawing unit and height of noise with grains of size units, drawn out along the way the hair runs. */
  vec4 grainAt(vec3 p, vec3 along, float size, float step) {
    vec4 sum = vec4(0.0);
    for (int i = -3; i <= 3; i++) sum += texture(uNoise, (p + along * float(i) * step) / (64.0 * size)) - vec4(0.50196, 0.50196, 0.50196, 0.5);
    sum *= 2.4 / 7.0;
    return vec4(sum.rgb * 2.0 / size, sum.a);
  }
  vec4 lump(float size) { vec4 t = texture(uNoise, vSpot / (64.0 * size)) - vec4(0.50196, 0.50196, 0.50196, 0.5); return vec4(t.rgb * 2.0 / size, t.a); }`
/** Combed grain, hammer marks, scales and engraving, raised out of the skin; then dirt in the crevices and wear on the edges. */
const RELIEF = (marked: boolean) => /* glsl */ `
  float much = length(vFlow), mark = 0.0, scale = 0.0;
  vec3 along = much > 0.01 ? vFlow / much : vec3(0.0);
  float sideways = smoothstep(0.25, 0.65, abs(normalize(vFace).z));
  ${marked ? 'vec4 marks = texture2D(uMarks, vSpot.xy / 200.0); mark = smoothstep(0.08, 0.55, marks.r) * sideways; scale = marks.g * sideways;' : ''}
  vec4 hair = much > 0.01 ? grainAt(vSpot, along, 0.7, 1.1) * 0.6 + grainAt(vSpot + 17.0, along, 1.9, 2.6) : vec4(0.0);
  float fur = hair.a, scaled = step(0.05, scale);
  vec3 slope = hair.rgb * much * 0.1 * (1.0 - scaled) + lump(5.0).rgb * 0.045 + lump(0.8).rgb * 0.006;
  ${marked ? `vec2 px = vec2(1.0 / 2048.0, 0.0);
  vec4 across = texture2D(uMarks, vSpot.xy / 200.0 + px) - texture2D(uMarks, vSpot.xy / 200.0 - px), up = texture2D(uMarks, vSpot.xy / 200.0 + px.yx) - texture2D(uMarks, vSpot.xy / 200.0 - px.yx);
  slope.xy += (vec2(across.g, up.g) * 0.42 - vec2(across.r, up.r) * 0.03) * sideways * 5.12;` : ''}
  vec3 flatN = normalize(vFace);
  slope -= dot(slope, flatN) * flatN;
  // Slopes finer than a pixel would only sparkle.
  slope *= 1.0 / (1.0 + length(fwidth(vSpot)) * 0.8);
  normal = normalize(normal - normalMatrix * slope * faceDirection * min(1.0, 1.6 / max(0.001, length(slope))));
  float open = clamp(vSurface.x, 0.0, 1.0), blot = texture(uNoise, vSpot / 1500.0).a * 0.6 + texture(uNoise, vSpot / 520.0).a * 0.4;
  float dirt = clamp((1.0 - open) * 1.5 - fur * much * 0.28 + scaled * (0.7 - scale) * 0.9, 0.0, 1.0);
  roughnessFactor = clamp(vSurface.y + (blot - 0.5) * 0.3 + dirt * 0.3 + much * 0.08, 0.08, 1.0);
  diffuseColor.rgb *= mix(1.0, 0.1, dirt) * (0.72 + blot * 0.56);`

/** A rashi as a statue of dark metal and gold on a stone plinth. It rises out of a line of light once it is ready. */
export function runRashi3d(host: HTMLElement, o: { sign: number; still: boolean; onReady: () => void; onFail: () => void }): Model {
  const { renderer, scene, keep, glow, draw, run } = openStage(host, { still: o.still, home: new THREE.Vector3(0, 0.75, 8.5), target: new THREE.Vector3(0, -0.12, 0), need: 0.95, turnSpeed: 0.9, floor: -2.62, size: 0.44 })
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.15
  renderer.shadowMap.enabled = true
  // Only the camera moves, so the shadow is drawn once.
  renderer.shadowMap.autoUpdate = false
  scene.traverse((x) => {
    if (x instanceof THREE.AmbientLight) x.intensity = 0.03
    if (!(x instanceof THREE.DirectionalLight)) return
    x.color.set(0xffd2a0)
    x.intensity = 4.2
    x.position.set(-5, 6.5, 4.5)
    x.castShadow = true
    Object.assign(x.shadow.camera, { left: -3.4, right: 3.4, top: 3.4, bottom: -3.4, near: 1, far: 17 })
    x.shadow.mapSize.set(2048, 2048)
    x.shadow.normalBias = 0.025
    x.shadow.radius = 4
  })
  for (const [color, power, x, y, z] of [[0x9fd0ff, 4.5, 5.5, 3.5, -5.5], [0x86bcff, 2.6, -6, 2.5, -5]] as const) { const rim = new THREE.DirectionalLight(color, power); rim.position.set(x, y, z); scene.add(rim) }
  scene.environment = keep(studio(renderer))
  scene.environmentIntensity = 0.75
  const noise = keep(noiseBlock())

  const body = new THREE.Group()
  scene.add(body)
  /** Height up to which the figure is visible, in drawing units. */
  const rise = { value: o.still ? 999 : -20 }
  let ready = false, gone = false, since = 0

  const dress = (m: THREE.MeshStandardMaterial, marks: THREE.Texture | null) => {
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, { uNoise: { value: noise }, uMarks: { value: marks }, uRise: rise })
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 flow; attribute vec2 surface; varying vec3 vSpot; varying vec3 vFace; varying vec3 vFlow; varying vec2 vSurface;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSpot = position; vFace = normal; vFlow = flow; vSurface = surface;')
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${DECLARE}`)
        .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif (vSpot.y > uRise) discard;')
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${RELIEF(!!marks)}\n${marks ? 'diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0, 0.5, 0.16), mark * 0.85);' : ''}`)
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
          totalEmissiveRadiance += ${marks ? 'mark * vec3(0.16, 0.06, 0.01) +' : ''} smoothstep(5.0, 0.0, uRise - vSpot.y) * vec3(2.2, 1.1, 0.35);`)
    }
    m.customProgramCacheKey = () => `rashi-${!!marks}`
    return m
  }
  const plain = (m: THREE.MeshPhysicalMaterial) => {
    m.onBeforeCompile = (s) => {
      s.uniforms['uRise'] = rise
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vUp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvUp = position.y;')
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vUp; uniform float uRise;').replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif (vUp > uRise) discard;')
    }
    m.customProgramCacheKey = () => 'rashi-plain'
    return m
  }

  void castOf(o.sign).then((c) => {
    if (gone) return
    const marked = !!(c.lace?.length || c.scales?.length), marks = marked ? keep(engraving(c)) : null
    if (marks) marks.colorSpace = THREE.NoColorSpace
    const metal = dress(new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.92, side: THREE.DoubleSide }), marks)
    const gold = dress(new THREE.MeshStandardMaterial({ color: 0xe09a45, metalness: 1, side: THREE.DoubleSide }), null)
    const wire = plain(new THREE.MeshPhysicalMaterial({ color: 0xc98a3e, roughness: 0.35, metalness: 1 }))
    const wet = plain(new THREE.MeshPhysicalMaterial({ color: 0x120a05, roughness: 0.04, metalness: 0, clearcoat: 1 }))
    const iris = plain(new THREE.MeshPhysicalMaterial({ color: 0x9a4e10, emissive: 0x3a1600, roughness: 0.08, clearcoat: 1 }))
    const figure = new THREE.Group()
    figure.add(new THREE.Mesh(geometryOf(c.body), metal), new THREE.Mesh(geometryOf(c.gold), gold))
    for (const [x, y, z, r] of c.eyes ?? []) {
      const amber = c.lit && Math.abs(z) > 1
      figure.add(new THREE.Mesh(new THREE.SphereGeometry(r, 28, 18).translate(x, 200 - y, z), amber ? iris : wet))
      if (amber) figure.add(new THREE.Mesh(new THREE.SphereGeometry(r * 0.62, 20, 14).translate(x + r * 0.12, 200 - y, z + Math.sign(z) * r * 0.45), wet))
    }
    for (const w of c.wires ?? []) figure.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(w.points.map(([x, y, z]) => new THREE.Vector3(x, 200 - y, z))), w.points.length === 2 ? 1 : w.points.length * 4, w.r, 10), wire))
    figure.traverse((x) => { x.castShadow = x.receiveShadow = true })
    figure.scale.setScalar(UNIT)
    figure.position.set(-100 * UNIT, -100 * UNIT, 0)
    body.add(figure)
    body.rotation.y = ((c.turn ?? 0) * Math.PI) / 180
    renderer.shadowMap.needsUpdate = true
    ready = true
    o.onReady()
    draw()
  }, (e: unknown) => { console.warn(e); if (!gone) o.onFail() })

  // A plinth of rough black stone with a thin golden inlay, and haze lit from behind.
  const rock = keep(picture(1024, 1024, (g) => {
    g.fillStyle = '#808080'; g.fillRect(0, 0, 1024, 1024)
    let seed = 7
    const any = () => { seed = (Math.imul(seed, 1103515245) + 12345) >>> 0; return seed / 2 ** 32 }
    for (let i = 0; i < 9000; i++) { const v = any() > 0.5 ? 255 : 0; g.fillStyle = `rgb(${v} ${v} ${v} / ${0.03 + any() * 0.09})`; g.beginPath(); g.ellipse(any() * 1024, any() * 1024, 2 + any() * 22, 1 + any() * 9, any() * 3, 0, 7); g.fill() }
  }))
  rock.colorSpace = THREE.NoColorSpace
  const stone = new THREE.MeshStandardMaterial({ color: 0x1b2026, roughness: 0.78, metalness: 0.1, bumpMap: rock, bumpScale: 3, envMapIntensity: 0.6 })
  const band = keep(rock.clone())
  band.wrapS = band.wrapT = THREE.RepeatWrapping
  band.repeat.set(7, 0.15)
  const rim = stone.clone()
  rim.bumpMap = band
  const plate = new THREE.Mesh(new THREE.CylinderGeometry(2.36, 2.46, 0.3, 96), [rim, stone, stone])
  plate.receiveShadow = true
  plate.position.y = -2.29
  const inlay = new THREE.Mesh(new THREE.TorusGeometry(2.22, 0.012, 10, 160), new THREE.MeshStandardMaterial({ color: 0xe09a45, metalness: 1, roughness: 0.3 }))
  inlay.rotation.x = Math.PI / 2
  inlay.position.y = -2.138
  const haze = (color: number, opacity: number, w: number, h: number, x: number, y: number) => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color, opacity, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending }))
    s.scale.set(w, h, 1)
    s.position.set(x, y, 0)
    s.renderOrder = -1
    scene.add(s)
  }
  haze(0x1a4a70, 0.26, 10, 8, 0.6, 0.2); haze(0xb86a2a, 0.13, 7, 5, -2.2, 1.4)
  scene.add(plate, inlay)

  const model = run((t) => {
    if (!ready) { since = t; return }
    if (rise.value < 230) rise.value = -10 + (t - since) * 120
  })
  return { ...model, stop: () => { gone = true; model.stop() } }
}
