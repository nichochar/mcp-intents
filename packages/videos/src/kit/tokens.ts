/**
 * Warm sketchbook / crayon design tokens (Excalidraw & tldraw inspired).
 * Generous paper ground, soft charcoal ink, and selective crayon accents.
 */
export const TOKENS = {
  // Paper & charcoal inks
  paper: "#FBF9F4",
  paperShade: "#F3EFE6",
  surface: "#FFFFFF",
  sidebar: "#F6F3EC",
  ink: "#22201E",
  inkMuted: "#5E5A53",
  inkFaint: "#8E8980",
  pencilLine: "#D9D3C7",

  // Crayon / marker strokes & pastel hachure fills
  red: "#D6453A",
  redFill: "#FAD5D1",
  redText: "#9E261E",

  green: "#188B60",
  greenFill: "#CBEFE0",
  greenText: "#0E6242",

  amber: "#CE8212",
  amberFill: "#FCE8BD",
  amberText: "#8A5106",

  indigo: "#4D4BC7",
  indigoFill: "#DDDDFB",
  indigoText: "#35339E",

  blue: "#2476D1",
  blueFill: "#D4E8FD",
  blueText: "#17549A",

  stickyYellow: "#FFF4BE",
  stickyBorder: "#DFC86E",

  // Typography
  fontSketch: '"Virgil", "PatrickHand", -apple-system, cursive, sans-serif',
  fontDisplay: '"CaveatBold", "Virgil", cursive, sans-serif',
  fontSans: '-apple-system, BlinkMacSystemFont, "Inter", "Segoe UI", sans-serif',
  fontMono: '"SF Mono", "JetBrains Mono", ui-monospace, Menlo, monospace',
} as const;

export const VIDEO_FPS = 30;
export const VIDEO_WIDTH = 1280;
export const VIDEO_HEIGHT = 720;
export const VIDEO_DURATION_FRAMES = 2580; // 86 seconds (1:26 — tight 5-act story, no wall-of-text outro)

/**
 * Crisp 5-Act timeline (86 seconds = 2,580 frames @ 30fps).
 */
export const ACTS = [
  { id: 1, key: "setup", label: "Setup", start: 0, end: 390 },           // 0:00 - 0:13 (13s)
  { id: 2, key: "mcp", label: "Standard MCP", start: 390, end: 1050 },   // 0:13 - 0:35 (22s)
  { id: 3, key: "diagnosis", label: "Why", start: 1050, end: 1350 },     // 0:35 - 0:45 (10s)
  { id: 4, key: "icp", label: "MCP Intents", start: 1350, end: 2160 },   // 0:45 - 1:12 (27s)
  { id: 5, key: "proof", label: "Proof", start: 2160, end: 2580 },       // 1:12 - 1:26 (14s)
] as const;
