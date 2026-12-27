import { useEffect, useRef } from 'react'
import type { Clip } from './editor'
export default function Wave({ c }: { c: Clip }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const g = ref.current!.getContext('2d')!
    const data = c.audio.getChannelData(0),
      rate = c.audio.sampleRate
    const step = ((c.to - c.from) * rate) / 540
    g.clearRect(0, 0, 1620, 180)
    g.fillStyle = c.deck === 'A' ? '#5abbff' : '#b088ff'
    for (let i = 0; i < 540; i++) {
      let peak = 0
      const a = Math.floor(c.from * rate + i * step)
      for (
        let j = a;
        j < Math.min(data.length, a + step);
        j += Math.max(1, Math.floor(step / 300))
      )
        peak = Math.max(peak, Math.abs(data[j]))
      const h = Math.min(87, 102 * Math.sqrt(peak))
      g.fillRect(i * 3, 90 - h, 2.2, 2 * h + 1)
    }
  }, [c])
  return <canvas width="1620" height="180" ref={ref} />
}
