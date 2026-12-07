import React, { useState } from "react";
import { PRIMITIVE_SPECS } from "../data/schemaData";
import { Callout } from "./Callout";
import { CodeTabs } from "./CodeTabs";

export const SpecReference: React.FC = () => {
  const [selectedPrimitive, setSelectedPrimitive] = useState<string>("context");
  const [schemaView, setSchemaView] = useState<"table" | "ts" | "json">("table");

  const activeSpec =
    PRIMITIVE_SPECS.find((p) => p.id === selectedPrimitive) ?? PRIMITIVE_SPECS[0];

  return (
    <div className="prose">
      <Callout variant="warning" title="Experimental Specification (RFC 2119)">
        This normative contract lives in <code>specification/experimental/intents/intents.mdx</code> per{" "}
        <strong>SEP-3392</strong>. Key words <strong>MUST</strong>, <strong>SHOULD</strong>, and{" "}
        <strong>MAY</strong> follow RFC 2119. Implementers should pin to version <code>0.2</code>.
      </Callout>

      <h2 id="extension-id" className="no-border">
        Extension identifier &amp; versioning
      </h2>
      <p>
        Per SEP-2133, extensions use reverse-domain identifiers <code>{`{vendor-prefix}/{extension-name}`}</code>.
        During Experimental prototyping, this extension uses <code>org.mcpintents/intents</code>; upon acceptance of the
        Extensions Track SEP into Beta, the proposed official identifier is{" "}
        <code>io.modelcontextprotocol/intents</code> (immutable across Beta → Stable → Core per SEP-3392).
      </p>

      <div className="table-wrap">
        <table className="mcp-table">
          <thead>
            <tr>
              <th>Setting Field</th>
              <th>Type</th>
              <th>Default</th>
              <th>Normative Behavior</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td><code>version</code></td>
              <td><code>string</code></td>
              <td><code>"0.2"</code></td>
              <td>Peers receiving an unknown version MUST NOT enable native Layer 1 methods and SHOULD fall back to Layer 2.</td>
            </tr>
            <tr>
              <td><code>toolBridge</code></td>
              <td><code>boolean</code></td>
              <td><code>true</code></td>
              <td>When <code>true</code>, server MUST expose the 3 standard MCP bridge tools backed by the identical runtime.</td>
            </tr>
            <tr>
              <td><code>maxNegotiationRounds</code></td>
              <td><code>integer (1..10)</code></td>
              <td><code>3</code></td>
              <td>Hard round ceiling. Exceeding this on <code>revise</code> MUST deterministically settle to <code>rejected</code>.</td>
            </tr>
          </tbody>
        </table>
      </div>

      <h2 id="capability-negotiation">Capability negotiation</h2>
      <p>
        MCP Intents supports both <strong>MCP 2026-07-28</strong> (stateless <code>server/discover</code> +{" "}
        <code>_meta["io.modelcontextprotocol/clientCapabilities"]</code>) and <strong>MCP 2025-11-25</strong>{" "}
        (initialization-based <code>initialize</code> handshake used in <code>@modelcontextprotocol/sdk</code> v1.x
        today). Per SEP-3392, extensions are always disabled by default and require explicit developer opt-in.
      </p>

      <CodeTabs
        tabs={[
          {
            label: "MCP 2026-07-28 (server/discover + _meta)",
            language: "json",
            code: `// Server discovery response (server/discover)
{
  "jsonrpc": "2.0",
  "id": 1,
  "result": {
    "resultType": "complete",
    "supportedVersions": ["2026-07-28"],
    "capabilities": {
      "tools": {},
      "extensions": {
        "org.mcpintents/intents": {
          "version": "0.2",
          "toolBridge": true,
          "maxNegotiationRounds": 3
        }
      }
    }
  }
}

// Client request metadata (_meta)
{
  "_meta": {
    "io.modelcontextprotocol/protocolVersion": "2026-07-28",
    "io.modelcontextprotocol/clientCapabilities": {
      "extensions": {
        "org.mcpintents/intents": { "version": "0.2" }
      }
    }
  }
}`,
          },
          {
            label: "MCP 2025-11-25 (initialize handshake)",
            language: "json",
            code: `// Server initialize result
{
  "jsonrpc": "2.0",
  "id": 1,
  "result": {
    "protocolVersion": "2025-11-25",
    "capabilities": {
      "tools": {},
      "extensions": {
        "org.mcpintents/intents": {
          "version": "0.2",
          "toolBridge": true,
          "maxNegotiationRounds": 3
        }
      }
    },
    "instructions": "You are interacting with the Authority (Gardener)... Workflow: 1. request_context -> 2. propose_intent -> 3. respond_to_intent."
  }
}`,
          },
        ]}
      />

      <h2 id="three-enums">The 3 protocol enums</h2>
      <p>
        Removing v0.1&apos;s 6 non-essential enums cut Layer 2 tool-schema token overhead by <strong>45%</strong> (
        <code>1,063 → 584</code> tokens/turn). Only three enums exist across the entire wire protocol:
      </p>

      <div className="card-grid-3">
        <div className="mcp-card">
          <div className="mcp-card-title">
            <code>PolicySeverity</code>
          </div>
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 8 }}>
            <span className="stage-badge badge-hard">hard</span>
            <span className="stage-badge stage-experimental">soft</span>
          </div>
          <p className="mcp-card-desc" style={{ marginTop: 8 }}>
            <code>hard</code> = invariant gate (blocks commit); <code>soft</code> = Authority may normalize via{" "}
            <code>adapted</code>.
          </p>
        </div>

        <div className="mcp-card">
          <div className="mcp-card-title">
            <code>IntentOutcome</code>
          </div>
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 8 }}>
            <span className="stage-badge badge-pass">accepted</span>
            <span className="stage-badge stage-beta">adapted</span>
            <span className="stage-badge stage-experimental">negotiating</span>
            <span className="stage-badge badge-fail">rejected</span>
          </div>
          <p className="mcp-card-desc" style={{ marginTop: 8 }}>
            4 irreducible outcomes; async deferral delegates cleanly to <code>MCP Tasks</code>.
          </p>
        </div>

        <div className="mcp-card">
          <div className="mcp-card-title">
            <code>RespondAction</code>
          </div>
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 8 }}>
            <span className="stage-badge badge-pass">accept_counter</span>
            <span className="stage-badge badge-neutral">revise</span>
            <span className="stage-badge badge-fail">cancel</span>
          </div>
          <p className="mcp-card-desc" style={{ marginTop: 8 }}>
            Atomic counter-proposal acceptance, revision with new evidence, or deterministic cancel.
          </p>
        </div>
      </div>

      <h2 id="schema-explorer">Interactive schema explorer</h2>
      <p>
        Inspect exact field requirements, TypeScript interfaces, and machine-generated Draft 2020-12 JSON Schema exported
        directly from <code>@icp/spec</code> (<code>specification/experimental/intents/schema/mcp-intents-v0.2.schema.json</code>).
      </p>

      <div className="walkthrough-panel">
        <div className="walkthrough-toolbar">
          <div className="segmented-bar" role="tablist" aria-label="Select primitive">
            {PRIMITIVE_SPECS.map((spec) => (
              <button
                key={spec.id}
                type="button"
                role="tab"
                aria-selected={selectedPrimitive === spec.id}
                className={`segmented-btn ${selectedPrimitive === spec.id ? "active" : ""}`}
                onClick={() => setSelectedPrimitive(spec.id)}
              >
                {spec.label}
              </button>
            ))}
          </div>

          <div className="segmented-bar" role="tablist" aria-label="Schema format">
            <button
              type="button"
              className={`segmented-btn ${schemaView === "table" ? "active" : ""}`}
              onClick={() => setSchemaView("table")}
            >
              Fields
            </button>
            <button
              type="button"
              className={`segmented-btn ${schemaView === "ts" ? "active" : ""}`}
              onClick={() => setSchemaView("ts")}
            >
              TypeScript
            </button>
            <button
              type="button"
              className={`segmented-btn ${schemaView === "json" ? "active" : ""}`}
              onClick={() => setSchemaView("json")}
            >
              JSON Schema
            </button>
          </div>
        </div>

        <div className="walkthrough-body">
          <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", marginBottom: 10 }}>
            <span className="stage-badge badge-neutral">Layer 1: {activeSpec.nativeMethod}</span>
            <span className="stage-badge stage-beta">Layer 2: {activeSpec.bridgeTool}</span>
          </div>
          <p style={{ marginBottom: 14, fontSize: 14 }}>{activeSpec.summary}</p>

          {schemaView === "table" && (
            <div className="table-wrap" style={{ margin: 0 }}>
              <table className="mcp-table">
                <thead>
                  <tr>
                    <th>Field</th>
                    <th>Type</th>
                    <th>Required</th>
                    <th>Description</th>
                  </tr>
                </thead>
                <tbody>
                  {activeSpec.requestFields.map((f) => (
                    <tr key={f.name}>
                      <td><code>{f.name}</code></td>
                      <td><code>{f.type}</code></td>
                      <td>
                        {f.required ? (
                          <span className="stage-badge badge-hard">Required</span>
                        ) : (
                          <span className="stage-badge badge-neutral">Optional</span>
                        )}
                      </td>
                      <td>{f.description}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {schemaView === "ts" && (
            <CodeTabs title={`${activeSpec.label}.d.ts`} language="ts" code={activeSpec.tsType} />
          )}

          {schemaView === "json" && (
            <CodeTabs
              title={`mcp-intents-v0.2.schema.json#/$defs/${activeSpec.id}`}
              language="json"
              code={activeSpec.jsonSchema}
            />
          )}
        </div>
      </div>

      <h2 id="lifecycle-state-machine">4-outcome lifecycle state machine</h2>
      <p>
        Only <code>accepted</code> and <code>adapted</code> commit mutations (and emit an immutable <code>receipt</code>
        ). <code>negotiating</code> leaves canonical state untouched and bounds follow-up rounds by{" "}
        <code>maxNegotiationRounds</code>.
      </p>

      <div className="diagram-frame">
        <svg viewBox="0 0 740 205" width="100%" style={{ display: "block", maxHeight: 205 }} role="img" aria-label="4-outcome Intent Lifecycle State Machine">
          <defs>
            <marker id="st-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
              <path d="M 0 1 L 10 5 L 0 9 z" fill="currentColor" opacity="0.55" />
            </marker>
          </defs>

          {/* Evaluating node */}
          <rect x="20" y="76" width="150" height="52" rx="10" fill="var(--bg-elevated)" stroke="var(--fg)" strokeWidth="1.5" />
          <text x="95" y="99" textAnchor="middle" fontSize="12" fontWeight="700" fill="var(--fg)">evaluating</text>
          <text x="95" y="116" textAnchor="middle" fontSize="10" fontFamily="var(--font-mono)" fill="var(--fg-muted)">intents/propose</text>

          {/* Negotiating node */}
          <rect x="275" y="128" width="170" height="56" rx="10" fill="var(--amber-bg)" stroke="var(--amber-border)" strokeWidth="1.4" />
          <text x="360" y="151" textAnchor="middle" fontSize="12" fontWeight="700" fill="var(--amber)">negotiating</text>
          <text x="360" y="168" textAnchor="middle" fontSize="10" fontFamily="var(--font-mono)" fill="var(--fg-secondary)">round &lt;= maxRounds</text>

          {/* Terminal outcomes */}
          <rect x="540" y="16" width="180" height="44" rx="10" fill="var(--emerald-bg)" stroke="var(--emerald-border)" strokeWidth="1.4" />
          <text x="630" y="36" textAnchor="middle" fontSize="12" fontWeight="700" fill="var(--emerald)">accepted</text>
          <text x="630" y="51" textAnchor="middle" fontSize="10" fill="var(--fg-muted)">Committed + receipt</text>

          <rect x="540" y="78" width="180" height="44" rx="10" fill="var(--blue-bg)" stroke="var(--blue-border)" strokeWidth="1.4" />
          <text x="630" y="98" textAnchor="middle" fontSize="12" fontWeight="700" fill="var(--blue)">adapted</text>
          <text x="630" y="113" textAnchor="middle" fontSize="10" fill="var(--fg-muted)">Normalized + adaptations[]</text>

          <rect x="540" y="142" width="180" height="44" rx="10" fill="var(--rose-bg)" stroke="var(--rose-border)" strokeWidth="1.4" />
          <text x="630" y="162" textAnchor="middle" fontSize="12" fontWeight="700" fill="var(--rose)">rejected</text>
          <text x="630" y="177" textAnchor="middle" fontSize="10" fill="var(--fg-muted)">Uncommitted + guidance</text>

          {/* Transitions */}
          <path d="M 170 88 C 280 42, 420 38, 536 38" fill="none" stroke="var(--emerald)" strokeWidth="1.4" markerEnd="url(#st-arrow)" />
          <text x="345" y="36" textAnchor="middle" fontSize="10" fill="var(--fg-muted)">compliant &amp; unambiguous</text>

          <path d="M 170 100 L 536 100" fill="none" stroke="var(--blue)" strokeWidth="1.4" markerEnd="url(#st-arrow)" />
          <text x="345" y="92" textAnchor="middle" fontSize="10" fill="var(--fg-muted)">soft policy normalized (1 turn)</text>

          <path d="M 170 116 C 212 145, 240 156, 272 156" fill="none" stroke="var(--amber)" strokeWidth="1.4" markerEnd="url(#st-arrow)" />
          <text x="216" y="156" textAnchor="middle" fontSize="9.5" fill="var(--fg-muted)">conflict / gate</text>

          {/* Negotiating -> adapted / rejected */}
          <path d="M 445 144 C 482 132, 505 114, 536 106" fill="none" stroke="var(--blue)" strokeWidth="1.3" markerEnd="url(#st-arrow)" />
          <text x="488" y="116" textAnchor="middle" fontSize="9.5" fontFamily="var(--font-mono)" fill="var(--fg-muted)">accept_counter</text>

          <path d="M 445 166 L 536 166" fill="none" stroke="var(--rose)" strokeWidth="1.3" markerEnd="url(#st-arrow)" />
          <text x="490" y="180" textAnchor="middle" fontSize="9.5" fontFamily="var(--font-mono)" fill="var(--fg-muted)">cancel / cap</text>

          {/* Revise loop */}
          <path d="M 320 128 C 295 110, 225 110, 172 110" fill="none" stroke="var(--fg)" strokeOpacity="0.45" strokeWidth="1.2" strokeDasharray="3 3" markerEnd="url(#st-arrow)" />
          <text x="245" y="122" textAnchor="middle" fontSize="9.5" fontFamily="var(--font-mono)" fill="var(--fg-muted)">revise</text>
        </svg>
      </div>

      <h2 id="concurrency-security">Concurrency, error handling &amp; security</h2>
      <div className="table-wrap">
        <table className="mcp-table">
          <thead>
            <tr>
              <th>Guarantee</th>
              <th>Normative Rule</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td><strong>Optimistic Concurrency</strong></td>
              <td>
                When <code>basedOnRevision !== currentRevision</code>, Authorities MUST evaluate whether concurrent
                changes contradict the proposal and MUST NOT silently clobber conflicting state.
              </td>
            </tr>
            <tr>
              <td><strong>Idempotency</strong></td>
              <td>
                Repeating <code>intents/propose</code> with the same <code>idempotencyKey</code> MUST return the
                original <code>IntentResolution</code> without re-running mutations.
              </td>
            </tr>
            <tr>
              <td><strong>Error Separation</strong></td>
              <td>
                Domain outcomes (<code>negotiating</code>, <code>rejected</code>) return normal JSON-RPC results (
                <code>isError: false</code> in Layer 2). JSON-RPC <code>-32602</code> is reserved for schema errors,
                unknown <code>intentId</code>, or responses targeting already-terminal intents.
              </td>
            </tr>
            <tr>
              <td><strong>Zero Spoofable Identity</strong></td>
              <td>
                No <code>actor</code> or <code>agentId</code> exists in wire params. Servers extract verified identity
                strictly from transport OAuth 2.1 / <code>ext-auth</code> (<code>extra.authInfo</code>).
              </td>
            </tr>
            <tr>
              <td><strong>Prompt Injection Defense</strong></td>
              <td>
                Hard policies (<code>severity: "hard"</code>) SHOULD be enforced with deterministic code guards (enum
                validation, evidence provenance checks, revision checks, read ACLs) rather than prompt instructions
                alone.
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
};
