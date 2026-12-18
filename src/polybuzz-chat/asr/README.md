# Local speech recognition dependencies

Frame processes audio locally. These pinned public artifacts are only fetched from Frame when the speech-recognition feature is used. No audio is sent to any dependency provider.

- Transformers.js `@huggingface/transformers@3.8.1`: the distributed `dist/transformers.min.js` and the two matching ONNX Runtime JSEP assets from [the npm distribution](https://www.npmjs.com/package/@huggingface/transformers/v/3.8.1). The corresponding ONNX Runtime Web dependency is `1.22.0-dev.20250409-89f8206ba4`. See the included Apache-2.0 and MIT licenses and ONNX Runtime third-party notices.
- `Xenova/whisper-tiny` at [5332fcc35e32a33b86612b9a57a89be7906102b1](https://huggingface.co/Xenova/whisper-tiny/tree/5332fcc35e32a33b86612b9a57a89be7906102b1), Apache-2.0, converted from [OpenAI Whisper](https://github.com/openai/whisper), MIT. The encoder and merged decoder were verified against the SHA-256 digests published on the original model's file pages. The decoder is split at 16 MiB to respect the static hosting limit; concatenating `part0` then `part1` gives the unmodified decoder:
  `6c0c125986b007d2e3734bec84c18bda0152071b90b87fadac6d7764499927a0`.
- `shasum -a 256 -c SHA256SUMS` checks every runtime/model asset stored here.
