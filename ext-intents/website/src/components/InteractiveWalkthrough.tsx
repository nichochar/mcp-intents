import React, { useState } from "react";
import { ChevronLeft, ChevronRight, ShieldAlert, ShieldCheck } from "lucide-react";
import { WALKTHROUGH_SCENARIOS } from "../data/docsData";
import { Callout } from "./Callout";
import { CodeTabs } from "./CodeTabs";

export const InteractiveWalkthrough: React.FC = () => {
  const [scenarioIdx, setScenarioIdx] = useState(0);
  const [stepIdx, setStepIdx] = useState(0);
  const [layer, setLayer] = useState<"native" | "bridge">("native");

  const scenario = WALKTHROUGH_SCENARIOS[scenarioIdx];
  const step = scenario.steps[Math.min(stepIdx, scenario.steps.length - 1)];

  const handleScenarioChange = (idx: number) => {
    setScenarioIdx(idx);
    setStepIdx(0);
  };

  const requestJson = JSON.stringify(
    layer === "native" ? step.nativeRequest : step.bridgeRequest,
    null,
    2,
  );
  const responseJson = JSON.stringify(
    layer === "native" ? step.nativeResponse : step.bridgeResponse,
    null,
    2,
  );

  const outcomeBadgeClass =
    step.outcomeBadge === "accepted"
      ? "badge-pass"
      : step.outcomeBadge === "adapted"
        ? "stage-beta"
        : step.outcomeBadge === "negotiating"
          ? "stage-experimental"
          : step.outcomeBadge === "rejected"
            ? "badge-fail"
            : "badge-neutral";

  return (
    <div className="prose">
      <h2 id="interactive-simulator" className="no-border">
        Live Notion &amp; CRM protocol simulator
      </h2>
      <p>
        Explore real wire exchanges from our reference Notion-like company workspace (<code>@icp/garden-wiki</code>).
        Select any scenario below and toggle between <strong>Layer 1 (Native Extension)</strong> and{" "}
        <strong>Layer 2 (Day-1 3-Tool Bridge)</strong> to see how identical runtime governance operates over both
        transports.
      </p>

      <div className="card-grid-3" style={{ marginBottom: 16 }}>
        {WALKTHROUGH_SCENARIOS.map((sc, idx) => (
          <button
            key={sc.id}
            type="button"
            className="mcp-card clickable"
            onClick={() => handleScenarioChange(idx)}
            style={{
              borderColor: idx === scenarioIdx ? "var(--fg)" : undefined,
              background: idx === scenarioIdx ? "var(--bg-subtle)" : undefined,
            }}
          >
            <div className="mcp-card-title" style={{ justifyContent: "space-between" }}>
              <span style={{ fontSize: 13.5 }}>{sc.name}</span>
            </div>
            <div style={{ marginBottom: 6 }}>
              <span className="stage-badge badge-neutral">{sc.badge}</span>
            </div>
            <p className="mcp-card-desc" style={{ fontSize: 12.5 }}>
              {sc.subtitle}
            </p>
          </button>
        ))}
      </div>

      <div className="walkthrough-panel">
        <div className="walkthrough-toolbar">
          <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
            <span style={{ fontSize: 13, fontWeight: 600, color: "var(--fg)" }}>
              Caller: {step.callerLabel}
            </span>
            {step.outcomeBadge && (
              <span className={`stage-badge ${outcomeBadgeClass}`}>
                {step.outcomeBadge === "read" ? "CONTEXT READ" : step.outcomeBadge.toUpperCase()}
              </span>
            )}
          </div>

          <div className="segmented-bar" role="tablist" aria-label="Wire layer toggle">
            <button
              type="button"
              role="tab"
              aria-selected={layer === "native"}
              className={`segmented-btn ${layer === "native" ? "active" : ""}`}
              onClick={() => setLayer("native")}
            >
              Layer 1: Native (intents/*)
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={layer === "bridge"}
              className={`segmented-btn ${layer === "bridge" ? "active" : ""}`}
              onClick={() => setLayer("bridge")}
            >
              Layer 2: Day-1 3-Tool Bridge
            </button>
          </div>
        </div>

        <div className="walkthrough-body">
          <div className="step-pills">
            {scenario.steps.map((s, idx) => (
              <button
                key={s.title}
                type="button"
                className={`step-pill ${idx === stepIdx ? "active" : ""}`}
                onClick={() => setStepIdx(idx)}
              >
                {s.title}
              </button>
            ))}
          </div>

          <p style={{ fontSize: 14, marginBottom: 14 }}>{step.summary}</p>

          <div className="card-grid-2" style={{ margin: "12px 0" }}>
            <CodeTabs
              title={
                layer === "native"
                  ? `Request · ${step.primitive === "context" ? "intents/context" : step.primitive === "propose" ? "intents/propose" : "intents/respond"}`
                  : `Request · tools/call (${step.primitive === "context" ? "request_context" : step.primitive === "propose" ? "propose_intent" : "respond_to_intent"})`
              }
              language="json"
              code={requestJson}
            />
            <CodeTabs
              title={
                layer === "native"
                  ? "Response · Native Result"
                  : "Response · content + structuredContent"
              }
              language="json"
              code={responseJson}
            />
          </div>

          <div className="state-grid">
            <div className="state-box">
              <div className="state-box-label">
                Workspace State After Step ({step.workspaceState.revision})
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                {step.workspaceState.entities.map((ent) => (
                  <div
                    key={ent.name}
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      gap: 8,
                      fontSize: 12.5,
                      padding: "4px 6px",
                      borderRadius: 6,
                      background: ent.changed ? "var(--emerald-bg)" : "transparent",
                    }}
                  >
                    <code style={{ fontSize: 11.5 }}>{ent.name}</code>
                    <span
                      style={{
                        fontWeight: ent.changed ? 600 : 400,
                        color: ent.changed ? "var(--emerald)" : "var(--fg-secondary)",
                        textAlign: "right",
                      }}
                    >
                      {ent.value}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="state-box">
              <div className="state-box-label">Policies Enforced &amp; Audit Receipt</div>
              <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                {step.workspaceState.policiesTriggered.map((pol) => (
                  <div key={pol} style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12.5 }}>
                    {pol.includes("HARD BLOCK") ? (
                      <ShieldAlert size={14} style={{ color: "var(--amber)", flexShrink: 0 }} />
                    ) : (
                      <ShieldCheck size={14} style={{ color: "var(--emerald)", flexShrink: 0 }} />
                    )}
                    <span>{pol}</span>
                  </div>
                ))}
                {step.workspaceState.receiptId && (
                  <div style={{ marginTop: 4 }}>
                    <span className="stage-badge badge-pass">
                      Receipt committed: {step.workspaceState.receiptId}
                    </span>
                  </div>
                )}
              </div>
            </div>
          </div>

          {scenario.steps.length > 1 && (
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                marginTop: 16,
                paddingTop: 12,
                borderTop: "1px solid var(--border)",
              }}
            >
              <button
                type="button"
                className="copy-page-btn"
                disabled={stepIdx === 0}
                style={{ opacity: stepIdx === 0 ? 0.45 : 1 }}
                onClick={() => setStepIdx((i) => Math.max(0, i - 1))}
              >
                <ChevronLeft size={14} /> Previous step
              </button>
              <button
                type="button"
                className="copy-page-btn"
                disabled={stepIdx === scenario.steps.length - 1}
                style={{ opacity: stepIdx === scenario.steps.length - 1 ? 0.45 : 1 }}
                onClick={() => setStepIdx((i) => Math.min(scenario.steps.length - 1, i + 1))}
              >
                Next step <ChevronRight size={14} />
              </button>
            </div>
          )}
        </div>
      </div>

      <h2 id="layer-comparison">Layer 1 vs. Layer 2 parity</h2>
      <p>
        Notice that flipping the toggle above changes <em>only</em> the outer JSON-RPC envelope. Both layers invoke the
        exact same <code>IntentRuntime</code>, validate with the exact same Zod / JSON Schema definitions, read caller
        identity from the same OAuth <code>extra.authInfo</code>, and emit byte-identical{" "}
        <code>structuredContent</code>.
      </p>

      <h2 id="mcp-tasks-composition">Async human approvals via MCP Tasks</h2>
      <p>
        When a workspace policy requires out-of-band human signoff (e.g. VP Finance approving an archival of a Billing
        handbook), the Authority delegates async execution directly to official{" "}
        <strong>MCP Tasks</strong> (<code>io.modelcontextprotocol/tasks</code>) instead of inventing a duplicate polling
        API:
      </p>

      <CodeTabs
        tabs={[
          {
            label: "1. Submit propose_intent with MCP Task handle",
            language: "json",
            code: `{
  "jsonrpc": "2.0",
  "id": 40,
  "method": "tools/call",
  "params": {
    "name": "propose_intent",
    "arguments": {
      "goal": "Archive deprecated Billing v1 handbook and redirect to Billing v2",
      "rationale": "100% customer migration completed (FIN-2026-88)",
      "basedOnRevision": "v12"
    },
    "task": { "ttl": 86400000 }
  }
}

// Immediate Task response (input_required):
{
  "result": {
    "task": {
      "taskId": "task_9d4e2a1b",
      "status": "input_required",
      "statusMessage": "Waiting for VP Finance signoff (pol-handbook-archive)"
    }
  }
}`,
          },
          {
            label: "2. Retrieve final IntentResolution via tasks/result",
            language: "json",
            code: `{
  "jsonrpc": "2.0",
  "id": 41,
  "method": "tasks/result",
  "params": { "taskId": "task_9d4e2a1b" }
}

// Completed result returns a standard IntentResolution:
{
  "result": {
    "structuredContent": {
      "intentId": "int_0014_c7a209",
      "outcome": "accepted",
      "revision": "v13",
      "summary": "Approved by VP Finance; archived Billing v1 handbook.",
      "receipt": {
        "intentId": "int_0014_c7a209",
        "revision": "v13",
        "policiesChecked": ["pol-handbook-archive", "pol-human-approval"]
      }
    }
  }
}`,
          },
        ]}
      />

      <Callout variant="tip" title="Zero Duplicate State Machines">
        MCP Intents owns synchronous semantic evaluation and bounded negotiation; MCP Tasks owns durable handles,
        polling, and mid-flight human approvals. Both extensions compose cleanly under SEP-2133.
      </Callout>
    </div>
  );
};
