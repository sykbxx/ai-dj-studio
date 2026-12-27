# Assets and dependency licenses

## Original music · December 27, 2026

The project owner requested two original tracks for redistribution in this portfolio. Both scores and synthesis algorithms were composed in code with Codex assistance for this edition. The reproducible source is [music.ts](../src/music.ts). Its SHA-256 is 2433db1d3672262ef781430f9401d92d8373206a123d243945f28f678ad61c03.

- **Indigo Tide** combines a low syncopated bass, four-on-the-floor swept oscillator, sustained chords and a left-panned electric-key phrase.
- **Glass Orbit** uses an offbeat bass, short chord stabs, lighter drums and a separate high plucked phrase with delayed replies.

Each eight-bar score runs for 16 seconds in 4/4 at 120 BPM, rendered in stereo at 44,100 Hz. Notes, envelopes, panning and seeded percussion are implemented in source. No sampled recordings, reference tracks, third-party scores, vocals, external audio services or sound libraries were used. The two buffers can be recreated by resetting the app.

**Redistribution scope.** The owner can distribute the original synthesis code and resulting demo audio with this project, subject to applicable terms. [OpenAI terms, Content](https://openai.com/policies/terms-of-use/) describe allocation of output rights between OpenAI and the user and the limits of uniqueness. No third-party recording permission is required by the identified input chain. This record does not guarantee uniqueness, establish exclusive copyright or issue an independent sample-pack license to others. Public release still requires owner approval.

## First-party material

| Asset | Provenance |
| --- | --- |
| Deep Pulse | New 16-second test signal produced by the fixtures function in src/audio.ts. Decaying frequency sweeps and seeded low-pass noise at half-second intervals. |
| Silver Static | New 16-second test signal produced by the same function. Seeded high-frequency noise bursts and a fixed 324 Hz test tone at quarter-second intervals. |
| Graphics | Inline SVG line icons, CSS logo and Canvas plots created for this interface. System fonts only. |
| Screenshots | Local browser captures from tests/browser.mjs using only generated project audio. |
| Editor and encoder | Adapted from reviewed first-party editor concepts and WAV code with new UI, test signals, command rules and tests. No previous history, recorded audio or development notes included. |

Both signals are deterministic mono buffers at 22,050 Hz. They are generated in memory without recordings, sample packs, external music or model output. No files imported by a visitor belong in the repository. No standalone first-party redistribution license has been granted in this edition. Choose any additional downstream reuse permissions separately.

## Third-party software

The lockfile records 188 package entries excluding the project itself, including platform alternatives. All resolve from registry.npmjs.org with integrity metadata. The only production packages are React 19.3.1, React DOM 19.3.1 and Scheduler 0.28.0, each MIT. Preserve [the bundled notices](../THIRD_PARTY_NOTICES.md). Vite regenerates a copy in the production output at build time.

Development tooling includes Vite, the React plugin, TypeScript, ESLint and plugins, Prettier and Playwright Core. Lockfile license identifiers observed across the dependency graph include MIT, Apache-2.0, ISC, BSD-2-Clause, BSD-3-Clause, BlueOak-1.0.0, MPL-2.0 and CC-BY-4.0. Lightning CSS and its platform packages carry MPL-2.0. The caniuse-lite data package carries CC-BY-4.0. These are development dependencies. Do not distribute node_modules as part of the demo. Browser installations are external test prerequisites.

This inventory reviews package metadata and generated production notices. Recheck changes to the lockfile, bundled assets and licenses before release. See the [separate model review](ai.md).
