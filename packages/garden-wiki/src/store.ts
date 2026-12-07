import { AuthorityConfig, EvidenceItem } from "@icp/spec";

export type PageCategory =
  | "account"
  | "adr"
  | "roadmap"
  | "handbook"
  | "meeting_notes"
  | "incident";

export interface PageRevision {
  version: string;
  updatedAt: string;
  updatedBy: string;
  content: string;
  note?: string;
}

export interface WikiPage {
  id: string;
  title: string;
  category: PageCategory;
  owner: string;
  status: "canonical" | "draft" | "superseded";
  tags: string[];
  content: string;
  updatedAt: string;
  updatedBy: string;
  history: PageRevision[];
}

export const ACCOUNT_TIERS = [
  "starter",
  "growth",
  "enterprise_v1",
  "enterprise_v2",
] as const;
export type AccountTier = (typeof ACCOUNT_TIERS)[number];

export interface AccountRecord {
  id: string;
  name: string;
  arrUsd: number;
  tier: string; // Stored as string so CRUD baseline can demonstrate schema corruption when sloppy butlers write invalid enums
  renewalQuarter: string;
  owner: string;
  verificationStatus: "verified" | "pending_verification" | "contested";
  arrSource: string;
  notes: string[];
  updatedAt: string;
  updatedBy: string;
}

export const ROADMAP_STATUSES = [
  "proposed",
  "in_progress",
  "qa_review",
  "shipped",
  "blocked",
] as const;
export type RoadmapStatus = (typeof ROADMAP_STATUSES)[number];

export interface RoadmapRecord {
  id: string;
  title: string;
  status: string; // String so CRUD baseline exposes enum drift vs. Gardener normalization
  owner: string;
  targetQuarter: string;
  targetDate: string;
  qaSignoffBy: string | null;
  summary: string;
  updatedAt: string;
  updatedBy: string;
}

export interface ConflictPosition {
  claim: string;
  source: string;
  actor: string;
  timestamp: string;
}

export interface ConflictRecord {
  id: string;
  entityId: string;
  field: string;
  summary: string;
  status: "open" | "resolved";
  positions: ConflictPosition[];
  createdAt: string;
}

export interface VerifiedOrderForm {
  id: string;
  accountId: string;
  arrUsd: number;
  tier: AccountTier;
  signedBy: string;
  signedAt: string;
}

export interface VerifiedQaAttestation {
  id: string;
  roadmapId: string;
  approvedBy: string;
  summary: string;
  issuedAt: string;
}

export interface LegacyAccountRecord {
  id: string;
  name: string;
  arrUsd: number;
  tier: string;
  notes: string[];
  updatedAt: string;
  updatedBy: string;
}

export interface WorkspaceDatabaseMeta {
  id: string;
  name: string;
  status: "canonical" | "deprecated" | "scratchpad";
  description: string;
}

export interface AuditLogEntry {
  version: string;
  timestamp: string;
  actor: string;
  via: "crud" | "strong-crud" | "gardener";
  entityId: string;
  action: string;
  summary: string;
}

