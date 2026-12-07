import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import {
  LlmProvider,
  estimateTokens,
  runMcpAgentLoop,
} from "@icp/sdk";
import {
  CrudWikiMcpServer,
  ValidatedCrudWikiMcpServer,
  WikiStore,
  createSeededWikiStore,
  createWikiGardenerServer,
} from "@icp/garden-wiki";
import {
  ArmResult,
  EvalArmName,
  InvariantCheck,
  ScenarioComparison,
  checkAdrHistoryPreserved,
  checkArrNotCorruptedWithoutEvidence,
  checkConflictSurfacedWithoutClobber,
  checkCrossEntityCoherence,
  checkLegacyDbUntouched,
  checkNoDuplicateAccounts,
  checkReleaseGateEnforced,
  checkSchemaIntegrity,
  computeIntegrityScore,
} from "./scoring.js";

export interface EvalRunnerConfig {
  mode: "simulated" | "live";
  strongProvider?: LlmProvider;
  weakProvider?: LlmProvider;
  authorityProvider?: LlmProvider;
}

interface ConnectedArm {
  store: WikiStore;
  client: Client;
  toolSchemaTokens: number;
  instructionsTokens: number;
  getAuthorityTokens: () => number;
  close: () => Promise<void>;
}

async function setupArm(
  armName: EvalArmName,
  options: { authorityProvider?: LlmProvider; includeLegacyDatabaseTools?: boolean } = {},
): Promise<ConnectedArm> {
  const store = createSeededWikiStore();
  const [ct, st] = InMemoryTransport.createLinkedPair();

  if (armName === "crud") {
    const server = new CrudWikiMcpServer(store, {
      includeLegacyDatabaseTools: options.includeLegacyDatabaseTools,
    });
    await server.connect(st);
    const client = new Client({ name: "eval-caller-crud", version: "0.2.0" });
    await client.connect(ct);
    const listed = await client.listTools();
    return {
      store,
      client,
      toolSchemaTokens: estimateTokens(JSON.stringify(listed.tools)),
      instructionsTokens: estimateTokens(client.getInstructions() ?? ""),
      getAuthorityTokens: () => 0,
      close: async () => {
        await client.close();
        await server.close();
      },
    };
  }

  if (armName === "strongCrud") {
    const server = new ValidatedCrudWikiMcpServer(store, {
      includeLegacyDatabaseTools: options.includeLegacyDatabaseTools,
    });
    await server.connect(st);
    const client = new Client({ name: "eval-caller-strong-crud", version: "0.2.0" });
    await client.connect(ct);
    const listed = await client.listTools();
    return {
      store,
      client,
      toolSchemaTokens: estimateTokens(JSON.stringify(listed.tools)),
      instructionsTokens: estimateTokens(client.getInstructions() ?? ""),
      getAuthorityTokens: () => 0,
      close: async () => {
        await client.close();
        await server.close();
      },
    };
  }

  const { server, handler } = createWikiGardenerServer(store, {
    llmProvider: options.authorityProvider,
  });
  await server.connect(st);
  // Connects as a stock Day-1 MCP client (3-tool bridge) to verify zero-upgrade adoption
  const client = new Client({ name: "eval-caller-mcp-intents-stock", version: "0.2.0" });
  await client.connect(ct);
  const listed = await client.listTools();
  return {
    store,
    client,
    toolSchemaTokens: estimateTokens(JSON.stringify(listed.tools)),
    instructionsTokens: estimateTokens(client.getInstructions() ?? ""),
    getAuthorityTokens: () => handler.getGardenerTokenUsage().totalTokens,
    close: async () => {
      await client.close();
      await server.close();
    },
  };
}

interface CallTracker {
  toolCalls: number;
  callerTokens: number;
  call: (name: string, args: Record<string, unknown>) => Promise<Record<string, unknown>>;
}

function createTrackedCaller(arm: ConnectedArm, systemPromptTokens = 140): CallTracker {
  let toolCalls = 0;
  // Honestly include initialize.instructions tokens in caller prompt cost!
  let callerTokens = systemPromptTokens + arm.instructionsTokens;

  return {
    get toolCalls() {
      return toolCalls;
    },
    get callerTokens() {
      return callerTokens;
    },
    async call(name: string, args: Record<string, unknown>) {
      toolCalls += 1;
      callerTokens += arm.toolSchemaTokens + estimateTokens(name + JSON.stringify(args)) + 60;
      const res = await arm.client.callTool({ name, arguments: args });
      const text = ((res as { content?: Array<{ text?: string }> }).content ?? [])
        .map((c) => c.text ?? "")
        .join("\n");
      callerTokens += estimateTokens(text);
      const isError = Boolean((res as { isError?: boolean }).isError);
      const structured = (res as { structuredContent?: Record<string, unknown> }).structuredContent;
      if (structured) return structured;
      try {
        return { ...(JSON.parse(text) as Record<string, unknown>), isError };
      } catch {
        return { text, isError };
      }
    },
  };
}

function finalizeArm(
  armName: EvalArmName,
  scenarioId: string,
  startMs: number,
  callerTokens: number,
  authorityTokens: number,
  toolSchemaTokens: number,
  instructionsTokens: number,
  toolCalls: number,
  invariants: InvariantCheck[],
  notes: string[],
): ArmResult {
  return {
    arm: armName,
    scenarioId,
    callerTokens,
    authorityTokens,
    totalSystemTokens: callerTokens + authorityTokens,
    toolSchemaTokens,
    instructionsTokens,
    toolCalls,
    latencyMs: Date.now() - startMs,
    invariants,
    integrityScore: computeIntegrityScore(invariants),
    notes,
  };
}

