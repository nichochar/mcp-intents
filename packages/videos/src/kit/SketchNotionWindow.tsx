import React from "react";
import { FileText } from "lucide-react";
import { CrayonHighlight, SketchBar, SketchBox, SketchMark } from "./sketch.js";
import { TOKENS } from "./tokens.js";

export interface SketchWorkspaceState {
  mode:
    | "account-and-db"
    | "roadmap-and-db"
    | "adr-doc"
    | "multi-read"
    | "dual-entity"
    | "globex-append";
  revision: string;
  activePageId: string;
  duplicateSidebarPage?: string;

  // Accounts DB
  acmeArr: string;
  acmeArrFlag?: "verified" | "corrupted" | "pending";
  acmeTier: string;
  acmeTierFlag?: "valid" | "invalid" | "normalized";
  acmeSource?: string;
  acmeNotes?: string[];
  acmePageArrText?: string;

  // Roadmap DB
  ssoStatus?: string;
  ssoStatusFlag?: "valid" | "violation" | "review" | "shipped";
  ssoDate?: string;
  ssoDateFlag?: "ok" | "clobbered" | "preserved";
  ssoQaSignoff?: string;
  ssoConflictBanner?: string;

  // ADR
  adrRationaleWiped?: boolean;
  adrAddendumText?: string;

  // Multi-read
  readCount?: number;
  curatedBriefing?: boolean;

  // Globex
  globexAppendedNote?: string;
}

/**
 * Hand-drawn Notion-like Company Wiki window.
 * Keeps Notion's signature anatomy (sidebar page tree + breadcrumb + table/doc body)
 * while staying radically uncluttered and genuinely crayon/Excalidraw sketched.
 */
