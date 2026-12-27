import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  clip,
  change,
  commit,
  initial,
  travel,
  split,
  plan,
  parse,
  duration,
  end,
} from '../src/editor.ts'
import { scheduleData, schedule } from '../src/audio.ts'
import { encodeWav } from '../src/wav.ts'

const list = ['A', 'B'].map((d, i) => clip(d, { duration: 16 }, d, i + 1))
const ids = { A: 1, B: 2 }
const run = (text) => plan(text, list, ids).list
for (const d of ['A', 'B']) {
  for (const [text, key, value, unit] of [
    ['Set @ bass to 3 dB', 'bass', 3, 'db'],
    ['Set deck @ bass to -4 dB', 'bass', -4, 'db'],
    ['Set @ volume to 55%', 'volume', 55, '%'],
    ['Fade @ in over 3 seconds', 'rise', 3, 'seconds'],
    ['Fade @ out over 2 s', 'fall', 2, 's'],
    ['Set @ speed to 1.25x', 'rate', 1.25, 'x'],
    ['Bring @ in at 12 seconds', 'start', 12, 'seconds'],
    ['Slow @ to 0.9x', 'rate', 0.9, 'x'],
    ['Start @ at 6 seconds', 'start', 6, 'seconds'],
  ]) {
    const cmd = text.replace('@', d)
    test(cmd, () => {
      assert.deepEqual(parse(cmd), { key, deck: d, value, unit })
      const next = run(cmd)
      assert.equal(next.find((c) => c.deck === d)[key], value)
      assert.equal(
        next.find((c) => c.deck !== d),
        list.find((c) => c.deck !== d),
      )
    })
  }
}
test('explicit A bass remains A bass after B volume', () => {
  const next = run('Set B volume to 30%, Set A bass to 3 dB')
  assert.deepEqual(
    next.map((c) => [c.volume, c.bass]),
    [
      [70, 3],
      [30, 0],
    ],
  )
})
test('missing or conflicting units, bad targets and out of range edits fail closed', () => {
  for (const cmd of [
    'Set bass to 3 dB',
    'Set A bass to 3%',
    'Set B volume to 2 dB',
    'Set A volume to 101%',
    'Set A bass to -13 dB',
    'Start B at -1 seconds',
    'Start A at 8',
    'Set C bass to 2 dB',
    'Set A speed to 0x',
    'Set B speed to 3x',
    'Fade A in over 20 s',
    'Crossfade for 0 s',
    'Do not set A volume to 30%',
    'Set A B volume to 3%',
    'Set A volume to 40%, delete B',
  ])
    assert.throws(() => run(cmd), cmd)
  assert.equal(list[0].volume, 70)
})
test('overlap uses the end of A and both envelopes', () => {
  const [a, b] = run('Blend these songs over 10 seconds')
  assert.deepEqual([a.fall, b.start, b.rise], [10, 6, 10])
  assert.equal(list[1].start, 0)
})
test('trim and split use source seconds at non-unit speed', () => {
  let a = change(change(change(list, 1, 'from', 2), 1, 'to', 14), 1, 'rate', 2)
  assert.equal(duration(a[0]), 6)
  const [left, right] = split(a, 1, 2)
  assert.deepEqual([left.to, right.from, right.start, end(right)], [6, 6, 2, 6])
  assert.throws(() => split(a, 1, 0))
  assert.throws(() => change(a, 1, 'from', 14))
  assert.throws(() => change(a, 1, 'to', 17))
  assert.throws(() => change(a, 1, 'volume', NaN))
})
test('speed ripples later clips on that deck only', () => {
  const [left, right, b] = change(split(list, 1, 4), 1, 'rate', 0.5)
  assert.equal(end(left), right.start)
  assert.equal(right.start, 8)
  assert.equal(b.start, 0)
})
test('undo redo branch and history limit', () => {
  const h = commit(initial(list), run('Set A volume to 0%'))
  assert.equal(travel(h).list, list)
  assert.equal(travel(travel(h), true).list, h.list)
  assert.equal(commit(travel(h), list).future.length, 0)
  let x = h
  for (let i = 0; i < 60; i++) x = commit(x, list)
  assert.equal(x.past.length, 50)
})
test('offset scheduling inside fades, before start and after end', () => {
  const c = { ...list[0], start: 4, from: 2, to: 14, rate: 2, rise: 2, fall: 2 }
  assert.deepEqual(scheduleData(c, 0).points, [
    [4, 0],
    [6, 0.72],
    [8, 0.72],
    [10, 0],
  ])
  assert.deepEqual(scheduleData(c, 5), {
    first: 5,
    last: 10,
    sourceOffset: 4,
    points: [
      [5, 0.36],
      [6, 0.72],
      [8, 0.72],
      [10, 0],
    ],
  })
  assert.equal(scheduleData(c, 9).points[0][1], 0.36)
  assert.equal(scheduleData(c, 10), undefined)
})
test('actual scheduling calls use common clock, low shelf and volume times fade', () => {
  const events = [],
    node = {
      connect(n) {
        return n
      },
      disconnect() {},
    }
  const src = {
    ...node,
    playbackRate: {},
    start(...a) {
      events.push(a)
    },
    stop(t) {
      events.push(t)
    },
  }
  const eq = { ...node, frequency: {}, gain: {} }
  const amp = {
    ...node,
    gain: {
      setValueAtTime(...a) {
        events.push(a)
      },
      linearRampToValueAtTime(...a) {
        events.push(a)
      },
    },
  }
  const ctx = {
    createBufferSource: () => src,
    createBiquadFilter: () => eq,
    createGain: () => amp,
    createDynamicsCompressor: () => ({
      ...node,
      threshold: {},
      knee: {},
      ratio: {},
    }),
  }
  schedule(ctx, [{ ...list[0], volume: 50, bass: -6, rise: 2, fall: 1 }], 0, 5)
  assert.deepEqual(events, [[0, 5], [0.36, 7], [0.36, 20], [0, 21], [5, 0], 21])
  assert.deepEqual(
    [eq.type, eq.frequency.value, eq.gain.value],
    ['lowshelf', 180, -6],
  )
})
test('WAV header, sample order, clipping and compressor delay', () => {
  const buf = Buffer.from(
    encodeWav(
      {
        length: 4,
        sampleRate: 44100,
        getChannelData: (i) =>
          Float32Array.from(i ? [0, -1, 1, 0] : [0, 2, 0, -2]),
      },
      1,
    ),
  )
  assert.equal(buf.length, 56)
  assert.equal(buf.toString('ascii', 0, 4), 'RIFF')
  assert.equal(buf.toString('ascii', 8, 16), 'WAVEfmt ')
  assert.equal(buf.toString('ascii', 36, 40), 'data')
  assert.deepEqual(
    [4, 16, 24, 28, 40].map((i) => buf.readUInt32LE(i)),
    [48, 16, 44100, 176400, 12],
  )
  assert.deepEqual(
    [20, 22, 32, 34].map((i) => buf.readUInt16LE(i)),
    [1, 2, 4, 16],
  )
  assert.deepEqual(
    [44, 46, 48, 50, 52, 54].map((i) => buf.readInt16LE(i)),
    [32767, -32767, 0, 32767, -32767, 0],
  )
})
