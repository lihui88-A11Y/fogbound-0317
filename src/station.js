import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

const PI = Math.PI
const Y = new THREE.Vector3(0, 1, 0)
const vec = (x, y, z) => new THREE.Vector3(x, y, z)

function canvasMap(w, h, draw) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  draw(canvas.getContext('2d'))
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 2
  return tex
}

function makePaint(random) {
  const map = canvasMap(256, 256, (ctx) => {
    ctx.fillStyle = '#eeeeea'
    ctx.fillRect(0, 0, 256, 256)
    for (let i = 0; i < 9200; i++) {
      const x = 256 * random()
      const y = 256 * random()
      ctx.fillStyle = i % 5 === 0 ? '#512914' : '#191f21'
      ctx.globalAlpha = 0.04 + random() ** 5 * 0.56
      ctx.fillRect(x, y, 0.45 + random() ** 6 * 4, 0.7 + random() ** 7 * 12)
    }
    for (let i = 0; i < 80; i++) {
      const x = random() * 256
      const y = random() * 190
      const bleed = ctx.createLinearGradient(x, y, x, y + 64)
      bleed.addColorStop(0, '#482310')
      bleed.addColorStop(1, '#44221600')
      ctx.fillStyle = bleed
      ctx.globalAlpha = random() * 0.46
      ctx.fillRect(x, y, 0.6 + random() * 4, 64)
    }
  })
  map.wrapS = map.wrapT = THREE.RepeatWrapping
  return map
}

// Four enamel nameplates share one atlas. Stencil numbers stay legible on small screens.
function makeSigns(random) {
  return canvasMap(1024, 1024, (ctx) => {
    const labels = ['无线电台', '水泵房', '雾钟', '灯塔']
    const codes = ['RADIO', 'PUMP', 'FOG BELL', 'BEACON']
    for (let i = 0; i < 4; i++) {
      ctx.save()
      ctx.translate(0, i * 256)
      ctx.fillStyle = '#101b21'
      ctx.fillRect(0, 0, 1024, 256)
      ctx.fillStyle = '#24444a'
      ctx.fillRect(6, 6, 1012, 244)
      ctx.strokeStyle = '#98aea4'
      ctx.lineWidth = 5
      ctx.strokeRect(21, 20, 982, 216)
      ctx.fillStyle = '#d69a54'
      ctx.fillRect(24, 24, 280, 208)
      ctx.textAlign = 'center'
      ctx.fillStyle = '#142a32'
      ctx.font = '900 184px monospace'
      ctx.fillText('0' + (i + 1), 163, 191)
      ctx.fillStyle = '#f4e9cc'
      ctx.font = 'bold 113px "PingFang SC", sans-serif'
      ctx.fillText(labels[i].split('').join(' '), 653, 141)
      ctx.fillStyle = '#d8b17c'
      ctx.font = '700 56px monospace'
      ctx.fillText(codes[i].split('').join(' '), 653, 214)
      for (let j = 0; j < 840; j++) {
        ctx.fillStyle = '#27191350'
        ctx.fillRect(1024 * random(), 256 * random(), 3, 11 * random())
      }
      ctx.restore()
    }
  })
}

function makeHalo() {
  return canvasMap(128, 128, (ctx) => {
    const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
    g.addColorStop(0, '#ffffff')
    g.addColorStop(0.11, '#ffffffaf')
    g.addColorStop(0.32, '#ffffff55')
    g.addColorStop(0.62, '#ffffff15')
    g.addColorStop(1, '#ffffff00')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, 128, 128)
  })
}

