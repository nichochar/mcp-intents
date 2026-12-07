import React from "react";
import { Check, Clock } from "lucide-react";
import { Callout } from "./Callout";

const CheckCell: React.FC<{ status: "yes" | "planned" | "pilot" }> = ({ status }) => {
  if (status === "yes") {
    return (
      <span className="stage-badge badge-pass" style={{ gap: 4 }}>
        <Check size={12} strokeWidth={2.5} /> Supported
      </span>
    );
  }
  if (status === "pilot") {
    return (
      <span className="stage-badge stage-beta" style={{ gap: 4 }}>
        <Clock size={12} /> Pilot Target
      </span>
    );
  }
  return (
    <span className="stage-badge badge-neutral" style={{ gap: 4 }}>
      Planned
    </span>
  );
};

export const ClientMatrixPage: React.FC = () => {
  return (
    <div className="prose">
      <Callout variant="tip" title="Zero-Wait Day-1 Ecosystem Compatibility">
        Because every MCP Intents server ships with <code>toolBridge: true</code> by default (3 lean standard MCP tools
        + <code>initialize.instructions</code>, zero passive Resources), stock MCP hosts work on <strong>Day 1</strong>{" "}
        while native Layer 1 (<code>org.mcpintents/intents</code>) support rolls out across hosts and SDKs.
      </Callout>

      <h2 id="assistants-editors" className="no-border">
        AI assistants &amp; editors
      </h2>
      <div className="table-wrap">
        <table className="mcp-table">
          <thead>
            <tr>
              <th>Client / Host</th>
              <th>Layer 2 (Day-1 3-Tool Bridge)</th>
              <th>Layer 1 (Native Extension)</th>
              <th>MCP Tasks Composition</th>
              <th>Notes</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td><strong>Claude Code</strong></td>
              <td><CheckCell status="yes" /></td>
              <td><CheckCell status="planned" /></td>
              <td><CheckCell status="yes" /></td>
              <td>Consumes <code>initialize.instructions</code> + 3 tools (584 tok/turn).</td>
            </tr>
            <tr>
              <td><strong>Claude Desktop / claude.ai</strong></td>
              <td><CheckCell status="yes" /></td>
              <td><CheckCell status="planned" /></td>
              <td><CheckCell status="yes" /></td>
              <td>Full Markdown + <code>structuredContent</code> + MCP Tasks support.</td>
            </tr>
            <tr>
              <td><strong>Cursor</strong></td>
              <td><CheckCell status="yes" /></td>
              <td><CheckCell status="planned" /></td>
              <td><CheckCell status="planned" /></td>
              <td>Works over stdio &amp; Streamable HTTP; zero Resource dependency.</td>
            </tr>
            <tr>
              <td><strong>OpenAI Agents SDK / Codex</strong></td>
              <td><CheckCell status="yes" /></td>
              <td><CheckCell status="planned" /></td>
              <td><CheckCell status="planned" /></td>
              <td>Verified with GPT models via standard MCP tool transport.</td>
            </tr>
            <tr>
              <td><strong>Notion AI / Workspace Connectors</strong></td>
              <td><CheckCell status="pilot" /></td>
              <td><CheckCell status="pilot" /></td>
              <td><CheckCell status="pilot" /></td>
              <td>Step 1 internal pilot for Notion Wiki, CRM &amp; Roadmap Gardeners.</td>
            </tr>
          </tbody>
        </table>
      </div>

      <h2 id="devtools-sdks">Developer tools &amp; SDKs</h2>
      <div className="table-wrap">
        <table className="mcp-table">
          <thead>
            <tr>
              <th>Tool / SDK</th>
              <th>Language</th>
              <th>Layer 2 Bridge</th>
              <th>Layer 1 Native</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td><strong><code>@icp/sdk</code></strong> (built on <code>@modelcontextprotocol/sdk</code>)</td>
              <td>TypeScript</td>
              <td><CheckCell status="yes" /></td>
              <td><CheckCell status="yes" /></td>
              <td>Reference server + auto-negotiating <code>IntentClient</code> (passing tests).</td>
            </tr>
            <tr>
              <td><strong>MCP Inspector</strong></td>
              <td>TypeScript</td>
              <td><CheckCell status="yes" /></td>
              <td><CheckCell status="planned" /></td>
              <td>Inspects all 3 bridge tools + <code>structuredContent</code> out of the box.</td>
            </tr>
            <tr>
              <td><strong>Python <code>mcp-ext-intents</code></strong></td>
              <td>Python</td>
              <td><CheckCell status="planned" /></td>
              <td><CheckCell status="planned" /></td>
              <td>Target 2nd independent implementation for Beta → Stable (SEP-3392).</td>
            </tr>
          </tbody>
        </table>
      </div>

      <h2 id="known-implementations">Reference implementations registry</h2>
      <p>
        Tracked publicly in <code>ext-intents/implementations.md</code> per Step 6 of the MCP{" "}
        <strong>Creating Extensions</strong> process:
      </p>
      <div className="table-wrap">
        <table className="mcp-table">
          <thead>
            <tr>
              <th>Package</th>
              <th>Role</th>
              <th>Base Dependency</th>
              <th>Verification</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td><code>@icp/spec</code></td>
              <td>Zod v4 wire schemas &amp; JSON Schema generator</td>
              <td><code>zod ^4.0.0</code></td>
              <td><span className="stage-badge badge-pass">Exported Draft 2020-12</span></td>
            </tr>
            <tr>
              <td><code>@icp/sdk</code></td>
              <td><code>IntentRuntime</code>, dual-layer <code>IntentMcpServer</code>, <code>IntentClient</code></td>
              <td><code>@modelcontextprotocol/sdk ^1.32.2</code></td>
              <td><span className="stage-badge badge-pass">4/4 protocol tests</span></td>
            </tr>
            <tr>
              <td><code>@icp/garden-wiki</code></td>
              <td>Reference Notion-like Company Wiki Authority + 10-tool CRUD baseline</td>
              <td><code>@icp/sdk</code></td>
              <td><span className="stage-badge badge-pass">6/6 wiki tests</span></td>
            </tr>
            <tr>
              <td><code>@icp/evals</code></td>
              <td>7-scenario A/B harness (offline deterministic + live Anthropic/OpenAI)</td>
              <td><code>@icp/garden-wiki</code></td>
              <td><span className="stage-badge badge-pass">7/7 scenarios (18/18 checks)</span></td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
};
