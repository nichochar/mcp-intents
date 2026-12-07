import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { ACTS, VIDEO_DURATION_FRAMES, VIDEO_FPS } from "../src/kit/tokens.js";
import { SCENARIO_STORYBOARDS } from "../src/data/scenarios-data.js";

const MACOS_VOICE = process.env.ICP_TTS_VOICE ?? "Daniel";
const MACOS_RATE = 185;
const OVERRIDE_VOICE_ID = process.env.ELEVENLABS_VOICE_ID?.trim() || undefined;
const ELEVENLABS_MODEL_ID = process.env.ELEVENLABS_MODEL_ID ?? "eleven_multilingual_v2";
const TOTAL_SEC = Math.round(VIDEO_DURATION_FRAMES / VIDEO_FPS); // 86s

function getAudioDurationSec(filePath: string): number {
  const out = execFileSync(
    "ffprobe",
    [
      "-v",
      "error",
      "-show_entries",
      "format=duration",
      "-of",
      "default=noprint_wrappers=1:nokey=1",
      filePath,
    ],
    { encoding: "utf8" },
  ).trim();
  return parseFloat(out);
}

/**
 * Light spoken-pronunciation polish while keeping captions verbatim.
 */
function prepareSpokenText(text: string): string {
  return text
    .replace(/\brm-sso\b/gi, "the SAML SSO item")
    .replace(/\brm sso\b/gi, "the SAML SSO item")
    .replace(/\bconf-001\b/gi, "conflict zero-zero-one")
    .replace(/\bADR-007\b/gi, "ADR seven")
    .replace(/\benterprise v2\b/gi, "enterprise v-two")
    .replace(/\bv1\b/g, "version one")
    .replace(/\bv2\b/g, "version two")
    .replace(/\bv3\b/g, "version three");
}