export function buildStation(scene) {
  const group = new THREE.Group()
  group.name = 'Fog station'
  scene.add(group)
  let seed = 317
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  const blocks = []
  const batches = new Map()
  const paint = new THREE.MeshStandardMaterial({
    vertexColors: true,
    map: makePaint(random),
    roughness: 0.79,
    metalness: 0.09,
  })
  const basic = (options) => new THREE.MeshBasicMaterial({ vertexColors: true, ...options })
  const warm = basic()
  const signs = basic({ map: makeSigns(random) })
  const lens = basic({ fog: false })
  const warning = basic({ fog: false })
  const lamps = Array.from({ length: 4 }, () => basic({ color: 0xff761e, fog: false }))
  const halo = makeHalo()
  const status = []
  const iron = 0x283138,
    rust = 0xaa4d2d,
    copper = 0xd37d4d,
    black = 0x101d25
  const red = 0xd34a33,
    ivory = 0xe5dfc9,
    darkwood = 0x533c34

  // Bake transforms and per-piece tints once. The whole station has a handful of draws.
  function bake(geo, color, mat = paint, tiling = null) {
    const pos = geo.attributes.position
    const c = new THREE.Color(color)
    const colors = new Float32Array(pos.count * 3)
    for (let i = 0; i < pos.count; i++) {
      const h = pos.getY(i)
      const ao = mat === paint ? 0.39 + 0.61 * THREE.MathUtils.smoothstep(h, 0, 1.18) : 1
      colors[i * 3] = c.r * ao
      colors[i * 3 + 1] = c.g * ao
      colors[i * 3 + 2] = c.b * ao
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3))
    if (mat === paint) {
      const uv = geo.attributes.uv
      const u = random(),
        v = random()
      for (let i = 0; i < uv.count; i++) {
        uv.setXY(i, uv.getX(i) * (tiling?.[0] ?? 0.48) + u, uv.getY(i) * (tiling?.[1] ?? 0.5) + v)
      }
    }
    if (!batches.has(mat)) batches.set(mat, [])
    batches.get(mat).push(geo)
  }
  function box(x, y, z, w, h, d, color, mat, ax = 0, ay = 0, az = 0) {
    const geo = new THREE.BoxGeometry(w, h, d)
    if (ax || ay || az) geo.rotateX(ax).rotateY(ay).rotateZ(az)
    bake(geo.translate(x, y, z), color, mat, [Math.max(w, d) * 0.66, h * 0.57])
  }
  function drum(x, y, z, rt, rb, h, color, count = 16, mat, ax = 0) {
    const geo = new THREE.CylinderGeometry(rt, rb, h, count)
    if (ax) geo.rotateX(ax)
    bake(geo.translate(x, y, z), color, mat, [(rt + rb) * 1.35, h * 0.55])
  }
  function bar(a, b, r, color, count = 6, mat) {
    const v = b.clone().sub(a)
    const mid = a.clone().addScaledVector(v, 0.5)
    const geo = new THREE.CylinderGeometry(r, r, v.length(), count, 1, true)
    geo.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(Y, v.normalize()))
    bake(geo.translate(...mid.toArray()), color, mat)
  }
  function hoop(x, y, z, r, pipe, color, flat = false, count = 24, mat) {
    const geo = new THREE.TorusGeometry(r, pipe, 6, count)
    if (flat) geo.rotateX(PI / 2)
    bake(geo.translate(x, y, z), color, mat)
  }
  function placard(x, y, z, size, idx) {
    const geo = new THREE.PlaneGeometry(size, size / 4)
    const uv = geo.attributes.uv
    for (let i = 0; i < uv.count; i++) {
      uv.setY(i, (3 - idx + 0.006 + uv.getY(i) * 0.988) / 4)
    }
    bake(geo.translate(x, y, z), 0xffffff, signs)
    box(x, y, z - 0.032, size + 0.04, size / 4 + 0.04, 0.05, iron)
  }
  function glow(x, y, z, size, color, opacity) {
    const sprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: halo,
        color,
        opacity,
        fog: false,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        transparent: true,
      }),
    )
    sprite.position.set(x, y, z)
    sprite.scale.setScalar(size)
    group.add(sprite)
    return sprite
  }
  function cable(start, end, sag) {
    let a = start
    for (let i = 1; i <= 12; i++) {
      const f = i / 12
      const b = start.clone().lerp(end, f)
      b.y -= sag * 4 * f * (1 - f)
      bar(a, b, 0.018, black, 4)
      a = b
    }
  }

  // Flaking red bands, iron storm doors, exterior ladder and observation deck.
  const tx = 2.7,
    tz = -9.5
  blocks.push([tx - 2.33, tx + 2.33, tz - 2.33, tz + 2.33])
  const tower = (y, r1, r2, h, color, mat) => drum(tx, y, tz, r1, r2, h, color, 40, mat)
  tower(0.24, 2.28, 2.45, 0.58, 0x656561)
  tower(0.59, 2.28, 2.28, 0.15, iron)
  const radius = (y) => 2.27 - y * 0.096
  for (let i = 0; i < 5; i++) {
    const a = 0.64 + i * 1.89,
      b = a + 1.89
    tower((a + b) / 2, radius(b), radius(a), b - a, i % 2 ? red : ivory)
  }
  for (const y of [0.79, 3.17, 6.22, 9.75]) {
    tower(y, radius(y) + 0.045, radius(y) + 0.045, 0.082, 0x635959)
  }
  const doorZ = tz + 2.18
  box(tx, 1.38, doorZ - 0.12, 1.98, 2.76, 0.56, 0x333234)
  box(tx, 1.24, doorZ + 0.17, 1.57, 2.44, 0.08, 0x812e20)
  for (let i = -1; i <= 1; i += 2) {
    box(tx + i * 0.83, 1.28, doorZ + 0.22, 0.11, 2.54, 0.13, black)
    for (let j = 0; j < 3; j++)
      box(tx + i * 0.62, 0.37 + 0.74 * j, doorZ + 0.235, 0.33, 0.13, 0.09, iron)
  }
  box(tx, 1.3, doorZ + 0.22, 0.05, 2.56, 0.06, black)
  box(tx, 2.8, doorZ + 0.15, 2.28, 0.1, 0.96, iron, paint, 0.12)
  placard(tx, 2.38, doorZ + 0.32, 1.54, 3)
  box(tx, 2.65, doorZ + 0.43, 0.72, 0.065, 0.12, 0xffd88f, warm)
  glow(tx, 2.64, doorZ + 0.55, 1.8, 0xff7e29, 0.5)
  for (const [y, angle] of [
    [4.3, -0.48],
    [6.95, 0.12],
    [8.84, -0.53],
    [5.8, 1.79],
    [4.6, -1.86],
  ]) {
    const orientation = new THREE.Quaternion().setFromAxisAngle(Y, angle)
    const point = (x, h, d) =>
      vec(x, h, radius(y) + d)
        .applyQuaternion(orientation)
        .add(vec(tx, y, tz))
    const p = point(0, 0, 0)
    box(p.x, y, p.z, 0.56, 1.02, 0.28, iron, paint, 0, angle)
    const pane = point(0, 0, 0.151)
    box(pane.x, y, pane.z, 0.36, 0.79, 0.024, 0xffbb6b, warm, 0, angle)
    bar(point(-0.22, 0, 0.19), point(0.22, 0, 0.19), 0.032, iron)
    bar(point(0, -0.41, 0.19), point(0, 0.41, 0.19), 0.024, iron)
  }
  const ladder = (y, offset) =>
    vec(tx + radius(y) * 0.91 + 0.28 + offset * 0.42, y, tz + radius(y) * 0.42 - offset * 0.91)
  for (const side of [-0.29, 0.29]) {
    bar(ladder(0.33, side), ladder(10.74, side), 0.048, iron)
    for (const height of [0.45, 2.7, 4.9, 7.2, 9.5]) {
      const rung = ladder(height, side)
      bar(rung, rung.clone().add(vec(-0.39, 0, -0.18)), 0.047, iron)
    }
  }
  for (let y = 0.45; y < 10.7; y += 0.33) bar(ladder(y, -0.29), ladder(y, 0.29), 0.03, 0x595153)
  tower(10.12, 1.95, 1.32, 0.48, iron)
  tower(10.43, 2.03, 2.03, 0.19, 0x151f26)
  tower(10.54, 2, 2, 0.08, rust)
  for (let j = 0; j < 22; j++) {
    const f = (j * PI) / 11
    const at = (r, y) => vec(tx + r * Math.sin(f), y, tz + r * Math.cos(f))
    bar(at(1.91, 10.51), at(1.91, 11.35), 0.031, black)
    if (j % 2 === 0) {
      bar(at(1.25, 9.45), at(1.91, 10.34), 0.075, iron)
      bar(at(1.12, 11.14), at(1.12, 12.74), 0.067, black)
    }
  }
  for (const y of [10.93, 11.36]) hoop(tx, y, tz, 1.91, 0.034, black, true, 44)
  tower(10.91, 1.12, 1.15, 0.76, red)
  tower(11.28, 1.24, 1.24, 0.15, black)
  tower(11.98, 0.45, 0.45, 1.23, 0xffffff, lens)
  for (let i = 0; i < 9; i++) tower(11.47 + i * 0.13, 0.68, 0.72, 0.1, 0xe4edf3, lens)
  hoop(tx, 12, tz, 1.11, 0.032, iron, true)
  tower(12.7, 1.56, 1.46, 0.16, black)
  tower(13.16, 0.25, 1.54, 0.81, red)
  tower(13.58, 0.16, 0.28, 0.11, iron)
  tower(14.03, 0.04, 0.065, 0.94, iron)
  tower(14.52, 0.095, 0.095, 0.17, 0xffffff, warning)
  const topGlow = glow(tx, 14.52, tz, 1.8, 0xff3714, 1)
  const bloom = glow(tx, 12.02, tz + 1.15, 7.0, 0xc8ecff, 0.75)
  const flare = glow(tx, 12.02, tz + 1.18, 3.2, 0xffffff, 0.72)
  flare.scale.y = 0.48
  const torch = new THREE.PointLight(0xe8faff, 18, 7, 1.8)
  torch.position.set(tx, 12, tz)
  group.add(torch)

  // A conical mist shaft, with its edges softened by the view-facing normal component.
  const shaftGeo = new THREE.CylinderGeometry(4.9, 0.47, 34, 80, 1, true)
  shaftGeo.translate(0, 17, 0).rotateX(PI / 2)
  const shaftMat = new THREE.ShaderMaterial({
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    uniforms: { power: { value: 1 } },
    vertexShader: `
      varying vec3 vEye;
      varying vec3 vNormal;
      varying float vLength;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.);
        vEye = -mv.xyz;
        vNormal = normalMatrix * normal;
        vLength = uv.y;
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      varying vec3 vEye;
      varying vec3 vNormal;
      varying float vLength;
      uniform float power;
      void main() {
        float roundness = max(dot(normalize(vEye), normalize(vNormal)), 0.);
        float intensity = pow(1.-vLength, 1.7) * pow(roundness, 1.6) * power;
        gl_FragColor = vec4(.86, .92, 1., intensity);
        #include <colorspace_fragment>
      }
    `,
  })
  const shaft = new THREE.Mesh(shaftGeo, shaftMat)
  shaft.position.copy(torch.position)
  group.add(shaft)

  function cabin(x, z, width, index) {
    const pump = index === 1
    const half = width / 2
    const face = z + 2
    const front = (dx, y, dz, w, h, d, color, mat, ax) =>
      box(x + dx, y, face + dz, w, h, d, color, mat, ax)
    const siding = pump ? 0x586663 : 0x376069
    const trim = pump ? 0x8c573d : 0x928e77
    blocks.push([x - half - 0.08, x + half + 0.08, z - 2.13, z + 2.13])
    box(x, 0.16, z, width + 0.3, 0.37, 4.23, 0x4e5252)
    box(x, 1.68, z, width, 2.83, 4, siding)
    // Close off the gables with boards receding towards the ridge.
    for (let i = 0; i < 9; i++) box(x, 3.11 + i * 0.117, z, width, 0.124, 4.03 - i * 0.45, siding)
    for (const dir of [-1, 1]) {
      const run = 2.4,
        rise = 1.21
      const angle = dir * Math.atan2(rise, run)
      const sheet = Math.hypot(run, rise)
      box(x, 3.56, z + dir * 1.2, width + 0.56, 0.14, sheet, pump ? 0x354248 : 0x8b4230, paint, angle)
      for (let i = -half - 0.22; i <= half + 0.25; i += 0.23) {
        box(
          x + i,
          3.646,
          z + dir * 1.2,
          0.039,
          0.058,
          sheet,
          i % 1 < 0 ? 0x45474b : 0x62483a,
          paint,
          angle,
        )
      }
      box(x, 2.975, z + dir * 2.37, width + 0.6, 0.24, 0.13, iron)
      for (const dx of [-half, half]) {
        box(x + dx, 1.61, z + dir * 2, 0.15, 2.88, 0.18, trim)
        box(x + dx + Math.sign(dx) * 0.24, 3.56, z + dir * 1.19, 0.115, 0.23, sheet, iron, paint, angle)
      }
    }
    box(x, 4.255, z, width + 0.69, 0.13, 0.19, iron)
    if (pump) {
      for (let i = -half + 0.18; i < half; i += 0.178)
        front(i, 1.58, 0.014, 0.057, 2.72, 0.047, 0x44524f)
      for (let i = -1.82; i < 2; i += 0.178) box(x - half, 1.55, z + i, 0.086, 2.63, 0.057, 0x44524f)
    } else {
      for (let i = 0.47; i < 2.94; i += 0.207) {
        const color = random() > 0.5 ? 0x31525c : 0x274651
        front(0, i, 0.01, width, 0.045, 0.055, color)
        box(x + half, i, z, 0.078, 0.045, 4, color)
      }
    }
    const side = pump ? -1 : 1
    const dx = side * -0.14
    front(dx, 1.31, 0.06, 1.39, 2.37, 0.15, black)
    front(dx, 1.25, 0.15, 1.15, 2.22, 0.09, pump ? 0x503939 : darkwood)
    for (let i = -2; i < 3; i++) front(dx + i * 0.226, 1.23, 0.202, 0.018, 2.14, 0.027, black)
    front(dx + side * 0.41, 1.26, 0.255, 0.1, 0.28, 0.073, copper)
    for (const h of [0.58, 2.05]) front(dx, h, 0.227, 1.14, 0.13, 0.051, iron)
    front(dx, 0.12, 0.28, 1.51, 0.23, 0.59, 0x6b6961)
    const wx = side * (pump ? -1.72 : -1.95)
    const ww = pump ? 1.08 : 1.49
    front(wx, 1.76, 0.092, ww + 0.27, 1.36, 0.18, iron)
    front(wx, 1.76, 0.194, ww, 1.11, 0.04, pump ? 0xff7841 : 0xffc076, warm)
    for (let j = -1; j <= 1; j++) front(wx + j * ww * 0.25, 1.76, 0.235, 0.055, 1.2, 0.095, iron)
    front(wx, 1.82, 0.24, ww + 0.06, 0.075, 0.095, iron)
    front(wx, 1.12, 0.189, ww + 0.39, 0.13, 0.35, trim)
    box(x + wx, 1.53, face + 0.3, ww + 0.28, 0.13, 0.056, darkwood, paint, 0, 0, 0.19)
    glow(x + wx, 1.77, face + 0.36, 3.1, 0xff8029, 0.42)
    const post = side * 1.5
    placard(x + post, 2.26, face + 0.15, 1.66, index)
    front(post, 2.67, 0.22, 0.84, 0.14, 0.34, iron)
    front(post, 2.61, 0.36, 0.7, 0.071, 0.095, 0xffcd7c, warm)
    glow(x + post, 2.56, face + 0.49, 1.55, 0xff8039, 0.58)
    if (pump) {
      for (let i = 0; i < 2; i++) {
        const px = x - half - 0.24 - 0.14 * i,
          pz = z - 1.39 + 0.56 * i
        const height = 3.81 + i * 0.75
        drum(px, height / 2, pz, 0.192, 0.192, height, rust)
        for (let h = 0.4; h < height; h += 0.94) drum(px, h, pz, 0.241, 0.241, 0.081, iron)
        drum(px, height, pz, 0.219, 0.205, 0.11, iron)
        drum(px, height + 0.15, pz, 0.12, 0.32, 0.14, black)
      }
      const sx = x - half - 0.18
      blocks.push([sx - 0.39, sx + 0.18, z - 1.65, z + 1.7])
      for (const h of [0.71, 1.13]) {
        bar(vec(sx, h, z - 1.4), vec(sx, h, z + 1.35), 0.126, copper, 10)
        bar(vec(sx, h, z + 1.35), vec(sx, 0, z + 1.35), 0.149, rust, 10)
        for (const i of [-0.21, 0.11, 1.23])
          drum(sx, h, z + i, 0.178, 0.178, 0.065, iron, 12, paint, PI / 2)
      }
      box(sx, 2.1, z, 0.17, 1.03, 1.83, iron)
      for (let i = 0; i < 8; i++) box(sx - 0.12, 1.65 + i * 0.127, z, 0.09, 0.058, 1.66, 0x69746c)
      drum(x + 1.26, 4.08, z - 0.26, 0.32, 0.32, 1.64, 0x6f4032)
      drum(x + 1.26, 4.94, z - 0.26, 0.43, 0.41, 0.17, iron)
    } else {
      const sx = x + half + 0.09
      box(sx, 1.84, z + 0.15, 0.18, 1.28, 1.68, iron)
      box(sx + 0.1, 1.84, z + 0.15, 0.04, 1.03, 1.46, 0xffb569, warm)
      for (let i = -2; i <= 2; i++) box(sx + 0.14, 1.84, z + 0.15 + i * 0.33, 0.08, 1.22, 0.055, iron)
      box(sx + 0.14, 1.86, z + 0.15, 0.09, 0.066, 1.62, iron)
      glow(sx + 0.25, 1.78, z + 0.15, 2.9, 0xff9942, 0.29)
      hoop(x + 2.52, 1.37, face + 0.15, 0.29, 0.089, red)
      for (const side of [-1, 1]) {
        front(2.52 + side * 0.29, 1.37, 0.15, 0.19, 0.14, 0.19, ivory)
        front(2.52, 1.37 + side * 0.29, 0.15, 0.14, 0.19, 0.19, ivory)
      }
      const mast = x + 0.9
      drum(mast, 6.41, z, 0.041, 0.078, 5.08, iron, 8)
      for (let i = 0; i < 8; i++) {
        const len = 0.89 - i * 0.065
        box(mast, 6.36 + i * 0.29, z, 2 * len, 0.042, 0.049, iron)
      }
      for (const side of [-1, 1]) {
        bar(vec(mast, 6.07, z), vec(mast + side * 1.71, 3.05, z + side * 2.31), 0.021, iron)
      }
      drum(mast, 8.99, z, 0.069, 0.069, 0.13, 0xff2d14, warm)
      glow(mast, 8.99, z, 1.25, 0xff3410, 0.85)
      cable(vec(mast, 6.33, z), vec(tx - 1.08, 9.74, tz + 0.86), 1.81)
      cable(vec(mast, 6.17, z), vec(tx - 1.1, 9.49, tz + 0.86), 2.04)
    }
  }
  cabin(-7.5, 1, 6, 0)
  cabin(8.5, -1, 5, 1)

  // Ship's bell, clapper and overhead yoke.
  const bx = -4.5,
    bz = -6
  for (const d of [-0.74, 0.74]) {
    box(bx + d, 1.64, bz - 0.39, 0.18, 3.35, 0.24, darkwood)
    box(bx + d, 0.29, bz - 0.39, 0.27, 0.63, 0.29, iron)
    bar(vec(bx + d, 2.69, bz - 0.4), vec(bx + d * 0.41, 3.18, bz - 0.4), 0.09, rust)
  }
  box(bx, 3.26, bz - 0.38, 2.17, 0.22, 0.36, darkwood)
  box(bx, 3.45, bz - 0.38, 2.33, 0.16, 0.74, iron)
  placard(bx, 3.28, bz - 0.02, 1.4, 2)
  const bell = (y, rt, rb, height, color) => drum(bx, y, bz - 0.38, rt, rb, height, color, 24)
  bell(2.97, 0.11, 0.11, 0.32, iron)
  bell(2.77, 0.18, 0.31, 0.16, copper)
  bell(2.47, 0.31, 0.39, 0.46, 0xbf743c)
  bell(2.17, 0.39, 0.51, 0.16, copper)
  bell(2.065, 0.52, 0.52, 0.072, 0xf6b158)
  bell(1.99, 0.039, 0.039, 0.21, rust)
  bell(1.902, 0.08, 0.08, 0.13, iron)
  blocks.push([bx - 0.88, bx + 0.88, bz - 0.57, bz - 0.21])

  function consoleUnit(x, z, i) {
    const m = lamps[i]
    blocks.push([x - 0.53, x + 0.53, z - 0.32, z + 0.34])
    const w = i === 3 ? 1.02 : 0.89
    box(x, 0.09, z, w + 0.08, 0.24, 0.6, 0x51504a)
    box(x, 0.58, z, w - 0.19, 0.94, 0.42, iron)
    for (let j = 0; j < 6; j++) box(x, 0.33 + 0.073 * j, z + 0.223, 0.41, 0.03, 0.04, black)
    box(x, 1.263, z, w, 0.72, 0.51, [0x2f6367, 0xa6482a, 0x826139, 0x913b2b][i])
    box(x, 1.27, z + 0.25, w - 0.098, 0.6, 0.056, 0x172529)
    box(x, 1.598, z + 0.028, w + 0.067, 0.064, 0.64, iron)
    box(x, 1.622, z + 0.341, w - 0.17, 0.036, 0.034, 0xffffff, m)
    for (const side of [-1, 1]) {
      for (const h of [1.019, 1.51])
        drum(x + side * (w / 2 - 0.097), h, z + 0.284, 0.017, 0.017, 0.021, ivory, 6, paint, PI / 2)
    }
    if (i === 0) {
      box(x, 1.351, z + 0.291, w - 0.34, 0.186, 0.022, 0xffffff, m)
      for (let j = -5; j <= 5; j++) {
        box(x + j * 0.046, 1.416, z + 0.308, 0.012, j % 2 ? 0.052 : 0.085, 0.018, iron)
      }
      box(x - 0.087, 1.351, z + 0.317, 0.021, 0.176, 0.016, red)
      for (const d of [-0.218, 0.218]) {
        drum(x + d, 1.123, z + 0.332, 0.091, 0.091, 0.086, 0xb3a692, 14, paint, PI / 2)
        box(x + d, 1.151, z + 0.377, 0.018, 0.09, 0.014, iron)
      }
      for (let j = -1; j <= 1; j++) box(x + j * 0.071, 1.13, z + 0.303, 0.041, 0.05, 0.024, 0xffffff, m)
    } else if (i === 1) {
      drum(x, 1.39, z + 0.311, 0.128, 0.128, 0.071, copper, 20, paint, PI / 2)
      drum(x, 1.39, z + 0.352, 0.108, 0.108, 0.04, 0xffffff, 20, m, PI / 2)
      bar(vec(x, 1.37, z + 0.384), vec(x + 0.06, 1.452, z + 0.384), 0.011, iron)
      for (let j = -1; j <= 1; j++) {
        const cx = x + j * 0.237
        drum(cx, 1.14, z + 0.337, 0.041, 0.041, 0.123, copper, 10, paint, PI / 2)
        hoop(cx, 1.14, z + 0.396, 0.092, 0.016, red, false, 12)
        for (let k = 0; k < 3; k++) {
          const a = (k * PI) / 3
          const dx = Math.sin(a) * 0.092,
            dy = Math.cos(a) * 0.092
          bar(vec(cx - dx, 1.14 - dy, z + 0.396), vec(cx + dx, 1.14 + dy, z + 0.396), 0.009, red)
        }
      }
    } else if (i === 2) {
      for (const d of [-0.28, -0.16, -0.04, 0.18]) {
        box(x + d, 1.35, z + 0.296, d > 0 ? 0.25 : 0.07, 0.078, 0.051, 0xffffff, m)
      }
      box(x, 1.127, z + 0.32, 0.44, 0.082, 0.09, copper)
      bar(vec(x, 1.867, z - 0.38), vec(x + 0.55, 1.75, z + 0.19), 0.02, ivory)
      bar(vec(x + 0.55, 1.75, z + 0.19), vec(x + 0.55, 1.34, z + 0.25), 0.02, ivory)
      hoop(x + 0.55, 1.248, z + 0.25, 0.095, 0.023, copper)
    } else {
      for (const d of [-0.277, 0.277]) {
        drum(x + d, 1.29, z + 0.31, 0.101, 0.101, 0.075, copper, 12, paint, PI / 2)
        drum(x + d, 1.29, z + 0.349, 0.071, 0.071, 0.033, 0xffffff, 12, m, PI / 2)
        box(x + d, 1.11, z + 0.31, 0.133, 0.021, 0.08, ivory)
      }
      box(x, 1.28, z + 0.31, 0.266, 0.408, 0.04, 0x7b6b59)
      box(x, 1.28, z + 0.335, 0.225, 0.101, 0.02, black)
      bar(vec(x, 1.28, z + 0.34), vec(x, 1.28, z + 0.54), 0.034, ivory)
      drum(x, 1.28, z + 0.54, 0.059, 0.059, 0.283, red, 12)
    }
    status.push(glow(x, 1.34, z + 0.44, 1.55, 0xff6e20, 0.57))
  }
  consoleUnit(-6, 3.6, 0)
  consoleUnit(7, 1.6, 1)
  consoleUnit(-4.5, -6, 2)
  consoleUnit(2.7, -6.55, 3)

  for (const [material, parts] of batches) {
    const merged = mergeGeometries(parts)
    const mesh = new THREE.Mesh(merged, material)
    mesh.receiveShadow = true
    group.add(mesh)
    for (const part of parts) part.dispose()
  }
  batches.clear()

  function update(t, mask, ending) {
    const on = ending !== 'silence'
    const bright = ending === 'light'
    const strength = bright ? 1.5 : 0.94 + 0.046 * Math.sin(t * 8.3)
    const blink = 0.25 + 0.75 * Math.max(0, Math.cos(t * PI)) ** 4
    topGlow.visible = on
    topGlow.scale.setScalar(1.55 + 0.92 * blink)
    warning.color.set(on ? 0xff2312 : 0x160e10)
    shaft.visible = bloom.visible = flare.visible = bright
    lens.color.set(bright ? 0xffffff : 0x252730)
    torch.intensity = bright ? strength * 18 : 0
    // The old west channel is on the left when looking inland from the pier.
    shaft.rotation.set(0.075, -1.62 + Math.sin(t * 0.39) * 0.54, 0, 'YXZ')
    shaftMat.uniforms.power.value = strength * 0.58
    bloom.material.opacity = strength * 0.73
    flare.material.opacity = strength * 0.84
    topGlow.material.opacity = blink
    for (let i = 0; i < 4; i++) {
      const active = i === 3 ? mask === 7 : (mask & (1 << i)) !== 0
      lamps[i].color.set(active ? 0x61ffcd : 0xffb13c)
      status[i].material.color.set(active ? 0x22ffcb : 0xff6312)
      status[i].material.opacity = active ? 0.51 : 0.53 + 0.22 * Math.sin(i + t * 2.9)
    }
  }
  update(0, 0, '')
  return { update, blocks }
}
