# MCP Intents Specification (Experimental · v0.2)

> **Stage:** Experimental (`specification/experimental/intents/`). Subject to change without notice per [SEP-3392](https://modelcontextprotocol.io/seps/3392-extension-lifecycle).

- **Extension Identifier**: `org.mcpintents/intents` *(proposed official identifier upon Beta SEP acceptance: `io.modelcontextprotocol/intents`)*
- **Extension Version**: `0.2`
- **Target Core Revisions**: MCP `2026-07-28` (stateless `server/discover` + `_meta["io.modelcontextprotocol/clientCapabilities"]`) and MCP `2025-11-25` (initialization-based `capabilities.extensions`)
- **Normative Document**: [`intents.mdx`](./intents.mdx) (RFC 2119)

## Contents

| Artifact | Path | Description |
| :--- | :--- | :--- |
| **Formal Specification** | [`intents.mdx`](./intents.mdx) | Normative RFC 2119 specification covering negotiation, dual-layer mapping, 3 primitives, 4 outcomes, concurrency, idempotency, security, and MCP Tasks composition. |
| **JSON Schema Bundle** | [`schema/mcp-intents-v0.2.schema.json`](./schema/mcp-intents-v0.2.schema.json) | Machine-generated JSON Schema (Draft 2020-12) exported directly from `@icp/spec` Zod definitions. |
| **Wire Examples** | [`examples/`](./examples/) | Complete JSON-RPC 2.0 traces for `2026-07-28` & `2025-11-25` negotiation, Layer 1 vs Layer 2 SAML release gate, CRM → Notion Gardener sync, and MCP Tasks async approval. |

## Wire Summary

| Primitive | Layer 1 (Native Extension) | Layer 2 (Day-1 Bridge Tool) | Direction |
| :--- | :--- | :--- | :--- |
| Gather Task Context | `intents/context` | `request_context` | Client → Server |
| Propose Semantic Intent | `intents/propose` | `propose_intent` | Client → Server |
| Respond to Negotiation | `intents/respond` | `respond_to_intent` | Client → Server |

### The 3 Enums

- `PolicySeverity`: `"hard" | "soft"`
- `IntentOutcome`: `"accepted" | "adapted" | "negotiating" | "rejected"`
- `RespondAction`: `"accept_counter" | "revise" | "cancel"`