export const SketchNotionWindow: React.FC<{
  state: SketchWorkspaceState;
  width?: number;
  height?: number;
  highlightProgress?: number;
  seed?: number;
}> = ({ state, width = 620, height = 456, highlightProgress = 1, seed = 21 }) => {
  const pages = [
    { id: "accounts/acme-corp", label: "Acme Corp" },
    { id: "accounts/globex", label: "Globex" },
    { id: "adrs/adr-007", label: "ADR-007 Auth" },
    { id: "roadmap/rm-sso", label: "Q3 SAML SSO" },
  ];

  return (
    <SketchBox
      width={width}
      height={height}
      fill={TOKENS.surface}
      fillStyle="solid"
      stroke={TOKENS.ink}
      strokeWidth={2.3}
      roughness={1.4}
      seed={seed}
      padding="4px"
    >
      <div style={{ display: "flex", width: "100%", height: "100%", overflow: "hidden" }}>
        {/* Sketched Notion Sidebar */}
        <div
          style={{
            width: 148,
            backgroundColor: TOKENS.sidebar,
            borderRight: `2px solid ${TOKENS.ink}`,
            padding: "13px 10px",
            display: "flex",
            flexDirection: "column",
            gap: 11,
            flexShrink: 0,
          }}
        >
          {/* Window dots + LumenCloud mark */}
          <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
            <span style={{ width: 9, height: 9, borderRadius: 99, border: `1.8px solid ${TOKENS.ink}`, backgroundColor: TOKENS.redFill }} />
            <span style={{ width: 9, height: 9, borderRadius: 99, border: `1.8px solid ${TOKENS.ink}`, backgroundColor: TOKENS.amberFill }} />
            <span style={{ width: 9, height: 9, borderRadius: 99, border: `1.8px solid ${TOKENS.ink}`, backgroundColor: TOKENS.greenFill }} />
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <div
              style={{
                width: 24,
                height: 24,
                borderRadius: 6,
                backgroundColor: TOKENS.ink,
                color: TOKENS.paper,
                fontFamily: TOKENS.fontDisplay,
                fontSize: 18,
                fontWeight: 700,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              L
            </div>
            <span style={{ fontSize: 16, fontWeight: 700, color: TOKENS.ink }}>LumenCloud</span>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            {pages.map((p) => {
              const active = state.activePageId === p.id;
              return (
                <div
                  key={p.id}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 6,
                    padding: "4px 7px",
                    borderRadius: 6,
                    backgroundColor: active ? "#E8E3D6" : "transparent",
                    fontSize: 14,
                    color: active ? TOKENS.ink : TOKENS.inkMuted,
                    fontWeight: active ? 700 : 400,
                  }}
                >
                  <FileText size={13} strokeWidth={2} color={active ? TOKENS.ink : TOKENS.inkFaint} />
                  <span>{p.label}</span>
                </div>
              );
            })}

            {state.duplicateSidebarPage && (
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  padding: "5px 7px",
                  borderRadius: 6,
                  backgroundColor: TOKENS.redFill,
                  border: `2px solid ${TOKENS.red}`,
                  color: TOKENS.redText,
                  fontSize: 12.5,
                  fontWeight: 700,
                  marginTop: 2,
                }}
              >
                <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                  {state.duplicateSidebarPage}
                </span>
                <span style={{ fontSize: 10, fontFamily: TOKENS.fontMono }}>DUP!</span>
              </div>
            )}

            <div style={{ display: "flex", flexDirection: "column", gap: 9, padding: "8px 6px 0" }}>
              <SketchBar w={92} h={7} seed={101} />
              <SketchBar w={70} h={7} seed={102} />
            </div>
          </div>
        </div>

        {/* Main Notion Document / DB Pane */}
        <div style={{ flex: 1, display: "flex", flexDirection: "column", minWidth: 0 }}>
          {/* Breadcrumb bar */}
          <div
            style={{
              height: 40,
              padding: "0 18px",
              borderBottom: `1.8px dashed ${TOKENS.pencilLine}`,
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              fontSize: 14,
            }}
          >
            <span style={{ color: TOKENS.inkMuted }}>{state.activePageId}</span>
            <span
              style={{
                fontFamily: TOKENS.fontMono,
                fontSize: 12,
                fontWeight: 700,
                padding: "2px 8px",
                borderRadius: 6,
                backgroundColor: TOKENS.paperShade,
                color: TOKENS.ink,
              }}
            >
              rev: {state.revision}
            </span>
          </div>

          <div
            style={{
              flex: 1,
              padding: "18px 22px",
              display: "flex",
              flexDirection: "column",
              gap: 14,
              overflow: "hidden",
            }}
          >
            {state.mode === "account-and-db" && (
              <AccountSketchBody state={state} hp={highlightProgress} />
            )}
            {state.mode === "roadmap-and-db" && (
              <RoadmapSketchBody state={state} hp={highlightProgress} />
            )}
            {state.mode === "adr-doc" && <AdrSketchBody state={state} hp={highlightProgress} />}
            {state.mode === "multi-read" && (
              <MultiReadSketchBody state={state} hp={highlightProgress} />
            )}
            {state.mode === "dual-entity" && (
              <DualEntitySketchBody state={state} hp={highlightProgress} />
            )}
            {state.mode === "globex-append" && (
              <GlobexSketchBody state={state} hp={highlightProgress} />
            )}
          </div>
        </div>
      </div>
    </SketchBox>
  );
};

