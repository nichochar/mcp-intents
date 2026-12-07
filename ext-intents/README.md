# MCP Intents (`experimental-ext-intents`)

> #### **Status:** Experimental. This work is for prototyping and feedback only, and is not an accepted or official MCP extension.

The Model Context Protocol (MCP) core specification is defined in the [main specification repository](https://github.com/modelcontextprotocol/modelcontextprotocol/tree/main/docs/specification). This repository contains the **MCP Intents** extension (`org.mcpintents/intents`, proposed for upstream adoption as `io.modelcontextprotocol/intents`), a minimal, agent-agnostic, dual-layer protocol extension for **Agent → Authority (Gardener)** communication across ownership, policy, and shared-state boundaries.

This extension follows the official Model Context Protocol extension design principles ([SEP-2133](https://modelcontextprotocol.io/extensions/overview), [SEP-3392](https://modelcontextprotocol.io/seps/3392-extension-lifecycle)):

- **Optional** — Implementations choose whether to adopt MCP Intents; per MCP extension policy, extensions are disabled by default and require explicit opt-in.
- **Additive** — Adds 3 typed JSON-RPC methods (`intents/context`, `intents/propose`, `intents/respond`) without modifying or breaking core MCP functionality, and degrades gracefully to a Day-1 3-tool Standard MCP bridge (`request_context`, `propose_intent`, `respond_to_intent`).
- **Composable** — Piggybacks on [MCP Authorization (OAuth 2.1)](https://modelcontextprotocol.io/specification/latest/basic/authorization) + [`ext-auth`](https://github.com/modelcontextprotocol/ext-auth) for verified caller identity and delegates long-running/human approvals to [MCP Tasks](https://modelcontextprotocol.io/extensions/tasks/overview) (`io.modelcontextprotocol/tasks`).
- **Versioned with the core protocol** — Follows the SEP-3392 stage directory layout and supports both MCP `2026-07-28` capability negotiation (`server/discover` + `_meta["io.modelcontextprotocol/clientCapabilities"]`) and `2025-11-25` initialization-based negotiation (`initialize` `capabilities.extensions`).

---

## Extension Stage & Repository Layout

Per [SEP-3392: Extension Lifecycle](https://modelcontextprotocol.io/seps/3392-extension-lifecycle), the directory holding an extension's specification indicates its lifecycle stage: `specification/experimental/`, `specification/beta/`, `specification/stable/`, or `specification/archived/`.

| Extension | Identifier | Stage | Intended Destination | Specification |
| :--- | :--- | :--- | :--- | :--- |
| **MCP Intents** | `org.mcpintents/intents` *(proposed: `io.modelcontextprotocol/intents`)* | **Experimental** | Stable (with optional future Core promotion) | [`specification/experimental/intents/intents.mdx`](./specification/experimental/intents/intents.mdx) |

### Directory Structure

```text
ext-intents/
├── specification/
│   ├── experimental/
│   │   └── intents/
│   │       ├── README.md                           # Quick index & summary
│   │       ├── intents.mdx                         # Formal RFC 2119 specification (v0.2)
│   │       ├── schema/
│   │       │   └── mcp-intents-v0.2.schema.json    # Machine-generated JSON Schema (Draft 2020-12)
│   │       └── examples/                           # Normative JSON-RPC 2.0 wire traces
│   ├── beta/                                       # Target after Extensions Track SEP acceptance
│   ├── stable/                                     # Target after 2nd SEP + interop + conformance
│   └── archived/                                   # Target if promoted into core MCP
├── sep/
│   └── SEP-DRAFT-mcp-intents.md                    # Ready-to-submit Extensions Track SEP
├── conformance/
│   ├── README.md                                   # Conformance test runner & SEP-2484 alignment
│   └── checklist.md                                # 18-check conformance verification matrix
├── docs/                                           # Mintlify-compatible docs (docs.json + MDX)
├── website/                                        # Standalone deployable static docs site (Vite)
├── implementations.md                              # Public implementations & Beta feedback log
├── MAINTAINERS.md                                  # Extension maintainers & working group alignment
├── SECURITY.md                                     # Security model & vulnerability reporting
└── LICENSE                                         # MIT License
```

---

## Protocol Overview (3 Primitives · 4 Outcomes · 3 Enums)

Rather than exposing granular write endpoints (`create_page`, `update_row`, `delete_doc`, `set_status`) directly across trust or ownership boundaries, an **Authority (Gardener)** exposes strictly **3 primitives** over one shared `IntentRuntime`:

| Primitive | Layer 1: Native Extension Method | Layer 2: Day-1 Stock MCP Tool | Purpose |
| :--- | :--- | :--- | :--- |
| **Read Context** | `intents/context` | `request_context` | Request task-scoped briefing, governing policies, open conflicts, and optimistic concurrency `revision`. |
| **Propose Change** | `intents/propose` | `propose_intent` | Propose a semantic goal, rationale, `basedOnRevision`, and supporting `evidence`. Only the Authority commits state. |
| **Negotiate** | `intents/respond` | `respond_to_intent` | Continue a `negotiating` intent via `accept_counter`, `revise`, or `cancel`, bounded by `maxNegotiationRounds`. |

- **4 Irreducible Outcomes**: `accepted` · `adapted` · `negotiating` · `rejected`
- **3 Enums Total**: `PolicySeverity` (`hard` | `soft`), `IntentOutcome`, `RespondAction` (`accept_counter` | `revise` | `cancel`)
- **Empirical Evidence (7-Scenario Benchmark)**: On a Notion-like shared company workspace (Accounts DB, Roadmap DB, ADRs, Handbooks) tested over real MCP `InMemoryTransport`, MCP Intents raised shared-space integrity from **48% (9/18 checks) → 100% (18/18 checks)**, reduced per-turn tool schema overhead by **45% (1,063 → 584 tokens)**, reduced caller tokens by **38%**, and reduced combined Caller + Authority tokens by **6%** (including **-75%** on cross-domain briefings), while honestly documenting the single-player trivial-write trade-off (`S7`).

---

## Reference Implementations

See [`implementations.md`](./implementations.md) for the live Beta-readiness tracking matrix and feedback log.

| Component | Package / Path | Layer Support | Status |
| :--- | :--- | :--- | :--- |
| TypeScript Spec & JSON Schema | `@icp/spec` (`../packages/spec`) | Layer 1 + Layer 2 schemas | Prototype (passing tests) |
| TypeScript Dual-Layer SDK | `@icp/sdk` (`../packages/sdk`, built on `@modelcontextprotocol/sdk`) | Layer 1 Native + Layer 2 Bridge | Prototype (passing tests) |
| Reference Authority (Company Wiki) | `@icp/garden-wiki` (`../packages/garden-wiki`) | Dual-layer + 10-tool CRUD baseline | Prototype (passing tests) |
| 7-Scenario Benchmark Harness | `@icp/evals` (`../packages/evals`) | Real MCP `InMemoryTransport` | Passing (7/7 scenarios) |

---

## Documentation Site

This repository ships **both**:
1. **Standalone deployable static docs site** in [`./website/`](./website/) — faithful to `modelcontextprotocol.io`'s aesthetic, deployable immediately to Vercel, Cloudflare Pages, or GitHub Pages with zero paid dependencies:
   ```bash
   cd website
   pnpm install
   pnpm build
   pnpm preview
   ```
2. **Mintlify-compatible source** in [`./docs/`](./docs/) (`docs.json` + `.mdx`) — ready to drop directly into Mintlify or submit as a documentation PR to `modelcontextprotocol/modelcontextprotocol` (`docs/extensions/intents/`).

---

## Governance

This extension is prepared to follow [Model Context Protocol Governance](https://modelcontextprotocol.io/community/governance) and the [Creating Extensions](https://modelcontextprotocol.io/extensions/overview#creating-extensions) lifecycle defined in [SEP-3392](https://modelcontextprotocol.io/seps/3392-extension-lifecycle):

1. **Prototype** *(Current stage)*: Experimental specification, reference `@modelcontextprotocol/sdk` implementation, conformance checklist, and empirical evaluation.
2. **Propose Beta**: Submit [`sep/SEP-DRAFT-mcp-intents.md`](./sep/SEP-DRAFT-mcp-intents.md) as an **Extensions Track SEP** with sponsoring Working Group / Interest Group.
3. **Publish Beta & Gather Evidence**: Move specification to `specification/beta/`, track independent implementations in [`implementations.md`](./implementations.md), and merge conformance scenarios ([SEP-2484](https://modelcontextprotocol.io/seps/2484-conformance-tests-required-for-final-seps)).
4. **Stabilize or Promote**: Second Extensions Track SEP to `specification/stable/` (with 2+ independent interoperating implementations) or Standards Track SEP into core MCP.

See [`MAINTAINERS.md`](./MAINTAINERS.md) for current maintainers and working group alignment.

## Policies

This repository aligns with standard Model Context Protocol project policies:

- [Code of Conduct](https://github.com/modelcontextprotocol/modelcontextprotocol/blob/main/CODE_OF_CONDUCT.md)
- [Contributing Guidelines](https://github.com/modelcontextprotocol/modelcontextprotocol/blob/main/CONTRIBUTING.md)
- [Security Policy](./SECURITY.md)
- [License (MIT)](./LICENSE)