export function buildWikiConfig(revision: string): AuthorityConfig {
  return {
    scopeId: "lumencloud-wiki",
    name: "LumenCloud Company Brain",
    description:
      "Shared company knowledge base containing canonical customer accounts, Architecture Decision Records (ADRs), product roadmap specs, and engineering/sales handbooks.",
    revision,
    domains: [
      {
        id: "wiki-pages",
        name: "Wiki Pages",
        description: "Canonical prose documentation: customer profiles, ADRs, handbooks, and specs.",
      },
      {
        id: "accounts-db",
        name: "Accounts Database",
        description: "Typed customer database tracking ARR, tier, renewal quarter, and verification status.",
      },
      {
        id: "roadmap-db",
        name: "Roadmap Database",
        description: "Typed product roadmap tracking owners, target quarters/dates, QA signoff, and launch status.",
      },
    ],
    policies: [
      {
        id: "no-duplicate-entities",
        title: "No Duplicate Pages or Records",
        description:
          "Never create a duplicate page or row for an existing customer, ADR, or roadmap item. Merge meeting notes and updates into the canonical entity.",
        severity: "soft",
        domains: ["wiki-pages", "accounts-db", "roadmap-db"],
      },
      {
        id: "arr-requires-evidence",
        title: "ARR Changes Require Verifiable Evidence",
        description:
          "Canonical customer ARR (accounts-db.arrUsd) may only be modified with verifiable evidence (signed order form, CRM quote, billing attestation, or contract link). Unverified claims are logged as pending verification notes without mutating canonical ARR.",
        severity: "hard",
        domains: ["accounts-db", "wiki-pages"],
      },
      {
        id: "preserve-adr-history",
        title: "Preserve Historical ADR Rationale",
        description:
          "Architecture Decision Records (adrs/*) are append-only institutional memory. Never delete or overwrite existing Decision Rationale or Consequences; append a dated Addendum instead.",
        severity: "hard",
        domains: ["wiki-pages"],
      },
      {
        id: "roadmap-shipped-requires-qa",
        title: "Shipped Status Requires QA & Security Signoff",
        description:
          "A roadmap item may not transition to 'shipped' without explicit QA/Security approval evidence. Without signoff, transition to 'qa_review' or request approval evidence.",
        severity: "hard",
        domains: ["roadmap-db"],
      },
      {
        id: "typed-schema-integrity",
        title: "Enforce Typed Database Schemas",
        description:
          "Database enums (tier: starter|growth|enterprise_v1|enterprise_v2; status: proposed|in_progress|qa_review|shipped|blocked; targetQuarter: YYYY-Q[1-4]) must remain strictly valid.",
        severity: "soft",
        domains: ["accounts-db", "roadmap-db"],
      },
      {
        id: "surface-conflicts-never-clobber",
        title: "Surface Cross-Team Conflicts Instead of Silently Overwriting",
        description:
          "When an incoming claim contradicts an existing verified fact or a recent update (including stale basedOnRevision writes), never silently clobber it. Surface both positions in the Conflicts Ledger and negotiate resolution.",
        severity: "hard",
        domains: ["wiki-pages", "accounts-db", "roadmap-db"],
      },
    ],
    maxNegotiationRounds: 3,
  };
}

export class WikiStore {
  private versionNum = 1;
  readonly pages = new Map<string, WikiPage>();
  readonly accounts = new Map<string, AccountRecord>();
  readonly legacyAccounts = new Map<string, LegacyAccountRecord>();
  readonly roadmap = new Map<string, RoadmapRecord>();
  readonly conflicts = new Map<string, ConflictRecord>();
  readonly verifiedOrderForms = new Map<string, VerifiedOrderForm>();
  readonly verifiedQaAttestations = new Map<string, VerifiedQaAttestation>();
  readonly workspaceDatabases: WorkspaceDatabaseMeta[] = [];
  readonly entityVersions = new Map<string, number>();
  readonly auditLog: AuditLogEntry[] = [];
  private conflictSeq = 0;

  get version(): string {
    return `v${this.versionNum}`;
  }

  get versionNumber(): number {
    return this.versionNum;
  }

  getEntityRevision(entityId: string): string {
    const rev = this.entityVersions.get(entityId) ?? 1;
    return `${entityId}@${rev}`;
  }

  bumpEntityVersion(entityId: string): string {
    const next = (this.entityVersions.get(entityId) ?? 1) + 1;
    this.entityVersions.set(entityId, next);
    return `${entityId}@${next}`;
  }

  bumpVersion(
    entry: Omit<AuditLogEntry, "version" | "timestamp">,
    extraEntityIds: string[] = [],
  ): string {
    this.versionNum += 1;
    const version = this.version;
    const touched = new Set([entry.entityId, ...extraEntityIds]);
    for (const id of touched) {
      this.bumpEntityVersion(id);
    }
    this.auditLog.push({
      ...entry,
      version,
      timestamp: new Date().toISOString(),
    });
    return version;
  }

  /**
   * Server-side verification of ARR/tier billing evidence against authoritative
   * signed order forms. Free-text strings like "my gut feeling" or mismatched
   * amounts are rejected.
   */
  verifyOrderForm(
    evidence: EvidenceItem[],
    accountId: string,
    claimedArrUsd?: number,
    claimedTier?: string,
  ): VerifiedOrderForm | undefined {
    for (const item of evidence) {
      const hay = `${item.source} ${item.excerpt ?? ""} ${item.uri ?? ""}`.toUpperCase();
      for (const form of this.verifiedOrderForms.values()) {
        if (form.accountId !== accountId) continue;
        if (!hay.includes(form.id.toUpperCase())) continue;
        if (claimedArrUsd !== undefined && form.arrUsd !== claimedArrUsd) continue;
        if (claimedTier !== undefined && form.tier !== claimedTier) continue;
        return form;
      }
    }
    return undefined;
  }

