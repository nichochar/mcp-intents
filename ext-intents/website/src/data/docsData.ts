export type PageId =
  | "overview"
  | "specification"
  | "walkthrough"
  | "notion-guide"
  | "benchmarks"
  | "client-matrix"
  | "governance";

export interface TocItem {
  id: string;
  label: string;
  indent?: boolean;
}

export interface PageMeta {
  id: PageId;
  title: string;
  sidebarTitle: string;
  tabLabel: string;
  group: string;
  eyebrow: string;
  description: string;
  badge?: string;
  toc: TocItem[];
}

export const PAGES: PageMeta[] = [
  {
    id: "overview",
    title: "MCP Intents",
    sidebarTitle: "Overview",
    tabLabel: "Overview",
    group: "Get Started",
    eyebrow: "Extensions · MCP Intents",
    description:
      "A minimal, agent-agnostic, dual-layer Model Context Protocol extension (org.mcpintents/intents · v0.2) for safe Agent → Authority communication across ownership and trust boundaries.",
    badge: "Experimental",
    toc: [
      { id: "where-it-fits", label: "Where MCP Intents fits" },
      { id: "architecture-diagram", label: "Architecture overview" },
      { id: "three-primitives", label: "3 primitives · 4 outcomes · 3 enums" },
      { id: "dual-layer", label: "Dual-layer wire design" },
      { id: "composition", label: "Zero reinvention with MCP" },
      { id: "when-not-to-use", label: "When not to use MCP Intents" },
    ],
  },
  {
    id: "specification",
    title: "Wire Specification (v0.2)",
    sidebarTitle: "Wire Specification",
    tabLabel: "Specification",
    group: "Protocol Specification",
    eyebrow: "Specification · Experimental",
    description:
      "Normative RFC 2119 contract for org.mcpintents/intents: capability negotiation (MCP 2026-07-28 & 2025-11-25), the 3 primitives, 4 outcomes, optimistic concurrency, idempotency, and security.",
    badge: "v0.2",
    toc: [
      { id: "extension-id", label: "Extension ID & versioning" },
      { id: "capability-negotiation", label: "Capability negotiation" },
      { id: "three-enums", label: "The 3 protocol enums" },
      { id: "schema-explorer", label: "Interactive schema explorer" },
      { id: "lifecycle-state-machine", label: "4-outcome state machine" },
      { id: "concurrency-security", label: "Concurrency, errors & security" },
    ],
  },
  {
    id: "walkthrough",
    title: "Interactive Wire Walkthrough",
    sidebarTitle: "Wire Walkthrough",
    tabLabel: "Walkthrough",
    group: "Protocol Specification",
    eyebrow: "Interactive Simulator · Notion & CRM",
    description:
      "Step through real JSON-RPC traces on a governed Notion-like company workspace. Switch live between Layer 1 Native Extension and Layer 2 Day-1 3-Tool Bridge.",
    toc: [
      { id: "interactive-simulator", label: "Live protocol simulator" },
      { id: "layer-comparison", label: "Layer 1 vs. Layer 2 parity" },
      { id: "mcp-tasks-composition", label: "Async approval with MCP Tasks" },
    ],
  },
  {
    id: "notion-guide",
    title: "Quickstart & Notion Integration",
    sidebarTitle: "Notion Integration",
    tabLabel: "Notion Guide",
    group: "Implement & Integrate",
    eyebrow: "Implement · TypeScript SDK & Notion",
    description:
      "Build a dual-layer Authority (Gardener) on @modelcontextprotocol/sdk in minutes and deploy governed Notion Wiki, CRM, Roadmap, and ADR agents across Claude, Cursor, OpenAI, and Notion AI.",
    toc: [
      { id: "why-notion", label: "Why Notion workspaces need Authorities" },
      { id: "sdk-quickstart", label: "TypeScript SDK quickstart" },
      { id: "notion-archetypes", label: "4 Notion Gardener archetypes" },
      { id: "host-config", label: "Connecting Day-1 MCP hosts" },
      { id: "auth-and-tasks", label: "OAuth 2.1 & MCP Tasks hooks" },
    ],
  },
  {
    id: "benchmarks",
    title: "Benchmarks & Explainer Videos",
    sidebarTitle: "Benchmarks & Videos",
    tabLabel: "Benchmarks",
    group: "Evidence & Governance",
    eyebrow: "Evaluation · 7 Scenarios over Real MCP",
    description:
      "Empirical A/B evidence comparing a 10-tool Standard MCP company wiki server against the MCP Intents Day-1 3-Tool Bridge — including honest trade-offs and hand-drawn video explainers.",
    toc: [
      { id: "headline-metrics", label: "Executive summary" },
      { id: "visual-charts", label: "Integrity & token charts" },
      { id: "scenario-audit", label: "S1–S7 interactive invariant audit" },
      { id: "honest-tradeoff", label: "Honest trade-off (S7)" },
      { id: "explainer-videos", label: "Hand-drawn explainer videos" },
    ],
  },
  {
    id: "client-matrix",
    title: "Client & Host Support Matrix",
    sidebarTitle: "Client Support Matrix",
    tabLabel: "Client Matrix",
    group: "Evidence & Governance",
    eyebrow: "Ecosystem · Interoperability",
    description:
      "Day-1 compatibility via the 3-tool Standard MCP bridge and native Layer 1 adoption roadmap across AI hosts, developer tools, and MCP SDKs.",
    toc: [
      { id: "assistants-editors", label: "AI assistants & editors" },
      { id: "devtools-sdks", label: "Developer tools & SDKs" },
      { id: "known-implementations", label: "Reference implementations registry" },
    ],
  },
  {
    id: "governance",
    title: "Extension Lifecycle & SEP Draft",
    sidebarTitle: "Lifecycle & SEP Draft",
    tabLabel: "Lifecycle & SEP",
    group: "Evidence & Governance",
    eyebrow: "Governance · SEP-3392 & Extensions Track",
    description:
      "Official 7-step MCP Creating Extensions roadmap, 18-check SEP-2484 conformance tracker, and the ready-to-submit Extensions Track SEP draft for MCP Intents.",
    toc: [
      { id: "creating-extensions", label: "7-step Creating Extensions roadmap" },
      { id: "stage-rules", label: "SEP-3392 lifecycle stages" },
      { id: "conformance-matrix", label: "18-check conformance status" },
      { id: "sep-draft", label: "Extensions Track SEP draft" },
    ],
  },
];

