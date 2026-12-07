<img src="assets/icon.svg" width="56" height="56" alt="MCP Intents">

# MCP Intents

**A missing communication layer for agents working across shared spaces.**

For single-agent tool use, we have regular MCP (direct CRUD). For swarms, we have shared boards. **MCP Intents** is for the gap in between: when an outside agent needs to modify a shared space — or hand work off to another agent that owns it — by proposing *what it wants to do* instead of writing directly.

> **Video explainer:** [docs/videos/mcp-intents-explainer.mp4](docs/videos/mcp-intents-explainer.mp4)

---

## Why MCP Intents?

Today, when you connect external AI agents — Claude, ChatGPT, Grok Bot, or cheap, fast (and dumb) models — to a shared company workspace (like Notion, a CRM, or a roadmap) over regular MCP, every authorized caller can write directly (`create_page`, `update_row`, `set_status`, ...).

That works fine for personal, single-player tools. At team scale, it breaks down in three everyday ways:

1. **Scaling issues** — What happens when the number of agents making changes goes 10x? 100x? Direct writes pile up duplicate pages, leave database rows and prose out of sync, and silently overwrite each other's updates.
2. **Uneven external models** — You don't control which model or prompt calls your workspace, yet you still want reliable guarantees and outcomes about your data. Cleaning up corrupted state after the fact is painful; enforcing invariants at the gate is far cleaner.
3. **Hidden workspace context** — Every workspace has legacy databases, canonical sources of truth, and unwritten team rules. Your workspace knows its own rules far better than an outside agent ever will.

---

## The Idea: Talk to a Gardener, Not Raw Write Tools

