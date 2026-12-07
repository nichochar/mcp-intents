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
import {
  PROTOCOL_SCENES,
  type ProtocolSceneSpec,
} from "./data/protocol-explainer-data.js";
import {
  CrayonHighlight,
  SketchArrow,
  SketchBox,
  SketchCaption,
  SketchFonts,
  SketchHeader,
  SketchMark,
  SketchShield,
  SketchUnderline,
} from "./kit/sketch.js";
import { TOKENS } from "./kit/tokens.js";

function activeProtocolCaption(frame: number): string {
  const scene: ProtocolSceneSpec =
    PROTOCOL_SCENES.find((s) => frame >= s.start && frame < s.end) ??
    PROTOCOL_SCENES[PROTOCOL_SCENES.length - 1];
  const rel = frame - scene.start;
  const dur = scene.end - scene.start;
  if (rel < 10) return "";
  if (scene.id === 5 && rel > dur - 54) return "";

  const sentences = scene.narration
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);
  if (sentences.length <= 1) return scene.narration;

  const totalChars = sentences.reduce((a, s) => a + s.length, 0);
  const progress = Math.min(0.999, Math.max(0, (rel - 10) / Math.max(1, dur - 36)));
  let acc = 0;
  for (const s of sentences) {
    acc += s.length / totalChars;
    if (progress <= acc) return s;
  }
  return sentences[sentences.length - 1];
}

const SketchPaperBackground: React.FC = () => (
  <svg
    width="1280"
    height="720"
    style={{ position: "absolute", inset: 0, pointerEvents: "none", zIndex: 0 }}
  >
    <defs>
      <pattern id="proto-dots" width="32" height="32" patternUnits="userSpaceOnUse">
        <circle cx="16" cy="16" r="1.25" fill="#DDD6C7" />
      </pattern>
    </defs>
    <rect width="1280" height="720" fill={TOKENS.paper} />
    <rect width="1280" height="720" fill="url(#proto-dots)" opacity={0.75} />
  </svg>
);

export const IcpProtocolExplainer: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const currentScene =
    PROTOCOL_SCENES.find((s) => frame >= s.start && frame < s.end) ??
    PROTOCOL_SCENES[PROTOCOL_SCENES.length - 1];
  const f = frame - currentScene.start;
  const caption = activeProtocolCaption(frame);

  return (
    <AbsoluteFill
      style={{
        backgroundColor: TOKENS.paper,
        fontFamily: TOKENS.fontSketch,
        overflow: "hidden",
      }}
    >
      <SketchFonts />
      <SketchPaperBackground />
      <Audio src={staticFile("audio/protocol-explainer.mp3")} />

      {/* Clean top-left mark (hidden on opening title card; NO version badge, NO top-right legend) */}
      {frame >= 74 && <SketchHeader id="MCP Intents" title={currentScene.label} />}

      {currentScene.key === "ways-agents-talk" && <Scene1WaysAgentsTalk f={f} fps={fps} />}
      {currentScene.key === "why-mcp-intents" && <Scene2WhyMcpIntents f={f} fps={fps} />}
      {currentScene.key === "built-on-mcp" && <Scene3BuiltOnMcp f={f} fps={fps} />}
      {currentScene.key === "three-primitives" && <Scene4ThreePrimitives f={f} fps={fps} />}
      {currentScene.key === "notion-example" && <Scene5NotionExample f={f} fps={fps} />}

      <SketchCaption text={caption} />
    </AbsoluteFill>
  );
};