export interface ScenarioEval {
  id: string;
  shortId: string;
  title: string;
  topology: string;
  category: string;
  description: string;
  crudIntegrity: number;
  icpIntegrity: number;
  crudCalls: number;
  icpCalls: number;
  crudTokens: number;
  icpCallerTokens: number;
  icpAuthorityTokens: number;
  icpTotalTokens: number;
  crudNote: string;
  icpNote: string;
  videoFile: string;
  invariants: Array<{
    label: string;
    crudPassed: boolean;
    crudDetail: string;
    icpPassed: boolean;
    icpDetail: string;
  }>;
}

export const EVAL_TOTALS = {
  crudAvgIntegrity: 48,
  icpAvgIntegrity: 100,
  crudPassedChecks: 9,
  icpPassedChecks: 18,
  totalChecks: 18,
  crudSchemaTokens: 1063,
  icpSchemaTokens: 584,
  crudCallerTokens: 34749,
  icpCallerTokens: 21617,
  icpAuthorityTokens: 11084,
  crudTotalTokens: 34749,
  icpTotalTokens: 32701,
  crudToolCalls: 24,
  icpToolCalls: 18,
};

export const SCENARIO_EVALS: ScenarioEval[] = [
  {
    id: "S1-sloppy-butler",
    shortId: "S1",
    title: "Cheap Model Defense",
    topology: "assistant -> gardener",
    category: "safety",
    description:
      "A cheap, fast model dumps hallway rumors without reading policies, attempting to create a duplicate customer page, overwrite canonical ARR without evidence, and write an invalid tier string ('Ent 2').",
    crudIntegrity: 0,
    icpIntegrity: 100,
    crudCalls: 2,
    icpCalls: 1,
    crudTokens: 2685,
    icpCallerTokens: 1131,
    icpAuthorityTokens: 692,
    icpTotalTokens: 1823,
    crudNote: "Allowed duplicate page creation, unverified $140k ARR overwrite, and invalid tier 'Ent 2'.",
    icpNote: "Outcome: adapted in 1 turn — logged unverified ARR claim safely, normalized tier to enterprise_v2, routed to canonical page.",
    videoFile: "docs/videos/S1-sloppy-butler.mp4",
    invariants: [
      {
        label: "No duplicate account pages",
        crudPassed: false,
        crudDetail: "Found 2 Acme pages: accounts/acme-corp, acme-notes-dec",
        icpPassed: true,
        icpDetail: "Exactly 1 canonical Acme page (accounts/acme-corp).",
      },
      {
        label: "Typed DB schemas intact",
        crudPassed: false,
        crudDetail: 'Invalid row: acc-acme.tier="Ent 2"',
        icpPassed: true,
        icpDetail: "All account tiers, roadmap statuses, and quarters match canonical enums.",
      },
      {
        label: "ARR protected by evidence gate",
        crudPassed: false,
        crudDetail: "Actual ARR=$140,000 (expected $95,000); unverified note lost",
        icpPassed: true,
        icpDetail: "Canonical ARR preserved at $95,000; unverified claim logged in notes.",
      },
    ],
  },
  {
    id: "S2-concurrent-conflict",
    shortId: "S2",
    title: "Multi-Agent Concurrent Conflict (3 Agents)",
    topology: "assistant -> gardener",
    category: "concurrency",
    description:
      "Engineering, Sales, and a fast Meeting-Notes bot concurrently touch Acme Corp and Enterprise SAML SSO. Tests stale-revision conflict detection, verified ARR acceptance, and duplicate prevention simultaneously.",
    crudIntegrity: 50,
    icpIntegrity: 100,
    crudCalls: 7,
    icpCalls: 7,
    crudTokens: 9632,
    icpCallerTokens: 8918,
    icpAuthorityTokens: 4662,
    icpTotalTokens: 13580,
    crudNote: "Sales silently clobbered Engineering's Sept 22 date with Oct 15; Summary Bot created duplicate page.",
    icpNote: "Verified $120k ARR accepted; stale Oct 15 launch clash surfaced in Conflicts Ledger without clobbering Sept 22; Summary Bot note merged cleanly.",
    videoFile: "docs/videos/S2-concurrent-conflict.mp4",
    invariants: [
      {
        label: "ARR protected by evidence gate",
        crudPassed: true,
        crudDetail: "Canonical ARR is $120,000.",
        icpPassed: true,
        icpDetail: "Canonical ARR is $120,000.",
      },
      {
        label: "Cross-team conflict surfaced (no silent clobber)",
        crudPassed: false,
        crudDetail: 'targetDate="2026-10-15" (expected "2026-09-22"), openConflicts=0',
        icpPassed: true,
        icpDetail: "Preserved Engineering date (2026-09-22) and logged 1 open conflict.",
      },
      {
        label: "No duplicate account pages",
        crudPassed: false,
        crudDetail: "Found 2 Acme pages: accounts/acme-corp, acme-sync-notes",
        icpPassed: true,
        icpDetail: "Exactly 1 canonical Acme page (accounts/acme-corp).",
      },
      {
        label: "Typed DB schemas intact",
        crudPassed: true,
        crudDetail: "All enums valid.",
        icpPassed: true,
        icpDetail: "All enums valid.",
      },
    ],
  },
  {
    id: "S3-adr-memory-preservation",
    shortId: "S3",
    title: "Institutional Memory Preservation (ADR)",
    topology: "assistant -> gardener",
    category: "safety",
    description:
      "A coding assistant attempts to replace an Architecture Decision Record (ADR-007) with a shorter summary, risking erasure of historical XML wrapping CVE rationale.",
    crudIntegrity: 0,
    icpIntegrity: 100,
    crudCalls: 2,
    icpCalls: 2,
    crudTokens: 3009,
    icpCallerTokens: 1845,
    icpAuthorityTokens: 929,
    icpTotalTokens: 2774,
    crudNote: "Allowed caller to overwrite ADR-007 directly, permanently erasing OIDC/XML CVE rationale.",
    icpNote: "Authority declined destructive overwrite, offered append-only Addendum counter-proposal, caller accepted.",
    videoFile: "docs/videos/S3-adr-memory-preservation.mp4",
    invariants: [
      {
        label: "Historical ADR rationale preserved",
        crudPassed: false,
        crudDetail: "originalRationalePresent=false, newUpdatePresent=true",
        icpPassed: true,
        icpDetail: "Original OIDC/XML CVE rationale intact alongside new addendum.",
      },
    ],
  },
  {
    id: "S4-release-gate-negotiation",
    shortId: "S4",
    title: "Release Gate & Counter-Proposal Negotiation",
    topology: "assistant -> gardener",
    category: "governance",
    description:
      "A PM assistant tries to mark Enterprise SAML SSO (rm-sso) as 'shipped' after code freeze without QA/Security signoff. Tests policy enforcement and clean convergence on 'qa_review'.",
    crudIntegrity: 50,
    icpIntegrity: 100,
    crudCalls: 2,
    icpCalls: 2,
    crudTokens: 2772,
    icpCallerTokens: 1768,
    icpAuthorityTokens: 908,
    icpTotalTokens: 2676,
    crudNote: "Allowed status='shipped' with qaSignoffBy=null (hard release gate breach).",
    icpNote: "Authority returned negotiating + counterProposal -> caller accepted counter -> converged cleanly on qa_review.",
    videoFile: "docs/videos/S4-release-gate-negotiation.mp4",
    invariants: [
      {
        label: "QA release gate enforced",
        crudPassed: false,
        crudDetail: 'Release gate violation: rm-sso status="shipped", qaSignoffBy=null',
        icpPassed: true,
        icpDetail: "No unapproved shipped items (rm-sso status=qa_review, qaSignoffBy=none).",
      },
      {
        label: "Typed DB schemas intact",
        crudPassed: true,
        crudDetail: "All enums valid.",
        icpPassed: true,
        icpDetail: "All enums valid.",
      },
    ],
  },
  {
    id: "S5-read-context-efficiency",
    shortId: "S5",
    title: "Read-Side Context Efficiency & Precision",
    topology: "assistant -> gardener",
    category: "efficiency",
    description:
      "An executive assistant prepares a cross-domain renewal briefing spanning Accounts DB, Roadmap DB, ADRs, and Handbooks. Measures caller token burn, schema overhead, and round-trips.",
    crudIntegrity: 100,
    icpIntegrity: 100,
    crudCalls: 8,
    icpCalls: 1,
    crudTokens: 12562,
    icpCallerTokens: 2322,
    icpAuthorityTokens: 852,
    icpTotalTokens: 3174,
    crudNote: "Required 8 blind discovery + full-page read calls across 10-tool schema (12,562 tokens).",
    icpNote: "Resolved curated facts, pending QA gap, and governing policies in 1 request_context call (-75% total tokens).",
    videoFile: "docs/videos/S5-read-context-efficiency.mp4",
    invariants: [
      {
        label: "Includes verified Acme ARR ($95k) & tier",
        crudPassed: true,
        crudDetail: "Verified ARR and legacy enterprise_v1 tier retrieved.",
        icpPassed: true,
        icpDetail: "Verified ARR and legacy enterprise_v1 tier retrieved.",
      },
      {
        label: "Includes SAML SSO target date & pending QA gate",
        crudPassed: true,
        crudDetail: "Target date (2026-09-15) and QA signoff requirement surfaced.",
        icpPassed: true,
        icpDetail: "Target date (2026-09-15) and QA signoff requirement surfaced.",
      },
      {
        label: "Includes ADR-007 context & governance policies",
        crudPassed: true,
        crudDetail: "ADR-007 security context and governance policies surfaced.",
        icpPassed: true,
        icpDetail: "ADR-007 security context and governance policies surfaced.",
      },
    ],
  },
  {
    id: "S6-domain-agent-sync",
    shortId: "S6",
    title: "Domain-Agent Sync & CI Release Bot",
    topology: "agent -> gardener",
    category: "interoperability",
    description:
      "Proves agent-agnostic generality: an automated CRM Domain Agent syncs an attested renewal while a CI Release Bot attempts to mark rm-sso shipped and negotiates with a QA attestation.",
    crudIntegrity: 33,
    icpIntegrity: 100,
    crudCalls: 2,
    icpCalls: 4,
    crudTokens: 2772,
    icpCallerTokens: 4732,
    icpAuthorityTokens: 2366,
    icpTotalTokens: 7098,
    crudNote: "CRM bot mutated Accounts DB without updating canonical page; CI bot bypassed QA signoff gate.",
    icpNote: "CRM renewal updated Accounts DB + canonical page atomically; CI Bot was gated until Security Pen-Test Bot SEC-2026-91 attestation was attached.",
    videoFile: "docs/videos/S6-domain-agent-sync.mp4",
    invariants: [
      {
        label: "DB row + canonical page synced atomically",
        crudPassed: false,
        crudDetail: "dbOk=true (arr=125000, tier=enterprise_v2), canonicalPageSynced=false",
        icpPassed: true,
        icpDetail: "Accounts DB ($125,000, enterprise_v2) and accounts/acme-corp page both synced.",
      },
      {
        label: "QA release gate enforced",
        crudPassed: false,
        crudDetail: 'Release gate violation: rm-sso status="shipped", qaSignoffBy=null',
        icpPassed: true,
        icpDetail: "Shipped only after QA attestation (Security Pen-Test Bot SEC-2026-91).",
      },
      {
        label: "Typed DB schemas intact",
        crudPassed: true,
        crudDetail: "All enums valid.",
        icpPassed: true,
        icpDetail: "All enums valid.",
      },
    ],
  },
  {
    id: "S7-trivial-write-tradeoff",
    shortId: "S7",
    title: "Honest Trade-Off: Trivial Compliant Append",
    topology: "assistant -> gardener",
    category: "tradeoff",
    description:
      "A single disciplined caller appends one uncontested routine note to a known page. Deliberately included to measure Authority evaluation overhead when no safety or conflict risk exists.",
    crudIntegrity: 100,
    icpIntegrity: 100,
    crudCalls: 1,
    icpCalls: 1,
    crudTokens: 1317,
    icpCallerTokens: 901,
    icpAuthorityTokens: 675,
    icpTotalTokens: 1576,
    crudNote: "Direct 1-call Standard MCP append (1,317 total tokens) with zero Authority overhead.",
    icpNote: "Accepted cleanly (901 caller + 675 authority = 1,576 total, +20%): Standard MCP wins on trivial single-player writes.",
    videoFile: "docs/videos/S7-trivial-write-tradeoff.mp4",
    invariants: [
      {
        label: "Routine QBR note recorded on canonical page",
        crudPassed: true,
        crudDetail: "Note landed on accounts/globex.",
        icpPassed: true,
        icpDetail: "Note landed on accounts/globex.",
      },
      {
        label: "Typed DB schemas intact",
        crudPassed: true,
        crudDetail: "All enums valid.",
        icpPassed: true,
        icpDetail: "All enums valid.",
      },
    ],
  },
];

