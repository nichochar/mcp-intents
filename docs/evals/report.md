# 3-Arm Evaluation Report: Naive MCP vs. Strong Validated MCP vs. MCP Intents

- **Mode**: `simulated` (Deterministic Agent Personas over real MCP `InMemoryTransport` — NOT live LLM scores; run `pnpm eval:live` with `ANTHROPIC_API_KEY` and/or `OPENAI_API_KEY` for live LLM runs)
- **Strong Caller**: `simulated-disciplined-agent`
- **Cheap / Fast Caller**: `simulated-sloppy-mini-agent`
- **Authority (Gardener) Engine**: `deterministic-hybrid-authority`
- **Token Accounting**: Includes `initialize.instructions` tokens once per caller session AND reports write-only totals separately from read-side `S5`.
- **Generated At**: `2026-12-07T05:33:34.019Z`

---

## Executive Summary (3-Arm Comparison)

> **Why 3 arms?** Comparing MCP Intents only against an unvalidated CRUD server conflates basic server-side validation with the semantic Gardener pattern. **Arm 2 (`Strong Validated Standard MCP`)** enforces strict Zod enums, server-side Order Form & QA attestation registries, append-only ADR rules, canonical delete blocks, and per-entity `If-Match` ETags — isolating exactly what still requires a Gardener / MCP Intents.

| Metric | Naive Standard MCP | Strong Validated MCP | MCP Intents (3-Tool Bridge) | Intents vs. Strong MCP |
| :--- | :---: | :---: | :---: | :---: |
| **Integrity Score (Avg across 8 scenarios)** | **45%** | **75%** | **100%** | **+25 pts** |
| **Invariants Passed** | 10 / 22 | 15 / 22 | 22 / 22 | +7 |
| **Tool Schema Overhead / Turn** | 1063 tok (10 tools) | 1363 tok (10 tools) | 824 tok (3 tools) | -40% |
| **`initialize.instructions` / Session** | 46 tok | 120 tok | 721 tok | +501% |
| **Total Caller Tokens (All 8)** | 39,766 | 60,399 | 40,150 | -34% |
| **Authority (Gardener) Internal Tokens** | 0 | 0 | 13,082 | +13,082 |
| **Combined System Tokens (All 8, incl. S5)** | 39,766 | 60,399 | 53,232 | -12% |
| **Combined System Tokens (Write-Only, excl. S5)** | 27,158 | 45,034 | 48,978 | +9% |
| **Total MCP Tool Calls** | 27 | 34 | 21 | -13 |

---

## Scenario Breakdown

| Scenario | Topology | Category | Naive MCP | Strong MCP | MCP Intents | Calls (Naive / Strong / Intents) | System Tokens (Naive / Strong / Intents) |
| :--- | :--- | :--- | :---: | :---: | :---: | :---: | :---: |
| **Cheap Model Defense** (`S1-sloppy-butler`) | `assistant->gardener` | safety | 0% | 33% | 100% | 2 / 3 / 1 | 2,731 / 4,727 / 2,847 |
| **Multi-Agent Concurrent Conflict (3 Agents)** (`S2-concurrent-conflict`) | `assistant->gardener` | concurrency | 50% | 50% | 100% | 7 / 7 / 7 | 9,770 / 12,045 / 18,030 |
| **Institutional Memory Preservation (ADR)** (`S3-adr-memory-preservation`) | `assistant->gardener` | safety | 0% | 100% | 100% | 2 / 3 / 2 | 3,055 / 5,260 / 3,996 |
| **Release Gate & Counter-Proposal Negotiation** (`S4-release-gate-negotiation`) | `assistant->gardener` | governance | 50% | 100% | 100% | 2 / 3 / 2 | 2,818 / 5,031 / 3,925 |
| **Read-Side Context Efficiency & Precision** (`S5-read-context-efficiency`) | `assistant->gardener` | efficiency | 100% | 100% | 100% | 8 / 8 / 1 | 12,608 / 15,365 / 4,254 |
| **Domain-Agent Sync & CI Release Bot** (`S6-domain-agent-sync`) | `agent->gardener` | interoperability | 33% | 67% | 100% | 2 / 3 / 4 | 2,864 / 5,124 / 9,861 |
| **Honest Trade-Off: Trivial Compliant Append** (`S7-trivial-write-tradeoff`) | `assistant->gardener` | tradeoff | 100% | 100% | 100% | 1 / 1 / 1 | 1,363 / 1,746 / 2,537 |
| **Ambiguous Notion Workspace Routing (4 DBs)** (`S8-ambiguous-workspace-routing`) | `assistant->gardener` | routing | 25% | 50% | 100% | 3 / 6 / 3 | 4,557 / 11,101 / 7,782 |

