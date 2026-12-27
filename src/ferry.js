import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

const sea = -1.35,
  pi = Math.PI
const vec = (...args) => new T.Vector3(...args)
const clamp = (t) => Math.min(1, Math.max(0, t))
const smooth = (t) => {
  const x = clamp(t)
  return x * x * (3 - 2 * x)
}
const mix = (a, b, t) => a + (b - a) * t

// All boat coordinates use +X for the bow, +Y for elevation above the waterline.
function buildLaunch(boat) {
  const steel = 0x202c41,
    ivory = 0xfff2d5,
    red = 0xb42c35,
    rubber = 0x0a1426
  const body = new T.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: T.DoubleSide })
  const glass = new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide })
  const bins = new Map([
    [body, []],
    [glass, []],
  ])
  const cube = new T.BoxGeometry(),
    pole = new T.CylinderGeometry(1, 1, 1, 8)
  function paint(g, col, mat) {
    const c = new T.Color(col),
      colors = new Float32Array(g.attributes.position.count * 3)
    for (let i = 0; i < colors.length; i += 3) c.toArray(colors, i)
    g.setAttribute('color', new T.BufferAttribute(colors, 3))
    g.deleteAttribute('uv')
    bins.get(mat).push(g)
  }
  function put(shape, x, y, z, w, h, d, col, rot = 0, mat = body) {
    const q = typeof rot === 'number' ? new T.Quaternion().setFromAxisAngle(vec(0, 0, 1), rot) : rot
    const geo = shape.index ? shape.toNonIndexed() : shape.clone()
    geo.applyMatrix4(new T.Matrix4().compose(vec(x, y, z), q, vec(w, h, d)))
    paint(geo, col, mat)
  }
  const box = (...args) => put(cube, ...args)
  function rod(a, b, r, col, mat) {
    const d = vec(...b).sub(vec(...a)),
      c = vec(...a).addScaledVector(d, 0.5)
    put(
      pole,
      c.x,
      c.y,
      c.z,
      r,
      d.length(),
      r,
      col,
      new T.Quaternion().setFromUnitVectors(vec(0, 1, 0), d.normalize()),
      mat,
    )
  }
  function skin(points, col) {
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(points.flat(), 3))
    geo.computeVertexNormals()
    paint(geo, col, body)
  }

  // Chine, hull stripe, rubbing strake and sheer line all follow the same frames.
  const frames = [
    [-1.85, 0.52, 0.04],
    [-1.55, 0.69, 0],
    [-0.8, 0.73, 0],
    [0.65, 0.73, 0],
    [1.18, 0.59, 0.045],
    [1.63, 0.34, 0.11],
    [2, 0, 0.22],
  ]
  const near = (i, side, y, f = 1) => {
    const [x, w, lift] = frames[i]
    return [x * f, y + lift * smooth(y / 0.61), side * w * f]
  }
  for (const [y1, y2, f1, f2, col] of [
    [-0.32, 0.09, 0.82, 0.938, steel],
    [0.09, 0.405, 0.938, 0.995, red],
    [0.405, 0.475, 0.995, 1, ivory],
    [0.475, 0.535, 1, 1.016, rubber],
    [0.535, 0.59, 1.016, 1, red],
    [0.59, 0.626, 1, 1, ivory],
  ]) {
    for (const side of [1, -1]) {
      for (let i = 0; i < frames.length - 1; i++) {
        const a = near(i, side, y1, f1),
          b = near(i + 1, side, y1, f1)
        const c = near(i + 1, side, y2, f2),
          d = near(i, side, y2, f2)
        skin([a, b, c, c, d, a], col)
      }
    }
    const a = near(0, -1, y1, f1),
      b = near(0, 1, y1, f1),
      c = near(0, 1, y2, f2),
      d = near(0, -1, y2, f2)
    skin([a, b, c, c, d, a], col)
  }
  for (let i = 0; i < frames.length - 1; i++) {
    const a = near(i, 1, 0.626),
      b = near(i, -1, 0.626),
      c = near(i + 1, -1, 0.626),
      d = near(i + 1, 1, 0.626)
    skin([a, b, c, c, d, a], 0x886355)
  }
  // Passenger cabin and wheelhouse.
  box(-0.22, 0.87, 0, 2.49, 0.51, 1.19, ivory)
  box(-0.22, 1.27, 0, 2.46, 0.43, 1.15, steel)
  box(-0.22, 1.5, 0, 2.6, 0.076, 1.29, ivory)
  box(-0.22, 1.57, 0, 2.67, 0.072, 1.33, red)
  box(-0.22, 1.615, 0, 2.53, 0.038, 1.23, ivory)
  for (const s of [-1, 1]) {
    box(-0.22, 0.963, 0.6 * s, 2.5, 0.047, 0.024, red)
    box(-0.22, 1.046, 0.6 * s, 2.5, 0.036, 0.03, steel)
    for (let i = 0; i < 6; i++) {
      const x = -1.214 + i * 0.395
      box(
        x,
        1.263,
        0.581 * s,
        0.326,
        0.297,
        0.015,
        [0xffb95b, 0xffdf8e, 0xffbd63, 0xffd088, 0xeba457, 0xffdf89][i],
        0,
        glass,
      )
      box(x, 1.39, 0.594 * s, 0.33, 0.025, 0.014, 0xfff3b8, 0, glass)
      box(x - 0.195, 1.263, 0.587 * s, 0.024, 0.422, 0.025, ivory)
    }
    box(1.015, 1.267, s * 0.26, 0.025, 0.298, 0.427, 0xffdc83, 0, glass)
    box(-1.457, 1.267, s * 0.26, 0.025, 0.298, 0.427, 0xffc061, 0, glass)
    // Side rails, fenders, lifebuoys, mooring lines and navigation lights.
    for (let i = 0; i < frames.length - 1; i++) {
      const a = near(i, s, 0.626),
        b = near(i + 1, s, 0.626)
      const high = ([x, y, z], h) => [x * 0.99, y + h, z * 0.986]
      rod(a, high(a, 0.28), 0.012, ivory)
      for (const h of [0.14, 0.28]) rod(high(a, h), high(b, h), 0.011, ivory)
    }
    for (const x of [-1.28, 0.55]) {
      rod([x, 0.88, 0.701 * s], [x, 0.49, 0.743 * s], 0.009, steel)
      put(new T.TorusGeometry(0.119, 0.042, 6, 18), x, 0.427, 0.746 * s, 1, 1, 1, rubber)
    }
    put(new T.TorusGeometry(0.132, 0.042, 6, 20), -0.55, 0.845, 0.74 * s, 1, 1, 1, 0xff5326)
    for (const a of [-1, 1]) {
      box(-0.55 + 0.133 * a, 0.845, 0.74 * s, 0.087, 0.062, 0.09, ivory)
      box(-0.55, 0.845 + 0.13 * a, 0.74 * s, 0.055, 0.089, 0.09, ivory)
    }
    box(0.89, 1.67, 0.55 * s, 0.154, 0.086, 0.105, s > 0 ? 0xff4c36 : 0x4bffac, 0, glass)
    rod([-0.31, 2.49, 0], [-1.48, 1.63, 0.51 * s], 0.007, steel)
  }
  rod([2, 0.845, 0], [1.98, 1.126, 0], 0.014, ivory)
  // Wheelhouse aerial, stack, searchlight and mast.
  put(pole, -0.88, 1.85, 0, 0.151, 0.435, 0.151, steel)
  put(pole, -0.88, 1.893, 0, 0.156, 0.119, 0.156, red)
  put(pole, -0.88, 2.064, 0, 0.175, 0.044, 0.175, rubber)
  box(-1.237, 1.72, 0, 0.245, 0.162, 0.694, 0xcbd0d0)
  box(0.32, 1.757, 0, 0.66, 0.25, 0.702, ivory)
  box(0.32, 1.786, 0, 0.67, 0.123, 0.714, steel)
  box(0.32, 1.902, 0, 0.71, 0.04, 0.768, red)
  rod([-0.31, 1.585, 0], [-0.31, 2.645, 0], 0.025, steel)
  rod([-0.31, 2.265, -0.428], [-0.31, 2.265, 0.428], 0.019, ivory)
  rod([-0.31, 2.475, 0], [0.26, 2.475, 0], 0.019, steel)
  rod([-0.31, 2.645, 0], [-0.31, 2.729, 0], 0.047, 0xffdc93, glass)
  rod([0.93, 1.67, 0], [0.93, 2.119, 0], 0.01, steel)
  skin(
    [
      [-0.052, 2.45, 0],
      [-0.052, 2.25, 0],
      [0.108, 2.35, -0.011],
    ],
    ivory,
  )
  skin(
    [
      [0.028, 2.4, -0.0055],
      [0.028, 2.3, -0.0055],
      [0.279, 2.35, 0.036],
    ],
    red,
  )
  rod([0.83, 1.7, 0], [1.032, 1.7, 0], 0.089, steel)
  rod([1.03, 1.7, 0], [1.054, 1.7, 0], 0.077, 0xfff2bb, glass)
  box(1.4, 0.763, 0, 0.159, 0.189, 0.151, steel)
  box(1.4, 0.853, 0, 0.269, 0.06, 0.189, rubber)
  for (const [mat, geos] of bins) boat.add(new T.Mesh(mergeGeometries(geos), mat))

  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 128
  const ctx = canvas.getContext('2d')
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.font = 'bold 102px sans-serif'
  ctx.fillStyle = '#fff9db'
  ctx.fillText('白鹿  07', 256, 67)
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  const name = new T.Mesh(
    new T.PlaneGeometry(0.782, 0.19),
    new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false }),
  )
  name.position.set(0.012, 0.259, 0.726)
  boat.add(name)
}

