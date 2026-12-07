# MCP Intents v0.2 Conformance Checklist

| ID | Category | Normative Requirement (RFC 2119) | Reference Test Coverage | Status |
| :--- | :--- | :--- | :--- | :---: |
| `CONF-01` | Negotiation | Server advertises `capabilities.extensions["org.mcpintents/intents"]` with `{ version, toolBridge, maxNegotiationRounds }`. | `packages/sdk/test/protocol.test.ts` | PASS |
| `CONF-02` | Negotiation | Intent-aware client selects Layer 1 (`intents/*`) when compatible server capability is advertised. | `packages/sdk/test/protocol.test.ts` | PASS |
| `CONF-03` | Graceful Degradation | Stock MCP client (or `forceBridge: true`) interacts cleanly via strictly 3 bridge tools (`request_context`, `propose_intent`, `respond_to_intent`) + `initialize.instructions`. | `packages/sdk/test/protocol.test.ts` | PASS |
| `CONF-04` | Discovery | Server operates with zero required passive MCP Resources (`resources/read`). | `packages/sdk/src/intent-server.ts` | PASS |
| `CONF-05` | Dual-Layer Parity | Layer 1 JSON-RPC methods and Layer 2 `tools/call` (`structuredContent`) return schema-identical `ContextResponse` and `IntentResolution` objects. | `packages/sdk/test/protocol.test.ts` | PASS |
| `CONF-06` | Schema Minimalism | Wire schemas contain strictly 3 enums (`PolicySeverity`, `IntentOutcome`, `RespondAction`) and match `mcp-intents-v0.2.schema.json`. | `packages/spec/src/schemas.ts` | PASS |
| `CONF-07` | Bridge Rendering | Layer 2 `tools/call` returns both concise Markdown `content[0].text` and typed `structuredContent`. | `packages/sdk/src/intent-server.ts` | PASS |
| `CONF-08` | Error Separation | Domain outcomes `negotiating` and `rejected` return normal JSON-RPC results (`isError` omitted/false in Layer 2), reserving JSON-RPC errors for invalid params or unknown `intentId`. | `packages/sdk/test/protocol.test.ts` | PASS |
| `CONF-09` | Lifecycle | `adapted` outcomes MUST populate non-empty `adaptations[]` with `{ policyId, description, reason }` and emit committed `changes[]`. | `packages/garden-wiki/test/wiki-gardener.test.ts` (S1, S3, S4) | PASS |
| `CONF-10` | Lifecycle | `negotiating` outcomes MUST populate `negotiation` with `round`, `maxRounds`, `reason`, and optional `questions`/`conflicts`/`counterProposal` without committing canonical state. | `packages/garden-wiki/test/wiki-gardener.test.ts` (S2, S4) | PASS |
| `CONF-11` | Negotiation | `respond_to_intent` with `action: "accept_counter"` applies the offered counter-proposal atomically and emits a `receipt`. | `packages/garden-wiki/test/wiki-gardener.test.ts` (S4) | PASS |
| `CONF-12` | Negotiation | `respond_to_intent` with `action: "cancel"` settles to `outcome: "rejected"` (`policyIds: ["caller-cancelled"]`) without mutating state. | `packages/sdk/test/protocol.test.ts` | PASS |
| `CONF-13` | Bounded Rounds | `respond_to_intent` with `action: "revise"` exceeding `maxNegotiationRounds` deterministically settles to `outcome: "rejected"` (`policyIds: ["governance-max-rounds"]`). | `packages/sdk/test/protocol.test.ts` | PASS |
| `CONF-14` | Terminal Guard | Calling `respond_to_intent` on an already terminal (`accepted`, `adapted`, `rejected`) or unknown `intentId` throws / returns `-32602`. | `packages/sdk/src/intent-runtime.ts` | PASS |
| `CONF-15` | Concurrency | Supplying stale `basedOnRevision !== currentRevision` triggers conflict evaluation and prevents silent overwrites of contradictory updates. | `packages/garden-wiki/test/wiki-gardener.test.ts` (S2) | PASS |
| `CONF-16` | Idempotency | Replaying `intents/propose` with an identical `idempotencyKey` returns the original `IntentResolution` without double-committing. | `packages/sdk/test/protocol.test.ts` | PASS |
| `CONF-17` | Security / Auth | Wire request schemas accept zero self-reported `actor`/`agentId`/`role` fields; `AuthContext` is extracted solely from verified transport `extra.authInfo` (or local `defaultAuth`). | `packages/sdk/src/intent-server.ts` | PASS |
| `CONF-18` | Audit Receipts | Every committed intent (`accepted` or `adapted`) records an immutable `receipt` (`intentId`, `revision`, `committedAt`, `policiesChecked`). | `packages/garden-wiki/test/wiki-gardener.test.ts` (S1–S7) | PASS |
