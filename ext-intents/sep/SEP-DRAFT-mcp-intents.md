# SEP-XXXX: MCP Intents — Intent-Based Agent-to-Authority Extension

- **Status**: Draft
- **Type**: Extensions Track
- **Intended Destination**: Stable *(with optional future promotion to Core via a subsequent Standards Track SEP)*
- **Extension Identifier**: `org.mcpintents/intents` *(proposed official identifier upon Beta entry: `io.modelcontextprotocol/intents`)*
- **Created**: 2026-12-06
- **Author(s)**: Nicholas Charriere (@ncharriere, Notion)
- **Sponsor**: TBD *(MCP Extensions Working Group / Core Maintainers)*
- **PR**: https://github.com/modelcontextprotocol/modelcontextprotocol/pull/XXXX

---

## Abstract

This SEP proposes **MCP Intents**, an optional, additive, dual-layer Model Context Protocol (MCP) extension for **Agent → Authority (Gardener)** communication across ownership, policy, and shared-state boundaries.

Rather than exposing granular direct-write tools (`create_page`, `update_row`, `delete_doc`, `set_status`) to heterogeneous calling agents, an MCP Intents server—an **Authority** tending a shared wiki, CRM, roadmap database, release gate, or operational store—exposes strictly **three primitives**:

1. `intents/context` — request task-scoped, policy-aware context, open conflicts, and an optimistic concurrency `revision`.
2. `intents/propose` — submit a semantic goal, rationale, `basedOnRevision`, and verifiable `evidence`; only the Authority commits state and returns one of **four outcomes**: `accepted`, `adapted`, `negotiating`, or `rejected`.
3. `intents/respond` — continue a bounded negotiation (`accept_counter`, `revise`, or `cancel`).

MCP Intents runs **dual-layer** over a single server runtime: **Layer 1** defines typed native JSON-RPC methods negotiated via MCP's extension capabilities (`2026-07-28` `server/discover` + `_meta` and `2025-11-25` `initialize`), while **Layer 2** compiles automatically to **3 lean standard MCP tools** (`request_context`, `propose_intent`, `respond_to_intent`) + `initialize.instructions` so every stock MCP client works on Day 1. Caller identity piggybacks 100% on MCP OAuth 2.1 + `ext-auth`, and async/human approvals delegate cleanly to official MCP Tasks (`io.modelcontextprotocol/tasks`).

---

## Motivation

### Three Topologies in the Multi-Agent Stack

Production agent deployments are separating into three structurally different interaction shapes:

| Topology | Interaction Pattern | Ownership Boundary? | Right Primitive |
| :--- | :--- | :---: | :--- |
| **Agent → Tool** | Direct deterministic function calls (filesystem, search, calculator) | No — caller owns the call | **Standard MCP** |
| **Swarm ↔ Swarm** | Many-to-many peer coordination (claim tasks, post progress) | Peer-to-peer / shared queue | **Shared Boards / Feeds** |
| **Agent → Authority (Gardener)** | Crossing an ownership, policy, or shared-state boundary | **Yes — Authority owns invariants & commits** | **MCP Intents** |

### Why Direct MCP Write Tools Break Down Across Ownership Boundaries

When a shared enterprise workspace (e.g., a company Notion wiki, Accounts CRM database, engineering ADR archive, or release-gate tracker) exposes 10–60 granular CRUD tools directly to external agents, four systemic failures occur:

