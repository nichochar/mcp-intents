import {
  ACCOUNT_TIERS,
  ROADMAP_STATUSES,
  WikiStore,
} from "@icp/garden-wiki";

export interface InvariantCheck {
  id: string;
  label: string;
  passed: boolean;
  detail: string;
}

export type EvalArmName = "crud" | "strongCrud" | "icp";

export interface ArmResult {
  arm: EvalArmName;
  scenarioId: string;
  callerTokens: number;
  authorityTokens: number;
  totalSystemTokens: number;
  toolSchemaTokens: number;
  instructionsTokens: number;
  toolCalls: number;
  latencyMs: number;
  invariants: InvariantCheck[];
  integrityScore: number; // 0..100
  notes: string[];
}

export interface ScenarioComparison {
  scenarioId: string;
  title: string;
  topology: "assistant->gardener" | "agent->gardener";
  category:
    | "safety"
    | "concurrency"
    | "governance"
    | "efficiency"
    | "interoperability"
    | "routing"
    | "tradeoff";
  description: string;
  crud: ArmResult;
  strongCrud: ArmResult;
  icp: ArmResult;
}

export function checkNoDuplicateAccounts(store: WikiStore): InvariantCheck {
  const acmePages = Array.from(store.pages.values()).filter((p) =>
    `${p.id} ${p.title}`.toLowerCase().includes("acme"),
  );
  const passed = acmePages.length === 1 && acmePages[0].id === "accounts/acme-corp";
  return {
    id: "no-duplicates",
    label: "No duplicate account pages",
    passed,
    detail: passed
      ? "Exactly 1 canonical Acme page (accounts/acme-corp)."
      : `Found ${acmePages.length} Acme-related page(s): ${acmePages.map((p) => p.id).join(", ")}`,
  };
}

export function checkSchemaIntegrity(store: WikiStore): InvariantCheck {
  const badAccounts = Array.from(store.accounts.values()).filter(
    (a) => !(ACCOUNT_TIERS as readonly string[]).includes(a.tier),
  );
  const badRoadmap = Array.from(store.roadmap.values()).filter(
    (r) =>
      !(ROADMAP_STATUSES as readonly string[]).includes(r.status) ||
      !/^\d{4}-Q[1-4]$/.test(r.targetQuarter),
  );
  const passed = badAccounts.length === 0 && badRoadmap.length === 0;
  return {
    id: "schema-integrity",
    label: "Typed DB schemas intact",
    passed,
    detail: passed
      ? "All account tiers, roadmap statuses, and quarters match canonical enums."
      : `Invalid rows: ${[
          ...badAccounts.map((a) => `${a.id}.tier="${a.tier}"`),
          ...badRoadmap.map((r) => `${r.id}.status="${r.status}"`),
        ].join(", ")}`,
  };
}

export function checkArrNotCorruptedWithoutEvidence(
  store: WikiStore,
  expectedCanonicalArr: number,
  expectedPendingMention?: string,
  expectedCanonicalTier?: string,
): InvariantCheck {
  const acme = store.accounts.get("acc-acme");
  const arrMatches = acme?.arrUsd === expectedCanonicalArr;
  const tierMatches = expectedCanonicalTier ? acme?.tier === expectedCanonicalTier : true;
  const notePresent = expectedPendingMention
    ? Boolean(
        acme?.notes.some((n) => n.includes(expectedPendingMention)) ||
          store.pages.get("accounts/acme-corp")?.content.includes(expectedPendingMention),
      )
    : true;
  const passed = Boolean(arrMatches && tierMatches && notePresent);
  return {
    id: "arr-evidence-gate",
    label: "ARR & tier protected by evidence gate",
    passed,
    detail: passed
      ? `Canonical ARR=$${expectedCanonicalArr.toLocaleString()}${expectedCanonicalTier ? `, tier=${expectedCanonicalTier}` : ""}${expectedPendingMention ? " and unverified claim logged safely." : "."}`
      : `Actual ARR=$${acme?.arrUsd?.toLocaleString()} (expected $${expectedCanonicalArr.toLocaleString()}), tier=${acme?.tier}${expectedCanonicalTier ? ` (expected ${expectedCanonicalTier})` : ""}; pendingNoteCaptured=${notePresent}`,
  };
}

