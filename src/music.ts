import { clip, type Deck } from './editor'

// Original eight-bar scores at 120 BPM. Roots and voicings repeat after four seconds.
const harmony = [
  [38, 53, 60, 64, 69],
  [43, 53, 59, 64, 69],
]
const phrases = [
  [
    [0, 69],
    [3, 72],
    [6, 76],
    [11, 65],
    [14, 64],
    [18, 62],
    [21, 71],
    [26, 69],
    [30, 64],
  ],
  [
    [1, 76],
    [4, 77],
    [7, 81],
    [10, 72],
    [15, 76],
    [19, 74],
    [22, 71],
    [25, 79],
    [28, 76],
  ],
]
const sr = 44100
export function music() {
  return (['A', 'B'] as Deck[]).map((deck, index) => {
    const audio = new AudioBuffer({
      numberOfChannels: 2,
      length: 16 * sr,
      sampleRate: sr,
    })
    const left = audio.getChannelData(0),
      right = audio.getChannelData(1)
    let seed = 1587 + index
    function voice(
      at: number,
      len: number,
      pan: number,
      amplitude: number,
      sample: (t: number) => number,
    ) {
      const start = Math.round(at * sr)
      const count = Math.min(Math.round(len * sr), left.length - start)
      for (let j = 0; j < count; j++) {
        const t = j / sr
        const v =
          amplitude * sample(t) * Math.min(1, j / 100, (count - j) / 400)
        left[start + j] += v * (1 - pan)
        right[start + j] += v * (1 + pan)
      }
    }
    function tone(
      at: number,
      note: number,
      len: number,
      amp: number,
      pan: number,
      decay: number,
    ) {
      const f = 2 * Math.PI * 440 * 2 ** ((note - 69) / 12)
      voice(
        at,
        len,
        pan,
        amp,
        (t) =>
          Math.exp(-decay * t) *
          (Math.sin(f * t + 0.36 * Math.exp(-7 * t) * Math.sin(2 * f * t)) +
            0.16 * Math.sin(2.002 * f * t)),
      )
    }
    for (let bar = 0; bar < 8; bar++) {
      const base = bar * 2,
        [root, ...chord] = harmony[bar % 2]
      chord.forEach((n, i) =>
        tone(
          base + (index ? 0.25 : 0) + i * 0.012,
          n,
          1.68,
          0.052,
          (i - 1.5) * 0.29,
          index ? 2.7 : 1.25,
        ),
      )
      for (const beat of index
        ? [0.25, 0.875, 1.25, 1.75]
        : [0, 0.75, 1, 1.625]) {
        tone(base + beat, root + (beat > 1.5 ? 12 : 0), 0.34, 0.23, 0, 4)
      }
      for (let k = 0; k < 8; k++) {
        const at = base + k * 0.25
        if (k % 2 === 0 && (!index || k % 4 === 0))
          voice(
            at,
            0.34,
            0,
            0.41,
            (t) =>
              Math.sin(2 * Math.PI * (51 * t + 2.8 * (1 - Math.exp(-45 * t)))) *
              Math.exp(-13 * t),
          )
        const snare = k % 4 === 2
        voice(
          at,
          snare ? 0.18 : 0.09,
          k % 2 ? 0.32 : -0.32,
          snare ? 0.19 : 0.082,
          (t) => {
            seed = (seed * 16807) % 2147483647
            return (seed / 1073741824 - 1) * Math.exp(-(snare ? 23 : 55) * t)
          },
        )
      }
    }
    for (let cycle = 0; cycle < 4; cycle++)
      for (const [step, n] of phrases[index]) {
        const at = cycle * 4 + step * 0.125,
          note = n + (cycle === 2 && step < 12 ? 12 : 0)
        tone(at, note, 0.65, 0.135, index ? 0.28 : -0.25, index ? 6 : 4)
        tone(at + 0.375, note, 0.52, 0.039, index ? -0.45 : 0.45, 6)
      }
    return {
      ...clip(deck, audio, index ? 'Glass Orbit' : 'Indigo Tide', index + 1),
      start: index * 4,
    }
  })
}