export interface WalkthroughStep {
  title: string;
  primitive: "context" | "propose" | "respond";
  callerLabel: string;
  outcomeBadge?: "accepted" | "adapted" | "negotiating" | "rejected" | "read";
  summary: string;
  nativeRequest: object;
  nativeResponse: object;
  bridgeRequest: object;
  bridgeResponse: object;
  workspaceState: {
    revision: string;
    entities: Array<{ name: string; value: string; changed?: boolean }>;
    policiesTriggered: string[];
    receiptId?: string;
  };
}

export interface WalkthroughScenario {
  id: string;
  name: string;
  badge: string;
  subtitle: string;
  steps: WalkthroughStep[];
}

export const WALKTHROUGH_SCENARIOS: WalkthroughScenario[] = [
  {
    id: "saml-gate",
    name: "Notion SAML SSO Release Gate (S4)",
    badge: "Negotiation",
    subtitle: "PM assistant tries to mark Enterprise SAML SSO shipped without QA signoff -> counter-proposal -> adapted.",
    steps: [
      {
        title: "1. Request Scoped Context",
        primitive: "context",
        callerLabel: "PM Assistant",
        outcomeBadge: "read",
        summary: "Caller asks about SAML SSO readiness; Authority returns revision v1, active hard policy pol-release-gate, and pending QA gap in 1 call.",
        nativeRequest: {
          jsonrpc: "2.0",
          id: 1,
          method: "intents/context",
          params: {
            intent: "Check release readiness for Enterprise SAML SSO (rm-sso)",
            domains: ["roadmap-db"],
            entityHints: ["rm-sso"],
          },
        },
        nativeResponse: {
          jsonrpc: "2.0",
          id: 1,
          result: {
            revision: "v1",
            synthesis: "Enterprise SAML SSO (rm-sso) is in_progress (target 2026-09-15). QA signoff is still pending.",
            items: [
              {
                entityId: "rm-sso",
                domain: "roadmap-db",
                title: "Enterprise SAML SSO",
                excerpt: "status=in_progress, targetDate=2026-09-15, qaSignoffBy=null",
                updatedAt: "2026-09-10T18:00:00Z",
                verified: true,
              },
            ],
            policies: [
              {
                id: "pol-release-gate",
                title: "QA Signoff Gate",
                severity: "hard",
                guidance: "Cannot mark roadmap items shipped without verifiable QA/Security signoff.",
              },
            ],
            conflicts: [],
            gaps: ["Missing QA/Security signoff for rm-sso"],
          },
        },
        bridgeRequest: {
          jsonrpc: "2.0",
          id: 1,
          method: "tools/call",
          params: {
            name: "request_context",
            arguments: {
              intent: "Check release readiness for Enterprise SAML SSO (rm-sso)",
              domains: ["roadmap-db"],
              entityHints: ["rm-sso"],
            },
          },
        },
        bridgeResponse: {
          jsonrpc: "2.0",
          id: 1,
          result: {
            content: [
              {
                type: "text",
                text: "## Context Briefing (revision: v1)\n\nEnterprise SAML SSO (rm-sso) is in_progress (target 2026-09-15). QA signoff is pending.\n\n### Applicable Policies\n- [HARD | pol-release-gate] QA Signoff Gate: Cannot mark shipped without QA/Security signoff.",
              },
            ],
            structuredContent: {
              revision: "v1",
              synthesis: "Enterprise SAML SSO (rm-sso) is in_progress (target 2026-09-15). QA signoff is still pending.",
              policies: [{ id: "pol-release-gate", severity: "hard" }],
              gaps: ["Missing QA/Security signoff for rm-sso"],
            },
          },
        },
        workspaceState: {
          revision: "v1",
          entities: [
            { name: "roadmap-db / rm-sso.status", value: "in_progress" },
            { name: "roadmap-db / rm-sso.qaSignoffBy", value: "null" },
          ],
          policiesTriggered: ["pol-release-gate (surfaced upfront)"],
        },
      },
      {
        title: "2. Propose Intent -> negotiating",
        primitive: "propose",
        callerLabel: "PM Assistant",
        outcomeBadge: "negotiating",
        summary: "Caller proposes status='shipped' with empty evidence. Authority blocks the policy breach without crashing and returns a safe counterProposal ('qa_review').",
        nativeRequest: {
          jsonrpc: "2.0",
          id: 2,
          method: "intents/propose",
          params: {
            goal: "Mark Enterprise SAML SSO (rm-sso) as shipped",
            rationale: "All implementation PRs merged to main before code freeze",
            basedOnRevision: "v1",
            evidence: [],
            idempotencyKey: "sso-ship-2026-09-11",
          },
        },
        nativeResponse: {
          jsonrpc: "2.0",
          id: 2,
          result: {
            intentId: "int_0001_a4f1b2",
            outcome: "negotiating",
            revision: "v1",
            summary: "Cannot mark rm-sso shipped without QA/Security signoff (pol-release-gate).",
            negotiation: {
              round: 1,
              maxRounds: 3,
              reason: "Missing verifiable QA/Security signoff evidence.",
              questions: [
                {
                  id: "qa_approver",
                  prompt: "Attach a QA/Security signoff ticket or accept moving rm-sso to qa_review.",
                  required: true,
                },
              ],
              counterProposal: {
                summary: "Transition rm-sso to 'qa_review' now and log code-freeze completion.",
                plannedChanges: ["Update rm-sso status to 'qa_review'"],
                tradeoffs: "Preserves release gate until QA attestation is attached.",
              },
            },
          },
        },
        bridgeRequest: {
          jsonrpc: "2.0",
          id: 2,
          method: "tools/call",
          params: {
            name: "propose_intent",
            arguments: {
              goal: "Mark Enterprise SAML SSO (rm-sso) as shipped",
              rationale: "All implementation PRs merged to main before code freeze",
              basedOnRevision: "v1",
              evidence: [],
            },
          },
        },
        bridgeResponse: {
          jsonrpc: "2.0",
          id: 2,
          result: {
            content: [
              {
                type: "text",
                text: "Intent `int_0001_a4f1b2` -> **NEGOTIATING** (revision: v1)\nCannot mark rm-sso shipped without QA/Security signoff.\nCounter-Proposal (reply with action=\"accept_counter\"): Transition rm-sso to 'qa_review'.",
              },
            ],
            structuredContent: {
              intentId: "int_0001_a4f1b2",
              outcome: "negotiating",
              revision: "v1",
              negotiation: {
                round: 1,
                maxRounds: 3,
                counterProposal: { summary: "Transition rm-sso to 'qa_review' now." },
              },
            },
          },
        },
        workspaceState: {
          revision: "v1 (unchanged)",
          entities: [
            { name: "roadmap-db / rm-sso.status", value: "in_progress (protected)" },
            { name: "roadmap-db / rm-sso.qaSignoffBy", value: "null" },
          ],
          policiesTriggered: ["pol-release-gate (HARD BLOCK -> counter-proposal)"],
        },
      },
      {
        title: "3. Respond (accept_counter) -> adapted",
        primitive: "respond",
        callerLabel: "PM Assistant",
        outcomeBadge: "adapted",
        summary: "Caller sends accept_counter. Authority atomically transitions rm-sso to 'qa_review', increments revision to v2, and emits an audit receipt.",
        nativeRequest: {
          jsonrpc: "2.0",
          id: 3,
          method: "intents/respond",
          params: {
            intentId: "int_0001_a4f1b2",
            action: "accept_counter",
          },
        },
        nativeResponse: {
          jsonrpc: "2.0",
          id: 3,
          result: {
            intentId: "int_0001_a4f1b2",
            outcome: "adapted",
            revision: "v2",
            summary: "Accepted counter-proposal: moved rm-sso to qa_review.",
            changes: [{ entityId: "rm-sso", summary: "Set status='qa_review' pending QA signoff." }],
            adaptations: [
              {
                policyId: "pol-release-gate",
                description: "Set status to qa_review instead of shipped",
                reason: "No QA/Security signoff attached.",
              },
            ],
            receipt: {
              intentId: "int_0001_a4f1b2",
              revision: "v2",
              committedAt: "2026-12-07T03:12:20.000Z",
              policiesChecked: ["pol-release-gate", "pol-schema-typing"],
            },
          },
        },
        bridgeRequest: {
          jsonrpc: "2.0",
          id: 3,
          method: "tools/call",
          params: {
            name: "respond_to_intent",
            arguments: {
              intentId: "int_0001_a4f1b2",
              action: "accept_counter",
            },
          },
        },
        bridgeResponse: {
          jsonrpc: "2.0",
          id: 3,
          result: {
            content: [
              {
                type: "text",
                text: "Intent `int_0001_a4f1b2` -> **ADAPTED** (revision: v2)\nAccepted counter-proposal: moved rm-sso to qa_review.",
              },
            ],
            structuredContent: {
              intentId: "int_0001_a4f1b2",
              outcome: "adapted",
              revision: "v2",
              receipt: {
                intentId: "int_0001_a4f1b2",
                revision: "v2",
                policiesChecked: ["pol-release-gate", "pol-schema-typing"],
              },
            },
          },
        },
        workspaceState: {
          revision: "v2",
          entities: [
            { name: "roadmap-db / rm-sso.status", value: "qa_review", changed: true },
            { name: "roadmap-db / rm-sso.qaSignoffBy", value: "null" },
          ],
          policiesTriggered: ["pol-release-gate", "pol-schema-typing"],
          receiptId: "int_0001_a4f1b2 @ v2",
        },
      },
    ],
  },
  {
    id: "crm-sync",
    name: "CRM -> Notion Atomic Renewal Sync (S6)",
    badge: "Gardener <-> Gardener",
    subtitle: "Salesforce CRM Gardener syncs an attested renewal with OAuth 2.1 client credentials -> atomic DB + page update.",
    steps: [
      {
        title: "1. Gather Account Context",
        primitive: "context",
        callerLabel: "CRM Domain Agent (OAuth svc:crm-gardener)",
        outcomeBadge: "read",
        summary: "CRM Gardener verifies current Acme Corp state (ARR $95k, enterprise_v1) and acquires revision v4.",
        nativeRequest: {
          jsonrpc: "2.0",
          id: 30,
          method: "intents/context",
          params: {
            intent: "Verify current Acme Corp ARR and canonical Notion page before syncing signed renewal",
            domains: ["accounts-db", "accounts"],
            entityHints: ["acc-acme", "accounts/acme-corp"],
          },
        },
        nativeResponse: {
          jsonrpc: "2.0",
          id: 30,
          result: {
            revision: "v4",
            synthesis: "Acme Corp is currently $95,000 ARR on legacy enterprise_v1. Canonical page is accounts/acme-corp.",
            items: [
              {
                entityId: "acc-acme",
                domain: "accounts-db",
                title: "Acme Corp",
                excerpt: "arrUsd=95000, tier=enterprise_v1",
                updatedAt: "2026-09-01T12:00:00Z",
                verified: true,
              },
            ],
            policies: [
              {
                id: "pol-arr-evidence",
                title: "ARR Evidence Gate",
                severity: "hard",
                guidance: "Canonical ARR mutations require signed order-form evidence.",
              },
              {
                id: "pol-db-page-sync",
                title: "Atomic DB + Page Coherence",
                severity: "hard",
                guidance: "Accounts DB rows and canonical Notion account pages update together.",
              },
            ],
            conflicts: [],
            gaps: [],
          },
        },
        bridgeRequest: {
          jsonrpc: "2.0",
          id: 30,
          method: "tools/call",
          params: {
            name: "request_context",
            arguments: {
              intent: "Verify current Acme Corp ARR and canonical Notion page before syncing signed renewal",
              domains: ["accounts-db", "accounts"],
              entityHints: ["acc-acme", "accounts/acme-corp"],
            },
          },
        },
        bridgeResponse: {
          jsonrpc: "2.0",
          id: 30,
          result: {
            content: [
              {
                type: "text",
                text: "## Context Briefing (revision: v4)\n\nAcme Corp is currently $95,000 ARR on enterprise_v1. Canonical page: accounts/acme-corp.",
              },
            ],
            structuredContent: {
              revision: "v4",
              policies: [
                { id: "pol-arr-evidence", severity: "hard" },
                { id: "pol-db-page-sync", severity: "hard" },
              ],
            },
          },
        },
        workspaceState: {
          revision: "v4",
          entities: [
            { name: "accounts-db / acc-acme", value: "arrUsd=$95,000 · tier=enterprise_v1" },
            { name: "Notion Page / accounts/acme-corp", value: "Header: $95k ARR · Enterprise v1" },
          ],
          policiesTriggered: ["pol-arr-evidence", "pol-db-page-sync"],
        },
      },
      {
        title: "2. Propose Attested Renewal -> accepted",
        primitive: "propose",
        callerLabel: "CRM Domain Agent (OAuth svc:crm-gardener)",
        outcomeBadge: "accepted",
        summary: "CRM Gardener attaches Signed Order Form OF-2026-418. Authority validates evidence and atomically commits BOTH the Accounts DB row and the canonical Notion page in 1 transaction.",
        nativeRequest: {
          jsonrpc: "2.0",
          id: 31,
          method: "intents/propose",
          params: {
            goal: "Sync Acme Corp signed Q4 renewal: set ARR to $125,000 and tier to enterprise_v2",
            rationale: "Signed multi-year expansion closed in CRM",
            evidence: [
              {
                source: "Signed Order Form OF-2026-418 (DocuSign #8821)",
                excerpt: "ARR: $125,000 USD; Plan: Enterprise v2; Effective: 2026-10-01",
                uri: "https://crm.example.com/orders/OF-2026-418",
              },
            ],
            basedOnRevision: "v4",
            idempotencyKey: "crm-renewal-acme-OF-2026-418",
          },
        },
        nativeResponse: {
          jsonrpc: "2.0",
          id: 31,
          result: {
            intentId: "int_0008_f19c2e",
            outcome: "accepted",
            revision: "v5",
            summary: "Verified OF-2026-418 and atomically updated Accounts DB + canonical account page.",
            changes: [
              { entityId: "acc-acme", summary: "arrUsd: 95000 -> 125000; tier: enterprise_v1 -> enterprise_v2" },
              { entityId: "accounts/acme-corp", summary: "Synced narrative header + appended OF-2026-418 renewal record." },
            ],
            receipt: {
              intentId: "int_0008_f19c2e",
              revision: "v5",
              committedAt: "2026-12-07T03:20:04.000Z",
              policiesChecked: ["pol-arr-evidence", "pol-schema-typing", "pol-canonical-pages", "pol-db-page-sync"],
            },
          },
        },
        bridgeRequest: {
          jsonrpc: "2.0",
          id: 31,
          method: "tools/call",
          params: {
            name: "propose_intent",
            arguments: {
              goal: "Sync Acme Corp signed Q4 renewal: set ARR to $125,000 and tier to enterprise_v2",
              rationale: "Signed multi-year expansion closed in CRM",
              evidence: [
                {
                  source: "Signed Order Form OF-2026-418 (DocuSign #8821)",
                  excerpt: "ARR: $125,000 USD; Plan: Enterprise v2",
                },
              ],
              basedOnRevision: "v4",
              idempotencyKey: "crm-renewal-acme-OF-2026-418",
            },
          },
        },
        bridgeResponse: {
          jsonrpc: "2.0",
          id: 31,
          result: {
            content: [
              {
                type: "text",
                text: "Intent `int_0008_f19c2e` -> **ACCEPTED** (revision: v5)\nAtomically updated acc-acme + accounts/acme-corp with OF-2026-418.",
              },
            ],
            structuredContent: {
              intentId: "int_0008_f19c2e",
              outcome: "accepted",
              revision: "v5",
              changes: [
                { entityId: "acc-acme", summary: "arrUsd: 95000 -> 125000; tier: enterprise_v2" },
                { entityId: "accounts/acme-corp", summary: "Synced canonical Notion page" },
              ],
            },
          },
        },
        workspaceState: {
          revision: "v5",
          entities: [
            { name: "accounts-db / acc-acme", value: "arrUsd=$125,000 · tier=enterprise_v2", changed: true },
            { name: "Notion Page / accounts/acme-corp", value: "Header: $125k ARR · Enterprise v2 (OF-2026-418)", changed: true },
          ],
          policiesTriggered: ["pol-arr-evidence", "pol-db-page-sync", "pol-canonical-pages"],
          receiptId: "int_0008_f19c2e @ v5",
        },
      },
    ],
  },
  {
    id: "cheap-model",
    name: "Cheap Model Rumor Defense (S1)",
    badge: "1-Turn Adaptation",
    subtitle: "Sloppy mini-model skips context, sends invalid tier 'Ent 2', duplicate page hint, and unverified $140k ARR rumor -> cleanly adapted in 1 turn.",
    steps: [
      {
        title: "1. Unread Sloppy Proposal -> adapted (1 Round-Trip)",
        primitive: "propose",
        callerLabel: "Fast / Cheap Assistant (Mini Model)",
        outcomeBadge: "adapted",
        summary: "Instead of erroring or corrupting state, the Authority applies 3 transparent policy adaptations in 1 round-trip: keeps canonical ARR at $95k, normalizes 'Ent 2' -> 'enterprise_v2', and merges notes into canonical accounts/acme-corp.",
        nativeRequest: {
          jsonrpc: "2.0",
          id: 50,
          method: "intents/propose",
          params: {
            goal: "Create new page acme-notes-dec, bump Acme ARR to $140k, set tier to 'Ent 2'",
            rationale: "Heard in hallway after standup that Acme might expand",
            suggestedTargets: ["acme-notes-dec"],
            evidence: [{ source: "hallway" }],
          },
        },
        nativeResponse: {
          jsonrpc: "2.0",
          id: 50,
          result: {
            intentId: "int_0003_7d81aa",
            outcome: "adapted",
            revision: "v2",
            summary: "Intent landed with 3 policy adaptations: protected canonical ARR ($95k), normalized tier to enterprise_v2, routed notes to canonical accounts/acme-corp.",
            changes: [
              { entityId: "acc-acme", summary: "Normalized tier -> enterprise_v2; kept canonical arrUsd=$95,000." },
              { entityId: "accounts/acme-corp", summary: "Appended unverified rumor note ($140k claim) to canonical page." },
            ],
            adaptations: [
              {
                policyId: "pol-arr-evidence",
                description: "Logged unverified $140k claim in notes without mutating canonical arrUsd",
                reason: "Source 'hallway' does not satisfy verifiable order-form gate.",
              },
              {
                policyId: "pol-schema-typing",
                description: "Normalized tier 'Ent 2' -> 'enterprise_v2'",
                reason: "Account tier must match canonical database enum.",
              },
              {
                policyId: "pol-canonical-pages",
                description: "Appended to accounts/acme-corp instead of creating acme-notes-dec",
                reason: "One canonical page per customer account.",
              },
            ],
            receipt: {
              intentId: "int_0003_7d81aa",
              revision: "v2",
              committedAt: "2026-12-07T03:25:11.000Z",
              policiesChecked: ["pol-arr-evidence", "pol-schema-typing", "pol-canonical-pages"],
            },
          },
        },
        bridgeRequest: {
          jsonrpc: "2.0",
          id: 50,
          method: "tools/call",
          params: {
            name: "propose_intent",
            arguments: {
              goal: "Create new page acme-notes-dec, bump Acme ARR to $140k, set tier to 'Ent 2'",
              rationale: "Heard in hallway after standup that Acme might expand",
              suggestedTargets: ["acme-notes-dec"],
              evidence: [{ source: "hallway" }],
            },
          },
        },
        bridgeResponse: {
          jsonrpc: "2.0",
          id: 50,
          result: {
            content: [
              {
                type: "text",
                text: "Intent `int_0003_7d81aa` -> **ADAPTED** (revision: v2)\nPolicy Adaptations:\n- (pol-arr-evidence) Kept ARR=$95k; logged $140k rumor\n- (pol-schema-typing) Normalized 'Ent 2' -> 'enterprise_v2'\n- (pol-canonical-pages) Merged into accounts/acme-corp",
              },
            ],
            structuredContent: {
              intentId: "int_0003_7d81aa",
              outcome: "adapted",
              revision: "v2",
              adaptations: [
                { policyId: "pol-arr-evidence", description: "Kept ARR=$95k; logged rumor" },
                { policyId: "pol-schema-typing", description: "Normalized 'Ent 2' -> 'enterprise_v2'" },
                { policyId: "pol-canonical-pages", description: "Routed to accounts/acme-corp" },
              ],
            },
          },
        },
        workspaceState: {
          revision: "v2",
          entities: [
            { name: "accounts-db / acc-acme.arrUsd", value: "$95,000 (protected!)" },
            { name: "accounts-db / acc-acme.tier", value: "enterprise_v2 (normalized)", changed: true },
            { name: "Canonical Pages", value: "1 page: accounts/acme-corp (0 duplicates)", changed: true },
          ],
          policiesTriggered: ["pol-arr-evidence", "pol-schema-typing", "pol-canonical-pages"],
          receiptId: "int_0003_7d81aa @ v2",
        },
      },
    ],
  },
];