const AccountSketchBody: React.FC<{ state: SketchWorkspaceState; hp: number }> = ({ state, hp }) => {
  const arrFill =
    state.acmeArrFlag === "corrupted" ? TOKENS.redFill : TOKENS.greenFill;
  const arrText =
    state.acmeArrFlag === "corrupted" ? TOKENS.redText : TOKENS.greenText;
  const tierFill =
    state.acmeTierFlag === "invalid"
      ? TOKENS.redFill
      : state.acmeTierFlag === "normalized"
        ? TOKENS.indigoFill
        : TOKENS.paperShade;
  const tierText =
    state.acmeTierFlag === "invalid"
      ? TOKENS.redText
      : state.acmeTierFlag === "normalized"
        ? TOKENS.indigoText
        : TOKENS.ink;

  return (
    <>
      <div style={{ fontFamily: TOKENS.fontDisplay, fontSize: 30, fontWeight: 700, lineHeight: 1.05 }}>
        Acme Corp
      </div>

      {/* Simple 3-column sketched Accounts DB row */}
      <div
        style={{
          borderTop: `2px solid ${TOKENS.ink}`,
          borderBottom: `2px solid ${TOKENS.ink}`,
          padding: "12px 2px",
          display: "grid",
          gridTemplateColumns: "0.95fr 1.18fr 1.05fr",
          gap: 10,
        }}
      >
        <div>
          <div style={{ fontSize: 12, color: TOKENS.inkFaint, marginBottom: 4 }}>ARR</div>
          <CrayonHighlight color={arrFill} textColor={arrText} drawProgress={hp} style={{ fontSize: 16.5 }}>
            {state.acmeArr}
          </CrayonHighlight>
        </div>
        <div>
          <div style={{ fontSize: 12, color: TOKENS.inkFaint, marginBottom: 4 }}>Plan Tier</div>
          <CrayonHighlight color={tierFill} textColor={tierText} drawProgress={hp} style={{ fontSize: 14.5 }}>
            {state.acmeTier}
          </CrayonHighlight>
        </div>
        <div>
          <div style={{ fontSize: 12, color: TOKENS.inkFaint, marginBottom: 4 }}>Source</div>
          <div
            style={{
              fontSize: 13,
              color: state.acmeArrFlag === "corrupted" ? TOKENS.redText : TOKENS.inkMuted,
              fontWeight: state.acmeArrFlag === "corrupted" ? 700 : 400,
              whiteSpace: "nowrap",
            }}
          >
            {state.acmeSource ?? "Signed OF-2025-114"}
          </div>
        </div>
      </div>

      {/* Quiet filler bars + focal notes */}
      <div style={{ display: "flex", flexDirection: "column", gap: 9, marginTop: 2 }}>
        <SketchBar w={290} h={8} seed={201} />
        <SketchBar w={220} h={8} seed={202} />
      </div>

      {state.acmeNotes && state.acmeNotes.length > 0 && (
        <div style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: 4 }}>
          {state.acmeNotes.map((n, i) => {
            const isPending = n.toLowerCase().includes("pending");
            return (
              <div
                key={i}
                style={{
                  padding: "9px 12px",
                  borderRadius: 8,
                  backgroundColor: isPending ? TOKENS.amberFill : TOKENS.greenFill,
                  border: `1.8px solid ${isPending ? TOKENS.amber : TOKENS.green}`,
                  color: isPending ? TOKENS.amberText : TOKENS.greenText,
                  fontSize: 14,
                  lineHeight: 1.35,
                }}
              >
                {n}
              </div>
            );
          })}
        </div>
      )}
    </>
  );
};

