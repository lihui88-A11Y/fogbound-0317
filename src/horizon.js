import * as THREE from 'three'

const TAU = Math.PI * 2
function generator(seed) {
  return () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
}

// A periodic noise field in R, wave slopes in GB and a pitted lunar surface in A.
// Baking this once avoids per-fragment noise loops on phone GPUs.
function makeWeatherMap() {
  const size = 256,
    last = size - 1,
    count = size * size
  const noise = new Float32Array(count)
  const data = new Uint8Array(count * 4)
  const random = generator(317)
  const fade = (x) => x * x * (3 - 2 * x)
  const byte = (n) => Math.max(0, Math.min(255, n * 255))
  for (let scale = 4, a = 0.51; scale <= 128; scale *= 2, a *= 0.5) {
    const grid = Float32Array.from({ length: scale * scale }, random)
    for (let y = 0; y < size; y++) {
      const v = (y * scale) / size,
        row = Math.floor(v)
      const r = row * scale,
        s = ((row + 1) % scale) * scale,
        fy = fade(v - row)
      for (let x = 0; x < size; x++) {
        const u = (x * scale) / size,
          i = Math.floor(u),
          j = (i + 1) % scale
        const fx = fade(u - i)
        const bottom = grid[r + i] * (1 - fx) + grid[r + j] * fx
        const top = grid[s + i] * (1 - fx) + grid[s + j] * fx
        noise[y * size + x] += a * (bottom * (1 - fy) + top * fy)
      }
    }
  }
  const at = (x, y) => noise[(x & last) + (y & last) * size]
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = (y * size + x) * 4
      data[i] = byte(at(x, y))
      data[i + 1] = byte(0.5 + 10 * (at(x + 1, y) - at(x - 1, y)))
      data[i + 2] = byte(0.5 + 10 * (at(x, y + 1) - at(x, y - 1)))
      data[i + 3] = byte(
        0.65 +
          0.34 * at(x, y) +
          0.13 * (random() - 0.5) -
          0.28 * fade(Math.max(0, Math.min(1, (at(x * 2, y * 2) - 0.45) * 6))),
      )
    }
  }
  for (let k = 0; k < 220; k++) {
    const radius = 1 + Math.pow(random(), 4) * 14
    const cx = Math.floor(random() * size),
      cy = Math.floor(random() * size)
    for (let dy = -Math.ceil(radius); dy <= radius; dy++) {
      for (let dx = -Math.ceil(radius); dx <= radius; dx++) {
        const d = Math.sqrt(dx * dx + dy * dy) / radius
        if (d > 1) continue
        const idx = (((cx + dx) & last) + ((cy + dy) & last) * size) * 4 + 3
        const rim = ((dx - dy) / radius) * Math.exp(-70 * (d - 0.81) ** 2)
        data[idx] = Math.max(0, Math.min(255, data[idx] - 18 * (1 - d) + rim * 32))
      }
    }
  }
  const map = new THREE.DataTexture(data, size, size)
  map.wrapS = map.wrapT = THREE.RepeatWrapping
  map.magFilter = THREE.LinearFilter
  map.minFilter = THREE.LinearMipmapLinearFilter
  map.generateMipmaps = true
  map.needsUpdate = true
  return map
}

const atmosphere = /* glsl */ `
  uniform sampler2D weather;
  uniform float clock, flash, dawn, dark;
  const vec3 moon = vec3(-.260806, .350740, -.899329);
  const vec3 fog = vec3(.28235,.44706,.5098);
  const vec3 pale = vec3(.68,.89,.96);
  varying vec3 world;
  vec3 fogColor() {
    return mix(fog, vec3(.923,.747,.738), dawn) + flash * vec3(.38,.42,.47);
  }
`
const output = /* glsl */ `
  gl_FragColor = sRGBTransferEOTF(vec4(clamp(col,0.,1.),1.));
  #include <colorspace_fragment>
`