// ============================================================================
// SCENE 1 — TITLE + HOW AGENTS COMMUNICATE (0:00–0:20, 600 frames)
// ============================================================================
const Scene1WaysAgentsTalk: React.FC<{ f: number; fps: number }> = ({ f, fps }) => {
  const titleOpacity = interpolate(f, [0, 10, 58, 72], [0, 1, 1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const underlineP = interpolate(f, [8, 30], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.cubic),
  });

  const stageOpacity = interpolate(f, [68, 84], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const revealProposal = f >= 425;

  const cards = [
    {
      at: 96,
      category: "Calling Tools",
      primitive: "Regular MCP",
      detail: "Call a tool, get a result\n(a form of RPC)",
      stroke: TOKENS.inkMuted,
      fill: TOKENS.surface,
      accent: TOKENS.paperShade,
      accentText: TOKENS.ink,
      highlight: false,
    },
    {
      at: 210,
      category: "Swarms",
      primitive: "Shared Boards",
      detail: "Peer agents coordinate\nover a shared board",
      stroke: TOKENS.amber,
      fill: TOKENS.surface,
      accent: TOKENS.amberFill,
      accentText: TOKENS.amberText,
      highlight: false,
    },
    {
      at: 315,
      category: "Agents ↔ Gardeners",
      primitive: revealProposal ? "MCP Intents" : "?",
      detail: revealProposal
        ? "An MCP extension for spaces\nowned by a Gardener agent"
        : "How do agents talk to Gardeners\nwith authority over a space?",
      stroke: TOKENS.indigo,
      fill: "#F4F4FE",
      accent: TOKENS.indigoFill,
      accentText: TOKENS.indigoText,
      highlight: true,
    },
  ];

  return (
    <>
      {titleOpacity > 0.01 && (
        <div
          style={{
            position: "absolute",
            inset: 0,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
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
            MCP Extension Proposal
          </div>
          <div
            style={{
              fontFamily: TOKENS.fontDisplay,
              fontSize: 78,
              fontWeight: 700,
              color: TOKENS.ink,
              lineHeight: 1.02,
            }}
          >
            MCP Intents
          </div>
          <div style={{ marginTop: 8 }}>
            <SketchUnderline width={380} color={TOKENS.indigo} drawProgress={underlineP} seed={11} />
          </div>
          <div style={{ fontSize: 23, color: TOKENS.inkMuted, marginTop: 18 }}>
            How agents collaborate with Gardeners across shared spaces
          </div>
        </div>
      )}

      {stageOpacity > 0.01 && (
        <div
          style={{
            position: "absolute",
            inset: 0,
            padding: "94px 56px 96px",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            opacity: stageOpacity,
            zIndex: 10,
          }}
        >
          <div style={{ fontFamily: TOKENS.fontDisplay, fontSize: 46, fontWeight: 700, color: TOKENS.ink }}>
            How Agents Communicate
          </div>

          <div style={{ display: "flex", gap: 34, marginTop: 44, alignItems: "stretch" }}>
            {cards.map((c, idx) => {
              const p = spring({
                frame: Math.max(0, f - c.at),
                fps,
                config: { damping: 15, stiffness: 120 },
              });
              const revealPop =
                c.highlight && revealProposal
                  ? spring({
                      frame: Math.max(0, f - 425),
                      fps,
                      config: { damping: 13, stiffness: 160 },
                    })
                  : 1;

              return (
                <div
                  key={c.category}
                  style={{
                    opacity: p,
                    transform: `translateY(${(1 - p) * 20}px) scale(${c.highlight && revealProposal ? 1.03 : 1})`,
                  }}
                >
                  <SketchBox
                    width={356}
                    height={316}
                    fill={c.fill}
                    fillStyle="solid"
                    stroke={c.stroke}
                    strokeWidth={c.highlight ? 3.0 : 2.1}
                    drawProgress={p}
                    padding="28px 22px"
                    seed={110 + idx * 13}
                  >
                    <div
                      style={{
                        display: "flex",
                        flexDirection: "column",
                        height: "100%",
                        justifyContent: "space-between",
                        alignItems: "center",
                        textAlign: "center",
                      }}
                    >
                      <div
                        style={{
                          fontFamily: TOKENS.fontMono,
                          fontSize: 15,
                          fontWeight: 700,
                          color: c.highlight ? TOKENS.indigoText : TOKENS.inkMuted,
                        }}
                      >
                        {c.category}
                      </div>

                      <div style={{ transform: `scale(${0.92 + revealPop * 0.08})` }}>
                        <CrayonHighlight
                          color={c.accent}
                          textColor={c.accentText}
                          drawProgress={p}
                          style={{
                            fontFamily: TOKENS.fontDisplay,
                            fontSize: c.primitive === "?" ? 58 : 42,
                            padding: c.primitive === "?" ? "0px 26px" : "4px 18px",
                          }}
                        >
                          {c.primitive}
                        </CrayonHighlight>
                      </div>

                      <div
                        style={{
                          fontSize: 18,
                          color: TOKENS.inkMuted,
                          lineHeight: 1.45,
                          whiteSpace: "pre-line",
                        }}
                      >
                        {c.detail}
                      </div>
                    </div>
                  </SketchBox>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </>
  );
};

// ============================================================================
// SCENE 2 — WHY MCP INTENTS MATTERS (0:20–0:55, 1050 frames = 35s)
// Phase A (0..780, 26s): Direct writes + 3 crystal-clear visual failure reasons!
// Phase B (780..1050, 9s): Gardener Agent drops in as the gatekeeper!
// ============================================================================
const Scene2WhyMcpIntents: React.FC<{ f: number; fps: number }> = ({ f, fps }) => {
  const showIntents = f >= 900;

  const callers = [
    { label: "Claude", sub: "Frontier assistant" },
    { label: "OpenAI", sub: "ChatGPT / Codex" },
    { label: "Grok", sub: "Fast web agent" },
    { label: "Cheap Models", sub: "Small Llama / DeepSeek" },
  ];

  // Three explicit "Why direct writes fail" callouts that appear cleanly in the center during Phase A
  const painPoints = [
    {
      at: 210,
      num: "1",
      title: "Entropy at scale",
      sub: "Duplicate pages, stale facts & silent overwrites",
    },
    {
      at: 425,
      num: "2",
      title: "Uneven external models",
      sub: "Prevent badness at the gate — don't clean it up later",
    },
    {
      at: 675,
      num: "3",
      title: "Hidden workspace context",
      sub: "Your space knows its own DBs & unwritten rules best",
    },
  ];

  const directArrowP = interpolate(f, [24, 78], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.cubic),
  });
  const arrowSoften = interpolate(f, [195, 235], [1, 0.14], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const phaseAFade = interpolate(f, [880, 910], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const shieldP = spring({
    frame: Math.max(0, f - 910),
    fps,
    config: { damping: 14, stiffness: 120 },
  });
  const intentArrowP = interpolate(f, [945, 995], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.cubic),
  });
  const commitArrowP = interpolate(f, [1015, 1065], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.cubic),
  });

  return (
    <div style={{ position: "absolute", inset: 0, zIndex: 10 }}>
      <div
        style={{
          position: "absolute",
          top: 60,
          left: 0,
          right: 0,
          textAlign: "center",
        }}
      >
        <div style={{ fontFamily: TOKENS.fontDisplay, fontSize: 44, fontWeight: 700, color: TOKENS.ink }}>
          {showIntents
            ? "MCP Intents: Protect your garden at the gate"
            : "Why Direct MCP Writes Break Down at Scale"}
        </div>
      </div>

      {/* Left Column: External Callers */}
      <div
        style={{
          position: "absolute",
          left: 44,
          top: 148,
          display: "flex",
          flexDirection: "column",
          gap: 16,
        }}
      >
        {callers.map((c, i) => {
          const cp = spring({
            frame: Math.max(0, f - i * 10),
            fps,
            config: { damping: 16, stiffness: 130 },
          });
          return (
            <div key={c.label} style={{ opacity: cp, transform: `translateX(${(1 - cp) * -18}px)` }}>
              <SketchBox
                width={232}
                height={92}
                fill={TOKENS.stickyYellow}
                fillStyle="solid"
                stroke={TOKENS.ink}
                strokeWidth={2}
                padding="12px 16px"
                seed={200 + i}
              >
                <div style={{ fontFamily: TOKENS.fontDisplay, fontSize: 28, fontWeight: 700, lineHeight: 1.05 }}>
                  {c.label}
                </div>
                <div style={{ fontSize: 13.5, color: TOKENS.inkMuted, marginTop: 3 }}>{c.sub}</div>
              </SketchBox>
            </div>
          );
        })}
      </div>

      {/* Phase A: Direct Red Arrows (softening cleanly behind cards) + The 3 Clear Pain Points */}
      {phaseAFade > 0.01 && (
        <div style={{ opacity: phaseAFade }}>
          <div style={{ position: "relative", zIndex: 5, opacity: arrowSoften }}>
            {[194, 302, 410, 518].map((y, idx) => (
              <SketchArrow
                key={y}
                x1={286}
                y1={y}
                x2={896}
                y2={356 + (idx - 1.5) * 44}
                curveY={idx < 2 ? -10 : 10}
                stroke={TOKENS.red}
                strokeWidth={2.3}
                drawProgress={directArrowP}
                label={idx === 0 ? "direct CRUD writes (if authorized)" : undefined}
                labelOffsetY={-42}
                labelBg={TOKENS.redFill}
                labelColor={TOKENS.redText}
                seed={240 + idx}
              />
            ))}
          </div>

          {/* 3 crisp hand-drawn problem callout pills cleanly IN FRONT of softened arrows */}
          <div
            style={{
              position: "absolute",
              left: 344,
              top: 194,
              width: 492,
              display: "flex",
              flexDirection: "column",
              gap: 16,
              zIndex: 35,
            }}
          >
            {painPoints.map((pt, idx) => {
              const p = spring({
                frame: Math.max(0, f - pt.at),
                fps,
                config: { damping: 14, stiffness: 135 },
              });
              if (f < pt.at) return null;
              return (
                <div
                  key={pt.num}
                  style={{
                    opacity: p,
                    transform: `translateY(${(1 - p) * 14}px)`,
                  }}
                >
                  <SketchBox
                    width={492}
                    height={92}
                    fill="#FFF6F5"
                    fillStyle="solid"
                    stroke={TOKENS.red}
                    strokeWidth={2.3}
                    drawProgress={p}
                    padding="12px 18px"
                    seed={250 + idx * 7}
                  >
                    <div style={{ display: "flex", alignItems: "center", gap: 14, height: "100%" }}>
                      <div
                        style={{
                          width: 34,
                          height: 34,
                          borderRadius: 99,
                          backgroundColor: TOKENS.redFill,
                          border: `2px solid ${TOKENS.red}`,
                          color: TOKENS.redText,
                          fontFamily: TOKENS.fontDisplay,
                          fontSize: 24,
                          fontWeight: 700,
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          flexShrink: 0,
                        }}
                      >
                        {pt.num}
                      </div>
                      <div>
                        <div style={{ fontFamily: TOKENS.fontDisplay, fontSize: 27, fontWeight: 700, color: TOKENS.redText, lineHeight: 1.05 }}>
                          {pt.title}
                        </div>
                        <div style={{ fontSize: 15, color: TOKENS.ink, marginTop: 3 }}>{pt.sub}</div>
                      </div>
                    </div>
                  </SketchBox>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Phase B: Gardener Agent Shield drops in between */}
      {showIntents && (
        <>
          {[194, 302, 410, 518].map((y, idx) => (
            <SketchArrow
              key={`in-${y}`}
              x1={286}
              y1={y}
              x2={492}
              y2={356 + (idx - 1.5) * 38}
              curveY={idx < 2 ? -10 : 10}
              stroke={TOKENS.indigo}
              strokeWidth={2.4}
              drawProgress={intentArrowP}
              label={idx === 0 ? "MCP Intents" : undefined}
              labelOffsetY={-44}
              compact
              labelBg={TOKENS.indigoFill}
              labelColor={TOKENS.indigoText}
              seed={260 + idx}
            />
          ))}

          <div
            style={{
              position: "absolute",
              left: 498,
              top: 160,
              transform: `scale(${0.86 + shieldP * 0.14})`,
              opacity: shieldP,
            }}
          >
            <SketchBox
              width={266}
              height={388}
              fill="#F4F4FE"
              fillStyle="solid"
              stroke={TOKENS.indigo}
              strokeWidth={2.8}
              drawProgress={shieldP}
              padding="22px 18px"
              seed={280}
            >
              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  justifyContent: "space-between",
                  height: "100%",
                  textAlign: "center",
                }}
              >
                <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
                  <SketchShield size={66} drawProgress={shieldP} seed={281} />
                  <div
                    style={{
                      fontFamily: TOKENS.fontDisplay,
                      fontSize: 34,
                      fontWeight: 700,
                      color: TOKENS.indigoText,
                      marginTop: 6,
                      lineHeight: 1.02,
                    }}
                  >
                    Gardener Agent
                  </div>
                  <div style={{ fontSize: 13.5, color: TOKENS.inkMuted, marginTop: 3 }}>
                    MCP Intents Gate
                  </div>
                </div>

                <div style={{ display: "flex", flexDirection: "column", gap: 10, width: "100%" }}>
                  {["Prevents mess at gate", "Knows canonical DBs", "Handles clean writes"].map((t) => (
                    <div
                      key={t}
                      style={{
                        backgroundColor: TOKENS.surface,
                        border: `1.6px solid ${TOKENS.indigo}`,
                        borderRadius: 8,
                        padding: "6px 10px",
                        fontSize: 15,
                        color: TOKENS.ink,
                      }}
                    >
                      ✓ {t}
                    </div>
                  ))}
                </div>

                <div style={{ fontFamily: TOKENS.fontMono, fontSize: 12.5, color: TOKENS.indigoText, fontWeight: 700 }}>
                  Protects your context garden
                </div>
              </div>
            </SketchBox>
          </div>

          <SketchArrow
            x1={770}
            y1={356}
            x2={896}
            y2={356}
            curveY={-16}
            labelOffsetY={-30}
            compact
            stroke={TOKENS.green}
            strokeWidth={3.0}
            drawProgress={commitArrowP}
            label="clean write"
            labelBg={TOKENS.greenFill}
            labelColor={TOKENS.greenText}
            seed={295}
          />
        </>
      )}

      {/* Right Column: Private Context Garden / Shared State */}
      <div style={{ position: "absolute", left: 904, top: 184 }}>
        <SketchBox
          width={326}
          height={344}
          fill={TOKENS.surface}
          fillStyle="solid"
          stroke={showIntents ? TOKENS.green : TOKENS.red}
          strokeWidth={2.6}
          padding="24px 22px"
          seed={299}
        >
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              height: "100%",
              justifyContent: "space-between",
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <div style={{ fontFamily: TOKENS.fontDisplay, fontSize: 33, fontWeight: 700 }}>
                Context Garden
              </div>
              <SketchMark kind={showIntents ? "check" : "x"} size={34} seed={298} />
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              {["Notion / Company Wiki", "Codebase & Docs", "CRM & Customer Data", "Roadmap & Releases"].map(
                (item) => (
                  <div
                    key={item}
                    style={{
                      padding: "9px 12px",
                      borderRadius: 8,
                      backgroundColor: showIntents ? TOKENS.greenFill : TOKENS.redFill,
                      color: showIntents ? TOKENS.greenText : TOKENS.redText,
                      fontSize: 16,
                      fontWeight: 600,
                    }}
                  >
                    {item}
                  </div>
                ),
              )}
            </div>
          </div>
        </SketchBox>
      </div>
    </div>
  );
};

// ============================================================================
// SCENE 3 — BUILT DIRECTLY ON TOP OF MCP (0:55–1:21, 780 frames = 26s)
// ============================================================================
const Scene3BuiltOnMcp: React.FC<{ f: number; fps: number }> = ({ f, fps }) => {
  const hostP = spring({ frame: Math.max(0, f - 10), fps, config: { damping: 15, stiffness: 120 } });
  const serverP = spring({ frame: Math.max(0, f - 25), fps, config: { damping: 15, stiffness: 120 } });

  const toolArrowP = interpolate(f, [130, 195], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.cubic),
  });
  const extArrowP = interpolate(f, [295, 360], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.cubic),
  });
  const gardenerPop = spring({
    frame: Math.max(0, f - 485),
    fps,
    config: { damping: 14, stiffness: 130 },
  });
  const reuseP = interpolate(f, [580, 625], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <div style={{ position: "absolute", inset: 0, zIndex: 10 }}>
      <div style={{ position: "absolute", top: 60, left: 0, right: 0, textAlign: "center" }}>
        <div style={{ fontFamily: TOKENS.fontDisplay, fontSize: 46, fontWeight: 700, color: TOKENS.ink }}>
          Built Directly on Top of MCP
        </div>
      </div>

      {/* Left: Any MCP Host */}
      <div
        style={{
          position: "absolute",
          left: 56,
          top: 174,
          opacity: hostP,
          transform: `translateX(${(1 - hostP) * -16}px)`,
        }}
      >
        <SketchBox
          width={256}
          height={310}
          fill={TOKENS.stickyYellow}
          fillStyle="solid"
          stroke={TOKENS.ink}
          strokeWidth={2.4}
          drawProgress={hostP}
          padding="24px 20px"
          seed={301}
        >
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              height: "100%",
              justifyContent: "space-between",
              alignItems: "center",
              textAlign: "center",
            }}
          >
            <div>
              <div style={{ fontFamily: TOKENS.fontDisplay, fontSize: 34, fontWeight: 700, lineHeight: 1.05 }}>
                Any MCP Host
              </div>
              <div style={{ fontSize: 15, color: TOKENS.inkMuted, marginTop: 4 }}>
                External Agents
              </div>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: 10, width: "100%" }}>
              {["Claude Code", "Cursor", "Codex & Custom"].map((h) => (
                <div
                  key={h}
                  style={{
                    backgroundColor: TOKENS.surface,
                    border: `1.5px solid ${TOKENS.ink}`,
                    borderRadius: 7,
                    padding: "7px 10px",
                    fontSize: 16.5,
                    color: TOKENS.ink,
                  }}
                >
                  {h}
                </div>
              ))}
            </div>
          </div>
        </SketchBox>
      </div>

      {/* Center: Day-1 Bridge (Green) + Native Extension for Host UX (Indigo) */}
      <SketchArrow
        x1={322}
        y1={260}
        x2={748}
        y2={260}
        curveY={-18}
        labelOffsetY={-36}
        stroke={TOKENS.green}
        strokeWidth={2.8}
        drawProgress={toolArrowP}
        label="Day-1 Tool Bridge (works today!)"
        sublabel="just 3 standard MCP tools"
        labelBg={TOKENS.greenFill}
        labelColor={TOKENS.greenText}
        seed={312}
      />

      <SketchArrow
        x1={322}
        y1={394}
        x2={748}
        y2={394}
        curveY={18}
        labelOffsetY={36}
        stroke={TOKENS.indigo}
        strokeWidth={2.8}
        drawProgress={extArrowP}
        label="Native MCP Extension"
        sublabel="uniform host UI for diffs & approvals"
        labelBg={TOKENS.indigoFill}
        labelColor={TOKENS.indigoText}
        seed={311}
      />

      {/* Right: MCP Server hosting your Gardener Agent */}
      <div
        style={{
          position: "absolute",
          left: 758,
          top: 154,
          opacity: serverP,
          transform: `translateX(${(1 - serverP) * 16}px)`,
        }}
      >
        <SketchBox
          width={464}
          height={350}
          fill={TOKENS.surface}
          fillStyle="solid"
          stroke={TOKENS.ink}
          strokeWidth={2.6}
          drawProgress={serverP}
          padding="20px 24px"
          seed={320}
        >
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              height: "100%",
              justifyContent: "space-between",
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
              <div style={{ fontFamily: TOKENS.fontDisplay, fontSize: 34, fontWeight: 700, color: TOKENS.ink }}>
                MCP Server
              </div>
              <span style={{ fontFamily: TOKENS.fontMono, fontSize: 13, color: TOKENS.inkMuted }}>
                e.g. Notion / CRM / Git
              </span>
            </div>

            <div style={{ opacity: gardenerPop, transform: `scale(${0.92 + gardenerPop * 0.08})` }}>
              <SketchBox
                width={408}
                height={176}
                fill="#F4F4FE"
                fillStyle="solid"
                stroke={TOKENS.indigo}
                strokeWidth={2.4}
                drawProgress={gardenerPop}
                padding="16px 18px"
                seed={325}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 16, height: "100%" }}>
                  <SketchShield size={56} drawProgress={gardenerPop} seed={326} />
                  <div>
                    <div
                      style={{
                        fontFamily: TOKENS.fontDisplay,
                        fontSize: 31,
                        fontWeight: 700,
                        color: TOKENS.indigoText,
                        lineHeight: 1.05,
                      }}
                    >
                      Your Gardener Agent
                    </div>
                    <div style={{ fontSize: 16.5, color: TOKENS.ink, marginTop: 6, lineHeight: 1.38 }}>
                      Runs right on the server.
                      <br />
                      Reviews requests, checks rules, and updates your space.
                    </div>
                  </div>
                </div>
              </SketchBox>
            </div>

            <div
              style={{
                display: "flex",
                justifyContent: "center",
                alignItems: "center",
                gap: 10,
                fontSize: 16,
                color: TOKENS.greenText,
                fontWeight: 700,
              }}
            >
              <span>↓ owns writes to</span>
              <CrayonHighlight color={TOKENS.greenFill} textColor={TOKENS.greenText} style={{ fontSize: 16 }}>
                Your Shared Space
              </CrayonHighlight>
            </div>
          </div>
        </SketchBox>
      </div>

      {/* Quiet bottom strip: Auth & Tasks ride on MCP */}
      <div
        style={{
          position: "absolute",
          bottom: 92,
          left: 0,
          right: 0,
          display: "flex",
          justifyContent: "center",
          alignItems: "center",
          gap: 18,
          opacity: reuseP,
          fontSize: 18,
          color: TOKENS.inkMuted,
        }}
      >
        <span>Built-in MCP reuse:</span>
        <CrayonHighlight color={TOKENS.blueFill} textColor={TOKENS.blueText} style={{ fontSize: 17.5, padding: "3px 12px" }}>
          MCP OAuth (auth &amp; identity)
        </CrayonHighlight>
        <span>·</span>
        <CrayonHighlight color={TOKENS.amberFill} textColor={TOKENS.amberText} style={{ fontSize: 17.5, padding: "3px 12px" }}>
          MCP Tasks (async human approvals)
        </CrayonHighlight>
      </div>
    </div>
  );
};

