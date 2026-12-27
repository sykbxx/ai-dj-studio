import { useRef, useState } from 'react'
import {
  bounds,
  change,
  clip,
  commit,
  duration,
  end,
  initial,
  lengthOf,
  plan,
  round,
  split,
  travel,
  type Clip,
  type Deck,
  type Param,
} from './editor'
import { music } from './music'
import { db, silent } from './meters'
import { fixtures, render, schedule } from './audio'
import Wave from './Wave'
import './style.css'

const decks = ['A', 'B'] as const
const fields: [Param, string, string][] = [
  ['volume', 'Volume', '%'],
  ['bass', 'Bass', 'dB'],
  ['rate', 'Speed', '×'],
  ['start', 'Start', 's'],
  ['from', 'Trim in', 's'],
  ['to', 'Trim out', 's'],
  ['rise', 'Fade in', 's'],
  ['fall', 'Fade out', 's'],
]
const examples = [
  'Crossfade for 4 seconds',
  'Set A bass to 3 dB',
  'Set B volume to 55%',
  'Start B at 6 seconds',
  'Fade A out over 2 seconds',
  'Fade B in over 3 seconds',
  'Set A speed to 0.9x',
]
const paths = {
  play: 'M6 4L20 12 6 20Z',
  pause: 'M7 5V19M17 5V19',
  back: 'M5 5V19M19 5L8 12 19 19Z',
  export: 'M12 3V15M7 10L12 15 17 10M4 15V20H20V15',
  undo: 'M4 10H15A5 5 0 0 1 15 20H10M9 5L4 10 9 15',
  redo: 'M20 10H9A5 5 0 0 0 9 20H14M15 5L20 10 15 15',
  guide: 'M3 5Q8 3 12 6Q16 3 21 5V19Q16 17 12 20Q8 17 3 19ZM12 6V20',
  reset: 'M3 5V11H9M3 11A9 9 0 1 1 5 18',
  cut: 'M4 4A3 3 0 1 0 8 8A3 3 0 1 0 4 4M4 20A3 3 0 1 0 8 16A3 3 0 1 0 4 20M8 8L20 20M8 16L20 4',
  file: 'M3 7V20H21V7H12L10 4H3ZM3 10H21',
  sliders: 'M3 7H8M12 7H21M3 17H13M17 17H21M8 4H12V10H8ZM13 14H17V20H13Z',
  chat: 'M4 4H20V16H10L4 21ZM8 9H16M8 12H13',
  arrow: 'M4 12H20M14 6L20 12 14 18',
}
function Icon({ name }: { name: keyof typeof paths }) {
  return (
    <svg
      aria-hidden="true"
      width="17"
      height="17"
      viewBox="0 0 24 24"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinejoin="round"
      strokeLinecap="round"
      fill={name === 'play' ? 'currentColor' : 'none'}
    >
      <path d={paths[name]} />
    </svg>
  )
}
function time(t: number) {
  return (
    String(Math.floor(t / 60)).padStart(2, '0') +
    ':' +
    ((Math.floor(t * 100) % 6000) / 100).toFixed(2).padStart(5, '0')
  )
}
function Field({
  c,
  k,
  label,
  unit,
  apply,
}: {
  c: Clip
  k: Param
  label: string
  unit: string
  apply: (v: number) => void
}) {
  const [lo, hi] = bounds(c)[k]
  const [draft, set] = useState<string | null>(null)
  return (
    <label className="field">
      <span>
        {label}
        <span className="entry">
          <input
            aria-label={label}
            type="number"
            min={lo}
            max={hi}
            step="any"
            value={draft ?? round(c[k])}
            onChange={(e) => set(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') e.currentTarget.blur()
            }}
            onBlur={() => {
              if (draft !== null && draft.trim()) apply(+draft)
              set(null)
            }}
          />
          {unit}
        </span>
      </span>
      <input
        type="range"
        aria-label={label + ' slider'}
        min={lo}
        max={hi}
        step=".01"
        value={draft ?? c[k]}
        onChange={(e) => set(e.target.value)}
        onPointerUp={(e) => {
          apply(+e.currentTarget.value)
          set(null)
        }}
        onKeyUp={(e) => {
          apply(+e.currentTarget.value)
          set(null)
        }}
        onPointerCancel={() => set(null)}
      />
    </label>
  )
}
export default function App() {
  const [history, save] = useState(() => initial(music()))
  const { list } = history
  const [ids, select] = useState({ A: 1, B: 2 }),
    [deck, focus] = useState<Deck>('A')
  const selected = (d: Deck) =>
    list.find((c) => c.deck === d && ids[d] === c.id) ??
    list.find((c) => c.deck === d)!
  const current = selected(deck)
  const [pos, seek] = useState(0),
    [playing, show] = useState(''),
    [message, say] = useState('')
  const [proposal, offer] = useState<ReturnType<typeof plan>>()
  const [request, write] = useState(examples[0]),
    [busy, wait] = useState(false)
  const [guide, step] = useState(0),
    [zoom, magnify] = useState(1)
  const [levels, setLevels] = useState(silent)
  const [testing, setTesting] = useState(false)
  const [ghost, drag] = useState<Clip>()
  const ctx = useRef<AudioContext | null>(null),
    cancel = useRef(() => {}),
    token = useRef(0)
  const total = lengthOf(list)
  const span =
    playing === 'Preview' && proposal ? lengthOf(proposal.list) : total
  const engine = () => (ctx.current ??= new AudioContext())
  function stop() {
    if (playing === 'Preview') seek(0)
    token.current++
    cancel.current()
    setLevels(silent)
    cancel.current = () => {}
    show('')
  }
  function go(t: number) {
    stop()
    seek(Math.max(0, Math.min(total, t)))
  }
  function fail(e: unknown) {
    say(e instanceof Error ? e.message : 'Unable to complete edit.')
  }
  function pick(c: Clip) {
    if (c.id !== selected(c.deck).id) {
      stop()
      offer(undefined)
    }
    focus(c.deck)
    select({ ...ids, [c.deck]: c.id })
  }
  function update(next: Clip[]) {
    stop()
    save(commit(history, next))
    seek(Math.min(pos, lengthOf(next)))
    offer(undefined)
    say('')
  }
  function edit(k: Param, v: number) {
    try {
      update(change(list, current.id, k, v))
    } catch (e) {
      fail(e)
    }
  }
  function historyMove(redo = false) {
    go(0)
    offer(undefined)
    say('')
    save(travel(history, redo))
  }
  async function play(mode = 'Mix', clips = list, offset = pos) {
    if (playing === mode) {
      stop()
      return
    }
    stop()
    say('')
    const run = token.current
    try {
      const audio = engine()
      await audio.resume()
      if (run !== token.current) return
      const last = lengthOf(clips),
        start = offset >= last ? 0 : offset
      const zero = audio.currentTime + 0.04 - start
      const { halt, read } = schedule(audio, clips, start, zero, true)
      show(mode)
      let frame = 0
      function tick() {
        const t = audio.currentTime - zero
        if (t >= last) {
          stop()
          seek(0)
          return
        }
        if (read) setLevels(read())
        seek(Math.max(start, t))
        frame = requestAnimationFrame(tick)
      }
      cancel.current = () => {
        cancelAnimationFrame(frame)
        halt()
      }
      tick()
    } catch (e) {
      fail(e)
    }
  }
  async function load(d: Deck, file: File) {
    stop()
    wait(true)
    offer(undefined)
    try {
      if (file.size > 60000000) throw Error('Choose a file below 60 MB.')
      const audio = await engine().decodeAudioData(await file.arrayBuffer())
      if (audio.duration < 0.1 || audio.duration > 900)
        throw Error('Choose 0.1 to 900 seconds of audio.')
      const c = clip(
        d,
        audio,
        file.name,
        Math.max(...list.map((t) => t.id)) + 1,
      )
      pick(c)
      save(initial([...list.filter((t) => t.deck !== d), c]))
      seek(0)
      say('Loaded locally. History cleared.')
    } catch (e) {
      fail(e)
    } finally {
      wait(false)
    }
  }
  function reset(test = false) {
    stop()
    setTesting(test)
    save(initial(test ? fixtures() : music()))
    focus('A')
    select({ A: 1, B: 2 })
    offer(undefined)
    seek(0)
    write(examples[0])
    say('')
    step(0)
    magnify(1)
  }
  function propose() {
    go(0)
    offer(undefined)
    say('')
    try {
      offer(plan(request, list, { A: selected('A').id, B: selected('B').id }))
      if (guide) step(2)
    } catch (e) {
      fail(e)
    }
  }
  const display = playing === 'Preview' && proposal ? proposal.list : list
  function lane(d: Deck) {
    const c = selected(d),
      parts = display
        .filter((t) => t.deck === d)
        .sort((a, b) => a.start - b.start)
    const rows: number[] = []
    const blocks = parts.map((t) => {
      let row = rows.findIndex((v) => v <= t.start + 0.000001)
      if (row < 0) row = rows.length
      rows[row] = end(t)
      const b = t.id === ghost?.id ? ghost : t
      return (
        <button
          key={t.id}
          aria-label={'Select ' + d + ' at ' + round(t.start)}
          className={'block ' + (t.id === current.id ? 'chosen' : '')}
          style={{
            left: (b.start / span) * 100 + '%',
            width: (duration(b) / span) * 100 + '%',
            top: row * 88 + 5,
          }}
          onClick={() => pick(t)}
          onPointerDown={(e) => {
            if (e.button !== 0 || playing === 'Preview') return
            stop()
            pick(t)
            const el = e.currentTarget,
              origin = e.clientX,
              width = el.parentElement!.clientWidth
            const edge = (e.target as HTMLElement).dataset.edge
            let next: Clip | undefined
            el.setPointerCapture(e.pointerId)
            el.onpointermove = (ev) => {
              const shift = round(((ev.clientX - origin) * span) / width)
              if (!shift) {
                next = undefined
                drag(undefined)
                return
              }
              try {
                const key =
                  edge === 'left' ? 'from' : edge === 'right' ? 'to' : 'start'
                const value =
                  key === 'start'
                    ? Math.max(0, t.start + shift)
                    : t[key] + shift * t.rate
                const edited = change(list, t.id, key, value).find(
                  (x) => x.id === t.id,
                )!
                if (edge === 'left') edited.start = t.start + shift
                if (edited.start < 0) return
                next = edited
                drag(next)
              } catch {
                return
              }
            }
            el.onpointerup = () => {
              if (next) update(list.map((x) => (x.id === t.id ? next! : x)))
            }
            el.onlostpointercapture = () => {
              drag(undefined)
              el.onpointermove = null
              el.onpointerup = null
            }
          }}
        >
          <Wave c={b} />
          <i data-edge="left" />
          <i data-edge="right" />
          <small>
            {d} · {round(b.start)}s
          </small>
        </button>
      )
    })
    return (
      <div key={d} className={'lane ' + d}>
        <div className="source">
          <button className="letter" onClick={() => pick(c)}>
            {d}
          </button>
          <div>
            <strong title={c.name}>{c.name}</strong>
            <small>
              {round(c.audio.duration)}s · {round(c.rate)}×
            </small>
          </div>
          <button
            title={'Solo ' + d}
            aria-label={'Solo ' + d}
            onClick={() =>
              play(
                d,
                list.filter((x) => x.deck === d),
                Math.min(
                  ...list.filter((x) => x.deck === d).map((x) => x.start),
                ),
              )
            }
          >
            <Icon name={playing === d ? 'pause' : 'play'} />
          </button>
          <label
            className="file"
            title="Replace deck with local audio and clear history"
          >
            <Icon name="file" />
            <input
              aria-label={'Load ' + d}
              type="file"
              accept="audio/*"
              onChange={(e) => {
                const f = e.target.files?.[0]
                if (f) void load(d, f)
                e.target.value = ''
              }}
            />
          </label>
        </div>
        <div
          className="track"
          style={{ height: Math.max(1, rows.length) * 88 + 2 }}
          onClick={(e) => {
            if (e.target === e.currentTarget)
              go((e.nativeEvent.offsetX / e.currentTarget.clientWidth) * span)
          }}
        >
          {blocks}
          <div className="needle" style={{ left: (pos / span) * 100 + '%' }} />
        </div>
      </div>
    )
  }
  return (
    <main aria-busy={busy} inert={busy}>
      <header>
        <div className="brand">
          <div className="logo">
            {[12, 22, 30, 17, 24, 10].map((n) => (
              <i key={n} style={{ height: n }} />
            ))}
          </div>
          AI DJ Studio
        </div>
        <small>PORTFOLIO EDITION</small>
        <div className="spacer" />
        <button onClick={() => step(guide ? 0 : 1)}>
          <Icon name="guide" />
          Guided demo
        </button>
        <button
          onClick={() => {
            if (confirm('Restore both demo tracks and clear all edits?'))
              reset()
          }}
        >
          <Icon name="reset" />
          Reset
        </button>
        <button
          className="primary"
          disabled={!!proposal}
          title={
            proposal
              ? 'Apply or discard your proposal before exporting'
              : 'Download the applied mix'
          }
          onClick={async () => {
            stop()
            wait(true)
            say('Rendering…')
            try {
              await render(list)
              say('WAV download requested.')
            } catch (e) {
              fail(e)
            } finally {
              wait(false)
            }
          }}
        >
          <Icon name="export" />
          Export WAV
        </button>
      </header>
      {guide > 0 && (
        <aside>
          <b>0{guide} / 03</b>
          {
            [
              'Try “Crossfade for 4 seconds” in the assistant. Choose Plan edit.',
              'Preview the transition, then Apply to keep the change.',
              'Play the mix, adjust a clip or export your WAV. Undo reverses an edit.',
            ][guide - 1]
          }
          <button onClick={() => step(0)}>Close</button>
        </aside>
      )}
      <section className="workspace">
        <div className="bar">
          <h2>Timeline</h2>
          <button aria-label="Rewind" onClick={() => go(0)}>
            <Icon name="back" />
          </button>
          <button
            className="play"
            aria-label={playing ? 'Pause' : 'Play mix'}
            onClick={() => (playing ? stop() : play())}
          >
            <Icon name={playing ? 'pause' : 'play'} />
          </button>
          <output>
            {time(pos)}{' '}
            <small>/ {time(playing === 'Preview' ? span : total)}</small>
          </output>
          <div className="spacer" />
          <button disabled={!history.past.length} onClick={() => historyMove()}>
            <Icon name="undo" />
            Undo
          </button>
          <button
            disabled={!history.future.length}
            onClick={() => historyMove(true)}
          >
            <Icon name="redo" />
            Redo
          </button>
          <button
            onClick={() => {
              try {
                update(split(list, current.id, pos))
              } catch (e) {
                fail(e)
              }
            }}
          >
            <Icon name="cut" />
            Split {deck}
          </button>
          <button
            aria-label="Zoom out"
            disabled={zoom === 1}
            onClick={() => magnify(zoom / 2)}
          >
            −
          </button>
          {zoom}×
          <button
            aria-label="Zoom in"
            disabled={zoom === 8}
            onClick={() => magnify(zoom * 2)}
          >
            +
          </button>
        </div>
        <div className="scroll">
          <div style={{ width: zoom * 100 + '%' }}>
            <div className="ruler">
              <small>DECKS</small>
              <div>
                {Array.from({ length: 11 }, (_, i) => (
                  <span key={i}>{round((i * span) / 10)}s</span>
                ))}
                <input
                  aria-label="Seek"
                  type="range"
                  min="0"
                  step=".01"
                  max={span}
                  value={pos}
                  onChange={(e) => go(+e.target.value)}
                />
              </div>
            </div>
            {decks.map(lane)}
          </div>
        </div>
        <div className="meters">
          {(['A', 'B', 'Master'] as const).map((id) => {
            const level = db(levels[id])
            return (
              <div
                className={'meter ' + id}
                key={id}
                title="Stereo sample peak · Red indicates full scale or higher for one second"
              >
                <b>{id === 'Master' ? id : 'Deck ' + id}</b>
                <span
                  className="rail"
                  role="meter"
                  aria-label={id + ' peak'}
                  aria-valuemin={-60}
                  aria-valuemax={0}
                  aria-valuenow={Math.min(0, Math.round(level * 10) / 10)}
                  aria-valuetext={
                    level <= -60 ? 'Silent' : level.toFixed(1) + ' dBFS'
                  }
                >
                  <i
                    style={{ width: Math.min(100, 100 + level / 0.6) + '%' }}
                  />
                </span>
                <span className={levels[id] >= 1 ? 'over' : ''}>
                  {levels[id] >= 1
                    ? 'CLIP'
                    : level <= -60
                      ? '−∞ dB'
                      : level.toFixed(1) + ' dB'}
                </span>
              </div>
            )
          })}
        </div>
        <div className="hint">
          <span>
            Drag clips to move · Drag edges to trim · Click the ruler to seek
          </span>
          <label>
            Seek (s){' '}
            <input
              aria-label="Exact position"
              type="number"
              min="0"
              max={total}
              step=".01"
              key={playing ? 1 : pos}
              defaultValue={round(pos)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') e.currentTarget.blur()
              }}
              onBlur={(e) => {
                if (e.target.value !== '') go(+e.target.value)
              }}
            />
          </label>
          <small>LOCAL AUDIO</small>
        </div>
      </section>
      {message && (
        <aside role="status">
          {message}
          <button onClick={() => say('')}>Dismiss</button>
        </aside>
      )}
      <div className="grid">
        <section className={deck}>
          <div className="bar">
            <Icon name="sliders" />
            <h2>Clip controls</h2>
            <div className="spacer" />
            {decks.map((d) => (
              <button
                key={d}
                aria-pressed={d === deck}
                onClick={() => pick(selected(d))}
              >
                Deck {d}
              </button>
            ))}
          </div>
          <div className="fields">
            {fields.map(([k, label, unit]) => (
              <Field
                key={current.id + k}
                c={current}
                k={k}
                label={label}
                unit={unit}
                apply={(v) => edit(k, v)}
              />
            ))}
          </div>
          <p>Speed also changes pitch. Trim values use source time.</p>
        </section>
        <section>
          <div className="bar">
            <Icon name="chat" />
            <h2>Mix assistant</h2>
            <div className="spacer" />
            <small className="badge">RULE-BASED</small>
          </div>
          <p>
            Describe a change to the selected clips. Review it before applying.
          </p>
          <form
            onSubmit={(e) => {
              e.preventDefault()
              propose()
            }}
          >
            <input
              aria-label="Instruction"
              maxLength={300}
              value={request}
              onChange={(e) => {
                stop()
                offer(undefined)
                write(e.target.value)
              }}
            />
            <button className="primary">
              Plan edit
              <Icon name="arrow" />
            </button>
          </form>
          {proposal ? (
            <div className="review">
              <strong>{proposal.notes}</strong>
              <button
                onClick={() =>
                  play(
                    'Preview',
                    proposal.list,
                    Math.max(
                      0,
                      Math.min(
                        ...proposal.list
                          .filter((c) => !list.includes(c))
                          .map(
                            (c) =>
                              c.start + (c.fall ? duration(c) - c.fall : 0),
                          ),
                      ) - 1,
                    ),
                  )
                }
              >
                {playing === 'Preview' ? 'Stop preview' : 'Preview'}
              </button>
              <button
                className="primary"
                onClick={() => {
                  update(proposal.list)
                  seek(0)
                  if (guide) step(3)
                }}
              >
                Apply
              </button>
              <button
                onClick={() => {
                  go(0)
                  offer(undefined)
                }}
              >
                Discard
              </button>
            </div>
          ) : (
            <>
              <div className="chips">
                {examples.slice(1, 4).map((s) => (
                  <button key={s} onClick={() => write(s)}>
                    {s}
                  </button>
                ))}
              </div>
              <details>
                <summary>Supported instructions</summary>
                <p>
                  Swap A and B freely. Combine up to six edits with commas. Use
                  0–100%, ±12 dB, 0.5–2× or seconds.
                </p>
                {examples.map((s) => (
                  <button key={s} onClick={() => write(s)}>
                    {s}
                  </button>
                ))}
              </details>
            </>
          )}
        </section>
      </div>
      <details className="about">
        <summary>About the Technology</summary>
        <div>
          <p>
            <strong>Browser studio</strong> React and TypeScript manage clips
            and undo history. Canvas draws the waveforms. Audio stays in memory
            on this device.
          </p>
          <p>
            <strong>Audio engine</strong> Web Audio schedules both decks on one
            clock. Gain, fades and bass feed a master compressor. Meters show
            stereo sample peaks in dBFS. CLIP marks full scale for one second.
          </p>
          <p>
            <strong>Command planner</strong> Rules check the deck, parameter,
            value and unit before preview. This public edition has no live AI,
            model downloads or precomputed AI results.
          </p>
          <p>
            <strong>Private experiments</strong> The private studio explores
            third-party Spleeter separation, Whisper transcription and local
            language models for editing commands.
          </p>
        </div>
        <p>
          Indigo Tide and Glass Orbit are original 120 BPM instrumentals
          synthesized locally. Reset restores this pair.
        </p>
        <button
          onClick={() => {
            if (confirm('Replace both decks and clear edit history?'))
              reset(!testing)
          }}
        >
          {testing ? 'Load demo tracks' : 'Load test signals'}
        </button>
      </details>
      <footer>
        Browser audio engine · Stereo WAV / 44.1 kHz{' '}
        <span>Local playback · No uploads or model downloads</span>
      </footer>
      {busy && <div className="busy">Processing audio…</div>}
    </main>
  )
}
