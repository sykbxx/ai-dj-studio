# AI DJ Studio · Portfolio Edition

A two-deck browser editor built with React, TypeScript, Canvas and Web Audio. Arrange a transition, preview a written instruction, then export the applied mix as a stereo WAV. Two original 120 BPM instrumentals are synthesized on this device. Live stereo peak meters show both decks and the master output.

![The studio with both waveform lanes, precise clip controls and a command planner](docs/meters.png)

**Local release candidate · 0.1.0**
The assistant uses explicit command rules. This edition performs no model inference, fetches no weights and presents no precomputed AI results. Audio stays in browser memory until you download an export.

## Run locally

Use Node.js 26 and npm. From this repository in PowerShell, run the following commands. Skip the first command if dependencies are already installed.

```powershell
npm.cmd ci --ignore-scripts
npm.cmd run dev -- --host 127.0.0.1
```

Open the URL printed by Vite, including /ai-dj-studio/. Stop with Ctrl+C. No Python, account, microphone, API key or model server is required.

## Try a transition

1. Start with low speaker volume. Play the mix or use the small play buttons to audition each deck. Indigo Tide begins at zero. Glass Orbit enters four seconds later. The three meters show dBFS and flag full scale in red.
2. Choose **Guided demo** and **Plan edit** with the default request. The proposed four-second overlap moves B to 12 seconds.
3. Choose **Preview** to hear the transition from just before the overlap. **Discard** leaves the arrangement intact. **Apply** puts the proposal into undo history.
4. Seek on the ruler or enter an exact time. Choose a clip and split it outside its fades. Drag the body to reposition or either edge to trim. Numeric controls commit on blur or Enter.
5. Export the applied mix. **Reset** restores both instrumentals and clears history after confirmation.

Open **About the Technology** to explore the engine and load the optional test signals.

The folder buttons load local files you have permission to use. Replacing a deck clears history and replaces every clip on that deck. This demo has no persistent project store. Refresh discards edits.

## Command reference

Select a clip on each deck before planning. Substitute A or B in any single-deck instruction. Use a comma to combine up to six instructions. A failed instruction rejects the entire proposal.

| Example | Effect |
| --- | --- |
| Set A bass to 3 dB | Low shelf from −12 to +12 dB |
| Set B volume to 55% | Linear gain from 0 to 100% |
| Start B at 6 seconds | Absolute timeline position from 0 to 900 seconds |
| Fade A out over 2 seconds | Linear end envelope |
| Fade B in over 3 seconds | Linear start envelope |
| Set A speed to 0.9x | Playback rate from 0.5× to 2×, including pitch change |
| Crossfade for 4 seconds | Overlap the selected A and B clips and set both fades |

Timing uses seconds. Fades must fit the clip. For an unambiguous command, spell out the deck and include the unit. [Guided view](docs/guided.png) · [Mobile layout](docs/mobile.png)

## Verification

```powershell
npm.cmd run lint
npm.cmd test
npm.cmd run build
npm.cmd run test:browser
npm.cmd run preview -- --host 127.0.0.1
```

The browser test uses installed Chrome through Playwright Core, serves the existing production build on loopback, refreshes the screenshots and shuts down. Set the CHROME_CHANNEL environment variable to msedge for Edge. [Recorded results](docs/verification.md)

## Architecture and release review

- [Processing graph, scheduling and WAV format](docs/architecture.md)
- [Assistant, model gate and privacy](docs/ai.md)
- [Asset provenance and dependency review](docs/attribution.md)
- [Third-party production notices](THIRD_PARTY_NOTICES.md)
- [Limitations, roadmap and static hosting checklist](docs/release.md)

[Publication audit](docs/audit.md) · [Instrumental provenance](docs/attribution.md)

This is an independent local edition. Publication and the first-party license decision are pending owner approval.
