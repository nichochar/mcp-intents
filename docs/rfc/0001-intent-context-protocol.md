# RFC-0001: MCP Intents (v0.2)

- **Status**: Draft v0.2 (Minimal Core)
- **Protocol Name**: **MCP Intents** *(evolved from early working name "ICP" — see §3 Naming & Composition)*
- **Extension ID**: `org.mcpintents/intents`
- **Target Base Protocol**: [Model Context Protocol (MCP)](https://modelcontextprotocol.io/specification/latest/architecture) — JSON-RPC 2.0 + [MCP Extensions (SEP-2133)](https://modelcontextprotocol.io/extensions/overview)
- **Composable Official MCP Primitives**:
  - **Caller Identity & Auth**: [MCP Authorization (OAuth 2.1)](https://modelcontextprotocol.io/specification/latest/basic/authorization) + [MCP `ext-auth`](https://github.com/modelcontextprotocol/ext-auth) (`oauth-client-credentials`, `enterprise-managed-authorization`)
  - **Long-Running / Human Approvals**: [MCP Tasks](https://modelcontextprotocol.io/extensions/tasks/overview) (`io.modelcontextprotocol/tasks`)
  - **Discovery**: MCP `initialize.instructions` + `intents/get_context` policies (with future alignment to [MCP Server Cards SEP-2127](https://modelcontextprotocol.io/seps/2127-mcp-server-cards))

---

## 1. Abstract

**MCP Intents** is a minimal, agent-agnostic, dual-layer extension for the Model Context Protocol (MCP) for **intent-based communication across ownership and trust boundaries**.

Rather than exposing raw write endpoints (`create_page`, `update_row`, `delete_doc`, `set_status`) directly to calling agents, an MCP Intents server—an **Authority (Gardener)** tending a shared wiki, CRM, roadmap, release gate, billing system, or ops store—exposes strictly **three primitives**:

1. **Intent-Scoped Context (`intents/get_context` / `get_context`)** — *"Here is what I am trying to accomplish; return curated, cited context, applicable policies, open conflicts, and an optimistic concurrency `revision`."*
2. **Propose Semantic Intent (`intents/propose` / `propose_intent`)** — *"Here is the semantic change or action I intend, why, my `basedOnRevision`, and supporting `evidence`. You own the state and decide whether to `accepted`, `adapted`, `negotiating`, or `rejected`."*
3. **Respond to Negotiation (`intents/respond` / `respond_to_intent`)** — *"Here is my follow-up (`accept_counter`, `revise`, or `cancel`) with answers or additional evidence."*

MCP Intents is **dual-layer** over a single shared `IntentRuntime`:
- **Layer 1 (Native MCP Extension)**: Typed JSON-RPC 2.0 methods (`intents/get_context`, `intents/propose`, `intents/respond`) negotiated via MCP's SEP-2133 `capabilities.extensions["org.mcpintents/intents"]`.
- **Layer 2 (Day-1 Standard MCP Bridge)**: Automatic compilation of the exact same runtime into **3 lean standard MCP tools** (`get_context`, `propose_intent`, `respond_to_intent`) plus concise `initialize.instructions`—so *any* stock MCP host (Claude Code, Claude Desktop, Cursor, OpenAI Agents SDK, Codex) works on Day 1 with zero client changes and **zero reliance on passive MCP Resources**.

---

## 2. Motivation & Architectural Position

### 2.1 Three Topologies in the Multi-Agent Stack

MCP Intents targets **Agent → Authority (Gardener)** boundaries—distinct from stateless tool calls and peer-to-peer swarm coordination:

- **Agent → Tool (no ownership boundary)** → **Standard MCP** (filesystem, calculator, search API).
- **Swarm ↔ Swarm (many-to-many peers)** → **Shared Boards / Feeds** (e.g., task queues and agent boards for peer coordination).
- **Agent → Authority (Gardener)** *(crossing an ownership, policy, or shared-state boundary)* → **MCP Intents**.

```mermaid
flowchart LR
    A1["Assistant / Cheap or Frontier Model"] -->|"intents/get_context & intents/propose"| S["Authority (Gardener) — MCP Intents Server"]
    A2["Peer Domain Agent (e.g. CRM Gardener)"] -->|"Layer 1: Native Extension (org.mcpintents/intents)"| S
    A3["CI Bot / Stock MCP Host"] -->|"Layer 2: Day-1 3-Tool Bridge"| S
    S -->|"Trusted AuthContext"| Auth["MCP OAuth 2.1 + ext-auth"]
    S -->|"Async Approvals"| Tasks["MCP Tasks (io.modelcontextprotocol/tasks)"]
    S -->|"Exclusive Write Authority"| DB["Governed State + Policies + Conflict Ledger"]
    S -->|"accepted / adapted / negotiating / rejected"| A1
```

### 2.2 Why Direct Standard MCP Writes Break Down Across Authority Boundaries

When a shared workspace exposes granular write endpoints directly to heterogeneous callers:

1. **Capability & Trust Asymmetry**: An owning system cannot enforce which model or prompt every caller runs. Even when a server adds strict Zod enums and per-tool guards (*Strong Validated Standard MCP*), cheap or fast models still create duplicate `meeting_notes` pages, pick deprecated databases in ambiguous workspaces, and fail to gracefully degrade unverified claims into pending notes.
2. **Silent Cross-Team Conflicts**: Simple `If-Match` HTTP/ETag checks block stale concurrent writes with an opaque `409 Conflict`, but do not capture cross-team disagreements into a shared Conflicts Ledger or protect against fresh-ETag overwrites across team ownership boundaries.
3. **Read-Side Token Bloat & Hidden Workspace Taxonomy**: Callers pay tool-schema tax across 10–60 endpoints per turn, run blind discovery across legacy vs. canonical databases, ingest huge raw documents, and still miss unwritten governance rules.
4. **No Standardized Negotiation or Host Review Contract**: Any single MCP server *can* build ad-hoc counter-proposals inside custom tool `structuredContent`, but without a shared protocol contract every server invents its own payload shape—preventing MCP **hosts** from rendering uniform diff/conflict/approval UI and preventing **external agents** from relying on one consistent stewardship handshake.

### 2.3 Flagship Use Cases (One Wire Protocol)

| Pattern | Caller (`IntentClient`) | Authority (Gardener) (`IntentMcpServer`) |
| :--- | :--- | :--- |
| **Assistant → Gardener** *(flagship prototype)* | Personal or team assistant (cheap or frontier model) | Shared company wiki, knowledge graph, or workspace gardener |
| **Gardener ↔ Gardener** | CRM domain agent syncing an attested renewal | Wiki or Billing gardener reconciling canonical account records |
| **Workflow Bot → Release Gatekeeper** | CI/CD bot after PR merge | Release-governance authority enforcing QA & Security signoff |
| **Cross-Org Agent → Vendor Authority** | Customer procurement or support agent | Vendor ops authority negotiating SLA credits or delivery dates |

**Core Invariant**: *Calling agents express semantic intent and evidence; only the owning Authority (Gardener) commits state mutations.*

---

## 3. Naming & Composition with Official MCP (v0.1 → v0.2)

This specification evolved from early working name `ICP` (*Intent Context Protocol*, which collided with the Internet Computer Protocol) to **MCP Intents** (`org.mcpintents/intents`), matching official MCP extension naming (`MCP Apps`, `MCP Tasks`, `MCP Events`) and avoiding collision with `MCP-I` (MCP-Identity / `@kya-os/mcp-i`).

In **v0.2**, we deliberately cut everything official MCP already solves or that real autonomous agents ignore:

| Cut from v0.1 | Replaced By / Rationale in v0.2 |
| :--- | :--- |
| `intents/manifest` + required `intent://manifest` MCP Resources | **Dropped**. MCP Resources are application-controlled and widely ignored in autonomous tool loops. Discovery rides in MCP `initialize.instructions` + `policies` returned on `intents/get_context` (aligning with future [MCP Server Cards SEP-2127](https://modelcontextprotocol.io/seps/2127-mcp-server-cards)). |
| `intents/status` / `check_intent` + `deferred` / `withdrawn` outcomes | **Delegated to [MCP Tasks](https://modelcontextprotocol.io/extensions/tasks/overview)** (`io.modelcontextprotocol/tasks`, Stage: *Beta, to Core*). Long-running human reviews or async jobs compose cleanly with MCP Tasks instead of duplicating a second async state machine. `cancel` cleanly settles to `rejected`. |
| Untrusted `ActorIdentity` payload on requests | **Delegated to [MCP OAuth 2.1](https://modelcontextprotocol.io/specification/latest/basic/authorization) + [`ext-auth`](https://github.com/modelcontextprotocol/ext-auth)**. Self-reported `agentId` / `confidence` fields are spoofable wire clutter; servers read verified caller identity (`AuthContext`) from the MCP SDK's transport `extra.authInfo`. |
| 6 bloat enums (`EvidenceKind`, `urgency`, `AppliedChange.action`, `DeferralKind`, `ContextDepth`, `freshness.status`) | **Collapsed to plain strings & booleans**. The entire v0.2 spec has **literally 3 enums total** (`PolicySeverity`, `IntentOutcome`, `RespondAction`), cutting Layer-2 tool schema overhead by **45%** (`1,063 → 584` tokens/turn). |

---

## 4. Dual-Layer Architecture

### 4.1 Capability Negotiation (SEP-2133 Compatible)

- **Server Advertisement** (in `initialize` `capabilities.extensions`):
  ```json
  {
    "capabilities": {
      "tools": {},
      "extensions": {
        "org.mcpintents/intents": {
          "version": "0.2",
          "toolBridge": true,
          "maxNegotiationRounds": 3,
          "supportsDryRun": true
        }
      }
    },
    "instructions": "This MCP server is an Authority (Gardener) governed by MCP Intents (v0.2)..."
  }
  ```
- **Client Advertisement** (in `initialize` `capabilities.extensions`):
  ```json
  {
    "extensions": {
      "org.mcpintents/intents": {
        "version": "0.2"
      }
    }
  }
  ```
- **Graceful Degradation**:
  - **Intent-aware Client (`IntentClient`)**: Detects `org.mcpintents/intents` during `initialize` and sends native JSON-RPC `intents/*` requests directly (zero tool-schema tokens in context!).
  - **Stock MCP Host (Claude Code, Cursor, Codex, etc.)**: Ignores `capabilities.extensions`, reads `initialize.instructions`, and invokes the **3 bridged tools**. Both layers invoke the identical `IntentRuntime` and return identical validated payloads.

### 4.2 Mapping Between Layer 1 (Native Extension) and Layer 2 (Day-1 Bridge)

| Primitive | Layer 1: Native JSON-RPC Method | Layer 2: Day-1 Stock MCP Tool |
| :--- | :--- | :--- |
| **Gather Task Context (Read)** | `intents/get_context` | `get_context` |
| **Propose Semantic Intent (Write)** | `intents/propose` | `propose_intent` |
| **Respond to Negotiation** | `intents/respond` | `respond_to_intent` |

> **Schema Budget & Tool Annotations**: Layer 2 exposes strictly 3 lean tools (`824` tokens/turn in our hardened reference schema vs. `1,363` tokens/turn for a 10-tool Strong Validated Standard MCP server, `-40%`) with accurate MCP tool `annotations` (`get_context`: `readOnlyHint: true, idempotentHint: true`; `propose_intent` / `respond_to_intent`: `readOnlyHint: false, destructiveHint: false`), returning concise Markdown in `content` alongside typed JSON in `structuredContent`.

### 4.3 Why Standardize as an MCP Extension (Not Just Ad-Hoc Vendor Tools)?

Servers should start on **Day 1** with the **Layer 2 3-tool bridge**—zero host upgrade required. Standardizing the wire contract as an official MCP extension (`org.mcpintents/intents`) unlocks four capabilities that ad-hoc per-vendor tools cannot achieve:

1. **Uniform Host Review & Approval UX**: Instead of prompting users with raw JSON blobs ("Allow `notion_update_block`?"), any MCP host (Claude, ChatGPT, Cursor, Notion) can inspect `outcome`, `changes`, `adaptations`, `negotiation.conflicts`, and `counterProposal` (bound by `planHash`) to render one consistent, trustworthy Proposal / Diff / Conflict / Approve card—even before committing (`dryRun: true`).
2. **N×M Cross-Vendor Gardener Composition**: Just as HTTP standardized `409 Conflict`, `ETag`, and `If-Match` so any client composes with any server, standardizing `get_context` / `propose` / `respond` lets a Salesforce/Linear Gardener sync with a Notion/GitHub Gardener without custom glue per pair.
3. **Consistent Model Behavioral Prior**: When one canonical 3-primitive steward contract exists across workspaces, frontier and small models alike reliably follow `get_context -> propose -> respond` instead of guessing bespoke tool conventions per server.
4. **Portable Cross-Org Governance Receipts**: `IntentReceipt` (`intentId`, `revision`, `committedAt`, `policiesChecked`) establishes a uniform audit record for enterprise compliance across vendor boundaries.

---

## 5. Minimal Core Protocol Spec (3 Primitives · 4 Outcomes · 3 Enums)

### 5.1 The Only 3 Enums in MCP Intents v0.2

```ts
type PolicySeverity = "hard" | "soft";
type IntentOutcome  = "accepted" | "adapted" | "negotiating" | "rejected";
type RespondAction  = "accept_counter" | "revise" | "cancel";
```

### 5.2 Evidence (Zero Enum Overhead)

```ts
interface EvidenceItem {
  source: string;   // e.g. "Signed Order Form OF-2026-201" or "Security Pen-Test Bot SEC-2026-91"
  excerpt?: string; // Relevant quoted line or attestation summary
  uri?: string;     // Optional deep link or artifact URI
}
```

### 5.3 Primitive 1 — Read Side: `intents/get_context` (`get_context`)

**Request (`ContextRequest`):**
```ts
interface ContextRequest {
  intent: string;           // What the caller is trying to accomplish
  domains?: string[];       // Optional domain filter hints
  entityHints?: string[];   // Optional entity names / IDs
  maxItems?: number;        // Optional cap (1..25)
  tokenBudget?: number;     // Optional soft token budget hint
}
```

**Response (`ContextResponse`):**
```ts
interface ContextResponse {
  revision: string;                        // Workspace revision snapshot
  entityRevisions?: Record<string, string>; // Per-entity ETags (e.g. { "rm-sso": "rm-sso@1" })
  synthesis: string;                       // Curated, task-specific briefing
  items: Array<{
    entityId: string;
    domain: string;
    title: string;
    excerpt: string;
    relevance?: string;
    entityRevision?: string;               // Per-entity ETag for fine-grained OCC
    updatedAt: string;
    verified?: boolean;                    // Simple boolean; no multi-state freshness enum
  }>;
  policies: Array<{
    id: string;
    title: string;
    severity: "hard" | "soft";
    guidance: string;
  }>;
  conflicts: Array<{
    id: string;
    summary: string;
    entityIds: string[];
    positions: Array<{ claim: string; source: string; timestamp: string }>;
  }>;
  gaps: string[];
}
```

### 5.4 Primitive 2 — Write Side: `intents/propose` (`propose_intent`)

**Request (`ProposeIntentRequest`):**
```ts
interface ProposedOperation {
  entityId: string;     // Target entity ID when known
  field?: string;       // Optional specific field to mutate
  value?: unknown;      // Optional typed value
  ifMatch?: string;     // Optional per-entity ETag precondition
}

interface ProposeIntentRequest {
  goal: string;                            // Semantic change or action desired
  rationale: string;                       // Why this should happen
  details?: string;                        // Supporting prose, structured facts, or notes
  operations?: ProposedOperation[];        // Optional typed operations for deterministic M2M writes
  suggestedTargets?: string[];             // Advisory hints only; Authority owns placement
  evidence?: EvidenceItem[];               // Supporting citations or server-verifiable attestation IDs
  basedOnRevision?: string;                // Workspace revision observed from intents/get_context
  entityRevisions?: Record<string, string>; // Per-entity ETags observed from intents/get_context
  dryRun?: boolean;                        // Preview planned changes/adaptations without mutating state
  idempotencyKey?: string;                 // Principal-scoped key preventing duplicate commits on retry
}
```

### 5.5 Intent Lifecycle (4 Irreducible Outcomes)

```mermaid
stateDiagram-v2
    [*] --> evaluating : intents/propose
    evaluating --> accepted : Compliant & unambiguous (committed)
    evaluating --> adapted : Reshaped to fit policies (committed)
    evaluating --> negotiating : Conflict, missing evidence, or counter-proposal
    evaluating --> rejected : Violates hard policy / unsupported claim

    negotiating --> evaluating : intents/respond (revise)
    negotiating --> accepted : intents/respond (accept_counter)
    negotiating --> adapted : intents/respond (accept_counter)
    negotiating --> rejected : intents/respond (cancel) or maxRounds exceeded

    accepted --> [*]
    adapted --> [*]
    rejected --> [*]
```

**Response (`IntentResolution`):**
```ts
interface IntentResolution {
  intentId: string;
  outcome: "accepted" | "adapted" | "negotiating" | "rejected";
  summary: string;
  revision: string;
  dryRun?: boolean;

  changes?: Array<{
    entityId: string;
    summary: string;
    field?: string;
    before?: unknown;
    after?: unknown;
  }>;

  // REQUIRED (non-empty) when outcome === "adapted"
  adaptations?: Array<{
    policyId: string;
    description: string;
    reason: string;
  }>;

  // REQUIRED when outcome === "negotiating" (MUST be side-effect free prior to commit)
  negotiation?: {
    round: number;
    maxRounds: number;
    reason: string;
    questions?: Array<{ id: string; prompt: string; required: boolean }>;
    conflicts?: Array<{
      entityId: string;
      existingClaim: string;
      proposedClaim: string;
      existingSource?: string;
    }>;
    counterProposal?: {
      summary: string;
      plannedChanges: string[];
      tradeoffs?: string;
      planHash?: string;              // Stable hash binding accept_counter consent to this exact offer
      basedOnEntityRevision?: string; // Entity ETag re-verified before applying accept_counter
    };
  };

  // REQUIRED when outcome === "rejected"
  rejection?: {
    policyIds: string[];
    reasons: string[];
    guidance: string;
  };

  receipt?: {
    intentId: string;
    revision: string;
    committedAt: string;
    policiesChecked: string[];
  };
}
```

### 5.6 Primitive 3 — Negotiation: `intents/respond` (`respond_to_intent`)

```ts
interface RespondToIntentRequest {
  intentId: string;
  action: "accept_counter" | "revise" | "cancel";
  expectedPlanHash?: string; // Optional binding echo of counterProposal.planHash
  answers?: Record<string, string>;
  revisedGoal?: string;
  revisedDetails?: string;
  additionalEvidence?: EvidenceItem[];
  note?: string;
}
```

---

## 6. Security, Concurrency & Ecosystem Guarantees

1. **Zero Trust in Caller Self-Reporting & Evidence**: Caller identity comes exclusively from MCP's verified auth transport (`extra.authInfo` via OAuth 2.1 / `ext-auth`), never from request JSON. Authorities MUST verify evidence references against server-side registries or signed artifacts rather than trusting free-text strings.
2. **Responder Principal Ownership**: Only the authenticated principal who opened an intent (`intentId`) may call `intents/respond` on it; foreign or unauthenticated principals are rejected (`Forbidden`).
3. **Per-Entity Optimistic Concurrency (`entityRevisions`)**: Authorities return per-entity ETags (`entityRevisions`) alongside workspace `revision` so unrelated writes to other entities never trigger false conflicts. `accept_counter` MUST re-verify `basedOnEntityRevision` (and optional `expectedPlanHash`) before committing so a stale counter-proposal can never downgrade newer state.
4. **Side-Effect-Free Negotiation**: Returning `outcome: "negotiating"` MUST NOT mutate shared workspace state or persist conflict records prior to caller acceptance; cancelling (`action: "cancel"`) leaves workspace state 100% untouched.
5. **Principal-Scoped Idempotency with Payload Hashing**: Repeating `intents/propose` with the same `idempotencyKey` under the same authenticated principal replays the original `IntentResolution`; reusing the same key with a different payload hash MUST fail loudly rather than silently returning a mismatched receipt.
6. **Bounded Negotiation & Async Approvals via MCP Tasks**: `maxNegotiationRounds` (default `3`) guarantees finite termination. Long-running human reviews compose with standard [MCP Tasks](https://modelcontextprotocol.io/extensions/tasks/overview) (`io.modelcontextprotocol/tasks`, `working` → `input_required` → `completed`).

---

## 7. Honest Trade-Offs: When NOT to Use MCP Intents

| Use Case | Better Primitive | Why |
| :--- | :--- | :--- |
| **Shared company wiki, CRM, roadmap, ops store** | **MCP Intents** | Multi-agent writes, semantic invariants, institutional memory, heterogeneous callers |
| **Domain-to-domain sync & approval gates** | **MCP Intents** | Attested cross-boundary mutations, audit receipts, policy enforcement |
| **Swarm task claiming & parallel workstreams** | **Shared Boards** | Many-to-many peer coordination with leases and replies |
| **Single-player local tools / trivial single writes** | **Standard MCP** | No trust boundary; adding an Authority evaluation pass adds latency/tokens (measured honestly in `S7`) |
| **High-frequency telemetry / raw event ingestion** | **Direct API / Stream** | Sub-millisecond deterministic writes; per-event semantic evaluation doesn't fit |

---

## 8. End-to-End Wire Walkthrough (SAML SSO Release Gate)

Below is a complete 3-step exchange using the Day-1 Bridge (`tools/call` — Layer 1 sends the exact same `params` directly to `intents/get_context`, `intents/propose`, `intents/respond`):

### Step 1: Gather Context (`get_context`)
```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "method": "tools/call",
  "params": {
    "name": "get_context",
    "arguments": {
      "intent": "Check release readiness for Enterprise SAML SSO (rm-sso)",
      "entityHints": ["rm-sso"]
    }
  }
}
```
**Authority (Gardener) returns:**
```json
{
  "revision": "v1",
  "synthesis": "Enterprise SAML SSO (rm-sso) is in_progress (target 2026-09-15). QA signoff is pending.",
  "items": [{ "entityId": "rm-sso", "domain": "roadmap-db", "title": "Enterprise SAML SSO", "excerpt": "status=in_progress, qaSignoffBy=null", "relevance": "Matched entity hint", "updatedAt": "2026-09-10T18:00:00Z", "verified": true }],
  "policies": [{ "id": "pol-release-gate", "title": "QA Signoff Gate", "severity": "hard", "guidance": "Cannot mark shipped without QA/Security signoff evidence." }],
  "conflicts": [],
  "gaps": ["Missing QA/Security signoff for rm-sso"]
}
```

### Step 2: Propose Intent (`propose_intent`)
```json
{
  "jsonrpc": "2.0",
  "id": 2,
  "method": "tools/call",
  "params": {
    "name": "propose_intent",
    "arguments": {
      "goal": "Mark Enterprise SAML SSO (rm-sso) as shipped",
      "rationale": "All implementation PRs merged to main",
      "basedOnRevision": "v1",
      "evidence": []
    }
  }
}
```
**Authority (Gardener) enforces `pol-release-gate` and returns `negotiating`:**
```json
{
  "intentId": "int-a4f1b2c3",
  "outcome": "negotiating",
  "revision": "v1",
  "summary": "Cannot mark rm-sso shipped without QA/Security signoff (pol-release-gate).",
  "negotiation": {
    "round": 1,
    "maxRounds": 3,
    "reason": "Missing QA/Security signoff evidence.",
    "questions": [{ "id": "qa_approver", "prompt": "Who signed off QA/Security review?", "required": true }],
    "counterProposal": {
      "summary": "Transition rm-sso to 'qa_review' now and log PR completion.",
      "plannedChanges": ["Update rm-sso status to qa_review"],
      "tradeoffs": "Preserves release gate until QA attestation is attached."
    }
  }
}
```

### Step 3: Respond to Negotiation (`respond_to_intent`)
```json
{
  "jsonrpc": "2.0",
  "id": 3,
  "method": "tools/call",
  "params": {
    "name": "respond_to_intent",
    "arguments": {
      "intentId": "int-a4f1b2c3",
      "action": "accept_counter"
    }
  }
}
```
**Authority (Gardener) commits cleanly and returns `adapted` + audit `receipt`:**
```json
{
  "intentId": "int-a4f1b2c3",
  "outcome": "adapted",
  "revision": "v2",
  "summary": "Accepted counter-proposal: moved rm-sso to qa_review.",
  "changes": [{ "entityId": "rm-sso", "summary": "Set status='qa_review' pending QA signoff." }],
  "adaptations": [{ "policyId": "pol-release-gate", "description": "Set status to qa_review instead of shipped", "reason": "No QA signoff attached." }],
  "receipt": {
    "intentId": "int-a4f1b2c3",
    "revision": "v2",
    "committedAt": "2026-12-07T03:12:20.000Z",
    "policiesChecked": ["pol-release-gate"]
  }
}
```
