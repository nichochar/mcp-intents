<img src="assets/icon.svg" width="64" height="64" alt="">

# MCP Intents (`org.mcpintents/intents` · v0.2)

A minimal, **agent-agnostic, intent-based extension and Day-1 bridge for the Model Context Protocol (MCP)** for safe **Agent → Authority (Gardener)** communication across ownership and trust boundaries.

---

## Where MCP Intents Fits in the Multi-Agent Stack

Multi-agent architectures are converging on three distinct interaction topologies:

| Topology | Interaction Pattern | Right Primitive |
| :--- | :--- | :--- |
| **Agent → Tool** | Direct deterministic function calls (no ownership boundary) | **Standard MCP** |
| **Swarm ↔ Swarm** | Many-to-many peer coordination (claim tasks, post progress) | **Shared Boards / Feeds** |
| **Agent → Authority (Gardener)** | Crossing an ownership, policy, or shared-state boundary | **MCP Intents** |

The **Gardener** pattern ([Butler agents and gardener agents](https://nicholascharriere.com/blog/butlers-and-gardeners/))—where a dedicated steward tends a long-lived shared space like a company wiki, CRM, or codebase—is our flagship motivating prototype. Because the core wire spec (`@icp/spec`, `@icp/sdk`) is completely agent-agnostic, the exact same **3 primitives** also power **Gardener ↔ Gardener** domain syncs (e.g., CRM → Wiki), **CI Release Bot → Release Gatekeeper** approvals, and **Cross-Org Agent ↔ Agent** negotiation.

---

## How MCP Intents v0.2 Works

Instead of exposing granular write endpoints (`create_page`, `update_page`, `upsert_row`, `set_status`) directly to calling agents, an **Authority (Gardener)** exposes **3 primitives**, **4 outcomes**, and **literally 3 enums total**:

- **1. Read (`intents/get_context` / `get_context`)**: *"Here is what I'm trying to accomplish — return curated, cited context, applicable policies, open conflicts, and an optimistic concurrency `revision`."*
- **2. Write (`intents/propose` / `propose_intent`)**: *"Here is the semantic change I intend, why, my `basedOnRevision`, and supporting `evidence`."* Only the Authority (Gardener) commits state, returning one of **4 outcomes**:
  `accepted` · `adapted` · `negotiating` · `rejected`
- **3. Negotiate (`intents/respond` / `respond_to_intent`)**: `accept_counter`, `revise`, or `cancel` — bounded by `maxNegotiationRounds`.

### Composing Cleanly with Official MCP (Zero Reinvention)
- **Dual-Layer over one `IntentRuntime`**:
  - **Layer 1 (Native MCP Extension)**: SEP-2133 capability advertisement (`capabilities.extensions["org.mcpintents/intents"]`, `version: "0.2"`) with typed `intents/*` JSON-RPC methods.
  - **Layer 2 (Day-1 Standard MCP Bridge)**: Automatically compiles to **3 lean standard MCP tools** (`get_context`, `propose_intent`, `respond_to_intent`) + `initialize.instructions` (no passive MCP Resources required). Works on Day 1 with Claude Code, Cursor, Claude Desktop, OpenAI Agents SDK, and Codex.
- **Auth & Caller Identity**: Piggybacks 100% on [MCP OAuth 2.1](https://modelcontextprotocol.io/specification/latest/basic/authorization) + [`ext-auth`](https://github.com/modelcontextprotocol/ext-auth) via the MCP SDK's trusted `extra.authInfo` (zero spoofable `actor` payloads on the wire).
- **Async / Human Approvals**: Delegates cleanly to official [MCP Tasks](https://modelcontextprotocol.io/extensions/tasks/overview) (`io.modelcontextprotocol/tasks`) instead of inventing a duplicate polling protocol.

---

## Repository Structure

```text
icp/
├── docs/
│   ├── research/protocol-landscape.md       # 3-topology map + 2026 MCP Extensions / Tasks / A2A / FIPA-ACL lessons
│   ├── rfc/0001-intent-context-protocol.md  # Formal MCP Intents v0.2 spec & 3-step wire walkthrough
│   ├── evals/                               # Generated 7-scenario report, JSON, and interactive HTML explorer
│   └── videos/                              # Hand-drawn Remotion explainers (protocol video + S1–S7)
└── packages/
    ├── spec/                                # @icp/spec — Minimal v0.2 Zod schemas (3 primitives, 3 enums), JSON Schema export
    ├── sdk/                                 # @icp/sdk — IntentRuntime, dual-layer IntentMcpServer, IntentClient, LLM adapters
    ├── garden-wiki/                         # @icp/garden-wiki — Authority (Gardener) Wiki server + 10-tool Standard MCP baseline
    ├── evals/                               # @icp/evals — 7-scenario Standard MCP vs. MCP Intents side-by-side eval harness
    └── videos/                              # @icp/videos — Remotion + roughjs crayon/Excalidraw explainers
```

---

## Quickstart

```bash
pnpm install
pnpm build
pnpm typecheck
pnpm test
```

### Run the Side-by-Side Evaluation Harness

```bash
# Deterministic offline persona run (real MCP InMemoryTransport, no API keys required)
pnpm eval

# Live LLM run using Anthropic (Claude) and/or OpenAI (GPT)
ANTHROPIC_API_KEY=... OPENAI_API_KEY=... pnpm eval:live
```

### Connect Directly from Any MCP Host (Claude Code, Cursor, Claude Desktop)

```bash
# MCP Intents Authority (Gardener): 3 lean tools + native org.mcpintents/intents extension
pnpm mcp:gardener

# Standard MCP Baseline (10 granular read/write tools)
pnpm mcp:crud
```

---

## Benchmark Snapshot (8 Scenarios · 3 Arms: Naive MCP vs. Strong Validated MCP vs. MCP Intents)

From [docs/evals/report.md](docs/evals/report.md) (deterministic simulated agent personas over real MCP `InMemoryTransport` via the Day-1 **3-tool bridge**; run `pnpm eval:live` with API keys for live LLMs):

> **Non-strawman 3rd arm**: **Strong Validated Standard MCP** adds strict Zod enums, server-side Order Form & QA attestation registries, append-only ADR guards, canonical delete blocks, and per-entity `If-Match` ETags — honestly showing where standard MCP already works (`S3`, `S4`, `S7`) vs. where a Gardener / MCP Intents still closes the gap (`S1`, `S2`, `S5`, `S6`, `S8`). Token totals include `initialize.instructions` once per session.

| Metric | Naive Standard MCP | Strong Validated MCP | MCP Intents (3-Tool Bridge) | Intents vs. Strong MCP |
| :--- | :---: | :---: | :---: | :---: |
| **Integrity Score (Avg across 8 scenarios)** | 45% (10/22) | 75% (15/22) | **100% (22/22)** | **+25 pts** |
| **Tool Schema Overhead / Turn** | 1,063 tok | 1,363 tok | **824 tok** | **-40%** |
| **Total Caller Tokens (All 8)** | 39,766 | 60,399 | **40,150** | **-34%** |
| **Authority (Gardener) Internal Tokens** | 0 | 0 | 13,082 | +13,082 |
| **Combined System Tokens (All 8, incl. `S5`)** | 39,766 | 60,399 | **53,232** | **-12%** |
| **Combined System Tokens (Write-Only, excl. `S5`)** | 27,158 | 45,034 | 48,978 | **+9%** *(honest write-side Gardener cost)* |
| **Read-Side Briefing (`S5`)** | 8 calls (12,608 tok) | 8 calls (15,365 tok) | **1 call (4,254 total tok)** | **-72% total tok** |
| **Domain-Agent Sync + CI Bot (`S6`)** | 33% integrity | 67% *(stale page header)* | **100% *(atomic DB + header sync)*** | **+33 pts** |
| **Ambiguous 4-DB Notion Routing (`S8`)** | 25% integrity | 50% *(fresh-ETag clobber)* | **100% *(routed + conflict logged)*** | **+50 pts** |
| **Trivial Single Append (`S7`)** | 100% / 1,363 tok | 100% / 1,746 tok | 100% / 2,537 total tok | Honest trade-off: Standard MCP wins on trivial single writes |

---

## Hand-Drawn Explainer Videos (Remotion)

Built in `packages/videos` with Remotion, `roughjs`, handwritten typography, and ElevenLabs narration (`1280×720 @ 30fps`):

- **[MCP Intents Protocol Explainer](docs/videos/mcp-intents-explainer.mp4)** — 2:42 walkthrough: 3-topology map, why direct MCP writes break down at scale (entropy, uneven external models, hidden workspace context), built on MCP (Day-1 3-tool bridge + native extension for uniform host diff/approval UI), 3 primitives & 4 outcomes, and a real Notion 4-DB workspace walkthrough.
- **[S1-sloppy-butler.mp4](docs/videos/S1-sloppy-butler.mp4)** — Cheap Model Defense (`0% -> 100%`)
- **[S2-concurrent-conflict.mp4](docs/videos/S2-concurrent-conflict.mp4)** — Multi-Agent Concurrent Conflict (`50% -> 100%`)
- **[S3-adr-memory-preservation.mp4](docs/videos/S3-adr-memory-preservation.mp4)** — Institutional Memory Preservation (`0% -> 100%`)
- **[S4-release-gate-negotiation.mp4](docs/videos/S4-release-gate-negotiation.mp4)** — Release Gate & Negotiation (`50% -> 100%`)
- **[S5-read-context-efficiency.mp4](docs/videos/S5-read-context-efficiency.mp4)** — Read-Side Context Efficiency (`100% / -75% tokens`)
- **[S6-domain-agent-sync.mp4](docs/videos/S6-domain-agent-sync.mp4)** — Domain-Agent Sync & CI Release Bot (`33% -> 100%`)
- **[S7-trivial-write-tradeoff.mp4](docs/videos/S7-trivial-write-tradeoff.mp4)** — Honest Trade-Off: Trivial Append (`100% / +20% tokens`)

```bash
# Preview interactively in Remotion Studio
pnpm --filter @icp/videos studio

# Regenerate voiceover tracks and re-render videos
pnpm --filter @icp/videos audio && pnpm --filter @icp/videos render:all
```

---

## Further Reading

- [Protocol Landscape & 3-Topology Map](docs/research/protocol-landscape.md)
- [RFC-0001: MCP Intents Specification (v0.2)](docs/rfc/0001-intent-context-protocol.md)
- [Full 7-Scenario Evaluation Report](docs/evals/report.md)
- [Interactive Scenario Explorer](docs/evals/explorer.html)