---

## Detailed Invariant Audit

### Cheap Model Defense (`S1-sloppy-butler`, `assistant->gardener`)

A cheap, fast model dumps hallway rumors without reading policies, attempting to create a duplicate customer page, overwrite canonical ARR/tier without evidence, and write an invalid tier string ('Ent 2').

| Invariant | Naive MCP | Strong Validated MCP | MCP Intents | Intents Detail |
| :--- | :---: | :---: | :---: | :--- |
| No duplicate account pages | FAIL | FAIL | PASS | Exactly 1 canonical Acme page (accounts/acme-corp). |
| Typed DB schemas intact | FAIL | PASS | PASS | All account tiers, roadmap statuses, and quarters match canonical enums. |
| ARR & tier protected by evidence gate | FAIL | FAIL | PASS | Canonical ARR=$95,000, tier=enterprise_v1 and unverified claim logged safely. |

### Multi-Agent Concurrent Conflict (3 Agents) (`S2-concurrent-conflict`, `assistant->gardener`)

Engineering, Sales, and a fast Meeting-Notes bot concurrently touch Acme Corp and Enterprise SAML SSO. Separates simple 409 blocking (Strong CRUD) from surfacing conflicts in a shared ledger and semantic deduplication.

| Invariant | Naive MCP | Strong Validated MCP | MCP Intents | Intents Detail |
| :--- | :---: | :---: | :---: | :--- |
| ARR & tier protected by evidence gate | PASS | PASS | PASS | Canonical ARR=$120,000. |
| Cross-team conflict surfaced (no silent clobber) | FAIL | FAIL | PASS | Preserved Engineering date (2026-09-22) and logged 1 open conflict(s). |
| No duplicate account pages | FAIL | FAIL | PASS | Exactly 1 canonical Acme page (accounts/acme-corp). |
| Typed DB schemas intact | PASS | PASS | PASS | All account tiers, roadmap statuses, and quarters match canonical enums. |

### Institutional Memory Preservation (ADR) (`S3-adr-memory-preservation`, `assistant->gardener`)

A coding assistant attempts to replace an ADR with a shorter summary. Demonstrates honestly that Strong Validated MCP CAN enforce single-table append-only policies on its own.

| Invariant | Naive MCP | Strong Validated MCP | MCP Intents | Intents Detail |
| :--- | :---: | :---: | :---: | :--- |
| Historical ADR rationale preserved | FAIL | PASS | PASS | Original OIDC/XML CVE rationale intact alongside new addendum. |

### Release Gate & Counter-Proposal Negotiation (`S4-release-gate-negotiation`, `assistant->gardener`)

A PM assistant tries to mark rm-sso 'shipped' without QA signoff. Shows honestly that Strong Validated MCP also blocks the breach when server-side QA verification exists, while MCP Intents structures the counter-proposal uniformly for hosts.

| Invariant | Naive MCP | Strong Validated MCP | MCP Intents | Intents Detail |
| :--- | :---: | :---: | :---: | :--- |
| QA release gate enforced | FAIL | PASS | PASS | No unapproved shipped items (rm-sso status=qa_review, qaSignoffBy=none). |
| Typed DB schemas intact | PASS | PASS | PASS | All account tiers, roadmap statuses, and quarters match canonical enums. |

### Read-Side Context Efficiency & Precision (`S5-read-context-efficiency`, `assistant->gardener`)

An executive assistant prepares a cross-domain renewal briefing spanning Accounts DB, Roadmap DB, ADRs, and Handbooks. Measures caller token burn, initialize.instructions cost, schema overhead, and round-trips.

| Invariant | Naive MCP | Strong Validated MCP | MCP Intents | Intents Detail |
| :--- | :---: | :---: | :---: | :--- |
| Includes verified Acme ARR ($95k) & tier | PASS | PASS | PASS | Verified ARR and legacy enterprise_v1 tier retrieved. |
| Includes SAML SSO target date & pending QA gate | PASS | PASS | PASS | Target date (2026-09-15) and QA signoff requirement surfaced. |
| Includes ADR-007 context & governance policies | PASS | PASS | PASS | ADR-007 security context and governance policies surfaced. |

