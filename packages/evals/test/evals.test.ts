import { describe, expect, it } from "vitest";
import { runAllScenarios, summarizeResults } from "../src/index.js";

describe("3-Arm Eval Harness (Naive MCP vs. Strong Validated MCP vs. MCP Intents)", () => {
  it("runs all 8 scenarios across all 3 arms over real MCP transports", async () => {
    const scenarios = await runAllScenarios({ mode: "simulated" });
    const summary = summarizeResults(scenarios, { mode: "simulated" });

    expect(scenarios).toHaveLength(8);

    // MCP Intents passes 100% of invariants across all 8 scenarios
    expect(summary.totals.icpAvgIntegrity).toBe(100);
    expect(summary.totals.icpPassedChecks).toBe(summary.totals.totalChecks);

    // Strong Validated MCP materially outperforms Naive MCP (proving non-strawman baseline)
    expect(summary.totals.strongCrudAvgIntegrity).toBeGreaterThan(
      summary.totals.crudAvgIntegrity,
    );
    // ...while MCP Intents still closes the remaining semantic/routing/conflict/coherence gap!
    expect(summary.totals.icpAvgIntegrity).toBeGreaterThan(
      summary.totals.strongCrudAvgIntegrity,
    );

    // Day-1 3-tool bridge schema is significantly smaller than the 10-tool Standard MCP schemas
    expect(summary.totals.icpToolSchemaTokens).toBeLessThan(
      summary.totals.strongCrudToolSchemaTokens,
    );

    // Read-side S5: MCP Intents cuts caller tokens and round-trips dramatically vs. both baselines
    const s5 = scenarios.find((s) => s.scenarioId === "S5-read-context-efficiency")!;
    expect(s5.icp.toolCalls).toBe(1);
    expect(s5.strongCrud.toolCalls).toBeGreaterThan(5);
    expect(s5.icp.callerTokens).toBeLessThan(s5.strongCrud.callerTokens);

    // Domain-agent S6: strictly checks DB + Markdown header sync
    const s6 = scenarios.find((s) => s.scenarioId === "S6-domain-agent-sync")!;
    expect(s6.topology).toBe("agent->gardener");
    expect(s6.icp.integrityScore).toBe(100);
    expect(s6.strongCrud.integrityScore).toBeLessThan(100);

    // Honest tradeoff S7: all 3 arms pass; trivial write incurs Authority overhead
    const s7 = scenarios.find((s) => s.scenarioId === "S7-trivial-write-tradeoff")!;
    expect(s7.crud.integrityScore).toBe(100);
    expect(s7.strongCrud.integrityScore).toBe(100);
    expect(s7.icp.integrityScore).toBe(100);
    expect(s7.icp.authorityTokens).toBeGreaterThan(0);

    // S8: Ambiguous Notion Workspace Routing (4 DBs)
    const s8 = scenarios.find((s) => s.scenarioId === "S8-ambiguous-workspace-routing")!;
    expect(s8.icp.integrityScore).toBe(100);
    expect(s8.strongCrud.integrityScore).toBeLessThan(100);
    expect(s8.crud.integrityScore).toBeLessThan(s8.strongCrud.integrityScore);
  });
});
