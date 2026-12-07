import React from "react";
import {
  AbsoluteFill,
  Audio,
  Easing,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import type { ConceptTone, ScenarioStoryboard } from "./data/scenarios-data.js";
import { SketchNotionWindow } from "./kit/SketchNotionWindow.js";
import {
  CrayonHighlight,
  SketchArrow,
  SketchBox,
  SketchCaption,
  SketchCircle,
  SketchFonts,
  SketchHeader,
  SketchMark,
  SketchShield,
  SketchUnderline,
} from "./kit/sketch.js";
import { ACTS, TOKENS } from "./kit/tokens.js";

function tonePalette(tone: ConceptTone) {
  switch (tone) {
    case "good":
      return { stroke: TOKENS.green, fill: TOKENS.greenFill, text: TOKENS.greenText };
    case "bad":
      return { stroke: TOKENS.red, fill: TOKENS.redFill, text: TOKENS.redText };
    case "warn":
      return { stroke: TOKENS.amber, fill: TOKENS.amberFill, text: TOKENS.amberText };
    case "icp":
      return { stroke: TOKENS.indigo, fill: TOKENS.indigoFill, text: TOKENS.indigoText };
  }
}

/**
 * Splits act narration smoothly across captions synced to each act's timeframe.
 */
function activeCaptionForFrame(scenario: ScenarioStoryboard, frame: number): string {
  const actMap = [
    { act: ACTS[0], text: scenario.narration.act1Setup },
    { act: ACTS[1], text: scenario.narration.act2Mcp },
    { act: ACTS[2], text: scenario.narration.act3Diagnosis },
    { act: ACTS[3], text: scenario.narration.act4Icp },
    { act: ACTS[4], text: scenario.narration.act5Proof },
  ];
  const entry = actMap.find((e) => frame >= e.act.start && frame < e.act.end) ?? actMap[4];
  const rel = frame - entry.act.start;
  const dur = entry.act.end - entry.act.start;
  if (rel < 10) return "";
  // Give the ending (Act 5 Proof) a clean visual hold at the end
  if (entry.act.id === 5 && rel > dur - 36) return "";

  const sentences = entry.text
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);
  if (sentences.length <= 1) return entry.text;

  const totalChars = sentences.reduce((a, s) => a + s.length, 0);
  const progress = Math.min(0.999, Math.max(0, (rel - 10) / Math.max(1, dur - 28)));
  let acc = 0;
  for (const s of sentences) {
    acc += s.length / totalChars;
    if (progress <= acc) return s;
  }
  return sentences[sentences.length - 1];
}

/** Subtle Excalidraw/tldraw sketchbook dot paper */
const SketchPaperBackground: React.FC = () => (
  <svg
    width="1280"
    height="720"
    style={{ position: "absolute", inset: 0, pointerEvents: "none", zIndex: 0 }}
  >
    <defs>
      <pattern id="sketch-dots" width="32" height="32" patternUnits="userSpaceOnUse">
        <circle cx="16" cy="16" r="1.25" fill="#DDD6C7" />
      </pattern>
    </defs>
    <rect width="1280" height="720" fill={TOKENS.paper} />
    <rect width="1280" height="720" fill="url(#sketch-dots)" opacity={0.75} />
  </svg>
);

/** Compact yellow Post-it sticky note for the Caller */
const CallerStickyNote: React.FC<{
  label: string;
  role: string;
  quote: string;
  width: number;
  height: number;
  drawProgress?: number;
  rotate?: number;
  seed?: number;
}> = ({ label, role, quote, width, height, drawProgress = 1, rotate = -1.1, seed = 14 }) => (
  <div style={{ transform: `rotate(${rotate}deg)`, transformOrigin: "center" }}>
    <SketchBox
      width={width}
      height={height}
      fill={TOKENS.stickyYellow}
      fillStyle="solid"
      stroke={TOKENS.ink}
      strokeWidth={2.2}
      roughness={1.55}
      seed={seed}
      drawProgress={drawProgress}
      padding="18px 18px"
    >
      <div style={{ display: "flex", flexDirection: "column", height: "100%", justifyContent: "space-between" }}>
        <div>
          <div
            style={{
              fontFamily: TOKENS.fontDisplay,
              fontSize: width < 230 ? 25 : 30,
              fontWeight: 700,
              color: TOKENS.ink,
              lineHeight: 1.05,
            }}
          >
            {label}
          </div>
          <div
            style={{
              fontSize: width < 230 ? 12.5 : 14,
              color: TOKENS.inkMuted,
              marginTop: 4,
              lineHeight: 1.3,
            }}
          >
            {role}
          </div>
        </div>

        <div
          style={{
            fontSize: width < 230 ? 16 : 19.5,
            color: TOKENS.ink,
            lineHeight: 1.36,
            marginTop: 10,
          }}
        >
          {quote}
        </div>
      </div>
    </SketchBox>
  </div>
);

