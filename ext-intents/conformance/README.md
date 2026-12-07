# MCP Intents Conformance Suite

Per [SEP-2484: Conformance Tests Required for Final SEPs](https://modelcontextprotocol.io/seps/2484-conformance-tests-required-for-final-seps) and [SEP-3392: Extension Lifecycle](https://modelcontextprotocol.io/seps/3392-extension-lifecycle), graduating **MCP Intents** from **Beta** to **Stable** requires machine-verifiable conformance scenarios validated against at least two independent, interoperating implementations.

## Running the Reference Conformance Tests

The reference TypeScript implementation (`@icp/spec`, `@icp/sdk`, `@icp/garden-wiki`, `@icp/evals`) validates all normative requirements in [`checklist.md`](./checklist.md) over real MCP `InMemoryTransport`:

```bash
# From the repository root:
pnpm build
pnpm typecheck
pnpm test
pnpm eval
```

## Conformance Categories

1. **Capability Negotiation & Graceful Degradation** (`CONF-01` – `CONF-04`): Verifies `org.mcpintents/intents` advertisement, version mismatch fallback, Day-1 3-tool bridge registration, and zero reliance on passive MCP Resources.
2. **Dual-Layer Parity & Schema Compliance** (`CONF-05` – `CONF-08`): Verifies Layer 1 (`intents/*`) and Layer 2 (`request_context`, `propose_intent`, `respond_to_intent`) share one `IntentRuntime`, produce identical validated JSON Schema payloads, and restrict wire enums strictly to the 3 normative enums.
3. **Lifecycle, Concurrency & Idempotency** (`CONF-09` – `CONF-14`): Verifies all 4 outcomes (`accepted`, `adapted`, `negotiating`, `rejected`), atomic `accept_counter`, deterministic `cancel`, `maxNegotiationRounds` termination, terminal-intent response rejection, `basedOnRevision` stale conflict detection, and `idempotencyKey` deduplication.
4. **Security & Composition** (`CONF-15` – `CONF-18`): Verifies verified transport auth (`extra.authInfo`) identity propagation with zero untrusted `actor` payload, hard-policy deterministic gating (ARR evidence gate, QA release gate, ADR preservation), and audit `receipt` emission.

See [`checklist.md`](./checklist.md) for the complete 18-check matrix mapped to passing tests.