Instead of exposing 10–60 direct write endpoints, place a [**Gardener Agent**](https://nicholascharriere.com/blog/butlers-and-gardeners/) inside your MCP server as the gatekeeper of the shared space.

External agents never mutate underlying pages or rows directly. They speak just **three simple primitives**:

1. **`get_context`** — *"Here's what I'm trying to do."*
   The Gardener returns only what matters: canonical records, unwritten policies, open conflicts, and per-entity revisions.
2. **`propose_intent`** — *"Here's what I want to change, why, and my evidence."*
   Only the Gardener writes to the workspace, returning one of **4 clear outcomes**:
   - **`accepted`** — Clean and compliant; committed.
   - **`adapted`** — Reshaped to fit workspace rules (e.g., merged into the canonical page instead of duplicating).
   - **`negotiating`** — Conflict or missing evidence; nothing mutated yet. The Gardener asks a question or offers a safe counter-proposal.
   - **`rejected`** — Blocked by a hard policy, with guidance on what's allowed.
3. **`respond_to_intent`** — When `negotiating`, the caller replies with `accept_counter`, `revise` (with answers/evidence), or `cancel`.

---

## Example: A Notion Workspace

Imagine a typical company Notion workspace with four confusingly similar databases:

- `Accounts (2024 Legacy)` *(deprecated archive)*
- `Enterprise Customers ★` *(the canonical source of truth)*
- `Sales Call Notes` *(informal scratchpad)*
- `Q3 Launch Tracker` *(engineering-owned release dates & QA gates)*

Now an outside Sales agent tries to log a call: *"Acme Corp wants to upgrade to Enterprise v2 at $125k (verbal, no signed order form yet), and Sales promised an Oct 15 launch target for SAML SSO."*

With regular MCP, a careless agent writes to `Accounts (2024 Legacy)` or overwrites Engineering's Sept 15 launch date. With **MCP Intents**:

1. **Read (`get_context`)** — The agent asks about Acme Corp and SAML SSO. In **1 call**, the Gardener routes straight past the legacy DB and returns canonical `acc-acme` (`$95k`, `enterprise_v1`), `rm-sso` (`2026-09-15`, owned by Engineering), and the evidence rule.
2. **Propose (`propose_intent`)** — The agent submits its update. The Gardener catches three things before touching state: the legacy DB reference, the unverified `$125k` ARR, and the Oct 15 vs. Sept 15 launch conflict. It returns **`negotiating`** (zero state mutated) with a counter-proposal:
   - *Keep canonical ARR at `$95k` and Engineering's `2026-09-15` date.*
   - *Log the Oct 15 disagreement in the Conflicts Ledger so Engineering & Sales both see it.*
   - *Save the `$125k` verbal note cleanly on Acme's canonical page — leaving `Accounts (2024 Legacy)` untouched.*
3. **Respond (`respond_to_intent`)** — The agent replies `accept_counter` → **`adapted`** + an audit receipt. Zero entropy, zero lost signal.

---

## Where This Fits in the Agent Stack

MCP Intents doesn't replace regular MCP or agent swarms — each solves a different boundary:

| Boundary | Pattern | Right Primitive |
| :--- | :--- | :--- |
| **Agent → Tool** | Direct stateless function calls (no shared ownership) | **Standard MCP** |
| **Swarm ↔ Swarm** | Peer agents claiming tasks and sharing progress | **Shared Boards / Feeds** |
| **Agent → Gardener** | Crossing an ownership, policy, or shared-workspace boundary | **MCP Intents** |

Because the contract is agent-agnostic, the exact same 3 primitives work for **personal assistants → company wiki**, **CRM Gardener ↔ Wiki Gardener** syncs, and **CI Release Bots → Release Gatekeepers**.

---

## Built on MCP: Works Day 1, Scales to a Standard Extension

MCP Intents is **dual-layer** over one runtime and reuses official MCP infrastructure — **MCP OAuth 2.1 / `ext-auth`** for verified caller identity (no spoofable caller fields) and **MCP Tasks** (`io.modelcontextprotocol/tasks`) for async human approvals:

- **Layer 2 — Day-1 Standard MCP Bridge (Start Here)**: Exposes strictly **3 standard MCP tools** (`get_context`, `propose_intent`, `respond_to_intent`) with accurate MCP tool annotations (`readOnlyHint`, `destructiveHint`) + `initialize.instructions`. Works today with Claude, ChatGPT/Codex, Cursor, and any stock MCP client — **zero client upgrade required**.
- **Layer 1 — Native MCP Extension (`org.mcpintents/intents`)**: Negotiated via MCP's SEP-2133 `capabilities.extensions` with typed `intents/get_context`, `intents/propose`, and `intents/respond` RPCs.

### Why standardize this beyond 3 ad-hoc tools per vendor?
1. **Uniform Host Review UX**: Instead of asking users to approve raw JSON blobs (`notion_update_block`), hosts (Claude, ChatGPT, Cursor, Notion) can inspect one standard contract (`changes`, `adaptations`, `conflicts`, `counterProposal` bound by `planHash`, `dryRun`) and render a clean **Proposal / Diff / Conflict / Approve** card across every workspace.
2. **Cross-Vendor Gardener Composition**: Like HTTP's `ETag` and `409 Conflict`, one shared stewardship handshake lets a CRM Gardener sync cleanly with a Notion or Linear Gardener without bespoke glue per pair.
3. **Consistent Model Reflex**: Models learn one universal `get_context → propose → respond` pattern instead of guessing bespoke write conventions per server.
4. **Portable Audit Receipts**: Every committed change emits a uniform `IntentReceipt` (`intentId`, `revision`, `policiesChecked`) across organizational boundaries.

---

## Going Deeper

### 3-Arm Benchmark Snapshot (8 Scenarios)

To avoid testing against a strawman, we evaluate **three** servers over real MCP `InMemoryTransport` (full details in [docs/evals/report.md](docs/evals/report.md); simulated agent personas below — run `pnpm eval:live` with API keys for live LLM runs):

1. **Naive Standard MCP** — Typical 10-tool CRUD server with basic schema checks.
2. **Strong Validated Standard MCP** — Best-practice standard MCP server enforcing strict Zod enums, server-side signed Order Form & QA attestation registries, append-only ADR rules, canonical delete blocks, read-only legacy DB guards, and per-entity `If-Match` ETags.
3. **MCP Intents (Day-1 3-Tool Bridge)** — Semantic Gardener over the same store.

| Metric | Naive Standard MCP | Strong Validated MCP | MCP Intents (3-Tool Bridge) | Intents vs. Strong MCP |
| :--- | :---: | :---: | :---: | :---: |
| **Integrity Score (Avg across 8 scenarios)** | 45% (10/22) | 75% (15/22) | **100% (22/22)** | **+25 pts** |
| **Tool Schema Overhead / Turn** | 1,063 tok | 1,363 tok | **824 tok** | **-40%** |
| **`initialize.instructions` / Session** | 46 tok | 120 tok | 721 tok | +501% *(counted honestly)* |
| **Combined System Tokens (All 8, incl. `S5`)** | 39,766 | 60,399 | **53,232** | **-12%** |
| **Combined System Tokens (Write-Only, excl. `S5`)** | 27,158 | 45,034 | 48,978 | **+9%** *(honest Gardener write cost)* |
| **Cross-Domain Read Briefing (`S5`)** | 8 calls (12,608 tok) | 8 calls (15,365 tok) | **1 call (4,254 tok)** | **-72%** |
| **Domain-Agent Sync + CI Bot (`S6`)** | 33% | 67% *(stale page header)* | **100%** *(atomic DB + header sync)* | **+33 pts** |
| **Ambiguous 4-DB Notion Routing (`S8`)** | 25% | 50% *(fresh-ETag clobber)* | **100%** *(routed + conflict logged)* | **+50 pts** |
| **Trivial Single Append (`S7`)** | 100% / 1,363 tok | 100% / 1,746 tok | 100% / 2,537 tok | Standard MCP wins on trivial single writes |

**Honest takeaway**: Strong Validated Standard MCP already solves single-field enum checks, append-only ADRs (`S3`), and QA blocking (`S4`). MCP Intents closes the exact remaining gap on **semantic duplicate routing (`S1`, `S8`), cross-team conflict ledgers (`S2`, `S8`), atomic DB + prose synchronization (`S6`), and 1-call curated read briefings (`S5`)**, at a modest write-side evaluation cost (`+9%` tokens on write-only scenarios).

---

### Quickstart

```bash
pnpm install
pnpm build
pnpm typecheck
pnpm test          # 23/23 tests incl. 11 adversarial probe regressions
```

Run the 3-arm benchmark harness:

```bash
# Deterministic offline persona run over real MCP InMemoryTransport
pnpm eval

# Live LLM run using Anthropic (Claude) and/or OpenAI (GPT)
ANTHROPIC_API_KEY=... OPENAI_API_KEY=... pnpm eval:live
```

Connect directly from any MCP host (Claude Code, Cursor, Claude Desktop):

```bash
# MCP Intents Authority (Gardener): 3 lean tools + native org.mcpintents/intents extension
pnpm mcp:gardener

# Standard MCP Baseline (10 granular read/write tools)
pnpm mcp:crud
```

---

### Repository Structure

```text
mcp-intents/
├── docs/
│   ├── rfc/0001-intent-context-protocol.md  # Formal MCP Intents v0.2 spec & wire walkthrough
│   ├── research/protocol-landscape.md       # 3-topology map + MCP Extensions / Tasks / A2A analysis
│   ├── evals/                               # 3-arm 8-scenario report, JSON results, HTML explorer
│   └── videos/                              # Hand-drawn Remotion explainers (protocol + S1–S7)
├── ext-intents/                             # Draft MCP Extensions Track repo, SEP draft & docs website
└── packages/
    ├── spec/                                # @icp/spec — Minimal Zod schemas (3 primitives, 3 enums)
    ├── sdk/                                 # @icp/sdk — IntentRuntime, IntentMcpServer, IntentClient
    ├── garden-wiki/                         # @icp/garden-wiki — Wiki Gardener + Naive/Strong CRUD baselines + adversarial tests
    ├── evals/                               # @icp/evals — 3-arm 8-scenario evaluation harness
    └── videos/                              # @icp/videos — Remotion + roughjs hand-drawn explainers
```

---

### Videos & Further Reading

- **[MCP Intents Protocol Explainer (2:42)](docs/videos/mcp-intents-explainer.mp4)** — Visual walkthrough of the problem, Gardener model, 3 primitives, and the Notion 4-DB example.
- **Scenario Clips**: [S1 Cheap Model Defense](docs/videos/S1-sloppy-butler.mp4) · [S2 Concurrent Conflict](docs/videos/S2-concurrent-conflict.mp4) · [S3 ADR Preservation](docs/videos/S3-adr-memory-preservation.mp4) · [S4 Release Gate](docs/videos/S4-release-gate-negotiation.mp4) · [S5 Read Efficiency](docs/videos/S5-read-context-efficiency.mp4) · [S6 Domain-Agent Sync](docs/videos/S6-domain-agent-sync.mp4) · [S7 Trivial Append Trade-Off](docs/videos/S7-trivial-write-tradeoff.mp4)
- **Specs & Research**: [RFC-0001 Specification](docs/rfc/0001-intent-context-protocol.md) · [Protocol Landscape](docs/research/protocol-landscape.md) · [Full 3-Arm Eval Report](docs/evals/report.md) · [Interactive Scenario Explorer](docs/evals/explorer.html) · [MCP Extensions Track Draft (`ext-intents/`)](ext-intents/README.md)
