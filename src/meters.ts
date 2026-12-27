export type Levels = { A: number; B: number; Master: number }
export const silent: Levels = { A: 0, B: 0, Master: 0 }
export function db(peak: number) {
  return Math.max(-60, 20 * Math.log10(peak))
}
export function monitor(ctx: BaseAudioContext, master: AudioNode) {
  const buses = { A: ctx.createGain(), B: ctx.createGain() }
  buses.A.connect(master)
  buses.B.connect(master)
  function tap(node: AudioNode) {
    const splitter = ctx.createChannelSplitter(2)
    node.connect(splitter)
    const channels = [0, 1].map((i) => {
      const analyser = ctx.createAnalyser()
      analyser.fftSize = 4096
      splitter.connect(analyser, i)
      return { analyser, data: new Float32Array(analyser.fftSize) }
    })
    let hold = 0,
      previous = 0
    return () => {
      let peak = 0
      for (const { analyser, data } of channels) {
        analyser.getFloatTimeDomainData(data)
        for (let j = 0; j < data.length; j++)
          peak = Math.max(peak, Math.abs(data[j]))
      }
      if (peak >= 1) hold = ctx.currentTime + 1
      previous = Math.max(previous * 0.85, peak)
      return ctx.currentTime < hold ? Math.max(1, previous) : previous
    }
  }
  const a = tap(buses.A),
    b = tap(buses.B),
    out = tap(master)
  return { buses, read: () => ({ A: a(), B: b(), Master: out() }) }
}
