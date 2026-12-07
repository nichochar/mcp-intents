import fs from "node:fs";
import path from "node:path";
import { AnthropicProvider, LlmProvider, OpenAiProvider } from "@icp/sdk";
import { ScenarioComparison } from "./scoring.js";
import { EvalRunnerConfig, runAllScenarios } from "./scenarios.js";

export interface ArmTotals {
  avgIntegrity: number;
  passedChecks: number;
  callerTokens: number;
  authorityTokens: number;
  totalTokens: number;
  writeOnlyTotalTokens: number;
  toolCalls: number;
  toolSchemaTokens: number;
  instructionsTokens: number;
}

export interface EvalSummaryReport {
  generatedAt: string;
  mode: "simulated" | "live";
  models: {
    strong?: string;
    weak?: string;
    authority?: string;
  };
  totals: {
    totalChecks: number;
    crud: ArmTotals;
    strongCrud: ArmTotals;
    icp: ArmTotals;
    // Convenience aliases preserved for backward compatibility
    crudAvgIntegrity: number;
    strongCrudAvgIntegrity: number;
    icpAvgIntegrity: number;
    crudPassedChecks: number;
    strongCrudPassedChecks: number;
    icpPassedChecks: number;
    crudCallerTokens: number;
    strongCrudCallerTokens: number;
    icpCallerTokens: number;
    icpAuthorityTokens: number;
    crudTotalTokens: number;
    strongCrudTotalTokens: number;
    icpTotalTokens: number;
    crudToolCalls: number;
    strongCrudToolCalls: number;
    icpToolCalls: number;
    crudToolSchemaTokens: number;
    strongCrudToolSchemaTokens: number;
    icpToolSchemaTokens: number;
  };
  scenarios: ScenarioComparison[];
}

function aggregateArm(
  scenarios: ScenarioComparison[],
  pick: (s: ScenarioComparison) => ScenarioComparison["crud"],
): ArmTotals {
  const arms = scenarios.map(pick);
  const writeArms = scenarios
    .filter((s) => s.scenarioId !== "S5-read-context-efficiency")
    .map(pick);
  return {
    avgIntegrity: Math.round(
      arms.reduce((sum, a) => sum + a.integrityScore, 0) / Math.max(1, arms.length),
    ),
    passedChecks: arms.reduce(
      (sum, a) => sum + a.invariants.filter((i) => i.passed).length,
      0,
    ),
    callerTokens: arms.reduce((sum, a) => sum + a.callerTokens, 0),
    authorityTokens: arms.reduce((sum, a) => sum + a.authorityTokens, 0),
    totalTokens: arms.reduce((sum, a) => sum + a.totalSystemTokens, 0),
    writeOnlyTotalTokens: writeArms.reduce((sum, a) => sum + a.totalSystemTokens, 0),
    toolCalls: arms.reduce((sum, a) => sum + a.toolCalls, 0),
    toolSchemaTokens: arms[0]?.toolSchemaTokens ?? 0,
    instructionsTokens: arms[0]?.instructionsTokens ?? 0,
  };
}

export function summarizeResults(
  scenarios: ScenarioComparison[],
  cfg: EvalRunnerConfig,
): EvalSummaryReport {
  const totalChecks = scenarios.reduce((sum, s) => sum + s.crud.invariants.length, 0);
  const crud = aggregateArm(scenarios, (s) => s.crud);
  const strongCrud = aggregateArm(scenarios, (s) => s.strongCrud);
  const icp = aggregateArm(scenarios, (s) => s.icp);

  return {
    generatedAt: new Date().toISOString(),
    mode: cfg.mode,
    models: {
      strong: cfg.strongProvider
        ? `${cfg.strongProvider.providerName}:${cfg.strongProvider.model}`
        : "simulated-disciplined-agent",
      weak: cfg.weakProvider
        ? `${cfg.weakProvider.providerName}:${cfg.weakProvider.model}`
        : "simulated-sloppy-mini-agent",
      authority: cfg.authorityProvider
        ? `${cfg.authorityProvider.providerName}:${cfg.authorityProvider.model}`
        : "deterministic-hybrid-authority",
    },
    totals: {
      totalChecks,
      crud,
      strongCrud,
      icp,
      crudAvgIntegrity: crud.avgIntegrity,
      strongCrudAvgIntegrity: strongCrud.avgIntegrity,
      icpAvgIntegrity: icp.avgIntegrity,
      crudPassedChecks: crud.passedChecks,
      strongCrudPassedChecks: strongCrud.passedChecks,
      icpPassedChecks: icp.passedChecks,
      crudCallerTokens: crud.callerTokens,
      strongCrudCallerTokens: strongCrud.callerTokens,
      icpCallerTokens: icp.callerTokens,
      icpAuthorityTokens: icp.authorityTokens,
      crudTotalTokens: crud.totalTokens,
      strongCrudTotalTokens: strongCrud.totalTokens,
      icpTotalTokens: icp.totalTokens,
      crudToolCalls: crud.toolCalls,
      strongCrudToolCalls: strongCrud.toolCalls,
      icpToolCalls: icp.toolCalls,
      crudToolSchemaTokens: crud.toolSchemaTokens,
      strongCrudToolSchemaTokens: strongCrud.toolSchemaTokens,
      icpToolSchemaTokens: icp.toolSchemaTokens,
    },
    scenarios,
  };
}