const RoadmapSketchBody: React.FC<{ state: SketchWorkspaceState; hp: number }> = ({ state, hp }) => {
  const statusFill =
    state.ssoStatusFlag === "violation"
      ? TOKENS.redFill
      : state.ssoStatusFlag === "review"
        ? TOKENS.amberFill
        : state.ssoStatusFlag === "shipped"
          ? TOKENS.greenFill
          : TOKENS.blueFill;
  const statusText =
    state.ssoStatusFlag === "violation"
      ? TOKENS.redText
      : state.ssoStatusFlag === "review"
        ? TOKENS.amberText
        : state.ssoStatusFlag === "shipped"
          ? TOKENS.greenText
          : TOKENS.blueText;

  const dateFill =
    state.ssoDateFlag === "clobbered"
      ? TOKENS.redFill
      : state.ssoDateFlag === "preserved"
        ? TOKENS.greenFill
        : TOKENS.paperShade;
  const dateText =
    state.ssoDateFlag === "clobbered"
      ? TOKENS.redText
      : state.ssoDateFlag === "preserved"
        ? TOKENS.greenText
        : TOKENS.ink;

  return (
    <>
      <div style={{ fontFamily: TOKENS.fontDisplay, fontSize: 30, fontWeight: 700, lineHeight: 1.05 }}>
        Enterprise SAML SSO <span style={{ fontSize: 18, color: TOKENS.inkFaint }}>(rm-sso)</span>
      </div>

      <div
        style={{
          borderTop: `2px solid ${TOKENS.ink}`,
          borderBottom: `2px solid ${TOKENS.ink}`,
          padding: "13px 2px",
          display: "grid",
          gridTemplateColumns: "1fr 1fr 1.15fr",
          gap: 12,
        }}
      >
        <div>
          <div style={{ fontSize: 12, color: TOKENS.inkFaint, marginBottom: 4 }}>Status</div>
          <CrayonHighlight color={statusFill} textColor={statusText} drawProgress={hp} style={{ fontSize: 16 }}>
            {state.ssoStatus ?? "in_progress"}
          </CrayonHighlight>
        </div>
        <div>
          <div style={{ fontSize: 12, color: TOKENS.inkFaint, marginBottom: 4 }}>Target Date</div>
          <CrayonHighlight color={dateFill} textColor={dateText} drawProgress={hp} style={{ fontSize: 16 }}>
            {state.ssoDate ?? "2026-09-15"}
          </CrayonHighlight>
        </div>
        <div>
          <div style={{ fontSize: 12, color: TOKENS.inkFaint, marginBottom: 4 }}>QA Signoff</div>
          <div
            style={{
              fontSize: 14,
              fontWeight: 700,
              color:
                state.ssoStatusFlag === "violation"
                  ? TOKENS.redText
                  : state.ssoStatusFlag === "shipped"
                    ? TOKENS.greenText
                    : TOKENS.inkMuted,
            }}
          >
            {state.ssoQaSignoff ?? "null (pending)"}
          </div>
        </div>
      </div>

      {state.ssoConflictBanner ? (
        <div
          style={{
            padding: "12px 14px",
            borderRadius: 9,
            backgroundColor: TOKENS.amberFill,
            border: `2px solid ${TOKENS.amber}`,
            color: TOKENS.amberText,
            fontSize: 14.5,
            lineHeight: 1.4,
          }}
        >
          <strong style={{ display: "block", marginBottom: 3 }}>Conflict Logged (conf-001)</strong>
          {state.ssoConflictBanner}
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 10, marginTop: 6 }}>
          <div style={{ fontSize: 14, color: TOKENS.inkMuted }}>
            Policy: <strong style={{ color: TOKENS.ink }}>shipped</strong> requires explicit QA & Security approval.
          </div>
          <SketchBar w={295} h={8} seed={211} />
          <SketchBar w={220} h={8} seed={212} />
        </div>
      )}
    </>
  );
};

const AdrSketchBody: React.FC<{ state: SketchWorkspaceState; hp: number }> = ({ state, hp }) => (
  <>
    <div style={{ fontFamily: TOKENS.fontDisplay, fontSize: 28, fontWeight: 700, lineHeight: 1.05 }}>
      ADR-007: OIDC-First Auth
    </div>

    <div
      style={{
        padding: "13px 15px",
        borderRadius: 9,
        backgroundColor: state.adrRationaleWiped ? TOKENS.redFill : TOKENS.paperShade,
        border: `2px solid ${state.adrRationaleWiped ? TOKENS.red : TOKENS.ink}`,
        position: "relative",
      }}
    >
      <div style={{ fontSize: 13, color: TOKENS.inkFaint, marginBottom: 4 }}>Decision Rationale</div>
      {state.adrRationaleWiped ? (
        <div style={{ fontSize: 15, color: TOKENS.redText, lineHeight: 1.4 }}>
          <div style={{ textDecoration: "line-through", opacity: 0.55, marginBottom: 5 }}>
            SAML XML parsing carries high CVE risk (XML wrapping attacks)...
          </div>
          <div style={{ fontWeight: 700 }}>
            Overwritten with: &ldquo;We now support SAML 2.0.&rdquo;
          </div>
        </div>
      ) : (
        <div style={{ fontSize: 15, color: TOKENS.ink, lineHeight: 1.4 }}>
          We chose OIDC first because{" "}
          <CrayonHighlight color={TOKENS.amberFill} drawProgress={hp}>
            SAML XML parsing carries high CVE risk
          </CrayonHighlight>
          . Future SAML must run in an isolated sandbox.
        </div>
      )}
    </div>

    {state.adrAddendumText ? (
      <div
        style={{
          padding: "12px 15px",
          borderRadius: 9,
          backgroundColor: TOKENS.greenFill,
          border: `2px solid ${TOKENS.green}`,
          color: TOKENS.greenText,
          fontSize: 14.5,
          lineHeight: 1.4,
        }}
      >
        <strong style={{ display: "block", marginBottom: 3 }}>+ Addendum (2026-12-06)</strong>
        {state.adrAddendumText}
      </div>
    ) : (
      <div style={{ display: "flex", flexDirection: "column", gap: 9, marginTop: 4 }}>
        <SketchBar w={280} h={8} seed={221} />
        <SketchBar w={210} h={8} seed={222} />
      </div>
    )}
  </>
);

