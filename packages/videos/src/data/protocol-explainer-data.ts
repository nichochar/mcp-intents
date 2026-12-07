import { VIDEO_FPS } from "../kit/tokens.js";
import { VOICES } from "./scenarios-data.js";

export const PROTOCOL_VIDEO_DURATION_FRAMES = 4860; // 162s (2:42 @ 30fps)
export const PROTOCOL_VOICE = VOICES.eric;

export interface ProtocolSceneSpec {
  id: number;
  key:
    | "ways-agents-talk"
    | "why-mcp-intents"
    | "built-on-mcp"
    | "three-primitives"
    | "notion-example";
  label: string;
  start: number;
  end: number;
  narration: string;
}

export const PROTOCOL_SCENES: readonly ProtocolSceneSpec[] = [
  {
    id: 1,
    key: "ways-agents-talk",
    label: "How Agents Communicate",
    start: 0,
    end: 600, // 0:00 - 0:20 (20s)
    narration:
      "Right now, agents communicate in a few different ways. Regular MCP calls tools—which is basically a form of RPC. Swarms coordinate over a shared board. But how should agents communicate with other agents—especially Gardeners who have authority over a shared space? That's our proposal: an extension of MCP called MCP Intents.",
  },
  {
    id: 2,
    key: "why-mcp-intents",
    label: "Why MCP Intents",
    start: 600,
    end: 1800, // 0:20 - 1:00 (40s)
    narration:
      "With regular MCP, every authorized caller writes directly—Claude, OpenAI, Grok, smart models, cheap models, all of them. At scale, shared workspaces quickly descend into entropy: duplicate pages, stale facts, and silent overwrites. External agents vary wildly in intelligence, yet you still want strong guarantees on your private context garden. Cleaning up messes later is painful; preventing badness at the gate is far better. And your space knows its own databases and unwritten rules better than any outside agent ever could. With MCP Intents, outside agents send intent—and a Gardener handles the actual write.",
  },
  {
    id: 3,
    key: "built-on-mcp",
    label: "Built on MCP",
    start: 1800,
    end: 2670, // 1:00 - 1:29 (29s)
    narration:
      "MCP Intents isn't a separate protocol—it's built directly on top of MCP. On day one, hosts like Claude Code, Cursor, or Codex adopt it immediately through three standard MCP tools. Over time, native extension support lets hosts render diffs, conflicts, and human approvals uniformly across every server. On the server side, your Gardener owns the space—while auth rides on MCP OAuth, and async approvals use MCP Tasks.",
  },
  {
    id: 4,
    key: "three-primitives",
    label: "Three Primitives",
    start: 2670,
    end: 3150, // 1:29 - 1:45 (16s)
    narration:
      "The whole protocol is just three primitives. Get context asks for curated facts, rules, and current versions. Propose sends what you want to change and why—resolving to accepted, adapted, negotiating, or rejected. And respond handles follow-ups when the Gardener negotiates.",
  },
  {
    id: 5,
    key: "notion-example",
    label: "Example: A Real Notion Workspace",
    start: 3150,
    end: 4860, // 1:45 - 2:42 (57s)
    narration:
      "Here's an example a regular validated tool call can't easily solve. After a customer call, an assistant wants to log two things in Notion: Acme wants Okta SSO, and wants to move launch to October fifteenth. From the outside, Notion has four confusing databases—legacy accounts, active customers, sales notes, and a launch tracker. Even with strict schemas, an outside agent can't tell which database is canonical, or that Engineering just moved SSO to September twenty-second. With MCP Intents, step one calls get context for Acme. Notion's Gardener hides the legacy clutter and returns canonical Acme plus Engineering's September twenty-second launch item. Step two proposes the note and October fifteenth—without guessing a single database ID. The Gardener knows where the note belongs, catches the launch clash, and replies negotiating: log the note on Acme now, keep September twenty-second, and flag the conflict? Step three accepts. The note lands in the right database, nobody's work gets clobbered, and both teams see the conflict.",
  },
] as const;

export const PROTOCOL_TOTAL_SEC = Math.round(PROTOCOL_VIDEO_DURATION_FRAMES / VIDEO_FPS);
