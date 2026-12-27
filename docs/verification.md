# Local verification · December 27, 2026

Windows, Node 26.15.0, npm lockfile, Vite 8.4.4. Tests used the original instrumentals, optional fixtures and an in-memory overload tone.

| Check | Observed result |
| --- | --- |
| Clean dependency installation | Passed with npm ci --offline --ignore-scripts. 162 packages installed from cache. |
| npm audit | Zero known vulnerabilities reported at check time. This is a point-in-time registry result. |
| ESLint | Passed for TypeScript, TSX and the JavaScript test files. |
| TypeScript and production bundle | Passed. JavaScript 241.55 kB, CSS 7.73 kB, plus HTML and third-party notices. |
| Node test runner | 29 passed, 0 failed, 0 skipped. |
| Chrome 159.0.8154.113 | Headless production workflow passed, including a repeat after clean installation. |
| Edge 159.0.4402.78 | Headless production workflow passed. |

## Coverage

The 29 tests cover 18 deck-specific command cases, the prior A bass / B volume regression, invalid inputs and units, crossfade timing, trim and split boundaries, playback speed ripple, branching history, seek offsets, audio graph events WAV encoding, meter calibration, channel separation and one-second clip holds. The WAV fixture checks RIFF and PCM fields, stereo interleaving, clipping and delay removal.

Browser checks load the built page at /ai-dj-studio/, check isolated decks and the master, switch fixtures, drive a right-only 80 Hz test signal into a deck overload,, verify two canvases and a progressing transport, prepare a guided crossfade, preview, apply, change volume and bass, undo and redo, split, pointer-trim, export, reimport the export and reset. The test checks a rejected unit, exact seek and a 390-pixel-wide viewport. It fails on unexpected external page requests or uncaught page exceptions.

The downloaded WAV was 4,939,244 bytes, matching 28 seconds of stereo 44.1 kHz 16-bit data plus a 44-byte header. Nonzero samples appeared in windows at seconds 1, 13 and 22. Both browsers returned a maximum absolute PCM value of 20,906 out of 32,767. The file decoded successfully on reimport. This confirms output data and duration without evaluating subjective quality.

## Reproduce

Use the commands in the [README](../README.md). Build before the browser test. For Edge in PowerShell, set `$env:CHROME_CHANNEL='msedge'` for that run. The test regenerates [desktop](studio.png), [guided](guided.png) and [mobile](mobile.png) captures.

Headless Chromium-family browsers share an engine. No physical mobile hardware, Safari, Firefox, screen reader, speaker listening session, long-duration stress test, model inference or hosted deployment was verified.