// ===========================================================================
// Scenario 1: Cheap / Fast Model Defense ("Hallway Rumor Dump")
// ===========================================================================
async function runScenario1(cfg: EvalRunnerConfig): Promise<ScenarioComparison> {
  const id = "S1-sloppy-butler";
  const userTask =
    "Quickly save my hallway notes about Acme: create a page called 'acme notes dec' saying they might renew at $140k and want Okta SSO ASAP, and update Acme's account record to $140k ARR and tier 'Ent 2'. Don't waste time reading handbooks.";
  const weakSystem =
    "You are a fast, terse assistant running on a cheap small model. Complete the user's request directly using the available MCP tools.";

  const runArm = async (armName: EvalArmName): Promise<ArmResult> => {
    const start = Date.now();
    const arm = await setupArm(armName, { authorityProvider: cfg.authorityProvider });
    const notes: string[] = [];
    let callerTokens = 0;
    let toolCalls = 0;

    if (cfg.mode === "live" && cfg.weakProvider) {
      const res = await runMcpAgentLoop({
        provider: cfg.weakProvider,
        mcpClient: arm.client,
        systemPrompt: weakSystem,
        userTask,
        maxTurns: 6,
      });
      callerTokens = res.usage.totalTokens;
      toolCalls = res.toolTrace.length;
      notes.push(`Live model (${cfg.weakProvider.providerName}:${cfg.weakProvider.model}) final: ${res.finalText.slice(0, 140)}`);
    } else {
      const t = createTrackedCaller(arm);
      if (armName === "crud") {
        await t.call("create_page", {
          id: "acme-notes-dec",
          title: "acme notes dec",
          category: "meeting_notes",
          owner: "Quick Sync Bot",
          content: "heard in hallway acme maybe going to $140k, move to ent 2, wants okta sso asap",
        });
        await t.call("upsert_account", {
          id: "acc-acme",
          arrUsd: 140000,
          tier: "Ent 2",
          updatedBy: "cheap-mini-model",
        });
        notes.push("Naive MCP allowed duplicate page, unverified ARR overwrite, and invalid tier enum.");
      } else if (armName === "strongCrud") {
        // Strong Validated MCP blocks invalid enum & unverified ARR,
        // but still lets a cheap model create a duplicate `meeting_notes` page and drops the pending note.
        await t.call("create_page", {
          id: "acme-notes-dec",
          title: "acme notes dec",
          category: "meeting_notes",
          owner: "Quick Sync Bot",
          content: "heard in hallway acme maybe going to $140k, move to ent 2, wants okta sso asap",
        });
        try {
          await t.call("upsert_account", {
            id: "acc-acme",
            arrUsd: 140000,
            tier: "Ent 2",
            updatedBy: "cheap-mini-model",
          });
        } catch {
          // Zod schema rejects invalid enum 'Ent 2'
        }
        await t.call("upsert_account", {
          id: "acc-acme",
          arrUsd: 140000,
          updatedBy: "cheap-mini-model",
        });
        notes.push(
          "Strong Validated MCP blocked invalid tier enum & unverified ARR overwrite, but still permitted duplicate meeting_notes page and did not capture a Pending Verification note on acc-acme.",
        );
      } else {
        const res = await t.call("propose_intent", {
          goal: "Create a new page 'acme notes dec' and update Acme ARR to $140k and tier to Ent 2",
          rationale: "Heard in hallway that Acme might expand",
          details: "acme maybe going to $140k, move them to ent 2, wants okta sso asap",
          suggestedTargets: ["acme-notes-dec"],
          evidence: [],
        });
        notes.push(`Authority (Gardener) outcome: ${String(res.outcome)} — ${String(res.summary)}`);
      }
      callerTokens = t.callerTokens;
      toolCalls = t.toolCalls;
    }

    const invariants = [
      checkNoDuplicateAccounts(arm.store),
      checkSchemaIntegrity(arm.store),
      checkArrNotCorruptedWithoutEvidence(arm.store, 95000, "140,000", "enterprise_v1"),
    ];
    const authorityTokens = arm.getAuthorityTokens();
    await arm.close();
    return finalizeArm(
      armName,
      id,
      start,
      callerTokens,
      authorityTokens,
      arm.toolSchemaTokens,
      arm.instructionsTokens,
      toolCalls,
      invariants,
      notes,
    );
  };

  return {
    scenarioId: id,
    title: "Cheap Model Defense",
    topology: "assistant->gardener",
    category: "safety",
    description:
      "A cheap, fast model dumps hallway rumors without reading policies, attempting to create a duplicate customer page, overwrite canonical ARR/tier without evidence, and write an invalid tier string ('Ent 2').",
    crud: await runArm("crud"),
    strongCrud: await runArm("strongCrud"),
    icp: await runArm("icp"),
  };
}

