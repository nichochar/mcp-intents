# Security Policy

## Architectural Security Model

MCP Intents is designed specifically for **crossing ownership, policy, and trust boundaries** between calling agents and governed Authorities (Gardeners). Implementations MUST uphold five normative security invariants:

1. **Zero Trust in Self-Reported Caller Identity**: The MCP Intents wire schema intentionally omits any `actor`, `agentId`, `role`, or `confidence` fields on request payloads. Servers MUST derive caller identity and authorization scopes exclusively from transport-layer authentication via [MCP Authorization (OAuth 2.1)](https://modelcontextprotocol.io/specification/latest/basic/authorization) and [`ext-auth`](https://github.com/modelcontextprotocol/ext-auth) (`extra.authInfo` in `@modelcontextprotocol/sdk`).
2. **Exclusive Write Authority**: Callers propose semantic goals, rationale, and evidence. Only the Authority executes mutations against underlying databases, pages, or APIs. `suggestedTargets` MUST be treated strictly as advisory hints and validated against caller permissions and canonical routing rules.
3. **Deterministic Guardrails Around Semantic Evaluation**: Hard policies (`severity: "hard"`) such as release gates, evidence gates, schema typing, and append-only audit logs SHOULD be enforced with deterministic code guards in addition to any LLM-assisted semantic extraction, protecting against prompt injection inside `goal`, `rationale`, `details`, or `evidence.excerpt`.
4. **Bounded Resource Consumption**: Servers MUST enforce `maxNegotiationRounds` (default `3`, max `10`) and reject further `revise` attempts once exceeded, preventing infinite negotiation loops or token-exhaustion DoS attacks.
5. **Auditability & Replay Safety**: Every committed mutation (`accepted` or `adapted`) SHOULD return an immutable `receipt` containing `intentId`, `revision`, `committedAt`, and `policiesChecked`. Servers MUST honor `idempotencyKey` to prevent duplicate side effects under transport retries.

## Reporting a Vulnerability

Please report security vulnerabilities in the MCP Intents specification or reference SDKs privately rather than opening public GitHub issues:

- For issues in this experimental repository or reference SDK, contact the maintainers listed in [`MAINTAINERS.md`](./MAINTAINERS.md) via GitHub Private Vulnerability Reporting (Security Advisories).
- For vulnerabilities impacting the core Model Context Protocol or official MCP SDKs, follow the [Model Context Protocol Security Policy](https://github.com/modelcontextprotocol/modelcontextprotocol/blob/main/SECURITY.md).
