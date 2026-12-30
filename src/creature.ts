import * as THREE from 'three'

// PS2 look: a small frame buffer, vertices snapped to its grid, light worked
// out per vertex, and 15-bit colour with ordered dithering.
const LINES = 288
const TEXELS = 2 // texture pixels per block unit

const vertexShader = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vLight;
  void main() {
    vUv = uv;
    vec4 world = modelMatrix * vec4(position, 1.0);
    vec3 n = normalize(mat3(modelMatrix) * normal);
    vec3 toKey = vec3(-5.0, 13.0, 18.0) - world.xyz;
    float key = max(dot(n, normalize(toKey)), 0.0) * min(470.0 / dot(toKey, toKey), 1.4);
    float rim = max(dot(n, normalize(vec3(0.9, 0.1, -0.35))), 0.0);
    vLight = vec3(0.44, 0.38, 0.40) + key * vec3(0.98, 0.92, 0.84) + rim * vec3(0.30, 0.34, 0.75);
    vec4 clip = projectionMatrix * viewMatrix * world;
    vec2 grid = vec2(${LINES / 2}.0);
    clip.xy = floor(clip.xy / clip.w * grid + 0.5) / grid * clip.w;
    gl_Position = clip;
  }`

const fragmentShader = /* glsl */ `
  uniform sampler2D map;
  varying vec2 vUv;
  varying vec3 vLight;
  float bayer2(vec2 p) { p = floor(p); return fract(p.x / 2.0 + p.y * p.y * 0.75); }
  float bayer4(vec2 p) { return bayer2(p * 0.5) * 0.25 + bayer2(p); }
  void main() {
    vec3 c = texture2D(map, vUv).rgb * vLight;
    c = floor(c * 31.0 + bayer4(gl_FragCoord.xy)) / 31.0;
    gl_FragColor = vec4(c, 1.0);
  }`

type Size = [w: number, h: number, d: number]

function random(seed: number) {
  return () => {
    seed = (seed * 16807) % 2147483647
    return seed / 2147483647
  }
}

/** A Minecraft-style skin: flat colour broken up by blocky speckle, darker at the bottom edge. */
function skin(w: number, h: number, rgb: number[], seed: number) {
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(w * TEXELS))
  canvas.height = Math.max(1, Math.round(h * TEXELS))
  const ctx = canvas.getContext('2d')!
  const next = random(seed)
  for (let y = 0; y < canvas.height; y++) {
    for (let x = 0; x < canvas.width; x++) {
      const speckle = [0.86, 0.94, 1, 1, 1.07][Math.floor(next() * 5)]
      const edge = y === canvas.height - 1 ? 0.82 : 1
      ctx.fillStyle = `rgb(${rgb.map((c) => Math.min(255, c * speckle * edge)).join(' ')})`
      ctx.fillRect(x, y, 1, 1)
    }
  }
  const texture = new THREE.CanvasTexture(canvas)
  texture.magFilter = texture.minFilter = THREE.NearestFilter
  texture.generateMipmaps = false
  return texture
}

const ORANGE = [226, 124, 88]
const INK = [26, 18, 20]

function block([w, h, d]: Size, rgb: number[], seed: number) {
  const faces: [number, number][] = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]]
  const materials = faces.map(
    ([fw, fh], i) =>
      new THREE.ShaderMaterial({
        uniforms: { map: { value: skin(fw, fh, rgb, seed * 10 + i + 1) } },
        vertexShader,
        fragmentShader,
      }),
  )
  const cut = (n: number) => Math.max(1, Math.round(n / 2))
  return new THREE.Mesh(new THREE.BoxGeometry(w, h, d, cut(w), cut(h), cut(d)), materials)
}

/** A limb that swings from its top (or inner side) instead of its middle. */
function limb(size: Size, at: [number, number, number], offset: [number, number, number], seed: number) {
  const joint = new THREE.Group()
  const mesh = block(size, ORANGE, seed)
  mesh.position.set(...offset)
  joint.position.set(...at)
  joint.add(mesh)
  return joint
}

const ease = (from: number, to: number, rate: number, dt: number) => from + (to - from) * (1 - Math.exp(-rate * dt))
const REACTION = { 1: 0.95, [-1]: 1.3 }

export class Creature {
  /** Where it looks, from -1 to 1 on each axis. */
  look = { x: 0, y: 0 }

  #renderer: THREE.WebGLRenderer
  #scene = new THREE.Scene()
  #camera = new THREE.PerspectiveCamera(30, 1, 1, 100)
  #rig = new THREE.Group()
  #eyes: THREE.Mesh[]
  #arms: THREE.Group[]
  #legs: THREE.Group[]
  #reaction: { kind: 1 | -1; age: number } | null = null
  #time = 0
  #last = 0
  #nextBlink = 2
  #still: boolean

  constructor(canvas: HTMLCanvasElement, still: boolean) {
    this.#still = still
    this.#renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: false })
    this.#renderer.setSize(LINES, LINES, false)
    this.#camera.position.set(0, 1.2, 36)
    this.#camera.lookAt(0, 0, 0)

    this.#eyes = [-2.5, 2.5].map((x, i) => {
      const eye = block([1, 2, 0.5], INK, 30 + i)
      eye.position.set(x, 0.9, 3.1)
      return eye
    })
    this.#arms = [-1, 1].map((side, i) => limb([2, 2, 2.5], [side * 5, -0.4, 0], [side, 0, 0], 10 + i))
    this.#legs = [-4, -2, 2, 4].map((x, i) =>
      limb([1, 2.6, 1.6], [x, -3.2, i % 2 ? -1.2 : 1.2], [0, -1.3, 0], 20 + i),
    )
    this.#rig.add(block([10, 6.5, 6], ORANGE, 1), ...this.#eyes, ...this.#arms, ...this.#legs)
    this.#scene.add(this.#rig)

    if (still) {
      this.#rig.rotation.set(0.08, -0.42, 0)
      this.#renderer.render(this.#scene, this.#camera)
    } else {
      this.#renderer.setAnimationLoop((now) => this.#frame(now / 1000))
    }
  }

  /** Jumps and spins for a thumbs up, slumps and shakes for a thumbs down. */
  react(kind: 1 | -1) {
    if (!this.#still) this.#reaction = { kind, age: 0 }
  }

  dispose() {
    this.#renderer.setAnimationLoop(null)
    this.#scene.traverse((object) => {
      if (!(object instanceof THREE.Mesh)) return
      object.geometry.dispose()
      for (const material of object.material as THREE.ShaderMaterial[]) {
        material.uniforms.map.value.dispose()
        material.dispose()
      }
    })
    this.#renderer.dispose()
  }

  #frame(now: number) {
    const dt = Math.min(now - this.#last, 0.1)
    this.#last = now
    const t = (this.#time += dt)
    const rig = this.#rig

    let hop = 0
    let spin = 0
    let squash = 0
    let shake = 0
    if (this.#reaction) {
      const { kind } = this.#reaction
      const p = (this.#reaction.age += dt) / REACTION[kind]
      if (p >= 1) this.#reaction = null
      else if (kind === 1) {
        const air = Math.min(Math.max((p - 0.18) / 0.62, 0), 1)
        hop = Math.sin(air * Math.PI) * 3.4
        spin = (1 - (1 - air) ** 2) * Math.PI * 2
        squash = p < 0.18 ? Math.sin((p / 0.18) * Math.PI) * 0.22 : p > 0.8 ? Math.sin(((p - 0.8) / 0.2) * Math.PI) * 0.16 : -0.06
      } else {
        squash = Math.sin(Math.min(p * 3, 1, (1 - p) * 4) * (Math.PI / 2)) * 0.26
        shake = Math.sin(p * Math.PI * 7) * 0.24 * (1 - p)
      }
    }

    const sway = Math.sin(t * 0.45) * 0.22
    this.#yaw = ease(this.#yaw, this.look.x * 0.6 + sway, 5, dt)
    rig.rotation.x = ease(rig.rotation.x, this.look.y * 0.28 + 0.06, 5, dt)
    rig.rotation.y = this.#yaw + spin + shake
    rig.rotation.z = Math.sin(t * 0.8) * 0.035
    rig.position.y = Math.sin(t * 1.3) * 0.45 + hop - squash * 4
    rig.scale.set(1 + squash * 0.5, 1 - squash, 1 + squash * 0.5)

    if (t > this.#nextBlink + 0.14) this.#nextBlink = t + 2 + Math.random() * 3.5
    const lids = t > this.#nextBlink ? 0.12 : this.#reaction?.kind === -1 ? 0.4 : 1
    for (const eye of this.#eyes) eye.scale.y = lids
    this.#arms.forEach((arm, i) => {
      const side = i ? 1 : -1
      arm.rotation.z = side * (Math.sin(t * 1.3 + 0.6) * 0.14 + hop * 0.2 - squash * 1.4)
    })
    this.#legs.forEach((leg, i) => {
      leg.rotation.x = Math.sin(t * 1.7 + i * 1.9) * 0.24 + hop * 0.1
    })
    this.#renderer.render(this.#scene, this.#camera)
  }
  #yaw = 0
}