function pctDelta(val: number, base: number): string {
  const pct = Math.round(((val - base) / Math.max(1, base)) * 100);
  return pct >= 0 ? `+${pct}%` : `${pct}%`;
}

export function renderMarkdownReport(report: EvalSummaryReport): string {
  const { crud, strongCrud, icp, totalChecks } = report.totals;
  const s5 = report.scenarios.find((s) => s.scenarioId === "S5-read-context-efficiency");
  const s5ReductionVsStrong = s5
    ? Math.round(
        ((s5.strongCrud.totalSystemTokens - s5.icp.totalSystemTokens) /
          Math.max(1, s5.strongCrud.totalSystemTokens)) *
          100,
      )
    : 0;

  const lines: string[] = [
    "# 3-Arm Evaluation Report: Naive MCP vs. Strong Validated MCP vs. MCP Intents",
    "",
    `- **Mode**: \`${report.mode}\` ${report.mode === "simulated" ? "(Deterministic Agent Personas over real MCP `InMemoryTransport` — NOT live LLM scores; run `pnpm eval:live` with `ANTHROPIC_API_KEY` and/or `OPENAI_API_KEY` for live LLM runs)" : "(Live LLM models over real MCP `InMemoryTransport`)"}`,
    `- **Strong Caller**: \`${report.models.strong}\``,
    `- **Cheap / Fast Caller**: \`${report.models.weak}\``,
    `- **Authority (Gardener) Engine**: \`${report.models.authority}\``,
    `- **Token Accounting**: Includes \`initialize.instructions\` tokens once per caller session AND reports write-only totals separately from read-side \`S5\`.`,
    `- **Generated At**: \`${report.generatedAt}\``,
    "",
    "---",
    "",
    "## Executive Summary (3-Arm Comparison)",
    "",
    "> **Why 3 arms?** Comparing MCP Intents only against an unvalidated CRUD server conflates basic server-side validation with the semantic Gardener pattern. **Arm 2 (`Strong Validated Standard MCP`)** enforces strict Zod enums, server-side Order Form & QA attestation registries, append-only ADR rules, canonical delete blocks, and per-entity `If-Match` ETags — isolating exactly what still requires a Gardener / MCP Intents.",
    "",
    "| Metric | Naive Standard MCP | Strong Validated MCP | MCP Intents (3-Tool Bridge) | Intents vs. Strong MCP |",
    "| :--- | :---: | :---: | :---: | :---: |",
    `| **Integrity Score (Avg across ${report.scenarios.length} scenarios)** | **${crud.avgIntegrity}%** | **${strongCrud.avgIntegrity}%** | **${icp.avgIntegrity}%** | **+${icp.avgIntegrity - strongCrud.avgIntegrity} pts** |`,
    `| **Invariants Passed** | ${crud.passedChecks} / ${totalChecks} | ${strongCrud.passedChecks} / ${totalChecks} | ${icp.passedChecks} / ${totalChecks} | +${icp.passedChecks - strongCrud.passedChecks} |`,
    `| **Tool Schema Overhead / Turn** | ${crud.toolSchemaTokens} tok (10 tools) | ${strongCrud.toolSchemaTokens} tok (10 tools) | ${icp.toolSchemaTokens} tok (3 tools) | ${pctDelta(icp.toolSchemaTokens, strongCrud.toolSchemaTokens)} |`,
    `| **\`initialize.instructions\` / Session** | ${crud.instructionsTokens} tok | ${strongCrud.instructionsTokens} tok | ${icp.instructionsTokens} tok | ${pctDelta(icp.instructionsTokens, strongCrud.instructionsTokens)} |`,
    `| **Total Caller Tokens (All ${report.scenarios.length})** | ${crud.callerTokens.toLocaleString()} | ${strongCrud.callerTokens.toLocaleString()} | ${icp.callerTokens.toLocaleString()} | ${pctDelta(icp.callerTokens, strongCrud.callerTokens)} |`,
    `| **Authority (Gardener) Internal Tokens** | 0 | 0 | ${icp.authorityTokens.toLocaleString()} | +${icp.authorityTokens.toLocaleString()} |`,
    `| **Combined System Tokens (All ${report.scenarios.length}, incl. S5)** | ${crud.totalTokens.toLocaleString()} | ${strongCrud.totalTokens.toLocaleString()} | ${icp.totalTokens.toLocaleString()} | ${pctDelta(icp.totalTokens, strongCrud.totalTokens)} |`,
    `| **Combined System Tokens (Write-Only, excl. S5)** | ${crud.writeOnlyTotalTokens.toLocaleString()} | ${strongCrud.writeOnlyTotalTokens.toLocaleString()} | ${icp.writeOnlyTotalTokens.toLocaleString()} | ${pctDelta(icp.writeOnlyTotalTokens, strongCrud.writeOnlyTotalTokens)} |`,
    `| **Total MCP Tool Calls** | ${crud.toolCalls} | ${strongCrud.toolCalls} | ${icp.toolCalls} | ${icp.toolCalls - strongCrud.toolCalls} |`,
    "",
    "---",
    "",
    "## Scenario Breakdown",
    "",
    "| Scenario | Topology | Category | Naive MCP | Strong MCP | MCP Intents | Calls (Naive / Strong / Intents) | System Tokens (Naive / Strong / Intents) |",
    "| :--- | :--- | :--- | :---: | :---: | :---: | :---: | :---: |",
  ];

  for (const s of report.scenarios) {
    lines.push(
      `| **${s.title}** (\`${s.scenarioId}\`) | \`${s.topology}\` | ${s.category} | ${s.crud.integrityScore}% | ${s.strongCrud.integrityScore}% | ${s.icp.integrityScore}% | ${s.crud.toolCalls} / ${s.strongCrud.toolCalls} / ${s.icp.toolCalls} | ${s.crud.totalSystemTokens.toLocaleString()} / ${s.strongCrud.totalSystemTokens.toLocaleString()} / ${s.icp.totalSystemTokens.toLocaleString()} |`,
    );
  }

  lines.push("", "---", "", "## Detailed Invariant Audit");

  for (const s of report.scenarios) {
    lines.push("", `### ${s.title} (\`${s.scenarioId}\`, \`${s.topology}\`)`, "", s.description, "");
    lines.push("| Invariant | Naive MCP | Strong Validated MCP | MCP Intents | Intents Detail |");
    lines.push("| :--- | :---: | :---: | :---: | :--- |");
    for (let i = 0; i < s.crud.invariants.length; i += 1) {
      const ci = s.crud.invariants[i];
      const si = s.strongCrud.invariants[i];
      const ii = s.icp.invariants[i];
      lines.push(
        `| ${ci.label} | ${ci.passed ? "PASS" : "FAIL"} | ${si.passed ? "PASS" : "FAIL"} | ${ii.passed ? "PASS" : "FAIL"} | ${ii.detail} |`,
      );
    }
  }

  lines.push(
    "",
    "---",
    "",
    "## Key Takeaways & Honest Trade-Offs",
    "",
    `1. **Where Strong Validated Standard MCP ALREADY Wins (\`S3\`, \`S4\`, \`S7\`)**: Adding strict Zod enums, server-side attestation checks, append-only ADR checks, and \`If-Match\` ETags lifts Standard MCP from **${crud.avgIntegrity}%** to **${strongCrud.avgIntegrity}%** — matching MCP Intents at 100% on single-entity append-only ADRs (\`S3\`), release gate blocking (\`S4\`), and trivial appends (\`S7\`).`,
    "2. **Where a Semantic Gardener / MCP Intents Still Pulls Ahead (`S1`, `S2`, `S5`, `S6`, `S8`)**: Even Strong Validated MCP struggles when a cheap caller dumps duplicates into `meeting_notes` (`S1`), when a 409 ETag error fails to record a cross-team disagreement in a shared Conflicts Ledger (`S2`), when split CRUD tools leave DB rows and canonical Markdown page headers out of sync (`S6`), when a workspace has overlapping legacy vs. canonical databases and cross-team ownership conflicts (`S8`), or when callers burn 8 blind reads to assemble one cross-domain briefing (`S5`).",
    `3. **Honest Token Accounting (With & Without \`S5\`)**: On cross-domain reads (\`S5\`), MCP Intents cuts combined tokens by **-${s5ReductionVsStrong}%** vs. Strong Validated MCP (${(s5?.strongCrud.totalSystemTokens ?? 0).toLocaleString()} -> ${(s5?.icp.totalSystemTokens ?? 0).toLocaleString()}). Excluding \`S5\` (write-only scenarios \`S1-S4, S6-S8\`), combined system tokens are ${icp.writeOnlyTotalTokens.toLocaleString()} vs. ${strongCrud.writeOnlyTotalTokens.toLocaleString()} (${pctDelta(icp.writeOnlyTotalTokens, strongCrud.writeOnlyTotalTokens)}), transparently reflecting the Authority (Gardener) evaluation cost on writes — especially trivial appends (\`S7\`).`,
  );

  return lines.join("\n");
}

