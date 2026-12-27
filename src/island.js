import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

const tau = Math.PI * 2,
  v = (...a) => new T.Vector3(...a)
export function buildIsland(scene) {
  let seed = 317
  const rnd = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  const between = (a, b) => a + (b - a) * rnd()
  const painted = new T.MeshLambertMaterial({ vertexColors: true, flatShading: true })
  const lit = new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide })
  const bins = new Map([
    [painted, []],
    [lit, []],
  ])
  const cube = new T.BoxGeometry(),
    stone = new T.DodecahedronGeometry(1),
    pole = new T.CylinderGeometry(1, 1, 1, 8)
  function put(shape, x, y, z, w, h, d, color, rot = 0, mat = painted) {
    const g = shape.index ? shape.toNonIndexed() : shape.clone()
    const q = typeof rot === 'number' ? new T.Quaternion().setFromAxisAngle(v(0, 1, 0), rot) : rot
    g.applyMatrix4(new T.Matrix4().compose(v(x, y, z), q, v(w, h, d)))
    const c = new T.Color(color),
      colors = new Float32Array(g.attributes.position.count * 3)
    for (let i = 0; i < colors.length; i += 3) c.toArray(colors, i)
    g.setAttribute('color', new T.BufferAttribute(colors, 3))
    bins.get(mat).push(g)
  }
  function line(a, b, r, col) {
    const m = a.clone().lerp(b, 0.5),
      delta = b.clone().sub(a)
    put(
      pole,
      ...m.toArray(),
      r,
      delta.length(),
      r,
      col,
      new T.Quaternion().setFromUnitVectors(v(0, 1, 0), delta.normalize()),
    )
  }
  function cable(a, b, drop) {
    let prev = a
    for (let k = 1; k <= 8; k++) {
      const u = k / 8,
        p = a.clone().lerp(b, u)
      p.y -= 4 * drop * (1 - u) * u
      line(prev, p, 0.026, 0x625056)
      prev = p
    }
  }
  // A weathered pier and the landing. Baked colour and shadows keep the geometry inexpensive.
  const avoid = []
  function pool(x, z, r, color, opacity) {
    const light = new T.Mesh(
      new T.PlaneGeometry(r, r),
      new T.MeshBasicMaterial({ map: glow, color, transparent: true, opacity, depthWrite: false }),
    )
    light.rotation.x = -Math.PI / 2
    light.position.set(x, 0.046, z)
    scene.add(light)
  }
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 128
  const ctx = canvas.getContext('2d'),
    grad = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
  for (const [stop, a] of [
    [0, 1],
    [0.12, 0.72],
    [0.4, 0.23],
    [0.8, 0.035],
    [1, 0],
  ])
    grad.addColorStop(stop, 'rgba(255,255,255,' + a + ')')
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, 128, 128)
  const glow = new T.CanvasTexture(canvas),
    lamps = []
  function lantern(x, y, z) {
    put(pole, x, y, z, 0.105, 0.29, 0.105, 0xffd598, 0, lit)
    for (const sign of [-1, 1]) put(pole, x, y + 0.17 * sign, z, 0.142, 0.05, 0.142, 0x413b42)
    for (let i = 0; i < 4; i++)
      put(
        pole,
        x + Math.cos(i * 1.57) * 0.096,
        y,
        z + Math.sin(i * 1.57) * 0.096,
        0.012,
        0.31,
        0.012,
        0x584044,
      )
    const sprite = new T.Sprite(
      new T.SpriteMaterial({
        map: glow,
        color: 0xff964d,
        blending: T.AdditiveBlending,
        depthWrite: false,
        transparent: true,
      }),
    )
    sprite.scale.setScalar(2.65)
    sprite.position.set(x, y, z)
    scene.add(sprite)
    lamps.push(sprite)
    pool(x, z, 4.3, 0xffab62, 0.33)
  }
  for (let i = 0; i < 32; i++) {
    const z = 7.65 + i * 0.343
    put(
      cube,
      0,
      -0.075,
      z,
      3.98 + rnd() * 0.09,
      0.16,
      0.331,
      new T.Color(0x80625d).multiplyScalar(between(0.66, 1.1)),
      between(-0.003, 0.003),
    )
    for (const a of [-1, 1]) put(pole, 1.56 * a, 0.01, z, 0.028, 0.014, 0.028, 0x262735)
    for (let j = 0; j < 4; j++)
      put(
        cube,
        between(-1.7, 1.7),
        0.009,
        z + between(-0.15, 0.15),
        between(0.14, 0.65),
        0.005,
        0.012,
        0x594746,
      )
  }
  for (const s of [-1, 1]) {
    for (let i = 0; i <= 4; i++) {
      const z = 7.6 + 2.65 * i,
        x = 1.93 * s
      put(pole, x, -0.5, z, 0.145, 3.12, 0.145, 0x534449)
      for (const y of [0.35, 0.79, 0.86, 0.93]) put(pole, x, y, z, 0.161, 0.049, 0.161, 0x9e805f)
      if (i % 2 === 0) lantern(x, 1.235, z)
      if (i) for (const h of [0.41, 0.89]) cable(v(x, h, z - 2.65), v(x, h, z), 0.22)
    }
  }
  // Sculpt the coast, plan a network of flagstone paths, then seed the verges with sea lavender.
  const base = new T.CircleGeometry(1, 80)
  base.rotateX(-Math.PI / 2)
  put(base, 0, -0.02, -2, 14.8, 1, 13.05, 0x23424b)
  for (let i = 0; i < 136; i++) {
    const a = (tau * i) / 136,
      x = 14.5 * Math.cos(a),
      z = 13 * Math.sin(a) - 2
    if (Math.abs(x) < 2.7 && z > 0) continue
    put(
      stone,
      x,
      -0.87,
      z,
      between(0.65, 1.65),
      between(0.99, 1.62),
      between(0.8, 1.6),
      [0x39405a, 0x293345, 0x50516a, 0x434263][i % 4],
      a,
    )
  }
  const paths = [
    [0, 9, 0, -4],
    [0, 7, -6, 5],
    [0, 6, 7, 3],
    [0, 0, -4.5, -4.7],
    [0, -3, 2.7, -5.4],
    [0, 2, 0, 7],
  ]
  const edge = (x, z) =>
    Math.min(
      ...paths.map(([a, b, c, d]) => {
        const m = c - a,
          n = d - b,
          k = Math.min(1, Math.max(0, ((x - a) * m + (z - b) * n) / (m * m + n * n)))
        return Math.hypot(x - a - k * m, z - b - k * n)
      }),
    )
  for (let j = -10; j < 17; j++)
    for (let i = -11; i < 12; i++) {
      const x = 0.73 * i + between(-0.1, 0.1),
        z = 0.59 * j + between(-0.07, 0.07)
      if (edge(x, z) > between(0.91, 1.52) || z > 7.5) continue
      put(
        stone,
        x,
        -0.069,
        z,
        between(0.42, 0.62),
        between(0.089, 0.119),
        between(0.35, 0.52),
        new T.Color(0x667487).multiplyScalar(between(0.55, 1.03)),
        between(0, tau),
      )
    }
  for (const [x, z] of [
    [-2.15, 6.38],
    [2.23, 6.38],
    [-1.7, 0.75],
    [2, -1.74],
    [-6.5, -4.6],
    [5.8, 3.85],
    [-7.5, 5.3],
  ]) {
    put(pole, x, 0.39, z, 0.132, 0.78, 0.132, 0x5b4240)
    put(pole, x, 0.73, z, 0.155, 0.09, 0.155, 0x927054)
    lantern(x, 0.964, z)
    avoid.push([x - 0.13, x + 0.13, z - 0.13, z + 0.13])
  }
  for (const [x, z] of [
    [-6, 4.2],
    [7, 2.15],
    [-4.5, -5.7],
    [2.7, -6],
  ])
    pool(x, z, 4, 0xff8542, 0.41)
  for (const [x, z, r] of [
    [-7.5, 1, 12],
    [8.5, -1, 12],
    [2.7, -9.5, 11],
  ])
    pool(x, z, r, 0x05071a, 0.85)
  const blades = [],
    palette = [],
    centers = []
  function tri(a, b, c, bottom, top) {
    blades.push(...a, ...b, ...c)
    palette.push(...bottom, ...bottom, ...top)
  }
  const grass = new T.Color(0x0e232e).toArray(),
    colors = [0x3d8387, 0x43717a, 0x317473, 0x457c8d, 0x4a8994].map((c) => new T.Color(c).toArray())
  for (let i = 0; i < 7400; i++) {
    const x = between(-14.3, 14.3),
      z = between(-14.4, 10.8)
    if (
      (x / 14.5) ** 2 + ((z + 2) / 12.9) ** 2 > 0.99 ||
      edge(x, z) < between(1, 1.63) ||
      (Math.abs(x) < 2.1 && z > 7)
    )
      continue
    const w = 0.04 + rnd() * 0.053,
      h = between(0.09, 0.45) * (0.85 + 0.4 * Math.sin(x + z))
    for (let j = 0; j < 3; j++) {
      const a = rnd() * tau,
        dx = w * Math.cos(a),
        dz = w * Math.sin(a)
      tri(
        [x - dx, -0.024, z - dz],
        [x + dx, -0.024, z + dz],
        [x + dz * 2 + 0.1, h * rnd() + 0.075, z + dx * 1.6],
        grass,
        colors[i % 5],
      )
    }
    if (i % 5 === 0) {
      const y = h + 0.11 + 0.14 * rnd(),
        c = new T.Color([0xb9bbff, 0x70f9ff, 0x9395ff, 0xffbbc9][i % 4]).toArray()
      for (let j = 0; j < 4; j++) {
        const a = (j * tau) / 4,
          m = 0.07 * Math.cos(a),
          n = 0.07 * Math.sin(a)
        tri(
          [x, y - 0.075, z],
          [x + m - n * 0.64, y, z + n + m * 0.64],
          [x + m + n * 0.8, y + 0.033, z + n - m * 0.8],
          colors[3],
          c,
        )
      }
      if (i % 3 === 0) centers.push(x, y + 0.024, z)
    }
  }
  const foliage = new T.BufferGeometry()
  foliage.setAttribute('position', new T.Float32BufferAttribute(blades, 3))
  foliage.setAttribute('color', new T.Float32BufferAttribute(palette, 3))
  const wind = { value: 0 },
    grove = new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide })
  grove.onBeforeCompile = (shader) => {
    shader.uniforms.t = wind
    shader.vertexShader =
      'uniform float t;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\n transformed.x += .21*position.y*sin(1.4*t+position.x*.9+position.z*.6);',
      )
  }
  scene.add(new T.Mesh(foliage, grove))
  // A few windblown coastal pines frame the tower without masking its silhouette.
  for (const [x, z, h] of [
    [-11, -3, 5],
    [-10, -6, 6.3],
    [-8.2, -7, 4.9],
    [-6.8, -10, 5.3],
    [-9, -9, 6.1],
    [7, -8, 4.4],
    [8.8, -7, 6.1],
    [10, -6, 4.1],
    [11, 3, 4.2],
    [-12, 1, 3.1],
  ]) {
    avoid.push([x - 0.14, x + 0.14, z - 0.14, z + 0.14])
    put(pole, x, h * 0.37, z, 0.15, h * 0.74, 0.15, 0x44343d)
    for (let j = 0; j < 5; j++) {
      let r = (1 - j * 0.147) * h * 0.27
      put(
        new T.ConeGeometry(1, 1, 8),
        x + j * 0.067,
        h * (0.42 + j * 0.106),
        z,
        r,
        h * 0.44,
        r,
        [0x142736, 0x193141, 0x203a46, 0x28444b, 0x30535a][j],
        rnd(),
      )
    }
  }
  const points = new T.BufferGeometry()
  for (let i = 0; i < 480; i++)
    centers.push(between(-15, 15), 0.21 + Math.pow(rnd(), 2) * 6.4, between(-14, 18))
  points.setAttribute('position', new T.Float32BufferAttribute(centers, 3))
  const sparks = new T.ShaderMaterial({
    uniforms: { t: wind },
    transparent: true,
    blending: T.AdditiveBlending,
    depthWrite: false,
    vertexShader: `uniform float t;varying float k;varying float a;
    void main(){vec3 p=position;float phase=position.x*24.+position.z*3.;
      k=fract(phase);p.y+=.19*sin(phase+t*.88);p.x+=.33*sin(phase*3.+t*.42);
      vec4 eye=modelViewMatrix*vec4(p,1.);
      a=(.52+.45*sin(t*1.8+phase))*smoothstep(.1,1.5,-eye.z);
      gl_Position=projectionMatrix*eye;gl_PointSize=clamp((56.+90.*k)/max(.2,-eye.z),2.,44.);
    }`,
    fragmentShader: `varying float k;varying float a;void main(){vec2 uv=gl_PointCoord-.5;float d=length(uv);
      vec3 hue=mix(vec3(.26,.96,1.),vec3(1.,.73,.37),step(.66,k));
      gl_FragColor=vec4(hue,a*(exp(-12.*d)+.55*exp(-6.*d)+1.-smoothstep(.01,.09,d)));
    }`,
  })
  scene.add(new T.Points(points, sparks))
  for (const [m, parts] of bins) {
    scene.add(new T.Mesh(mergeGeometries(parts), m))
    parts.forEach((g) => g.dispose())
  }
  return {
    avoid,
    update(t) {
      wind.value = t
      lamps.forEach((l, i) => {
        l.material.opacity = 0.68 + 0.105 * Math.sin(2 * t + i)
      })
    },
  }
}