// ============================================================================
// SCENE 4 — JUST THREE PRIMITIVES (1:21–1:37, 480 frames = 16s)
// ============================================================================
const Scene4ThreePrimitives: React.FC<{ f: number; fps: number }> = ({ f, fps }) => {
  const primitives = [
    {
      num: "1",
      name: "get_context",
      sub: "Read",
      desc: "Ask for curated facts, rules & current versions",
      at: 55,
      color: TOKENS.blue,
      fill: TOKENS.blueFill,
      text: TOKENS.blueText,
    },
    {
      num: "2",
      name: "propose",
      sub: "Write Intent",
      desc: "Send what you want to change, why & any proof",
      at: 170,
      color: TOKENS.indigo,
      fill: TOKENS.indigoFill,
      text: TOKENS.indigoText,
    },
    {
      num: "3",
      name: "respond",
      sub: "Follow-up",
      desc: "Accept a counter-proposal, attach proof, or cancel",
      at: 340,
      color: TOKENS.amber,
      fill: TOKENS.amberFill,
      text: TOKENS.amberText,
    },
  ];

  const outcomes = [
    { name: "accepted", color: TOKENS.green, fill: TOKENS.greenFill, text: TOKENS.greenText },
    { name: "adapted", color: TOKENS.indigo, fill: TOKENS.indigoFill, text: TOKENS.indigoText },
    { name: "negotiating", color: TOKENS.amber, fill: TOKENS.amberFill, text: TOKENS.amberText },
    { name: "rejected", color: TOKENS.red, fill: TOKENS.redFill, text: TOKENS.redText },
  ];

  const outcomesP = spring({ frame: Math.max(0, f - 245), fps, config: { damping: 14, stiffness: 130 } });

  return (
    <div style={{ position: "absolute", inset: 0, zIndex: 10 }}>
      <div style={{ position: "absolute", top: 64, left: 0, right: 0, textAlign: "center" }}>
        <div style={{ fontFamily: TOKENS.fontDisplay, fontSize: 48, fontWeight: 700, color: TOKENS.ink }}>
          Just Three Primitives
        </div>
      </div>

      <div
        style={{
          position: "absolute",
          top: 164,
          left: 64,
          right: 64,
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
        }}
      >
        {primitives.map((pr, idx) => {
          const lit = f >= pr.at;
          const p = spring({
            frame: Math.max(0, f - pr.at),
            fps,
            config: { damping: 14, stiffness: 135 },
          });
          return (
            <div key={pr.name} style={{ opacity: lit ? 1 : 0.2 }}>
              <SketchBox
                width={344}
                height={272}
                fill={lit ? pr.fill : TOKENS.surface}
                fillStyle="solid"
                stroke={lit ? pr.color : TOKENS.pencilLine}
                strokeWidth={lit ? 2.8 : 2.0}
                drawProgress={lit ? p : 1}
                padding="24px 22px"
                seed={410 + idx * 17}
              >
                <div
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    height: "100%",
                    justifyContent: "space-between",
                    alignItems: "center",
                    textAlign: "center",
                  }}
                >
                  <div
                    style={{
                      width: 44,
                      height: 44,
                      borderRadius: 99,
                      border: `2.4px solid ${pr.color}`,
                      backgroundColor: TOKENS.surface,
                      color: pr.text,
                      fontFamily: TOKENS.fontDisplay,
                      fontSize: 30,
                      fontWeight: 700,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    {pr.num}
                  </div>

                  <div>
                    <div
                      style={{
                        fontFamily: TOKENS.fontMono,
                        fontSize: 28,
                        fontWeight: 800,
                        color: pr.text,
                      }}
                    >
                      {pr.name}
                    </div>
                    <div style={{ fontSize: 16, color: TOKENS.inkMuted, marginTop: 4 }}>{pr.sub}</div>
                  </div>

                  <div style={{ fontSize: 18, color: TOKENS.ink, lineHeight: 1.4 }}>{pr.desc}</div>
                </div>
              </SketchBox>
            </div>
          );
        })}
      </div>

      {[0, 1].map((i) => {
        const x1 = 64 + i * 404 + 350;
        const x2 = x1 + 48;
        const p = interpolate(f, [primitives[i + 1].at - 10, primitives[i + 1].at + 20], [0, 1], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        });
        return (
          <SketchArrow
            key={i}
            x1={x1}
            y1={300}
            x2={x2}
            y2={300}
            stroke={TOKENS.ink}
            strokeWidth={2.5}
            drawProgress={p}
            seed={470 + i}
          />
        );
      })}

      <div
        style={{
          position: "absolute",
          top: 486,
          left: 0,
          right: 0,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: 14,
          opacity: outcomesP,
          transform: `translateY(${(1 - outcomesP) * 14}px)`,
        }}
      >
        <div style={{ fontSize: 17, color: TOKENS.inkMuted }}>
          Every <strong style={{ fontFamily: TOKENS.fontMono, color: TOKENS.indigoText }}>propose</strong> returns one of four outcomes:
        </div>
        <div style={{ display: "flex", gap: 18 }}>
          {outcomes.map((o) => (
            <span
              key={o.name}
              style={{
                fontFamily: TOKENS.fontMono,
                fontSize: 18,
                fontWeight: 800,
                backgroundColor: o.fill,
                border: `2px solid ${o.color}`,
                color: o.text,
                padding: "6px 18px",
                borderRadius: 9,
              }}
            >
              {o.name}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// SCENE 5 — SHARP NOTION EXAMPLE: AMBIGUOUS DBs + CROSS-TEAM CONFLICT
// (1:37–2:29, 1560 frames = 52s)
// Beat 1 (f: 0..560, ~18.5s): Audio sets up the messy Notion workspace (4 confusing DBs!)
//                             BEFORE any arrows draw!
// Beat 2 (f: 580..1460): 3 crisp MCP Intents turns play out!
// ============================================================================
const Scene5NotionExample: React.FC<{ f: number; fps: number }> = ({ f, fps }) => {
  const actorsP = spring({ frame: Math.max(0, f - 6), fps, config: { damping: 15, stiffness: 125 } });

  // Beat 1 (0..625): Show the 4 confusing Notion DBs in the center before arrows start!
  const setupCenterFade = interpolate(f, [600, 640], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const dbsAppear = spring({ frame: Math.max(0, f - 230), fps, config: { damping: 15, stiffness: 120 } });

  // Turn 1: get_context (f: 650..960)
  const t1ReqP = interpolate(f, [660, 720], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const t1ResP = interpolate(f, [780, 845], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });

  // Turn 2: propose -> negotiating (f: 970..1340)
  const t2ReqP = interpolate(f, [980, 1040], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const t2ResP = interpolate(f, [1145, 1215], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });

  // Turn 3: respond -> adapted (f: 1365..1610)
  const t3ReqP = interpolate(f, [1370, 1430], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const t3ResP = interpolate(f, [1475, 1540], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });

  const committed = f >= 1510;

  const confusingDbs = [
    { name: "Accounts (2024 Legacy)", tag: "stale!", bad: true },
    { name: "Enterprise Customers", tag: "canonical ★", bad: false },
    { name: "Sales Call Notes", tag: "unlinked dump", bad: true },
    { name: "Q3 Launch Tracker", tag: "SSO: Sept 22 (Eng)", bad: false },
  ];

  return (
    <div style={{ position: "absolute", inset: 0, zIndex: 10 }}>
      <div style={{ position: "absolute", top: 54, left: 0, right: 0, textAlign: "center" }}>
        <div style={{ fontFamily: TOKENS.fontDisplay, fontSize: 43, fontWeight: 700, color: TOKENS.ink }}>
          Example: Logging a Call into a Real Notion Workspace
        </div>
      </div>

      {/* Left Column: External Assistant Sticky Note */}
      <div style={{ position: "absolute", left: 36, top: 124, opacity: actorsP }}>
        <SketchBox
          width={214}
          height={468}
          fill={TOKENS.stickyYellow}
          fillStyle="solid"
          stroke={TOKENS.ink}
          strokeWidth={2.4}
          drawProgress={actorsP}
          padding="18px 15px"
          seed={510}
        >
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              height: "100%",
              justifyContent: "space-between",
              textAlign: "center",
            }}
          >
            <div>
              <div style={{ fontFamily: TOKENS.fontDisplay, fontSize: 30, fontWeight: 700, lineHeight: 1.05 }}>
                Call Assistant
              </div>
              <div style={{ fontSize: 14, color: TOKENS.inkMuted, marginTop: 4 }}>
                External Agent
              </div>
            </div>

            <div style={{ fontSize: 17.5, color: TOKENS.ink, lineHeight: 1.38 }}>
              “Log that Acme wants Okta SSO, and move launch to Oct 15.”
            </div>

            <div
              style={{
                fontFamily: TOKENS.fontMono,
                fontSize: 12,
                backgroundColor: TOKENS.surface,
                border: `1.5px solid ${TOKENS.ink}`,
                borderRadius: 7,
                padding: "8px 8px",
                color: TOKENS.inkMuted,
                lineHeight: 1.45,
              }}
            >
              Doesn&apos;t know which DB
              <br />
              is canonical or what
              <br />
              Eng just changed!
            </div>
          </div>
        </SketchBox>
      </div>

      {/* Right Column: Notion Gardener + Live State */}
      <div style={{ position: "absolute", left: 966, top: 124, opacity: actorsP }}>
        <SketchBox
          width={278}
          height={468}
          fill="#F4F4FE"
          fillStyle="solid"
          stroke={committed ? TOKENS.green : TOKENS.indigo}
          strokeWidth={2.6}
          drawProgress={actorsP}
          padding="18px 16px"
          seed={511}
        >
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              height: "100%",
              justifyContent: "space-between",
              alignItems: "center",
              textAlign: "center",
            }}
          >
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
              <SketchShield size={52} drawProgress={actorsP} seed={512} />
              <div
                style={{
                  fontFamily: TOKENS.fontDisplay,
                  fontSize: 31,
                  fontWeight: 700,
                  color: TOKENS.indigoText,
                  marginTop: 4,
                  lineHeight: 1.04,
                }}
              >
                Notion Gardener
              </div>
              <div style={{ fontSize: 13.5, color: TOKENS.inkMuted }}>Knows canonical layout</div>
            </div>

            <div
              style={{
                width: "100%",
                backgroundColor: TOKENS.surface,
                border: `1.8px solid ${committed ? TOKENS.green : TOKENS.indigo}`,
                borderRadius: 9,
                padding: "11px 12px",
                textAlign: "left",
                fontFamily: TOKENS.fontMono,
                fontSize: 12,
                lineHeight: 1.65,
              }}
            >
              <div style={{ fontWeight: 700, color: TOKENS.indigoText }}>Enterprise Customers ★</div>
              <div style={{ color: committed ? TOKENS.greenText : TOKENS.ink }}>
                Acme: {committed ? "+ Okta SSO note ✓" : "canonical page"}
              </div>
              <div style={{ fontWeight: 700, color: TOKENS.ink, marginTop: 6 }}>Q3 Launch Tracker</div>
              <div>
                SSO:{" "}
                <strong style={{ color: committed ? TOKENS.greenText : TOKENS.ink }}>
                  {committed ? "Sept 22 (kept)" : "Sept 22 (Eng)"}
                </strong>
              </div>
              {committed && (
                <div style={{ color: TOKENS.amberText, fontWeight: 700 }}>
                  ⚑ Conflict logged: Oct 15
                </div>
              )}
            </div>

            <div
              style={{
                fontFamily: TOKENS.fontMono,
                fontSize: 12.5,
                fontWeight: 700,
                padding: "6px 12px",
                borderRadius: 8,
                backgroundColor: committed ? TOKENS.greenFill : TOKENS.paperShade,
                color: committed ? TOKENS.greenText : TOKENS.inkMuted,
                border: `1.6px solid ${committed ? TOKENS.green : TOKENS.pencilLine}`,
              }}
            >
              {committed ? "✓ Right DB · No Clobber" : "4 DBs behind the scenes"}
            </div>
          </div>
        </SketchBox>
      </div>

      {/* BEAT 1 CENTER (before arrows): Visually show the 4 confusing Notion DBs! */}
      {setupCenterFade > 0.01 && f >= 200 && (
        <div
          style={{
            position: "absolute",
            left: 292,
            top: 158,
            width: 632,
            opacity: setupCenterFade * dbsAppear,
            transform: `translateY(${(1 - dbsAppear) * 14}px)`,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: 14,
          }}
        >
          <div style={{ fontFamily: TOKENS.fontDisplay, fontSize: 32, fontWeight: 700, color: TOKENS.redText }}>
            What an outside agent sees in Notion:
          </div>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "1fr 1fr",
              gap: 14,
              width: "100%",
            }}
          >
            {confusingDbs.map((db, idx) => (
              <SketchBox
                key={db.name}
                width={308}
                height={102}
                fill={db.bad ? "#FFF6F5" : "#F4F4FE"}
                fillStyle="solid"
                stroke={db.bad ? TOKENS.red : TOKENS.indigo}
                strokeWidth={2.1}
                drawProgress={dbsAppear}
                padding="14px 16px"
                seed={560 + idx * 7}
              >
                <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", height: "100%" }}>
                  <div style={{ fontSize: 18, fontWeight: 700, color: TOKENS.ink }}>
                    📁 {db.name}
                  </div>
                  <div
                    style={{
                      fontFamily: TOKENS.fontMono,
                      fontSize: 13,
                      fontWeight: 700,
                      color: db.bad ? TOKENS.redText : TOKENS.indigoText,
                    }}
                  >
                    {db.tag}
                  </div>
                </div>
              </SketchBox>
            ))}
          </div>
          <div style={{ fontSize: 17.5, color: TOKENS.inkMuted, marginTop: 6, textAlign: "center" }}>
            Strict tool schemas can&apos;t tell an outside agent which DB is canonical — or what Eng just edited.
          </div>
        </div>
      )}

      {/* BEAT 2 CENTER: 3 Clean Horizontal MCP Intents Turn Lanes */}
      <SketchArrow
        x1={258}
        y1={174}
        x2={956}
        y2={174}
        curveY={-8}
        labelOffsetY={-26}
        stroke={TOKENS.blue}
        strokeWidth={2.5}
        drawProgress={t1ReqP}
        label="1. get_context('Acme launch & Okta SSO')"
        labelBg={TOKENS.blueFill}
        labelColor={TOKENS.blueText}
        seed={521}
      />
      <SketchArrow
        x1={956}
        y1={230}
        x2={258}
        y2={230}
        curveY={8}
        labelOffsetY={24}
        stroke={TOKENS.blue}
        strokeWidth={2.3}
        drawProgress={t1ResP}
        label="Canonical Acme page · Q3 Tracker: SSO Sept 22 (Eng)"
        labelBg={TOKENS.surface}
        labelColor={TOKENS.blueText}
        seed={522}
      />

      <SketchArrow
        x1={258}
        y1={336}
        x2={956}
        y2={336}
        curveY={-8}
        labelOffsetY={-26}
        stroke={TOKENS.indigo}
        strokeWidth={2.5}
        drawProgress={t2ReqP}
        label="2. propose('Log Okta SSO note + move launch to Oct 15')"
        labelBg={TOKENS.indigoFill}
        labelColor={TOKENS.indigoText}
        seed={523}
      />
      <SketchArrow
        x1={956}
        y1={392}
        x2={258}
        y2={392}
        curveY={8}
        labelOffsetY={24}
        stroke={TOKENS.amber}
        strokeWidth={2.5}
        drawProgress={t2ResP}
        label="NEGOTIATING · log note on Acme + keep Sept 22 + flag conflict?"
        labelBg={TOKENS.amberFill}
        labelColor={TOKENS.amberText}
        seed={524}
      />

      <SketchArrow
        x1={258}
        y1={498}
        x2={956}
        y2={498}
        curveY={-8}
        labelOffsetY={-26}
        stroke={TOKENS.green}
        strokeWidth={2.6}
        drawProgress={t3ReqP}
        label="3. respond(action: 'accept_counter')"
        labelBg={TOKENS.greenFill}
        labelColor={TOKENS.greenText}
        seed={525}
      />
      <SketchArrow
        x1={956}
        y1={554}
        x2={258}
        y2={554}
        curveY={8}
        labelOffsetY={24}
        stroke={TOKENS.green}
        strokeWidth={2.6}
        drawProgress={t3ResP}
        label="ADAPTED · note in canonical DB · Sept 22 kept · conflict flagged ✓"
        labelBg={TOKENS.greenFill}
        labelColor={TOKENS.greenText}
        seed={526}
      />
    </div>
  );
};
