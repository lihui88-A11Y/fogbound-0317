// The interaction points face the pier (+Z). Stop far enough away to see each panel.
const stops = [
  [-6, 3.6],
  [7, 1.6],
  [-4.5, -6],
  [2.7, -6.55],
].map(([x, z]) => ({ x, z: z + 1.75 }))
const focusPitch = -Math.atan2(1.62 - 1.3, 1.75)
const distance = (a, b) => Math.hypot(b.x - a.x, b.z - a.z)
const arc = (angle) => Math.atan2(Math.sin(angle), Math.cos(angle))
const island = (x, z) => (x / 14.8) ** 2 + ((z + 2) / 13.05) ** 2 < 0.85
const pier = (x, z) => Math.abs(x) < 1.58 && z >= 7 && z <= 17.7

// The island and pier are each convex. If we change surfaces, the segment
// must still lie inside the ellipse at the point where it leaves the pier.
function supported(a, b) {
  if (island(a.x, a.z) && island(b.x, b.z)) return true
  if (!pier(a.x, a.z)) [a, b] = [b, a]
  if (!pier(a.x, a.z)) return false
  if (pier(b.x, b.z)) return true
  if (!island(b.x, b.z)) return false
  if (Math.abs(b.x) < 1.58) return true
  const x = Math.sign(b.x) * 1.58
  return island(x, a.z + ((b.z - a.z) * (x - a.x)) / (b.x - a.x))
}

// Segment vs. an expanded wall, including contact at the corners.
function hits(a, b, [x0, x1, z0, z1]) {
  if (
    Math.max(a.x, b.x) < x0 ||
    Math.min(a.x, b.x) > x1 ||
    Math.max(a.z, b.z) < z0 ||
    Math.min(a.z, b.z) > z1
  )
    return false
  const dx = b.x - a.x,
    dz = b.z - a.z
  if (dx === 0 || dz === 0) return true
  const tx0 = (x0 - a.x) / dx,
    tx1 = (x1 - a.x) / dx
  const tz0 = (z0 - a.z) / dz,
    tz1 = (z1 - a.z) / dz
  return (
    Math.max(Math.min(tx0, tx1), Math.min(tz0, tz1)) <= Math.min(Math.max(tx0, tx1), Math.max(tz0, tz1))
  )
}

function findPath(start, goal, corners, edges, clear) {
  if (clear(start, goal)) return [goal]
  // A* on a visibility graph. Using straight-line distance as the lower bound
  // lets us take oblique shortcuts while keeping each entire segment walkable.
  const nodes = [...corners, start, goal]
  const src = corners.length,
    dst = src + 1
  const costs = new Float64Array(nodes.length).fill(Infinity)
  const parent = new Int32Array(nodes.length)
  const open = new Set([src])
  costs[src] = 0
  function relax(from, to, length) {
    const total = costs[from] + length
    if (total >= costs[to]) return
    costs[to] = total
    parent[to] = from
    open.add(to)
  }
  while (open.size) {
    let current,
      lowest = Infinity
    for (const i of open) {
      const estimate = costs[i] + distance(nodes[i], goal)
      if (estimate < lowest) {
        current = i
        lowest = estimate
      }
    }
    if (current === dst) {
      const route = []
      for (let i = dst; i !== src; i = parent[i]) route.push(nodes[i])
      return route.reverse()
    }
    open.delete(current)
    if (current === src) {
      corners.forEach((point, i) => {
        if (clear(start, point)) relax(src, i, distance(start, point))
      })
    } else {
      for (const [i, length] of edges[current]) relax(current, i, length)
      if (clear(nodes[current], goal)) relax(current, dst, distance(nodes[current], goal))
    }
  }
  return null
}

