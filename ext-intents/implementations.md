# MCP Intents — Implementations & Beta Feedback Tracker

> Per [SEP-3392: Extension Lifecycle](https://modelcontextprotocol.io/seps/3392-extension-lifecycle) (Step 6: *Gather evidence*), this document maintains an honest public registry of known implementations, host interoperability status, and real-world feedback collected during Experimental and Beta stages.

---

## Stage Progress & Graduation Criteria

| Requirement (SEP-3392 / SEP-2484) | Target Stage | Current Status |
| :--- | :--- | :--- |
| Formal RFC 2119 specification in `specification/experimental/` | Experimental | **Draft (`v0.2`)** — hardened after 5-model adversarial review |
| At least 1 reference implementation built on an official MCP SDK (`@modelcontextprotocol/sdk`) | Required before Beta SEP review | **Complete** (`@icp/spec`, `@icp/sdk`, `@icp/garden-wiki` — 23/23 Vitest tests incl. 11 adversarial probes) |
| Empirical evaluation across safety, concurrency, routing, efficiency & trade-offs | Supporting evidence for SEP | **Simulated 3-arm harness complete** (8 scenarios: Naive MCP 45% → Strong Validated MCP 75% → MCP Intents 100%; live LLM eval runs pending) |
| Extensions Track SEP accepted by MCP Core Maintainers | Entry to Beta | **Draft** ([`sep/SEP-DRAFT-mcp-intents.md`](./sep/SEP-DRAFT-mcp-intents.md)) — not yet submitted |
| 2 independent, interoperating implementations (at least 1 client-side, 1 server-side) | Required for Stable | **In progress** (1 TypeScript reference pair; seeking 2nd independent impl in Python/Go/Rust or an independent MCP host) |
| Merged MCP conformance test scenario (`conformance/`) | Required for Stable (SEP-2484) | **Draft checklist & local test suite** — not yet merged into upstream MCP conformance runner |

---

## Known Implementations

### SDKs & Reference Servers

| Implementation | Role | Language / Base SDK | Extension Version | Layer 1 (Native) | Layer 2 (3-Tool Bridge) | Repository / Notes |
| :--- | :--- | :--- | :---: | :---: | :---: | :--- |
| **`@icp/sdk` (`IntentMcpServer` + `IntentClient`)** | Reference Server & Client SDK | TypeScript (`@modelcontextprotocol/sdk` `^1.32.2`) | `0.2` | Yes | Yes | Dual-layer over single `IntentRuntime`; OAuth `extra.authInfo` ownership checks; principal-scoped idempotency with payload hashing; `planHash` binding; `dryRun` support; tool `annotations`. |
| **`@icp/garden-wiki` (Company Wiki Gardener)** | Reference Authority Server | TypeScript (`@icp/sdk`) | `0.2` | Yes | Yes | Notion-like workspace tending Accounts DB, Roadmap DB, ADRs & Handbooks with server-side OrderForm/QA registries and per-entity ETags; pairs with Naive & Strong Validated Standard MCP baselines. |
| *Notion Workspace Gardener (Internal Pilot)* | Production Authority Target | TypeScript | `0.2` | Planned | Planned | Target Step 1 internal pilot starting via Day-1 3-tool bridge before seeking native host UX support. |
| *Python SDK (`mcp-ext-intents`)* | Independent SDK *(Seeking contributor)* | Python (`mcp`) | `0.2` | Planned | Planned | Target 2nd independent implementation for Beta → Stable graduation. |

---

## MCP Client & Host Interoperability Matrix

Because MCP Intents is **dual-layer**, stock MCP hosts can adopt **Layer 2** (3 standard MCP tools + `initialize.instructions`) without client upgrades, while hosts adopting **Layer 1** can render uniform proposal/diff/conflict/approval UI and eliminate per-turn tool schema overhead.

| MCP Client / Host | Layer 2 (Day-1 3-Tool Bridge) | Layer 1 (`org.mcpintents/intents` Native) | Notes |
| :--- | :---: | :---: | :--- |
| **MCP Intents Reference `IntentClient`** | Tested (CI) | Tested (CI) | Auto-negotiates `org.mcpintents/intents` (`0.2*` version check) when advertised; falls back cleanly to Layer 2 bridge when `forceBridge: true` or server lacks extension. |
| **Stock `@modelcontextprotocol/sdk` `Client`** | Tested (CI) | N/A | Verified across all 8 scenarios in `@icp/evals` over `InMemoryTransport`. |
| **Claude Code** | Standard MCP compatible *(untested)* | Not implemented | Compatible via standard MCP tool calling (`get_context`, `propose_intent`, `respond_to_intent`) + `initialize.instructions`; live host integration test pending. |
| **Claude Desktop / claude.ai** | Standard MCP compatible *(untested)* | Not implemented | Compatible via standard MCP tool calling + Markdown `content` / `structuredContent`; live host integration test pending. |
| **Cursor** | Standard MCP compatible *(untested)* | Not implemented | Compatible via stdio or Streamable HTTP MCP server configuration; live host integration test pending. |
| **OpenAI Agents SDK / Codex** | Standard MCP compatible *(untested)* | Not implemented | Compatible via standard MCP tool server transport; live LLM eval runs pending (`pnpm eval:live`). |
| **Notion AI / Notion MCP Connectors** | Planned Pilot | Target Native | Primary Step 1 internal pilot environment for Assistant → Gardener and CRM → Wiki workflows. |

---

## Feedback & Design Iteration Log

| Date | Source | Feedback Summary | Resolution in Spec & Reference Code |
| :--- | :--- | :--- | :--- |
| 2026-12 | Internal Protocol Review (v0.1 → v0.2) | Early working name `ICP` collided with Internet Computer Protocol; `MCP-I` collided with MCP-Identity (`@kya-os/mcp-i`). | Renamed to **MCP Intents** (`org.mcpintents/intents`), matching official `MCP Apps` / `MCP Tasks` / `MCP Events` family. |
| 2026-12 | Internal Protocol Review (v0.1 → v0.2) | Requiring `intent://manifest` MCP Resources fails in autonomous agent loops because hosts treat Resources as user-attached context. | Dropped required MCP Resources; moved discovery to `initialize.instructions` + `intents/get_context` `policies`, aligned with SEP-2127 Server Cards. |
| 2026-12 | MCP Ecosystem Audit (v0.1 → v0.2) | Custom `intents/status` / `deferred` state machine duplicated official `io.modelcontextprotocol/tasks` (`MCP Tasks`). | Removed async polling from MCP Intents; formally delegated long-running & human approvals to MCP Tasks. |
| 2026-12 | Security Review (v0.1 → v0.2) | Untrusted `ActorIdentity` fields in tool arguments are spoofable by calling LLMs and waste schema tokens. | Removed caller identity from wire params; bound `AuthContext` exclusively to MCP OAuth 2.1 / `ext-auth` (`extra.authInfo`). |
| 2026-12 | Naming Ergonomics Review | `context` / `intents/context` was too vague next to MCP context terminology. | Renamed everywhere to **`get_context`** / **`intents/get_context`**. |
| 2026-12 | 5-Model Cross-Provider Adversarial Review (`Gemini 4 Neon`, `Claude Fable 5.2`, `Claude Opus 5.5`, `GPT-6.2 Astra`, `GPT-6.2 Sol`) | Flagged: (1) missing non-strawman validated CRUD baseline in evals; (2) workspace-global revision causing false conflicts; (3) principal ownership & idempotency holes; (4) mutable `negotiating` state & stale `accept_counter` downgrades; (5) unverified free-text evidence acceptance; (6) stale Markdown page headers on S6 renewal sync; (7) need for optional typed `operations[]`, `dryRun`, `planHash`, and tool `annotations`; (8) premature "Verified" host claims. | Hardened `@icp/spec`, `@icp/sdk`, and `@icp/garden-wiki` (`entityRevisions`, `operations[]`, `dryRun`, `planHash`, responder ownership, payload-hashed principal idempotency, server-side OrderForm/QA registries, atomic Markdown header sync, side-effect-free `negotiating`, tool `annotations`); added 11 adversarial probe tests + 3-arm eval (`Strong Validated MCP` + `S8`); corrected host matrix honesty. |

### Submitting New Implementations or Feedback

Open an issue or PR updating this table with:
1. Implementation name, language/SDK, and repository URL.
2. Whether verification was via local `InMemoryTransport` CI or live host testing.
3. Production or evaluation feedback (especially around host-rendered diff/approval UX, negotiation round limits, and `MCP Tasks` composition).