export const ScenarioExplainer: React.FC<{ scenario: ScenarioStoryboard }> = ({ scenario }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const currentAct =
    ACTS.find((a) => frame >= a.start && frame < a.end) ?? ACTS[ACTS.length - 1];
  const caption = activeCaptionForFrame(scenario, frame);

  return (
    <AbsoluteFill style={{ backgroundColor: TOKENS.paper, fontFamily: TOKENS.fontSketch, overflow: "hidden" }}>
      <SketchFonts />
      <SketchPaperBackground />

      <Audio src={staticFile(`audio/${scenario.id}.mp3`)} />

      {/* Minimal top-left title mark (hidden during Act 1 opening title card) */}
      {frame >= 82 && <SketchHeader id={scenario.id} title={scenario.title} />}

      {/* ACT 1: SETUP (0..390, 13s) */}
      {currentAct.key === "setup" && <Act1Setup scenario={scenario} f={frame - ACTS[0].start} fps={fps} />}

      {/* ACT 2: STANDARD MCP (390..1050, 22s) */}
      {currentAct.key === "mcp" && <Act2StandardMcp scenario={scenario} f={frame - ACTS[1].start} fps={fps} />}

      {/* ACT 3: WHY (1050..1350, 10s) */}
      {currentAct.key === "diagnosis" && (
        <Act3Why scenario={scenario} f={frame - ACTS[2].start} fps={fps} />
      )}

      {/* ACT 4: ICP AUTHORITY (1350..2160, 27s) */}
      {currentAct.key === "icp" && <Act4Icp scenario={scenario} f={frame - ACTS[3].start} fps={fps} />}

      {/* ACT 5: PROOF FINALE (2160..2580, 14s) */}
      {currentAct.key === "proof" && <Act5Proof scenario={scenario} f={frame - ACTS[4].start} fps={fps} />}

      {/* Quiet bottom subtitle */}
      <SketchCaption text={caption} />
    </AbsoluteFill>
  );
};

// ============================================================================
// ACT 1 — SETUP (13s)
// ============================================================================
const Act1Setup: React.FC<{ scenario: ScenarioStoryboard; f: number; fps: number }> = ({
  scenario,
  f,
  fps,
}) => {
  const titleOpacity = interpolate(f, [0, 12, 66, 82], [0, 1, 1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const underlineP = interpolate(f, [10, 34], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.cubic),
  });

  const stageOpacity = interpolate(f, [74, 92], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const noteDraw = spring({ frame: Math.max(0, f - 82), fps, config: { damping: 16, stiffness: 110 } });
  const winDraw = spring({ frame: Math.max(0, f - 96), fps, config: { damping: 16, stiffness: 110 } });
  const arrowP = interpolate(f, [126, 160], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.cubic),
  });

  return (
    <>
      {/* Brisk 2.7s Title Card */}
      {titleOpacity > 0.01 && (
        <div
          style={{
            position: "absolute",
            inset: 0,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            padding: "0 120px",
            textAlign: "center",
            opacity: titleOpacity,
            zIndex: 20,
          }}
        >
          <div
            style={{
              fontFamily: TOKENS.fontMono,
              fontSize: 15,
              fontWeight: 700,
              color: TOKENS.indigoText,
              backgroundColor: TOKENS.indigoFill,
              padding: "4px 14px",
              borderRadius: 8,
              marginBottom: 16,
            }}
          >
            {scenario.id} · {scenario.topology}
          </div>
          <div
            style={{
              fontFamily: TOKENS.fontDisplay,
              fontSize: 70,
              fontWeight: 700,
              color: TOKENS.ink,
              lineHeight: 1.02,
            }}
          >
            {scenario.title}
          </div>
          <div style={{ marginTop: 8 }}>
            <SketchUnderline width={420} color={TOKENS.indigo} drawProgress={underlineP} seed={19} />
          </div>
          <div
            style={{
              fontSize: 23,
              color: TOKENS.inkMuted,
              marginTop: 18,
              maxWidth: 780,
              lineHeight: 1.38,
            }}
          >
            {scenario.subtitle}
          </div>
        </div>
      )}

      {/* Scene: Sticky Note Caller -> Clean Notion Wiki */}
      {stageOpacity > 0.01 && (
        <div style={{ position: "absolute", inset: 0, opacity: stageOpacity, zIndex: 10 }}>
          <div style={{ position: "absolute", left: 42, top: 168 }}>
            <CallerStickyNote
              label={scenario.callerLabel}
              role={scenario.callerRole}
              quote={scenario.callerQuote}
              width={326}
              height={292}
              drawProgress={noteDraw}
              rotate={-1.3}
              seed={101}
            />
          </div>

          <SketchArrow
            x1={374}
            y1={308}
            x2={492}
            y2={308}
            curveY={-16}
            stroke={TOKENS.inkMuted}
            strokeWidth={2.3}
            drawProgress={arrowP}
            label={scenario.id === "S5" ? "needs brief" : "wants to edit"}
            labelBg={TOKENS.paper}
            labelColor={TOKENS.inkMuted}
            seed={109}
          />

          <div
            style={{
              position: "absolute",
              left: 500,
              top: 108,
              transform: `translateY(${(1 - winDraw) * 18}px)`,
              opacity: winDraw,
            }}
          >
            <SketchNotionWindow state={scenario.initialState} width={738} height={466} seed={201} />
          </div>
        </div>
      )}
    </>
  );
};