async function synthesizeWithElevenLabs(
  apiKey: string,
  voiceId: string,
  text: string,
  outMp3: string,
  context: { previousText?: string; nextText?: string },
): Promise<void> {
  const url = `https://api.elevenlabs.io/v1/text-to-speech/${voiceId}?output_format=mp3_44100_192`;
  const res = await fetch(url, {
    method: "POST",
    headers: {
      "xi-api-key": apiKey,
      "Content-Type": "application/json",
      Accept: "audio/mpeg",
    },
    body: JSON.stringify({
      text: prepareSpokenText(text),
      model_id: ELEVENLABS_MODEL_ID,
      previous_text: context.previousText ? prepareSpokenText(context.previousText) : undefined,
      next_text: context.nextText ? prepareSpokenText(context.nextText) : undefined,
      voice_settings: {
        stability: 0.54,
        similarity_boost: 0.78,
        style: 0.16,
        use_speaker_boost: true,
        speed: 1.05,
      },
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`ElevenLabs TTS failed (${res.status}): ${errText}`);
  }

  const buf = Buffer.from(await res.arrayBuffer());
  fs.writeFileSync(outMp3, buf);
}

async function synthesizeActClip(
  text: string,
  maxSeconds: number,
  outWav: string,
  tmpDir: string,
  opts: { apiKey?: string; voiceId: string; previousText?: string; nextText?: string },
): Promise<{ rawDur: number; finalDur: number; tempo: number }> {
  let rawPath: string;
  if (opts.apiKey) {
    rawPath = path.join(tmpDir, `${path.basename(outWav, ".wav")}.mp3`);
    await synthesizeWithElevenLabs(opts.apiKey, opts.voiceId, text, rawPath, {
      previousText: opts.previousText,
      nextText: opts.nextText,
    });
  } else {
    rawPath = path.join(tmpDir, `${path.basename(outWav, ".wav")}.aiff`);
    execFileSync("say", ["-v", MACOS_VOICE, "-r", String(MACOS_RATE), "-o", rawPath, text]);
  }

  const rawDur = getAudioDurationSec(rawPath);
  const targetMax = Math.max(3.5, maxSeconds - 0.75);
  const tempo = rawDur > targetMax ? Math.min(1.24, rawDur / targetMax) : 1.0;

  const filters = [
    ...(tempo > 1.01 ? [`atempo=${tempo.toFixed(3)}`] : []),
    "highpass=f=75",
    "loudnorm=I=-16:TP=-1.5:LRA=8",
  ].join(",");

  execFileSync("ffmpeg", [
    "-y",
    "-v",
    "error",
    "-i",
    rawPath,
    "-ar",
    "44100",
    "-ac",
    "2",
    "-af",
    filters,
    outWav,
  ]);
  return { rawDur, finalDur: getAudioDurationSec(outWav), tempo };
}

function generateSfxClips(tmpDir: string): {
  chimeIn: string;
  crudAlert: string;
  icpResolve: string;
} {
  const chimeIn = path.join(tmpDir, "sfx-open.wav");
  const crudAlert = path.join(tmpDir, "sfx-alert.wav");
  const icpResolve = path.join(tmpDir, "sfx-resolve.wav");

  execFileSync("ffmpeg", [
    "-y",
    "-v",
    "error",
    "-f",
    "lavfi",
    "-i",
    "sine=frequency=523.25:duration=0.24",
    "-ar",
    "44100",
    "-ac",
    "2",
    "-af",
    "afade=t=in:st=0:d=0.02,afade=t=out:st=0.05:d=0.19,volume=0.07",
    chimeIn,
  ]);

  execFileSync("ffmpeg", [
    "-y",
    "-v",
    "error",
    "-f",
    "lavfi",
    "-i",
    "sine=frequency=220:duration=0.22",
    "-ar",
    "44100",
    "-ac",
    "2",
    "-af",
    "afade=t=in:st=0:d=0.02,afade=t=out:st=0.05:d=0.17,volume=0.08",
    crudAlert,
  ]);

  execFileSync("ffmpeg", [
    "-y",
    "-v",
    "error",
    "-f",
    "lavfi",
    "-i",
    "sine=frequency=659.25:duration=0.32",
    "-f",
    "lavfi",
    "-i",
    "sine=frequency=830.61:duration=0.32",
    "-filter_complex",
    "[0:a]afade=t=in:st=0:d=0.015,afade=t=out:st=0.07:d=0.25,volume=0.065[a0];[1:a]adelay=65|65,afade=t=in:st=0.065:d=0.015,afade=t=out:st=0.12:d=0.25,volume=0.055[a1];[a0][a1]amix=inputs=2:normalize=0",
    "-ar",
    "44100",
    "-ac",
    "2",
    icpResolve,
  ]);

  return { chimeIn, crudAlert, icpResolve };
}

function remuxVideoWithAudio(videoPath: string, audioPath: string): void {
  const tmpOut = `${videoPath}.remux.mp4`;
  execFileSync("ffmpeg", [
    "-y",
    "-v",
    "error",
    "-i",
    videoPath,
    "-i",
    audioPath,
    "-map",
    "0:v:0",
    "-map",
    "1:a:0",
    "-c:v",
    "copy",
    "-c:a",
    "aac",
    "-b:a",
    "192k",
    "-movflags",
    "+faststart",
    "-shortest",
    tmpOut,
  ]);
  fs.renameSync(tmpOut, videoPath);
}

async function main() {
  const args = process.argv.slice(2);
  const shouldRemux = args.includes("--remux");
  const filterIds = args.filter((a) => !a.startsWith("--"));

  const apiKey = process.env.ELEVENLABS_API_KEY?.trim() || undefined;
  console.log(
    apiKey
      ? `[audio] Using ElevenLabs TTS (${ELEVENLABS_MODEL_ID}, ${TOTAL_SEC}s tracks, rotating 4 voices)`
      : `[audio] No ELEVENLABS_API_KEY set — falling back to macOS say (${MACOS_VOICE})`,
  );

  const pkgRoot = path.resolve(import.meta.dirname, "..");
  const outDir = path.join(pkgRoot, "public/audio");
  const videosDir = path.resolve(pkgRoot, "../../docs/videos");
  fs.mkdirSync(outDir, { recursive: true });
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "icp-audio-"));
  const sfx = generateSfxClips(tmpDir);

  const targets =
    filterIds.length > 0
      ? SCENARIO_STORYBOARDS.filter(
          (s) => filterIds.includes(s.id) || filterIds.includes(s.slug),
        )
      : SCENARIO_STORYBOARDS;

  for (const sc of targets) {
    const voiceId = OVERRIDE_VOICE_ID ?? sc.voice.id;
    console.log(`▶ ${sc.id} (${sc.title}) — Voice: ${sc.voice.name} (${sc.voice.accent})`);

    const actsText = [
      { act: ACTS[0], text: sc.narration.act1Setup, padStartSec: 0.35 },
      { act: ACTS[1], text: sc.narration.act2Mcp, padStartSec: 0.35 },
      { act: ACTS[2], text: sc.narration.act3Diagnosis, padStartSec: 0.3 },
      { act: ACTS[3], text: sc.narration.act4Icp, padStartSec: 0.35 },
      { act: ACTS[4], text: sc.narration.act5Proof, padStartSec: 0.3 },
    ];

    const clipPaths: { file: string; delayMs: number }[] = [];
    for (let i = 0; i < actsText.length; i += 1) {
      const { act, text, padStartSec } = actsText[i];
      const actDurSec = (act.end - act.start) / VIDEO_FPS;
      const wav = path.join(tmpDir, `${sc.id}-act${i + 1}.wav`);
      const { rawDur, finalDur, tempo } = await synthesizeActClip(
        text,
        actDurSec - padStartSec,
        wav,
        tmpDir,
        {
          apiKey,
          voiceId,
          previousText: i > 0 ? actsText[i - 1].text : undefined,
          nextText: i < actsText.length - 1 ? actsText[i + 1].text : undefined,
        },
      );
      const startMs = Math.round((act.start / VIDEO_FPS + padStartSec) * 1000);
      clipPaths.push({ file: wav, delayMs: startMs });
      console.log(
        `  [${sc.id}] Act ${i + 1} (${act.key}): raw=${rawDur.toFixed(1)}s -> ${finalDur.toFixed(1)}s / ${actDurSec.toFixed(0)}s (tempo=${tempo.toFixed(2)}x)`,
      );
    }

    // Subtle SFX cues aligned to 86s animation beats
    clipPaths.push({ file: sfx.chimeIn, delayMs: 180 });
    if (sc.mcpScore < 100) {
      clipPaths.push({
        file: sfx.crudAlert,
        delayMs: Math.round(((ACTS[1].start + 310) / VIDEO_FPS) * 1000),
      });
    }
    const hasFollowup = sc.icpArrows.some((a) => a.isFollowup);
    clipPaths.push({
      file: sfx.icpResolve,
      delayMs: Math.round(((ACTS[3].start + (hasFollowup ? 430 : 285)) / VIDEO_FPS) * 1000),
    });

    const inputs: string[] = [
      "-f",
      "lavfi",
      "-t",
      String(TOTAL_SEC),
      "-i",
      "anullsrc=r=44100:cl=stereo",
    ];
    const filterParts: string[] = [];
    const mixLabels: string[] = ["[0:a]"];

    clipPaths.forEach((c, idx) => {
      inputs.push("-i", c.file);
      const inIdx = idx + 1;
      filterParts.push(`[${inIdx}:a]adelay=${c.delayMs}|${c.delayMs}[s${inIdx}]`);
      mixLabels.push(`[s${inIdx}]`);
    });

    const filterComplex = `${filterParts.join(";")};${mixLabels.join("")}amix=inputs=${mixLabels.length}:duration=first:normalize=0,alimiter=limit=0.95[out]`;
    const outMp3 = path.join(outDir, `${sc.id}.mp3`);

    execFileSync("ffmpeg", [
      "-y",
      "-v",
      "error",
      ...inputs,
      "-filter_complex",
      filterComplex,
      "-map",
      "[out]",
      "-t",
      String(TOTAL_SEC),
      "-c:a",
      "libmp3lame",
      "-b:a",
      "192k",
      outMp3,
    ]);

    const dur = getAudioDurationSec(outMp3);
    console.log(`✓ Generated public/audio/${sc.id}.mp3 (${dur.toFixed(2)}s)\n`);

    if (shouldRemux) {
      const mp4Path = path.join(videosDir, `${sc.slug}.mp4`);
      if (fs.existsSync(mp4Path)) {
        remuxVideoWithAudio(mp4Path, outMp3);
        console.log(`✓ Remuxed docs/videos/${sc.slug}.mp4`);
      }
    }
  }

  fs.rmSync(tmpDir, { recursive: true, force: true });
}

main().catch((err) => {
  console.error("[audio] Failed:", err);
  process.exit(1);
});
