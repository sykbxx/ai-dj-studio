# Architecture and audio processing

```mermaid
flowchart TD
  Signals[Instrumentals or test signals] --> Buffers[AudioBuffer in memory]
  File[User-selected file] --> Decode[decodeAudioData]
  Decode --> Buffers
  Buffers --> Clips[Source references and clip metadata]
  Clips --> Canvas[Canvas waveform lanes]
  Controls[Trim, split and parameter edits] --> History[Applied state and undo history]
  Clips --> History
  History --> Rules[Command parser and validation]
  Rules --> Proposed[Proposal]
  Proposed -->|Apply| History
  Proposed -->|Preview| Scheduler[Shared audio scheduler]
  History --> Scheduler
  Scheduler --> Live[AudioContext]
  Scheduler --> Offline[OfflineAudioContext]
  Live --> Meters[Stereo peak taps on decks and master]
  Live --> Output[Speakers]
  Offline --> WAV[PCM encoder and browser download]
```

## Boundaries

- `src/App.tsx` handles transport, clip selection, pointer gestures, numeric fields, proposal review and the guided walkthrough.
- `src/editor.ts` contains the timeline transformations, history and command grammar. New edits replace clip metadata and share immutable source buffers. Undo retains up to 50 previous arrangements. Applying a new edit clears redo.
- `src/Wave.tsx` draws 540 peak regions from the first channel of each kept range. The waveform represents source amplitude before filtering, fades or gain.
- `src/audio.ts` generates the test signals and builds playback and rendering graphs.
- `src/wav.ts` encodes stereo PCM and handles download.

## Time domains

Source times are measured in the original decoded buffer. Timeline duration is (trim out − trim in) / speed. Clip end is timeline start plus duration. A seek into an existing clip uses trim in + elapsed timeline seconds × speed as the source offset. Finished clips are skipped. The shared clock avoids starting decks through independent UI timers.

Dragging the left edge adjusts both source in and timeline start. Entering trim in numerically keeps timeline start fixed. Splitting requires 50 ms of source material on each side and a position outside fades. Both pieces share audio. Rate changes shift subsequent clips on the same lane by the duration difference. Trimming or accelerating a clip can proportionally shorten fades.

## Live metering

Each lane sums its filtered and faded clips before the shared compressor. The master tap follows compression. Each tap splits left and right into separate 4,096-sample Web Audio analysers. The larger absolute peak drives a −60 to 0 dBFS display with decay. Full scale or above triggers a one-second warning. These are sample peaks. Intersample overs and transients during stalled animation frames can escape detection. Playback stop clears the meters. Offline export bypasses the monitoring branches.

## Signal path

Each buffer source sets playback rate, then feeds a 180 Hz low shelf, an automated gain node and a shared compressor. The envelope is linear and scaled by 0.72 × volume / 100. The compressor uses a −5 dB threshold, 3 dB knee and 16:1 ratio. This is a mix safety measure without a guaranteed loudness target. Parameter edits stop playback. Replay to audition the updated graph.

The offline graph renders the full applied timeline into two channels at 44,100 Hz. It includes a six-millisecond compressor allowance and removes 264 frames before encoding. Samples are clamped and interleaved left then right as signed little-endian 16-bit PCM. A 44-byte RIFF header describes the payload. A browser Blob URL is revoked after download initiation. The maximum mix length for export is 900 seconds.