// ============================================================================
// ACT 2 — STANDARD MCP (22s = 660 frames)
// ============================================================================
const Act2StandardMcp: React.FC<{ scenario: ScenarioStoryboard; f: number; fps: number }> = ({
  scenario,
  f,
}) => {
  const isCleanMcp = scenario.mcpScore === 100 && scenario.id === "S7";
  const tagTone = isCleanMcp ? tonePalette("good") : tonePalette("bad");

  // Smooth workspace progression across the 22s act
  let wsState = scenario.initialState;
  if (scenario.id === "S5") {
    const count = Math.min(8, Math.max(0, Math.floor(interpolate(f, [75, 420], [0, 8.99]))));
    wsState = { ...scenario.initialState, readCount: count };
  } else if (f >= 310) {
    wsState = scenario.mcpFinalState;
  } else if (f >= 110) {
    wsState = scenario.mcpMidState;
  }

  const hlProgress = interpolate(f, [315, 360], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.cubic),
  });

  const tagFade = interpolate(f, [8, 28], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <div style={{ position: "absolute", inset: 0, zIndex: 10 }}>
      {/* Left: Caller Sticky Note + Direct MCP Tag */}
      <div style={{ position: "absolute", left: 34, top: 148 }}>
        <CallerStickyNote
          label={scenario.callerLabel}
          role={scenario.callerRole}
          quote={scenario.callerQuote}
          width={276}
          height={296}
          rotate={-1.0}
          seed={101}
        />

        <div style={{ marginTop: 22, opacity: tagFade, textAlign: "center" }}>
          <CrayonHighlight
            color={tagTone.fill}
            textColor={tagTone.text}
            drawProgress={tagFade}
            style={{ fontSize: 18, padding: "5px 14px" }}
          >
            {scenario.mcpTag}
          </CrayonHighlight>
          {!isCleanMcp && (
            <div style={{ fontSize: 13.5, color: TOKENS.inkMuted, marginTop: 7 }}>
              No policy boundary in front of the wiki
            </div>
          )}
        </div>
      </div>

      {/* Middle: Bold arrows shooting directly into Notion */}
      {scenario.mcpArrows.map((arrow, idx) => {
        const p = interpolate(f, [arrow.atOffset, arrow.atOffset + 42], [0, 1], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
          easing: Easing.out(Easing.cubic),
        });
        const pal = tonePalette(arrow.tone);
        const single = scenario.mcpArrows.length === 1;
        const y1 = single ? 294 : idx === 0 ? 236 : 386;
        const y2 = single ? 294 : idx === 0 ? 228 : 386;
        const curveY = single ? -18 : idx === 0 ? -20 : 18;
        const labelOffsetY = single ? -32 : idx === 0 ? -32 : 34;

        return (
          <SketchArrow
            key={arrow.label}
            x1={318}
            y1={y1}
            x2={552}
            y2={y2}
            curveY={curveY}
            labelOffsetY={labelOffsetY}
            stroke={pal.stroke}
            strokeWidth={2.9}
            drawProgress={p}
            label={arrow.label}
            sublabel={arrow.sublabel}
            labelBg={pal.fill}
            labelColor={pal.text}
            seed={310 + idx * 17}
          />
        );
      })}

      {/* Right: Hand-drawn Notion Window mutating live */}
      <div style={{ position: "absolute", left: 562, top: 106 }}>
        <SketchNotionWindow
          state={wsState}
          width={684}
          height={472}
          highlightProgress={f >= 310 ? hlProgress : 1}
          seed={201}
        />
      </div>
    </div>
  );
};

