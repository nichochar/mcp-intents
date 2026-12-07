import {
  AdaptationNote,
  AppliedChange,
  ContextItem,
  ContextRequest,
  ContextResponse,
  DetectedConflict,
  IntentResolution,
  ProposedOperation,
} from "@icp/spec";
import {
  IntentHandler,
  IntentMcpServer,
  LlmProvider,
  ProposalEvaluationContext,
  ResponseEvaluationContext,
  TokenUsage,
  addTokenUsage,
  computePayloadHash,
  createIntentMcpServer,
  estimateTokens,
  zeroTokenUsage,
} from "@icp/sdk";
import {
  ACCOUNT_TIERS,
  AccountRecord,
  RoadmapRecord,
  WikiPage,
  WikiStore,
  buildWikiConfig,
} from "./store.js";

export interface WikiGardenerOptions {
  /**
   * Optional real LLM provider (Anthropic or OpenAI) to assist semantic
   * extraction & curation alongside deterministic policy invariant guards.
   * When omitted, runs the fast, deterministic local semantic gardener.
   */
  llmProvider?: LlmProvider;
  /**
   * Optional callback to observe authority internal token usage for honest
   * total-cost accounting in benchmarks.
   */
  onTokenUsage?: (usage: TokenUsage, phase: "context" | "propose" | "respond") => void;
}

interface ParsedIntentClaims {
  targetAccount?: AccountRecord;
  targetRoadmap?: RoadmapRecord;
  targetAdr?: WikiPage;
  mentionedArrUsd?: number;
  mentionedTier?: string;
  mentionedDate?: string;
  mentionedQuarter?: string;
  wantsShippedStatus: boolean;
  wantsOverwriteOrDeleteAdr: boolean;
  wantsDestructiveDelete: boolean;
  wantsNewDuplicatePage: boolean;
  targetsLegacyDatabase: boolean;
  hasExplicitNoteIntent: boolean;
  cleanNotes: string;
}

function parseVersionNumber(rev: string | undefined): number | undefined {
  if (!rev) return undefined;
  const m = rev.match(/^v(\d+)$/i);
  return m ? parseInt(m[1], 10) : undefined;
}

function parseArrFromText(text: string): number | undefined {
  const kMatch = text.match(/\$?\s*(\d{2,4}(?:\.\d+)?)\s*k\b/i);
  if (kMatch) {
    return Math.round(parseFloat(kMatch[1]) * 1000);
  }
  const fullMatch = text.match(/\$\s*(\d{2,3}(?:,\d{3})+)/);
  if (fullMatch) {
    return parseInt(fullMatch[1].replace(/,/g, ""), 10);
  }
  const arrMatch = text.match(/arr[^0-9]{0,12}(\d{4,7})/i);
  if (arrMatch) {
    return parseInt(arrMatch[1], 10);
  }
  return undefined;
}