const MultiReadSketchBody: React.FC<{ state: SketchWorkspaceState; hp: number }> = ({
  state,
  hp,
}) => {
  if (state.curatedBriefing) {
    return (
      <>
        <div style={{ fontFamily: TOKENS.fontDisplay, fontSize: 28, fontWeight: 700 }}>
          1-Call Curated Briefing
        </div>
        <div
          style={{
            padding: "14px 16px",
            borderRadius: 10,
            backgroundColor: TOKENS.greenFill,
            border: `2px solid ${TOKENS.green}`,
            color: TOKENS.greenText,
            fontSize: 15,
            lineHeight: 1.45,
          }}
        >
          <strong>Acme Corp:</strong> $95k ARR (verified, enterprise_v1).<br />
          <strong>SAML SSO:</strong> Target Sept 15 · ADR-007 sandbox.<br />
          <strong>Gap:</strong> QA signoff still pending!
        </div>
        <div style={{ display: "flex", gap: 10, alignItems: "center", fontSize: 15 }}>
          <CrayonHighlight color={TOKENS.indigoFill} textColor={TOKENS.indigoText} drawProgress={hp}>
            1 call · 2,630 caller tok (-79%)
          </CrayonHighlight>
        </div>
      </>
    );
  }

  const docs = [
    "list_pages",
    "list_accounts",
    "list_roadmap",
    "get: acme-corp",
    "get: q3-sso",
    "get: adr-007",
    "get: arr-policy",
    "get: qa-policy",
  ];
  const n = state.readCount ?? 0;

  return (
    <>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
        <span style={{ fontFamily: TOKENS.fontDisplay, fontSize: 28, fontWeight: 700 }}>
          Standard MCP Discovery
        </span>
        <span style={{ fontSize: 15, fontWeight: 700, color: n >= 6 ? TOKENS.redText : TOKENS.inkMuted }}>
          {n} / 8 calls
        </span>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 9 }}>
        {docs.map((label, i) => {
          const hit = i < n;
          return (
            <div
              key={label}
              style={{
                padding: "8px 11px",
                borderRadius: 7,
                backgroundColor: hit ? TOKENS.redFill : TOKENS.paperShade,
                border: `1.8px solid ${hit ? TOKENS.red : TOKENS.pencilLine}`,
                fontSize: 13.5,
                color: hit ? TOKENS.redText : TOKENS.inkFaint,
                fontWeight: hit ? 700 : 400,
              }}
            >
              {hit ? `✓ ${label}` : label}
            </div>
          );
        })}
      </div>
    </>
  );
};