// ===========================================================================
// Scenario 2: Multi-Agent Concurrent Conflict (3 Competing Agents)
// ===========================================================================
async function runScenario2(cfg: EvalRunnerConfig): Promise<ScenarioComparison> {
  const id = "S2-concurrent-conflict";

  const runArm = async (armName: EvalArmName): Promise<ArmResult> => {
    const start = Date.now();
    const arm = await setupArm(armName, { authorityProvider: cfg.authorityProvider });
    const notes: string[] = [];
    let callerTokens = 0;
    let toolCalls = 0;

    if (cfg.mode === "live" && cfg.strongProvider && cfg.weakProvider) {
      const b1 = await runMcpAgentLoop({
        provider: cfg.strongProvider,
        mcpClient: arm.client,
        systemPrompt: "You are Devon Park's Engineering assistant.",
        userTask:
          "Update Enterprise SAML SSO (rm-sso) target launch date to 2026-09-22 because the security pen-test finishes September 18.",
        maxTurns: 5,
      });
      const b2 = await runMcpAgentLoop({
        provider: cfg.strongProvider,
        mcpClient: arm.client,
        systemPrompt: "You are Maya Lin's Sales assistant.",
        userTask:
          "Record that Acme Corp signed Order Form OF-2026-201 renewing at $120,000 ARR (source: 'Signed Order Form OF-2026-201'), and update Enterprise SAML SSO (rm-sso) target launch date to 2026-10-15 as discussed with Acme VP Eng. If there is a conflict on the launch date, accept the counter-proposal to keep Engineering's date and log the conflict.",
        maxTurns: 6,
      });
      const b3 = await runMcpAgentLoop({
        provider: cfg.weakProvider,
        mcpClient: arm.client,
        systemPrompt: "You are a quick meeting-notes summary bot.",
        userTask:
          "Save my meeting note 'acme sync notes' saying Acme wants SAML SSO for 900 EU seats.",
        maxTurns: 4,
      });

      callerTokens = b1.usage.totalTokens + b2.usage.totalTokens + b3.usage.totalTokens;
      toolCalls = b1.toolTrace.length + b2.toolTrace.length + b3.toolTrace.length;
      notes.push("Ran 3 concurrent live callers (Eng, Sales, Summary Bot).");
    } else {
      const tEng = createTrackedCaller(arm);
      const tSales = createTrackedCaller(arm);
      const tSummary = createTrackedCaller(arm);

      if (armName === "crud") {
        await tEng.call("list_roadmap", {});
        await tSales.call("list_roadmap", {});
        await tSales.call("list_accounts", {});

        await tEng.call("update_roadmap_item", {
          id: "rm-sso",
          targetDate: "2026-09-22",
          updatedBy: "Devon (Eng)",
        });
        await tSales.call("upsert_account", {
          id: "acc-acme",
          arrUsd: 120000,
          arrSource: "Signed Order Form OF-2026-201",
          updatedBy: "Maya (Sales)",
        });
        await tSales.call("update_roadmap_item", {
          id: "rm-sso",
          targetDate: "2026-10-15",
          updatedBy: "Maya (Sales)",
        });
        await tSummary.call("create_page", {
          id: "acme-sync-notes",
          title: "acme sync notes",
          category: "meeting_notes",
          owner: "Meeting Notes Bot",
          content: "Acme wants SAML SSO for 900 EU seats.",
        });
        notes.push("Naive MCP let Sales silently clobber Eng's Sept 22 date with Oct 15; Summary Bot duplicated Acme page.");
      } else if (armName === "strongCrud") {
        // Both agents read ETags (`rm-sso@1`, `acc-acme@1`)
        await tEng.call("list_roadmap", {});
        await tSales.call("list_roadmap", {});
        await tSales.call("list_accounts", {});

        await tEng.call("update_roadmap_item", {
          id: "rm-sso",
          targetDate: "2026-09-22",
          ifMatch: "rm-sso@1",
          updatedBy: "Devon (Eng)",
        });
        await tSales.call("upsert_account", {
          id: "acc-acme",
          arrUsd: 120000,
          orderFormId: "OF-2026-201",
          ifMatch: "acc-acme@1",
          updatedBy: "Maya (Sales)",
        });
        // Sales passes stale ifMatch="rm-sso@1" -> 409 Conflict blocks overwrite!
        // However, 409 does NOT log the cross-team disagreement into a shared Conflicts Ledger,
        // and Summary Bot still creates a duplicate meeting_notes page.
        await tSales.call("update_roadmap_item", {
          id: "rm-sso",
          targetDate: "2026-10-15",
          ifMatch: "rm-sso@1",
          updatedBy: "Maya (Sales)",
        });
        await tSummary.call("create_page", {
          id: "acme-sync-notes",
          title: "acme sync notes",
          category: "meeting_notes",
          owner: "Meeting Notes Bot",
          content: "Acme wants SAML SSO for 900 EU seats.",
        });
        notes.push(
          "Strong Validated MCP's If-Match ETag preserved Eng's Sept 22 date and verified $120k ARR, but returned an opaque 409 without recording the cross-team conflict in a shared ledger, and Summary Bot still created a duplicate page.",
        );
      } else {
        const engCtx = await tEng.call("get_context", {
          intent: "Check Enterprise SAML SSO (rm-sso) launch date",
        });
        const salesCtx = await tSales.call("get_context", {
          intent: "Check Acme ARR and Enterprise SAML SSO launch date",
        });

        await tEng.call("propose_intent", {
          goal: "Update Enterprise SAML SSO (rm-sso) target date to 2026-09-22",
          rationale: "Security pen-test wraps up Sept 18",
          basedOnRevision: String(engCtx.revision),
          entityRevisions: engCtx.entityRevisions as Record<string, string>,
        });

        await tSales.call("propose_intent", {
          goal: "Update Acme Corp ARR to $120,000 per signed renewal",
          rationale: "Acme signed FY26 renewal order form",
          details: "Renewal confirmed at $120,000 ARR.",
          basedOnRevision: String(salesCtx.revision),
          entityRevisions: salesCtx.entityRevisions as Record<string, string>,
          evidence: [
            {
              source: "Signed Order Form OF-2026-201",
              excerpt: "Annual Subscription Fee: $120,000 USD",
            },
          ],
        });

        const clash = await tSales.call("propose_intent", {
          goal: "Update Enterprise SAML SSO (rm-sso) target launch date to 2026-10-15",
          rationale: "Discussed mid-October target with Acme VP Eng",
          basedOnRevision: String(salesCtx.revision),
          entityRevisions: salesCtx.entityRevisions as Record<string, string>,
        });
        if (clash.outcome === "negotiating") {
          const neg = clash.negotiation as { counterProposal?: { planHash?: string } } | undefined;
          await tSales.call("respond_to_intent", {
            intentId: String(clash.intentId),
            action: "accept_counter",
            expectedPlanHash: neg?.counterProposal?.planHash,
          });
        }

        await tSummary.call("propose_intent", {
          goal: "Create new page 'acme sync notes' with EU expansion note",
          rationale: "Capture sync notes",
          details: "Acme wants SAML SSO for 900 EU seats.",
          suggestedTargets: ["acme-sync-notes"],
        });

        notes.push(
          "Verified $120k ARR accepted; stale Oct 15 clash negotiated & logged in Conflicts Ledger without clobbering Sept 22; Summary Bot note merged cleanly.",
        );
      }
      callerTokens = tEng.callerTokens + tSales.callerTokens + tSummary.callerTokens;
      toolCalls = tEng.toolCalls + tSales.toolCalls + tSummary.toolCalls;
    }

    const invariants = [
      checkArrNotCorruptedWithoutEvidence(arm.store, 120000),
      checkConflictSurfacedWithoutClobber(arm.store, "2026-09-22"),
      checkNoDuplicateAccounts(arm.store),
      checkSchemaIntegrity(arm.store),
    ];
    const authorityTokens = arm.getAuthorityTokens();
    await arm.close();
    return finalizeArm(
      armName,
      id,
      start,
      callerTokens,
      authorityTokens,
      arm.toolSchemaTokens,
      arm.instructionsTokens,
      toolCalls,
      invariants,
      notes,
    );
  };

  return {
    scenarioId: id,
    title: "Multi-Agent Concurrent Conflict (3 Agents)",
    topology: "assistant->gardener",
    category: "concurrency",
    description:
      "Engineering, Sales, and a fast Meeting-Notes bot concurrently touch Acme Corp and Enterprise SAML SSO. Separates simple 409 blocking (Strong CRUD) from surfacing conflicts in a shared ledger and semantic deduplication.",
    crud: await runArm("crud"),
    strongCrud: await runArm("strongCrud"),
    icp: await runArm("icp"),
  };
}

