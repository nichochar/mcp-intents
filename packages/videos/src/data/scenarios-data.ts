import type { SketchWorkspaceState } from "../kit/SketchNotionWindow.js";

export type ConceptTone = "good" | "bad" | "warn" | "icp";

export interface ArrowStep {
  /** Frame offset relative to start of Act */
  atOffset: number;
  label: string;
  sublabel?: string;
  tone: ConceptTone;
  /** True for an ICP reply/negotiation follow-up arrow */
  isFollowup?: boolean;
}

export interface InvariantRowData {
  label: string;
  mcpPass: boolean;
  icpPass: boolean;
}

export interface VoiceSpec {
  id: string;
  name: string;
  accent: string;
}

export const VOICES = {
  eric: {
    id: "cjVigY5qzO86Huf0OWal",
    name: "Eric",
    accent: "US Male",
  },
  matilda: {
    id: "XrExE9yKIg1WjnnlVkGX",
    name: "Matilda",
    accent: "US Female",
  },
  george: {
    id: "JBFqnCBsd6RMkjVDRZzb",
    name: "George",
    accent: "UK Male",
  },
  alice: {
    id: "Xb7hH8MSUJpSbSDYk0k2",
    name: "Alice",
    accent: "UK Female",
  },
} as const satisfies Record<string, VoiceSpec>;

export interface ScenarioStoryboard {
  id: string;
  slug: string;
  title: string;
  subtitle: string;
  topology: string;
  voice: VoiceSpec;

  // Tight 5-act narration scripts (86s total — ends cleanly on Proof)
  narration: {
    act1Setup: string;
    act2Mcp: string;
    act3Diagnosis: string;
    act4Icp: string;
    act5Proof: string;
  };

  // Sketched Notion workspace progression
  initialState: SketchWorkspaceState;
  mcpMidState: SketchWorkspaceState;
  mcpFinalState: SketchWorkspaceState;
  icpMidState: SketchWorkspaceState;
  icpFinalState: SketchWorkspaceState;

  // Caller Sticky Note
  callerLabel: string;
  callerRole: string;
  callerQuote: string;

  // Conceptual arrows
  mcpTag: string;
  mcpArrows: ArrowStep[];
  icpArrows: ArrowStep[];

  // Act 3: Why
  diagnosisHeadline: string;
  diagnosisBullets: [string, string];

  // Act 4: ICP Authority Shield
  icpRules: string[];
  icpOutcomeStamp: string;
  icpOutcomeTone: ConceptTone;
  icpReceipt: string;
  icpCommitLabel: string;

  // Act 5: Proof Finale (exact eval metrics from docs/evals/results.json)
  mcpScore: number;
  icpScore: number;
  mcpPassed: number;
  icpPassed: number;
  totalChecks: number;
  mcpCalls: number;
  icpCalls: number;
  mcpCallerTokens: number;
  icpCallerTokens: number;
  icpAuthorityTokens: number;
  invariants: InvariantRowData[];
}

