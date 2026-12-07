import React, { useState } from "react";
import { Check, Copy, FileCheck2 } from "lucide-react";
import { CONFORMANCE_CHECKS, LIFECYCLE_STEPS } from "../data/docsData";
import { Callout } from "./Callout";

const SEP_EXCERPT = `# SEP-XXXX: MCP Intents — Intent-Based Agent-to-Authority Extension

- Status: Draft
- Type: Extensions Track
- Intended Destination: Stable (with optional future promotion to Core)
- Extension Identifier: org.mcpintents/intents (proposed Beta ID: io.modelcontextprotocol/intents)
- Author(s): Nicholas Charriere (@ncharriere, Notion)
- Reference Implementation: @icp/spec, @icp/sdk (on @modelcontextprotocol/sdk ^1.32.2), @icp/garden-wiki

## Abstract
MCP Intents defines an optional, additive, dual-layer MCP extension for safe Agent -> Authority
(Gardener) communication across ownership, policy, and shared-state boundaries. An Authority
exposes strictly 3 primitives (intents/context, intents/propose, intents/respond), 4 outcomes
(accepted, adapted, negotiating, rejected), and 3 enums total (PolicySeverity, IntentOutcome,
RespondAction) over one IntentRuntime.

Layer 1 negotiates native JSON-RPC methods via MCP capability extensions (2026-07-28 server/discover
+ _meta and 2025-11-25 initialize). Layer 2 compiles automatically to 3 lean standard MCP tools
(request_context, propose_intent, respond_to_intent) + initialize.instructions with zero passive
MCP Resource dependency. Caller identity piggybacks 100% on MCP OAuth 2.1 + ext-auth (extra.authInfo),
and long-running/human approvals delegate cleanly to MCP Tasks (io.modelcontextprotocol/tasks).

## Empirical Evidence (7 Scenarios over MCP InMemoryTransport)
- Integrity Score: 48% (9/18) -> 100% (18/18) (+52 pts)
- Tool Schema Overhead / Turn: 1,063 tok -> 584 tok (-45%)
- Caller Tokens: 34,749 -> 21,617 (-38%); Read Briefing S5: -75% total tokens
- Combined System Tokens (Caller + Authority): 34,749 -> 32,701 (-6% net savings)
- Honest Trade-Off (S7 Trivial Append): Standard MCP wins (+20% authority overhead on trivial writes)`;