1. **Capability & Trust Asymmetry**: The owning workspace cannot dictate which model, temperature, or prompt every caller runs. A fast, low-cost assistant (or misconfigured automation bot) calling direct write endpoints duplicates canonical pages, writes invalid enum strings (`"Ent 2"`), overwrites canonical revenue figures from unverified hallway rumors, erases historical ADR rationale, and bypasses QA signoff gates.
2. **Silent Concurrency Clobbering**: When multiple agents (e.g., Engineering, Sales, and a meeting-notes bot) read stale snapshots and issue direct `update_*` calls, last-write-wins silently destroys conflicting updates instead of surfacing contradictions for resolution.
3. **Read-Side Schema & Context Bloat**: Callers pay tool-schema token overhead across dozens of endpoints on every turn, issue blind search calls, pull full raw pages, and still miss governing workspace policies.
4. **Missing Adaptation & Negotiation Primitives**: Standard `tools/call` responses are binary (`ok` or `error`). A server has no standard way to cleanly normalize messy input and land it in one turn (`adapted`), nor to propose a policy-compliant alternative (`negotiating` + `counterProposal`).

Software engineering solved this exact boundary problem for codebases with the **Pull Request**: contributors propose *what they intend to change and why*, and the repository authority validates invariants, negotiates adjustments, and owns the merge commit. MCP Intents brings that pattern natively to MCP.

---

## Specification

The full RFC 2119 normative specification and Draft 2020-12 JSON Schema live in:

- Normative Specification: `specification/experimental/intents/intents.mdx`
- JSON Schema Bundle: `specification/experimental/intents/schema/mcp-intents-v0.2.schema.json`
- Wire Examples: `specification/experimental/intents/examples/`

### 1. Capability Negotiation (MCP `2026-07-28` & `2025-11-25`)

- **Extension Identifier**: `org.mcpintents/intents` during Experimental; proposed `io.modelcontextprotocol/intents` upon Beta acceptance (immutable across stages thereafter per SEP-3392).
- **Settings Object**:
  ```json
  {
    "version": "0.2",
    "toolBridge": true,
    "maxNegotiationRounds": 3
  }
  ```
- **MCP `2026-07-28`+**: Servers advertise under `server/discover` `result.capabilities.extensions["org.mcpintents/intents"]`; clients advertise under `_meta["io.modelcontextprotocol/clientCapabilities"].extensions["org.mcpintents/intents"]`.
- **MCP `2025-11-25` and earlier**: Servers and clients negotiate inside `initialize` `capabilities.extensions["org.mcpintents/intents"]`. Servers SHOULD populate `initialize.instructions` with owned domains, governing policies, and the 3-step workflow.
- **Opt-In Requirement**: Disabled by default per SEP-3392; requires explicit developer opt-in.

### 2. Dual-Layer Mapping

| Primitive | Layer 1: Native JSON-RPC Method | Layer 2: Day-1 Stock MCP Tool |
| :--- | :--- | :--- |
| Gather Task Context | `intents/context` | `request_context` |
| Propose Semantic Intent | `intents/propose` | `propose_intent` |
| Respond to Negotiation | `intents/respond` | `respond_to_intent` |

Both layers execute the identical server runtime (`IntentRuntime`). Layer 2 tools return concise Markdown in `content` alongside exact schema-valid JSON in `structuredContent`. Zero passive MCP Resources are required.

### 3. Minimal Core Schema (3 Enums Total)

The entire wire protocol uses strictly **3 enums**:

```ts
type PolicySeverity = "hard" | "soft";
type IntentOutcome  = "accepted" | "adapted" | "negotiating" | "rejected";
type RespondAction  = "accept_counter" | "revise" | "cancel";
```

#### `intents/context` (`request_context`)
- **Request**: `{ intent: string, domains?: string[], entityHints?: string[], tokenBudget?: number }`
- **Response**: `{ revision: string, synthesis: string, items: ContextItem[], policies: ApplicablePolicy[], conflicts: OpenConflict[], gaps: string[] }`

#### `intents/propose` (`propose_intent`)
- **Request**: `{ goal: string, rationale: string, details?: string, suggestedTargets?: string[], evidence?: EvidenceItem[], basedOnRevision?: string, idempotencyKey?: string }`
- **Response (`IntentResolution`)**: `{ intentId: string, outcome: IntentOutcome, summary: string, revision: string, changes?: AppliedChange[], adaptations?: AdaptationNote[], negotiation?: NegotiationPayload, rejection?: RejectionPayload, receipt?: IntentReceipt }`