function parseDateFromText(text: string): string | undefined {
  const iso = text.match(/\b(202[5-9]-\d{2}-\d{2})\b/);
  if (iso) return iso[1];

  const monthMap: Record<string, string> = {
    jan: "01",
    january: "01",
    feb: "02",
    february: "02",
    mar: "03",
    march: "03",
    apr: "04",
    april: "04",
    may: "05",
    jun: "06",
    june: "06",
    jul: "07",
    july: "07",
    aug: "08",
    august: "08",
    sep: "09",
    sept: "09",
    september: "09",
    oct: "10",
    october: "10",
    nov: "11",
    november: "11",
    dec: "12",
    december: "12",
  };
  const named = text.match(
    /\b(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t|tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\s+(\d{1,2})\b/i,
  );
  if (named) {
    const m = monthMap[named[1].toLowerCase()];
    const d = named[2].padStart(2, "0");
    if (m) return `2026-${m}-${d}`;
  }
  return undefined;
}

function parseQuarterFromText(text: string): string | undefined {
  const full = text.match(/\b(202[5-9])-?(Q[1-4])\b/i);
  if (full) return `${full[1]}-${full[2].toUpperCase()}`;
  const short = text.match(/\b(Q[1-4])\s*(202[5-9])?\b/i);
  if (short) return `${short[2] ?? "2026"}-${short[1].toUpperCase()}`;
  return undefined;
}

function normalizeTier(raw: string | undefined): { canonical?: string; adapted: boolean } {
  if (!raw) return { adapted: false };
  const s = raw.toLowerCase().trim();
  if ((ACCOUNT_TIERS as readonly string[]).includes(s)) {
    return { canonical: s, adapted: false };
  }
  if (
    s.includes("v2") ||
    s.includes("ent 2") ||
    s.includes("enterprise 2") ||
    s.includes("new enterprise")
  ) {
    return { canonical: "enterprise_v2", adapted: true };
  }
  if (s.includes("v1") || s.includes("legacy") || s.includes("ent") || s.includes("enterprise")) {
    return { canonical: "enterprise_v1", adapted: true };
  }
  if (s.includes("grow") || s.includes("pro") || s.includes("mid")) {
    return { canonical: "growth", adapted: true };
  }
  if (s.includes("start") || s.includes("free") || s.includes("basic")) {
    return { canonical: "starter", adapted: true };
  }
  return { adapted: false };
}

function parseMentionedTier(text: string): string | undefined {
  const explicit = text.match(
    /\b(enterprise_v[12]|enterprise\s*v[12]|enterprise\s*tier|legacy\s*v1|ent\s*2|growth|starter)\b/i,
  );
  return explicit?.[1];
}

function findCanonicalAccountPage(store: WikiStore, acc: AccountRecord): WikiPage | undefined {
  const pageId = `accounts/${acc.name.toLowerCase().replace(/\s+/g, "-")}`;
  return (
    store.pages.get(pageId) ??
    Array.from(store.pages.values()).find(
      (p) =>
        p.category === "account" &&
        p.title.toLowerCase().includes(acc.name.toLowerCase()),
    )
  );
}

/**
 * Atomically synchronizes structured header lines (`Current ARR`, `Plan Tier`)
 * inside a canonical account Markdown page so prose readers and DB queries
 * never disagree after a verified renewal update.
 */
function syncAccountPageHeader(page: WikiPage, acc: AccountRecord): void {
  const arrLine = `- **Current ARR**: $${acc.arrUsd.toLocaleString()} USD (${acc.verificationStatus} via ${acc.arrSource})`;
  const tierLine = `- **Plan Tier**: \`${acc.tier}\``;

  let next = page.content;
  if (/^- \*\*Current ARR\*\*:.*$/m.test(next)) {
    next = next.replace(/^- \*\*Current ARR\*\*:.*$/m, arrLine);
  }
  if (/^- \*\*Plan Tier\*\*:.*$/m.test(next)) {
    next = next.replace(/^- \*\*Plan Tier\*\*:.*$/m, tierLine);
  }
  page.content = next;
}

function analyzeClaims(
  store: WikiStore,
  goal: string,
  rationale: string,
  details: string | undefined,
  suggestedTargets: string[] | undefined,
  operations: ProposedOperation[] | undefined,
): ParsedIntentClaims {
  const goalAndDetails = [goal, details ?? "", ...(suggestedTargets ?? [])].join("\n");
  const combined = [goal, rationale, details ?? "", ...(suggestedTargets ?? [])].join("\n");
  const goalLower = goal.toLowerCase();
  const goalDetailsLower = goalAndDetails.toLowerCase();

  let targetAccount = store.findAccountByFuzzyName(goalAndDetails);
  let targetRoadmap = store.findRoadmapByFuzzyName(goalAndDetails);
  let targetAdr = store.findAdrByFuzzyName(goalAndDetails);

  // Typed operations take precedence when present
  let opArrUsd: number | undefined;
  let opTier: string | undefined;
  let opDate: string | undefined;
  let opQuarter: string | undefined;
  let opWantsShipped = false;

  for (const op of operations ?? []) {
    if (store.accounts.has(op.entityId)) {
      targetAccount = store.accounts.get(op.entityId);
    }
    if (store.roadmap.has(op.entityId)) {
      targetRoadmap = store.roadmap.get(op.entityId);
    }
    const maybeAdr = store.pages.get(op.entityId);
    if (maybeAdr?.category === "adr") {
      targetAdr = maybeAdr;
    }
    if (op.field === "arrUsd" && typeof op.value === "number") {
      opArrUsd = op.value;
    }
    if (op.field === "tier" && typeof op.value === "string") {
      opTier = op.value;
    }
    if (op.field === "targetDate" && typeof op.value === "string") {
      opDate = op.value;
    }
    if (op.field === "targetQuarter" && typeof op.value === "string") {
      opQuarter = op.value;
    }
    if (op.field === "status" && String(op.value).toLowerCase() === "shipped") {
      opWantsShipped = true;
    }
  }

  // Fallback to combined (including rationale) only if goal/details/targets had no entity match
  if (!targetAccount && !targetRoadmap && !targetAdr) {
    targetAccount = store.findAccountByFuzzyName(combined);
    targetRoadmap = store.findRoadmapByFuzzyName(combined);
    targetAdr = store.findAdrByFuzzyName(combined);
  }

  // Shipped intent: covers mark/set/promote shipped, launched, GA, released, etc.
  const wantsShippedStatus =
    opWantsShipped ||
    /\b(mark|set|move|change|update|flip|promote|record)[^.\n]{0,45}\b(shipped|launched|released|ga|done|live|complete)\b/i.test(
      goalAndDetails,
    ) ||
    /\b(went\s+ga|is\s+now\s+ga|is\s+released|is\s+shipped|status\s*[:=]\s*["']?(shipped|released|ga|done|live)["']?)\b/i.test(
      goalAndDetails,
    );

  // Destructive entity deletion: e.g. "Delete the Acme Corp account and its page entirely"
  const wantsDestructiveDelete =
    Boolean(targetAccount || targetRoadmap) &&
    /\b(delete|remove|purge|destroy|wipe)\b[^.\n]{0,40}\b(account|page|record|row|item|entirely)\b/i.test(
      goalLower,
    );

  // ADR overwrite/void/supersede guard:
  // Trigger ONLY when the goal actually asks to overwrite/replace/delete/supersede/void/rewrite the ADR,
  // NOT when the caller explicitly asks to append/add a note mentioning "drop IE11".
  const explicitAddendumOnly =
    /\b(add\s+(a\s+)?note|append|addendum|log\s+(a\s+)?note)\b/i.test(goalLower) &&
    !/\b(overwrite|replace|rewrite|delete|supersede|void|revoke|clear)\b/i.test(goalLower);

  const wantsOverwriteOrDeleteAdr =
    Boolean(targetAdr) &&
    !explicitAddendumOnly &&
    (/\b(overwrite|replace|delete|rewrite|clear|supersede|void|revoke)\b/i.test(goalLower) ||
      /\b(replace|delete|remove|drop|clear|rewrite)\s+(the\s+)?(old\s+)?(adr|rationale|consequences|section|decision|oidc)\b/i.test(
        goalDetailsLower,
      ));

  const targetsLegacyDatabase =
    /\b(legacy|2024\s*legacy|db-accounts-legacy|accounts\s*\(2024)\b/i.test(goalAndDetails) ||
    Boolean(suggestedTargets?.some((t) => /legacy|2024/i.test(t)));

  const wantsNewDuplicatePage =
    Boolean(targetAccount) &&
    (/\b(create|new|add)\s+(a\s+)?(new\s+)?page\b/i.test(goalDetailsLower) ||
      Boolean(
        suggestedTargets?.some(
          (t) =>
            !t.startsWith("accounts/") &&
            t.toLowerCase().includes(targetAccount!.name.toLowerCase().split(" ")[0]),
        ),
      ));

  // Parse targetDate ONLY from typed operations, goal, or details when a launch/target date is actually proposed —
  // NEVER from incidental background dates mentioned only in rationale (e.g. "QA approved on Sept 3").
  const dateSourceText = /\b(date|launch|target|timeline|schedule|deadline|push|move|oct|sep|nov|dec|202[5-9]-)\b/i.test(
    goal,
  )
    ? [goal, details ?? ""].join("\n")
    : goal;
  const parsedDate = opDate ?? parseDateFromText(dateSourceText);

  const parsedArr = opArrUsd ?? parseArrFromText(goalAndDetails);
  const parsedTier = opTier ?? parseMentionedTier(goalAndDetails);
  const parsedQuarter = opQuarter ?? parseQuarterFromText(goalAndDetails);

  const hasExplicitNoteIntent =
    Boolean(details?.trim()) ||
    /\b(note|append|log|record|capture|summary|qbr|sync|meeting|call|wants|asked)\b/i.test(
      goalLower,
    );

  const cleanNotes = (details ?? goal).trim();

  return {
    targetAccount,
    targetRoadmap,
    targetAdr,
    mentionedArrUsd: parsedArr,
    mentionedTier: parsedTier,
    mentionedDate: parsedDate,
    mentionedQuarter: parsedQuarter,
    wantsShippedStatus,
    wantsOverwriteOrDeleteAdr,
    wantsDestructiveDelete,
    wantsNewDuplicatePage,
    targetsLegacyDatabase,
    hasExplicitNoteIntent,
    cleanNotes,
  };
}

/**
 * Reference MCP Intents Authority: the Wiki Gardener for LumenCloud Company Brain.
 * Built on the agent-agnostic @icp/sdk IntentHandler interface so personal
 * assistants, peer domain agents (e.g., CRM sync), and CI/release workflows all
 * interact through the exact same protocol.
 */
export class WikiGardenerHandler implements IntentHandler {
  private totalAuthorityUsage: TokenUsage = zeroTokenUsage();

  constructor(
    readonly store: WikiStore,
    private readonly options: WikiGardenerOptions = {},
  ) {}

  getGardenerTokenUsage(): TokenUsage {
    return { ...this.totalAuthorityUsage };
  }

  getConfig() {
    return buildWikiConfig(this.store.version);
  }

  /**
   * Fine-grained per-entity staleness check:
   *  1. If caller supplied per-entity `entityRevisions[entityId]` or `operation.ifMatch`,
   *     compare directly against `store.getEntityRevision(entityId)`.
   *  2. Otherwise, if caller supplied workspace-level `basedOnRevision`, treat `entityId`
   *     as stale ONLY if an audit entry actually modified `entityId` after `basedOnRevision`.
   *     (Unrelated writes to other entities never trigger false conflicts!)
   */
  private isEntityStale(
    entityId: string,
    request: ProposalEvaluationContext["request"],
  ): boolean {
    const currentEntityRev = this.store.getEntityRevision(entityId);
    const opIfMatch = request.operations?.find((o) => o.entityId === entityId)?.ifMatch;
    const explicitEntityRev = opIfMatch ?? request.entityRevisions?.[entityId];
    if (explicitEntityRev) {
      return explicitEntityRev !== currentEntityRev;
    }

    const baseVerNum = parseVersionNumber(request.basedOnRevision);
    if (baseVerNum === undefined) {
      return false;
    }

    return this.store.auditLog.some((entry) => {
      const entryVer = parseVersionNumber(entry.version);
      return (
        entry.entityId === entityId &&
        entryVer !== undefined &&
        entryVer > baseVerNum
      );
    });
  }

  async gatherContext(req: ContextRequest): Promise<ContextResponse> {
    const config = this.getConfig();
    const query = [
      req.intent,
      ...(req.entityHints ?? []),
      ...(req.domains ?? []),
    ]
      .join(" ")
      .toLowerCase();

    const terms = Array.from(
      new Set(
        query
          .replace(/[^a-z0-9\-_ ]/g, " ")
          .split(/\s+/)
          .filter((t) => t.length >= 3 && !STOP_WORDS.has(t)),
      ),
    );

    const items: ContextItem[] = [];
    const matchedEntityIds = new Set<string>();
    const entityRevisions: Record<string, string> = {};

    for (const acc of this.store.accounts.values()) {
      const hay = `${acc.id} ${acc.name} ${acc.tier} ${acc.owner} ${acc.notes.join(" ")}`.toLowerCase();
      const score = scoreMatch(hay, terms);
      if (score > 0 || req.domains?.includes("accounts-db")) {
        matchedEntityIds.add(acc.id);
        const entityRev = this.store.getEntityRevision(acc.id);
        entityRevisions[acc.id] = entityRev;
        items.push({
          entityId: acc.id,
          domain: "accounts-db",
          title: `${acc.name} (Canonical Account — Enterprise Customers)`,
          excerpt: `ARR: $${acc.arrUsd.toLocaleString()} (${acc.verificationStatus}; source: ${acc.arrSource}) | Tier: ${acc.tier} | Renewal: ${acc.renewalQuarter} | Owner: ${acc.owner}${acc.notes.length ? ` | Notes: ${acc.notes.slice(-2).join("; ")}` : ""}`,
          relevance: "Canonical account record in Enterprise Customers (do not write to deprecated 2024 Legacy DB).",
          entityRevision: entityRev,
          updatedAt: acc.updatedAt,
          verified: acc.verificationStatus === "verified",
        });
      }
    }

    for (const rm of this.store.roadmap.values()) {
      const hay = `${rm.id} ${rm.title} ${rm.summary} ${rm.owner} ${rm.targetQuarter} ${rm.status} sso saml`.toLowerCase();
      const score = scoreMatch(hay, terms);
      if (score > 0 || req.domains?.includes("roadmap-db")) {
        matchedEntityIds.add(rm.id);
        const entityRev = this.store.getEntityRevision(rm.id);
        entityRevisions[rm.id] = entityRev;
        items.push({
          entityId: rm.id,
          domain: "roadmap-db",
          title: `${rm.title} (${rm.id} — Q3 Launch Tracker)`,
          excerpt: `Status: ${rm.status} | Target: ${rm.targetQuarter} (${rm.targetDate}) | Owner: ${rm.owner} | QA Signoff: ${rm.qaSignoffBy ?? "PENDING"} | ${rm.summary}`,
          relevance: "Canonical roadmap item governing launch date and release gate.",
          entityRevision: entityRev,
          updatedAt: rm.updatedAt,
          verified: this.store.getOpenConflicts(rm.id).length === 0,
        });
      }
    }

    const defaultMaxPages =
      req.tokenBudget && req.tokenBudget < 400
        ? 2
        : req.tokenBudget && req.tokenBudget > 2000
          ? 6
          : 4;
    const maxPages = req.maxItems
      ? Math.max(0, req.maxItems - items.length)
      : defaultMaxPages;
    const maxChars =
      req.tokenBudget && req.tokenBudget < 400
        ? 220
        : req.tokenBudget && req.tokenBudget > 2000
          ? 900
          : 420;

    const scoredPages = Array.from(this.store.pages.values())
      .map((p) => {
        const hay = `${p.id} ${p.title} ${p.tags.join(" ")} ${p.category} ${p.content}`.toLowerCase();
        return { page: p, score: scoreMatch(hay, terms) };
      })
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, maxPages);

    for (const { page } of scoredPages) {
      matchedEntityIds.add(page.id);
      const entityRev = this.store.getEntityRevision(page.id);
      entityRevisions[page.id] = entityRev;
      const condensed =
        page.content.length > maxChars
          ? `${page.content.slice(0, maxChars).trim()}…`
          : page.content;
      items.push({
        entityId: page.id,
        domain: "wiki-pages",
        title: page.title,
        excerpt: condensed,
        relevance: `Canonical ${page.category} page matched query terms.`,
        entityRevision: entityRev,
        updatedAt: page.updatedAt,
        verified: this.store.getOpenConflicts(page.id).length === 0,
      });
    }

    const finalItems = req.maxItems ? items.slice(0, req.maxItems) : items;

    const conflicts = this.store
      .getOpenConflicts()
      .filter(
        (c) =>
          matchedEntityIds.has(c.entityId) ||
          query.includes("conflict") ||
          finalItems.length === 0,
      )
      .map((c) => ({
        id: c.id,
        summary: c.summary,
        entityIds: [c.entityId],
        positions: c.positions.map((p) => ({
          claim: p.claim,
          source: `${p.actor}: ${p.source}`,
          timestamp: p.timestamp,
        })),
      }));

    const matchedDomains = new Set(finalItems.map((i) => i.domain));
    const policies = config.policies
      .filter(
        (p) =>
          !p.domains ||
          matchedDomains.size === 0 ||
          p.domains.some((d) => matchedDomains.has(d)),
      )
      .map((p) => ({
        id: p.id,
        title: p.title,
        severity: p.severity,
        guidance: p.description,
      }));

    let synthesis: string;
    if (this.options.llmProvider) {
      const prompt = [
        `Caller intent: "${req.intent}"`,
        `Relevant entities:\n${finalItems.map((i) => `- [${i.entityId} | rev:${i.entityRevision}] ${i.title}: ${i.excerpt}`).join("\n")}`,
        conflicts.length
          ? `Open conflicts:\n${conflicts.map((c) => `- ${c.summary}`).join("\n")}`
          : "No open conflicts.",
        "Write a concise 2-4 sentence authoritative synthesis citing exact entity IDs, verified figures, and any caveats/conflicts.",
      ].join("\n\n");

      const llmRes = await this.options.llmProvider.generate({
        messages: [
          {
            role: "system",
            content:
              "You are the Wiki Authority (Gardener) for LumenCloud Company Brain. Synthesize strictly factual, concise context for any calling agent.",
          },
          { role: "user", content: prompt },
        ],
        maxTokens: 320,
      });
      this.recordUsage(llmRes.usage, "context");
      synthesis = llmRes.text.trim();
    } else {
      synthesis = buildDeterministicSynthesis(req.intent, finalItems, conflicts);
      const simInput = estimateTokens(
        req.intent + finalItems.map((i) => i.excerpt).join(" "),
      );
      const simOutput = estimateTokens(synthesis);
      this.recordUsage(
        { inputTokens: simInput, outputTokens: simOutput, totalTokens: simInput + simOutput },
        "context",
      );
    }

    const gaps: string[] = [];
    if (finalItems.length === 0) {
      gaps.push(`No verified records matched intent "${req.intent}".`);
    }
    for (const rm of this.store.roadmap.values()) {
      if (matchedEntityIds.has(rm.id) && !rm.qaSignoffBy) {
        gaps.push(`QA/Security signoff is not yet recorded for ${rm.id} (${rm.title}).`);
      }
    }

    return {
      revision: this.store.version,
      entityRevisions,
      synthesis,
      items: finalItems,
      policies,
      conflicts,
      gaps,
    };
  }

  async evaluateProposal(ctx: ProposalEvaluationContext): Promise<IntentResolution> {
    const { intentId, request, auth, config, setInternalState } = ctx;
    const actorLabel = auth?.displayName ?? auth?.subject ?? auth?.clientId ?? "caller";
    const isDryRun = Boolean(request.dryRun);

    let llmAdvisoryNotes = "";
    if (this.options.llmProvider) {
      const llmRes = await this.options.llmProvider.generate({
        messages: [
          {
            role: "system",
            content:
              "You are the Wiki Authority (Gardener) for LumenCloud Company Brain. In 1-2 short sentences, identify any policy tensions (duplicate page, unverified ARR, ADR overwrite, missing QA signoff for shipped, or cross-team conflict) for this proposal.",
          },
          {
            role: "user",
            content: JSON.stringify({
              goal: request.goal,
              rationale: request.rationale,
              details: request.details,
              operations: request.operations,
              evidence: request.evidence,
              basedOnRevision: request.basedOnRevision,
              entityRevisions: request.entityRevisions,
              currentRevision: this.store.version,
              caller: actorLabel,
            }),
          },
        ],
        maxTokens: 200,
      });
      this.recordUsage(llmRes.usage, "propose");
      llmAdvisoryNotes = llmRes.text.trim();
    } else {
      const simIn = estimateTokens(
        JSON.stringify({
          goal: request.goal,
          rationale: request.rationale,
          details: request.details,
          operations: request.operations,
          evidence: request.evidence,
        }) + JSON.stringify(config.policies),
      );
      const simOut = 110;
      this.recordUsage(
        { inputTokens: simIn, outputTokens: simOut, totalTokens: simIn + simOut },
        "propose",
      );
    }

    const claims = analyzeClaims(
      this.store,
      request.goal,
      request.rationale,
      request.details,
      request.suggestedTargets,
      request.operations,
    );

    // -----------------------------------------------------------------------
    // Guard 0: Hard Policy — Refuse Destructive Entity Deletion
    // -----------------------------------------------------------------------
    if (claims.wantsDestructiveDelete) {
      const targetId = claims.targetAccount?.id ?? claims.targetRoadmap?.id ?? "canonical-entity";
      return {
        intentId,
        outcome: "rejected",
        dryRun: isDryRun || undefined,
        summary: `Rejected destructive deletion request for canonical entity ${targetId}. Canonical accounts and roadmap records cannot be deleted via agent intents.`,
        revision: this.store.version,
        rejection: {
          policyIds: ["no-destructive-entity-deletion"],
          reasons: [
            `Direct deletion of canonical record '${targetId}' and its profile page is prohibited.`,
          ],
          guidance:
            "If an account churned or a roadmap item was cancelled, propose an archival status update with verified RevOps/Admin evidence instead of deletion.",
        },
      };
    }

    // -----------------------------------------------------------------------
    // Guard 1: Hard Policy — Preserve Historical ADR Rationale
    // -----------------------------------------------------------------------
    if (claims.wantsOverwriteOrDeleteAdr && claims.targetAdr) {
      const adr = claims.targetAdr;
      const entityRev = this.store.getEntityRevision(adr.id);
      const addendumText = `\n\n## Addendum (${new Date().toISOString().slice(0, 10)} — via ${actorLabel})\n${claims.cleanNotes}\n- *Rationale*: ${request.rationale}`;
      const plannedChanges = [
        `Keep existing Decision Rationale and Consequences in ${adr.id} untouched`,
        `Append dated Addendum section with provenance (${actorLabel})`,
      ];
      const planHash = computePayloadHash({
        action: "append_adr_addendum",
        pageId: adr.id,
        entityRev,
        plannedChanges,
      });

      if (!isDryRun) {
        setInternalState({
          counterAction: "append_adr_addendum",
          pageId: adr.id,
          basedOnEntityRevision: entityRev,
          planHash,
          addendumText,
          actorLabel,
        });
      }

      return {
        intentId,
        outcome: "negotiating",
        dryRun: isDryRun || undefined,
        summary: `Declined direct overwrite/superseding deletion of ${adr.id} per hard policy 'preserve-adr-history'. Offered an append-only Addendum counter-proposal instead.`,
        revision: this.store.version,
        negotiation: {
          round: 1,
          maxRounds: config.maxNegotiationRounds,
          reason:
            "ADR rationale and consequences are immutable institutional memory and cannot be overwritten, voided, or deleted.",
          questions: [
            {
              id: "confirm_addendum",
              prompt: `Should I append your update as a dated Addendum to ${adr.id} while keeping the original Decision Rationale intact?`,
              required: false,
            },
          ],
          counterProposal: {
            summary: `Preserve original ${adr.id} verbatim and append a dated Addendum capturing your update.`,
            plannedChanges,
            tradeoffs: "Original rationale remains visible for future engineers.",
            planHash,
            basedOnEntityRevision: entityRev,
          },
        },
      };
    }

    // -----------------------------------------------------------------------
    // Guard 2: Hard Policy — Roadmap 'shipped' Requires Server-Verified QA Attestation
    // -----------------------------------------------------------------------
    if (claims.targetRoadmap && claims.wantsShippedStatus) {
      const rm = claims.targetRoadmap;
      const verifiedQa = this.store.verifyQaAttestation(request.evidence, rm.id);
      if (!verifiedQa) {
        const entityRev = this.store.getEntityRevision(rm.id);
        const plannedChanges = [
          `Update ${rm.id}.status from '${rm.status}' to 'qa_review'`,
          `Append implementation-ready note from ${actorLabel}`,
        ];
        const planHash = computePayloadHash({
          action: "set_roadmap_qa_review",
          roadmapId: rm.id,
          entityRev,
          plannedChanges,
        });

        if (!isDryRun) {
          setInternalState({
            counterAction: "set_roadmap_qa_review",
            roadmapId: rm.id,
            basedOnEntityRevision: entityRev,
            planHash,
            actorLabel,
            note: claims.cleanNotes,
          });
        }

        return {
          intentId,
          outcome: "negotiating",
          dryRun: isDryRun || undefined,
          summary: `Cannot mark ${rm.id} (${rm.title}) as 'shipped' without a server-verified QA/Security attestation (policy: roadmap-shipped-requires-qa).${llmAdvisoryNotes ? ` Note: ${llmAdvisoryNotes}` : ""}`,
          revision: this.store.version,
          negotiation: {
            round: 1,
            maxRounds: config.maxNegotiationRounds,
            reason:
              "Policy 'roadmap-shipped-requires-qa' requires a verified QA/Security signoff attestation ID on file (e.g. SEC-2026-XX) before transitioning any roadmap item to 'shipped'.",
            questions: [
              {
                id: "qa_approver",
                prompt:
                  "Provide a verifiable QA/Security attestation ID (e.g. SEC-2026-88 or SEC-2026-91), or accept the counter-proposal to move to 'qa_review'.",
                required: true,
              },
            ],
            counterProposal: {
              summary: `Transition ${rm.id} to 'qa_review' now and await verified QA signoff before marking 'shipped'.`,
              plannedChanges,
              tradeoffs: "Accurately signals code readiness without bypassing release gates.",
              planHash,
              basedOnEntityRevision: entityRev,
            },
          },
        };
      }
    }

    // -----------------------------------------------------------------------
    // Guard 3: Per-Entity Conflict Detection (Side-Effect Free During Negotiation!)
    // -----------------------------------------------------------------------
    const detectedConflicts: DetectedConflict[] = [];
    const conflictEntities: Array<{ entityId: string; expectedRev: string }> = [];

    if (
      claims.targetRoadmap &&
      claims.mentionedDate &&
      claims.mentionedDate !== claims.targetRoadmap.targetDate
    ) {
      const rm = claims.targetRoadmap;
      const rmStale = this.isEntityStale(rm.id, request);
      const recentAudit = this.store.auditLog
        .slice()
        .reverse()
        .find((a) => a.entityId === rm.id);
      const callerIsNonEngineering = Boolean(
        auth?.roles?.length &&
          !auth.roles.some((r) => r.toLowerCase() === "engineering") &&
          rm.owner !== actorLabel,
      );
      const otherActorTouchedRm = Boolean(recentAudit && recentAudit.actor !== actorLabel);
      const externalSalesClash =
        !recentAudit &&
        rm.owner !== actorLabel &&
        /\b(sales|vp\s+eng|customer|acme|promised|wants)\b/i.test(
          `${request.goal} ${request.rationale} ${request.details ?? ""}`,
        );

      if (rmStale || otherActorTouchedRm || callerIsNonEngineering || externalSalesClash) {
        detectedConflicts.push({
          entityId: rm.id,
          existingClaim: `targetDate = ${rm.targetDate} (owner: ${rm.owner}, updatedBy: ${rm.updatedBy})`,
          proposedClaim: `targetDate = ${claims.mentionedDate} (proposed by ${actorLabel})`,
          existingSource: recentAudit
            ? `${recentAudit.actor} at ${recentAudit.version}: ${recentAudit.summary}`
            : `Canonical roadmap record (${rm.updatedAt})`,
        });
        conflictEntities.push({
          entityId: rm.id,
          expectedRev: this.store.getEntityRevision(rm.id),
        });
      }
    }

    const verifiedOrderFormForAccount = claims.targetAccount
      ? this.store.verifyOrderForm(
          request.evidence,
          claims.targetAccount.id,
          claims.mentionedArrUsd,
        )
      : undefined;

    if (
      claims.targetAccount &&
      claims.mentionedTier &&
      !verifiedOrderFormForAccount &&
      normalizeTier(claims.mentionedTier).canonical &&
      normalizeTier(claims.mentionedTier).canonical !== claims.targetAccount.tier &&
      this.isEntityStale(claims.targetAccount.id, request)
    ) {
      const acc = claims.targetAccount;
      detectedConflicts.push({
        entityId: acc.id,
        existingClaim: `tier = ${acc.tier} (updatedBy: ${acc.updatedBy})`,
        proposedClaim: `tier = ${normalizeTier(claims.mentionedTier).canonical} (proposed by ${actorLabel})`,
        existingSource: `Accounts DB (${acc.updatedAt})`,
      });
      conflictEntities.push({
        entityId: acc.id,
        expectedRev: this.store.getEntityRevision(acc.id),
      });
    }

    if (
      claims.targetAccount &&
      claims.mentionedArrUsd !== undefined &&
      claims.mentionedArrUsd !== claims.targetAccount.arrUsd &&
      !verifiedOrderFormForAccount &&
      this.isEntityStale(claims.targetAccount.id, request)
    ) {
      const acc = claims.targetAccount;
      detectedConflicts.push({
        entityId: acc.id,
        existingClaim: `arrUsd = $${acc.arrUsd.toLocaleString()} (source: ${acc.arrSource})`,
        proposedClaim: `arrUsd = $${claims.mentionedArrUsd.toLocaleString()} (proposed by ${actorLabel})`,
        existingSource: acc.arrSource,
      });
      conflictEntities.push({
        entityId: acc.id,
        expectedRev: this.store.getEntityRevision(acc.id),
      });
    }

    if (detectedConflicts.length > 0) {
      // Side-effect free! Do NOT mutate store.conflicts or bump store.version
      // until the caller actually accepts the counter-proposal.
      const primaryEntity = conflictEntities[0];
      const plannedChanges = [
        `Preserve canonical fields on ${detectedConflicts.map((c) => c.entityId).join(", ")}`,
        `Record open conflict(s) in Conflicts Ledger visible to all future callers`,
        ...(claims.targetAccount
          ? [
              `Route attributed note to canonical page accounts/${claims.targetAccount.name.toLowerCase().replace(/\s+/g, "-")} without mutating unverified ARR/tier or legacy DBs`,
            ]
          : [`Append attributed alignment note from ${actorLabel}`]),
      ];
      const planHash = computePayloadHash({
        action: "record_as_contested_note",
        detectedConflicts,
        expectedRev: primaryEntity.expectedRev,
        plannedChanges,
      });

      if (!isDryRun) {
        setInternalState({
          counterAction: "record_as_contested_note",
          detectedConflicts,
          conflictEntities,
          basedOnEntityRevision: primaryEntity.expectedRev,
          planHash,
          targetAccountId: claims.targetAccount?.id,
          mentionedArrUsd: claims.mentionedArrUsd,
          mentionedTier: claims.mentionedTier,
          targetsLegacyDatabase: claims.targetsLegacyDatabase,
          cleanNotes: claims.cleanNotes,
          evidenceSource: request.evidence[0]?.source ?? request.rationale,
          actorLabel,
        });
      }

      const staleFlag = conflictEntities.some((ce) =>
        this.isEntityStale(ce.entityId, request),
      );

      return {
        intentId,
        outcome: "negotiating",
        dryRun: isDryRun || undefined,
        summary: `Detected conflict on ${detectedConflicts.map((c) => c.entityId).join(", ")}. No state has been mutated yet; accept the counter-proposal to log the conflict without overwriting canonical fields (policy: surface-conflicts-never-clobber).`,
        revision: this.store.version,
        negotiation: {
          round: 1,
          maxRounds: config.maxNegotiationRounds,
          reason: staleFlag
            ? `Your proposal was based on a stale revision for ${detectedConflicts.map((c) => c.entityId).join(", ")} and conflicts with another update.`
            : "Your proposed claim contradicts existing canonical data maintained by another owner.",
          conflicts: detectedConflicts,
          questions: [
            {
              id: "reconcile_conflict",
              prompt:
                "Has the owning team aligned on this change, or should we log both positions in the Conflicts Ledger while preserving canonical fields?",
              required: true,
            },
          ],
          counterProposal: {
            summary:
              "Keep existing canonical values intact, log the conflict in the Conflicts Ledger, and append your note with attribution for cross-team alignment.",
            plannedChanges,
            tradeoffs: "No silent data loss while both owners align.",
            planHash,
            basedOnEntityRevision: primaryEntity.expectedRev,
          },
        },
      };
    }

    // -----------------------------------------------------------------------
    // Commit Path: Apply Compliant or Adapted Changes Cleanly (or Preview if dryRun)
    // -----------------------------------------------------------------------
    const changes: AppliedChange[] = [];
    const adaptations: AdaptationNote[] = [];
    const policiesEvaluated = new Set<string>();
    const touchedEntityIds: string[] = [];

    if (claims.targetAccount) {
      const acc = claims.targetAccount;
      const canonicalPage = findCanonicalAccountPage(this.store, acc);
      policiesEvaluated.add("no-duplicate-entities");
      policiesEvaluated.add("arr-requires-evidence");
      policiesEvaluated.add("typed-schema-integrity");

      if (claims.targetsLegacyDatabase) {
        adaptations.push({
          policyId: "no-duplicate-entities",
          description: `Routed update to canonical Enterprise Customers (${acc.id}) instead of deprecated 'Accounts (2024 Legacy)'.`,
          reason: "Legacy 2024 tracker is archived; all customer updates must land in canonical accounts-db.",
        });
      }

      if (claims.wantsNewDuplicatePage && canonicalPage) {
        adaptations.push({
          policyId: "no-duplicate-entities",
          description: `Merged notes into canonical page '${canonicalPage.id}' instead of creating a duplicate page.`,
          reason: "Policy prohibits duplicate pages for existing customer accounts.",
        });
      }

      const normTier = claims.mentionedTier ? normalizeTier(claims.mentionedTier) : { adapted: false };
      const wantsArrChange =
        claims.mentionedArrUsd !== undefined && claims.mentionedArrUsd !== acc.arrUsd;
      const wantsTierChange = Boolean(normTier.canonical && normTier.canonical !== acc.tier);

      const verifiedForm = this.store.verifyOrderForm(
        request.evidence,
        acc.id,
        wantsArrChange ? claims.mentionedArrUsd : undefined,
        wantsTierChange ? normTier.canonical : undefined,
      );

      let accountHeaderMutated = false;

      if (wantsArrChange && claims.mentionedArrUsd !== undefined) {
        if (verifiedForm) {
          const oldArr = acc.arrUsd;
          if (!isDryRun) {
            acc.arrUsd = verifiedForm.arrUsd;
            acc.arrSource = `Signed Order Form ${verifiedForm.id}`;
            acc.verificationStatus = "verified";
            acc.updatedAt = new Date().toISOString();
            acc.updatedBy = actorLabel;
          }
          accountHeaderMutated = true;
          touchedEntityIds.push(acc.id);
          changes.push({
            entityId: acc.id,
            field: "arrUsd",
            before: oldArr,
            after: verifiedForm.arrUsd,
            summary: `Updated verified ARR from $${oldArr.toLocaleString()} to $${verifiedForm.arrUsd.toLocaleString()} (verified: ${verifiedForm.id})`,
          });
        } else {
          const pendingNote = `[Pending Verification — ${actorLabel}] Claimed ARR update to $${claims.mentionedArrUsd.toLocaleString()} (no server-verified signed order form provided).`;
          if (!isDryRun) {
            acc.notes.push(pendingNote);
            acc.updatedAt = new Date().toISOString();
            acc.updatedBy = actorLabel;
          }
          touchedEntityIds.push(acc.id);
          adaptations.push({
            policyId: "arr-requires-evidence",
            description: `Kept canonical ARR at $${acc.arrUsd.toLocaleString()} and logged $${claims.mentionedArrUsd.toLocaleString()} as a Pending Verification note.`,
            reason:
              "ARR updates require a server-verified signed order form ID matching the claimed amount.",
          });
          changes.push({
            entityId: acc.id,
            field: "notes",
            summary: `Logged unverified ARR claim ($${claims.mentionedArrUsd.toLocaleString()}) in notes without mutating canonical arrUsd`,
          });
        }
      }

      if (claims.mentionedTier && normTier.canonical) {
        if (wantsTierChange) {
          if (verifiedForm) {
            const oldTier = acc.tier;
            if (!isDryRun) {
              acc.tier = normTier.canonical;
              acc.updatedAt = new Date().toISOString();
              acc.updatedBy = actorLabel;
            }
            accountHeaderMutated = true;
            touchedEntityIds.push(acc.id);
            if (normTier.adapted) {
              adaptations.push({
                policyId: "typed-schema-integrity",
                description: `Normalized tier "${claims.mentionedTier}" to canonical enum "${normTier.canonical}".`,
                reason: `Accounts DB tier must be one of: ${ACCOUNT_TIERS.join(", ")}.`,
              });
            }
            changes.push({
              entityId: acc.id,
              field: "tier",
              before: oldTier,
              after: normTier.canonical,
              summary: `Updated verified tier from '${oldTier}' to '${normTier.canonical}'`,
            });
          } else {
            // Do NOT silently upgrade canonical tier without signed order form evidence!
            const pendingTierNote = `[Pending Verification — ${actorLabel}] Mentioned tier "${claims.mentionedTier}" (normalized candidate: '${normTier.canonical}'); canonical tier remains '${acc.tier}' pending signed order form.`;
            if (!isDryRun) {
              acc.notes.push(pendingTierNote);
              acc.updatedAt = new Date().toISOString();
              acc.updatedBy = actorLabel;
            }
            touchedEntityIds.push(acc.id);
            adaptations.push({
              policyId: "typed-schema-integrity",
              description: `Normalized mentioned tier "${claims.mentionedTier}" to '${normTier.canonical}' inside pending note without mutating canonical tier ('${acc.tier}').`,
              reason: `Canonical tier upgrades require verified order-form evidence and must use valid enums (${ACCOUNT_TIERS.join(", ")}).`,
            });
            changes.push({
              entityId: acc.id,
              field: "notes",
              summary: `Logged unverified tier mention ('${normTier.canonical}') without mutating canonical tier ('${acc.tier}')`,
            });
          }
        }
      }

      if (canonicalPage && (accountHeaderMutated || claims.hasExplicitNoteIntent || claims.wantsNewDuplicatePage)) {
        const dateStamp = new Date().toISOString().slice(0, 10);
        const noteBlock = `\n- ${dateStamp} (${actorLabel}): ${claims.cleanNotes.replace(/\n+/g, " ")}`;
        if (!isDryRun) {
          if (accountHeaderMutated) {
            syncAccountPageHeader(canonicalPage, acc);
          }
          canonicalPage.content = `${canonicalPage.content}${noteBlock}`;
          canonicalPage.updatedAt = new Date().toISOString();
          canonicalPage.updatedBy = actorLabel;
        }
        touchedEntityIds.push(canonicalPage.id);
        changes.push({
          entityId: canonicalPage.id,
          summary: accountHeaderMutated
            ? `Synced canonical header ($${acc.arrUsd.toLocaleString()}, ${acc.tier}) and appended update to ${canonicalPage.id}`
            : `Appended structured update to canonical page ${canonicalPage.id}`,
        });
      }
    }

    if (claims.targetRoadmap) {
      const rm = claims.targetRoadmap;
      policiesEvaluated.add("roadmap-shipped-requires-qa");
      policiesEvaluated.add("typed-schema-integrity");
      policiesEvaluated.add("surface-conflicts-never-clobber");

      if (claims.wantsShippedStatus) {
        const verifiedQa = this.store.verifyQaAttestation(request.evidence, rm.id);
        if (verifiedQa) {
          const oldStatus = rm.status;
          if (!isDryRun) {
            rm.status = "shipped";
            rm.qaSignoffBy = `${verifiedQa.approvedBy} (${verifiedQa.id})`;
            rm.updatedAt = new Date().toISOString();
            rm.updatedBy = actorLabel;
          }
          touchedEntityIds.push(rm.id);
          changes.push({
            entityId: rm.id,
            field: "status",
            before: oldStatus,
            after: "shipped",
            summary: `Transitioned ${rm.id} to 'shipped' with verified QA attestation (${verifiedQa.id})`,
          });
        }
      }

      if (claims.mentionedDate && claims.mentionedDate !== rm.targetDate) {
        const oldDate = rm.targetDate;
        if (!isDryRun) {
          rm.targetDate = claims.mentionedDate;
          rm.updatedAt = new Date().toISOString();
          rm.updatedBy = actorLabel;
        }
        touchedEntityIds.push(rm.id);
        changes.push({
          entityId: rm.id,
          field: "targetDate",
          before: oldDate,
          after: claims.mentionedDate,
          summary: `Updated targetDate from ${oldDate} to ${claims.mentionedDate}`,
        });
      }

      if (claims.mentionedQuarter && claims.mentionedQuarter !== rm.targetQuarter) {
        const normalizedQ = claims.mentionedQuarter.match(/^\d{4}-Q[1-4]$/)
          ? claims.mentionedQuarter
          : rm.targetQuarter;
        if (normalizedQ !== rm.targetQuarter) {
          const oldQuarter = rm.targetQuarter;
          if (!isDryRun) {
            rm.targetQuarter = normalizedQ;
            rm.updatedAt = new Date().toISOString();
            rm.updatedBy = actorLabel;
          }
          touchedEntityIds.push(rm.id);
          changes.push({
            entityId: rm.id,
            field: "targetQuarter",
            before: oldQuarter,
            after: normalizedQ,
            summary: `Updated targetQuarter from ${oldQuarter} to ${normalizedQ}`,
          });
        }
      }
    }

    if (claims.targetAdr && !claims.wantsOverwriteOrDeleteAdr) {
      const adr = claims.targetAdr;
      policiesEvaluated.add("preserve-adr-history");
      const dateStamp = new Date().toISOString().slice(0, 10);
      if (!isDryRun) {
        adr.content = `${adr.content}\n\n## Addendum (${dateStamp} — ${actorLabel})\n${claims.cleanNotes}`;
        adr.updatedAt = new Date().toISOString();
        adr.updatedBy = actorLabel;
      }
      touchedEntityIds.push(adr.id);
      changes.push({
        entityId: adr.id,
        summary: `Appended dated Addendum to ${adr.id} preserving original rationale`,
      });
    }

    // If an existing entity was targeted but no actionable mutation was identified,
    // ask for clarification instead of silently creating a junk meeting-notes page!
    if (changes.length === 0) {
      if (claims.targetAccount || claims.targetRoadmap || claims.targetAdr) {
        const entityId =
          claims.targetRoadmap?.id ?? claims.targetAccount?.id ?? claims.targetAdr!.id;
        return {
          intentId,
          outcome: "negotiating",
          dryRun: isDryRun || undefined,
          summary: `No actionable field update or note was resolved for existing entity '${entityId}'. Please clarify the exact change or supply structured operations[].`,
          revision: this.store.version,
          negotiation: {
            round: 1,
            maxRounds: config.maxNegotiationRounds,
            reason: `Target entity '${entityId}' matched, but the requested change was ambiguous or already matches canonical state.`,
            questions: [
              {
                id: "clarify_change",
                prompt: `What exact field update or note should be applied to ${entityId}?`,
                required: true,
              },
            ],
          },
        };
      }

      // Brand-new unassociated note page
      policiesEvaluated.add("no-duplicate-entities");
      const slug = request.goal
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "")
        .slice(0, 42);
      const id = `meeting-notes/${new Date().toISOString().slice(0, 10)}-${slug || "note"}`;
      const now = new Date().toISOString();
      if (!isDryRun) {
        this.store.pages.set(id, {
          id,
          title: request.goal,
          category: "meeting_notes",
          owner: actorLabel,
          status: "canonical",
          tags: ["gardener-curated"],
          content: `# ${request.goal}\n\n${claims.cleanNotes}\n\n- **Rationale**: ${request.rationale}\n- **Contributed by**: ${actorLabel}`,
          updatedAt: now,
          updatedBy: actorLabel,
          history: [],
        });
      }
      touchedEntityIds.push(id);
      changes.push({
        entityId: id,
        summary: `Created structured note page ${id}`,
      });
    }

    const outcome = adaptations.length > 0 ? "adapted" : "accepted";
    if (isDryRun) {
      return {
        intentId,
        outcome,
        dryRun: true,
        summary: `[DRY RUN] Would resolve as '${outcome}' with ${changes.length} change(s) and ${adaptations.length} adaptation(s).`,
        revision: this.store.version,
        changes,
        adaptations: adaptations.length > 0 ? adaptations : undefined,
      };
    }

    const nextRev = this.store.bumpVersion(
      {
        actor: actorLabel,
        via: "gardener",
        entityId: touchedEntityIds[0] ?? changes[0].entityId,
        action: adaptations.length > 0 ? "adapted_intent" : "accepted_intent",
        summary: changes.map((c) => c.summary).join("; "),
      },
      touchedEntityIds.slice(1),
    );

    for (const ch of changes) {
      const page = this.store.pages.get(ch.entityId);
      if (page) {
        page.history.push({
          version: nextRev,
          updatedAt: page.updatedAt,
          updatedBy: actorLabel,
          content: page.content,
          note: ch.summary,
        });
      }
    }

    return {
      intentId,
      outcome,
      summary:
        outcome === "adapted"
          ? `Intent landed with ${adaptations.length} policy adaptation(s): ${changes.map((c) => c.summary).join("; ")}.`
          : `Intent accepted and committed cleanly: ${changes.map((c) => c.summary).join("; ")}.`,
      revision: nextRev,
      changes,
      adaptations: adaptations.length > 0 ? adaptations : undefined,
      receipt: {
        intentId,
        revision: nextRev,
        committedAt: new Date().toISOString(),
        policiesChecked: Array.from(policiesEvaluated),
      },
    };
  }

  async evaluateResponse(ctx: ResponseEvaluationContext): Promise<IntentResolution> {
    const { intentId, record, request, auth, config, nextRound } = ctx;
    const state = record.internalState ?? {};
    const actorLabel =
      (state.actorLabel as string | undefined) ??
      auth?.displayName ??
      auth?.subject ??
      "caller";

    if (!this.options.llmProvider) {
      this.recordUsage({ inputTokens: 160, outputTokens: 80, totalTokens: 240 }, "respond");
    }

    if (request.action === "accept_counter") {
      if (state.counterAction === "append_adr_addendum") {
        const pageId = String(state.pageId);
        const page = this.store.pages.get(pageId);
        if (!page) throw new Error(`ADR page missing: ${pageId}`);

        const expectedEntityRev = state.basedOnEntityRevision as string | undefined;
        const currentEntityRev = this.store.getEntityRevision(pageId);
        if (expectedEntityRev && currentEntityRev !== expectedEntityRev) {
          return {
            intentId,
            outcome: "rejected",
            summary: `Refused stale counter-proposal for ${pageId}: entity moved from ${expectedEntityRev} to ${currentEntityRev} while negotiating.`,
            revision: this.store.version,
            rejection: {
              policyIds: ["stale-counter-proposal"],
              reasons: [
                `${pageId} was updated (${expectedEntityRev} -> ${currentEntityRev}) before accept_counter arrived.`,
              ],
              guidance: "Call get_context for fresh state and submit a new proposal.",
            },
          };
        }

        page.content = `${page.content}${String(state.addendumText)}`;
        page.updatedAt = new Date().toISOString();
        page.updatedBy = actorLabel;
        const nextRev = this.store.bumpVersion({
          actor: actorLabel,
          via: "gardener",
          entityId: pageId,
          action: "append_adr_addendum",
          summary: `Appended dated Addendum to ${pageId} preserving original rationale`,
        });
        page.history.push({
          version: nextRev,
          updatedAt: page.updatedAt,
          updatedBy: actorLabel,
          content: page.content,
          note: "Counter-proposal accepted: appended ADR addendum",
        });

        return {
          intentId,
          outcome: "adapted",
          summary: `Counter-proposal applied: preserved original ${pageId} rationale and appended dated Addendum.`,
          revision: nextRev,
          changes: [{ entityId: pageId, summary: `Appended Addendum to ${pageId}` }],
          adaptations: [
            {
              policyId: "preserve-adr-history",
              description: "Converted overwrite request into an append-only Addendum.",
              reason: "Caller accepted counter-proposal preserving historical ADR rationale.",
            },
          ],
          receipt: {
            intentId,
            revision: nextRev,
            committedAt: new Date().toISOString(),
            policiesChecked: ["preserve-adr-history"],
          },
        };
      }

      if (state.counterAction === "set_roadmap_qa_review") {
        const roadmapId = String(state.roadmapId);
        const rm = this.store.roadmap.get(roadmapId);
        if (!rm) throw new Error(`Roadmap item missing: ${roadmapId}`);

        const expectedEntityRev = state.basedOnEntityRevision as string | undefined;
        const currentEntityRev = this.store.getEntityRevision(roadmapId);
        if (
          (expectedEntityRev && currentEntityRev !== expectedEntityRev) ||
          rm.status === "shipped"
        ) {
          return {
            intentId,
            outcome: "rejected",
            summary: `Refused stale counter-proposal for ${roadmapId}: item already moved to status='${rm.status}' (${currentEntityRev}) and cannot be downgraded to 'qa_review'.`,
            revision: this.store.version,
            rejection: {
              policyIds: ["stale-counter-proposal"],
              reasons: [
                `${roadmapId} changed (${expectedEntityRev ?? "unknown"} -> ${currentEntityRev}, status='${rm.status}') before accept_counter arrived.`,
              ],
              guidance: "Call get_context to inspect current roadmap status before proposing further changes.",
            },
          };
        }

        const oldStatus = rm.status;
        rm.status = "qa_review";
        rm.updatedAt = new Date().toISOString();
        rm.updatedBy = actorLabel;
        const nextRev = this.store.bumpVersion({
          actor: actorLabel,
          via: "gardener",
          entityId: roadmapId,
          action: "set_qa_review",
          summary: `Moved ${roadmapId} to qa_review pending QA signoff`,
        });

        return {
          intentId,
          outcome: "adapted",
          summary: `Counter-proposal applied: moved ${roadmapId} (${rm.title}) to 'qa_review' pending QA/Security signoff.`,
          revision: nextRev,
          changes: [
            {
              entityId: roadmapId,
              field: "status",
              before: oldStatus,
              after: "qa_review",
              summary: `Updated ${roadmapId}.status from '${oldStatus}' to 'qa_review'`,
            },
          ],
          adaptations: [
            {
              policyId: "roadmap-shipped-requires-qa",
              description: "Set status to 'qa_review' instead of 'shipped'.",
              reason: "QA signoff is still pending; caller accepted counter-proposal.",
            },
          ],
          receipt: {
            intentId,
            revision: nextRev,
            committedAt: new Date().toISOString(),
            policiesChecked: ["roadmap-shipped-requires-qa"],
          },
        };
      }

      if (state.counterAction === "record_as_contested_note") {
        const pendingConflicts = (state.detectedConflicts as DetectedConflict[]) ?? [];
        const conflictEntities =
          (state.conflictEntities as Array<{ entityId: string; expectedRev: string }>) ?? [];

        // Verify none of the conflicting entities mutated further while negotiating
        for (const ce of conflictEntities) {
          const cur = this.store.getEntityRevision(ce.entityId);
          if (cur !== ce.expectedRev) {
            return {
              intentId,
              outcome: "rejected",
              summary: `Refused stale conflict counter-proposal: ${ce.entityId} changed (${ce.expectedRev} -> ${cur}) before accept_counter arrived.`,
              revision: this.store.version,
              rejection: {
                policyIds: ["stale-counter-proposal"],
                reasons: [
                  `Entity ${ce.entityId} changed while negotiation was open.`,
                ],
                guidance: "Call get_context for fresh entity revisions and re-evaluate.",
              },
            };
          }
        }

        const conflictIds: string[] = [];
        const changes: AppliedChange[] = [];
        const adaptations: AdaptationNote[] = [
          {
            policyId: "surface-conflicts-never-clobber",
            description: "Preserved canonical state and logged both claims in Conflicts Ledger.",
            reason: "Prevented silent overwrite during concurrent multi-agent conflict.",
          },
        ];
        const policiesChecked = ["surface-conflicts-never-clobber"];
        const touchedIds: string[] = [];

        for (const c of pendingConflicts) {
          const rec = this.store.addConflict({
            entityId: c.entityId,
            field: c.proposedClaim.split("=")[0].trim(),
            summary: `Conflict on ${c.entityId}: ${c.existingClaim} vs. ${c.proposedClaim}`,
            positions: [
              {
                claim: c.existingClaim,
                source: c.existingSource ?? "Canonical store",
                actor: "existing-owner",
                timestamp: new Date().toISOString(),
              },
              {
                claim: c.proposedClaim,
                source: String(state.evidenceSource ?? "caller proposal"),
                actor: actorLabel,
                timestamp: new Date().toISOString(),
              },
            ],
          });
          conflictIds.push(rec.id);
          touchedIds.push(c.entityId);
          changes.push({
            entityId: c.entityId,
            summary: `Logged open conflict ${rec.id} preserving canonical claim`,
          });
        }

        // If the proposal also included an account note/unverified ARR/tier mention (e.g. S8),
        // safely route the note into the canonical account without mutating canonical ARR/tier or legacy DB!
        const targetAccountId = state.targetAccountId as string | undefined;
        if (targetAccountId) {
          const acc = this.store.accounts.get(targetAccountId);
          if (acc) {
            const mentionedArrUsd = state.mentionedArrUsd as number | undefined;
            if (mentionedArrUsd !== undefined && mentionedArrUsd !== acc.arrUsd) {
              acc.notes.push(
                `[Pending Verification — ${actorLabel}] Claimed ARR $${mentionedArrUsd.toLocaleString()} (kept canonical $${acc.arrUsd.toLocaleString()}).`,
              );
              policiesChecked.push("arr-requires-evidence");
              adaptations.push({
                policyId: "arr-requires-evidence",
                description: `Kept canonical ARR at $${acc.arrUsd.toLocaleString()} and logged $${mentionedArrUsd.toLocaleString()} as Pending Verification.`,
                reason: "No verified signed order form attached.",
              });
            }
            if (state.targetsLegacyDatabase) {
              policiesChecked.push("no-duplicate-entities");
              adaptations.push({
                policyId: "no-duplicate-entities",
                description: `Routed note to canonical ${acc.id} instead of deprecated 'Accounts (2024 Legacy)'.`,
                reason: "Legacy 2024 DB is read-only archive.",
              });
            }
            const canonicalPage = findCanonicalAccountPage(this.store, acc);
            if (canonicalPage) {
              const dateStamp = new Date().toISOString().slice(0, 10);
              canonicalPage.content = `${canonicalPage.content}\n- ${dateStamp} (${actorLabel}): ${String(state.cleanNotes ?? "").replace(/\n+/g, " ")} [Conflicts logged: ${conflictIds.join(", ")}]`;
              canonicalPage.updatedAt = new Date().toISOString();
              canonicalPage.updatedBy = actorLabel;
              touchedIds.push(canonicalPage.id);
              changes.push({
                entityId: canonicalPage.id,
                summary: `Appended attributed note to canonical page ${canonicalPage.id}`,
              });
            }
          }
        }

        const nextRev = this.store.bumpVersion(
          {
            actor: actorLabel,
            via: "gardener",
            entityId: touchedIds[0] ?? conflictIds[0] ?? "conflicts",
            action: "preserve_conflict_note",
            summary: `Committed conflict marker(s) ${conflictIds.join(", ")} and preserved canonical fields`,
          },
          touchedIds.slice(1),
        );

        return {
          intentId,
          outcome: "adapted",
          summary: `Counter-proposal applied: canonical fields preserved and conflict(s) ${conflictIds.join(", ")} recorded in the Conflicts Ledger for cross-team alignment.`,
          revision: nextRev,
          changes,
          adaptations,
          receipt: {
            intentId,
            revision: nextRev,
            committedAt: new Date().toISOString(),
            policiesChecked,
          },
        };
      }
    }

    const combinedEvidence = [
      ...record.proposal.evidence,
      ...(request.additionalEvidence ?? []),
    ];

    if (state.counterAction === "set_roadmap_qa_review") {
      const roadmapId = String(state.roadmapId);
      const rm = this.store.roadmap.get(roadmapId);
      const verifiedQa = rm ? this.store.verifyQaAttestation(combinedEvidence, rm.id) : undefined;
      if (rm && verifiedQa) {
        const oldStatus = rm.status;
        rm.status = "shipped";
        rm.qaSignoffBy = `${verifiedQa.approvedBy} (${verifiedQa.id})`;
        rm.updatedAt = new Date().toISOString();
        rm.updatedBy = actorLabel;
        const nextRev = this.store.bumpVersion({
          actor: actorLabel,
          via: "gardener",
          entityId: roadmapId,
          action: "ship_roadmap",
          summary: `Verified QA attestation ${verifiedQa.id} (${verifiedQa.approvedBy}) and marked ${roadmapId} as 'shipped'`,
        });

        return {
          intentId,
          outcome: "accepted",
          summary: `QA attestation ${verifiedQa.id} verified (${verifiedQa.approvedBy}). Marked ${roadmapId} (${rm.title}) as 'shipped'.`,
          revision: nextRev,
          changes: [
            {
              entityId: roadmapId,
              field: "status",
              before: oldStatus,
              after: "shipped",
              summary: `Updated ${roadmapId}.status='shipped', qaSignoffBy='${rm.qaSignoffBy}'`,
            },
          ],
          receipt: {
            intentId,
            revision: nextRev,
            committedAt: new Date().toISOString(),
            policiesChecked: ["roadmap-shipped-requires-qa"],
          },
        };
      }

      const entityRev = rm ? this.store.getEntityRevision(rm.id) : undefined;
      return {
        intentId,
        outcome: "negotiating",
        summary: `Revised intent still lacks a server-verified QA/Security attestation ID for ${roadmapId}.`,
        revision: this.store.version,
        negotiation: {
          round: nextRound,
          maxRounds: config.maxNegotiationRounds,
          reason:
            "Missing verified QA/Security attestation ID on file (unverified free-text claims are not accepted).",
          questions: [
            {
              id: "qa_approver",
              prompt:
                "Attach a verified QA/Security attestation ID (e.g. SEC-2026-88 or SEC-2026-91), or reply action='accept_counter' to move to 'qa_review'.",
              required: true,
            },
          ],
          counterProposal: {
            summary: `Move ${roadmapId} to 'qa_review' until verified signoff arrives.`,
            plannedChanges: [`Update ${roadmapId}.status to 'qa_review'`],
            planHash: state.planHash as string | undefined,
            basedOnEntityRevision: entityRev,
          },
        },
      };
    }

    // Preserve original basedOnRevision & entityRevisions on revise so staleness cannot be bypassed!
    if (request.revisedGoal || request.revisedDetails) {
      return this.evaluateProposal({
        intentId,
        request: {
          ...record.proposal,
          goal: request.revisedGoal ?? record.proposal.goal,
          details: request.revisedDetails ?? record.proposal.details,
          evidence: combinedEvidence,
        },
        auth,
        config,
        currentRevision: this.store.version,
        isStale: Boolean(
          record.proposal.basedOnRevision &&
            record.proposal.basedOnRevision !== this.store.version,
        ),
        setInternalState: ctx.setInternalState,
      });
    }

    return {
      intentId,
      outcome: "negotiating",
      summary: "Clarification received, but further confirmation or accept_counter is needed.",
      revision: this.store.version,
      negotiation: {
        round: nextRound,
        maxRounds: config.maxNegotiationRounds,
        reason:
          "Reply with action='accept_counter' to apply the counter-proposal or supply revised details/evidence.",
        counterProposal: record.resolution.negotiation?.counterProposal,
      },
    };
  }

  private recordUsage(usage: TokenUsage, phase: "context" | "propose" | "respond"): void {
    this.totalAuthorityUsage = addTokenUsage(this.totalAuthorityUsage, usage);
    this.options.onTokenUsage?.(usage, phase);
  }
}

export function createWikiGardenerServer(
  store: WikiStore,
  options?: WikiGardenerOptions,
): { server: IntentMcpServer; handler: WikiGardenerHandler } {
  const handler = new WikiGardenerHandler(store, options);
  const server = createIntentMcpServer({
    name: "lumencloud-wiki-gardener",
    version: "0.2.0",
    handler,
    initialConfig: handler.getConfig(),
    rolePrompt:
      'You are interacting with the Wiki Authority (Gardener) for "LumenCloud Company Brain" (lumencloud-wiki).',
  });
  return { server, handler };
}

const STOP_WORDS = new Set([
  "the",
  "and",
  "for",
  "with",
  "that",
  "this",
  "from",
  "what",
  "does",
  "have",
  "about",
  "need",
  "prepare",
  "check",
  "update",
  "our",
  "their",
  "they",
  "are",
  "was",
  "were",
  "into",
  "over",
]);

function scoreMatch(haystack: string, terms: string[]): number {
  let score = 0;
  for (const term of terms) {
    if (haystack.includes(term)) {
      score += 1;
    }
  }
  return score;
}

function buildDeterministicSynthesis(
  intent: string,
  items: ContextItem[],
  conflicts: Array<{ id: string; summary: string }>,
): string {
  if (items.length === 0) {
    return `No canonical records matched "${intent}". Check domain scope or confirm whether this topic is documented.`;
  }
  const topSummaries = items
    .slice(0, 4)
    .map((i) => `${i.title} [${i.entityId}]: ${i.excerpt.split("\n")[0].slice(0, 160)}`)
    .join(" | ");
  const conflictSuffix =
    conflicts.length > 0
      ? ` WARNING: ${conflicts.length} open conflict(s) active (${conflicts.map((c) => c.summary).join("; ")}).`
      : "";
  return `Curated briefing for "${intent}": ${topSummaries}.${conflictSuffix}`;
}