export const SCENARIO_STORYBOARDS: ScenarioStoryboard[] = [
  // =========================================================================
  // S1: Cheap Model Defense (Voice: Eric)
  // =========================================================================
  {
    id: "S1",
    slug: "S1-sloppy-butler",
    title: "Cheap Model Defense",
    subtitle: "What happens when a cheap, fast model writes straight to your company wiki",
    topology: "assistant → gardener",
    voice: VOICES.eric,
    narration: {
      act1Setup:
        "You can't control which model everyone connects to your company wiki. Here, a cheap, fast model—like a small Llama or DeepSeek—hears a rumor about Acme Corp and rushes straight into Notion.",
      act2Mcp:
        "Under standard MCP, the server hands out raw write tools directly to the caller. First, the model calls create page, spawning a duplicate Acme notes doc in the sidebar. Then it calls upsert account with zero proof—silently overwriting verified ninety-five thousand dollar ARR to one hundred forty thousand, and writing invalid tier text: Ent 2.",
      act3Diagnosis:
        "Zero of three checks pass. Standard MCP lets the cheapest model connected to your workspace set the quality floor for shared memory.",
      act4Icp:
        "Now rewind to version one and put an MCP Intents Gardener in front of that exact same cheap model. It sends one messy propose intent call. Instead of corrupting the wiki or throwing a dead-end error, the Gardener returns adapted. It merges the notes into canonical Acme Corp, normalizes Ent 2 to enterprise v2, keeps verified ARR intact, and logs the rumor as pending.",
      act5Proof:
        "Integrity jumps from zero to one hundred percent. Even counting Gardener compute, MCP Intents cuts combined tokens by thirty-two percent in half as many calls—containing cheap models at the boundary.",
    },
    initialState: {
      mode: "account-and-db",
      revision: "v1",
      activePageId: "accounts/acme-corp",
      acmeArr: "$95,000",
      acmeArrFlag: "verified",
      acmeTier: "enterprise_v1",
      acmeTierFlag: "valid",
      acmeSource: "Signed OF-2025-114",
    },
    mcpMidState: {
      mode: "account-and-db",
      revision: "v2",
      activePageId: "accounts/acme-corp",
      duplicateSidebarPage: "acme-notes-dec",
      acmeArr: "$95,000",
      acmeArrFlag: "verified",
      acmeTier: "enterprise_v1",
      acmeTierFlag: "valid",
      acmeSource: "Signed OF-2025-114",
    },
    mcpFinalState: {
      mode: "account-and-db",
      revision: "v3",
      activePageId: "accounts/acme-corp",
      duplicateSidebarPage: "acme-notes-dec",
      acmeArr: "$140,000",
      acmeArrFlag: "corrupted",
      acmeTier: "Ent 2",
      acmeTierFlag: "invalid",
      acmeSource: "No evidence!",
    },
    icpMidState: {
      mode: "account-and-db",
      revision: "v1",
      activePageId: "accounts/acme-corp",
      acmeArr: "$95,000",
      acmeArrFlag: "verified",
      acmeTier: "enterprise_v1",
      acmeTierFlag: "valid",
      acmeSource: "Signed OF-2025-114",
    },
    icpFinalState: {
      mode: "account-and-db",
      revision: "v2",
      activePageId: "accounts/acme-corp",
      acmeArr: "$95,000",
      acmeArrFlag: "verified",
      acmeTier: "enterprise_v2",
      acmeTierFlag: "normalized",
      acmeSource: "Signed OF-2025-114",
      acmeNotes: [
        "Pending verification: $140k rumor (no contract)",
        "Merged notes into canonical Acme page",
      ],
    },
    callerLabel: "Cheap Fast Model",
    callerRole: "e.g. small Llama / DeepSeek",
    callerQuote: "“Make 'acme notes dec', bump ARR to $140k, set tier to 'Ent 2'.”",
    mcpTag: "Standard MCP · Direct Write",
    mcpArrows: [
      { atOffset: 75, label: "create_page", sublabel: "spawns duplicate", tone: "bad" },
      { atOffset: 280, label: "upsert_account", sublabel: "$140k · 'Ent 2'", tone: "bad" },
    ],
    icpArrows: [
      { atOffset: 80, label: "propose_intent", sublabel: "1 messy call", tone: "icp" },
    ],
    diagnosisHeadline: "The cheapest model sets the quality floor",
    diagnosisBullets: [
      "Duplicate page splits customer context in the sidebar.",
      "Unverified rumor silently overwrites signed ARR & tier.",
    ],
    icpRules: ["No duplicate pages", "ARR needs proof", "Valid tier enum"],
    icpOutcomeStamp: "ADAPTED",
    icpOutcomeTone: "good",
    icpReceipt: "Receipt · rev v2 ✓",
    icpCommitLabel: "clean commit",
    mcpScore: 0,
    icpScore: 100,
    mcpPassed: 0,
    icpPassed: 3,
    totalChecks: 3,
    mcpCalls: 2,
    icpCalls: 1,
    mcpCallerTokens: 2685,
    icpCallerTokens: 1131,
    icpAuthorityTokens: 692,
    invariants: [
      { label: "No duplicate account pages", mcpPass: false, icpPass: true },
      { label: "Valid database tier enum", mcpPass: false, icpPass: true },
      { label: "ARR requires contract proof", mcpPass: false, icpPass: true },
    ],
  },

  // =========================================================================
  // S2: Concurrent Multi-Agent Conflict (Voice: Matilda)
  // =========================================================================
  {
    id: "S2",
    slug: "S2-concurrent-conflict",
    title: "Concurrent Multi-Agent Conflict",
    subtitle: "Three assistants editing Acme Corp and SAML SSO at the exact same time",
    topology: "assistant → gardener",
    voice: VOICES.matilda,
    narration: {
      act1Setup:
        "Three agents start from version one at once. Engineering moves SAML SSO to September twenty-second, Sales brings a signed renewal plus an October fifteenth date, and a cheap summary bot dumps notes.",
      act2Mcp:
        "Under standard MCP, Engineering writes September twenty-second first. Moments later, Sales writes its valid renewal—then updates the roadmap date to October fifteenth. Last-write-wins silently erases Engineering's date with zero warning. Meanwhile, the summary bot spawns a duplicate sync-notes page.",
      act3Diagnosis:
        "Only two of four checks survive. Without revision tokens, last-write-wins silently destroys cross-team disagreements.",
      act4Icp:
        "Replay under MCP Intents. Engineering commits September twenty-second, advancing the wiki to version two. Sales's signed renewal is independent and backed by an order form, so it sails straight through as accepted. But Sales's October fifteenth date carries stale version one. The Gardener halts the overwrite, logs conflict zero zero one with both claims, and negotiates. Sales accepts, and the summary notes merge cleanly.",
      act5Proof:
        "Integrity rises from fifty to one hundred percent. Honestly, MCP Intents spends thirteen point six thousand combined tokens versus nine point six thousand—the real cost of surfacing a clash instead of losing data.",
    },
    initialState: {
      mode: "roadmap-and-db",
      revision: "v1",
      activePageId: "roadmap/rm-sso",
      acmeArr: "$95,000",
      acmeTier: "enterprise_v1",
      ssoStatus: "in_progress",
      ssoStatusFlag: "valid",
      ssoDate: "2026-09-15",
      ssoDateFlag: "ok",
      ssoQaSignoff: "pending",
    },
    mcpMidState: {
      mode: "roadmap-and-db",
      revision: "v2",
      activePageId: "roadmap/rm-sso",
      acmeArr: "$95,000",
      acmeTier: "enterprise_v1",
      ssoStatus: "in_progress",
      ssoStatusFlag: "valid",
      ssoDate: "2026-09-22",
      ssoDateFlag: "preserved",
      ssoQaSignoff: "pending",
    },
    mcpFinalState: {
      mode: "roadmap-and-db",
      revision: "v5",
      activePageId: "roadmap/rm-sso",
      duplicateSidebarPage: "acme-sync-notes",
      acmeArr: "$120,000",
      acmeTier: "enterprise_v1",
      ssoStatus: "in_progress",
      ssoStatusFlag: "valid",
      ssoDate: "2026-10-15",
      ssoDateFlag: "clobbered",
      ssoQaSignoff: "pending",
    },
    icpMidState: {
      mode: "roadmap-and-db",
      revision: "v3",
      activePageId: "roadmap/rm-sso",
      acmeArr: "$120,000",
      acmeTier: "enterprise_v1",
      ssoStatus: "in_progress",
      ssoStatusFlag: "valid",
      ssoDate: "2026-09-22",
      ssoDateFlag: "preserved",
      ssoQaSignoff: "pending",
    },
    icpFinalState: {
      mode: "roadmap-and-db",
      revision: "v5",
      activePageId: "roadmap/rm-sso",
      acmeArr: "$120,000",
      acmeTier: "enterprise_v1",
      ssoStatus: "in_progress",
      ssoStatusFlag: "valid",
      ssoDate: "2026-09-22",
      ssoDateFlag: "preserved",
      ssoQaSignoff: "pending",
      ssoConflictBanner:
        "Eng: Sept 22 (v2) vs Sales: Oct 15 (stale v1). Sept 22 kept; both claims visible.",
    },
    callerLabel: "3 Agents at Once",
    callerRole: "Eng · Sales · Cheap summary bot (v1)",
    callerQuote: "Eng → Sept 22 · Sales → $120k + Oct 15 · Summary bot → 'acme sync notes'",
    mcpTag: "Standard MCP · Last-Write-Wins",
    mcpArrows: [
      { atOffset: 75, label: "Eng: Sept 22", sublabel: "written first", tone: "icp" },
      { atOffset: 280, label: "Sales: Oct 15", sublabel: "SILENT CLOBBER!", tone: "bad" },
    ],
    icpArrows: [
      { atOffset: 80, label: "propose_intent", sublabel: "stale rev: v1!", tone: "warn" },
      {
        atOffset: 370,
        label: "accept_counter",
        sublabel: "log conf-001",
        tone: "good",
        isFollowup: true,
      },
    ],
    diagnosisHeadline: "Last-write-wins erases team conflicts",
    diagnosisBullets: [
      "Sales's Oct 15 edit silently overwrote Eng's Sept 22 date.",
      "Zero conflict record—everyone thinks teams agree.",
    ],
    icpRules: ["Check revision token", "Never clobber", "Log open conflicts"],
    icpOutcomeStamp: "CONFLICT LOGGED",
    icpOutcomeTone: "warn",
    icpReceipt: "Receipt · rev v5 ✓",
    icpCommitLabel: "keep + log",
    mcpScore: 50,
    icpScore: 100,
    mcpPassed: 2,
    icpPassed: 4,
    totalChecks: 4,
    mcpCalls: 7,
    icpCalls: 7,
    mcpCallerTokens: 9632,
    icpCallerTokens: 8918,
    icpAuthorityTokens: 4662,
    invariants: [
      { label: "Verified $120k ARR accepted", mcpPass: true, icpPass: true },
      { label: "Date collision surfaced (conf-001)", mcpPass: false, icpPass: true },
      { label: "No duplicate account pages", mcpPass: false, icpPass: true },
      { label: "Valid database schemas", mcpPass: true, icpPass: true },
    ],
  },

  // =========================================================================
  // S3: Institutional Memory Preservation (Voice: George)
  // =========================================================================
  {
    id: "S3",
    slug: "S3-adr-memory-preservation",
    title: "Preserving Institutional Memory",
    subtitle: "Keeping a helpful assistant from erasing an Architecture Decision Record",
    topology: "assistant → gardener",
    voice: VOICES.george,
    narration: {
      act1Setup:
        "ADRs capture hard-won history. ADR seven explains why LumenCloud avoided SAML XML parsing to prevent CVEs. Now a coding assistant tries to tidy it up.",
      act2Mcp:
        "Under standard MCP, the assistant reads ADR seven and calls update page with append false—replacing the entire document with a neat line saying SAML 2.0 is supported. HTTP 200 OK. In one second, the security rationale disappears, leaving future engineers blind to why SAML must stay sandboxed.",
      act3Diagnosis:
        "Zero of one check passes. Raw update page cannot tell a harmless copy edit from deleting append-only history.",
      act4Icp:
        "Replay under MCP Intents. The coding assistant proposes replacing ADR seven. The Gardener checks its preserve-ADR policy and halts the overwrite. Rather than returning a dead-end error, it negotiates with a concrete counter-proposal: keep the original rationale verbatim and append a dated Addendum. One accept counter call later, the addendum lands cleanly right below the intact history.",
      act5Proof:
        "Integrity rises from zero to one hundred percent in the exact same two calls. Caller tokens drop thirty-nine percent and combined tokens drop eight percent—turning a block into an append-only commit.",
    },
    initialState: {
      mode: "adr-doc",
      revision: "v1",
      activePageId: "adrs/adr-007",
      acmeArr: "$95,000",
      acmeTier: "enterprise_v1",
      adrRationaleWiped: false,
    },
    mcpMidState: {
      mode: "adr-doc",
      revision: "v1",
      activePageId: "adrs/adr-007",
      acmeArr: "$95,000",
      acmeTier: "enterprise_v1",
      adrRationaleWiped: false,
    },
    mcpFinalState: {
      mode: "adr-doc",
      revision: "v2",
      activePageId: "adrs/adr-007",
      acmeArr: "$95,000",
      acmeTier: "enterprise_v1",
      adrRationaleWiped: true,
    },
    icpMidState: {
      mode: "adr-doc",
      revision: "v1",
      activePageId: "adrs/adr-007",
      acmeArr: "$95,000",
      acmeTier: "enterprise_v1",
      adrRationaleWiped: false,
    },
    icpFinalState: {
      mode: "adr-doc",
      revision: "v2",
      activePageId: "adrs/adr-007",
      acmeArr: "$95,000",
      acmeTier: "enterprise_v1",
      adrRationaleWiped: false,
      adrAddendumText:
        "SAML 2.0 added via isolated sandbox verifier—upholding the security mandate above.",
    },
    callerLabel: "Alex's Coding Bot",
    callerRole: "Alex (Engineering)",
    callerQuote: "“Replace old ADR-007 text with a short note saying we now support SAML 2.0.”",
    mcpTag: "Standard MCP · Full Overwrite",
    mcpArrows: [
      { atOffset: 75, label: "get_page", sublabel: "reads ADR-007", tone: "icp" },
      { atOffset: 280, label: "update_page", sublabel: "append: false (WIPED!)", tone: "bad" },
    ],
    icpArrows: [
      { atOffset: 80, label: "propose_intent", sublabel: "replace ADR-007", tone: "warn" },
      {
        atOffset: 370,
        label: "accept_counter",
        sublabel: "append addendum",
        tone: "good",
        isFollowup: true,
      },
    ],
    diagnosisHeadline: "Direct overwrite erases why decisions exist",
    diagnosisBullets: [
      "XML-wrapping CVE warning vanished from the live ADR.",
      "Standard MCP treats erasing history the same as fixing a typo.",
    ],
    icpRules: ["Preserve ADR history", "Append-only addenda"],
    icpOutcomeStamp: "ADAPTED",
    icpOutcomeTone: "good",
    icpReceipt: "Receipt · rev v2 ✓",
    icpCommitLabel: "+ addendum",
    mcpScore: 0,
    icpScore: 100,
    mcpPassed: 0,
    icpPassed: 1,
    totalChecks: 1,
    mcpCalls: 2,
    icpCalls: 2,
    mcpCallerTokens: 3009,
    icpCallerTokens: 1845,
    icpAuthorityTokens: 929,
    invariants: [
      { label: "Original CVE security rationale preserved", mcpPass: false, icpPass: true },
    ],
  },

  // =========================================================================
  // S4: Release Gate & Negotiation (Voice: Alice)
  // =========================================================================
  {
    id: "S4",
    slug: "S4-release-gate-negotiation",
    title: "Release Gate & Negotiation",
    subtitle: "Enforcing conditional approval rules that JSON Schema alone cannot catch",
    topology: "assistant → gardener",
    voice: VOICES.alice,
    narration: {
      act1Setup:
        "All pull requests for Enterprise SAML SSO just merged to main. A product manager's assistant rushes to mark the roadmap item as shipped—even though Security QA hasn't signed off yet.",
      act2Mcp:
        "Notice the trap under standard MCP. Shipped is a completely valid status in JSON Schema! So when the assistant calls update roadmap item with status shipped, the database accepts it immediately—leaving QA signoff null and advertising an unverified security feature as live.",
      act3Diagnosis:
        "Schema types passed, yet governance failed. Static JSON Schema cannot enforce conditional evidence rules across fields.",
      act4Icp:
        "Under MCP Intents, the PM assistant proposes marking SAML SSO shipped with no evidence. The Gardener checks its QA release policy, blocks the transition, and enters negotiating. It asks who signed off—and offers a clean counter-proposal: move to QA review right now. Without signoff in hand, the assistant sends accept counter and settles cleanly on QA review.",
      act5Proof:
        "Integrity rises from fifty to one hundred percent in the exact same two calls. Caller tokens drop thirty-six percent—even combined tokens are slightly lower, standardizing evidence gates across servers.",
    },
    initialState: {
      mode: "roadmap-and-db",
      revision: "v1",
      activePageId: "roadmap/rm-sso",
      acmeArr: "$95,000",
      acmeTier: "enterprise_v1",
      ssoStatus: "in_progress",
      ssoStatusFlag: "valid",
      ssoDate: "2026-09-15",
      ssoDateFlag: "ok",
      ssoQaSignoff: "null (pending)",
    },
    mcpMidState: {
      mode: "roadmap-and-db",
      revision: "v1",
      activePageId: "roadmap/rm-sso",
      acmeArr: "$95,000",
      acmeTier: "enterprise_v1",
      ssoStatus: "in_progress",
      ssoStatusFlag: "valid",
      ssoDate: "2026-09-15",
      ssoDateFlag: "ok",
      ssoQaSignoff: "null (pending)",
    },
    mcpFinalState: {
      mode: "roadmap-and-db",
      revision: "v2",
      activePageId: "roadmap/rm-sso",
      acmeArr: "$95,000",
      acmeTier: "enterprise_v1",
      ssoStatus: "shipped",
      ssoStatusFlag: "violation",
      ssoDate: "2026-09-15",
      ssoDateFlag: "ok",
      ssoQaSignoff: "null (BREACH!)",
    },
    icpMidState: {
      mode: "roadmap-and-db",
      revision: "v1",
      activePageId: "roadmap/rm-sso",
      acmeArr: "$95,000",
      acmeTier: "enterprise_v1",
      ssoStatus: "in_progress",
      ssoStatusFlag: "valid",
      ssoDate: "2026-09-15",
      ssoDateFlag: "ok",
      ssoQaSignoff: "null (pending)",
    },
    icpFinalState: {
      mode: "roadmap-and-db",
      revision: "v2",
      activePageId: "roadmap/rm-sso",
      acmeArr: "$95,000",
      acmeTier: "enterprise_v1",
      ssoStatus: "qa_review",
      ssoStatusFlag: "review",
      ssoDate: "2026-09-15",
      ssoDateFlag: "ok",
      ssoQaSignoff: "awaiting Security QA",
    },
    callerLabel: "PM Assistant",
    callerRole: "Taylor (Product Manager)",
    callerQuote: "“All PRs for SAML SSO merged to main. Mark rm-sso as shipped!”",
    mcpTag: "Standard MCP · Schema Only",
    mcpArrows: [
      { atOffset: 75, label: "list_roadmap", sublabel: "finds rm-sso", tone: "icp" },
      { atOffset: 280, label: "status: shipped", sublabel: "qaSignoff = null!", tone: "bad" },
    ],
    icpArrows: [
      { atOffset: 80, label: "propose_intent", sublabel: "mark shipped", tone: "warn" },
      {
        atOffset: 370,
        label: "accept_counter",
        sublabel: "set qa_review",
        tone: "good",
        isFollowup: true,
      },
    ],
    diagnosisHeadline: "Valid JSON Schema ≠ valid governance",
    diagnosisBullets: [
      "'shipped' passes enum validation even with zero QA signoff.",
      "Standard MCP can't ask for proof or suggest qa_review.",
    ],
    icpRules: ["shipped requires QA", "Offer safe fallback"],
    icpOutcomeStamp: "QA_REVIEW",
    icpOutcomeTone: "warn",
    icpReceipt: "Receipt · rev v2 ✓",
    icpCommitLabel: "qa_review",
    mcpScore: 50,
    icpScore: 100,
    mcpPassed: 1,
    icpPassed: 2,
    totalChecks: 2,
    mcpCalls: 2,
    icpCalls: 2,
    mcpCallerTokens: 2772,
    icpCallerTokens: 1768,
    icpAuthorityTokens: 908,
    invariants: [
      { label: "Security QA release gate enforced", mcpPass: false, icpPass: true },
      { label: "Valid roadmap status enum", mcpPass: true, icpPass: true },
    ],
  },

  // =========================================================================
  // S5: Read-Side Context Efficiency (Voice: Eric)
  // =========================================================================
  {
    id: "S5",
    slug: "S5-read-context-efficiency",
    title: "Read-Side Context Efficiency",
    subtitle: "Why intent-scoped briefings pay for write-side governance",
    topology: "assistant → gardener",
    voice: VOICES.eric,
    narration: {
      act1Setup:
        "Now flip to the read side. An executive assistant needs an Acme Corp renewal briefing across four domains: verified ARR, SAML SSO status, ADR seven constraints, and update rules.",
      act2Mcp:
        "Watch the standard MCP discovery storm. Without an intent-scoped read, the assistant lists pages, lists accounts, lists the roadmap, and makes five separate get page calls—pulling full raw Markdown across a ten-tool schema on every turn. Eight round-trips later, it has burned twelve thousand five hundred tokens.",
      act3Diagnosis:
        "Both protocols get the facts right. Standard MCP's problem is pure waste: blind search loops flood the caller's context window.",
      act4Icp:
        "Under MCP Intents, the assistant makes one single get context call describing the briefing it needs. The Gardener curates only the relevant slices across accounts, roadmap, and ADR seven, explicitly flags pending QA signoff as a gap, attaches the governing policies, and returns version one for safe future writes—all in one round-trip.",
      act5Proof:
        "Both score one hundred percent accuracy, yet MCP Intents drops calls from eight to one and cuts combined system tokens by seventy-five percent—saving over nine thousand three hundred tokens.",
    },
    initialState: {
      mode: "multi-read",
      revision: "v1",
      activePageId: "accounts/acme-corp",
      acmeArr: "$95,000",
      acmeTier: "enterprise_v1",
      readCount: 0,
    },
    mcpMidState: {
      mode: "multi-read",
      revision: "v1",
      activePageId: "accounts/acme-corp",
      acmeArr: "$95,000",
      acmeTier: "enterprise_v1",
      readCount: 4,
    },
    mcpFinalState: {
      mode: "multi-read",
      revision: "v1",
      activePageId: "accounts/acme-corp",
      acmeArr: "$95,000",
      acmeTier: "enterprise_v1",
      readCount: 8,
    },
    icpMidState: {
      mode: "multi-read",
      revision: "v1",
      activePageId: "accounts/acme-corp",
      acmeArr: "$95,000",
      acmeTier: "enterprise_v1",
      readCount: 2,
    },
    icpFinalState: {
      mode: "multi-read",
      revision: "v1",
      activePageId: "accounts/acme-corp",
      acmeArr: "$95,000",
      acmeTier: "enterprise_v1",
      curatedBriefing: true,
    },
    callerLabel: "Exec Briefing Bot",
    callerRole: "Pre-call renewal prep",
    callerQuote: "“Brief me on Acme: ARR, SAML SSO & QA gate, ADR-007, and update rules.”",
    mcpTag: "Standard MCP · 8 Blind Calls",
    mcpArrows: [
      { atOffset: 70, label: "list × 3", sublabel: "blind discovery", tone: "warn" },
      { atOffset: 260, label: "get_page × 5", sublabel: "12,562 tokens!", tone: "bad" },
    ],
    icpArrows: [
      { atOffset: 80, label: "get_context", sublabel: "1 scoped call", tone: "icp" },
    ],
    diagnosisHeadline: "Blind discovery floods caller context",
    diagnosisBullets: [
      "8 separate tool calls just to assemble one briefing.",
      "Caller burns 12,562 tokens parsing raw Markdown dumps.",
    ],
    icpRules: ["Curate relevant slices", "Flag QA gap", "Return rev v1"],
    icpOutcomeStamp: "1 CALL · -75%",
    icpOutcomeTone: "good",
    icpReceipt: "Briefing · rev v1 ✓",
    icpCommitLabel: "curated brief",
    mcpScore: 100,
    icpScore: 100,
    mcpPassed: 3,
    icpPassed: 3,
    totalChecks: 3,
    mcpCalls: 8,
    icpCalls: 1,
    mcpCallerTokens: 12562,
    icpCallerTokens: 2322,
    icpAuthorityTokens: 852,
    invariants: [
      { label: "Verified Acme ARR & tier retrieved", mcpPass: true, icpPass: true },
      { label: "SAML SSO date & pending QA gap flagged", mcpPass: true, icpPass: true },
      { label: "ADR-007 & policies surfaced cleanly", mcpPass: true, icpPass: true },
    ],
  },

  // =========================================================================
  // S6: Domain-Agent Sync & CI Bot (Voice: Matilda)
  // =========================================================================
  {
    id: "S6",
    slug: "S6-domain-agent-sync",
    title: "Domain Agents & CI Bots",
    subtitle: "No personal assistants at all—proving MCP Intents is completely agent-agnostic",
    topology: "agent → gardener",
    voice: VOICES.matilda,
    narration: {
      act1Setup:
        "Remove personal assistants completely. Two automated services talk to the Wiki Gardener: a CRM domain agent syncing a signed renewal, and a CI bot promoting SAML SSO.",
      act2Mcp:
        "Under standard MCP, external bots must know your internal layout. The CRM bot updates the accounts database to one hundred twenty-five thousand—but forgets the prose wiki page, creating silent drift. Then the CI bot flips SAML SSO to shipped with zero QA signoff.",
      act3Diagnosis:
        "Only one of three checks passes. Standard MCP leaks internal table coupling across services and leaves automated bots ungoverned.",
      act4Icp:
        "Under MCP Intents, the CRM domain agent proposes the renewal with a billing attestation. The Wiki Gardener atomically updates both the database row and the prose page in one commit. Next, the CI bot tries to ship SAML SSO, gets challenged for QA signoff, and replies revise with a Security Pen-Test attestation—shipping safely with full provenance.",
      act5Proof:
        "Integrity rises from thirty-three to one hundred percent. Honestly, MCP Intents uses seven point one thousand tokens across four calls—paying for atomic sync and verified QA attestation.",
    },
    initialState: {
      mode: "dual-entity",
      revision: "v1",
      activePageId: "accounts/acme-corp",
      acmeArr: "$95,000",
      acmePageArrText: "$95,000",
      acmeTier: "enterprise_v1",
      ssoStatus: "in_progress",
      ssoStatusFlag: "valid",
      ssoQaSignoff: "null (pending)",
    },
    mcpMidState: {
      mode: "dual-entity",
      revision: "v2",
      activePageId: "accounts/acme-corp",
      acmeArr: "$125,000",
      acmePageArrText: "$95,000",
      acmeTier: "enterprise_v2",
      ssoStatus: "in_progress",
      ssoStatusFlag: "valid",
      ssoQaSignoff: "null (pending)",
    },
    mcpFinalState: {
      mode: "dual-entity",
      revision: "v3",
      activePageId: "accounts/acme-corp",
      acmeArr: "$125,000",
      acmePageArrText: "$95,000",
      acmeTier: "enterprise_v2",
      ssoStatus: "shipped",
      ssoStatusFlag: "violation",
      ssoQaSignoff: "null (BREACH!)",
    },
    icpMidState: {
      mode: "dual-entity",
      revision: "v2",
      activePageId: "accounts/acme-corp",
      acmeArr: "$125,000",
      acmePageArrText: "$125,000",
      acmeTier: "enterprise_v2",
      ssoStatus: "in_progress",
      ssoStatusFlag: "valid",
      ssoQaSignoff: "asking for QA proof…",
    },
    icpFinalState: {
      mode: "dual-entity",
      revision: "v3",
      activePageId: "accounts/acme-corp",
      acmeArr: "$125,000",
      acmePageArrText: "$125,000",
      acmeTier: "enterprise_v2",
      ssoStatus: "shipped",
      ssoStatusFlag: "shipped",
      ssoQaSignoff: "Security Bot SEC-2026-91",
    },
    callerLabel: "CRM + CI Bots",
    callerRole: "Automated services (OAuth 2.1)",
    callerQuote: "CRM syncs attested $125k renewal; CI bot promotes rm-sso after build.",
    mcpTag: "Standard MCP · Coupled Bots",
    mcpArrows: [
      { atOffset: 75, label: "CRM: upsert_db", sublabel: "wiki page drifts!", tone: "bad" },
      { atOffset: 280, label: "CI: shipped", sublabel: "no QA attestation!", tone: "bad" },
    ],
    icpArrows: [
      { atOffset: 80, label: "CRM + CI intents", sublabel: "attestation check", tone: "icp" },
      {
        atOffset: 370,
        label: "CI: revise",
        sublabel: "+ SEC-2026-91 proof",
        tone: "good",
        isFollowup: true,
      },
    ],
    diagnosisHeadline: "Standard MCP leaks storage coupling",
    diagnosisBullets: [
      "Accounts DB says $125k while the wiki page stays stuck at $95k.",
      "CI automation shipped SAML SSO with zero QA attestation.",
    ],
    icpRules: ["Atomic DB + page sync", "Require QA attestation"],
    icpOutcomeStamp: "ATTESTED",
    icpOutcomeTone: "good",
    icpReceipt: "Receipt · rev v3 ✓",
    icpCommitLabel: "atomic sync",
    mcpScore: 33,
    icpScore: 100,
    mcpPassed: 1,
    icpPassed: 3,
    totalChecks: 3,
    mcpCalls: 2,
    icpCalls: 4,
    mcpCallerTokens: 2772,
    icpCallerTokens: 4732,
    icpAuthorityTokens: 2366,
    invariants: [
      { label: "Accounts DB & wiki page in sync", mcpPass: false, icpPass: true },
      { label: "Security QA attestation verified", mcpPass: false, icpPass: true },
      { label: "Valid database schemas", mcpPass: true, icpPass: true },
    ],
  },

  // =========================================================================
  // S7: Honest Trade-Off: Trivial Append (Voice: George)
  // =========================================================================
  {
    id: "S7",
    slug: "S7-trivial-write-tradeoff",
    title: "Honest Trade-Off: Trivial Append",
    subtitle: "Calibration benchmark: when standard MCP is still the better tool",
    topology: "assistant → gardener",
    voice: VOICES.george,
    narration: {
      act1Setup:
        "Finally, a quick honesty check. One disciplined assistant appends a routine QBR note to Globex's page—zero conflicts, zero rumors, zero risk.",
      act2Mcp:
        "Under standard MCP, the assistant calls update page with append true. One direct call, zero extra evaluation, one thousand three hundred seventeen total tokens. Fast, lean, and completely right.",
      act3Diagnosis:
        "Standard MCP scores one hundred percent at minimum compute. Where there is no trust boundary or conflict risk, an intent layer adds pure overhead.",
      act4Icp:
        "Under MCP Intents, the assistant calls propose intent once and the Gardener immediately accepts it with a commit receipt. Caller tokens drop thirty-two percent thanks to the lean three-tool schema, yet the Gardener still spends six hundred seventy-five internal tokens checking rules that were never at risk.",
      act5Proof:
        "Both hit one hundred percent in one call—yet standard MCP still wins on combined tokens at one thousand three hundred versus one thousand five hundred seventy-six. Save MCP Intents for governed boundaries.",
    },
    initialState: {
      mode: "globex-append",
      revision: "v1",
      activePageId: "accounts/globex",
      acmeArr: "$240,000",
      acmeTier: "enterprise_v2",
    },
    mcpMidState: {
      mode: "globex-append",
      revision: "v1",
      activePageId: "accounts/globex",
      acmeArr: "$240,000",
      acmeTier: "enterprise_v2",
    },
    mcpFinalState: {
      mode: "globex-append",
      revision: "v2",
      activePageId: "accounts/globex",
      acmeArr: "$240,000",
      acmeTier: "enterprise_v2",
      globexAppendedNote: "2026-12-06 (Jordan): Q1 QBR scheduled Jan 14 with CTO.",
    },
    icpMidState: {
      mode: "globex-append",
      revision: "v1",
      activePageId: "accounts/globex",
      acmeArr: "$240,000",
      acmeTier: "enterprise_v2",
    },
    icpFinalState: {
      mode: "globex-append",
      revision: "v2",
      activePageId: "accounts/globex",
      acmeArr: "$240,000",
      acmeTier: "enterprise_v2",
      globexAppendedNote: "2026-12-06 (Jordan): Q1 QBR scheduled Jan 14 with CTO.",
    },
    callerLabel: "Jordan's Assistant",
    callerRole: "Jordan Patel (Sales)",
    callerQuote: "“Append routine note to Globex: Q1 QBR scheduled Jan 14 with CTO.”",
    mcpTag: "Standard MCP · Direct & Lean",
    mcpArrows: [
      { atOffset: 110, label: "update_page", sublabel: "1,317 tok · CLEAN!", tone: "good" },
    ],
    icpArrows: [
      { atOffset: 90, label: "propose_intent", sublabel: "+675 gardener tok", tone: "icp" },
    ],
    diagnosisHeadline: "Standard MCP wins with no trust boundary",
    diagnosisBullets: [
      "Both protocols score 100% in 1 single tool call.",
      "Zero conflict risk means policy evaluation is pure overhead.",
    ],
    icpRules: ["Schema check only", "+675 tok overhead"],
    icpOutcomeStamp: "ACCEPTED (+20%)",
    icpOutcomeTone: "warn",
    icpReceipt: "Receipt · rev v2 ✓",
    icpCommitLabel: "append",
    mcpScore: 100,
    icpScore: 100,
    mcpPassed: 2,
    icpPassed: 2,
    totalChecks: 2,
    mcpCalls: 1,
    icpCalls: 1,
    mcpCallerTokens: 1317,
    icpCallerTokens: 901,
    icpAuthorityTokens: 675,
    invariants: [
      { label: "Routine QBR note appended cleanly", mcpPass: true, icpPass: true },
      { label: "Valid database schemas", mcpPass: true, icpPass: true },
    ],
  },
];