export const LifecycleAndSepPage: React.FC = () => {
  const [copiedSep, setCopiedSep] = useState(false);

  const handleCopySep = () => {
    navigator.clipboard?.writeText(SEP_EXCERPT).catch(() => {});
    setCopiedSep(true);
    setTimeout(() => setCopiedSep(false), 1600);
  };

  return (
    <div className="prose">
      <Callout variant="info" title="Two-Step Adoption Strategy (Notion -> Official MCP)">
        <strong>Step 1:</strong> Validate MCP Intents internally at Notion with real Pages/Databases/CRM Gardeners.{" "}
        <strong>Step 2:</strong> Submit the Extensions Track SEP (<code>ext-intents/sep/SEP-DRAFT-mcp-intents.md</code>)
        through official MCP governance alongside Anthropic and OpenAI partner sponsorship.
      </Callout>

      <h2 id="creating-extensions" className="no-border">
        7-step Creating Extensions roadmap
      </h2>
      <p>
        Follows the exact official workflow published on{" "}
        <code>modelcontextprotocol.io/extensions/overview#creating-extensions</code> (SEP-3392):
      </p>

      <div className="lifecycle-list">
        {LIFECYCLE_STEPS.map((item) => (
          <div key={item.step} className="lifecycle-step">
            <div
              className={`lifecycle-num ${
                item.status === "done" ? "done" : item.status === "current" ? "current" : ""
              }`}
            >
              {item.status === "done" ? <Check size={14} strokeWidth={2.5} /> : item.step}
            </div>
            <div>
              <div style={{ fontWeight: 600, fontSize: 14.5, color: "var(--fg)", marginBottom: 3 }}>
                {item.title}
              </div>
              <div style={{ fontSize: 13.5, color: "var(--fg-muted)", lineHeight: 1.55 }}>{item.detail}</div>
            </div>
            <span
              className={`stage-badge ${
                item.status === "done"
                  ? "badge-pass"
                  : item.status === "current"
                    ? "stage-experimental"
                    : "badge-neutral"
              }`}
            >
              {item.badge}
            </span>
          </div>
        ))}
      </div>

      <h2 id="stage-rules">SEP-3392 lifecycle stages &amp; repository layout</h2>
      <p>
        Per SEP-3392, repositories are never renamed on graduation; stage transitions are PRs moving the spec between{" "}
        <code>specification/experimental/</code>, <code>specification/beta/</code>, <code>specification/stable/</code>,
        and <code>specification/archived/</code>.
      </p>

      <div className="table-wrap">
        <table className="mcp-table">
          <thead>
            <tr>
              <th>Stage</th>
              <th>Directory</th>
              <th>Entry Requirement</th>
              <th>Allowed Changes</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td><span className="stage-badge stage-experimental">Experimental</span></td>
              <td><code>specification/experimental/</code></td>
              <td>Maintainer adds it or creates <code>experimental-ext-</code> repo</td>
              <td>Any change at any time; version mismatch disables native layer</td>
            </tr>
            <tr>
              <td><span className="stage-badge stage-beta">Beta</span></td>
              <td><code>specification/beta/</code></td>
              <td>Extensions Track SEP + 1 official SDK reference impl</td>
              <td>Additive preferred; breaking changes rare &amp; documented</td>
            </tr>
            <tr>
              <td><span className="stage-badge stage-stable">Stable</span></td>
              <td><code>specification/stable/</code></td>
              <td>2nd Extensions Track SEP + 2 independent interop impls + conformance</td>
              <td>Immutable per core MCP revision; changes queue in <code>draft/</code></td>
            </tr>
            <tr>
              <td><span className="stage-badge badge-neutral">Core (Archived)</span></td>
              <td><code>specification/archived/</code></td>
              <td>Standards Track SEP promoting feature into core MCP</td>
              <td>Becomes core protocol behavior for revision R and later</td>
            </tr>
          </tbody>
        </table>
      </div>

      <h2 id="conformance-matrix">18-check conformance status (SEP-2484)</h2>
      <p>
        All 18 normative requirements from <code>ext-intents/conformance/checklist.md</code> pass today against the
        TypeScript reference implementation:
      </p>

      <div className="table-wrap">
        <table className="mcp-table">
          <thead>
            <tr>
              <th>ID</th>
              <th>Category</th>
              <th>Normative Requirement</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {CONFORMANCE_CHECKS.map((chk) => (
              <tr key={chk.id}>
                <td style={{ whiteSpace: "nowrap" }}><code>{chk.id}</code></td>
                <td style={{ whiteSpace: "nowrap" }}><span className="stage-badge badge-neutral">{chk.category}</span></td>
                <td>{chk.requirement}</td>
                <td><span className="stage-badge badge-pass">{chk.status}</span></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h2 id="sep-draft">Extensions Track SEP draft</h2>
      <p>
        The full submission-ready document following official <code>seps/TEMPLATE.md</code> lives at{" "}
        <code>ext-intents/sep/SEP-DRAFT-mcp-intents.md</code> (including Motivation, Normative Spec, Rationale,
        Backward Compatibility, Security Implications, Reference Implementation, 7-Scenario Evaluation Evidence,
        Testing Plan, Alternatives Considered, and Open Questions).
      </p>

      <div className="code-block-shell">
        <div className="code-block-header">
          <span className="code-filename" style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
            <FileCheck2 size={14} /> ext-intents/sep/SEP-DRAFT-mcp-intents.md (Executive Summary)
          </span>
          <button type="button" className="code-copy-btn" onClick={handleCopySep}>
            {copiedSep ? <Check size={13} /> : <Copy size={13} />}
            <span>{copiedSep ? "Copied" : "Copy Summary"}</span>
          </button>
        </div>
        <pre className="code-pre">
          <code>{SEP_EXCERPT}</code>
        </pre>
      </div>
    </div>
  );
};
