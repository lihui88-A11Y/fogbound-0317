import { buildMemories, scraps } from './memories.js'
import * as T from 'three'
import { buildHorizon } from './horizon.js'
import { buildStation } from './station.js'
import { buildIsland } from './island.js'
import { buildFerry } from './ferry.js'
import { createWalk } from './walk.js'
import { chapters, notes, ends, places, pressure, dialSolved, bellSolved } from './story.js'
import * as sound from './sfx.js'

const $ = (id) => document.getElementById(id)
const clamp = (n, a, b) => Math.max(a, Math.min(n, b))
const touch = matchMedia('(pointer:coarse)').matches || 'ontouchstart' in window
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
const key = 'fogbound.0317.v1'
const svg = (d) =>
  '<svg viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><path d="' +
  d +
  '"/></svg>'
const hud = $('hud'),
  layer = $('layer'),
  world = $('world'),
  title = $('title')
const scene = new T.Scene(),
  camera = new T.PerspectiveCamera(61, 1, 0.055, 220)
let memories,
  boat = -1,
  renderer,
  sky,
  station,
  island,
  ship,
  walk
let mode = 'title',
  stage = 0,
  t = 0,
  began = 0,
  ending = '',
  near = false,
  oldTime = 0,
  lastStep = 0,
  lastGuide = '',
  lastD = -1
let chosen = 0,
  joystick = null,
  look = null,
  forward = 0,
  right = 0,
  keys = new Set(),
  toastTimer,
  endTimer
const marker = new T.Vector3(),
  sun = new T.DirectionalLight(0xcceaff, 1.8),
  amb = new T.HemisphereLight(0xbce6ff, 0x556776, 1.35)