// Local water detail is projected onto the sea instead of billboarding the reflection.
function makeWake() {
  const uniforms = {
    time: { value: 0 },
    speed: { value: 1 },
    alpha: { value: 1 },
    direction: { value: new T.Vector2() },
  }
  const water = new T.Mesh(
    new T.PlaneGeometry(12, 12),
    new T.ShaderMaterial({
      uniforms,
      transparent: true,
      depthWrite: false,
      vertexShader: `varying vec2 p;
      void main(){
        p=vec2(position.x,-position.y);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
      fragmentShader: `
      varying vec2 p;
      uniform float time,speed,alpha;
      uniform vec2 direction;
      void main(){
        vec2 local=vec2(dot(p,direction),dot(p,vec2(-direction.y,direction.x)));
        float span=max(0.,-p.y);
        float bands=sin(27.*p.y+2.3*time+3.*sin(14.*p.y-.91*time)+.8*sin(11.*p.x+time));
        float scatter=sin(17.*p.y-time)+.5*sin(29.*p.y+.77*time);
        float dx=p.x+.14*scatter+.058*span*bands;
        float glint=smoothstep(.12,.70,bands)*exp(-2.8*dx*dx);
        float shadow=exp(-.61*local.x*local.x-2.22*local.y*local.y);
        float hull=length(vec2(local.x*.48,local.y*1.32));
        float ripple=sin(29.*hull-4.*time+1.5*scatter);
        float foam=.63*exp(-4.5*abs(hull-.987))*(.62+.38*ripple);
        float tail=smoothstep(.35,2.5,-local.x)*(1.-smoothstep(2.,5.7,-local.x));
        foam+=tail*speed*(.34+.12*bands)*exp(-1.5*abs(abs(local.y)-.255+.23*local.x));
        float reflected=(.27*exp(-1.03*dx*dx)+.77*glint)*exp(-.59*abs(span-1.1))*
          smoothstep(.15,.83,span)*(1.-smoothstep(3.8,5.9,span));
        vec3 col=mix(vec3(.021,.055,.111),vec3(1.,.688,.23),smoothstep(.0,.17,reflected));
        col=mix(col,vec3(.58,.919,.959),smoothstep(.03,.4,foam));
        gl_FragColor=vec4(col,alpha*clamp(.86*shadow+foam+reflected,0.,1.));
      }`,
    }),
  )
  water.rotation.x = -pi / 2
  return water
}

export function buildFerry(scene) {
  const root = new T.Group(),
    boat = new T.Group(),
    wake = makeWake()
  root.visible = false
  root.add(boat, wake)
  scene.add(root)
  buildLaunch(boat)

  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 128
  const ctx = canvas.getContext('2d'),
    grad = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
  for (const [stop, a] of [
    [0, 1],
    [0.08, 0.73],
    [0.21, 0.34],
    [0.5, 0.073],
    [1, 0],
  ])
    grad.addColorStop(stop, 'rgba(255,255,255,' + a + ')')
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, 128, 128)
  const halo = new T.CanvasTexture(canvas)
  function glow(x, y, z, w, color) {
    const light = new T.Sprite(
      new T.SpriteMaterial({
        map: halo,
        color,
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
      }),
    )
    light.position.set(x, y, z)
    light.scale.setScalar(w)
    boat.add(light)
    return light
  }
  const mast = glow(-0.31, 2.7, 0, 1.26, 0xffcb6e)
  glow(1.104, 1.71, 0, 1.53, 0xffca61)
  glow(0.94, 1.712, 0.594, 0.664, 0xff381e)
  for (let i = 0; i < 3; i++) glow(-0.99 + i * 0.814, 1.253, 0.636, 1.113, 0xff943a)
  const hullMaterials = boat.children.filter((o) => o.isMesh).map((o) => o.material)
  const lamps = boat.children.filter((o) => o.isSprite)

  // The two ridges are outside the deep channel traversed by the successful route.
  const reefMat = new T.MeshLambertMaterial({ vertexColors: true, flatShading: true })
  const rocks = []
  for (const [x, z, h] of [
    [-4.29, 30.39, 1.327],
    [4.76, 27.28, 0.94],
  ]) {
    for (let i = 0; i < 6; i++) {
      const g = new T.DodecahedronGeometry(1)
      const v = g.attributes.position
      const c = new T.Color([0x394267, 0x293448, 0x495478][i % 3]),
        rgb = []
      for (let j = 0; j < v.count; j++) rgb.push(c.r, c.g, c.b)
      g.setAttribute('color', new T.Float32BufferAttribute(rgb, 3))
      g.scale(0.53 + 0.112 * (i % 3), h * (i === 0 ? 1.21 : 0.44 + 0.15 * (i % 3)), 0.84)
      g.rotateZ(0.23 * Math.sin(i))
      g.rotateY(i * 0.53)
      g.translate(x + Math.sign(x) * (0.75 * i - 0.3), sea - 0.13, z + 0.764 * Math.sin(i))
      rocks.push(g)
    }
  }
  const shoals = new T.Mesh(mergeGeometries(rocks), reefMat)
  shoals.visible = false
  scene.add(shoals)

  // A curtain of sea fret crosses in front of the stranded hull and its reflection.
  const mistUniforms = { clock: { value: 0 }, strength: { value: 0 } }
  const mist = new T.Mesh(
    new T.PlaneGeometry(16, 6.5),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: mistUniforms,
      vertexShader: `varying vec2 vUv;
      void main(){
        vUv=uv;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
      fragmentShader: `varying vec2 vUv;
      uniform float clock,strength;
      void main(){
        vec2 p=vUv-.5;
        float t=clock*.31;
        float a=sin(10.*p.x+t+sin(14.*p.y+t));
        float b=sin(25.*p.y-1.3*t+1.28*sin(13.*p.x+2.4*t));
        float edge=length(vec2(p.x,p.y+.063*a+.023*b));
        float fog=(1.-smoothstep(.14,.49,edge))*(.94+.034*b);
        gl_FragColor=vec4(vec3(.19,.29,.36)+.017*a+.019*b,fog*strength);
      }`,
    }),
  )
  mist.position.set(-2.54, -0.04, 26.04)
  mist.rotation.y = pi
  mist.visible = false
  mist.renderOrder = 14
  scene.add(mist)
  const target = vec(2.4375, -1, 29.7)
  return {
    target,
    update(time, ending, age = 0) {
      const bad = ending === 'light'
      root.visible = !!ending && (!bad || age < 6.15)
      shoals.visible = !!ending
      mist.visible = bad && age > 4.25
      mistUniforms.clock.value = time
      mistUniforms.strength.value = smooth((age - 4.25) / 1.6)
      if (!ending) return
      const u = clamp(age / (bad ? 4.53 : 6.14)),
        k = u + u * u - u * u * u
      const impact = bad ? Math.max(0, age - 4.24) : 0
      const x = bad ? mix(3.25, -3.28, k) : mix(3.25, 0, k * (0.47 + 0.53 * k))
      const z = bad ? 29.7 - 1.62 * Math.sin(pi * k) + 1.04 * k : 29.7 - 5.96 * (1 - (1 - k) ** 1.65)
      target.set(x * 0.75, -1, z)
      if (!root.visible) return
      const yaw = bad
        ? mix(2.34, 3.77, smooth(k)) + smooth(impact / 0.7) * 0.34
        : mix(1.79, 3.002, smooth(k))
      const fade = 1 - smooth((impact - 0.63) / 1.21)
      boat.position.set(x, sea + 0.038 * Math.sin(1.75 * time), z)
      boat.rotation.set(
        0.042 * Math.sin(1.76 * time) + 0.34 * smooth(impact / 0.4),
        yaw,
        0.019 * Math.cos(time * 1.49) - 0.143 * Math.sin(8 * impact) * Math.exp(-2 * impact),
        'YXZ',
      )
      wake.position.set(x, sea + 0.009, z)
      const effect = wake.material.uniforms
      effect.time.value = time
      effect.alpha.value = fade
      effect.speed.value = 1 - smooth((k - 0.68) / 0.32)
      effect.direction.value.set(Math.cos(yaw), -Math.sin(yaw))
      for (const mat of hullMaterials) {
        const blending = fade < 1 || !!mat.map
        if (mat.transparent !== blending) {
          mat.transparent = blending
          mat.needsUpdate = true
        }
        mat.opacity = fade
      }
      for (const lamp of lamps)
        lamp.material.opacity = fade * (lamp === mast ? 0.61 + 0.39 * Math.sin(time * 4.1) : 0.68)
    },
  }
}