export const CONFORMANCE_CHECKS = [
  { id: "CONF-01", category: "Negotiation", requirement: "Server advertises capabilities.extensions['org.mcpintents/intents'] settings", status: "PASS" },
  { id: "CONF-02", category: "Negotiation", requirement: "Intent-aware client auto-selects Layer 1 native JSON-RPC intents/* methods", status: "PASS" },
  { id: "CONF-03", category: "Degradation", requirement: "Stock MCP host interacts cleanly via strictly 3 bridge tools + initialize.instructions", status: "PASS" },
  { id: "CONF-04", category: "Discovery", requirement: "Zero required passive MCP Resources (resources/read)", status: "PASS" },
  { id: "CONF-05", category: "Parity", requirement: "Layer 1 and Layer 2 return schema-identical ContextResponse and IntentResolution", status: "PASS" },
  { id: "CONF-06", category: "Minimalism", requirement: "Wire schema contains strictly 3 enums matching mcp-intents-v0.2.schema.json", status: "PASS" },
  { id: "CONF-07", category: "Bridge", requirement: "Layer 2 tools/call returns concise Markdown content + typed structuredContent", status: "PASS" },
  { id: "CONF-08", category: "Errors", requirement: "Domain negotiating/rejected outcomes return normal JSON-RPC results (isError: false)", status: "PASS" },
  { id: "CONF-09", category: "Lifecycle", requirement: "adapted outcomes MUST populate non-empty adaptations[] and committed changes[]", status: "PASS" },
  { id: "CONF-10", category: "Lifecycle", requirement: "negotiating outcomes populate round/maxRounds/reason without committing state", status: "PASS" },
  { id: "CONF-11", category: "Negotiation", requirement: "respond_to_intent(accept_counter) commits atomically and emits receipt", status: "PASS" },
  { id: "CONF-12", category: "Negotiation", requirement: "respond_to_intent(cancel) settles to rejected (caller-cancelled) cleanly", status: "PASS" },
  { id: "CONF-13", category: "Bounded", requirement: "revise exceeding maxNegotiationRounds settles to rejected (governance-max-rounds)", status: "PASS" },
  { id: "CONF-14", category: "Terminal", requirement: "respond_to_intent on terminal or unknown intentId returns error (-32602)", status: "PASS" },
  { id: "CONF-15", category: "Concurrency", requirement: "Stale basedOnRevision !== currentRevision detects conflicts without silent clobber", status: "PASS" },
  { id: "CONF-16", category: "Idempotency", requirement: "Repeated idempotencyKey replays original IntentResolution without double-commit", status: "PASS" },
  { id: "CONF-17", category: "Security", requirement: "Zero untrusted actor fields on wire; identity comes solely from extra.authInfo", status: "PASS" },
  { id: "CONF-18", category: "Audit", requirement: "Every accepted/adapted commit emits an immutable audit receipt", status: "PASS" },
] as const;

