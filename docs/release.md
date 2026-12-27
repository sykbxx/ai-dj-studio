# Release review and roadmap

## Static candidate

The production output is the contents of dist after npm run build. Vite uses /ai-dj-studio/ for the GitHub Pages project site. After approval, use a repository named ai-dj-studio and publish only the contents of dist as the Pages artifact. Check https://OWNER.github.io/ai-dj-studio/ with the actual account name. The page has no server routes or client-side path router. Keep assets and THIRD_PARTY_NOTICES.md alongside index.html. Preview over HTTP. Opening index.html directly from disk can block module loading.

A public repository on GitHub Free can serve a portfolio demonstration through [GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits), subject to its usage limits. The demo needs no paid API, database or compute service. No deployment workflow, remote or hosting account was configured.

## Before public release

- Confirm ownership and select first-party licensing terms. Retain all dependency notices.
- Recheck the exact file manifest, new commit identity and screenshots. Exclude generated build folders, machine settings, visitor files and secrets.
- Rerun lint, tests and production build. Compare generated dependency notices to the checked-in copy.
- Check keyboard and touch workflows and listen to the mix on a physical device. Test Firefox and Safari.
- Review the final static artifact and hosting terms. Obtain explicit approval before publishing or deploying.

## Limits and priorities

1. This session-only studio holds decoded audio in memory. Imports are limited to 60 MB and 15 minutes per file. Decoding may exceed memory limits on smaller devices. Export is limited to 15 minutes. Next steps include memory estimates and longer stress tests.
2. Two lanes support multiple clips. There is no automatic beat synchronization, pitch preservation, full stereo waveform or loudness meter. Investigate pitch-preserving rate changes and metering after testing the core editor.
3. Rules support the documented English templates only. Extend the grammar with unit tests for every additional intent and retain preview before apply.
4. Local project persistence, broader audio analysis and optional models are future work. Follow the [model gate](ai.md) before integrating any downloads. Microphone and streaming integrations are outside this public edition.
5. Preserve the documented provenance of both original scores. Keep imported recordings and browser downloads outside the release.