const skyShader = /* glsl */ `
  ${atmosphere}
  float dust(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * .1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x+p3.y)*p3.z);
  }
  void main() {
    vec3 ray = normalize(world - cameraPosition);
    float h = max(0., ray.y);
    float radius = distance(ray, moon);
    float aureole = exp(-6.8*radius);
    vec3 zenith = mix(vec3(.081,.062,.216), vec3(.215,.32,.48), dawn);
    vec3 col = mix(zenith, fogColor(), exp(-3.75*h));
    col += vec3(.125,.129,.19) * exp(-22.*abs(h-.064));
    col += aureole * vec3(.36,.57,.68);
    col += pale * (.32 * exp(-29.*abs(radius-.080)) +
      .036 * exp(-55.*abs(radius-.17)));

    // Moving aurora folds, sampled continuously across the azimuth seam.
    vec2 arc = ray.xz / max(.12,length(ray.xz));
    float drift = .045*clock;
    float baseline = .429 + .10*sin(4.1*arc.x+arc.y+drift) +
      .042*sin(6.1*arc.y-4.5*arc.x-1.+drift*.6);
    float strand = texture2D(weather, arc*1.7 + vec2(.025*h+.09*drift,.09*h)).r;
    float thread = texture2D(weather, arc*8.4 + vec2(.21*h-.16*drift,h*.12)).r;
    float alt = h - baseline + .075*(strand-.5);
    float band = exp(-8.*max(0.,alt))*smoothstep(-.045,.017,alt);
    float ribbon = exp(-13.*max(0.,alt+.058))*smoothstep(-.08,-.039,alt);
    vec3 curtain = mix(vec3(.088,.535,.46),vec3(.41,.12,.51),smoothstep(.014,.22,alt));
    col += (curtain*band+vec3(.21,.135,.34)*ribbon) *
      (.13+.88*strand*thread+.55*strand*strand) * (1.-smoothstep(.61,.95,h))*(1.-dawn);
    vec2 projection = ray.xz / (1.+h);
    vec2 cell = projection * 155.;
    float n = dust(floor(cell));
    float star = 1. - smoothstep(.0, max(.09, fwidth(cell.x)*.66), length(fract(cell)-.5));
    col += pale * star * smoothstep(.967,1.,n) * smoothstep(.10,.47,h) * .99;

    vec2 delta = abs(fract(cell)-.5);
    float sparkle = exp(-9.*length(delta)) + .46*exp(-28.*min(delta.x,delta.y)-5.*max(delta.x,delta.y));
    col += vec3(.87,.79,1.) * sparkle * smoothstep(.994,.999,n) *
      smoothstep(.10,.48,h)*(.64+.36*sin(n*9214.+clock*1.1));
    vec3 right = normalize(cross(moon,vec3(0,1,0)));
    vec3 top = cross(right,moon);
    vec2 uv = vec2(dot(ray,right), dot(ray,top)) / .082;
    float lunar = texture2D(weather, uv*.45+.5).a;
    float z = sqrt(max(0., 1.-dot(uv,uv)));
    float sun = clamp(.81*z + .28*uv.y - .18*uv.x,0.,1.);
    vec3 disk = vec3(.83,.94,.98) * (.596+.66*lunar) * (.81+.285*sun);
    disk += vec3(.21,.15,.11)*exp(-110.*abs(radius-.081));
    col = mix(col, disk, 1.-smoothstep(.080,.083,radius));

    // Wind shears at two heights pull the clouds into thin luminous bands.
    vec2 flow = ray.xz / (h+.16) * vec2(.141,.315);
    float wind = clock * .002;
    float low = texture2D(weather, flow + vec2(wind,.41)).r;
    float mid = texture2D(weather, flow*2.9 + vec2(.14+wind*1.8,low*.22)).r;
    float wisps = texture2D(weather, flow*vec2(5.,8.) + vec2(wind*5.,mid*.16)).r;
    float field = .57*low + .29*mid + .14*wisps;
    float cloud = smoothstep(.39,.61,field) * smoothstep(.0,.13,h);
    vec3 vapor = mix(vec3(.072,.066,.19), fogColor()*.91, exp(-4.1*h));
    vapor += (aureole*.69 + .38) * vec3(1.,.64,.97) * (1.-smoothstep(.39,.65,field));
    vapor += vec3(.44,.56,.69) * flash * (.68+mid);
    vapor += dawn * vec3(.328,.204,.241);
    col = mix(col, vapor, cloud * (.79-.72*aureole));
    col += flash * vec3(.23,.30,.38) * (1.-exp(-6.*h));
    col *= 1.-.53*dark;
    ${output}
  }
`

