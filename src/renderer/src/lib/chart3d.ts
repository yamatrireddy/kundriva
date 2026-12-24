import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import type { Graha } from '@engine/astro/ephemeris'
import { GRAHA_NAMES } from '@engine/names'
import { chartDrawing, houseShapes, type ChartItem, type ChartStyle } from '@engine/report/chartGeometry'
import { RASHI_FIGURES } from './rashi'

/** The birth chart as a hologram: the houses are glass tiles, and each graha floats over its house. */
export interface Model { zoom: (closer: boolean) => void; reset: () => void; turn: (on: boolean) => void; select: (house: number | null) => void; stop: () => void }

const CYAN = 0x4fd6ff, GOLD = 0xffb066, HOT = 0xff7a45
const LOOKS: Record<Graha, { size: number; light: string; dark: string; glow: number; bands?: boolean; ring?: boolean }> = {
  Sun: { size: 0.32, light: '#fff0b8', dark: '#ff8a2a', glow: 0xffa040 }, Moon: { size: 0.23, light: '#f4f8ff', dark: '#8a9ab8', glow: 0xbcd8ff },
  Mars: { size: 0.21, light: '#ff9a78', dark: '#a02a20', glow: 0xff5a48 }, Mercury: { size: 0.19, light: '#8df0b4', dark: '#1a7a58', glow: 0x4fe0a0 },
  Jupiter: { size: 0.3, light: '#ffe2a0', dark: '#b87828', glow: 0xffc04a, bands: true }, Venus: { size: 0.22, light: '#fff0f7', dark: '#c080b8', glow: 0xffc4e6 },
  Saturn: { size: 0.24, light: '#c0caff', dark: '#4a54a8', glow: 0x7088ff, bands: true, ring: true },
  Rahu: { size: 0.21, light: '#1c1230', dark: '#0a0716', glow: 0xa070ff }, Ketu: { size: 0.21, light: '#2c140c', dark: '#140705', glow: 0xff8050 },
}
/** From the chart's 400 units to the model's 8, with the middle at zero. */
const at = (n: number) => (n - 200) / 50
const HOME = new THREE.Vector3(0, 7.6, 8.6)

function picture(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) {
  const c = document.createElement('canvas')
  c.width = w; c.height = h
  draw(c.getContext('2d')!)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 4
  return t
}
const words = (text: string, color: string) => picture(320, 80, (g) => {
  g.font = '600 44px Bahnschrift, "DIN Alternate", Ubuntu, sans-serif'
  g.textAlign = 'center'; g.textBaseline = 'middle'
  g.shadowColor = '#02060d'; g.shadowBlur = 10; g.lineWidth = 8; g.strokeStyle = 'rgb(2 8 16 / 0.85)'
  g.strokeText(text, 160, 42)
  g.fillStyle = color; g.fillText(text, 160, 42)
})
const emblem = (sign: number) => picture(192, 192, (g) => {
  const { d, half } = RASHI_FIGURES[sign]!
  g.scale(4, 4)
  g.strokeStyle = '#8be6ff'; g.lineWidth = 2; g.lineCap = g.lineJoin = 'round'; g.shadowColor = '#4fd6ff'; g.shadowBlur = 10
  if (d) g.stroke(new Path2D(d))
  if (half) { g.stroke(new Path2D(half)); g.translate(48, 0); g.scale(-1, 1); g.stroke(new Path2D(half)) }
})
const surface = (l: (typeof LOOKS)[Graha]) => picture(128, 64, (g) => {
  g.fillStyle = l.light; g.fillRect(0, 0, 128, 64)
  g.fillStyle = l.dark
  if (l.bands) for (let y = 4; y < 64; y += 11) { g.globalAlpha = 0.35 + 0.3 * Math.sin(y); g.fillRect(0, y, 128, 5) }
  // Soft patches, wrapped at the edge so no seam shows.
  else for (let i = 0; i < 26; i++) { g.globalAlpha = 0.22; const x = (i * 47) % 128, y = 6 + ((i * 29) % 52), r = 3 + ((i * 7) % 8); for (const w of [x - 128, x, x + 128]) { g.beginPath(); g.ellipse(w, y, r * 1.6, r, 0, 0, Math.PI * 2); g.fill() } }
})
const haze = () => picture(64, 64, (g) => { const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgb(255 255 255 / 0.9)'); r.addColorStop(0.35, 'rgb(255 255 255 / 0.28)'); r.addColorStop(1, 'rgb(255 255 255 / 0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64) })