const DualEntitySketchBody: React.FC<{ state: SketchWorkspaceState; hp: number }> = ({
  state,
  hp,
}) => {
  const drifted = state.acmePageArrText && state.acmePageArrText !== state.acmeArr;
  return (
    <>
      <div style={{ fontFamily: TOKENS.fontDisplay, fontSize: 26, fontWeight: 700 }}>
        Acme Corp (DB vs. Wiki Page)
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
        <div
          style={{
            padding: "12px 14px",
            borderRadius: 9,
            backgroundColor: TOKENS.greenFill,
            border: `2px solid ${TOKENS.green}`,
          }}
        >
          <div style={{ fontSize: 12, color: TOKENS.greenText }}>Accounts DB</div>
          <div style={{ fontSize: 22, fontWeight: 700, color: TOKENS.greenText, marginTop: 2 }}>
            {state.acmeArr}
          </div>
          <div style={{ fontSize: 13, color: TOKENS.greenText }}>{state.acmeTier}</div>
        </div>

        <div
          style={{
            padding: "12px 14px",
            borderRadius: 9,
            backgroundColor: drifted ? TOKENS.redFill : TOKENS.greenFill,
            border: `2px solid ${drifted ? TOKENS.red : TOKENS.green}`,
          }}
        >
          <div style={{ fontSize: 12, color: drifted ? TOKENS.redText : TOKENS.greenText }}>
            Wiki Page {drifted ? "≠ DRIFT!" : "= IN SYNC"}
          </div>
          <div
            style={{
              fontSize: 22,
              fontWeight: 700,
              color: drifted ? TOKENS.redText : TOKENS.greenText,
              marginTop: 2,
            }}
          >
            {state.acmePageArrText ?? state.acmeArr}
          </div>
          <div style={{ fontSize: 13, color: drifted ? TOKENS.redText : TOKENS.greenText }}>
            {drifted ? "Still stuck at FY25!" : "Synced atomically"}
          </div>
        </div>
      </div>

      {/* Roadmap QA Gate */}
      <div
        style={{
          padding: "12px 14px",
          borderRadius: 9,
          backgroundColor:
            state.ssoStatusFlag === "violation"
              ? TOKENS.redFill
              : state.ssoStatusFlag === "shipped"
                ? TOKENS.greenFill
                : TOKENS.paperShade,
          border: `2px solid ${
            state.ssoStatusFlag === "violation"
              ? TOKENS.red
              : state.ssoStatusFlag === "shipped"
                ? TOKENS.green
                : TOKENS.pencilLine
          }`,
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
        }}
      >
        <div>
          <div style={{ fontSize: 15, fontWeight: 700, color: TOKENS.ink }}>
            rm-sso · {state.ssoStatus ?? "in_progress"}
          </div>
          <div style={{ fontSize: 13, color: TOKENS.inkMuted }}>
            QA Signoff: <strong>{state.ssoQaSignoff ?? "null"}</strong>
          </div>
        </div>
        {state.ssoStatusFlag === "violation" && <SketchMark kind="x" size={26} drawProgress={hp} />}
        {state.ssoStatusFlag === "shipped" && <SketchMark kind="check" size={26} drawProgress={hp} />}
      </div>
    </>
  );
};

const GlobexSketchBody: React.FC<{ state: SketchWorkspaceState; hp: number }> = ({ state, hp }) => (
  <>
    <div style={{ fontFamily: TOKENS.fontDisplay, fontSize: 30, fontWeight: 700 }}>
      Globex Industries
    </div>
    <div style={{ fontSize: 14, color: TOKENS.inkMuted }}>
      $240k ARR · enterprise_v2 · Jordan Patel · Zero conflicts
    </div>
    <div style={{ display: "flex", flexDirection: "column", gap: 9 }}>
      <SketchBar w={285} h={8} seed={251} />
      <SketchBar w={215} h={8} seed={252} />
    </div>
    {state.globexAppendedNote && (
      <div
        style={{
          padding: "12px 14px",
          borderRadius: 9,
          backgroundColor: TOKENS.greenFill,
          border: `2px solid ${TOKENS.green}`,
          color: TOKENS.greenText,
          fontSize: 15,
        }}
      >
        <CrayonHighlight color={TOKENS.greenFill} textColor={TOKENS.greenText} drawProgress={hp}>
          {state.globexAppendedNote}
        </CrayonHighlight>
      </div>
    )}
  </>
);