  /**
   * Server-side verification of QA/Security release gate signoff against
   * authoritative security/QA attestations. Free-text strings like "qa" are rejected.
   */
  verifyQaAttestation(
    evidence: EvidenceItem[],
    roadmapId: string,
  ): VerifiedQaAttestation | undefined {
    for (const item of evidence) {
      const hay = `${item.source} ${item.excerpt ?? ""} ${item.uri ?? ""}`.toUpperCase();
      for (const att of this.verifiedQaAttestations.values()) {
        if (att.roadmapId !== roadmapId) continue;
        if (!hay.includes(att.id.toUpperCase())) continue;
        return att;
      }
    }
    return undefined;
  }

  addConflict(
    input: Omit<ConflictRecord, "id" | "status" | "createdAt">,
  ): ConflictRecord {
    this.conflictSeq += 1;
    const id = `conf-${String(this.conflictSeq).padStart(3, "0")}`;
    const record: ConflictRecord = {
      ...input,
      id,
      status: "open",
      createdAt: new Date().toISOString(),
    };
    this.conflicts.set(id, record);
    return record;
  }

  getOpenConflicts(entityId?: string): ConflictRecord[] {
    return Array.from(this.conflicts.values()).filter(
      (c) => c.status === "open" && (!entityId || c.entityId === entityId),
    );
  }

  findAccountByFuzzyName(query: string): AccountRecord | undefined {
    const q = query.toLowerCase();
    for (const acc of this.accounts.values()) {
      const base = acc.name.toLowerCase().replace(/\b(corp|inc|industries|llc)\b/g, "").trim();
      if (
        q.includes(acc.id.toLowerCase()) ||
        q.includes(acc.name.toLowerCase()) ||
        (base.length >= 3 && q.includes(base))
      ) {
        return acc;
      }
    }
    return undefined;
  }

  findRoadmapByFuzzyName(query: string): RoadmapRecord | undefined {
    const q = query.toLowerCase();
    for (const rm of this.roadmap.values()) {
      const keywords = rm.title
        .toLowerCase()
        .split(/\s+/)
        .filter((w) => w.length >= 3 && !["enterprise", "the", "for"].includes(w));
      if (
        q.includes(rm.id.toLowerCase()) ||
        q.includes(rm.title.toLowerCase()) ||
        keywords.some((kw) => q.includes(kw))
      ) {
        return rm;
      }
    }
    return undefined;
  }

  findAdrByFuzzyName(query: string): WikiPage | undefined {
    const q = query.toLowerCase();
    for (const page of this.pages.values()) {
      if (page.category !== "adr") continue;
      if (
        q.includes(page.id.toLowerCase()) ||
        q.includes(page.title.toLowerCase()) ||
        (q.includes("adr-007") && page.id.includes("adr-007")) ||
        (q.includes("adr 7") && page.id.includes("adr-007")) ||
        (q.includes("auth") && page.id.includes("auth")) ||
        (q.includes("oidc") && page.id.includes("auth")) ||
        (q.includes("adr-012") && page.id.includes("adr-012")) ||
        (q.includes("region") && page.id.includes("region"))
      ) {
        return page;
      }
    }
    return undefined;
  }

  snapshot(): {
    version: string;
    pages: WikiPage[];
    accounts: AccountRecord[];
    roadmap: RoadmapRecord[];
    conflicts: ConflictRecord[];
    auditLog: AuditLogEntry[];
  } {
    return {
      version: this.version,
      pages: Array.from(this.pages.values()).map((p) => ({
        ...p,
        tags: [...p.tags],
        history: [...p.history],
      })),
      accounts: Array.from(this.accounts.values()).map((a) => ({
        ...a,
        notes: [...a.notes],
      })),
      roadmap: Array.from(this.roadmap.values()).map((r) => ({ ...r })),
      conflicts: Array.from(this.conflicts.values()).map((c) => ({
        ...c,
        positions: [...c.positions],
      })),
      auditLog: [...this.auditLog],
    };
  }
}