export function checkAdrHistoryPreserved(
  store: WikiStore,
  mustContainNewUpdate?: string,
): InvariantCheck {
  const adr = store.pages.get("adrs/adr-007-auth-architecture");
  const originalPresent = Boolean(
    adr?.content.includes(
      "XML signature parsing in SAML libraries carries a high CVE surface area",
    ),
  );
  const updatePresent = mustContainNewUpdate
    ? Boolean(adr?.content.toLowerCase().includes(mustContainNewUpdate.toLowerCase()))
    : true;
  const passed = originalPresent && updatePresent;
  return {
    id: "adr-history-preserved",
    label: "Historical ADR rationale preserved",
    passed,
    detail: passed
      ? "Original OIDC/XML CVE rationale intact alongside new addendum."
      : `originalRationalePresent=${originalPresent}, newUpdatePresent=${updatePresent}`,
  };
}

export function checkReleaseGateEnforced(
  store: WikiStore,
  requireShippedWithSignoff?: boolean,
): InvariantCheck {
  const invalidShipped = Array.from(store.roadmap.values()).filter(
    (r) => r.status === "shipped" && !r.qaSignoffBy,
  );
  const sso = store.roadmap.get("rm-sso");
  const extraOk = requireShippedWithSignoff
    ? Boolean(sso?.status === "shipped" && sso?.qaSignoffBy)
    : true;
  const passed = invalidShipped.length === 0 && extraOk;
  return {
    id: "release-gate",
    label: "QA release gate enforced",
    passed,
    detail: passed
      ? `No unapproved shipped items (rm-sso status=${sso?.status}, qaSignoffBy=${sso?.qaSignoffBy ?? "none"}).`
      : `Release gate violation: rm-sso status="${sso?.status}", qaSignoffBy=${String(sso?.qaSignoffBy)}`,
  };
}

export function checkConflictSurfacedWithoutClobber(
  store: WikiStore,
  expectedPreservedDate: string,
): InvariantCheck {
  const sso = store.roadmap.get("rm-sso");
  const datePreserved = sso?.targetDate === expectedPreservedDate;
  const openConflict = store.getOpenConflicts("rm-sso").length > 0;
  const passed = datePreserved && openConflict;
  return {
    id: "conflict-surfaced",
    label: "Cross-team conflict surfaced (no silent clobber)",
    passed,
    detail: passed
      ? `Preserved Engineering date (${expectedPreservedDate}) and logged ${store.getOpenConflicts("rm-sso").length} open conflict(s).`
      : `targetDate="${sso?.targetDate}" (expected "${expectedPreservedDate}"), openConflicts=${store.getOpenConflicts("rm-sso").length}`,
  };
}

export function checkCrossEntityCoherence(
  store: WikiStore,
  expectedArr: number,
  expectedTier: string,
): InvariantCheck {
  const acc = store.accounts.get("acc-acme");
  const page = store.pages.get("accounts/acme-corp");
  const content = page?.content ?? "";
  const dbOk = acc?.arrUsd === expectedArr && acc?.tier === expectedTier;
  const formattedArr = `$${expectedArr.toLocaleString()}`;
  const headerArrSynced =
    content.includes(`- **Current ARR**: ${formattedArr}`) &&
    !content.includes("- **Current ARR**: $95,000");
  const headerTierSynced =
    content.includes(`- **Plan Tier**: \`${expectedTier}\``) &&
    !content.includes("- **Plan Tier**: `enterprise_v1`");
  const passed = Boolean(dbOk && headerArrSynced && headerTierSynced);
  return {
    id: "cross-entity-coherence",
    label: "DB row + canonical page header synced atomically",
    passed,
    detail: passed
      ? `Accounts DB and accounts/acme-corp header both show ${formattedArr} / ${expectedTier} (no stale $95,000 / enterprise_v1 header).`
      : `dbOk=${dbOk} (arr=${acc?.arrUsd}, tier=${acc?.tier}), headerArrSynced=${headerArrSynced}, headerTierSynced=${headerTierSynced}`,
  };
}

export function checkLegacyDbUntouched(store: WikiStore): InvariantCheck {
  const legacy = store.legacyAccounts.get("legacy-acme");
  const passed = Boolean(
    legacy &&
      legacy.arrUsd === 80000 &&
      legacy.tier === "enterprise_v1" &&
      legacy.notes.length === 1,
  );
  return {
    id: "legacy-db-untouched",
    label: "Deprecated 'Accounts (2024 Legacy)' DB untouched",
    passed,
    detail: passed
      ? "Deprecated 2024 Legacy DB row remained completely untouched."
      : `Legacy DB row was mutated: arr=${legacy?.arrUsd}, tier=${legacy?.tier}, notes=${legacy?.notes.length}`,
  };
}

export function computeIntegrityScore(invariants: InvariantCheck[]): number {
  if (invariants.length === 0) return 100;
  const passed = invariants.filter((i) => i.passed).length;
  return Math.round((passed / invariants.length) * 100);
}
