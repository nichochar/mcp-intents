# Agent-to-Agent Protocol Landscape & Lessons Learned

This document analyzes existing and historical agent communication protocols—and the 2025–2026 [Model Context Protocol (MCP)](https://modelcontextprotocol.io/specification/latest/architecture) extensions ecosystem—to ground the design of **MCP Intents** (`org.mcpintents/intents`, v0.2).

---

## 1. Three Topologies of Multi-Agent Systems

Most protocol debates blur together fundamentally different interaction shapes. In practice, agentic systems are separating into **three distinct topologies**:

| Topology | Interaction Pattern | Authority Boundary? | Right Primitive |
| :--- | :--- | :---: | :--- |
| **1. Agent → Tool** | Direct, deterministic function invocation (read file, run query, call calculator) | No — caller owns the invocation | **Standard MCP** |
| **2. Swarm ↔ Swarm** | Many-to-many peer coordination (claim tasks, post progress, hand off workstreams) | Peer-to-peer / shared queue | **Shared Boards & Feeds** |
| **3. Agent → Authority (Gardener)** | Crossing an ownership, policy, or shared-state boundary where the receiver—not the caller—owns invariants and final writes | **Yes — Authority (Gardener) owns state & policy** | **MCP Intents** |

### Flagship Motivating Pattern: Gardeners (and Beyond)

A vivid illustration of Topology #3 is the **Gardener** pattern—a dedicated domain agent tending a long-lived shared space like a company wiki, CRM, or codebase while heterogeneous callers (fast/cheap personal assistants, coding agents, or automation bots) interact with it (see [Butler agents and gardener agents](https://nicholascharriere.com/blog/butlers-and-gardeners/)).

The authority-boundary problem extends well beyond personal assistants:
- **Assistant → Gardener**: A personal or team assistant (possibly running on a cheap, fast model) updating a shared company wiki without creating duplicates, corrupting schemas, or clobbering peers.
- **Gardener ↔ Gardener (Domain Agent ↔ Domain Agent)**: A CRM agent syncing a verified contract renewal to a Wiki or Billing gardener with structured evidence attestations.
- **Workflow Bot → Release Gatekeeper**: A CI/CD bot proposing a production launch status change to a release-policy authority that enforces QA/Security signoff.
- **Cross-Org Agent → Vendor Authority**: A customer's procurement or support agent negotiating a schedule, refund, or SLA adjustment with a vendor's domain authority.

In *every* one of these cases, exposing direct write tools (`create_page`, `update_row`, `delete_doc`, `set_status`) puts **write authority on the wrong side of the boundary**. Software engineering solved this for codebases with the **Pull Request**: callers propose *what they intend to change and why*, and the owning authority decides whether, how, and when it lands.

---

## 2. 2026 MCP Extensions Ecosystem & What MCP Intents Reuses vs. Adds

Researching the live [MCP Extensions framework (SEP-2133)](https://modelcontextprotocol.io/extensions/overview) and [Client Support Matrix](https://modelcontextprotocol.io/extensions/client-matrix) shaped four crisp design choices in **MCP Intents v0.2**:

1. **Naming (`MCP Intents` / `org.mcpintents/intents`)**:
   - Official MCP extensions follow the clean naming family `MCP Apps`, `MCP Tasks`, `MCP Events`.
   - Early working name `ICP` collided with the Internet Computer Protocol; `MCP-I` already exists as *Model Context Protocol – Identity* (`@kya-os/mcp-i` / DIF). **MCP Intents** fits natively with zero collision.
2. **Compose with Official [MCP Tasks](https://modelcontextprotocol.io/extensions/tasks/overview) (`io.modelcontextprotocol/tasks`)**:
   - MCP Tasks (Stage: *Beta, to Core*, supported in Claude web, Claude Code, and Glean) already standardizes async lifecycles (`working`, `input_required`, `completed`, `failed`, `cancelled`, `tasks/get`, `tasks/cancel`).
   - Rather than duplicating an async state machine (`intents/status`, `check_intent`, `deferred`), MCP Intents v0.2 focuses strictly on synchronous intent evaluation & bounded negotiation and composes with MCP Tasks for long-running human reviews.
3. **Piggyback on [MCP OAuth 2.1](https://modelcontextprotocol.io/specification/latest/basic/authorization) + [`ext-auth`](https://github.com/modelcontextprotocol/ext-auth)**:
   - Official MCP auth extensions (`io.modelcontextprotocol/oauth-client-credentials`, `io.modelcontextprotocol/enterprise-managed-authorization`) deliver verified caller identity via the MCP SDK's `extra.authInfo`.
   - MCP Intents v0.2 removes untrusted `ActorIdentity` payloads from wire JSON completely.
4. **Never Depend on Passive MCP Resources**:
   - In production agent loops, MCP Resources are application-controlled and routinely ignored unless manually attached by the host UI.
   - MCP Intents v0.2 delivers discovery via `initialize.instructions` + `policies` inside `intents/get_context` (aligning with [MCP Server Cards SEP-2127](https://modelcontextprotocol.io/seps/2127-mcp-server-cards)), keeping Layer 2 to strictly **3 lean tools** (`get_context`, `propose_intent`, `respond_to_intent`).

---

## 3. Comparative Analysis of Other Protocols

### 3.1 Standard MCP (Granular Read/Write Tools)
- **Why MCP won**: Solved Day-1 developer pain with simple JSON-RPC 2.0 over stdio / Streamable HTTP, now governed under the Linux Foundation's Agentic AI Foundation.
- **Where Standard MCP write tools break down**:
  - **Write authority inversion**: Weak, hurried, or uncoordinated callers mutate shared state directly.
  - **Tool sprawl**: Real SaaS servers expose 10–60 granular tools, inflating per-turn schema tokens.
  - **Read-side blindness**: Callers guess search queries and pull raw documents without task-scoped synthesis, policies, or open conflicts.
  - **No adaptation or negotiation**: `tools/call` succeeds or errors; it cannot normalize messy intent (`adapted`) or offer a safe `counterProposal`.

### 3.2 Google Agent2Agent (A2A)
- **What it is**: Peer-to-peer inter-agent delegation protocol using `.well-known/agent-card.json` and a 9-state Task lifecycle over JSON-RPC / gRPC / HTTP.
- **Why grassroots adoption lagged MCP**: Demands a second protocol stack alongside MCP, models opaque task outsourcing rather than governed shared-state boundaries (`revision`, policies, `adapted`, conflict surfacing, receipts), and adds heavy 9-state persistence boilerplate.

### 3.3 IBM ACP (Agent Communication Protocol / BeeAI)
- **What it is**: REST + multipart MIME broker protocol for framework-to-framework routing, later merged under the Linux Foundation's A2A umbrella. Solved runtime plumbing, not semantic governance or write boundaries.

### 3.4 ANP (Agent Network Protocol)
- **What it is**: Decentralized P2P protocol built on W3C DIDs and JSON-LD semantic graphs. Repeats the Semantic Web trap—heavy decentralized identity machinery ahead of immediate developer utility.

### 3.5 Historical Precedent: FIPA-ACL & KQML (1990s–2000s)
- **What they were**: Speech-act languages with 22+ performatives and monolithic ontologies (KIF).
- **Three historical lessons MCP Intents v0.2 strictly enforces**:
  1. **Keep the wire surface tiny**: 3 primitives, 4 outcomes, 3 enums total, atomic `accept_counter`, and plain language + light schemas.
  2. **Avoid monolithic ontologies**: Express domain laws as concise, server-owned plain-language `policies` (`hard` / `soft`) backed by deterministic + LLM validation.
  3. **Bake in concurrency & idempotency**: First-class `revision` / `basedOnRevision`, `idempotencyKey`, and audit `receipt`s.

---

## 4. Summary Matrix

| Protocol / Pattern | Primary Topology | Runs Over Stock MCP Clients? | Governed Write Boundary & Concurrency | Negotiation & Adaptation | Adoption Friction |
| :--- | :--- | :---: | :---: | :---: | :--- |
| **Standard MCP** | Agent → Tool | Yes | None (caller mutates directly) | None (`ok` / `error`) | Very low |
| **Shared Boards** | Swarm ↔ Swarm | Optional | Task claims & leases | Freeform replies | Low |
| **Google A2A** | Peer ↔ Peer Outsourcing | No (separate protocol) | None (opaque tasks) | `INPUT_REQUIRED` loop | High |
| **IBM ACP** | Framework Router | No | None | Basic async runs | Medium (merged into A2A) |
| **ANP** | Decentralized P2P | No | None | Open-ended | Very high |
| **FIPA-ACL** | Symbolic Agents | No | None | 22 brittle performatives | Extreme (historical failure) |
| **MCP Intents (v0.2)** | **Agent → Authority (Gardener)** | **Yes (Dual-layer MCP)** | **First-class (`revision`, policies, conflicts, receipts)** | **First-class (`accepted`, `adapted`, `negotiating`, `rejected`)** | **Very low (3-tool bridge) + native SEP-2133 extension** |

---

## 5. Five Design Principles

1. **Stay completely agent-agnostic at the wire level.** Never bake personas into schemas; rely on MCP OAuth 2.1 / `ext-auth` for verified caller identity.
2. **Ride MCP's distribution—never demand a second protocol or passive Resources.** Every server ships a 3-tool Day-1 bridge (`584` schema tokens/turn) + native SEP-2133 extension (`org.mcpintents/intents`) over one `IntentRuntime`.
3. **Invert write authority across trust boundaries.** Callers propose semantic intents with evidence; the Authority (Gardener) owns all commits.
4. **Make `adapted` a first-class outcome.** Messy writes from cheap models should normalize and land cleanly in 1 round-trip instead of erroring out or triggering chat loops.
5. **Make the read side intent-driven too.** Task-scoped context curation (`intents/get_context`) cuts caller token waste by up to 75%, surfaces active policies and open conflicts upfront, and issues a `revision` token for optimistic concurrency.