/** Throws when the computer cannot draw in 3D. With `still`, nothing moves by itself. `showSigns` is off for Lal Kitab, where houses carry no rashi. */
export function runChart3d(host: HTMLElement, o: { style: ChartStyle; ascSign: number | null; items: ChartItem[]; showSigns: boolean; still: boolean; onPick: (house: number | null) => void }): Model {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true })
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
  const canvas = renderer.domElement
  canvas.setAttribute('aria-hidden', 'true')
  canvas.className = 'absolute inset-0 size-full'
  host.append(canvas)
  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 100)
  const controls = new OrbitControls(camera, canvas)
  Object.assign(controls, { enablePan: false, enableZoom: false, enableDamping: !o.still, minDistance: 5, maxDistance: 20, minPolarAngle: 0.05, maxPolarAngle: 1.45, autoRotateSpeed: 0.7, autoRotate: !o.still })
  controls.target.set(0, 0.35, 0)

  const textures: THREE.Texture[] = []
  const keep = <T extends THREE.Texture>(t: T) => { textures.push(t); return t }
  const light = (color: number, opacity: number, map?: THREE.Texture) => new THREE.MeshBasicMaterial({ color, opacity, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, ...(map ? { map } : {}) })
  const glow = keep(haze())
  const flat = (map: THREE.Texture, w: number, h: number, x: number, y: number, z: number, opacity = 1) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map, transparent: true, opacity, depthWrite: false }))
    m.rotation.x = -Math.PI / 2
    m.position.set(x, y, z)
    m.renderOrder = 2 // Always over the glass it lies on.
    scene.add(m)
  }

  scene.add(new THREE.AmbientLight(0xb0d8ff, 1.5))
  const lamp = new THREE.DirectionalLight(0xffffff, 2.6)
  lamp.position.set(-5, 8, 4)
  scene.add(lamp)

  // Houses. Those with a graha stand higher, and the first house has a golden edge.
  const drawing = chartDrawing(o.style, o.ascSign, o.items)
  const shapes = houseShapes(o.style, o.ascSign)
  const tiles = shapes.map((s, i) => {
    const height = o.items.some((it) => it.house === i + 1) ? 0.34 : 0.14
    const inset = (c: [number, number]): [number, number] => { const mx = s.corners.reduce((a, b) => a + b[0], 0) / s.corners.length, my = s.corners.reduce((a, b) => a + b[1], 0) / s.corners.length; return [c[0] + (mx - c[0]) * 0.035, c[1] + (my - c[1]) * 0.035] }
    const outline = new THREE.Shape(s.corners.map(inset).map(([x, y]) => new THREE.Vector2(at(x), -at(y))))
    const geometry = new THREE.ExtrudeGeometry(outline, { depth: height, bevelEnabled: false })
    geometry.rotateX(-Math.PI / 2)
    const glass = new THREE.MeshStandardMaterial({ color: 0x0c3a5c, emissive: i ? 0x0a3350 : 0x3a2408, emissiveIntensity: 0.8, transparent: true, opacity: 0.62, roughness: 0.25, metalness: 0.5 })
    const tile = new THREE.Mesh(geometry, glass)
    tile.userData['house'] = i + 1
    tile.add(new THREE.LineSegments(new THREE.EdgesGeometry(geometry), new THREE.LineBasicMaterial({ color: i ? CYAN : GOLD, transparent: true, opacity: 0.95 })))
    tile.renderOrder = 1
    scene.add(tile)
    const big = s.corners.length === 4 ? 1.35 : 1
    if (o.showSigns) flat(keep(emblem(s.sign)), big, big, at(s.centre[0]), height + 0.02, at(s.centre[1]), 0.75)
    return { tile, glass, height }
  })
  for (const l of drawing.labels) if (l.kind === 'sign') {
    const i = shapes.findIndex((s) => String(s.sign + 1) === l.text)
    flat(keep(words(l.text, '#ffb066')), 1.5, 0.375, at(l.x), tiles[i]!.height + 0.03, at(l.y))
  }

  // Grahas, each on a beam of light over its house. Several in one house stand in a circle and climb like a stair, so that all of them and their names can be seen.
  const floating: { body: THREE.Object3D; base: number; phase: number }[] = []
  const names: THREE.Sprite[] = []
  for (const item of o.items) {
    const together = o.items.filter((i) => i.house === item.house)
    const n = together.indexOf(item)
    const look = LOOKS[item.graha], floor = tiles[item.house - 1]!.height
    const base = floor + 0.8 + n * 0.5
    const [cx, cy] = shapes[item.house - 1]!.centre
    const angle = (n / together.length) * Math.PI * 2 + 0.6, spread = together.length > 1 ? 0.55 : 0
    const [x, z] = [at(cx) + Math.cos(angle) * spread, at(cy) + Math.sin(angle) * spread]
    const body = new THREE.Group()
    body.position.set(x, base, z)
    const map = keep(surface(look))
    const node = item.graha === 'Rahu' || item.graha === 'Ketu'
    const ball = new THREE.Mesh(new THREE.SphereGeometry(look.size, 40, 28), new THREE.MeshStandardMaterial({ map, roughness: 0.6, emissive: look.glow, emissiveMap: map, emissiveIntensity: item.graha === 'Sun' ? 1.1 : 0.28 }))
    ball.userData['house'] = item.house
    ball.name = 'ball'
    body.add(ball)
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: look.glow, transparent: true, opacity: 0.6, depthWrite: false, blending: THREE.AdditiveBlending }))
    halo.scale.setScalar(look.size * (item.graha === 'Sun' ? 4.6 : 3.8))
    body.add(halo)
    if (look.ring || node) {
      const ring = new THREE.Mesh(look.ring ? new THREE.RingGeometry(look.size * 1.35, look.size * 2.1, 64) : new THREE.TorusGeometry(look.size * 1.3, 0.018, 8, 64), light(look.glow, 0.75))
      ring.rotation.set(-1.15, 0.3, 0)
      body.add(ring)
    }
    const name = new THREE.Sprite(new THREE.SpriteMaterial({ map: keep(words(GRAHA_NAMES[item.graha] + (item.retrograde ? ' R' : ''), '#e8f8ff')), transparent: true, depthTest: false }))
    name.position.y = look.size + 0.24
    names.push(name)
    name.renderOrder = 5
    body.add(name)
    scene.add(body)
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.03, base - floor, 10, 1, true), light(look.glow, 0.4))
    beam.position.set(x, floor + (base - floor) / 2, z)
    const foot = new THREE.Mesh(new THREE.RingGeometry(0.13, 0.17, 40), light(look.glow, 0.9))
    foot.rotation.x = -Math.PI / 2
    foot.position.set(x, floor + 0.04, z)
    scene.add(beam, foot)
    floating.push({ body, base, phase: n * 1.7 + item.house })
  }

  // The projector below: turning rings and drifting dust.
  const rings = [[5.9, 5.94, 1, CYAN, 0.8], [6.1, 6.32, 72, CYAN, 0.5], [6.55, 6.6, 3, HOT, 0.9], [6.9, 6.93, 1, CYAN, 0.35]].map(([inner, outer, parts, color, opacity], n) => {
    const ring = new THREE.Group()
    const step = (Math.PI * 2) / parts!
    for (let i = 0; i < parts!; i++) ring.add(new THREE.Mesh(new THREE.RingGeometry(inner, outer, parts! > 3 ? 1 : 96, 1, i * step, parts === 1 ? step : step * (parts! > 3 ? 0.25 : 0.55)), light(color!, opacity!)))
    ring.rotation.x = -Math.PI / 2
    ring.position.y = -0.35
    scene.add(ring)
    return { ring, speed: n % 2 ? -0.08 : 0.05 }
  })
  const dustAt = new Float32Array(Array.from({ length: 160 * 3 }, (_, i) => (i % 3 === 1 ? Math.random() * 4 - 0.5 : (Math.random() - 0.5) * 13)))
  const dust = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(dustAt, 3)), new THREE.PointsMaterial({ color: 0x9fe4ff, map: glow, size: 0.09, transparent: true, opacity: 0.7, depthWrite: false, blending: THREE.AdditiveBlending }))
  scene.add(dust)

  let frame = 0
  const begun = performance.now()
  const draw = () => renderer.render(scene, camera)
  const tick = (now: number) => {
    frame = requestAnimationFrame(tick)
    const t = (now - begun) / 1000
    for (const f of floating) { f.body.position.y = f.base + Math.sin(t * 1.1 + f.phase) * 0.05; f.body.getObjectByName('ball')!.rotation.y = t * 0.35 }
    for (const r of rings) r.ring.rotation.z = t * r.speed
    dust.rotation.y = t * 0.02
    controls.update()
    draw()
  }
  /** A narrow picture needs a greater distance to show the whole chart. */
  const home = () => { camera.position.copy(HOME).multiplyScalar(Math.max(1, 1.27 / camera.aspect)); controls.update(); draw() }
  const fit = () => {
    const { clientWidth: w, clientHeight: h } = host
    if (!w || !h) return
    renderer.setSize(w, h, false)
    camera.aspect = w / h
    camera.updateProjectionMatrix()
    // A small picture needs larger names.
    const k = w < 700 ? 1.75 : 1.1
    for (const n of names) n.scale.set(1.5 * k, 0.375 * k, 1)
    draw()
  }
  fit()
  home()
  const sizes = new ResizeObserver(fit)
  sizes.observe(host)
  if (o.still) controls.addEventListener('change', draw)
  else frame = requestAnimationFrame(tick)

  const select = (house: number | null) => {
    tiles.forEach(({ glass }, i) => { glass.emissive.set(i + 1 === house ? 0x1d9ad0 : i ? 0x0a3350 : 0x3a2408); glass.opacity = i + 1 === house ? 0.85 : 0.62 })
    if (o.still) draw()
  }
  // A click picks a house; a drag turns the model.
  const ray = new THREE.Raycaster()
  let down: [number, number] | null = null
  const press = (e: PointerEvent) => { down = [e.clientX, e.clientY] }
  const release = (e: PointerEvent) => {
    if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 5) return
    const r = canvas.getBoundingClientRect()
    ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2), camera)
    const hit = ray.intersectObjects(scene.children, true).find((h) => 'house' in h.object.userData)
    o.onPick(hit ? (hit.object.userData['house'] as number) : null)
  }
  canvas.addEventListener('pointerdown', press)
  canvas.addEventListener('pointerup', release)

  return {
    zoom: (closer) => { const v = camera.position.clone().sub(controls.target); v.setLength(Math.max(controls.minDistance, Math.min(controls.maxDistance, v.length() * (closer ? 0.82 : 1.22)))); camera.position.copy(controls.target).add(v); controls.update(); draw() },
    reset: home, select,
    turn: (on) => { controls.autoRotate = on },
    stop: () => {
      cancelAnimationFrame(frame)
      sizes.disconnect()
      controls.dispose()
      scene.traverse((x) => { if (x instanceof THREE.Mesh || x instanceof THREE.LineSegments || x instanceof THREE.Points || x instanceof THREE.Sprite) { x.geometry.dispose(); (x.material as THREE.Material).dispose() } })
      textures.forEach((t) => t.dispose())
      renderer.dispose()
      renderer.forceContextLoss()
      canvas.remove()
    },
  }
}
