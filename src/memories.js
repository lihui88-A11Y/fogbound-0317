import * as T from 'three'

// These apparitions live in Jiang Yao's memory, not in the accident record.
export const scraps = [
  [
    0.42,
    9.2,
    '栈桥 · 七岁',
    '她把一张废海图折成小船，在船腹写下我的名字。\n「海那么大，它怎么认得家？」\n「听见你就认得。」',
  ],
  [
    0.45,
    3.85,
    '石径 · 月牙',
    '那年我偷偷用小锉刀，在她的铜哨上刻了半个月亮。刻歪了。她却把它挂在胸前，见谁都要拿出来显摆。',
  ],
  [
    -0.83,
    -4.24,
    '塔前 · 门后的约定',
    '有次我嫌她敲门太轻，假装没听见。她在门外笑起来。\n「以后要是我敲三短一长，你就敲一声长的，让我知道你在家。」',
  ],
]
export function buildMemories(scene) {
  const points = [],
    colors = []
  function face(a, b, c, tint) {
    points.push(...a, ...b, ...c)
    const col = new T.Color(tint).toArray()
    colors.push(...col, ...col, ...col)
  }
  for (const side of [-1, 1]) {
    const a = [-0.5, 0.2, 0],
      b = [-0.26, 0, 0.12 * side],
      c = [0.26, 0, 0.12 * side],
      d = [0.5, 0.2, 0],
      e = [0, 0.14, 0.22 * side]
    face(a, b, e, 0xffbe68)
    face(b, c, e, 0xffe0a0)
    face(e, c, d, 0xffce75)
    face([-0.26, 0.08, 0], [0.26, 0.08, 0], [0, 0.41, 0], 0xfff5ce)
    face([0, 0.41, 0], [0, 0.11, 0.19 * side], [0.26, 0.08, 0], 0xffdfa0)
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(points, 3))
  g.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  const mat = new T.MeshBasicMaterial({ side: T.DoubleSide, vertexColors: true })
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const ctx = c.getContext('2d'),
    grad = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
  grad.addColorStop(0, '#ffb23e')
  grad.addColorStop(0.38, '#ff9b334a')
  grad.addColorStop(1, '#ff723300')
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, 128, 128)
  const halo = new T.SpriteMaterial({
    map: new T.CanvasTexture(c),
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
  })
  const list = scraps.map(([x, z]) => {
    const mesh = new T.Mesh(g, mat),
      light = new T.Sprite(halo)
    mesh.position.set(x, 0.9, z)
    mesh.scale.setScalar(0.68)
    light.position.y = 0.2
    light.scale.setScalar(2.8)
    scene.add(mesh)
    mesh.add(light)
    return mesh
  })
  return function update(time, visible, found, walk) {
    let nearby = -1
    list.forEach((o, i) => {
      o.visible = visible && !(found & (1 << i))
      if (!o.visible) return
      o.position.y = 1.1 + 0.085 * Math.sin(i + time * 1.6)
      o.rotation.y =
        Math.atan2(walk.x - o.position.x, walk.z - o.position.z) + 0.3 * Math.sin(time * 1.2)
      o.rotation.z = 0.1 * Math.cos(time * 1.4)
      if (Math.hypot(walk.x - o.position.x, walk.z - o.position.z) < 2.9) nearby = i
    })
    return nearby
  }
}
