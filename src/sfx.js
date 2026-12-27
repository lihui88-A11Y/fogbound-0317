// The game uses physical cues: surf, receiver hiss, wood, ship horn and bronze bell.
let ctx, master, buffer
export let enabled = true
export function unlock() {
  try {
    if (!ctx) {
      ctx = new (window.AudioContext || window.webkitAudioContext)()
      master = ctx.createGain()
      master.gain.value = enabled ? 0.6 : 0
      master.connect(ctx.destination)
      buffer = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate)
      const data = buffer.getChannelData(0)
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
      const waves = ctx.createBufferSource(),
        low = ctx.createBiquadFilter(),
        swell = ctx.createGain(),
        rate = ctx.createOscillator(),
        depth = ctx.createGain()
      waves.buffer = buffer
      waves.loop = true
      low.frequency.value = 420
      low.Q.value = 0.4
      swell.gain.value = 0.125
      rate.frequency.value = 0.14
      depth.gain.value = 0.064
      rate.connect(depth).connect(swell.gain)
      waves.connect(low).connect(swell).connect(master)
      waves.start()
      rate.start()
    }
    if (ctx.state !== 'running') ctx.resume().catch(() => {})
  } catch {
    /* A silent game is still playable. */
  }
}
export function toggle() {
  enabled = !enabled
  unlock()
  if (master) master.gain.setTargetAtTime(enabled ? 0.6 : 0, ctx.currentTime, 0.045)
}
export function suspend() {
  ctx?.suspend().catch(() => {})
}
function pulse(freq, volume, length, wait = 0, attack = 0.009) {
  if (!ctx || !enabled) return
  const s = freq ? ctx.createOscillator() : ctx.createBufferSource(),
    g = ctx.createGain(),
    t = ctx.currentTime + wait
  if (freq) s.frequency.value = freq
  else s.buffer = buffer
  g.gain.setValueAtTime(0.0001, t)
  g.gain.linearRampToValueAtTime(volume, t + attack)
  g.gain.exponentialRampToValueAtTime(0.0001, t + length)
  s.connect(g).connect(master)
  s.start(t)
  s.stop(t + length)
}
export function bell(long = false, wait = 0) {
  for (const [f, a] of [
    [314, 0.18],
    [648, 0.09],
    [855, 0.065],
    [1186, 0.045],
    [1772, 0.033],
  ])
    pulse(f, a, long ? 3.3 : 0.48, wait)
  pulse(0, 0.035, 0.1, wait)
}
export function code() {
  ;[0, 0.38, 0.76, 1.14].forEach((t, i) => bell(i === 3, t))
}
export function horn() {
  for (const f of [114, 115, 171, 228]) pulse(f, 0.088, 3.9, 0, 0.48)
}
export function click() {
  pulse(0, 0.067, 0.08)
  pulse(650, 0.048, 0.06)
}
export function step() {
  pulse(0, 0.047, 0.16)
  pulse(87, 0.063, 0.19)
}
export function radio() {
  pulse(0, 0.063, 0.61)
  pulse(0, 0.045, 0.16, 0.39)
  pulse(1820, 0.026, 0.057, 0.21)
}
