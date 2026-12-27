import { monitor } from './meters.ts'
import { clip, end, lengthOf, type Clip } from './editor.ts'
import { downloadWav } from './wav.ts'

// Two deterministic engineering signals. No samples, melodic material or network.
export function fixtures() {
  return (['A', 'B'] as const).map((deck, i) => {
    const sr = 22050
    const audio = new AudioBuffer({
      sampleRate: sr,
      length: sr * 16,
      numberOfChannels: 1,
    })
    const x = audio.getChannelData(0)
    let seed = 317,
      low = 0
    for (let j = 0; j < x.length; j++) {
      const t = j / sr,
        p = t % (i ? 0.25 : 0.5),
        step = Math.floor(t * (i ? 4 : 2))
      seed = (seed * 16807) % 2147483647
      const noise = seed / 1073741824 - 1
      low += 0.12 * (noise - low)
      const accent = (
        i
          ? [0.32, 0.8, 0.4, 0.55, 0.28, 0.7, 0.95, 0.4]
          : [1, 0.55, 0.72, 0.48, 1, 0.76, 0.44, 0.69]
      )[step % 8]
      const signal = i
        ? (noise - low) * 0.48 + Math.sin(2 * Math.PI * 324 * p) * 0.18
        : 0.64 *
            Math.sin(2 * Math.PI * (68 * p + 2 * (1 - Math.exp(-36 * p)))) +
          0.12 * low
      x[j] =
        signal *
        accent *
        Math.exp(-p * (i ? 16 : 8)) *
        Math.min(1, p * 400, (i ? 0.25 - p : 0.5 - p) * 300)
    }
    return {
      ...clip(deck, audio, i ? 'Silver Static' : 'Deep Pulse', i + 1),
      start: i * 4,
    }
  })
}
export function scheduleData(c: Clip, offset: number) {
  const first = Math.max(c.start, offset),
    last = end(c)
  if (first >= last) return
  const gain = (t: number) =>
    0.72 *
    Math.max(
      0,
      Math.min(
        1,
        c.rise ? (t - c.start) / c.rise : 1,
        c.fall ? (last - t) / c.fall : 1,
      ),
    )
  const times = [
    first,
    ...new Set(
      [c.start + c.rise, last - c.fall, last].filter((t) => t > first),
    ),
  ]
  return {
    first,
    last,
    sourceOffset: c.from + (first - c.start) * c.rate,
    points: times.map((t) => [t, gain(t)]),
  }
}
export function schedule(
  ctx: BaseAudioContext,
  list: Clip[],
  offset: number,
  zero: number,
  live = false,
) {
  const master = ctx.createDynamicsCompressor()
  master.threshold.value = -5
  master.knee.value = 3
  master.ratio.value = 16
  master.connect(ctx.destination)
  const meter = live ? monitor(ctx, master) : undefined
  const nodes: AudioBufferSourceNode[] = []
  for (const c of list) {
    const data = scheduleData(c, offset)
    if (!data) continue
    const source = ctx.createBufferSource(),
      eq = ctx.createBiquadFilter(),
      amp = ctx.createGain()
    source.buffer = c.audio
    source.playbackRate.value = c.rate
    eq.type = 'lowshelf'
    eq.frequency.value = 180
    eq.gain.value = c.bass
    source
      .connect(eq)
      .connect(amp)
      .connect(meter?.buses[c.deck] ?? master)
    data.points.forEach(([t, v], i) => {
      const level = (v * c.volume) / 100
      if (i) amp.gain.linearRampToValueAtTime(level, zero + t)
      else amp.gain.setValueAtTime(level, zero + t)
    })
    source.start(zero + data.first, data.sourceOffset)
    source.stop(zero + data.last)
    nodes.push(source)
  }
  return {
    read: meter?.read,
    halt: () => {
      nodes.forEach((n) => n.stop())
      master.disconnect()
    },
  }
}
export async function render(list: Clip[]) {
  const total = lengthOf(list)
  if (total > 900) throw Error('Export is limited to 15 minutes.')
  const delay = Math.floor(0.006 * 44100)
  const ctx = new OfflineAudioContext(
    2,
    Math.ceil(44100 * total) + delay,
    44100,
  )
  schedule(ctx, list, 0, 0)
  downloadWav(await ctx.startRendering(), 'Studio mix', delay)
}