const waterShader = /* glsl */ `
  ${atmosphere}
  void main() {
    vec3 ray = normalize(world - cameraPosition);
    float dist = distance(world, cameraPosition);
    vec2 p = world.xz * vec2(.023,.05);
    float t = clock*.019;
    vec3 a = texture2D(weather, p+vec2(t*.3,t)).rgb;
    vec3 b = texture2D(weather, p.yx*2.7 + vec2(-t*1.4,t*.5)).rgb;
    vec3 c = texture2D(weather, p*7.1+vec2(t,t*3.) + .08*a.r).rgb;
    vec2 waves = (a.gb-.5) * .47 + (b.bg-.5) * .31 + (c.gb-.5) * .22;
    vec3 normal = normalize(vec3(waves.x,1.,waves.y));
    vec3 mirror = reflect(ray,normal);
    float crest = dot(vec3(a.r,b.r,c.r), vec3(.52,.31,.17));
    vec3 col = mix(vec3(.01,.045,.085), vec3(.12,.253,.30), crest);
    col += .31 * fogColor() * smoothstep(.015,.29,mirror.y);
    float sparkle = smoothstep(.38,.71,crest) * smoothstep(.08,.35,mirror.y);
    col += pale * sparkle * .15;
    float crestLight = smoothstep(.05,.45,mirror.y);
    float braid = sin(3.9*mirror.x + mirror.z + .045*clock);
    float veil = exp(-8.*abs(mirror.y-.43-.10*braid));
    col += mix(vec3(.23,.095,.35),vec3(.066,.46,.49),crestLight)*veil*(.24+a.r*.29)*(1.-dawn);
    col += vec3(.023,.038,.060) + vec3(.068,.041,.103)*crestLight;
    float d = distance(mirror,moon);
    col += pale * (.56*exp(-19.*d) + .25*exp(-5.5*d) + .52*(1.-smoothstep(.04,.105,d)));
    vec3 lamp = normalize(vec3(2.7,12.6,-9.5) - world);
    col += mix(vec3(.29,.075,.029),vec3(.87,.91,1.),dark) * exp(-8.*distance(mirror,lamp));
    col += flash * vec3(.18,.26,.32) * (crest+.52);
    col += vec3(.32,.21,.17) * dawn * (.42+crest);
    col = mix(col, fogColor(), 1.-exp(-.00068*dist*dist));
    col *= 1.-.53*dark;
    ${output}
  }
`

