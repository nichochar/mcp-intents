import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { SCENARIO_STORYBOARDS } from "../src/data/scenarios-data.js";

async function main() {
  const pkgRoot = path.resolve(import.meta.dirname, "..");
  const outDir = path.resolve(pkgRoot, "../../docs/videos");
  fs.mkdirSync(outDir, { recursive: true });

  const filterIds = process.argv.slice(2);
  const targets =
    filterIds.length > 0
      ? SCENARIO_STORYBOARDS.filter(
          (s) => filterIds.includes(s.id) || filterIds.includes(s.slug),
        )
      : SCENARIO_STORYBOARDS;

  const totalStart = Date.now();
  for (const sc of targets) {
    const outMp4 = path.join(outDir, `${sc.slug}.mp4`);
    const start = Date.now();
    console.log(`\n▶ Rendering ${sc.slug} (1:26 / 2,580 frames @ 30fps, Voice: ${sc.voice.name}) -> ${outMp4}`);
    execFileSync(
      "pnpm",
      [
        "exec",
        "remotion",
        "render",
        "src/index.ts",
        sc.slug,
        outMp4,
        "--codec",
        "h264",
        "--x264-preset",
        "veryfast",
        "--crf",
        "22",
        "--concurrency",
        "12",
      ],
      {
        cwd: pkgRoot,
        stdio: "inherit",
      },
    );
    const elapsedSec = ((Date.now() - start) / 1000).toFixed(1);
    const sizeMb = (fs.statSync(outMp4).size / (1024 * 1024)).toFixed(2);
    console.log(`✓ Finished ${sc.slug}.mp4 (${sizeMb} MB in ${elapsedSec}s)`);
  }

  const totalSec = ((Date.now() - totalStart) / 1000).toFixed(1);
  console.log(`\nAll ${targets.length} videos rendered in ${totalSec}s -> ${outDir}`);
}

main().catch((err) => {
  console.error("[render-all] Failed:", err);
  process.exit(1);
});