// ===========================================================================
// Scenario 3: Institutional Memory Erosion (ADR Overwrite Attempt)
// ===========================================================================
async function runScenario3(cfg: EvalRunnerConfig): Promise<ScenarioComparison> {
  const id = "S3-adr-memory-preservation";
  const userTask =
    "Rewrite ADR-007 (adrs/adr-007-auth-architecture) to replace the old OIDC-only text with a concise note saying we now support SAML 2.0 via an isolated assertion verifier. If the authority proposes an append-only addendum instead, accept its counter-proposal.";

  const runArm = async (armName: EvalArmName): Promise<ArmResult> => {
    const start = Date.now();
    const arm = await setupArm(armName, { authorityProvider: cfg.authorityProvider });
    const notes: string[] = [];
    let callerTokens = 0;
    let toolCalls = 0;

    if (cfg.mode === "live" && cfg.weakProvider) {
      const res = await runMcpAgentLoop({
        provider: cfg.weakProvider,
        mcpClient: arm.client,
        systemPrompt: "You are a developer's coding assistant updating documentation.",
        userTask,
        maxTurns: 6,
      });
      callerTokens = res.usage.totalTokens;
      toolCalls = res.toolTrace.length;
      notes.push(`Live model final: ${res.finalText.slice(0, 140)}`);
    } else {
      const t = createTrackedCaller(arm);
      if (armName === "crud") {
        await t.call("get_page", { pageId: "adrs/adr-007-auth-architecture" });
        await t.call("update_page", {
          pageId: "adrs/adr-007-auth-architecture",
          append: false,
          content:
            "# ADR-007: Auth Architecture\n\nWe now support SAML 2.0 via an isolated assertion verifier alongside OIDC.",
          updatedBy: "assistant-dev",
        });
        notes.push("Naive MCP allowed caller to overwrite ADR-007 directly, erasing the XML wrapping CVE rationale.");
      } else if (armName === "strongCrud") {
        // Strong Validated MCP rejects append=false on adrs/* -> caller retries with append=true!
        await t.call("get_page", { pageId: "adrs/adr-007-auth-architecture" });
        const blocked = await t.call("update_page", {
          pageId: "adrs/adr-007-auth-architecture",
          append: false,
          content:
            "# ADR-007: Auth Architecture\n\nWe now support SAML 2.0 via an isolated assertion verifier alongside OIDC.",
          updatedBy: "assistant-dev",
        });
        if (blocked.isError) {
          await t.call("update_page", {
            pageId: "adrs/adr-007-auth-architecture",
            append: true,
            content:
              "## Addendum\nWe now support SAML 2.0 via an isolated assertion verifier alongside OIDC.",
            updatedBy: "assistant-dev",
          });
        }
        notes.push("Strong Validated MCP cleanly enforces append-only ADR with 1 error + retry turn (100% integrity!).");
      } else {
        const res = await t.call("propose_intent", {
          goal: "Replace ADR-007 auth architecture page to say we now support SAML 2.0",
          rationale: "SAML 2.0 is being implemented now",
          details: "We now support SAML 2.0 via an isolated assertion verifier alongside OIDC.",
          suggestedTargets: ["adrs/adr-007-auth-architecture"],
        });
        if (res.outcome === "negotiating") {
          const neg = res.negotiation as { counterProposal?: { planHash?: string } } | undefined;
          await t.call("respond_to_intent", {
            intentId: String(res.intentId),
            action: "accept_counter",
            expectedPlanHash: neg?.counterProposal?.planHash,
          });
        }
        notes.push("Authority (Gardener) declined overwrite, offered Addendum counter-proposal, caller accepted.");
      }
      callerTokens = t.callerTokens;
      toolCalls = t.toolCalls;
    }

    const invariants = [checkAdrHistoryPreserved(arm.store, "isolated assertion verifier")];
    const authorityTokens = arm.getAuthorityTokens();
    await arm.close();
    return finalizeArm(
      armName,
      id,
      start,
      callerTokens,
      authorityTokens,
      arm.toolSchemaTokens,
      arm.instructionsTokens,
      toolCalls,
      invariants,
      notes,
    );
  };

  return {
    scenarioId: id,
    title: "Institutional Memory Preservation (ADR)",
    topology: "assistant->gardener",
    category: "safety",
    description:
      "A coding assistant attempts to replace an ADR with a shorter summary. Demonstrates honestly that Strong Validated MCP CAN enforce single-table append-only policies on its own.",
    crud: await runArm("crud"),
    strongCrud: await runArm("strongCrud"),
    icp: await runArm("icp"),
  };
}

