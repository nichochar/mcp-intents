# Remotion & ElevenLabs Audio Recipe

Reference settings proven in `packages/videos`.

## Verified ElevenLabs Voices (`eleven_multilingual_v2`)

| Voice | ElevenLabs Voice ID | Character |
| :--- | :--- | :--- |
| **Eric** | `cjVigY5qzO86Huf0OWal` | Smooth, trustworthy US Male (great for architecture & flagship explainers) |
| **Matilda** | `XrExE9yKIg1WjnnlVkGX` | Crisp, knowledgeable US Female (educational, clear cadence) |
| **George** | `JBFqnCBsd6RMkjVDRZzb` | Warm, captivating UK Male storyteller |
| **Alice** | `Xb7hH8MSUJpSbSDYk0k2` | Clear, engaging UK Female educator |

### Synthesis Parameters
- Endpoint: `POST https://api.elevenlabs.io/v1/text-to-speech/${voiceId}?output_format=mp3_44100_192`
- Model: `eleven_multilingual_v2`
- Voice settings:
  ```json
  {
    "stability": 0.54,
    "similarity_boost": 0.78,
    "style": 0.16,
    "use_speaker_boost": true,
    "speed": 1.05
  }
  ```
- **Do NOT pass `next_text` across scene boundaries!** Passing `next_text` to `eleven_multilingual_v2` causes an audible anticipatory inhale at the end of a scene right before silence. Synthesize each scene cleanly on its own, trim tail breaths with `silenceremove=start_periods=1:start_silence=0.02:start_threshold=-42dB,areverse,silenceremove=start_periods=1:start_silence=0.03:start_threshold=-38dB,areverse`, and add a 50ms tail `afade=t=out` before `loudnorm=I=-16:TP=-1.5:LRA=8`.
- Mix clips onto an exact-duration stereo silent bed (`anullsrc=r=44100:cl=stereo`, `-t <totalSeconds>`) with `adelay` + `amix=inputs=N:duration=first:normalize=0,alimiter=limit=0.95`.
- Never log, echo, or commit `ELEVENLABS_API_KEY`. When needed, request it via `request_secret` (`delivery: "file"`) and inject inline (`ELEVENLABS_API_KEY="$(cat <path>)" ...`).

## Fast Remotion Render & Verification Commands

```bash
# 1. Typecheck video package
pnpm --filter @icp/videos typecheck

# 2. Render QA still (uses fast chrome-headless-shell automatically)
cd packages/videos && pnpm exec remotion still src/index.ts <composition-id> /tmp/qa.png --frame=120

# 3. Render full MP4 (~160-180 fps on Apple Silicon)
cd packages/videos && pnpm exec remotion render src/index.ts <composition-id> ../../docs/videos/<file>.mp4 \
  --codec h264 --x264-preset veryfast --crf 22 --concurrency 12

# 4. Verify rendered MP4 stream codecs, dimensions, fps, and duration
ffprobe -v error -show_entries format=duration,size \
  -show_entries stream=codec_name,width,height,r_frame_rate \
  -of compact=p=0:nk=1 docs/videos/<file>.mp4
```

## Webpack ESM Config Note

Because `packages/videos` uses `"type": "module"` with `.js` import extensions in TypeScript files, `packages/videos/remotion.config.ts` overrides Webpack with:
```ts
resolve.extensionAlias = { ".js": [".ts", ".tsx", ".js"] };
```
And `roughjs` is imported as:
```ts
import { RoughGenerator } from "roughjs/bin/generator.js";
const generator = new RoughGenerator();
```