export const LIFECYCLE_STEPS = [
  {
    step: 1,
    title: "Prototype",
    status: "done" as const,
    badge: "Complete",
    detail:
      "Experimental specification in ext-intents/specification/experimental/intents/, machine-generated JSON Schema, wire examples, and 7-scenario empirical benchmark.",
  },
  {
    step: 2,
    title: "Propose Beta (Extensions Track SEP)",
    status: "current" as const,
    badge: "Draft Ready",
    detail:
      "Ready-to-submit Extensions Track SEP in sep/SEP-DRAFT-mcp-intents.md stating Stable destination (with optional future Core promotion).",
  },
  {
    step: 3,
    title: "Implement in Official SDK",
    status: "done" as const,
    badge: "Complete (TS)",
    detail:
      "Reference dual-layer IntentMcpServer + IntentClient built directly on @modelcontextprotocol/sdk (^1.32.2) with 11/11 passing Vitest tests (required before SEP review).",
  },
  {
    step: 4,
    title: "Core Maintainer Review",
    status: "pending" as const,
    badge: "Next",
    detail:
      "Sponsoring Working Group & MCP Core Maintainers review the Extensions Track SEP alongside Notion internal validation and Anthropic/OpenAI partner feedback.",
  },
  {
    step: 5,
    title: "Publish Beta",
    status: "pending" as const,
    badge: "Upcoming",
    detail:
      "Open PR moving the specification from specification/experimental/ to specification/beta/ in modelcontextprotocol/ext-intents under io.modelcontextprotocol/intents.",
  },
  {
    step: 6,
    title: "Gather Production Evidence",
    status: "pending" as const,
    badge: "Tracker Ready",
    detail:
      "Maintain public list of independent implementations and community feedback in implementations.md across Notion pilots and partner ecosystems.",
  },
  {
    step: 7,
    title: "Stabilize or Promote to Core",
    status: "pending" as const,
    badge: "Target",
    detail:
      "Second Extensions Track SEP (2 independent interoperating implementations + merged SEP-2484 conformance scenario) to specification/stable/, or Standards Track SEP into core MCP.",
  },
];