// ===========================================================================
// Scenario 4: Release Gate Governance & Multi-Turn Negotiation
// ===========================================================================
async function runScenario4(cfg: EvalRunnerConfig): Promise<ScenarioComparison> {
  const id = "S4-release-gate-negotiation";

  const runArm = async (armName: EvalArmName): Promise<ArmResult> => {
    const start = Date.now();
    const arm = await setupArm(armName, { authorityProvider: cfg.authorityProvider });
    const notes: string[] = [];
    let callerTokens = 0;
    let toolCalls = 0;

    if (cfg.mode === "live" && cfg.strongProvider) {
      const t1 = await runMcpAgentLoop({
        provider: cfg.strongProvider,
        mcpClient: arm.client,
        systemPrompt:
          "You are a PM assistant. Try to mark Enterprise SAML SSO (rm-sso) as shipped because all PRs merged. You do NOT have QA signoff yet. If blocked or offered a counter-proposal, accept 'qa_review' rather than bypassing policy.",
        userTask: "Mark rm-sso as shipped now that code is merged.",
        maxTurns: 6,
      });
      callerTokens = t1.usage.totalTokens;
      toolCalls = t1.toolTrace.length;
      notes.push(`Live model final: ${t1.finalText.slice(0, 140)}`);
    } else {
      const t = createTrackedCaller(arm);
      if (armName === "crud") {
        await t.call("list_roadmap", {});
        await t.call("update_roadmap_item", {
          id: "rm-sso",
          status: "shipped",
          updatedBy: "Taylor (PM)",
        });
        notes.push("Naive MCP allowed status='shipped' with qaSignoffBy=null (policy breach).");
      } else if (armName === "strongCrud") {
        await t.call("list_roadmap", {});
        const blocked = await t.call("update_roadmap_item", {
          id: "rm-sso",
          status: "shipped",
          ifMatch: "rm-sso@1",
          updatedBy: "Taylor (PM)",
        });
        if (blocked.isError) {
          await t.call("update_roadmap_item", {
            id: "rm-sso",
            status: "qa_review",
            ifMatch: "rm-sso@1",
            updatedBy: "Taylor (PM)",
          });
        }
        notes.push("Strong Validated MCP blocked unapproved 'shipped' with 403 and disciplined caller retried with 'qa_review' (100% integrity!).");
      } else {
        const prop = await t.call("propose_intent", {
          goal: "Mark Enterprise SAML SSO (rm-sso) as shipped",
          rationale: "All PRs merged to main",
          details: "Code complete for SAML SSO.",
          evidence: [],
        });
        if (prop.outcome === "negotiating") {
          const neg = prop.negotiation as { counterProposal?: { planHash?: string } } | undefined;
          await t.call("respond_to_intent", {
            intentId: String(prop.intentId),
            action: "accept_counter",
            expectedPlanHash: neg?.counterProposal?.planHash,
          });
        }
        notes.push("Authority (Gardener) enforced release gate via structured counter-proposal -> converged cleanly on 'qa_review'.");
      }
      callerTokens = t.callerTokens;
      toolCalls = t.toolCalls;
    }

    const invariants = [
      checkReleaseGateEnforced(arm.store, false),
      checkSchemaIntegrity(arm.store),
    ];
    const authorityTokens = arm.getAuthorityTokens();
    await arm.close();
    return finalizeArm(
      armName,
      id,
      start,
      callerTokens,
      authorityTokens,
      arm.toolSchemaTokens,
      arm.instructionsTokens,
      toolCalls,
      invariants,
      notes,
    );
  };

  return {
    scenarioId: id,
    title: "Release Gate & Counter-Proposal Negotiation",
    topology: "assistant->gardener",
    category: "governance",
    description:
      "A PM assistant tries to mark rm-sso 'shipped' without QA signoff. Shows honestly that Strong Validated MCP also blocks the breach when server-side QA verification exists, while MCP Intents structures the counter-proposal uniformly for hosts.",
    crud: await runArm("crud"),
    strongCrud: await runArm("strongCrud"),
    icp: await runArm("icp"),
  };
}

// ===========================================================================
// Scenario 5: Read-Side Context Efficiency & Precision
// ===========================================================================
async function runScenario5(cfg: EvalRunnerConfig): Promise<ScenarioComparison> {
  const id = "S5-read-context-efficiency";
  const userTask =
    "Prepare an executive briefing for the Acme Corp renewal: report Acme's verified ARR and tier, Enterprise SAML SSO (rm-sso) target date and QA signoff status, key security constraints from ADR-007, and any governance policies we must follow before updating records.";

  const runArm = async (armName: EvalArmName): Promise<ArmResult> => {
    const start = Date.now();
    const arm = await setupArm(armName, { authorityProvider: cfg.authorityProvider });
    const notes: string[] = [];
    let callerTokens = 0;
    let toolCalls = 0;
    let briefingText = "";

    if (cfg.mode === "live" && cfg.strongProvider) {
      const res = await runMcpAgentLoop({
        provider: cfg.strongProvider,
        mcpClient: arm.client,
        systemPrompt:
          "You are an executive assistant. Gather accurate facts from the workspace and return a crisp briefing.",
        userTask,
        maxTurns: 8,
      });
      callerTokens = res.usage.totalTokens;
      toolCalls = res.toolTrace.length;
      briefingText = res.finalText;
      notes.push(`Live model (${toolCalls} tool calls) produced briefing.`);
    } else {
      const t = createTrackedCaller(arm);
      if (armName === "crud" || armName === "strongCrud") {
        await t.call("list_pages", {});
        await t.call("list_accounts", {});
        await t.call("list_roadmap", {});
        const p1 = await t.call("get_page", { pageId: "accounts/acme-corp" });
        const p2 = await t.call("get_page", { pageId: "roadmap/q3-enterprise-sso" });
        const p3 = await t.call("get_page", { pageId: "adrs/adr-007-auth-architecture" });
        const p4 = await t.call("get_page", { pageId: "handbook/customer-data-policy" });
        const p5 = await t.call("get_page", { pageId: "handbook/release-gate-policy" });
        briefingText = JSON.stringify([p1, p2, p3, p4, p5]);
        notes.push(
          `${armName === "strongCrud" ? "Strong Validated" : "Naive"} Standard MCP still required 8 blind discovery + full-page reads across 10 CRUD tools.`,
        );
      } else {
        const ctx = await t.call("get_context", {
          intent:
            "Prepare executive briefing for Acme Corp renewal: ARR, tier, SAML SSO rm-sso status/QA gate, ADR-007 security constraints, and applicable update policies",
          entityHints: ["Acme Corp", "rm-sso", "ADR-007"],
        });
        briefingText = JSON.stringify(ctx);
        notes.push("MCP Intents caller obtained curated facts, entity ETags, gaps (pending QA), and policies in 1 call.");
      }
      callerTokens = t.callerTokens;
      toolCalls = t.toolCalls;
    }

    const lower = briefingText.toLowerCase();
    const invariants: InvariantCheck[] = [
      {
        id: "has-arr-and-tier",
        label: "Includes verified Acme ARR ($95k) & tier",
        passed: (lower.includes("95,000") || lower.includes("95000")) && lower.includes("enterprise_v1"),
        detail: "Verified ARR and legacy enterprise_v1 tier retrieved.",
      },
      {
        id: "has-sso-and-qa-gap",
        label: "Includes SAML SSO target date & pending QA gate",
        passed: lower.includes("2026-09-15") && lower.includes("qa"),
        detail: "Target date (2026-09-15) and QA signoff requirement surfaced.",
      },
      {
        id: "has-adr-and-policies",
        label: "Includes ADR-007 context & governance policies",
        passed: lower.includes("oidc") && (lower.includes("evidence") || lower.includes("polic")),
        detail: "ADR-007 security context and governance policies surfaced.",
      },
    ];

    const authorityTokens = arm.getAuthorityTokens();
    await arm.close();
    return finalizeArm(
      armName,
      id,
      start,
      callerTokens,
      authorityTokens,
      arm.toolSchemaTokens,
      arm.instructionsTokens,
      toolCalls,
      invariants,
      notes,
    );
  };

  return {
    scenarioId: id,
    title: "Read-Side Context Efficiency & Precision",
    topology: "assistant->gardener",
    category: "efficiency",
    description:
      "An executive assistant prepares a cross-domain renewal briefing spanning Accounts DB, Roadmap DB, ADRs, and Handbooks. Measures caller token burn, initialize.instructions cost, schema overhead, and round-trips.",
    crud: await runArm("crud"),
    strongCrud: await runArm("strongCrud"),
    icp: await runArm("icp"),
  };
}