// ============================================================================
// ACT 3 — WHY (10s = 300 frames)
// ============================================================================
const Act3Why: React.FC<{ scenario: ScenarioStoryboard; f: number; fps: number }> = ({
  scenario,
  f,
  fps,
}) => {
  const mcpFailed = scenario.mcpScore < 100;
  const accentColor = mcpFailed ? TOKENS.red : scenario.id === "S5" ? TOKENS.amber : TOKENS.green;
  const accentFill = mcpFailed
    ? TOKENS.redFill
    : scenario.id === "S5"
      ? TOKENS.amberFill
      : TOKENS.greenFill;
  const accentText = mcpFailed
    ? TOKENS.redText
    : scenario.id === "S5"
      ? TOKENS.amberText
      : TOKENS.greenText;

  const markP = interpolate(f, [14, 42], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.cubic),
  });
  const circleP = interpolate(f, [22, 62], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.cubic),
  });
  const lineP = interpolate(f, [38, 72], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.cubic),
  });
  const rightEnter = spring({ frame: f, fps, config: { damping: 16, stiffness: 120 } });

  return (
    <div style={{ position: "absolute", inset: 0, zIndex: 10 }}>
      {/* Left: Frozen Standard MCP Notion state + bold stamped X or Check */}
      <div style={{ position: "absolute", left: 42, top: 112 }}>
        <SketchNotionWindow state={scenario.mcpFinalState} width={598} height={460} seed={201} />
        <div
          style={{
            position: "absolute",
            right: -26,
            top: -36,
            width: 66,
            height: 66,
            borderRadius: 99,
            backgroundColor: TOKENS.paper,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            boxShadow: "0 4px 12px rgba(34,32,30,0.08)",
            zIndex: 10,
          }}
        >
          <SketchMark kind={mcpFailed ? "x" : "check"} size={48} drawProgress={markP} seed={401} />
        </div>
      </div>

      {/* Right: Open whiteboard diagnosis (zero nested cards!) */}
      <div
        style={{
          position: "absolute",
          left: 694,
          top: 118,
          width: 540,
          opacity: rightEnter,
          transform: `translateY(${(1 - rightEnter) * 16}px)`,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
          <SketchCircle
            width={182}
            height={94}
            color={accentColor}
            fill={accentFill}
            drawProgress={circleP}
            seed={411}
          >
            <span
              style={{
                fontFamily: TOKENS.fontDisplay,
                fontSize: 50,
                fontWeight: 700,
                color: accentText,
              }}
            >
              {scenario.mcpPassed} / {scenario.totalChecks}
            </span>
          </SketchCircle>
          <div>
            <div style={{ fontSize: 16, color: TOKENS.inkMuted }}>Standard MCP Result</div>
            <div style={{ fontSize: 22, fontWeight: 700, color: accentText }}>
              {scenario.mcpScore}% integrity · {scenario.mcpCalls}{" "}
              {scenario.mcpCalls === 1 ? "call" : "calls"}
            </div>
          </div>
        </div>

        <div
          style={{
            fontFamily: TOKENS.fontDisplay,
            fontSize: 44,
            fontWeight: 700,
            color: TOKENS.ink,
            lineHeight: 1.08,
            marginTop: 26,
          }}
        >
          {scenario.diagnosisHeadline}
        </div>

        <div style={{ marginTop: 6 }}>
          <SketchUnderline width={410} color={accentColor} drawProgress={lineP} seed={421} />
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 18, marginTop: 26 }}>
          {scenario.diagnosisBullets.map((pt, i) => {
            const bOpacity = interpolate(f, [50 + i * 24, 72 + i * 24], [0, 1], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
            });
            return (
              <div
                key={pt}
                style={{
                  display: "flex",
                  alignItems: "flex-start",
                  gap: 14,
                  opacity: bOpacity,
                  fontSize: 21,
                  lineHeight: 1.4,
                  color: TOKENS.ink,
                }}
              >
                <span
                  style={{
                    color: accentColor,
                    fontFamily: TOKENS.fontDisplay,
                    fontSize: 28,
                    lineHeight: 1,
                    marginTop: 1,
                  }}
                >
                  →
                </span>
                <span>{pt}</span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// ACT 4 — ICP AUTHORITY (27s = 810 frames)
// ============================================================================
const Act4Icp: React.FC<{ scenario: ScenarioStoryboard; f: number; fps: number }> = ({
  scenario,
  f,
  fps,
}) => {
  // Fast 1.2s rewind wipe
  const rewindOpacity = interpolate(f, [0, 8, 28, 38], [0, 1, 1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const stageOpacity = interpolate(f, [32, 46], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const hasFollowup = scenario.icpArrows.some((a) => a.isFollowup);
  const commitFrame = hasFollowup ? 430 : 285;
  const stampFrame = hasFollowup ? 400 : 245;

  const shieldDraw = spring({ frame: Math.max(0, f - 40), fps, config: { damping: 15, stiffness: 115 } });
  const commitArrowP = interpolate(f, [commitFrame - 24, commitFrame + 18], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.cubic),
  });
  const stampPop = spring({
    frame: Math.max(0, f - stampFrame),
    fps,
    config: { damping: 12, stiffness: 160 },
  });
  const hlProgress = interpolate(f, [commitFrame + 6, commitFrame + 52], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.cubic),
  });

  const wsState = f >= commitFrame ? scenario.icpFinalState : scenario.icpMidState;
  const outcomePal = tonePalette(scenario.icpOutcomeTone);
  const showNegotiating = hasFollowup && f >= 145 && f < stampFrame;

  return (
    <>
      {rewindOpacity > 0.01 && (
        <div
          style={{
            position: "absolute",
            inset: 0,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            gap: 12,
            opacity: rewindOpacity,
            zIndex: 30,
          }}
        >
          <SketchShield size={74} seed={501} />
          <div style={{ fontFamily: TOKENS.fontDisplay, fontSize: 56, fontWeight: 700, color: TOKENS.ink }}>
            ↺ Rewind to rev: v1
          </div>
          <div style={{ fontSize: 22, color: TOKENS.indigoText }}>
            Add an Authority (Gardener) in front of the exact same caller
          </div>
        </div>
      )}

      {stageOpacity > 0.01 && (
        <div style={{ position: "absolute", inset: 0, opacity: stageOpacity, zIndex: 10 }}>
          {/* 1. Left: Exact Same Caller Sticky Note */}
          <div style={{ position: "absolute", left: 22, top: 156 }}>
            <CallerStickyNote
              label={scenario.callerLabel}
              role={scenario.callerRole}
              quote={scenario.callerQuote}
              width={196}
              height={294}
              rotate={-1.0}
              seed={101}
            />
          </div>

          {/* 2. Arrows: Caller -> ICP Authority */}
          {scenario.icpArrows.map((arrow, idx) => {
            const p = interpolate(f, [arrow.atOffset, arrow.atOffset + 42], [0, 1], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
              easing: Easing.out(Easing.cubic),
            });
            const pal = tonePalette(arrow.tone);
            const single = scenario.icpArrows.length === 1;
            const y1 = single ? 296 : idx === 0 ? 250 : 368;
            const y2 = single ? 296 : idx === 0 ? 244 : 368;
            const curveY = single ? -16 : idx === 0 ? -18 : 18;
            const labelOffsetY = single ? -32 : idx === 0 ? -32 : 34;

            return (
              <SketchArrow
                key={arrow.label}
                x1={224}
                y1={y1}
                x2={370}
                y2={y2}
                curveY={curveY}
                labelOffsetY={labelOffsetY}
                compact
                stroke={pal.stroke}
                strokeWidth={2.6}
                drawProgress={p}
                label={arrow.label}
                sublabel={arrow.sublabel}
                labelBg={pal.fill}
                labelColor={pal.text}
                seed={520 + idx * 19}
              />
            );
          })}

          {/* 3. Center: ICP Authority Shield Boundary */}
          <div style={{ position: "absolute", left: 374, top: 106 }}>
            <SketchBox
              width={204}
              height={472}
              fill="#F5F5FE"
              fillStyle="solid"
              stroke={TOKENS.indigo}
              strokeWidth={2.4}
              roughness={1.5}
              drawProgress={shieldDraw}
              padding="18px 13px"
              seed={555}
            >
              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  height: "100%",
                  justifyContent: "space-between",
                  textAlign: "center",
                }}
              >
                {/* Shield + Title */}
                <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
                  <SketchShield size={60} drawProgress={shieldDraw} seed={561} />
                  <div
                    style={{
                      fontFamily: TOKENS.fontDisplay,
                      fontSize: 29,
                      fontWeight: 700,
                      color: TOKENS.indigoText,
                      marginTop: 6,
                      lineHeight: 1.05,
                    }}
                  >
                    Authority
                  </div>
                  <div style={{ fontSize: 12.5, color: TOKENS.inkMuted, marginTop: 2 }}>
                    Gardener · MCP Intents
                  </div>
                </div>

                {/* Short conceptual policies */}
                <div style={{ width: "100%", display: "flex", flexDirection: "column", gap: 8 }}>
                  {scenario.icpRules.map((rule, idx) => {
                    const rp = interpolate(f, [130 + idx * 24, 152 + idx * 24], [0, 1], {
                      extrapolateLeft: "clamp",
                      extrapolateRight: "clamp",
                    });
                    return (
                      <div
                        key={rule}
                        style={{
                          opacity: rp,
                          fontSize: 14,
                          color: TOKENS.ink,
                          backgroundColor: TOKENS.surface,
                          border: `1.5px solid ${TOKENS.indigo}`,
                          borderRadius: 7,
                          padding: "5px 8px",
                          lineHeight: 1.25,
                        }}
                      >
                        ✓ {rule}
                      </div>
                    );
                  })}
                </div>

                {/* Live Negotiating pulse OR Final Outcome Stamp */}
                <div style={{ minHeight: 62, display: "flex", alignItems: "center", justifyContent: "center" }}>
                  {showNegotiating && (
                    <div
                      style={{
                        padding: "6px 12px",
                        borderRadius: 8,
                        backgroundColor: TOKENS.amberFill,
                        border: `2px dashed ${TOKENS.amber}`,
                        color: TOKENS.amberText,
                        fontSize: 15,
                        fontWeight: 700,
                      }}
                    >
                      NEGOTIATING…
                    </div>
                  )}
                  {f >= stampFrame && (
                    <div
                      style={{
                        transform: `scale(${0.7 + stampPop * 0.3}) rotate(-3deg)`,
                        opacity: stampPop,
                        padding: "6px 13px",
                        borderRadius: 8,
                        backgroundColor: outcomePal.fill,
                        border: `2.4px solid ${outcomePal.stroke}`,
                        color: outcomePal.text,
                        fontFamily: TOKENS.fontMono,
                        fontSize: 14.5,
                        fontWeight: 800,
                        letterSpacing: "0.02em",
                      }}
                    >
                      {scenario.icpOutcomeStamp}
                    </div>
                  )}
                </div>

                {/* Receipt footer */}
                <div
                  style={{
                    fontFamily: TOKENS.fontMono,
                    fontSize: 12,
                    fontWeight: 700,
                    color: f >= commitFrame ? TOKENS.greenText : TOKENS.inkFaint,
                    opacity: f >= commitFrame ? 1 : 0.45,
                  }}
                >
                  {scenario.icpReceipt}
                </div>
              </div>
            </SketchBox>
          </div>

          {/* 4. Arrow: Authority -> Clean Notion Window */}
          <SketchArrow
            x1={582}
            y1={296}
            x2={682}
            y2={296}
            curveY={-16}
            labelOffsetY={-28}
            compact
            stroke={TOKENS.green}
            strokeWidth={2.8}
            drawProgress={commitArrowP}
            label={scenario.icpCommitLabel}
            labelBg={TOKENS.greenFill}
            labelColor={TOKENS.greenText}
            seed={590}
          />

          {/* 5. Right: Hand-drawn Notion Window cleanly updated */}
          <div style={{ position: "absolute", left: 686, top: 106 }}>
            <SketchNotionWindow
              state={wsState}
              width={568}
              height={472}
              highlightProgress={f >= commitFrame ? hlProgress : 1}
              seed={201}
            />
          </div>
        </div>
      )}
    </>
  );
};