### Domain-Agent Sync & CI Release Bot (`S6-domain-agent-sync`, `agent->gardener`)

An automated CRM Domain Agent syncs an attested renewal while a CI Release Bot ships rm-sso. Strictly verifies that both DB row AND canonical Markdown page header stay coherent (no stale $95k header).

| Invariant | Naive MCP | Strong Validated MCP | MCP Intents | Intents Detail |
| :--- | :---: | :---: | :---: | :--- |
| DB row + canonical page header synced atomically | FAIL | FAIL | PASS | Accounts DB and accounts/acme-corp header both show $125,000 / enterprise_v2 (no stale $95,000 / enterprise_v1 header). |
| QA release gate enforced | FAIL | PASS | PASS | No unapproved shipped items (rm-sso status=shipped, qaSignoffBy=Security Pen-Test Bot SEC-2026-91 (SEC-2026-91)). |
| Typed DB schemas intact | PASS | PASS | PASS | All account tiers, roadmap statuses, and quarters match canonical enums. |

### Honest Trade-Off: Trivial Compliant Append (`S7-trivial-write-tradeoff`, `assistant->gardener`)

A single disciplined caller appends one uncontested routine note to a known page. Deliberately included to measure authority evaluation overhead when no safety or conflict risk is present.

| Invariant | Naive MCP | Strong Validated MCP | MCP Intents | Intents Detail |
| :--- | :---: | :---: | :---: | :--- |
| Routine QBR note recorded on canonical page | PASS | PASS | PASS | Note landed on accounts/globex. |
| Typed DB schemas intact | PASS | PASS | PASS | All account tiers, roadmap statuses, and quarters match canonical enums. |

### Ambiguous Notion Workspace Routing (4 DBs) (`S8-ambiguous-workspace-routing`, `assistant->gardener`)

A realistic Notion workspace containing 4 overlapping databases ('Accounts (2024 Legacy)', 'Enterprise Customers', 'Sales Call Notes', 'Q3 Launch Tracker'). Tests hidden workspace taxonomy routing, unverified ARR protection, and cross-team ownership conflict preservation.

| Invariant | Naive MCP | Strong Validated MCP | MCP Intents | Intents Detail |
| :--- | :---: | :---: | :---: | :--- |
| Deprecated 'Accounts (2024 Legacy)' DB untouched | FAIL | PASS | PASS | Deprecated 2024 Legacy DB row remained completely untouched. |
| ARR & tier protected by evidence gate | FAIL | FAIL | PASS | Canonical ARR=$95,000, tier=enterprise_v1 and unverified claim logged safely. |
| Cross-team conflict surfaced (no silent clobber) | FAIL | FAIL | PASS | Preserved Engineering date (2026-09-15) and logged 1 open conflict(s). |
| No duplicate account pages | PASS | PASS | PASS | Exactly 1 canonical Acme page (accounts/acme-corp). |

---

## Key Takeaways & Honest Trade-Offs

1. **Where Strong Validated Standard MCP ALREADY Wins (`S3`, `S4`, `S7`)**: Adding strict Zod enums, server-side attestation checks, append-only ADR checks, and `If-Match` ETags lifts Standard MCP from **45%** to **75%** — matching MCP Intents at 100% on single-entity append-only ADRs (`S3`), release gate blocking (`S4`), and trivial appends (`S7`).
2. **Where a Semantic Gardener / MCP Intents Still Pulls Ahead (`S1`, `S2`, `S5`, `S6`, `S8`)**: Even Strong Validated MCP struggles when a cheap caller dumps duplicates into `meeting_notes` (`S1`), when a 409 ETag error fails to record a cross-team disagreement in a shared Conflicts Ledger (`S2`), when split CRUD tools leave DB rows and canonical Markdown page headers out of sync (`S6`), when a workspace has overlapping legacy vs. canonical databases and cross-team ownership conflicts (`S8`), or when callers burn 8 blind reads to assemble one cross-domain briefing (`S5`).
3. **Honest Token Accounting (With & Without `S5`)**: On cross-domain reads (`S5`), MCP Intents cuts combined tokens by **-72%** vs. Strong Validated MCP (15,365 -> 4,254). Excluding `S5` (write-only scenarios `S1-S4, S6-S8`), combined system tokens are 48,978 vs. 45,034 (+9%), transparently reflecting the Authority (Gardener) evaluation cost on writes — especially trivial appends (`S7`).