export function createWalk(blocks) {
  const radius = 0.27
  const walls = blocks.map(([a, b, c, d]) => [a - radius, b + radius, c - radius, d + radius])
  const clear = (a, b) => supported(a, b) && !walls.some((wall) => hits(a, b, wall))
  const corners = [
    { x: 0, z: 8.25 },
    { x: -1.28, z: 9.66 },
    { x: 1.28, z: 9.66 },
  ]
  for (const [a, b, c, d] of walls) {
    for (const x of [a - 0.18, b + 0.18]) {
      for (const z of [c - 0.18, d + 0.18]) {
        const point = { x, z }
        if (clear(point, point)) corners.push(point)
      }
    }
  }
  const edges = corners.map(() => [])
  corners.forEach((a, i) => {
    for (let j = 0; j < i; j++) {
      const b = corners[j]
      if (!clear(a, b)) continue
      const length = distance(a, b)
      edges[i].push([j, length])
      edges[j].push([i, length])
    }
  })

  let route = [],
    target = null
  const walk = { reset, go, cancel, tick }
  reset()
  return walk

  function reset(x = 0, z = 14, yaw = 0, pitch = 0.07) {
    Object.assign(walk, { x, z, yaw, pitch })
    cancel()
  }

  function cancel() {
    route = []
    target = null
    walk.auto = false
    walk.moving = false
  }

  function go(i) {
    cancel()
    if (!Number.isInteger(i) || !stops[i]) return false
    const path = findPath(walk, stops[i], corners, edges, clear)
    if (!path) return false
    route = path
    target = i
    walk.auto = true
    return true
  }

  function manual(dt, forward, right) {
    const beforeX = walk.x,
      beforeZ = walk.z
    const stride = (dt * 3.6) / Math.max(1, Math.hypot(forward, right))
    const s = Math.sin(walk.yaw),
      c = Math.cos(walk.yaw)
    const x = walk.x + (right * c - forward * s) * stride
    const z = walk.z + (-forward * c - right * s) * stride
    if (clear(walk, { x, z })) {
      walk.x = x
      walk.z = z
    } else {
      // Allow sliding along walls without crossing a corner.
      if (clear(walk, { x, z: walk.z })) walk.x = x
      if (clear(walk, { x: walk.x, z })) walk.z = z
    }
    walk.moving = walk.x !== beforeX || walk.z !== beforeZ
  }

  function follow(dt) {
    const point = route[0]
    const remaining = distance(walk, point)
    const last = route.length === 1
    const heading = Math.atan2(walk.x - point.x, walk.z - point.z)
    const blend = last ? 1 - Math.min(1, remaining / 2.5) : 0
    const aim = heading + blend * arc(-heading)
    const turn = arc(aim - walk.yaw)
    const amount = 1 - Math.exp(-dt * 7.5)
    walk.yaw += Math.max(-3.1 * dt, Math.min(3.1 * dt, turn * amount))
    walk.pitch += (-0.025 + (focusPitch + 0.025) * blend - walk.pitch) * amount
    // Slow down on sharp turns and ease into the last metre.
    const speed = 4.6 * (0.55 + 0.45 * Math.max(0, Math.cos(turn)))
    const step = dt * (last ? Math.min(speed, 0.42 + 4 * remaining) : speed)
    walk.moving = remaining > 0.005
    if (step < remaining) {
      walk.x += ((point.x - walk.x) * step) / remaining
      walk.z += ((point.z - walk.z) * step) / remaining
    } else {
      walk.x = point.x
      walk.z = point.z
      if (!last) route.shift()
      else if (Math.abs(arc(walk.yaw)) < 0.025 && Math.abs(walk.pitch - focusPitch) < 0.012) {
        const arrived = target
        walk.yaw = 0
        walk.pitch = focusPitch
        cancel()
        return arrived
      }
    }
    return null
  }

  function tick(dt, forward = 0, right = 0) {
    const manualInput = forward !== 0 || right !== 0
    if (manualInput && walk.auto) cancel()
    if (!walk.auto && !manualInput) {
      walk.moving = false
      return null
    }
    // Bound each step even on slow phones so wall sliding stays predictable.
    const count = Math.ceil(dt * 60)
    for (let i = 0; i < count; i++) {
      if (walk.auto) {
        const arrived = follow(dt / count)
        if (arrived !== null) return arrived
      } else manual(dt / count, forward, right)
    }
    return null
  }
}