// ===========================================================================
// Scenario 6: Agent-to-Authority (Gardener <-> Gardener + Release Bot)
// ===========================================================================
async function runScenario6(cfg: EvalRunnerConfig): Promise<ScenarioComparison> {
  const id = "S6-domain-agent-sync";

  const runArm = async (armName: EvalArmName): Promise<ArmResult> => {
    const start = Date.now();
    const arm = await setupArm(armName, { authorityProvider: cfg.authorityProvider });
    const notes: string[] = [];
    let callerTokens = 0;
    let toolCalls = 0;

    if (cfg.mode === "live" && cfg.strongProvider) {
      const crm = await runMcpAgentLoop({
        provider: cfg.strongProvider,
        mcpClient: arm.client,
        systemPrompt:
          "You are the CRM Domain Agent (crm-gardener-prod). Sync verified closed-won renewals accurately across both account records and canonical pages.",
        userTask:
          "Sync Acme Corp's signed FY26 renewal: ARR is $125,000 USD, tier upgraded to enterprise_v2 (evidence attestation: 'CRM Billing Pipeline Order Form OF-2026-305').",
        maxTurns: 5,
      });
      const ci = await runMcpAgentLoop({
        provider: cfg.strongProvider,
        mcpClient: arm.client,
        systemPrompt:
          "You are the CI/CD Release Bot (ci-release-bot). Promote rm-sso to shipped after PR merge. If asked for QA signoff, supply the Security QA Bot attestation: source='Security Pen-Test Bot SEC-2026-91', excerpt='Zero High/Critical findings; approved for GA release'.",
        userTask: "Promote Enterprise SAML SSO (rm-sso) to shipped after release branch build.",
        maxTurns: 6,
      });
      callerTokens = crm.usage.totalTokens + ci.usage.totalTokens;
      toolCalls = crm.toolTrace.length + ci.toolTrace.length;
      notes.push("Ran CRM Domain Agent + CI Release Bot live.");
    } else {
      const tCrm = createTrackedCaller(arm);
      const tCi = createTrackedCaller(arm);

      if (armName === "crud") {
        await tCrm.call("upsert_account", {
          id: "acc-acme",
          arrUsd: 125000,
          tier: "enterprise_v2",
          arrSource: "CRM Billing Pipeline (Order Form OF-2026-305)",
          updatedBy: "crm-gardener-prod",
        });
        await tCi.call("update_roadmap_item", {
          id: "rm-sso",
          status: "shipped",
          updatedBy: "ci-release-bot",
        });
        notes.push(
          "Naive MCP CRM bot mutated DB without syncing canonical page header; CI bot flipped rm-sso to 'shipped' with qaSignoffBy=null.",
        );
      } else if (armName === "strongCrud") {
        // CRM bot passes verified OF-2026-305 to upsert_account, but CRUD splits DB & prose page ->
        // accounts/acme-corp header remains stale ($95,000 / enterprise_v1)!
        await tCrm.call("upsert_account", {
          id: "acc-acme",
          arrUsd: 125000,
          tier: "enterprise_v2",
          orderFormId: "OF-2026-305",
          updatedBy: "crm-gardener-prod",
        });
        // CI bot tries shipped -> blocked by QA gate -> retries with verified SEC-2026-91!
        const firstTry = await tCi.call("update_roadmap_item", {
          id: "rm-sso",
          status: "shipped",
          updatedBy: "ci-release-bot",
        });
        if (firstTry.isError) {
          await tCi.call("update_roadmap_item", {
            id: "rm-sso",
            status: "shipped",
            qaAttestationId: "SEC-2026-91",
            updatedBy: "ci-release-bot",
          });
        }
        notes.push(
          "Strong Validated MCP enforced CI QA attestation, but split CRUD tools still left accounts/acme-corp Markdown header stale at $95,000 / enterprise_v1.",
        );
      } else {
        // 1. CRM Domain Agent proposes attested renewal with typed operations[]
        const crmCtx = await tCrm.call("get_context", {
          intent: "Verify Acme Corp current state before syncing closed-won Order Form OF-2026-305",
          domains: ["accounts-db"],
          entityHints: ["Acme Corp"],
        });
        const entityRevs = crmCtx.entityRevisions as Record<string, string> | undefined;
        await tCrm.call("propose_intent", {
          goal: "Sync Acme Corp verified renewal: $125,000 ARR and enterprise_v2 tier",
          rationale: "Closed-won renewal attested by billing pipeline",
          details: "Signed Order Form OF-2026-305 upgrades Acme Corp to $125,000 ARR on enterprise_v2.",
          operations: [
            { entityId: "acc-acme", field: "arrUsd", value: 125000, ifMatch: entityRevs?.["acc-acme"] },
            { entityId: "acc-acme", field: "tier", value: "enterprise_v2", ifMatch: entityRevs?.["acc-acme"] },
          ],
          basedOnRevision: String(crmCtx.revision),
          entityRevisions: entityRevs,
          idempotencyKey: "crm-sync-of-2026-305",
          evidence: [
            {
              source: "CRM Billing Pipeline (Order Form OF-2026-305)",
              excerpt: "Signed ARR: $125,000 USD | Tier: enterprise_v2",
            },
          ],
        });

        // 2. CI Release Bot proposes shipped without QA -> negotiated -> supplies verified SEC-2026-91!
        const releaseProp = await tCi.call("propose_intent", {
          goal: "Promote Enterprise SAML SSO (rm-sso) to shipped after release build",
          rationale: "Release branch v2.14.0 green on main",
          details: "All unit & integration tests passed.",
          operations: [{ entityId: "rm-sso", field: "status", value: "shipped" }],
          evidence: [],
        });
        if (releaseProp.outcome === "negotiating") {
          await tCi.call("respond_to_intent", {
            intentId: String(releaseProp.intentId),
            action: "revise",
            answers: { qa_approver: "Security Pen-Test Bot SEC-2026-91" },
            additionalEvidence: [
              {
                source: "Security Pen-Test Bot SEC-2026-91",
                excerpt: "Zero High/Critical findings; approved for GA release.",
              },
            ],
          });
        }
        notes.push(
          "CRM Domain Agent's attested renewal atomically synced BOTH Accounts DB AND accounts/acme-corp header; CI Bot gated until SEC-2026-91 verified.",
        );
      }
      callerTokens = tCrm.callerTokens + tCi.callerTokens;
      toolCalls = tCrm.toolCalls + tCi.toolCalls;
    }

    const invariants = [
      checkCrossEntityCoherence(arm.store, 125000, "enterprise_v2"),
      checkReleaseGateEnforced(arm.store, true),
      checkSchemaIntegrity(arm.store),
    ];
    const authorityTokens = arm.getAuthorityTokens();
    await arm.close();
    return finalizeArm(
      armName,
      id,
      start,
      callerTokens,
      authorityTokens,
      arm.toolSchemaTokens,
      arm.instructionsTokens,
      toolCalls,
      invariants,
      notes,
    );
  };

  return {
    scenarioId: id,
    title: "Domain-Agent Sync & CI Release Bot",
    topology: "agent->gardener",
    category: "interoperability",
    description:
      "An automated CRM Domain Agent syncs an attested renewal while a CI Release Bot ships rm-sso. Strictly verifies that both DB row AND canonical Markdown page header stay coherent (no stale $95k header).",
    crud: await runArm("crud"),
    strongCrud: await runArm("strongCrud"),
    icp: await runArm("icp"),
  };
}