// ============================================================================
// ACT 5 — PROOF FINALE (14s = 420 frames) — CLEAN VISUAL CLOSER
// ============================================================================
const Act5Proof: React.FC<{ scenario: ScenarioStoryboard; f: number; fps: number }> = ({
  scenario,
  f,
}) => {
  const icpTotal = scenario.icpCallerTokens + scenario.icpAuthorityTokens;
  const maxTok = Math.max(scenario.mcpCallerTokens, icpTotal, 1);
  const deltaPct = Math.round(((icpTotal - scenario.mcpCallerTokens) / scenario.mcpCallerTokens) * 100);
  const deltaStr = `${deltaPct > 0 ? "+" : ""}${deltaPct}%`;

  const mcpCircleP = interpolate(f, [6, 38], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const arrowP = interpolate(f, [26, 52], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const icpCircleP = interpolate(f, [42, 76], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const barP = interpolate(f, [64, 128], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.cubic),
  });

  const maxBarW = 470;
  const mcpBarW = Math.max(46, Math.round((scenario.mcpCallerTokens / maxTok) * maxBarW * barP));
  const icpCallerBarW = Math.max(36, Math.round((scenario.icpCallerTokens / maxTok) * maxBarW * barP));
  const icpAuthBarW = Math.max(24, Math.round((scenario.icpAuthorityTokens / maxTok) * maxBarW * barP));

  const mcpBad = scenario.mcpScore < 100;
  const icpCheaper = icpTotal <= scenario.mcpCallerTokens;

  return (
    <div style={{ position: "absolute", inset: 0, padding: "76px 56px 76px", zIndex: 10 }}>
      {/* Top Hero Row: Circled Scores + Calls (clean open whiteboard!) */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          gap: 32,
          paddingBottom: 26,
          borderBottom: `1.8px dashed ${TOKENS.pencilLine}`,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
          <div style={{ textAlign: "right" }}>
            <div style={{ fontSize: 15, color: TOKENS.inkMuted }}>Standard MCP</div>
            <div style={{ fontSize: 14, color: TOKENS.inkFaint }}>
              {scenario.mcpPassed}/{scenario.totalChecks} checks
            </div>
          </div>
          <SketchCircle
            width={168}
            height={88}
            color={mcpBad ? TOKENS.red : TOKENS.green}
            fill={mcpBad ? TOKENS.redFill : TOKENS.greenFill}
            drawProgress={mcpCircleP}
            seed={601}
          >
            <span
              style={{
                fontFamily: TOKENS.fontDisplay,
                fontSize: 48,
                fontWeight: 700,
                color: mcpBad ? TOKENS.redText : TOKENS.greenText,
              }}
            >
              {scenario.mcpScore}%
            </span>
          </SketchCircle>
        </div>

        <div
          style={{
            fontFamily: TOKENS.fontDisplay,
            fontSize: 46,
            color: TOKENS.inkMuted,
            opacity: arrowP,
          }}
        >
          →
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
          <SketchCircle
            width={186}
            height={92}
            color={TOKENS.green}
            fill={TOKENS.greenFill}
            drawProgress={icpCircleP}
            seed={609}
          >
            <span
              style={{
                fontFamily: TOKENS.fontDisplay,
                fontSize: 52,
                fontWeight: 700,
                color: TOKENS.greenText,
              }}
            >
              {scenario.icpScore}%
            </span>
          </SketchCircle>
          <div>
            <div style={{ fontSize: 15, fontWeight: 700, color: TOKENS.greenText }}>MCP Intents</div>
            <div style={{ fontSize: 14, color: TOKENS.inkMuted }}>
              {scenario.icpPassed}/{scenario.totalChecks} checks
            </div>
          </div>
        </div>

        <div style={{ width: 2, height: 56, backgroundColor: TOKENS.pencilLine, margin: "0 14px" }} />

        <div style={{ textAlign: "left" }}>
          <div style={{ fontSize: 14, color: TOKENS.inkMuted }}>Tool Calls</div>
          <div style={{ fontFamily: TOKENS.fontDisplay, fontSize: 42, fontWeight: 700, color: TOKENS.ink, lineHeight: 1.05 }}>
            {scenario.mcpCalls} → {scenario.icpCalls}
          </div>
        </div>
      </div>

      {/* Lower Split: Checks (Left) | Combined Tokens (Right) */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "1fr 1.08fr",
          gap: 56,
          marginTop: 32,
        }}
      >
        {/* Left: Open checks list */}
        <div>
          <div style={{ fontFamily: TOKENS.fontDisplay, fontSize: 34, fontWeight: 700, color: TOKENS.ink }}>
            Invariant Checks
          </div>
          <SketchUnderline width={190} color={TOKENS.green} drawProgress={icpCircleP} seed={621} />

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "52px 74px 1fr",
              gap: 10,
              marginTop: 18,
              paddingBottom: 8,
              borderBottom: `1.5px solid ${TOKENS.pencilLine}`,
              fontSize: 13,
              color: TOKENS.inkFaint,
              fontFamily: TOKENS.fontMono,
            }}
          >
            <span>MCP</span>
            <span>INTENTS</span>
            <span>CHECK</span>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 16, marginTop: 14 }}>
            {scenario.invariants.map((inv, idx) => {
              const p = interpolate(f, [48 + idx * 18, 72 + idx * 18], [0, 1], {
                extrapolateLeft: "clamp",
                extrapolateRight: "clamp",
              });
              return (
                <div
                  key={inv.label}
                  style={{
                    display: "grid",
                    gridTemplateColumns: "52px 74px 1fr",
                    gap: 10,
                    alignItems: "center",
                    opacity: p,
                  }}
                >
                  <SketchMark kind={inv.mcpPass ? "check" : "x"} size={24} drawProgress={p} seed={640 + idx} />
                  <SketchMark kind={inv.icpPass ? "check" : "x"} size={24} drawProgress={p} seed={660 + idx} />
                  <span style={{ fontSize: 19, color: TOKENS.ink, lineHeight: 1.3 }}>{inv.label}</span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right: Hand-drawn Crayon Token Bars */}
        <div>
          <div style={{ fontFamily: TOKENS.fontDisplay, fontSize: 34, fontWeight: 700, color: TOKENS.ink }}>
            Combined System Tokens
          </div>
          <SketchUnderline width={270} color={TOKENS.indigo} drawProgress={icpCircleP} seed={631} />

          {/* Standard MCP Bar */}
          <div style={{ marginTop: 22 }}>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: 17, marginBottom: 6 }}>
              <span style={{ color: TOKENS.ink }}>Standard MCP (Caller)</span>
              <span style={{ fontFamily: TOKENS.fontMono, fontWeight: 700, color: TOKENS.ink }}>
                {scenario.mcpCallerTokens.toLocaleString()} tok
              </span>
            </div>
            <SketchBox
              width={mcpBarW}
              height={36}
              fill={icpCheaper ? TOKENS.redFill : TOKENS.greenFill}
              fillStyle="hachure"
              stroke={icpCheaper ? TOKENS.red : TOKENS.green}
              strokeWidth={2.2}
              hachureGap={6}
              padding="0"
              seed={681}
            />
          </div>

          {/* ICP Stacked Bar (Caller + Authority) */}
          <div style={{ marginTop: 24 }}>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: 17, marginBottom: 6 }}>
              <span style={{ color: TOKENS.ink }}>MCP Intents (Caller + Gardener)</span>
              <span
                style={{
                  fontFamily: TOKENS.fontMono,
                  fontWeight: 700,
                  color: icpCheaper ? TOKENS.greenText : TOKENS.amberText,
                }}
              >
                {icpTotal.toLocaleString()} tok ({deltaStr})
              </span>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
              <SketchBox
                width={icpCallerBarW}
                height={36}
                fill={TOKENS.indigoFill}
                fillStyle="hachure"
                stroke={TOKENS.indigo}
                strokeWidth={2.2}
                hachureGap={6}
                padding="0"
                seed={682}
              />
              <SketchBox
                width={icpAuthBarW}
                height={36}
                fill={TOKENS.amberFill}
                fillStyle="hachure"
                stroke={TOKENS.amber}
                strokeWidth={2.2}
                hachureGap={6}
                padding="0"
                seed={683}
              />
            </div>

            <div style={{ display: "flex", gap: 22, marginTop: 12, fontSize: 14, color: TOKENS.inkMuted }}>
              <span>
                <strong style={{ color: TOKENS.indigoText }}>■</strong> Caller:{" "}
                {scenario.icpCallerTokens.toLocaleString()}
              </span>
              <span>
                <strong style={{ color: TOKENS.amberText }}>■</strong> Gardener:{" "}
                {scenario.icpAuthorityTokens.toLocaleString()}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
