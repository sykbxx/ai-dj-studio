export type Deck = 'A' | 'B'
export type Clip = {
  id: number
  deck: Deck
  audio: AudioBuffer
  name: string
  start: number
  from: number
  to: number
  volume: number
  bass: number
  rate: number
  rise: number
  fall: number
}
export type Param =
  | 'start'
  | 'from'
  | 'to'
  | 'volume'
  | 'bass'
  | 'rate'
  | 'rise'
  | 'fall'
export const duration = (c: Clip) => (c.to - c.from) / c.rate
export const end = (c: Clip) => c.start + duration(c)
export const lengthOf = (list: Clip[]) => Math.max(...list.map(end))
export const round = (n: number) => Math.round(n * 100) / 100
export function clip(
  deck: Deck,
  audio: AudioBuffer,
  name: string,
  id: number,
): Clip {
  return {
    deck,
    audio,
    name,
    id,
    start: 0,
    from: 0,
    to: audio.duration,
    volume: 70,
    bass: 0,
    rate: 1,
    rise: 0,
    fall: 0,
  }
}
export function bounds(c: Clip): Record<Param, [number, number]> {
  return {
    start: [0, 900],
    from: [0, c.to - 0.05],
    to: [c.from + 0.05, c.audio.duration],
    volume: [0, 100],
    bass: [-12, 12],
    rate: [0.5, 2],
    rise: [0, duration(c)],
    fall: [0, duration(c)],
  }
}
export function change(list: Clip[], id: number, key: Param, value: number) {
  const c = list.find((t) => t.id === id)
  if (!c) throw Error('Select a clip first.')
  const [lo, hi] = bounds(c)[key]
  if (!Number.isFinite(value) || value < lo - 1e-8 || value > hi + 1e-8)
    throw Error('Use ' + round(lo) + ' to ' + round(hi) + ' for ' + key + '.')
  const next = { ...c, [key]: value }
  const scale = Math.min(1, duration(next) / (next.rise + next.fall || 1))
  if (next.rise + next.fall > duration(next)) {
    if (key === 'rise' || key === 'fall')
      throw Error('Combined fades exceed clip duration.')
    next.rise *= scale
    next.fall *= scale
  }
  return list.map((t) =>
    t === c
      ? next
      : key === 'rate' && t.deck === c.deck && t.start >= end(c) - 1e-8
        ? { ...t, start: t.start + duration(next) - duration(c) }
        : t,
  )
}
export function split(list: Clip[], id: number, pos: number) {
  const c = list.find((t) => t.id === id)!
  const point = c.from + (pos - c.start) * c.rate
  if (!Number.isFinite(point) || point - c.from < 0.05 || c.to - point < 0.05)
    throw Error('Seek inside the selected clip, away from its edges.')
  if (pos < c.start + c.rise || pos > end(c) - c.fall)
    throw Error('Split outside the fades.')
  const right = {
    ...c,
    id: Math.max(...list.map((t) => t.id)) + 1,
    start: pos,
    from: point,
    rise: 0,
  }
  return list.flatMap((t) =>
    t === c ? [{ ...c, to: point, fall: 0 }, right] : [t],
  )
}
export type History = { past: Clip[][]; list: Clip[]; future: Clip[][] }
export const initial = (list: Clip[]): History => ({
  past: [],
  list,
  future: [],
})
export const commit = (h: History, list: Clip[]): History => ({
  past: [...h.past.slice(-49), h.list],
  list,
  future: [],
})
export function travel(h: History, redo = false): History {
  const a = redo ? h.future : h.past,
    b = redo ? h.past : h.future
  if (!a.length) return h
  const list = a[a.length - 1],
    rest = a.slice(0, -1),
    stack = [...b, h.list]
  return redo
    ? { past: stack, list, future: rest }
    : { past: rest, list, future: stack }
}

// Explicit grammar. A missing deck or unit never inherits a previous request.
const number = '([+-]?(?:\\d+\\.?\\d*|\\.\\d+))'
const definitions: [Param | 'blend', string, string][] = [
  ['bass', '(?:set )?@ bass (?:to )?#', 'db'],
  ['volume', '(?:set )?@ volume (?:to )?#', '%'],
  ['rate', '(?:set )?@ speed to #', 'x|×'],
  ['rate', '(?:slow|speed up) @ to #', 'x|×'],
  ['start', 'start @ at #', 's|seconds?'],
  ['start', 'bring @ in at #', 's|seconds?'],
  ['rise', 'fade @ in over #', 's|seconds?'],
  ['fall', 'fade @ out over #', 's|seconds?'],
  [
    'blend',
    '(?:crossfade for|blend these songs over|blend over) #',
    's|seconds?',
  ],
]
const rules = definitions.map(([key, pattern, unit]) => ({
  key,
  re: new RegExp(
    '^' +
      pattern
        .replace('@', '(?:(?:deck|track|song) )?([ab])')
        .replace('#', number) +
      '\\s*(' +
      unit +
      ')$',
    'i',
  ),
}))
export function parse(input: string) {
  const text = input.trim().replace(/\s+/g, ' ').replace(/[.!]$/, '')
  for (const { key, re } of rules) {
    const m = text.match(re)
    if (m)
      return {
        key,
        deck: key === 'blend' ? null : (m[1].toUpperCase() as Deck),
        value: Number(m[key === 'blend' ? 1 : 2]),
        unit: m.at(-1)!.toLowerCase(),
      }
  }
  throw Error('Check the deck, value and unit. Try “Set A bass to 3 dB”.')
}
export function plan(
  input: string,
  list: Clip[],
  selected: Record<Deck, number>,
) {
  let next = list
  const notes: string[] = []
  const parts = input.split(/\s*(?:,|;|\band\b|\bthen\b)\s*/i)
  if (parts.length > 6) throw Error('Use at most six edits.')
  for (const part of parts) {
    const { key, deck, value, unit } = parse(part)
    const find = (d: Deck) =>
      next.find((c) => c.deck === d && c.id === selected[d])!
    if (key === 'blend') {
      const a = find('A'),
        b = find('B')
      if (value <= 0 || value > Math.min(duration(a), duration(b)))
        throw Error('Choose an overlap shorter than both clips.')
      next = change(next, a.id, 'fall', value)
      next = change(next, b.id, 'start', end(a) - value)
      next = change(next, b.id, 'rise', value)
      notes.push(
        'Crossfade ' +
          value +
          ' s · B enters at ' +
          round(end(a) - value) +
          ' s',
      )
    } else {
      const c = find(deck!)
      if (
        key === 'rate' &&
        ((/^slow /i.test(part.trim()) && value >= c.rate) ||
          (/^speed up /i.test(part.trim()) && value <= c.rate))
      )
        throw Error('Check speed direction.')
      next = change(next, c.id, key, value)
      notes.push(
        deck +
          ' · ' +
          ({ rise: 'fade in', fall: 'fade out', rate: 'speed' }[
            key as 'rise' | 'fall' | 'rate'
          ] || key) +
          ' ' +
          value +
          ' ' +
          unit,
      )
    }
  }
  return { list: next, notes: notes.join('  /  ') }
}
