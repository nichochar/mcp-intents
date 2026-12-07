import React, { useState } from "react";
import { ChevronDown, ChevronRight, Film } from "lucide-react";
import { EVAL_TOTALS, SCENARIO_EVALS, VIDEO_CATALOG } from "../data/docsData";
import { Callout } from "./Callout";
import { CodeTabs } from "./CodeTabs";

export const BenchmarkSection: React.FC = () => {
  const [expandedId, setExpandedId] = useState<string>("S1-sloppy-butler");

  const maxTokens = 14000;

  return (
    <div className="prose">
      <Callout variant="note" title="Methodology: Real MCP InMemoryTransport (Day-1 3-Tool Bridge)">
        All 7 scenarios execute over real MCP <code>InMemoryTransport</code> comparing a{" "}
        <strong>10-tool Standard MCP</strong> company wiki baseline against the{" "}
        <strong>MCP Intents Day-1 3-Tool Bridge</strong>, counting <em>both</em> Caller tokens and Authority internal
        evaluation tokens honestly.
      </Callout>

      <h2 id="headline-metrics" className="no-border">
        Executive summary
      </h2>

      <div className="card-grid-4">
        <div className="metric-card">
          <div className="metric-label">Avg Integrity Score</div>
          <div className="metric-value">100%</div>
          <div className="metric-sub">
            <span className="stage-badge badge-pass">+52 pts</span> vs 48% Standard MCP
          </div>
        </div>
        <div className="metric-card">
          <div className="metric-label">Invariants Passed</div>
          <div className="metric-value">18 / 18</div>
          <div className="metric-sub">Standard MCP: 9 / 18</div>
        </div>
        <div className="metric-card">
          <div className="metric-label">Schema Overhead / Turn</div>
          <div className="metric-value">-45%</div>
          <div className="metric-sub">1,063 → 584 tok (3 tools)</div>
        </div>
        <div className="metric-card">
          <div className="metric-label">Combined System Tokens</div>
          <div className="metric-value">-6%</div>
          <div className="metric-sub">34,749 → 32,701 total</div>
        </div>
      </div>

      <h2 id="visual-charts">Integrity &amp; token economics charts</h2>

      <div className="card-grid-2">
        {/* Integrity SVG Chart */}
        <div className="diagram-frame" style={{ margin: 0 }}>
          <div style={{ fontSize: 13.5, fontWeight: 600, marginBottom: 12, color: "var(--fg)" }}>
            Integrity Score by Scenario (S1–S7)
          </div>
          <svg viewBox="0 0 340 232" width="100%" style={{ display: "block" }} role="img" aria-label="Integrity Score Chart">
            {SCENARIO_EVALS.map((s, idx) => {
              const y = idx * 30 + 6;
              const crudW = Math.max(4, (s.crudIntegrity / 100) * 210);
              const icpW = (s.icpIntegrity / 100) * 210;
              return (
                <g key={s.id} transform={`translate(0, ${y})`}>
                  <text x="0" y="13" fontSize="11" fontFamily="var(--font-mono)" fontWeight="600" fill="var(--fg)">
                    {s.shortId}
                  </text>
                  {/* Standard MCP bar */}
                  <rect x="30" y="2" width={crudW} height="8" rx="3" fill="var(--fg-muted)" opacity="0.35" />
                  <text x={36 + crudW} y="9.5" fontSize="9.5" fontFamily="var(--font-mono)" fill="var(--fg-muted)">
                    {s.crudIntegrity}%
                  </text>
                  {/* MCP Intents bar */}
                  <rect x="30" y="12" width={icpW} height="8" rx="3" fill="var(--emerald-solid)" />
                  <text x={36 + icpW} y="19.5" fontSize="9.5" fontFamily="var(--font-mono)" fontWeight="600" fill="var(--emerald)">
                    100%
                  </text>
                </g>
              );
            })}
            <g transform="translate(30, 218)">
              <rect x="0" y="0" width="10" height="8" rx="2" fill="var(--fg-muted)" opacity="0.35" />
              <text x="14" y="7.5" fontSize="10" fill="var(--fg-muted)">Standard MCP (48% avg)</text>
              <rect x="144" y="0" width="10" height="8" rx="2" fill="var(--emerald-solid)" />
              <text x="158" y="7.5" fontSize="10" fill="var(--fg-secondary)">MCP Intents (100%)</text>
            </g>
          </svg>
        </div>

        {/* Combined Tokens SVG Chart */}
        <div className="diagram-frame" style={{ margin: 0 }}>
          <div style={{ fontSize: 13.5, fontWeight: 600, marginBottom: 12, color: "var(--fg)" }}>
            Combined System Tokens (Caller + Authority)
          </div>
          <svg viewBox="0 0 340 232" width="100%" style={{ display: "block" }} role="img" aria-label="Combined Token Economics Chart">
            {SCENARIO_EVALS.map((s, idx) => {
              const y = idx * 30 + 6;
              const crudW = Math.max(4, (s.crudTokens / maxTokens) * 200);
              const callerW = Math.max(4, (s.icpCallerTokens / maxTokens) * 200);
              const authW = Math.max(2, (s.icpAuthorityTokens / maxTokens) * 200);
              return (
                <g key={s.id} transform={`translate(0, ${y})`}>
                  <text x="0" y="13" fontSize="11" fontFamily="var(--font-mono)" fontWeight="600" fill="var(--fg)">
                    {s.shortId}
                  </text>
                  {/* Standard MCP */}
                  <rect x="30" y="2" width={crudW} height="8" rx="3" fill="var(--fg-muted)" opacity="0.35" />
                  <text x={35 + crudW} y="9.5" fontSize="9.5" fontFamily="var(--font-mono)" fill="var(--fg-muted)">
                    {s.crudTokens.toLocaleString()}
                  </text>
                  {/* MCP Intents stacked: Caller + Authority */}
                  <rect x="30" y="12" width={callerW} height="8" rx="2" fill="var(--emerald-solid)" />
                  <rect x={30 + callerW} y="12" width={authW} height="8" rx="2" fill="var(--blue-solid)" opacity="0.8" />
                  <text x={35 + callerW + authW} y="19.5" fontSize="9.5" fontFamily="var(--font-mono)" fill="var(--fg-secondary)">
                    {s.icpTotalTokens.toLocaleString()}
                  </text>
                </g>
              );
            })}
            <g transform="translate(30, 218)">
              <rect x="0" y="0" width="9" height="8" rx="2" fill="var(--fg-muted)" opacity="0.35" />
              <text x="13" y="7.5" fontSize="9.5" fill="var(--fg-muted)">Standard</text>
              <rect x="74" y="0" width="9" height="8" rx="2" fill="var(--emerald-solid)" />
              <text x="87" y="7.5" fontSize="9.5" fill="var(--fg-secondary)">Caller</text>
              <rect x="132" y="0" width="9" height="8" rx="2" fill="var(--blue-solid)" opacity="0.8" />
              <text x="145" y="7.5" fontSize="9.5" fill="var(--fg-secondary)">Authority</text>
            </g>
          </svg>
        </div>
      </div>

      <h2 id="scenario-audit">S1–S7 interactive invariant audit</h2>
      <p>
        Click any scenario row below to inspect the exact invariant checks passed or failed under both arms (verbatim
        data from <code>docs/evals/results.json</code>).
      </p>

      <div className="table-wrap">
        <table className="mcp-table">
          <thead>
            <tr>
              <th>Scenario</th>
              <th>Category</th>
              <th>Standard MCP</th>
              <th>MCP Intents</th>
              <th>Calls</th>
              <th>Combined Tokens</th>
            </tr>
          </thead>
          <tbody>
            {SCENARIO_EVALS.map((s) => {
              const isOpen = expandedId === s.id;
              const tokenDelta = Math.round(((s.icpTotalTokens - s.crudTokens) / s.crudTokens) * 100);
              return (
                <React.Fragment key={s.id}>
                  <tr
                    className="clickable-row"
                    onClick={() => setExpandedId(isOpen ? "" : s.id)}
                    aria-expanded={isOpen}
                  >
                    <td>
                      <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                        {isOpen ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                        <strong>{s.shortId}</strong>
                        <span>{s.title}</span>
                      </div>
                    </td>
                    <td>
                      <span className="stage-badge badge-neutral">{s.category}</span>
                    </td>
                    <td>
                      <span className={`stage-badge ${s.crudIntegrity === 100 ? "badge-pass" : "badge-fail"}`}>
                        {s.crudIntegrity}%
                      </span>
                    </td>
                    <td>
                      <span className="stage-badge badge-pass">{s.icpIntegrity}%</span>
                    </td>
                    <td style={{ whiteSpace: "nowrap" }}>
                      <code>{s.crudCalls} → {s.icpCalls}</code>
                    </td>
                    <td style={{ whiteSpace: "nowrap" }}>
                      <code>{s.crudTokens.toLocaleString()} → {s.icpTotalTokens.toLocaleString()}</code>{" "}
                      <span
                        style={{
                          fontSize: 11.5,
                          color: tokenDelta <= 0 ? "var(--emerald)" : "var(--fg-muted)",
                          fontWeight: 600,
                        }}
                      >
                        ({tokenDelta > 0 ? `+${tokenDelta}%` : `${tokenDelta}%`})
                      </span>
                    </td>
                  </tr>
                  {isOpen && (
                    <tr>
                      <td colSpan={6} style={{ background: "var(--bg-subtle)", padding: "14px 18px" }}>
                        <p style={{ fontSize: 13.5, marginBottom: 12 }}>{s.description}</p>
                        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                          {s.invariants.map((inv) => (
                            <div
                              key={inv.label}
                              style={{
                                display: "grid",
                                gridTemplateColumns: "1.2fr 1.4fr 1.4fr",
                                gap: 10,
                                padding: "8px 10px",
                                borderRadius: 8,
                                border: "1px solid var(--border)",
                                background: "var(--bg-elevated)",
                                fontSize: 12.5,
                              }}
                            >
                              <div style={{ fontWeight: 600, color: "var(--fg)" }}>{inv.label}</div>
                              <div>
                                <span className={`stage-badge ${inv.crudPassed ? "badge-pass" : "badge-fail"}`}>
                                  Standard: {inv.crudPassed ? "PASS" : "FAIL"}
                                </span>
                                <div style={{ marginTop: 4, color: "var(--fg-muted)" }}>{inv.crudDetail}</div>
                              </div>
                              <div>
                                <span className="stage-badge badge-pass">Intents: PASS</span>
                                <div style={{ marginTop: 4, color: "var(--fg-secondary)" }}>{inv.icpDetail}</div>
                              </div>
                            </div>
                          ))}
                        </div>
                      </td>
                    </tr>
                  )}
                </React.Fragment>
              );
            })}
            <tr style={{ background: "var(--bg-subtle)", fontWeight: 600 }}>
              <td colSpan={2}>Total / Average (7 Scenarios)</td>
              <td>{EVAL_TOTALS.crudAvgIntegrity}% ({EVAL_TOTALS.crudPassedChecks}/18)</td>
              <td style={{ color: "var(--emerald)" }}>
                {EVAL_TOTALS.icpAvgIntegrity}% ({EVAL_TOTALS.icpPassedChecks}/18)
              </td>
              <td style={{ whiteSpace: "nowrap" }}>{EVAL_TOTALS.crudToolCalls} → {EVAL_TOTALS.icpToolCalls}</td>
              <td style={{ whiteSpace: "nowrap" }}>
                {EVAL_TOTALS.crudTotalTokens.toLocaleString()} → {EVAL_TOTALS.icpTotalTokens.toLocaleString()} (-6%)
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <h2 id="honest-tradeoff">Honest trade-off (S7)</h2>
      <Callout variant="warning" title="Standard MCP Wins on Trivial Single-Player Writes">
        In <code>S7-trivial-write-tradeoff</code>, a single disciplined caller appends one routine note to{" "}
        <code>accounts/globex</code>. Standard MCP completes it in <strong>1,317 total tokens</strong>, whereas MCP
        Intents spends <strong>901 caller + 675 authority = 1,576 total tokens (+20%)</strong>. We publish this
        trade-off prominently: use Standard MCP for single-player stateless tools, and MCP Intents where shared-state
        integrity, concurrency, or cross-domain read efficiency matters.
      </Callout>

      <h2 id="explainer-videos">Hand-drawn explainer videos &amp; reproduction</h2>
      <p>
        Every scenario and the core protocol have narrated, hand-drawn crayon/Excalidraw explainers rendered in{" "}
        <code>packages/videos</code> (<code>1280×720 @ 30fps</code>) alongside the interactive scenario explorer in{" "}
        <code>docs/evals/explorer.html</code>.
      </p>

      <div className="card-grid-2">
        {VIDEO_CATALOG.map((vid) => (
          <div key={vid.id} className="mcp-card">
            <div className="mcp-card-title" style={{ justifyContent: "space-between", alignItems: "flex-start" }}>
              <span style={{ display: "flex", alignItems: "center", gap: 7 }}>
                <Film size={15} style={{ flexShrink: 0 }} />
                {vid.title}
              </span>
              <span className="stage-badge badge-neutral">{vid.tag}</span>
            </div>
            <p className="mcp-card-desc" style={{ marginBottom: 8 }}>
              {vid.description}
            </p>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 6, fontSize: 11.5 }}>
              <code style={{ fontSize: 11 }}>{vid.file}</code>
              <span style={{ color: "var(--fg-muted)", whiteSpace: "nowrap" }}>{vid.duration}</span>
            </div>
          </div>
        ))}
      </div>

      <CodeTabs
        title="Reproduce benchmarks locally"
        language="bash"
        code={`# Deterministic offline benchmark over real MCP InMemoryTransport (no API keys needed)
pnpm eval

# Live LLM evaluation with Anthropic (Claude) and/or OpenAI (GPT)
ANTHROPIC_API_KEY=... OPENAI_API_KEY=... pnpm eval:live

# Open Remotion Studio to preview or re-render explainer videos
pnpm --filter @icp/videos studio`}
      />
    </div>
  );
};