// Slanted rings of basalt, with dark wet bases, share one static mesh.
function makeCoast(scene, uniforms) {
  const random = generator(5102)
  const xyz = [],
    colors = [],
    lights = []
  function column(x, z, wide, high, deep) {
    const sides = 6
    const rings = [[], [], []]
    const skew = (random() - 0.5) * wide
    const lean = (random() - 0.5) * high * 0.25
    for (let i = 0; i < sides; i++) {
      const angle = (TAU * (i + 0.28 * random())) / sides
      const dx = wide * Math.cos(angle),
        dz = deep * Math.sin(angle)
      const cut = 0.32 + random() * 0.43
      rings[0].push([x + dx, -2.3, z + dz])
      rings[1].push([x + dx * 0.82 + skew * 0.6, -1.35 + high * (0.54 + 0.18 * random()), z + dz * 0.85])
      rings[2].push([x + dx * cut + skew, -1.35 + high + (lean * dx) / wide, z + dz * cut])
    }
    function tri(a, b, c, s) {
      xyz.push(...a, ...b, ...c)
      for (let i = 0; i < 3; i++) colors.push(0.021 + 0.095 * s, 0.047 + 0.15 * s, 0.085 + 0.18 * s)
    }
    for (let i = 0; i < sides; i++) {
      const j = (i + 1) % sides
      for (let k = 0; k < 2; k++) {
        const shade = random() * 0.4 + 0.12 * k + 0.15 * Math.cos(i)
        const a = rings[k],
          b = rings[k + 1]
        tri(a[i], a[j], b[i], shade)
        tri(b[i], a[j], b[j], shade + 0.065)
      }
      if (i > 0 && i < sides - 1) tri(rings[2][0], rings[2][i], rings[2][j], 0.62 + 0.28 * random())
    }
  }
  // Gaps in the ridgeline keep the lighthouse silhouette clean.
  for (const [cx, cz, width, high] of [
    [-42, -42, 22, 11],
    [-3, -65, 31, 5],
    [36, -47, 15, 10],
    [56, -4, 15, 12],
    [42, 34, 20, 9],
    [0, 64, 21, 6],
    [-42, 39, 18, 13],
    [-54, 4, 13, 11],
  ]) {
    const len = Math.hypot(cx, cz)
    for (let i = -11; i <= 11; i++) {
      const u = i / 11
      const x = cx + (u * width * cz) / len + (random() - 0.5) * 6
      const z = cz - (u * width * cx) / len + (random() - 0.5) * 6
      const h = high * (1 - u * u) * (0.4 + 0.72 * random()) + 1
      column(x, z, 3 + random() * 4, h, 3 + random() * 4)
      if (i % 5 === 0 && random() > 0.35) {
        for (let j = 0; j < 3; j++) lights.push(0.8 * x + j * 1.16, 0.1 + random() * 0.63, 0.8 * z)
      }
    }
  }
  for (const [x, z] of [
    [-21, 8],
    [-24, -13],
    [19, -17],
    [26, 3],
    [-14, 25],
    [12, 32],
    [-8, -28],
  ]) {
    for (let i = 0; i < 10; i++)
      column(
        x + random() * 7 - 3,
        z + random() * 6 - 3,
        0.66 + random() * 1.7,
        0.4 + random() ** 2 * 3.8,
        0.55 + random() * 1.6,
      )
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(xyz, 3))
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
  scene.add(
    new THREE.Mesh(
      geo,
      new THREE.ShaderMaterial({
        uniforms,
        vertexColors: true,
        side: THREE.DoubleSide,
        vertexShader: /* glsl */ `
      varying vec3 shade,world;
      void main(){
        shade=color;
        world=position;
        gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
      }`,
        fragmentShader: /* glsl */ `
      ${atmosphere}
      varying vec3 shade;
      void main(){
        float d=distance(world,cameraPosition);
        float haze=1.-exp(-.00037*d*d);
        vec3 col=mix(shade*(1.+flash),fogColor(),haze)*(1.-.53*dark);
        ${output}
      }`,
      }),
    ),
  )
  const beacons = new THREE.BufferGeometry()
  beacons.setAttribute('position', new THREE.Float32BufferAttribute(lights, 3))
  scene.add(
    new THREE.Points(
      beacons,
      new THREE.ShaderMaterial({
        uniforms,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        vertexShader: /* glsl */ `
      uniform float clock;
      varying float brightness;
      void main(){
        gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
        brightness=.89+.11*sin(position.x+1.4*clock);
        gl_PointSize=clamp(265./gl_Position.w,3.,9.);
      }`,
        fragmentShader: /* glsl */ `
      varying float brightness;
      void main(){
        float d=distance(gl_PointCoord,vec2(.5));
        gl_FragColor=vec4(1.,.58,.26,exp(-10.*d)*brightness);
      }`,
      }),
    ),
  )
}

export function buildHorizon(scene) {
  const uniforms = {
    weather: { value: makeWeatherMap() },
    clock: { value: 0 },
    flash: { value: 0 },
    dawn: { value: 0 },
    dark: { value: 0 },
  }
  const vertexShader = /* glsl */ `
    varying vec3 world;
    void main(){
      world=(modelMatrix*vec4(position,1.)).xyz;
      gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
    }`
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(182, 32, 24),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms,
      vertexShader,
      fragmentShader: skyShader,
    }),
  )
  const water = new THREE.Mesh(
    new THREE.PlaneGeometry(370, 370),
    new THREE.ShaderMaterial({
      uniforms,
      vertexShader,
      fragmentShader: waterShader,
    }),
  )
  water.rotation.x = -Math.PI / 2
  water.position.y = -1.35
  sky.renderOrder = 21
  water.renderOrder = 20
  scene.add(sky, water)
  makeCoast(scene, uniforms)
  let last = 0
  return {
    update(t, camera, flash = 0, ending = '') {
      const dt = Math.max(0, Math.min(0.1, t - last))
      last = t
      sky.position.copy(camera.position)
      water.position.x = camera.position.x
      water.position.z = camera.position.z
      uniforms.clock.value = t
      uniforms.flash.value = flash
      uniforms.dawn.value = ending === 'silence' ? Math.min(1, uniforms.dawn.value + dt * 0.34) : 0
      uniforms.dark.value = ending === 'light' ? Math.min(1, uniforms.dark.value + dt * 0.49) : 0
    },
  }
}
