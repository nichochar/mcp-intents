---
name: sketch-explainer-video
description: >-
  Creates concise, hand-drawn crayon/Excalidraw-style technical explainer videos
  (with Remotion, roughjs, handwritten typography, and ElevenLabs narration) and
  clean anti-AI-smell companion web pages. Use whenever the user asks to create,
  redesign, or iterate on an explainer video, protocol walkthrough, or companion
  demo page in this repository.
---

# Sketch Explainer Video Skill

Produce concise, concept-first hand-drawn explainer videos that look like an authentic Excalidraw / tldraw whiteboard—never dense slide decks or cluttered SaaS mockups—and pair them with quiet, editorial companion pages free of AI-template box clutter.

---

## 1. Visual & Narrative Principles (Non-Negotiable)

1. **One visual concept on screen at a time; let the voice tell the story.**
   - Keep text on screen radically minimal: short labels, big numbers, simple arrows, and visual state changes.
   - **Never put walls of text in a video** (no two-column takeaway essays, no dense bullet lists, no raw JSON terminal dumps). If written nuance or caveats belong on a companion page, leave them on the page and cut the text-only slide from the video.
2. **Brisk, conversational tempo.**
   - Target natural narration pacing (~165–180 wpm, `1.00x–1.10x` speed, never chipmunked).
   - Budget **~2.7–2.9 words per second** inside each scene, leaving **1–2 seconds** of breathing room before scene cuts and a **1.5–2.5 second** calm visual hold at the end so nothing ever clips.
   - Respect explicit time limits (e.g. `1:26` for scenario comparisons, `<= 3:00` for protocol deep dives).
3. **Plain, universal framing (zero insider jargon or weird personas).**
   - Use instantly intuitive contrast terms: **`Standard MCP`** instead of jargon like `CRUD MCP`.
   - Attribute mistakes to **system/model reality** (e.g., *"a cheap, fast model like a small Llama or DeepSeek"*), never to human stereotypes (e.g., *"an intern"*).
4. **Crayon / Excalidraw / tldraw aesthetic.**
   - Warm dot-grid sketchbook ground (`#FBF9F4`), soft charcoal ink (`#22201E`), selective crayon fills (`hachure` / pastel highlights), and real open-source handwritten fonts (`Virgil`, `CaveatBold`, `PatrickHand`) from `packages/videos/public/fonts/`.
   - When depicting a real product (e.g., Notion), keep its unmistakable silhouette (sidebar page tree, breadcrumb, revision badge) rendered inside the hand-drawn frame.
5. **Zero HUD chrome noise.**
   - **Never include a top-right "living legend" / slide-progress bar** (`Setup · MCP · Why · ICP...`). It adds constant visual noise.
   - Hide even a minimal top-left scenario/video title during the opening centered title card.
6. **Companion HTML pages: zero single-border AI-smell boxes.**
   - Never wrap sections in outer bordered `.panel` cards, bordered stat boxes at the bottom, nested gray `.arm-box` cards, or colored top-border accent cards.
   - Never use tiny `11px` uppercase numbered section labels (`1. WHAT HAPPENED (THE SCENARIO)`).
   - Use generous whitespace, thin horizontal hairlines, readable sentence-case headings (`20px+`), open tables, and crisp tactile buttons.

---

## 2. Reusable Kit & Architecture (`packages/videos`)

Reuse the existing hand-drawn kit in `packages/videos/src/kit/`:
- [tokens.ts](../../../packages/videos/src/kit/tokens.ts) — Sketchbook paper, charcoal ink, crayon stroke/fill pairs, and font families (`Virgil`, `CaveatBold`).
- [sketch.tsx](../../../packages/videos/src/kit/sketch.tsx) — `SketchFonts`, `SketchBox`, `SketchArrow`, `CrayonHighlight`, `SketchUnderline`, `SketchCircle`, `SketchBar`, `SketchShield`, `SketchMark`, `SketchHeader`, `SketchCaption`.
- [SketchNotionWindow.tsx](../../../packages/videos/src/kit/SketchNotionWindow.tsx) — Hand-drawn Notion workspace component.

### Critical Layout & Component Rules
- **Unbroken hand-drawn borders**: `SketchBox` renders its fill SVG at `zIndex: 0`, children at `zIndex: 1`, and stroke SVG at `zIndex: 2` (`pointerEvents: "none"`) so opaque child backgrounds never erase outer hand-drawn lines.
- **Rules of Hooks**: Always call `useMemo` before any early `if (drawProgress <= 0.01) return null;` return.
- **Arrow label clearance**: Pass `labelOffsetY` (negative for upward curves, positive for downward curves) and `compact` for tighter gaps so label pills never sit on top of arrow shafts or touch adjacent boxes.
- **Zero raw `rough.generator()` under `NodeNext`**: Import `RoughGenerator` directly from `"roughjs/bin/generator.js"` and instantiate `new RoughGenerator()`.

---

## 3. Production Workflow (Step-by-Step)

See [remotion-and-audio-recipe.md](./references/remotion-and-audio-recipe.md) for exact ElevenLabs API parameters, voice IDs, `ffmpeg` loudness/mixing flags, and fast Remotion rendering flags.

1. **Outline scenes & exact time budget first.**
   - Assign each scene ONE core diagram/visual and a word budget (`(sceneSeconds - 1.5) * 2.8` words).
   - Verify no scene is a text wall and no top-right progress legend exists.
2. **Build the Remotion composition & register it in `packages/videos/src/Root.tsx`.**
   - Run `pnpm --filter @icp/videos typecheck` to confirm zero TypeScript issues.
3. **Synthesize studio voiceover with ElevenLabs (never macOS `say` for reviewable videos).**
   - Pass `previous_text` and `next_text` across adjacent scenes for natural prosody, normalize with `loudnorm=I=-16:TP=-1.5:LRA=8`, and inspect every scene's raw vs. final duration.
   - If any scene's tempo exceeds `1.15x` or approaches the next scene's start, trim 4–8 words from that scene's copy and re-dub just that scene/track before rendering.
   - For multi-video series, rotate verified voices (`Eric`, `Matilda`, `George`, `Alice`); for a standalone deep dive, keep one consistent voice.
4. **Visual QA stills BEFORE full MP4 render (mandatory).**
   - Render 1 PNG still per scene using `pnpm --filter @icp/videos exec remotion still src/index.ts <composition-id> <out.png> --frame=<n>` into a scratch directory.
   - Open **every single still** with `read_file` and check:
     - Handwritten fonts (`Virgil` / `CaveatBold`) actually loaded.
     - Zero text overlaps, zero arrow pills colliding with shafts/boxes, zero clipped edges, unbroken hand-drawn outer borders, no top-right legend.
   - Fix any visual flaw and re-verify the touched still(s) before full render.
5. **Render fast with Remotion's native `chrome-headless-shell`.**
   - **Never pass `--browser-executable` pointing to desktop Chrome on macOS** (WindowServer throttles it to ~9 fps). Omit `--browser-executable` so Remotion uses `chrome-headless-shell` (~160–180 fps).
   - Recommended flags: `--codec h264 --x264-preset veryfast --crf 22 --concurrency 12`.
6. **Final verification (mandatory).**
   - Run `ffprobe` on every rendered MP4 to verify `h264`, `1280×720`, `30fps`, `aac`, and exact target duration.
   - Run `pnpm --filter @icp/videos typecheck` (or full repo `pnpm build && pnpm typecheck && pnpm test`).
