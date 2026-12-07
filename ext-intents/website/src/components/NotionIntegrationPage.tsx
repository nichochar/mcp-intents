import React from "react";
import { BookOpen, Database, GitPullRequest, ShieldCheck } from "lucide-react";
import { Callout } from "./Callout";
import { CodeTabs } from "./CodeTabs";

export const NotionIntegrationPage: React.FC = () => {
  return (
    <div className="prose">
      <Callout variant="tip" title="Built for Real Enterprise Workspaces">
        MCP Intents is designed so a team at <strong>Notion</strong> (or any enterprise workspace) can deploy governed
        domain Authorities on <strong>Day 1</strong> across Claude, Cursor, ChatGPT/OpenAI, and Notion AI—without
        waiting for custom client patches.
      </Callout>

      <h2 id="why-notion" className="no-border">
        Why Notion workspaces are the quintessential Authority boundary
      </h2>
      <p>
        A modern Notion workspace is no longer edited by one human at a time. Personal assistants, coding agents, CRM
        sync jobs, meeting-notes summarizers, and CI release bots all read and write the same linked{" "}
        <strong>Pages</strong>, <strong>Accounts Databases</strong>, <strong>Roadmap Databases</strong>, and{" "}
        <strong>Architecture Decision Records</strong>.
      </p>
      <p>
        Exposing raw Notion block/page/database write tools directly to every calling agent causes four recurring
        production headaches:
      </p>
      <ul>
        <li>
          <strong>Duplicate page sprawl</strong> when fast models skip search and call <code>create_page</code> for
          an existing customer account.
        </li>
        <li>
          <strong>Typed property corruption &amp; DB/page drift</strong> when a CRM bot updates a database row without
          syncing the canonical narrative page, or writes <code>"Ent 2"</code> into a select column.
        </li>
        <li>
          <strong>Lost institutional memory</strong> when a coding assistant replaces an ADR with a shorter summary and
          erases historical security rationale.
        </li>
        <li>
          <strong>Read-side token burn</strong> when assistants burn 8+ blind search &amp; fetch tool calls pulling
          entire raw pages instead of receiving a policy-aware briefing in 1 call.
        </li>
      </ul>

      <h2 id="sdk-quickstart">TypeScript SDK quickstart</h2>
      <p>
        <code>@icp/sdk</code> builds directly on the official <code>@modelcontextprotocol/sdk</code>. Wrapping a Notion
        workspace domain in <code>createIntentMcpServer</code> automatically registers both native{" "}
        <code>org.mcpintents/intents</code> JSON-RPC handlers and the Day-1 3-tool bridge over one{" "}
        <code>IntentRuntime</code>.
      </p>

      <CodeTabs
        tabs={[
          {
            label: "server.ts (Authority / Gardener)",
            language: "ts",
            code: `import { createIntentMcpServer, type IntentHandler } from "@icp/sdk";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";

const notionGardenerHandler: IntentHandler = {
  getConfig: () => ({
    scopeId: "acme-notion-workspace",
    name: "Acme Notion Workspace Gardener",
    description: "Canonical Accounts DB, Roadmap DB, ADRs & Handbooks",
    revision: store.getRevision(),
    domains: [
      { id: "accounts-db", name: "Accounts DB", description: "Canonical ARR & tier records" },
      { id: "roadmap-db", name: "Roadmap DB", description: "Launch dates & QA signoff gates" },
      { id: "adrs", name: "ADRs", description: "Append-only engineering decision rationale" },
    ],
    policies: [
      { id: "pol-canonical-pages", title: "One Page Per Account", severity: "soft", description: "Merge into canonical account page." },
      { id: "pol-arr-evidence", title: "ARR Evidence Gate", severity: "hard", description: "Require signed order-form evidence for ARR updates." },
      { id: "pol-release-gate", title: "QA Signoff Gate", severity: "hard", description: "Block status='shipped' without QA/Security signoff." },
    ],
    maxNegotiationRounds: 3,
  }),

  async gatherContext(req, auth) {
    // Enforce Notion page/DB read ACLs using verified OAuth auth?.subject
    return curateNotionBriefing(req, auth);
  },

  async evaluateProposal(ctx) {
    // 1. Check optimistic concurrency (ctx.isStale)
    // 2. Enforce deterministic hard policies (ARR evidence, QA signoff, select enums)
    // 3. Commit atomically to Notion DB + canonical page, returning accepted | adapted | negotiating | rejected
    return evaluateAndCommitNotionIntent(ctx);
  },

  async evaluateResponse(ctx) {
    // Apply accept_counter atomically or re-evaluate revised evidence
    return continueNotionNegotiation(ctx);
  },
};

const server = createIntentMcpServer({
  name: "notion-workspace-gardener",
  version: "0.2.0",
  handler: notionGardenerHandler,
});

await server.connect(new StdioServerTransport());`,
          },
          {
            label: "client.ts (Auto-Negotiating IntentClient)",
            language: "ts",
            code: `import { IntentClient } from "@icp/sdk";

// Automatically negotiates Layer 1 (org.mcpintents/intents) when supported,
// or falls back seamlessly to Layer 2 (3-tool Standard MCP bridge).
const client = await IntentClient.connect(transport);
console.log("Negotiated mode:", client.mode); // "extension" | "bridge"

// 1. Gather curated context + concurrency revision
const briefing = await client.requestContext({
  intent: "Prepare Acme Corp Q4 renewal & check SAML SSO readiness",
  domains: ["accounts-db", "roadmap-db"],
  entityHints: ["Acme Corp", "rm-sso"],
});

// 2. Propose semantic change with verifiable evidence
const res = await client.proposeIntent({
  goal: "Update Acme Corp ARR to $125,000 and tier to enterprise_v2",
  rationale: "Signed multi-year expansion closed in Salesforce",
  basedOnRevision: briefing.revision,
  evidence: [{ source: "Signed Order Form OF-2026-418" }],
  idempotencyKey: "crm-renewal-OF-2026-418",
});

// 3. Handle negotiation cleanly if needed
if (res.outcome === "negotiating" && res.negotiation?.counterProposal) {
  const finalRes = await client.respondToIntent({
    intentId: res.intentId,
    action: "accept_counter",
  });
  console.log(finalRes.outcome, finalRes.receipt);
}`,
          },
        ]}
      />

      <h2 id="notion-archetypes">4 ready-to-ship Notion Gardener archetypes</h2>
      <div className="card-grid-2">
        <div className="mcp-card">
          <div className="mcp-card-title">
            <Database size={15} /> Accounts &amp; CRM Sync Gardener
          </div>
          <p className="mcp-card-desc">
            Maps CRM renewal webhooks and sales assistants behind one Authority. Enforces <code>pol-arr-evidence</code>
            , normalizes select-column enums via <code>adapted</code>, and updates Accounts DB rows + canonical account
            pages atomically.
          </p>
        </div>
        <div className="mcp-card">
          <div className="mcp-card-title">
            <ShieldCheck size={15} /> Roadmap &amp; Release Gate Gardener
          </div>
          <p className="mcp-card-desc">
            Guards launch status transitions from PM assistants and CI bots. Returns <code>negotiating</code> +{" "}
            <code>counterProposal</code> (<code>qa_review</code>) until verifiable QA/Security attestation is attached.
          </p>
        </div>
        <div className="mcp-card">
          <div className="mcp-card-title">
            <GitPullRequest size={15} /> Engineering ADR Steward
          </div>
          <p className="mcp-card-desc">
            Protects Architecture Decision Records from destructive overwrites by coding agents—preserving historical
            security rationale via structured append-only addenda.
          </p>
        </div>
        <div className="mcp-card">
          <div className="mcp-card-title">
            <BookOpen size={15} /> Executive Knowledge Curator
          </div>
          <p className="mcp-card-desc">
            Serves single-call <code>request_context</code> briefings across databases, handbooks, and ADRs—surfacing
            open cross-team conflicts upfront while cutting caller token burn by up to <strong>75%</strong>.
          </p>
        </div>
      </div>

      <h2 id="host-config">Connecting Day-1 MCP hosts</h2>
      <p>
        Because <code>toolBridge</code> defaults to <code>true</code>, stock MCP hosts connect immediately with zero
        client modifications. Try the reference company wiki Gardener right from this repository:
      </p>

      <CodeTabs
        tabs={[
          {
            label: "Claude Code CLI",
            language: "bash",
            code: `# Connect the MCP Intents Authority (3 lean tools + native org.mcpintents/intents)
claude mcp add notion-gardener -- pnpm --dir /path/to/icp mcp:gardener

# Optional: compare side-by-side against the 10-tool Standard MCP baseline
claude mcp add wiki-crud-baseline -- pnpm --dir /path/to/icp mcp:crud`,
          },
          {
            label: "Claude Desktop / Cursor JSON",
            language: "json",
            code: `{
  "mcpServers": {
    "notion-workspace-gardener": {
      "command": "pnpm",
      "args": ["--dir", "/path/to/icp", "mcp:gardener"]
    }
  }
}`,
          },
        ]}
      />

      <h2 id="auth-and-tasks">OAuth 2.1 identity &amp; MCP Tasks hooks</h2>
      <p>
        On remote Streamable HTTP deployments (such as Notion&apos;s production MCP servers),{" "}
        <code>IntentMcpServer</code> automatically extracts verified caller identity from the MCP SDK&apos;s{" "}
        <code>extra.authInfo</code> (populated by OAuth 2.1 or <code>ext-auth</code> Enterprise-Managed Authorization /
        Client Credentials):
      </p>
      <ul>
        <li>
          <code>auth.subject</code> &amp; <code>auth.scopes</code> scope read briefings in <code>gatherContext</code>{" "}
          to Notion workspace ACLs.
        </li>
        <li>
          Every committed <code>IntentRecord</code> and audit <code>receipt</code> records the verified principal
          (never a spoofed LLM string).
        </li>
        <li>
          High-risk mutations requiring human signoff delegate directly to <code>io.modelcontextprotocol/tasks</code>.
        </li>
      </ul>
    </div>
  );
};