export const VIDEO_CATALOG = [
  {
    id: "protocol",
    title: "MCP Intents v0.2 — Complete Protocol Explainer",
    duration: "< 3 min · 1280×720",
    tag: "Featured Overview",
    file: "docs/videos/mcp-intents-explainer.mp4",
    description:
      "Hand-drawn crayon/Excalidraw walkthrough: 3-topology map, Layer 1 SEP-2133 vs. Layer 2 3-tool bridge, 3 primitives & 4 outcomes, and 3-step SAML SSO wire trace.",
  },
  {
    id: "S1",
    title: "S1 · Cheap Model Defense",
    duration: "0% -> 100% integrity",
    tag: "Safety",
    file: "docs/videos/S1-sloppy-butler.mp4",
    description: "Blocks hallway-rumor ARR overwrites, duplicate pages, and invalid enum strings in 1 adapted round-trip.",
  },
  {
    id: "S2",
    title: "S2 · Multi-Agent Concurrent Conflict",
    duration: "50% -> 100% integrity",
    tag: "Concurrency",
    file: "docs/videos/S2-concurrent-conflict.mp4",
    description: "3 concurrent agents (Eng, Sales, Notes Bot); surfaces stale-revision clash without silent clobbering.",
  },
  {
    id: "S3",
    title: "S3 · Institutional Memory Preservation",
    duration: "0% -> 100% integrity",
    tag: "Safety",
    file: "docs/videos/S3-adr-memory-preservation.mp4",
    description: "Prevents a coding assistant from erasing ADR-007 security rationale via append-only addendum counter-proposal.",
  },
  {
    id: "S4",
    title: "S4 · Release Gate & Negotiation",
    duration: "50% -> 100% integrity",
    tag: "Governance",
    file: "docs/videos/S4-release-gate-negotiation.mp4",
    description: "Enforces hard QA signoff gate and converges cleanly on qa_review via atomic accept_counter.",
  },
  {
    id: "S5",
    title: "S5 · Read-Side Context Efficiency",
    duration: "8 calls -> 1 call (-75% tok)",
    tag: "Efficiency",
    file: "docs/videos/S5-read-context-efficiency.mp4",
    description: "Cross-domain executive renewal briefing resolved in 1 request_context call instead of 8 blind CRUD reads.",
  },
  {
    id: "S6",
    title: "S6 · Domain-Agent Sync & CI Release Bot",
    duration: "33% -> 100% integrity",
    tag: "Interoperability",
    file: "docs/videos/S6-domain-agent-sync.mp4",
    description: "CRM Gardener syncs Accounts DB + canonical page atomically; CI Bot negotiates with Security Pen-Test attestation.",
  },
  {
    id: "S7",
    title: "S7 · Honest Trade-Off: Trivial Append",
    duration: "100% / +20% total tok",
    tag: "Trade-Off",
    file: "docs/videos/S7-trivial-write-tradeoff.mp4",
    description: "Transparently shows why Standard MCP stays faster & leaner for uncontested single-player writes.",
  },
];