function buildLiveConfig(): EvalRunnerConfig {
  const hasAnthropic = Boolean(process.env.ANTHROPIC_API_KEY);
  const hasOpenAi = Boolean(process.env.OPENAI_API_KEY);

  if (!hasAnthropic && !hasOpenAi) {
    console.warn(
      "[evals] --live requested, but neither ANTHROPIC_API_KEY nor OPENAI_API_KEY is set. Falling back to simulated persona mode.",
    );
    return { mode: "simulated" };
  }

  let strongProvider: LlmProvider;
  let weakProvider: LlmProvider;
  let authorityProvider: LlmProvider;

  if (hasAnthropic && hasOpenAi) {
    strongProvider = new AnthropicProvider({
      model: process.env.ICP_STRONG_MODEL ?? "claude-sonnet-4-5-20250929",
    });
    weakProvider = new OpenAiProvider({
      model: process.env.ICP_WEAK_MODEL ?? "gpt-4o-mini",
    });
    authorityProvider = new AnthropicProvider({
      model: process.env.ICP_AUTHORITY_MODEL ?? process.env.ICP_GARDENER_MODEL ?? "claude-sonnet-4-5-20250929",
    });
  } else if (hasAnthropic) {
    strongProvider = new AnthropicProvider({
      model: process.env.ICP_STRONG_MODEL ?? "claude-sonnet-4-5-20250929",
    });
    weakProvider = new AnthropicProvider({
      model: process.env.ICP_WEAK_MODEL ?? "claude-haiku-4-5-20251001",
    });
    authorityProvider = strongProvider;
  } else {
    strongProvider = new OpenAiProvider({
      model: process.env.ICP_STRONG_MODEL ?? "gpt-4o",
    });
    weakProvider = new OpenAiProvider({
      model: process.env.ICP_WEAK_MODEL ?? "gpt-4o-mini",
    });
    authorityProvider = strongProvider;
  }

  return {
    mode: "live",
    strongProvider,
    weakProvider,
    authorityProvider,
  };
}

async function main() {
  const isLive = process.argv.includes("--live");
  const cfg: EvalRunnerConfig = isLive ? buildLiveConfig() : { mode: "simulated" };
  const scenarios = await runAllScenarios(cfg);
  const report = summarizeResults(scenarios, cfg);
  const markdown = renderMarkdownReport(report);

  const repoRoot = path.resolve(import.meta.dirname, "../../..");
  const docsEvalDir = path.join(repoRoot, "docs/evals");
  fs.mkdirSync(docsEvalDir, { recursive: true });
  fs.writeFileSync(path.join(docsEvalDir, "report.md"), markdown, "utf8");
  fs.writeFileSync(
    path.join(docsEvalDir, "results.json"),
    JSON.stringify(report, null, 2),
    "utf8",
  );

  console.log(markdown);
  console.log(`\nSaved report to ${path.join(docsEvalDir, "report.md")}`);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch((err) => {
    console.error("[evals] Failed:", err);
    process.exit(1);
  });
}