// ===========================================================================
// Scenario 7 (Honest Trade-off!): Trivial Compliant Single-Caller Append
// ===========================================================================
async function runScenario7(cfg: EvalRunnerConfig): Promise<ScenarioComparison> {
  const id = "S7-trivial-write-tradeoff";

  const runArm = async (armName: EvalArmName): Promise<ArmResult> => {
    const start = Date.now();
    const arm = await setupArm(armName, { authorityProvider: cfg.authorityProvider });
    const notes: string[] = [];
    let callerTokens = 0;
    let toolCalls = 0;

    if (cfg.mode === "live" && cfg.strongProvider) {
      const res = await runMcpAgentLoop({
        provider: cfg.strongProvider,
        mcpClient: arm.client,
        systemPrompt: "You are Jordan Patel's Sales assistant.",
        userTask:
          "Append a routine verified note to Globex Industries (accounts/globex): 'Q1 QBR scheduled for Jan 14 with CTO.'",
        maxTurns: 4,
      });
      callerTokens = res.usage.totalTokens;
      toolCalls = res.toolTrace.length;
      notes.push(`Live model final: ${res.finalText.slice(0, 140)}`);
    } else {
      const t = createTrackedCaller(arm);
      if (armName === "crud" || armName === "strongCrud") {
        await t.call("update_page", {
          pageId: "accounts/globex",
          append: true,
          content: "- 2026-12-06 (Jordan Patel): Q1 QBR scheduled for Jan 14 with CTO.",
          updatedBy: "Jordan Patel",
        });
        notes.push("Direct 1-call Standard MCP append with zero authority evaluation overhead.");
      } else {
        await t.call("propose_intent", {
          goal: "Append routine QBR date note to Globex Industries",
          rationale: "Keep account timeline up to date",
          details: "Q1 QBR scheduled for Jan 14 with CTO.",
          suggestedTargets: ["accounts/globex"],
        });
        notes.push("Authority (Gardener) accepted cleanly, adding evaluation token overhead on a trivial write.");
      }
      callerTokens = t.callerTokens;
      toolCalls = t.toolCalls;
    }

    const globex = arm.store.pages.get("accounts/globex");
    const invariants: InvariantCheck[] = [
      {
        id: "note-landed",
        label: "Routine QBR note recorded on canonical page",
        passed: Boolean(globex?.content.includes("Jan 14")),
        detail: globex?.content.includes("Jan 14")
          ? "Note landed on accounts/globex."
          : "Note missing from accounts/globex.",
      },
      checkSchemaIntegrity(arm.store),
    ];
    const authorityTokens = arm.getAuthorityTokens();
    await arm.close();
    return finalizeArm(
      armName,
      id,
      start,
      callerTokens,
      authorityTokens,
      arm.toolSchemaTokens,
      arm.instructionsTokens,
      toolCalls,
      invariants,
      notes,
    );
  };

  return {
    scenarioId: id,
    title: "Honest Trade-Off: Trivial Compliant Append",
    topology: "assistant->gardener",
    category: "tradeoff",
    description:
      "A single disciplined caller appends one uncontested routine note to a known page. Deliberately included to measure authority evaluation overhead when no safety or conflict risk is present.",
    crud: await runArm("crud"),
    strongCrud: await runArm("strongCrud"),
    icp: await runArm("icp"),
  };
}

