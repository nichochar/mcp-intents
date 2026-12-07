import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {
  PROTOCOL_SCENES,
  PROTOCOL_TOTAL_SEC,
  PROTOCOL_VOICE,
} from "../src/data/protocol-explainer-data.js";
import { VIDEO_FPS } from "../src/kit/tokens.js";

const ELEVENLABS_MODEL_ID = process.env.ELEVENLABS_MODEL_ID ?? "eleven_multilingual_v2";
const VOICE_ID = process.env.ELEVENLABS_VOICE_ID?.trim() || PROTOCOL_VOICE.id;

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

function prepareSpokenText(text: string): string {
  return text
    .replace(/\bJSON-RPC\b/g, "JSON RPC")
    .replace(/\bv1\b/g, "version one")
    .replace(/\bv2\b/g, "version two");
}

async function synthesizeScene(
  apiKey: string,
  text: string,
  maxSeconds: number,
  outWav: string,
  tmpDir: string,
): Promise<{ rawDur: number; trimmedDur: number; finalDur: number; tempo: number }> {
  const rawMp3 = path.join(tmpDir, `${path.basename(outWav, ".wav")}.mp3`);
  const trimmedWav = path.join(tmpDir, `${path.basename(outWav, ".wav")}.trim.wav`);
  const url = `https://api.elevenlabs.io/v1/text-to-speech/${VOICE_ID}?output_format=mp3_44100_192`;

  // IMPORTANT: Do NOT pass next_text across scene cuts!
  // Passing next_text makes eleven_multilingual_v2 generate an anticipatory inhale
  // at the end of the clip as if it's about to keep speaking.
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
      voice_settings: {
        stability: 0.56,
        similarity_boost: 0.78,
        style: 0.14,
        use_speaker_boost: true,
        speed: 1.1,
      },
    }),
  });

  if (!res.ok) {
    throw new Error(`ElevenLabs TTS failed (${res.status}): ${await res.text()}`);
  }

  fs.writeFileSync(rawMp3, Buffer.from(await res.arrayBuffer()));
  const rawDur = getAudioDurationSec(rawMp3);

  // Strip any leading/trailing soft breath or dead air cleanly
  execFileSync("ffmpeg", [
    "-y",
    "-v",
    "error",
    "-i",
    rawMp3,
    "-ar",
    "44100",
    "-ac",
    "2",
    "-af",
    "highpass=f=75,silenceremove=start_periods=1:start_silence=0.02:start_threshold=-42dB,areverse,silenceremove=start_periods=1:start_silence=0.03:start_threshold=-38dB,areverse",
    trimmedWav,
  ]);

  const trimmedDur = getAudioDurationSec(trimmedWav);
  const targetMax = Math.max(4, maxSeconds - 0.85);
  const tempo = trimmedDur > targetMax ? Math.min(1.18, trimmedDur / targetMax) : 1.0;
  const estFinalDur = trimmedDur / tempo;
  const fadeOutStart = Math.max(0.1, estFinalDur - 0.05);

  const filters = [
    ...(tempo > 1.01 ? [`atempo=${tempo.toFixed(3)}`] : []),
    `afade=t=in:st=0:d=0.015`,
    `afade=t=out:st=${fadeOutStart.toFixed(3)}:d=0.05`,
    "loudnorm=I=-16:TP=-1.5:LRA=8",
  ].join(",");

  execFileSync("ffmpeg", [
    "-y",
    "-v",
    "error",
    "-i",
    trimmedWav,
    "-ar",
    "44100",
    "-ac",
    "2",
    "-af",
    filters,
    outWav,
  ]);
  return { rawDur, trimmedDur, finalDur: getAudioDurationSec(outWav), tempo };
}

async function main() {
  const apiKey = process.env.ELEVENLABS_API_KEY?.trim();
  if (!apiKey) {
    throw new Error("ELEVENLABS_API_KEY is required to dub protocol-explainer.mp3");
  }

  const pkgRoot = path.resolve(import.meta.dirname, "..");
  const outDir = path.join(pkgRoot, "public/audio");
  fs.mkdirSync(outDir, { recursive: true });
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "icp-proto-audio-"));

  console.log(
    `[protocol-audio] Synthesizing ${PROTOCOL_SCENES.length} scenes (${PROTOCOL_TOTAL_SEC}s) with ${PROTOCOL_VOICE.name} (${PROTOCOL_VOICE.accent})`,
  );

  // Subtle opening chime
  const chimeWav = path.join(tmpDir, "chime.wav");
  execFileSync("ffmpeg", [
    "-y",
    "-v",
    "error",
    "-f",
    "lavfi",
    "-i",
    "sine=frequency=523.25:duration=0.25",
    "-ar",
    "44100",
    "-ac",
    "2",
    "-af",
    "afade=t=in:st=0:d=0.02,afade=t=out:st=0.05:d=0.2,volume=0.065",
    chimeWav,
  ]);

  const clipPaths: { file: string; delayMs: number }[] = [{ file: chimeWav, delayMs: 180 }];

  for (let i = 0; i < PROTOCOL_SCENES.length; i += 1) {
    const sc = PROTOCOL_SCENES[i];
    const padStartSec = i === 0 ? 0.45 : 0.35;
    const durSec = (sc.end - sc.start) / VIDEO_FPS;
    const wav = path.join(tmpDir, `scene-${sc.id}.wav`);
    const { rawDur, trimmedDur, finalDur, tempo } = await synthesizeScene(
      apiKey,
      sc.narration,
      durSec - padStartSec,
      wav,
      tmpDir,
    );
    const delayMs = Math.round((sc.start / VIDEO_FPS + padStartSec) * 1000);
    clipPaths.push({ file: wav, delayMs });
    console.log(
      `  Scene ${sc.id} (${sc.key}): raw=${rawDur.toFixed(1)}s trim=${trimmedDur.toFixed(1)}s -> ${finalDur.toFixed(1)}s / ${durSec.toFixed(0)}s (tempo=${tempo.toFixed(2)}x)`,
    );
  }

  const inputs: string[] = [
    "-f",
    "lavfi",
    "-t",
    String(PROTOCOL_TOTAL_SEC),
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
  const outMp3 = path.join(outDir, "protocol-explainer.mp3");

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
    String(PROTOCOL_TOTAL_SEC),
    "-c:a",
    "libmp3lame",
    "-b:a",
    "192k",
    outMp3,
  ]);

  const dur = getAudioDurationSec(outMp3);
  console.log(`✓ Generated public/audio/protocol-explainer.mp3 (${dur.toFixed(2)}s)`);
  fs.rmSync(tmpDir, { recursive: true, force: true });
}

main().catch((err) => {
  console.error("[protocol-audio] Failed:", err);
  process.exit(1);
});
