# ts_openai_txt_aud_vis

TypeScript port of the Python utilities that exercise the OpenAI REST API for text, audio, and vision scenarios.
This typescript utility is used to test knowledge graph generation feature of AI Recruiter 2.0.

## Structure
- `src/openaiBase.ts` – shared HTTP helpers that resolve the API key, configure fetch calls, and expose JSON/multipart/binary POST helpers.
- `src/openaiText.ts` – text generation client that wraps `/v1/responses`.
- `src/openaiAudio.ts` – transcription and text-to-speech helpers for `/v1/audio/transcriptions` and `/v1/audio/speech`.
- `src/openaiVision.ts` – image generation client with base64 decoding support for `/v1/images/generations`.
- `src/cli.ts` – CLI entry point providing the same `--mode` (`text | vision | audio`) switches as the Python `openai-httpx-v2.py` script.

## Setup
```
npm install
npm run build
```

Store your OpenAI API key in one of the following locations (highest priority first):
1. `--apiKey` option when instantiating a client (programmatic use).
2. `OPENAI_API_KEY` environment variable.
3. `OPENAI_API_KEY_PATH` environment variable.
4. File at `/Users/satishkumar/openai.key`.

## CLI usage
After building, run the CLI from the project root:
```
node dist/cli.js --mode text --model gpt-4o --prompt "Summarise the repository layout"
```
The flags mirror the Python CLI:
- Text mode requires `--prompt` (optional `--model`).
- Vision mode accepts `--prompt`, `--model`, `--size`, `--response-format`, and `--output-path`.
- Audio mode supports transcription with `--audio-path` or speech synthesis with `--text`, `--voice`, `--audio-format`, and optional `--output-path` (defaults to `speech_output.<format>`).

Generated JSON image responses are saved as `response_<timestamp>.json` alongside the CLI output to match the Python helper behaviour.
