import React from "react";
import { ArrowRight, Layers, Lock, ShieldCheck, Workflow } from "lucide-react";
import { PageId } from "../data/docsData";
import { Callout } from "./Callout";
import { CodeTabs } from "./CodeTabs";

interface OverviewPageProps {
  onNavigate: (page: PageId, anchor?: string) => void;
}

export const OverviewPage: React.FC<OverviewPageProps> = ({ onNavigate }) => {
  return (
    <div className="prose">
      <Callout variant="note" title="Experimental MCP Extension (SEP-2133 & SEP-3392)">
        Identifier: <code>org.mcpintents/intents</code> (proposed official Beta identifier:{" "}
        <code>io.modelcontextprotocol/intents</code>) · Version <code>0.2</code> · Target destination:{" "}
        <strong>Stable</strong> (with optional future Core promotion). Disabled by default; requires explicit opt-in.
      </Callout>

      <div className="card-grid-4">
        <div className="metric-card">
          <div className="metric-label">Shared-Space Integrity</div>
          <div className="metric-value">48% → 100%</div>
          <div className="metric-sub">
            <span className="stage-badge badge-pass">18/18 checks</span>
          </div>
        </div>
        <div className="metric-card">
          <div className="metric-label">Tool Schema / Turn</div>
          <div className="metric-value">584 tok</div>
          <div className="metric-sub">
            <span className="stage-badge badge-pass">-45%</span> vs 10-tool CRUD
          </div>
        </div>
        <div className="metric-card">
          <div className="metric-label">Caller Token Burn</div>
          <div className="metric-value">-38%</div>
          <div className="metric-sub">-75% on cross-domain read (S5)</div>
        </div>
        <div className="metric-card">
          <div className="metric-label">Combined System Tokens</div>
          <div className="metric-value">-6% net</div>
          <div className="metric-sub">Caller + Authority combined</div>
        </div>
      </div>

      <h2 id="where-it-fits" className="no-border">
        Where MCP Intents fits
      </h2>
      <p>
        Multi-agent architectures are converging on three distinct interaction topologies. Standard MCP solved{" "}
        <strong>Agent → Tool</strong> brilliantly, but exposing granular write endpoints (<code>create_page</code>,{" "}
        <code>update_row</code>, <code>delete_doc</code>, <code>set_status</code>) directly across an organizational
        ownership boundary puts write authority on the wrong side of the boundary.
      </p>

      <div className="table-wrap">
        <table className="mcp-table">
          <thead>
            <tr>
              <th>Topology</th>
              <th>Interaction Pattern</th>
              <th>Ownership Boundary</th>
              <th>Right Primitive</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>
                <strong>Agent → Tool</strong>
              </td>
              <td>Direct deterministic function calls (filesystem, search, calculator)</td>
              <td>None — caller owns the invocation</td>
              <td>
                <span className="stage-badge badge-neutral">Standard MCP</span>
              </td>
            </tr>
            <tr>
              <td>
                <strong>Swarm ↔ Swarm</strong>
              </td>
              <td>Many-to-many peer coordination (claim tasks, post progress)</td>
              <td>Peer-to-peer / shared queue</td>
              <td>
                <span className="stage-badge badge-neutral">Shared Boards / Feeds</span>
              </td>
            </tr>
            <tr>
              <td>
                <strong>Agent → Authority (Gardener)</strong>
              </td>
              <td>Crossing an ownership, policy, or shared-state boundary (Wiki, CRM, Roadmap, Release Gate)</td>
              <td>
                <strong>Yes — Authority owns invariants &amp; commits</strong>
              </td>
              <td>
                <span className="stage-badge stage-stable">MCP Intents</span>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <Callout variant="tip" title="Core Invariant (Pull Requests for Agent State)">
        Calling agents express <strong>semantic intent, rationale, optimistic revision, and verifiable evidence</strong>.
        Only the owning <strong>Authority (Gardener)</strong> validates policies, detects stale-write contradictions,
        adapts messy inputs, and commits underlying mutations.
      </Callout>

      <h2 id="architecture-diagram">Architecture overview</h2>
      <p>
        The <strong>Gardener</strong> pattern—a dedicated steward tending a long-lived Notion workspace, company wiki,
        CRM, or codebase—is the flagship prototype. Because the wire protocol is completely agent-agnostic, the exact
        same 3 primitives power <strong>Assistant → Gardener</strong>, <strong>Gardener ↔ Gardener</strong> syncs
        (CRM → Wiki), <strong>CI Bot → Release Gatekeeper</strong>, and <strong>Cross-Org negotiation</strong>.
      </p>

      <div className="diagram-frame">
        <svg viewBox="0 0 760 250" width="100%" style={{ display: "block", maxHeight: 250 }} role="img" aria-label="MCP Intents Dual-Layer Architecture Diagram">
          <defs>
            <marker id="arrow-ink" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
              <path d="M 0 1 L 10 5 L 0 9 z" fill="currentColor" opacity="0.55" />
            </marker>
          </defs>

          {/* Left Callers */}
          <g>
            <rect x="12" y="18" width="178" height="54" rx="10" fill="var(--bg-elevated)" stroke="var(--border-strong)" />
            <text x="26" y="40" fontSize="12" fontWeight="600" fill="var(--fg)">Assistant / Mini Model</text>
            <text x="26" y="57" fontSize="10.5" fill="var(--fg-muted)">Claude · Cursor · Notion AI</text>

            <rect x="12" y="96" width="178" height="54" rx="10" fill="var(--bg-elevated)" stroke="var(--border-strong)" />
            <text x="26" y="118" fontSize="12" fontWeight="600" fill="var(--fg)">Peer Domain Agent</text>
            <text x="26" y="135" fontSize="10.5" fill="var(--fg-muted)">CRM Gardener · OAuth 2.1</text>

            <rect x="12" y="174" width="178" height="54" rx="10" fill="var(--bg-elevated)" stroke="var(--border-strong)" />
            <text x="26" y="196" fontSize="12" fontWeight="600" fill="var(--fg)">CI / Workflow Bot</text>
            <text x="26" y="213" fontSize="10.5" fill="var(--fg-muted)">Stock MCP 3-Tool Bridge</text>
          </g>

          {/* Center Authority Runtime */}
          <g>
            <rect x="256" y="16" width="248" height="214" rx="14" fill="var(--bg-elevated)" stroke="var(--fg)" strokeWidth="1.5" />
            <text x="274" y="42" fontSize="13" fontWeight="700" fill="var(--fg)">Authority (Gardener)</text>
            <text x="274" y="58" fontSize="10.5" fontFamily="var(--font-mono)" fill="var(--fg-muted)">org.mcpintents/intents · v0.2</text>

            <rect x="274" y="72" width="212" height="44" rx="8" fill="var(--emerald-bg)" stroke="var(--emerald-border)" />
            <text x="286" y="90" fontSize="11" fontWeight="600" fill="var(--emerald)">Layer 1 · Native Extension</text>
            <text x="286" y="105" fontSize="10" fontFamily="var(--font-mono)" fill="var(--fg-secondary)">intents/context · propose · respond</text>

            <rect x="274" y="124" width="212" height="44" rx="8" fill="var(--blue-bg)" stroke="var(--blue-border)" />
            <text x="286" y="142" fontSize="11" fontWeight="600" fill="var(--blue)">Layer 2 · Day-1 3-Tool Bridge</text>
            <text x="286" y="157" fontSize="10" fontFamily="var(--font-mono)" fill="var(--fg-secondary)">request_context · propose · respond</text>

            <rect x="274" y="178" width="212" height="36" rx="8" fill="var(--bg-subtle)" stroke="var(--border)" />
            <text x="286" y="200" fontSize="11" fontWeight="600" fill="var(--fg)">Shared IntentRuntime + Policy Guards</text>
          </g>

          {/* Right Ecosystem & Governed State */}
          <g>
            <rect x="568" y="18" width="180" height="58" rx="10" fill="var(--bg-elevated)" stroke="var(--border-strong)" />
            <text x="582" y="40" fontSize="12" fontWeight="600" fill="var(--fg)">Governed State</text>
            <text x="582" y="57" fontSize="10.5" fill="var(--fg-muted)">Notion DBs · Pages · ADRs</text>
            <text x="582" y="70" fontSize="9.5" fontFamily="var(--font-mono)" fill="var(--emerald)">Exclusive Write Authority</text>

            <rect x="568" y="96" width="180" height="54" rx="10" fill="var(--bg-elevated)" stroke="var(--border)" />
            <text x="582" y="118" fontSize="12" fontWeight="600" fill="var(--fg)">MCP OAuth 2.1 + ext-auth</text>
            <text x="582" y="135" fontSize="10.5" fill="var(--fg-muted)">Verified extra.authInfo</text>

            <rect x="568" y="170" width="180" height="58" rx="10" fill="var(--bg-elevated)" stroke="var(--border)" />
            <text x="582" y="192" fontSize="12" fontWeight="600" fill="var(--fg)">MCP Tasks</text>
            <text x="582" y="208" fontSize="10" fontFamily="var(--font-mono)" fill="var(--fg-muted)">io.modelcontextprotocol/tasks</text>
            <text x="582" y="221" fontSize="10" fill="var(--fg-muted)">Async human approvals</text>
          </g>

          {/* Connectors */}
          <line x1="190" y1="45" x2="254" y2="92" stroke="var(--fg)" strokeOpacity="0.45" strokeWidth="1.4" markerEnd="url(#arrow-ink)" />
          <line x1="190" y1="123" x2="254" y2="123" stroke="var(--fg)" strokeOpacity="0.45" strokeWidth="1.4" markerEnd="url(#arrow-ink)" />
          <line x1="190" y1="201" x2="254" y2="148" stroke="var(--fg)" strokeOpacity="0.45" strokeWidth="1.4" markerEnd="url(#arrow-ink)" />

          <line x1="504" y1="64" x2="566" y2="47" stroke="var(--emerald)" strokeWidth="1.6" markerEnd="url(#arrow-ink)" />
          <line x1="504" y1="123" x2="566" y2="123" stroke="var(--fg)" strokeOpacity="0.4" strokeWidth="1.3" strokeDasharray="4 3" />
          <line x1="504" y1="186" x2="566" y2="198" stroke="var(--fg)" strokeOpacity="0.4" strokeWidth="1.3" strokeDasharray="4 3" />
        </svg>
        <div className="diagram-caption">
          One <code>IntentRuntime</code> backs both native Layer 1 extension RPCs and the Day-1 3-tool Standard MCP bridge.
        </div>
      </div>

      <h2 id="three-primitives">3 primitives · 4 outcomes · 3 enums</h2>
      <p>
        MCP Intents v0.2 enforces ruthless minimalism. The entire wire protocol consists of <strong>3 primitives</strong>,{" "}
        <strong>4 irreducible outcomes</strong>, and <strong>literally 3 enums total</strong> (
        <code>PolicySeverity</code>, <code>IntentOutcome</code>, <code>RespondAction</code>):
      </p>

      <div className="card-grid-3">
        <div className="mcp-card">
          <div className="mcp-card-title">
            <span className="stage-badge badge-neutral">1</span> Read Context
          </div>
          <p className="mcp-card-desc">
            <code>intents/context</code> / <code>request_context</code> — Describe your goal; receive curated synthesis,
            applicable policies, open conflicts, gaps, and a concurrency <code>revision</code>.
          </p>
        </div>
        <div className="mcp-card">
          <div className="mcp-card-title">
            <span className="stage-badge badge-neutral">2</span> Propose Intent
          </div>
          <p className="mcp-card-desc">
            <code>intents/propose</code> / <code>propose_intent</code> — Submit semantic goal, rationale,{" "}
            <code>basedOnRevision</code>, and <code>evidence</code>. Returns <code>accepted</code>,{" "}
            <code>adapted</code>, <code>negotiating</code>, or <code>rejected</code>.
          </p>
        </div>
        <div className="mcp-card">
          <div className="mcp-card-title">
            <span className="stage-badge badge-neutral">3</span> Respond
          </div>
          <p className="mcp-card-desc">
            <code>intents/respond</code> / <code>respond_to_intent</code> — Continue a <code>negotiating</code> intent
            with <code>accept_counter</code>, <code>revise</code>, or <code>cancel</code>, bounded by{" "}
            <code>maxNegotiationRounds</code>.
          </p>
        </div>
      </div>

      <h2 id="dual-layer">Dual-layer wire design</h2>
      <p>
        Every MCP Intents server works on <strong>Day 1</strong> with stock hosts (Claude Code, Claude Desktop, Cursor,
        OpenAI Agents SDK, Codex) via 3 lean standard MCP tools (<code>584</code> schema tokens/turn vs.{" "}
        <code>1,063</code> for a 10-tool CRUD server), while native clients upgrade automatically to typed{" "}
        <code>intents/*</code> JSON-RPC methods with zero tool-schema overhead.
      </p>

      <CodeTabs
        tabs={[
          {
            label: "Layer 1: Native Extension (intents/propose)",
            language: "json",
            code: `{
  "jsonrpc": "2.0",
  "id": 2,
  "method": "intents/propose",
  "params": {
    "goal": "Mark Enterprise SAML SSO (rm-sso) as shipped",
    "rationale": "All implementation PRs merged to main",
    "basedOnRevision": "v1",
    "evidence": [],
    "idempotencyKey": "sso-ship-2026-09-11"
  }
}`,
          },
          {
            label: "Layer 2: Day-1 3-Tool Bridge (tools/call)",
            language: "json",
            code: `{
  "jsonrpc": "2.0",
  "id": 2,
  "method": "tools/call",
  "params": {
    "name": "propose_intent",
    "arguments": {
      "goal": "Mark Enterprise SAML SSO (rm-sso) as shipped",
      "rationale": "All implementation PRs merged to main",
      "basedOnRevision": "v1",
      "evidence": [],
      "idempotencyKey": "sso-ship-2026-09-11"
    }
  }
}`,
          },
        ]}
      />

      <h2 id="composition">Zero reinvention with official MCP</h2>
      <div className="card-grid-2">
        <div className="mcp-card">
          <div className="mcp-card-title">
            <Lock size={15} /> MCP OAuth 2.1 + <code>ext-auth</code>
          </div>
          <p className="mcp-card-desc">
            Zero spoofable <code>actor</code> or <code>agentId</code> JSON arguments. Verified caller identity rides
            exclusively on transport <code>extra.authInfo</code> via OAuth 2.1 and official <code>ext-auth</code>.
          </p>
        </div>
        <div className="mcp-card">
          <div className="mcp-card-title">
            <Workflow size={15} />
            <span>MCP Tasks</span>
            <span className="stage-badge badge-neutral" style={{ fontFamily: "var(--font-mono)", fontSize: 10.5 }}>
              ext-tasks
            </span>
          </div>
          <p className="mcp-card-desc">
            No duplicate async polling protocol. Human-in-the-loop approvals and long-running reviews execute as standard
            MCP Tasks (<code>io.modelcontextprotocol/tasks</code>: <code>working</code> → <code>input_required</code> →{" "}
            <code>completed</code>).
          </p>
        </div>
        <div className="mcp-card">
          <div className="mcp-card-title">
            <Layers size={15} /> Zero Passive MCP Resources
          </div>
          <p className="mcp-card-desc">
            Discovery travels in <code>initialize.instructions</code> + <code>intents/context</code> policies (aligned
            with SEP-2127 Server Cards), never relying on passive Resources ignored in autonomous loops.
          </p>
        </div>
        <div className="mcp-card">
          <div className="mcp-card-title">
            <ShieldCheck size={15} /> First-Class <code>adapted</code> Outcome
          </div>
          <p className="mcp-card-desc">
            Messy inputs from cheap models normalize and land cleanly in 1 round-trip with transparent{" "}
            <code>adaptations[]</code> and an immutable audit <code>receipt</code>.
          </p>
        </div>
      </div>

      <h2 id="when-not-to-use">When not to use MCP Intents</h2>
      <p>
        MCP Intents is a targeted boundary primitive—not a blanket replacement for Standard MCP. Our benchmark suite
        deliberately includes scenario <code>S7</code> to measure Authority evaluation overhead honestly:
      </p>
      <ul>
        <li>
          <strong>Use Standard MCP</strong> for single-player stateless tools, local filesystem edits, or trivial
          uncontested writes with no policy or concurrency risk (<code>S7</code>: 1,317 vs. 1,576 total tokens).
        </li>
        <li>
          <strong>Use Shared Boards / Feeds</strong> for many-to-many peer swarm task claiming and parallel workstreams.
        </li>
        <li>
          <strong>Use MCP Intents</strong> whenever multiple heterogeneous agents read and mutate shared, governed
          state (Notion workspaces, wikis, CRMs, roadmaps, ADRs, billing, release gates).
        </li>
      </ul>

      <div className="card-grid-2" style={{ marginTop: 28 }}>
        <button type="button" className="mcp-card clickable" onClick={() => onNavigate("walkthrough")}>
          <div className="mcp-card-title">
            Try the Interactive Wire Walkthrough <ArrowRight size={14} />
          </div>
          <p className="mcp-card-desc">
            Step through SAML SSO Release Gate, CRM → Notion Sync, and Cheap Model Defense in Layer 1 &amp; Layer 2.
          </p>
        </button>
        <button type="button" className="mcp-card clickable" onClick={() => onNavigate("notion-guide")}>
          <div className="mcp-card-title">
            Notion Integration &amp; SDK Quickstart <ArrowRight size={14} />
          </div>
          <p className="mcp-card-desc">
            See how to wrap Notion Pages, Databases, and ADRs in a dual-layer Gardener using <code>@modelcontextprotocol/sdk</code>.
          </p>
        </button>
      </div>
    </div>
  );
};