#### `intents/respond` (`respond_to_intent`)
- **Request**: `{ intentId: string, action: RespondAction, answers?: Record<string, string>, revisedGoal?: string, revisedDetails?: string, additionalEvidence?: EvidenceItem[], note?: string }`
- **Response**: Updated `IntentResolution`.

### 4. Lifecycle, Concurrency & Idempotency Rules

- **4 Outcomes**: `accepted` (committed), `adapted` (normalized & committed; MUST populate `adaptations[]`), `negotiating` (uncommitted; MUST populate `negotiation`), `rejected` (uncommitted terminal; MUST populate `rejection`).
- **Optimistic Concurrency**: When `basedOnRevision !== currentRevision`, Authorities MUST evaluate concurrent modifications and MUST NOT silently overwrite contradictory claims.
- **Bounded Negotiation**: `action: "revise"` exceeding `maxNegotiationRounds` MUST deterministically settle to `outcome: "rejected"` (`policyIds: ["governance-max-rounds"]`). `action: "cancel"` MUST settle to `outcome: "rejected"` (`policyIds: ["caller-cancelled"]`) without committing.
- **Idempotency**: Replaying `intents/propose` with a previously seen `idempotencyKey` MUST return the original `IntentResolution` without double-committing.
- **Error Handling**: Domain `negotiating` and `rejected` outcomes are normal JSON-RPC results (`isError: false` in Layer 2). JSON-RPC errors (`-32602`, `-32601`) are reserved for schema errors, unknown/terminal `intentId`, or unsupported methods.

### 5. Ecosystem Composition

- **Caller Identity**: Delegated 100% to MCP OAuth 2.1 + `ext-auth` (`extra.authInfo`). No `actor` or `agentId` field exists on wire requests.
- **Long-Running / Human Approvals**: Delegated 100% to official MCP Tasks (`io.modelcontextprotocol/tasks`), executing `propose_intent` / `intents/propose` as an MCP Task (`working` → `input_required` → `completed`) whose completed result is a standard `IntentResolution`.
- **Pre-Connection Discovery**: Forward-compatible with MCP Server Cards (`SEP-2127`).

---

## Rationale