const fill = new T.DirectionalLight(0xffdfcc, 0.54)
let saved = {}
try {
  saved = JSON.parse(localStorage.getItem(key)) || {}
} catch {}
if (!Number.isInteger(saved.stage) || saved.stage < 0 || saved.stage > 3) saved.stage = 0
saved.found = (saved.found || 0) & 7
const collected = () => scraps.filter((_, i) => saved.found & (1 << i)).length
function save() {
  try {
    localStorage.setItem(key, JSON.stringify(saved))
  } catch {}
}
function init() {
  renderer = new T.WebGLRenderer({
    canvas: world,
    antialias: true,
    alpha: false,
    powerPreference: 'high-performance',
  })
  renderer.setClearColor(0x091427)
  scene.fog = new T.FogExp2(0x487282, 0.024)
  sun.position.set(-14, 23, -8)
  fill.position.set(4, 5, 14)
  scene.add(sun, fill, amb)
  sky = buildHorizon(scene)
  island = buildIsland(scene)
  station = buildStation(scene)
  ship = buildFerry(scene)
  memories = buildMemories(scene)
  walk = createWalk([...station.blocks, ...island.avoid])
  resize()
  world.addEventListener('webglcontextlost', (e) => {
    e.preventDefault()
    pause()
    message('画面暂停，正在恢复…')
  })
  world.addEventListener('webglcontextrestored', () => location.reload())
  $('journal').innerHTML = svg('M5 3h15v18H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2ZM7 3v18m4-12h5m-5 4h3')
  $('pause').innerHTML = svg('M9 5v14m6-14v14')
  drawSound()
  $('tips').textContent = touch
    ? '左侧摇杆移动 · 右侧滑动环视 · 点目标寻路'
    : 'WASD 移动　拖动环视　E 互动　空格寻路'
  home()
  frame(performance.now())
  $('boot').hidden = true
}
function resize() {
  const w = world.clientWidth,
    h = world.clientHeight
  camera.aspect = w / h
  const ratio = Math.min(
    devicePixelRatio,
    touch ? 2 : 1.7,
    Math.sqrt((touch ? 1200000 : 2400000) / (w * h)),
  )
  renderer.setPixelRatio(ratio)
  renderer.setSize(w, h, false)
  const a = camera.aspect
  camera.fov = ending
    ? clamp((2 * Math.atan(0.398 / a) * 180) / Math.PI, ending === 'light' ? 36 : 46, 91)
    : mode === 'title'
      ? a < 1
        ? clamp((2 * Math.atan(0.39 / a) * 180) / Math.PI, 70, 99)
        : clamp(63 + 9 * (1.5 - a), 52, 67)
      : a < 1
        ? 80
        : 64
  camera.updateProjectionMatrix()
}
function resetInput() {
  keys.clear()
  forward = right = 0
  look = joystick = null
  $('stick').firstElementChild.style.transform = ''
}
function setMode(m) {
  resetInput()
  mode = m
  $('app').dataset.mode = m
  title.hidden = m !== 'title'
  hud.hidden = m !== 'walk'
  layer.hidden = m === 'walk' || m === 'title' || m === 'cinema'
  $('sound').hidden = !(m === 'title' || m === 'pause')
  layer.className = m === 'film' ? 'film' : ''
  layer.innerHTML = ''
  layer.scrollTop = 0
  $('notice').hidden = true
  resize()
}
function message(text) {
  clearTimeout(toastTimer)
  $('notice').textContent = text
  $('notice').hidden = false
  toastTimer = setTimeout(() => ($('notice').hidden = true), 2300)
}
function drawSound() {
  $('sound').innerHTML = svg(
    'M3 9h4l5-4v14l-5-4H3z ' +
      (sound.enabled ? 'M15.5 8.5q3.5 3.5 0 7M18 5q7 7 0 14' : 'M16 9l6 6m0-6-6 6'),
  )
  $('sound').setAttribute('aria-label', sound.enabled ? '关闭声音' : '开启声音')
}
function home() {
  clearTimeout(endTimer)
  ending = ''
  stage = saved.stage || 0
  walk.reset()
  $('start').textContent = saved.open ? '继续航程' : '启程登岛'
  $('restart').hidden = !saved.open
  $('version').textContent = saved.seen
    ? '已发现结局　' + (saved.seen === 3 ? 2 : 1) + ' / 2'
    : '序章 · 双结局试玩版'
  setMode('title')
}
function begin(restart) {
  sound.unlock()
  sound.horn()
  stage = restart ? 0 : saved.stage
  ending = ''
  walk.reset()
  if (!restart && saved.open) {
    if (stage) {
      const p = places[stage - 1]
      walk.reset(p.x, p.z + 1.75, 0, -0.12)
    }
    roam()
  } else {
    saved.open = false
    saved.stage = 0
    save()
    film(chapters[0], roam)
  }
}
function roam() {
  walk.cancel()
  saved.open = true
  saved.stage = stage
  save()
  near = false
  lastGuide = ''
  lastD = -1
  $('progress').textContent = '0' + (stage + 1) + '  /  04　 ·　' + places[stage].name
  $('objective').textContent = places[stage].action
  $('interact').textContent = places[stage].action + '　›'
  $('interact').hidden = true
  $('beacon').hidden = true
  setMode('walk')
}
function film(lines, onDone) {
  let idx = 0
  function show() {
    setMode('film')
    const [who, line] = lines[idx]
    layer.innerHTML =
      '<article class="dialog"><h2></h2><p></p><div class="bottom"><span></span><button class="next"></button></div></article>'
    layer.querySelector('h2').textContent = who
    layer.querySelector('p').textContent = line
    layer.querySelector('.bottom span').textContent = '0' + (idx + 1) + '  /  0' + lines.length
    layer.querySelector('.next').textContent =
      idx === lines.length - 1 ? (ending ? '查看结局' : '继续探索') + '  ›' : '继续　›'
    layer.querySelector('.dialog').onclick = () => {
      sound.click()
      idx++
      if (idx === lines.length) onDone()
      else show()
    }
    if (who.includes('白鹿') || who.includes('磁带') || who.includes('回放')) sound.radio()
  }
  show()
}
function panel(m, tag, name, body, close = roam) {
  setMode(m)
  layer.innerHTML =
    '<article class="panel"><div class="micro"></div><h2></h2>' +
    body +
    (close ? '<button class="exit" aria-label="关闭">×</button>' : '') +
    '</article>'
  layer.querySelector('.micro').textContent = tag
  layer.querySelector('h2').textContent = name
  if (close) layer.querySelector('.exit').onclick = close
}
function help() {
  panel(
    'help',
    '雾港档案  /  03:17',
    '探索岛屿',
    '<p>别让白鹿号在雾中迷航。修复值班录音，查清潮位，再决定发出哪种信号。</p><p>轻点金色菱形或左上角任务，自动走到目标。左下摇杆控制移动，滑动画面转身。找到三艘发光纸船，可以解锁隐藏尾声。靠近设备后点右下按钮。</p><p>电脑可用 WASD 移动、拖动环视、空格寻路、E 互动。日志会保存线索和进度。</p><div class="actions"><button class="primary" id="return">知道了</button></div>',
    home,
  )
  $('return').onclick = home
}
function pause() {
  if (mode !== 'walk') return
  walk.cancel()
  panel(
    'pause',
    '03:17  /  雾港回声',
    '暂停航行',
    '<div class="stack"><button class="primary" id="resume">继续探索</button><button class="secondary" id="mute"></button><button class="secondary" id="leave">保存并返回标题</button></div>',
  )
  $('resume').onclick = roam
  $('leave').onclick = home
  const mute = $('mute')
  function update() {
    mute.textContent = sound.enabled ? '关闭声音' : '开启声音'
  }
  mute.onclick = () => {
    sound.toggle()
    update()
    drawSound()
  }
  update()
  $('sound').hidden = true
}
function journal() {
  if (mode !== 'walk') return
  const section =
    '<p class="hint">回忆纸船　' +
    collected() +
    ' / 3　·　集齐可解锁隐藏尾声</p>' +
    scraps
      .map(
        ([x, z, name], i) =>
          '<button class="mem" data-mem="' +
          i +
          '">' +
          (saved.found & (1 << i) ? name : name.split(' · ')[0] + ' · 未拾取') +
          '</button>',
      )
      .join('')
  panel(
    'journal',
    '江遥的航海日志  /  03:17',
    '已知线索',
    notes
      .slice(0, stage + 1)
      .map(
        (n, i) =>
          '<p class="logentry"><b style="color:var(--cream)">0' + (i + 1) + '</b>　' + n + '</p>',
      )
      .join('') +
      section +
      '<div class="actions"><button id="locate" class="primary">前往' +
      places[stage].name +
      '</button></div>',
  )
  layer.querySelectorAll('.mem').forEach(
    (el) =>
      (el.onclick = () => {
        const i = +el.dataset.mem
        if (saved.found & (1 << i)) film([scraps[i].slice(2)], journal)
        else message(['找找登陆栈桥中间的光。', '看看两座木屋之间的石径。', '去雾钟和灯塔之间看看。'][i])
      }),
  )
  $('locate').onclick = () => {
    roam()
    guide()
  }
}
function solved() {
  if (stage < 2) sound.radio()
  else sound.code()
  stage++
  film(chapters[stage], roam)
}
function device() {
  if (mode !== 'walk') return
  if (!near) {
    guide()
    return
  }
  walk.cancel()
  sound.click()
  const body = [
    '<p>把旧磁带装进岸台的双轴录音机。转动卷轴，找到事故簿里记下的那一分钟。</p><div id="meter"><div class="digits" id="clock"></div><div id="bars"></div><div class="scale"><button id="minus" aria-label="倒带">−</button><input id="dial" type="range" min="0" max="30" value="7" aria-label="磁带分钟"><button id="plus" aria-label="快进">+</button></div></div>',
    '<p>水尺的观察窗被泥沙封住。打开阀门，让冲洗压力正好达到金框标记的 7 格。</p><div class="readout"><div id="pressure" class="digits"></div><div class="gauge"></div><div class="switches"><button>+2</button><button>+3</button><button>+5</button></div></div>',
    '<p>钟架上的铭牌写着「海难次年，自东堤迁至塔下」。用铜牌上的四声暗号试着联络白鹿号。</p><div class="readout"><div class="digits" id="pattern"></div><div class="switches"><button id="dot">短鸣 ·</button><button id="dash">长鸣 ━</button><button id="clear">重来</button></div></div>',
  ]
  if (stage === 3) {
    decision()
    return
  }
  panel(
    'puzzle',
    '0' + (stage + 1) + '　/　' + places[stage].name,
    places[stage].action,
    body[stage] +
      '<div id="info" aria-live="polite"></div><div class="actions"><button id="hint" class="secondary">查看提示</button><button id="check" class="primary">' +
      ['播放录音', '启动冲洗', '发送钟讯'][stage] +
      '</button></div>',
  )
  const info = $('info')
  let pass
  if (stage === 0) {
    const dial = $('dial')
    function tune() {
      const n = +dial.value
      $('clock').textContent = '03 : ' + String(n).padStart(2, '0')
      $('bars').innerHTML = Array.from(
        { length: 47 },
        (_, i) =>
          '<i style="height:' +
          (4 +
            ((1 + Math.sin(i * 3.71 + n)) * (1 + Math.sin(i * 0.36)) * 11) /
              (1 + Math.abs(n - 17) * 0.18)) +
          'px"></i>',
      ).join('')
      info.textContent = dialSolved(n) ? '一段清晰的人声……' : '只有断续的底噪。'
    }
    dial.oninput = tune
    for (const d of [-1, 1])
      $(d < 0 ? 'minus' : 'plus').onclick = () => {
        dial.value = +dial.value + d
        tune()
        sound.click()
      }
    tune()
    pass = () => dialSolved(dial.value)
  } else if (stage === 1) {
    let mask = 0
    const valves = layer.querySelectorAll('.switches button')
    function adjust() {
      const n = pressure(mask)
      $('pressure').textContent = n + ' / 10'
      layer.querySelector('.gauge').innerHTML = Array.from(
        { length: 10 },
        (_, i) => '<i class="' + (i < n ? 'filled' : '') + '"></i>',
      ).join('')
      valves.forEach((el, i) => {
        el.classList.toggle('on', !!(mask & (1 << i)))
        el.setAttribute('aria-pressed', !!(mask & (1 << i)))
      })
      info.textContent =
        n === 7
          ? '压力稳定，可以冲洗。'
          : n > 7
            ? '压力过高，关闭部分阀门。'
            : '压力不足，点按阀门可开关。'
    }
    valves.forEach(
      (b, i) =>
        (b.onclick = () => {
          mask ^= 1 << i
          sound.step()
          adjust()
        }),
    )
    adjust()
    pass = () => pressure(mask) === 7
  } else {
    let seq = ''
    function draw() {
      $('pattern').textContent = Array.from(seq.padEnd(4, '_'), (c) =>
        c === '.' ? '•' : c === '-' ? '━' : '_',
      ).join(' ')
      info.textContent =
        seq.length === 4 ? '已排好四声，确认后发送。' : '铜牌上的暗号，也是母亲的敲门声。'
    }
    for (const c of ['.', '-'])
      $(c === '.' ? 'dot' : 'dash').onclick = () => {
        if (seq.length >= 4) seq = ''
        seq += c
        sound.bell(c === '-')
        draw()
      }
    $('clear').onclick = () => {
      seq = ''
      draw()
    }
    draw()
    pass = () => bellSolved(seq)
  }
  $('hint').onclick = () => {
    info.textContent = [
      '主灯熄灭时，钟停在 03:17。',
      '打开左、右两只阀，关闭中间一只。',
      '三短一长。先点三次短鸣，再点一次长鸣。',
    ][stage]
  }
  $('check').onclick = () => {
    if (pass()) solved()
    else {
      sound.click()
      info.textContent = [
        '时间不对，试着对准事故簿里的时刻。',
        '泵没有启动。压力必须恰好是 7 格。',
        '船没有回笛。重排四声，再试一次。',
      ][stage]
    }
  }
}
function decision() {
  panel(
    'decision',
    '04　/　灯塔 · 最后一次值班',
    '你要让船走哪条路？',
    '<p>白鹿号满载吃水 3 米，西航道实测水深 2.4 米。船长正等你给出最终信号。</p><div class="stack"><button id="light" class="choice">点亮白灯<small>接通西引灯，让白鹿号走西航道</small></button><button id="silence" class="choice">保持熄灯，持续鸣钟<small>接通雾钟，让白鹿号走东深槽</small></button></div>',
  )
  for (const id of ['light', 'silence']) $(id).onclick = () => outcome(id)
}
function outcome(id) {
  ending = id
  began = t
  chosen = id === 'silence' ? 1 : 2
  saved.seen = (saved.seen || 0) | chosen
  save()
  if (chosen === 1) sound.code()
  else sound.horn()
  setMode('cinema')
  endTimer = setTimeout(() => {
    if (mode === 'cinema') {
      sound.horn()
      film(
        chosen === 1 && saved.found === 7
          ? [
              ...ends[id],
              [
                '隐藏尾声 · 有人在家',
                '我在门上回敲了一声长的。\n这回，楼上亮起一盏灯。父亲从窗里探出头。\n「听到了，遥遥。饭还热着。」',
              ],
            ]
          : ends[id],
        finish,
      )
    }
  }, 5500)
}
function finish() {
  panel(
    'end',
    '已发现结局　' + (saved.seen === 3 ? '2' : '1') + ' / 2',
    chosen === 1 ? '归潮' : '搁浅',
    '<p>《雾港回声》序章完</p><div class="stack"><button class="primary" id="again">回到最后的选择</button><button class="secondary" id="home">返回标题</button></div>',
    null,
  )
  $('again').onclick = () => {
    ending = ''
    decision()
  }
  $('home').onclick = home
}
function guide() {
  if (mode !== 'walk') return
  if (near) {
    device()
    return
  }
  if (walk.auto) {
    walk.cancel()
    return
  }
  if (!walk.go(stage)) message('请向空地移动几步，再试一次。')
}
function navigate(dt) {
  const f =
    forward +
    Number(keys.has('KeyW') || keys.has('ArrowUp')) -
    Number(keys.has('KeyS') || keys.has('ArrowDown'))
  const r = right + Number(keys.has('KeyD')) - Number(keys.has('KeyA'))
  if (keys.has('ArrowLeft')) walk.yaw += dt * 1.8
  if (keys.has('ArrowRight')) walk.yaw -= dt * 1.8
  const arrived = walk.tick(dt, f, r)
  if (walk.moving && t - lastStep > 0.36) {
    sound.step()
    lastStep = t
  }
  const p = places[stage],
    d = Math.hypot(walk.x - p.x, walk.z - p.z)
  near = d < 2.65 && walk.z > p.z - 0.24
  if (arrived === stage) {
    device()
    return
  }
  const guideText = walk.auto
    ? '正在寻路 · 点此停止'
    : near
      ? '已抵达 · 点此互动'
      : '点击前往　' + Math.ceil(d) + ' m　›'
  if (guideText !== lastGuide) {
    $('guide').textContent = lastGuide = guideText
  }
  $('interact').hidden = !near || walk.auto
  $('tips').hidden = near || stage !== 0 || walk.auto
}
function frame(now) {
  const dt = Math.min(0.08, Math.max(0, (now - oldTime) * 0.001))
  oldTime = now
  if (mode !== 'pause') t += dt
  if (mode === 'walk') navigate(dt)
  ship.update(t, ending, t - began)
  const a = camera.aspect,
    bob = reduce ? 0 : 0.017 * Math.sin(0.55 * t)
  if (mode === 'title') {
    const portrait = a < 1
    camera.position.set(portrait ? 1.25 : 0, 1.78 + bob, portrait ? 15.8 : 14.3)
    camera.rotation.set(
      (portrait ? -0.005 : 0.123) + bob * 0.12,
      portrait ? 0.083 : Math.min(0.35, a * 0.205) + bob * 0.22,
      0,
      'YXZ',
    )
  } else if (ending) {
    camera.position.set(0, 2.1 + bob, 17.2)
    camera.lookAt(ship.target.x, a < 1 ? -3.45 : -1.48, ship.target.z)
  } else {
    camera.position.set(walk.x, 1.62 + (walk.moving && !reduce ? 0.029 * Math.sin(t * 15) : 0), walk.z)
    camera.rotation.set(walk.pitch, walk.yaw, 0, 'YXZ')
  }
  sky.update(t, camera, 0, ending)
  island.update(t)
  station.update(t, (1 << stage) - 1, ending)
  boat = memories(t, mode === 'walk' || mode === 'pause', saved.found, walk)
  $('collect').hidden = boat === -1
  renderer.render(scene, camera)
  if (mode === 'walk') {
    const p = places[stage]
    marker.set(p.x, 2.33, p.z + 0.2).project(camera)
    const show = !near && marker.z < 1 && marker.z > 0 && Math.abs(marker.y) < 0.9
    $('beacon').hidden = !show
    if (show) {
      $('beacon').style.transform =
        'translate(' +
        clamp(((1 + marker.x) * world.clientWidth) / 2, 61, world.clientWidth - 61) +
        'px,' +
        ((1 - marker.y) * world.clientHeight) / 2 +
        'px)'
      const d = Math.ceil(Math.hypot(walk.x - p.x, walk.z - p.z))
      if (d !== lastD) {
        $('beacon').lastElementChild.textContent =
          (marker.x < -0.91 ? '‹ ' : '') + p.name + ' · ' + d + ' m' + (marker.x > 0.91 ? ' ›' : '')
        lastD = d
      }
    }
  }
  requestAnimationFrame(frame)
}
const stick = $('stick')
function steer(e) {
  const rect = stick.getBoundingClientRect(),
    x = e.clientX - rect.left - rect.width / 2,
    y = e.clientY - rect.top - rect.height / 2
  const m = Math.max(rect.width * 0.37, Math.hypot(x, y))
  right = x / m
  forward = -y / m
  stick.firstElementChild.style.transform = 'translate(' + right * 36 + 'px,' + -forward * 36 + 'px)'
}
stick.onpointerdown = (e) => {
  joystick = e.pointerId
  stick.setPointerCapture(joystick)
  steer(e)
}
stick.onpointermove = (e) => {
  if (e.pointerId === joystick) steer(e)
}
stick.onlostpointercapture = () => {
  joystick = null
  right = forward = 0
  stick.firstElementChild.style.transform = ''
}
world.onpointerdown = (e) => {
  if (mode !== 'walk' || look) return
  look = { id: e.pointerId, x: e.clientX, y: e.clientY }
  world.setPointerCapture(e.pointerId)
}
world.onpointermove = (e) => {
  if (look?.id !== e.pointerId) return
  const gain = 2.35 / Math.min(870, Math.max(430, world.clientWidth))
  walk.cancel()
  walk.yaw -= (e.clientX - look.x) * gain
  walk.pitch = clamp(walk.pitch - (e.clientY - look.y) * gain, -1.18, 1.28)
  look.x = e.clientX
  look.y = e.clientY
}
world.onlostpointercapture = () => {
  look = null
}
$('collect').onclick = () => {
  if (boat < 0 || mode !== 'walk') return
  const i = boat
  saved.found |= 1 << i
  save()
  walk.cancel()
  sound.bell(true)
  film([scraps[i].slice(2)], () => {
    roam()
    message('回忆纸船　' + collected() + ' / 3')
  })
}
$('target').onclick = $('beacon').onclick = guide
$('interact').onclick = device
$('pause').onclick = pause
$('journal').onclick = journal
$('start').onclick = () => begin(false)
$('restart').onclick = () => begin(true)
$('help').onclick = help
$('sound').onclick = () => {
  sound.toggle()
  drawSound()
  sound.click()
}
window.fogBack = () => {
  if (mode === 'title') return false
  if (mode === 'walk') pause()
  else if (mode === 'end') home()
  else layer.querySelector('.exit')?.click()
  return true
}
window.fogPause = () => {
  pause()
  sound.suspend()
}
addEventListener('keydown', (e) => {
  if (e.code === 'Escape') {
    if (!e.repeat) window.fogBack()
    return
  }
  if (mode === 'film' && (e.code === 'Space' || e.code === 'Enter')) {
    e.preventDefault()
    if (!e.repeat) layer.querySelector('.next').click()
    return
  }
  if (mode !== 'walk') return
  keys.add(e.code)
  if (e.code === 'Space' || e.code === 'KeyE') {
    e.preventDefault()
    if (!e.repeat) guide()
  }
  if (e.code === 'KeyJ') journal()
  if (e.code === 'KeyF' && boat >= 0) $('collect').click()
})
addEventListener('keyup', (e) => keys.delete(e.code))
addEventListener('blur', resetInput)
document.addEventListener('visibilitychange', () => {
  if (document.hidden) window.fogPause()
})
document.addEventListener(
  'pointerdown',
  () => {
    if (mode !== 'title' && sound.enabled) sound.unlock()
  },
  { capture: true },
)
window.addEventListener('resize', () => {
  if (renderer) resize()
})
if (
  import.meta.env.PROD &&
  'serviceWorker' in navigator &&
  location.hostname !== 'appassets.androidplatform.net'
)
  navigator.serviceWorker.register('./sw.js').catch(() => {})
try {
  init()
} catch (e) {
  $('boot').textContent =
    '暂时无法启动 3D 场景。请在支持 WebGL 2 的 Safari 或 Chrome 中打开，并启用硬件加速。'
  console.error(e)
}
