import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'

/** Camera, light, projector rings and dust shared by every 3D model. */
export interface Model { zoom: (closer: boolean) => void; reset: () => void; turn: (on: boolean) => void; stop: () => void }
export const CYAN = 0x4fd6ff, GOLD = 0xffb066, HOT = 0xff7a45

export function picture(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) {
  const c = document.createElement('canvas')
  c.width = w; c.height = h
  draw(c.getContext('2d')!)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 4
  return t
}
const haze = () => picture(64, 64, (g) => { const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgb(255 255 255 / 0.9)'); r.addColorStop(0.35, 'rgb(255 255 255 / 0.28)'); r.addColorStop(1, 'rgb(255 255 255 / 0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64) })
export const light = (color: number, opacity: number, map?: THREE.Texture) => new THREE.MeshBasicMaterial({ color, opacity, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, ...(map ? { map } : {}) })

/**
 * Throws when the computer cannot draw in 3D. With `still`, nothing moves by itself.
 * `need` is the width of the subject against its height, so that a narrow picture steps back far enough.
 */
export function openStage(host: HTMLElement, o: { still: boolean; home: THREE.Vector3; target: THREE.Vector3; need: number; turnSpeed: number; floor: number; size: number }) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true })
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
  const canvas = renderer.domElement
  canvas.setAttribute('aria-hidden', 'true')
  canvas.className = 'absolute inset-0 size-full'
  host.append(canvas)
  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 100)
  const controls = new OrbitControls(camera, canvas)
  Object.assign(controls, { enablePan: false, enableZoom: false, enableDamping: !o.still, minDistance: 5, maxDistance: 20, minPolarAngle: 0.05, maxPolarAngle: 1.62, autoRotateSpeed: o.turnSpeed, autoRotate: !o.still })
  controls.target.copy(o.target)
  const textures: THREE.Texture[] = []
  const keep = <T extends THREE.Texture>(t: T) => { textures.push(t); return t }
  const glow = keep(haze())

  scene.add(new THREE.AmbientLight(0xb0d8ff, 1.5))
  const lamp = new THREE.DirectionalLight(0xffffff, 2.6)
  lamp.position.set(-5, 8, 4)
  scene.add(lamp)

  const rings = [[5.9, 5.94, 1, CYAN, 0.8], [6.1, 6.32, 72, CYAN, 0.5], [6.55, 6.6, 3, HOT, 0.9], [6.9, 6.93, 1, CYAN, 0.35]].map(([inner, outer, parts, color, opacity], n) => {
    const ring = new THREE.Group()
    const step = (Math.PI * 2) / parts!
    for (let i = 0; i < parts!; i++) ring.add(new THREE.Mesh(new THREE.RingGeometry(inner, outer, parts! > 3 ? 1 : 96, 1, i * step, parts === 1 ? step : step * (parts! > 3 ? 0.25 : 0.55)), light(color!, opacity!)))
    ring.rotation.x = -Math.PI / 2
    ring.position.y = o.floor
    ring.scale.setScalar(o.size)
    scene.add(ring)
    return { ring, speed: n % 2 ? -0.08 : 0.05 }
  })
  const dustAt = new Float32Array(Array.from({ length: 160 * 3 }, (_, i) => (i % 3 === 1 ? Math.random() * 4 + o.floor - 0.15 : (Math.random() - 0.5) * 13 * o.size)))
  const dust = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(dustAt, 3)), new THREE.PointsMaterial({ color: 0x9fe4ff, map: glow, size: 0.09, transparent: true, opacity: 0.7, depthWrite: false, blending: THREE.AdditiveBlending }))
  scene.add(dust)

  const draw = () => renderer.render(scene, camera)
  /** Starts the picture once the scene is filled. `tick` gets the seconds since the start, and `fit` the width. */
  const run = (tick: (t: number) => void, fitted?: (width: number) => void): Model => {
    let frame = 0
    const begun = performance.now()
    const next = (now: number) => {
      frame = requestAnimationFrame(next)
      const t = (now - begun) / 1000
      tick(t)
      for (const r of rings) r.ring.rotation.z = t * r.speed
      dust.rotation.y = t * 0.02
      controls.update()
      draw()
    }
    const home = () => { camera.position.copy(o.home).sub(o.target).multiplyScalar(Math.max(1, o.need / camera.aspect)).add(o.target); controls.update(); draw() }
    const fit = () => {
      const { clientWidth: w, clientHeight: h } = host
      if (!w || !h) return
      renderer.setSize(w, h, false)
      camera.aspect = w / h
      camera.updateProjectionMatrix()
      fitted?.(w)
      draw()
    }
    fit()
    home()
    const sizes = new ResizeObserver(fit)
    sizes.observe(host)
    if (o.still) controls.addEventListener('change', draw)
    else frame = requestAnimationFrame(next)
    return {
      zoom: (closer) => { const v = camera.position.clone().sub(controls.target); v.setLength(Math.max(controls.minDistance, Math.min(controls.maxDistance, v.length() * (closer ? 0.82 : 1.22)))); camera.position.copy(controls.target).add(v); controls.update(); draw() },
      reset: home,
      turn: (on) => { controls.autoRotate = on },
      stop: () => {
        cancelAnimationFrame(frame)
        sizes.disconnect()
        controls.dispose()
        scene.traverse((x) => { if (x instanceof THREE.Mesh || x instanceof THREE.Line || x instanceof THREE.Points || x instanceof THREE.Sprite) { x.geometry.dispose(); for (const m of [x.material].flat() as THREE.Material[]) m.dispose() } })
        textures.forEach((t) => t.dispose())
        renderer.dispose()
        renderer.forceContextLoss()
        canvas.remove()
      },
    }
  }
  return { renderer, scene, camera, canvas, keep, glow, draw, run }
}