1. **Why 3 primitives and 3 enums?** Historical agent protocols (FIPA-ACL's 22 performatives, rigid ontology graphs) failed because schema weight crushed developer ergonomics and LLM reliability. Cutting v0.1's 9 enums down to 3 reduced Layer 2 tool-schema overhead by **45%** (`1,063 → 584` tokens/turn) while preserving full semantic expressiveness.
2. **Why make `adapted` a first-class outcome?** In enterprise workspaces, cheap or fast caller models frequently send near-valid inputs (e.g., `"Ent 2"` instead of `"enterprise_v2"`, or proposing a new page when a canonical page exists). Binary `ok`/`error` forces wasteful retry loops or silent corruption; `adapted` lets the Authority normalize and land compliant state in **1 round-trip** with full transparency in `adaptations[]`.
3. **Why zero reliance on passive MCP Resources?** In production hosts, MCP Resources are user-selected/application-controlled and routinely ignored during autonomous agent loops. Delivering policies via `initialize.instructions` + `intents/context` guarantees every autonomous caller sees active governance rules.
4. **Why compose with MCP Tasks instead of adding `intents/status`?** MCP Tasks (`io.modelcontextprotocol/tasks`, Beta → Core) already solves durable async handles, polling, and `input_required` human signoff. Reusing it keeps MCP Intents composable and avoids duplicate state machines.
5. **Why keep the wire completely agent-agnostic?** While the **Gardener** pattern (a steward tending a shared Notion wiki or CRM) is the flagship prototype, keeping personas out of the wire schema allows the exact same 3 primitives to power **Assistant → Gardener**, **Gardener ↔ Gardener** domain syncs, **CI Release Bot → Release Gatekeeper**, and **Cross-Org Agent ↔ Vendor Authority**.

---

## Backward Compatibility

This proposal is **100% additive and backward compatible**:

- Existing MCP clients, servers, and tools require zero changes.
- Servers implementing MCP Intents with `toolBridge: true` (default) work on **Day 1** with every stock MCP host (Claude Code, Claude Desktop, Cursor, OpenAI Agents SDK, Codex) via 3 standard MCP tools (`request_context`, `propose_intent`, `respond_to_intent`).
- Native Layer 1 methods (`intents/*`) are invoked only when both peers explicitly opt in and negotiate `org.mcpintents/intents` (or `io.modelcontextprotocol/intents`) with a compatible version.

---

## Security Implications

1. **Zero Spoofable Identity**: Caller identity is never accepted in JSON params; servers MUST read verified identity and scopes solely from transport-layer OAuth 2.1 / `ext-auth` (`extra.authInfo`).
2. **Prompt Injection Defense at the Authority Boundary**: Because `goal`, `rationale`, `details`, and `evidence.excerpt` come from untrusted or lower-privilege callers, Authorities SHOULD enforce hard policies (`severity: "hard"`) with deterministic code guards (evidence checks, schema enum validation, revision guards, ACLs) alongside any LLM extraction.
3. **Read-Side Authorization Scoping**: `intents/context` MUST enforce per-caller read ACLs before curating `synthesis` and `items` to prevent indirect data exfiltration.
4. **Advisory Targets**: `suggestedTargets` are untrusted hints; Authorities independently enforce placement and write permissions.
5. **DoS & Replay Prevention**: Mandatory `maxNegotiationRounds` bounds prevent infinite negotiation loops; `idempotencyKey` prevents duplicate side effects under retries; `receipt` objects create an auditable commit ledger.

---

## Reference Implementation

A complete working TypeScript reference implementation built directly on the official **`@modelcontextprotocol/sdk`** (`^1.32.2`) is available in this workspace:

- **`@icp/spec`** (`packages/spec/`): Zod v4 wire schemas, constants, and Draft 2020-12 JSON Schema exporter (`exportProtocolJsonSchemas()`).
- **`@icp/sdk`** (`packages/sdk/`): Shared `IntentRuntime`, dual-layer `IntentMcpServer` (native `intents/*` handlers + Day-1 3-tool bridge + `extra.authInfo` extraction), and auto-negotiating `IntentClient`.
- **`@icp/garden-wiki`** (`packages/garden-wiki/`): Production-patterned Notion-like company workspace Authority (Accounts DB, Roadmap DB, ADRs, Handbooks) paired with a 10-tool Standard MCP CRUD baseline.
- **`@icp/evals`** (`packages/evals/`): 7-scenario A/B evaluation harness over real MCP `InMemoryTransport` (supporting deterministic offline personas and live Anthropic Claude / OpenAI GPT runs).
- **Test Status**: All 11 unit & integration tests (`vitest run`) and 7/7 evaluation scenarios pass.

---

## Performance Implications & Empirical Evaluation Evidence

Tested over real MCP `InMemoryTransport` comparing a 10-tool Standard MCP company wiki server against the MCP Intents Day-1 **3-Tool Bridge** across 7 realistic scenarios (including cheap/sloppy models, 3 concurrent agents, ADR preservation, QA release gates, cross-domain briefings, CRM/CI bots, and a deliberate single-player trade-off test):

| Metric | Standard MCP (10 Tools) | MCP Intents (3-Tool Bridge) | Delta |
| :--- | :---: | :---: | :---: |
| **Integrity Score (Avg across 7 scenarios)** | 48% (9 / 18 checks) | **100% (18 / 18 checks)** | **+52 pts** |
| **Tool Schema Overhead / Turn** | 1,063 tok | **584 tok** | **-45%** |
| **Total Caller Tokens** | 34,749 | **21,617** | **-38%** |
| **Authority Internal Tokens** | 0 | 11,084 | +11,084 |
| **Combined System Tokens (Caller + Authority)** | 34,749 | **32,701** | **-6% net savings** |
| **Total MCP Tool Calls** | 24 | **18** | **-6 calls** |
| **S5: Cross-Domain Renewal Briefing** | 8 calls (12,562 tok) | **1 call (2,322 caller / 3,174 total)** | **-75% total tok** |
| **S6: CRM Sync + CI Release Bot** | 33% integrity | **100% integrity** | **+67 pts** |
| **S7: Trivial Single Compliant Append** | 100% / 1,317 tok | 100% / 901 caller / 1,576 total | **+20% total tok** *(honest trade-off)* |

**Key Performance Finding**: For governed multi-agent workspaces, intent-scoped context curation (`S5`) and reduced per-turn tool schema overhead (`-45%`) more than offset the Authority's internal evaluation compute (`-6%` net system tokens) while raising integrity from `48%` to `100%`. For single-player stateless tools or trivial uncontested writes (`S7`), Standard MCP remains faster and cheaper—confirming that MCP Intents is a targeted boundary primitive, not a replacement for Standard MCP.

---

## Testing Plan

Conformance testing follows **SEP-2484** via `conformance/checklist.md` (18 checks across 4 categories):

1. Capability negotiation (`2026-07-28` & `2025-11-25`) and graceful degradation to Layer 2.
2. Schema parity between Layer 1 native JSON-RPC and Layer 2 `structuredContent`.
3. Lifecycle transitions (`accepted`, `adapted`, `negotiating`, `rejected`), `accept_counter`, `cancel`, `maxNegotiationRounds` enforcement, and terminal-state guards.
4. Optimistic concurrency (`basedOnRevision` stale detection), `idempotencyKey` deduplication, verified `extra.authInfo` identity extraction, and audit `receipt` emission.

Before graduating from **Beta** to **Stable**, a second independent SDK/server implementation (e.g., Python or Go) and runnable conformance fixture suite will validate cross-implementation interoperability.

---

## Alternatives Considered

- **Standard MCP CRUD Tools + Better System Prompts**: Fails under capability/trust asymmetry because the server cannot enforce caller model quality, prompt adherence, or multi-agent concurrency.
- **Tool Annotations (`destructiveHint`, `idempotentHint`) Alone**: Helpful for client-side confirmation UIs, but does not invert write authority, prevent schema drift, detect stale conflicts, or enable `adapted` / `counterProposal` outcomes.
- **Google A2A Sidecar**: Requires a second protocol stack alongside MCP, models opaque task outsourcing rather than governed shared-state boundaries (`revision`, policies, `adapted`, receipts), and carries a heavier 9-state lifecycle.
- **MCP Resources for Policy Manifests**: Ignored in autonomous tool-calling loops where hosts treat Resources as user-attached context.

---

## Open Questions

1. **Official Identifier**: Confirm transition from `org.mcpintents/intents` (Experimental) to `io.modelcontextprotocol/intents` upon Beta acceptance.
2. **Server Cards (`SEP-2127`)**: Should `intents` define optional `.well-known` server-card summary fields (e.g., `ownedDomains` and `maxNegotiationRounds`) for pre-connection discovery?
3. **Partial / Streaming Briefings**: Should future revisions allow optional progress notifications on large `intents/context` syntheses, or leave heavy async briefings to `io.modelcontextprotocol/tasks`?
4. **SDK Placement**: Should the official TypeScript reference package publish under `@ext-modelcontextprotocol/intents` (matching `experimental-ext-variants`) before Beta promotion?

---

## Acknowledgments

Inspired by the **Butler and Gardener** agent pattern, the MCP Extensions community (`SEP-2133`, `SEP-3392`, `ext-auth`, `ext-apps`, `ext-tasks`), and empirical multi-agent workspace governance prototyping at Notion.
