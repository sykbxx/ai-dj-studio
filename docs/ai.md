# Assistant, inference and privacy

## What runs here

The command planner normalizes whitespace, checks complete phrases against anchored patterns and extracts a deck, parameter, amount and required unit. It validates values against the selected clip before returning a candidate list. A crossfade is the one explicit two-deck operation. Commands never infer a missing target from prior conversation. A preview uses temporary clip values and the same audio graph as playback.

Example regression case — after setting B volume to 30%, requesting A bass at 3 dB must change only the A low shelf. A request expressed in percent for bass must fail. Both paths are covered by automated tests.

There is no generative AI, trained model, mock inference response, stored separation example or automatic discovery of other services in this release. Both instrumentals and the optional test fixtures are generated locally by fixed synthesis code. No model training is claimed.

## Model review · December 27, 2026

| Candidate | Evidence | Decision |
| --- | --- | --- |
| Two-stem separation | [Spleeter source](https://github.com/deezer/spleeter) lists MIT. The [specific ONNX conversion](https://huggingface.co/csukuangfj/sherpa-onnx-spleeter-2stems) has no model card establishing conversion and weight permissions. | Excluded. Obtain documented weight and conversion rights. |
| English speech recognition | [Xenova Whisper Tiny English](https://huggingface.co/Xenova/whisper-tiny.en) declares Apache-2.0. | Excluded. Exact artifacts, notices, inference quality and data flow still need verification. |
| Conversational translation | No language model or server is selected. Terms depend on the chosen weights and runtime. | Excluded. No loopback discovery. |

The model review used metadata and repository documentation only. No weights were downloaded or tested. Source code licenses alone do not establish permissions for individual model files.

## Conditions for a future opt-in experiment

1. Record the exact model revision, file list, licenses, attribution, hashes and runtime dependencies. Resolve any missing evidence.
2. Test real inference on cleared material, including poor matches, cancellation, memory pressure and failure recovery.
3. Inspect network activity, cache lifetime and removal. Verify audio, text and filenames stay within the declared boundary.
4. Obtain approval, show model size and origin, require explicit opt-in and keep the editor usable when declined. Label live inference and any future stored examples separately.

## Current privacy boundary

Only the user-selected file is read. Its name appears in the interface during the session. There is no persistent project database, analytics client, service worker, microphone code, third-party embed or upload endpoint. A static host could still log asset requests. An exported WAV is a local file under the user's control.
