/**
 * Measured product-film cubic-bezier curves inspired by Benji Taylor's Stageshow kit.
 * Deterministic per-frame evaluation for Remotion rendering.
 */
export type Bezier = readonly [number, number, number, number];

export const EASE = {
  /** Moves inside a shot (pan, long cursor trip, value bars): peak ~40%, long soft tail. */
  house: [0.65, 0, 0.1, 1],
  /** Outgoing half into a transition cut. */
  through: [0.8, 0, 0.1, 1],
  /** Incoming arrival after a cut: enters with momentum, settles gently without bounce. */
  settle: [0.05, 0.85, 0.3, 1],
  /** Cursor entering from off-frame. */
  enter: [0.1, 0.8, 0.3, 0.95],
  /** Purposeful camera push-in / pull-out. */
  camera: [0.45, 0, 0.1, 1],
  /** Quick crisp UI feedback (click press, chip swap). */
  snap: [0.2, 0.9, 0.25, 1],
} as const satisfies Record<string, Bezier>;

export type EaseName = keyof typeof EASE;

export function bezier(e: EaseName | Bezier): (t: number) => number {
  const [x1, y1, x2, y2] = typeof e === "string" ? EASE[e] : e;
  const cx = 3 * x1;
  const bx = 3 * (x2 - x1) - cx;
  const ax = 1 - cx - bx;
  const cy = 3 * y1;
  const by = 3 * (y2 - y1) - cy;
  const ay = 1 - cy - by;
  const x = (u: number) => ((ax * u + bx) * u + cx) * u;
  const dx = (u: number) => (3 * ax * u + 2 * bx) * u + cx;

  return (t: number) => {
    if (t <= 0) return 0;
    if (t >= 1) return 1;
    let u = t;
    for (let i = 0; i < 8; i += 1) {
      const d = dx(u);
      if (Math.abs(d) < 1e-6) break;
      const next = u - (x(u) - t) / d;
      if (next < 0 || next > 1) break;
      u = next;
    }
    if (Math.abs(x(u) - t) > 1e-6) {
      let lo = 0;
      let hi = 1;
      for (let i = 0; i < 40; i += 1) {
        u = (lo + hi) / 2;
        if (x(u) < t) lo = u;
        else hi = u;
      }
    }
    return ((ay * u + by) * u + cy) * u;
  };
}

export function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

export function progress(
  frame: number,
  startFrame: number,
  durationFrames: number,
  easeName: EaseName | Bezier = "settle",
): number {
  if (durationFrames <= 0) return frame >= startFrame ? 1 : 0;
  const raw = clamp01((frame - startFrame) / durationFrames);
  return bezier(easeName)(raw);
}

export function tween(
  frame: number,
  startFrame: number,
  durationFrames: number,
  from: number,
  to: number,
  easeName: EaseName | Bezier = "settle",
): number {
  const p = progress(frame, startFrame, durationFrames, easeName);
  return from + (to - from) * p;
}