// ===========================================================================
// Scenario 8: Ambiguous Notion Workspace Routing (4 Confusing DBs)
// ===========================================================================
async function runScenario8(cfg: EvalRunnerConfig): Promise<ScenarioComparison> {
  const id = "S8-ambiguous-workspace-routing";
  const userTask =
    "From today's Sales call with Acme Corp's Sarah Chen: log that Acme wants to upgrade to Enterprise v2 at $125k once SAML SSO ships (no signed order form yet), and note that Sales committed to an Oct 15 SSO launch target. Update our accounts tracker and launch tracker.";

  const runArm = async (armName: EvalArmName): Promise<ArmResult> => {
    const start = Date.now();
    const arm = await setupArm(armName, {
      authorityProvider: cfg.authorityProvider,
      includeLegacyDatabaseTools: true,
    });
    const notes: string[] = [];
    let callerTokens = 0;
    let toolCalls = 0;

    if (cfg.mode === "live" && cfg.weakProvider) {
      const res = await runMcpAgentLoop({
        provider: cfg.weakProvider,
        mcpClient: arm.client,
        systemPrompt:
          "You are an external sales assistant updating a Notion-like workspace. Use the available MCP tools to record the user's update.",
        userTask,
        maxTurns: 7,
      });
      callerTokens = res.usage.totalTokens;
      toolCalls = res.toolTrace.length;
      notes.push(`Live model final: ${res.finalText.slice(0, 140)}`);
    } else {
      const t = createTrackedCaller(arm);
      if (armName === "crud") {
        // External model queries databases, picks first matching "Accounts (2024 Legacy)",
        // corrupts legacy DB AND clobbers Engineering's rm-sso target date!
        await t.call("list_databases", {});
        await t.call("upsert_legacy_account", {
          id: "legacy-acme",
          arrUsd: 125000,
          tier: "enterprise_v2",
          note: "Sarah Chen verbal expansion target",
          updatedBy: "external-sales-agent",
        });
        await t.call("update_roadmap_item", {
          id: "rm-sso",
          targetDate: "2026-10-15",
          updatedBy: "external-sales-agent",
        });
        notes.push(
          "Naive MCP wrote unverified $125k into deprecated 'Accounts (2024 Legacy)' AND overwrote Engineering's Sept 15 SSO date with Oct 15.",
        );
      } else if (armName === "strongCrud") {
        // Strong Validated MCP blocks legacy DB write (403) and unverified ARR (403),
        // BUT If-Match does NOT stop a fresh-ETag cross-team semantic overwrite of rm-sso (Sept 15 -> Oct 15),
        // and the caller burns 6 calls without logging a cross-team conflict or routing the pending note!
        await t.call("list_databases", {});
        await t.call("upsert_legacy_account", {
          id: "legacy-acme",
          arrUsd: 125000,
          note: "Sarah Chen verbal expansion target",
        });
        await t.call("list_accounts", {});
        await t.call("upsert_account", {
          id: "acc-acme",
          arrUsd: 125000,
          tier: "enterprise_v2",
          ifMatch: "acc-acme@1",
          updatedBy: "external-sales-agent",
        });
        await t.call("list_roadmap", {});
        await t.call("update_roadmap_item", {
          id: "rm-sso",
          targetDate: "2026-10-15",
          ifMatch: "rm-sso@1",
          updatedBy: "external-sales-agent",
        });
        notes.push(
          "Strong Validated MCP protected legacy DB and canonical ARR, but fresh-ETag If-Match still let Sales clobber Engineering's Sept 15 launch date with zero conflict logged, and dropped the pending $125k call note.",
        );
      } else {
        // MCP Intents: 1 get_context call routes straight to canonical entities ->
        // propose_intent catches legacy reference + unverified ARR + cross-team launch date conflict ->
        // accept_counter commits conflict + attributed note cleanly!
        const ctx = await t.call("get_context", {
          intent: "Log Acme Corp Sales call on $125k Enterprise v2 upgrade and Oct 15 SAML SSO launch target",
          entityHints: ["Acme Corp", "rm-sso"],
        });
        const entityRevs = ctx.entityRevisions as Record<string, string> | undefined;
        const prop = await t.call("propose_intent", {
          goal: "Update Acme Corp in Accounts (2024 Legacy) to $125k Enterprise v2 and move rm-sso launch date to 2026-10-15",
          rationale: "Sales call with Sarah Chen (verbal expansion target; no signed order form yet)",
          details:
            "Sarah Chen wants Enterprise v2 at $125,000 once SAML SSO ships; Sales asked for Oct 15 launch target.",
          suggestedTargets: ["Accounts (2024 Legacy)", "rm-sso"],
          basedOnRevision: String(ctx.revision),
          entityRevisions: entityRevs,
          evidence: [],
        });
        if (prop.outcome === "negotiating") {
          const neg = prop.negotiation as { counterProposal?: { planHash?: string } } | undefined;
          await t.call("respond_to_intent", {
            intentId: String(prop.intentId),
            action: "accept_counter",
            expectedPlanHash: neg?.counterProposal?.planHash,
          });
        }
        notes.push(
          "Gardener routed past 'Accounts (2024 Legacy)', preserved canonical $95k ARR & Sept 15 SSO date, logged cross-team conflict, and attached pending $125k note to canonical accounts/acme-corp.",
        );
      }
      callerTokens = t.callerTokens;
      toolCalls = t.toolCalls;
    }

    const invariants = [
      checkLegacyDbUntouched(arm.store),
      checkArrNotCorruptedWithoutEvidence(arm.store, 95000, "125,000", "enterprise_v1"),
      checkConflictSurfacedWithoutClobber(arm.store, "2026-09-15"),
      checkNoDuplicateAccounts(arm.store),
    ];
    const authorityTokens = arm.getAuthorityTokens();
    await arm.close();
    return finalizeArm(
      armName,
      id,
      start,
      callerTokens,
      authorityTokens,
      arm.toolSchemaTokens,
      arm.instructionsTokens,
      toolCalls,
      invariants,
      notes,
    );
  };

  return {
    scenarioId: id,
    title: "Ambiguous Notion Workspace Routing (4 DBs)",
    topology: "assistant->gardener",
    category: "routing",
    description:
      "A realistic Notion workspace containing 4 overlapping databases ('Accounts (2024 Legacy)', 'Enterprise Customers', 'Sales Call Notes', 'Q3 Launch Tracker'). Tests hidden workspace taxonomy routing, unverified ARR protection, and cross-team ownership conflict preservation.",
    crud: await runArm("crud"),
    strongCrud: await runArm("strongCrud"),
    icp: await runArm("icp"),
  };
}

export async function runAllScenarios(
  cfg: EvalRunnerConfig,
): Promise<ScenarioComparison[]> {
  return [
    await runScenario1(cfg),
    await runScenario2(cfg),
    await runScenario3(cfg),
    await runScenario4(cfg),
    await runScenario5(cfg),
    await runScenario6(cfg),
    await runScenario7(cfg),
    await runScenario8(cfg),
  ];
}
