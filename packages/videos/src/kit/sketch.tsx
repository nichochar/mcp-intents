import React, { useMemo } from "react";
import { RoughGenerator } from "roughjs/bin/generator.js";
import { staticFile } from "remotion";
import { TOKENS } from "./tokens.js";

const generator = new RoughGenerator();

/**
 * Loads Excalidraw's open-source Virgil + Caveat + Patrick Hand fonts cleanly inside Remotion.
 */
export const SketchFonts: React.FC = () => (
  <style>{`
    @font-face {
      font-family: "Virgil";
      src: url("${staticFile("fonts/Virgil.woff2")}") format("woff2");
      font-weight: 400;
      font-style: normal;
      font-display: block;
    }
    @font-face {
      font-family: "CaveatBold";
      src: url("${staticFile("fonts/CaveatBold.woff2")}") format("woff2");
      font-weight: 700;
      font-style: normal;
      font-display: block;
    }
    @font-face {
      font-family: "PatrickHand";
      src: url("${staticFile("fonts/PatrickHand.woff2")}") format("woff2");
      font-weight: 400;
      font-style: normal;
      font-display: block;
    }
  `}</style>
);

/**
 * Hand-drawn RoughJS rectangle with optional crayon hachure/solid fill and smooth draw-on animation.
 */
export const SketchBox: React.FC<{
  width: number;
  height: number;
  fill?: string;
  fillStyle?: "hachure" | "solid" | "zigzag" | "cross-hatch";
  stroke?: string;
  strokeWidth?: number;
  roughness?: number;
  hachureGap?: number;
  seed?: number;
  drawProgress?: number; // 0..1
  padding?: string;
  style?: React.CSSProperties;
  children?: React.ReactNode;
}> = ({
  width,
  height,
  fill = TOKENS.surface,
  fillStyle = "solid",
  stroke = TOKENS.ink,
  strokeWidth = 2.1,
  roughness = 1.45,
  hachureGap = 7,
  seed = 11,
  drawProgress = 1,
  padding = "14px 16px",
  style,
  children,
}) => {
  const pad = 4;
  const paths = useMemo(() => {
    const drawable = generator.rectangle(pad, pad, width - pad * 2, height - pad * 2, {
      fill,
      fillStyle,
      stroke,
      strokeWidth,
      roughness,
      bowing: 1.35,
      hachureAngle: -41,
      hachureGap,
      fillWeight: 2.2,
      seed,
    });
    return generator.toPaths(drawable);
  }, [width, height, fill, fillStyle, stroke, strokeWidth, roughness, hachureGap, seed]);

  const p = Math.max(0, Math.min(1, drawProgress));

  return (
    <div
      style={{
        position: "relative",
        width,
        height,
        fontFamily: TOKENS.fontSketch,
        ...style,
      }}
    >
      <svg
        width={width}
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        style={{
          position: "absolute",
          inset: 0,
          overflow: "visible",
          pointerEvents: "none",
          zIndex: 0,
        }}
      >
        {paths.map((info, idx) => {
          const isFillPath = info.fill !== "none" || info.stroke === fill;
          if (!isFillPath) return null;
          return (
            <path
              key={`f-${idx}`}
              d={info.d}
              fill={info.fill}
              stroke={info.stroke}
              strokeWidth={info.strokeWidth}
              strokeLinecap="round"
              strokeLinejoin="round"
              opacity={Math.min(1, p * 1.4)}
            />
          );
        })}
      </svg>
      <div
        style={{
          position: "relative",
          zIndex: 1,
          width: "100%",
          height: "100%",
          padding,
          boxSizing: "border-box",
          opacity: Math.min(1, p * 1.6),
        }}
      >
        {children}
      </div>
      <svg
        width={width}
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        style={{
          position: "absolute",
          inset: 0,
          overflow: "visible",
          pointerEvents: "none",
          zIndex: 2,
        }}
      >
        {paths.map((info, idx) => {
          const isFillPath = info.fill !== "none" || info.stroke === fill;
          if (isFillPath) return null;
          return (
            <path
              key={`s-${idx}`}
              d={info.d}
              fill="none"
              stroke={info.stroke}
              strokeWidth={info.strokeWidth}
              strokeLinecap="round"
              strokeLinejoin="round"
              pathLength={1}
              strokeDasharray={1}
              strokeDashoffset={1 - p}
            />
          );
        })}
      </svg>
    </div>
  );
};

/**
 * Animated hand-drawn curved or straight Excalidraw arrow with sketched arrowhead and pill label.
 */
export const SketchArrow: React.FC<{
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  curveY?: number;
  stroke?: string;
  strokeWidth?: number;
  seed?: number;
  drawProgress?: number; // 0..1
  label?: string;
  labelBg?: string;
  labelColor?: string;
  sublabel?: string;
  labelOffsetY?: number;
  compact?: boolean;
}> = ({
  x1,
  y1,
  x2,
  y2,
  curveY = 0,
  stroke = TOKENS.ink,
  strokeWidth = 2.6,
  seed = 31,
  drawProgress = 1,
  label,
  labelBg = TOKENS.paper,
  labelColor = TOKENS.ink,
  sublabel,
  labelOffsetY = -28,
  compact = false,
}) => {
  const p = Math.max(0, Math.min(1, drawProgress));
  const mx = (x1 + x2) / 2;
  const my = (y1 + y2) / 2 + curveY;

  const { shaftPaths, headPaths } = useMemo(() => {
    const shaftD = `M ${x1} ${y1} Q ${mx} ${my} ${x2} ${y2}`;
    const shaftDraw = generator.path(shaftD, {
      stroke,
      strokeWidth,
      roughness: 1.4,
      bowing: 1.2,
      seed,
    });
    // Angle at end of quadratic curve (from control point to end point)
    const angle = Math.atan2(y2 - my, x2 - mx);
    const headLen = 14;
    const spread = 0.52;
    const hx1 = x2 - headLen * Math.cos(angle - spread);
    const hy1 = y2 - headLen * Math.sin(angle - spread);
    const hx2 = x2 - headLen * Math.cos(angle + spread);
    const hy2 = y2 - headLen * Math.sin(angle + spread);

    const h1 = generator.line(hx1, hy1, x2, y2, { stroke, strokeWidth, roughness: 1.1, seed: seed + 1 });
    const h2 = generator.line(hx2, hy2, x2, y2, { stroke, strokeWidth, roughness: 1.1, seed: seed + 2 });

    return {
      shaftPaths: generator.toPaths(shaftDraw),
      headPaths: [...generator.toPaths(h1), ...generator.toPaths(h2)],
    };
  }, [x1, y1, x2, y2, mx, my, stroke, strokeWidth, seed]);

  if (p <= 0.01) return null;

  const headOpacity = p > 0.72 ? (p - 0.72) / 0.28 : 0;
  const labelOpacity = p > 0.28 ? Math.min(1, (p - 0.28) / 0.35) : 0;

  return (
    <div style={{ position: "absolute", inset: 0, pointerEvents: "none", zIndex: 25 }}>
      <svg width="1280" height="720" viewBox="0 0 1280 720" style={{ position: "absolute", inset: 0 }}>
        {shaftPaths.map((info, i) => (
          <path
            key={`s-${i}`}
            d={info.d}
            fill="none"
            stroke={info.stroke}
            strokeWidth={info.strokeWidth}
            strokeLinecap="round"
            pathLength={1}
            strokeDasharray={1}
            strokeDashoffset={1 - p}
          />
        ))}
        {headOpacity > 0 &&
          headPaths.map((info, i) => (
            <path
              key={`h-${i}`}
              d={info.d}
              fill="none"
              stroke={info.stroke}
              strokeWidth={info.strokeWidth}
              strokeLinecap="round"
              opacity={headOpacity}
            />
          ))}
      </svg>

      {label && (
        <div
          style={{
            position: "absolute",
            left: mx,
            top: (y1 + y2) / 2 + curveY * 0.5 + labelOffsetY,
            transform: "translate(-50%, -50%)",
            opacity: labelOpacity,
            backgroundColor: labelBg,
            color: labelColor,
            fontFamily: TOKENS.fontSketch,
            fontSize: compact ? 13.5 : 15.5,
            fontWeight: 600,
            padding: compact ? "3px 9px" : "4px 11px",
            borderRadius: 8,
            border: `2px solid ${stroke}`,
            whiteSpace: "nowrap",
            textAlign: "center",
            boxShadow: "0 2px 8px rgba(34,32,30,0.08)",
          }}
        >
          <div>{label}</div>
          {sublabel && (
            <div style={{ fontSize: compact ? 10.5 : 11.5, opacity: 0.82, fontFamily: TOKENS.fontMono }}>
              {sublabel}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

/**
 * Crayon highlighter swipe behind focal text/values (draws smoothly left-to-right).
 */
export const CrayonHighlight: React.FC<{
  color: string;
  textColor?: string;
  drawProgress?: number;
  seed?: number;
  children: React.ReactNode;
  style?: React.CSSProperties;
}> = ({ color, textColor, drawProgress = 1, children, style }) => {
  const p = Math.max(0, Math.min(1, drawProgress));
  return (
    <span
      style={{
        position: "relative",
        display: "inline-block",
        padding: "1px 8px",
        color: textColor ?? TOKENS.ink,
        fontWeight: 700,
        ...style,
      }}
    >
      <span
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          top: 1,
          bottom: 1,
          backgroundColor: color,
          borderRadius: "6px 10px 5px 9px",
          transform: `scaleX(${p}) rotate(-0.8deg)`,
          transformOrigin: "left center",
          zIndex: 0,
        }}
      />
      <span style={{ position: "relative", zIndex: 1 }}>{children}</span>
    </span>
  );
};

/**
 * Hand-drawn crayon underline that sweeps smoothly under a heading.
 */
export const SketchUnderline: React.FC<{
  width: number;
  color: string;
  drawProgress?: number;
  seed?: number;
}> = ({ width, color, drawProgress = 1, seed = 44 }) => {
  const paths = useMemo(() => {
    const d = generator.line(2, 6, width - 2, 5, {
      stroke: color,
      strokeWidth: 4.5,
      roughness: 1.9,
      bowing: 1.8,
      seed,
    });
    return generator.toPaths(d);
  }, [width, color, seed]);

  const p = Math.max(0, Math.min(1, drawProgress));
  return (
    <svg width={width} height={12} viewBox={`0 0 ${width} 12`} style={{ display: "block", overflow: "visible" }}>
      {paths.map((info, i) => (
        <path
          key={i}
          d={info.d}
          fill="none"
          stroke={info.stroke}
          strokeWidth={info.strokeWidth}
          strokeLinecap="round"
          pathLength={1}
          strokeDasharray={1}
          strokeDashoffset={1 - p}
        />
      ))}
    </svg>
  );
};

/**
 * Hand-drawn Excalidraw circle around big focal numbers (e.g., 0% -> 100%).
 */
export const SketchCircle: React.FC<{
  width: number;
  height: number;
  color: string;
  fill?: string;
  drawProgress?: number;
  seed?: number;
  children: React.ReactNode;
}> = ({ width, height, color, fill, drawProgress = 1, seed = 55, children }) => {
  const paths = useMemo(() => {
    const d = generator.ellipse(width / 2, height / 2, width - 10, height - 10, {
      stroke: color,
      strokeWidth: 3.2,
      fill,
      fillStyle: "hachure",
      hachureGap: 8,
      fillWeight: 2,
      roughness: 1.9,
      seed,
    });
    return generator.toPaths(d);
  }, [width, height, color, fill, seed]);

  const p = Math.max(0, Math.min(1, drawProgress));
  return (
    <div
      style={{
        position: "relative",
        width,
        height,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <svg width={width} height={height} style={{ position: "absolute", inset: 0, overflow: "visible" }}>
        {paths.map((info, i) => {
          const isFill = info.stroke === fill;
          return (
            <path
              key={i}
              d={info.d}
              fill="none"
              stroke={info.stroke}
              strokeWidth={info.strokeWidth}
              strokeLinecap="round"
              pathLength={1}
              strokeDasharray={isFill ? undefined : 1}
              strokeDashoffset={isFill ? undefined : 1 - p}
              opacity={isFill ? p : 1}
            />
          );
        })}
      </svg>
      <div style={{ position: "relative", zIndex: 1 }}>{children}</div>
    </div>
  );
};

/**
 * Hand-drawn pencil squiggle filler bar (Stageshow restraint in crayon style).
 */
export const SketchBar: React.FC<{
  w: number;
  h?: number;
  seed?: number;
  color?: string;
}> = ({ w, h = 8, seed = 17, color = TOKENS.pencilLine }) => {
  const paths = useMemo(() => {
    const d = generator.line(2, h / 2, w - 2, h / 2, {
      stroke: color,
      strokeWidth: h * 0.72,
      roughness: 1.2,
      bowing: 0.9,
      seed,
    });
    return generator.toPaths(d);
  }, [w, h, color, seed]);

  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} style={{ display: "block", flexShrink: 0 }}>
      {paths.map((info, i) => (
        <path
          key={i}
          d={info.d}
          fill="none"
          stroke={info.stroke}
          strokeWidth={info.strokeWidth}
          strokeLinecap="round"
        />
      ))}
    </svg>
  );
};

/**
 * Hand-drawn Shield badge representing the ICP Authority policy boundary.
 */
export const SketchShield: React.FC<{
  size?: number;
  stroke?: string;
  fill?: string;
  drawProgress?: number;
  seed?: number;
}> = ({
  size = 64,
  stroke = TOKENS.indigo,
  fill = TOKENS.indigoFill,
  drawProgress = 1,
  seed = 77,
}) => {
  const paths = useMemo(() => {
    const d = generator.path(
      "M 32 4 L 56 13 L 54 34 C 52 47 43 56 32 60 C 21 56 12 47 10 34 L 8 13 Z",
      {
        stroke,
        strokeWidth: 2.8,
        fill,
        fillStyle: "hachure",
        hachureGap: 6,
        fillWeight: 2,
        roughness: 1.5,
        seed,
      },
    );
    return generator.toPaths(d);
  }, [stroke, fill, seed]);

  const p = Math.max(0, Math.min(1, drawProgress));
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" style={{ overflow: "visible", flexShrink: 0 }}>
      {paths.map((info, i) => (
        <path
          key={i}
          d={info.d}
          fill="none"
          stroke={info.stroke}
          strokeWidth={info.strokeWidth}
          strokeLinecap="round"
          strokeLinejoin="round"
          pathLength={1}
          strokeDasharray={info.stroke === fill ? undefined : 1}
          strokeDashoffset={info.stroke === fill ? undefined : 1 - p}
          opacity={info.stroke === fill ? p : 1}
        />
      ))}
    </svg>
  );
};

/**
 * Hand-drawn bold check or cross mark.
 */
export const SketchMark: React.FC<{
  kind: "check" | "x";
  size?: number;
  drawProgress?: number;
  seed?: number;
}> = ({ kind, size = 24, drawProgress = 1, seed = 88 }) => {
  const color = kind === "check" ? TOKENS.green : TOKENS.red;
  const paths = useMemo(() => {
    if (kind === "check") {
      const d = generator.path("M 4 13 L 10 19 L 21 5", {
        stroke: color,
        strokeWidth: 3.4,
        roughness: 1.3,
        seed,
      });
      return generator.toPaths(d);
    }
    const l1 = generator.line(5, 5, 19, 19, { stroke: color, strokeWidth: 3.4, roughness: 1.3, seed });
    const l2 = generator.line(19, 5, 5, 19, { stroke: color, strokeWidth: 3.4, roughness: 1.3, seed: seed + 1 });
    return [...generator.toPaths(l1), ...generator.toPaths(l2)];
  }, [kind, color, seed]);

  const p = Math.max(0, Math.min(1, drawProgress));
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" style={{ flexShrink: 0, overflow: "visible" }}>
      {paths.map((info, i) => (
        <path
          key={i}
          d={info.d}
          fill="none"
          stroke={info.stroke}
          strokeWidth={info.strokeWidth}
          strokeLinecap="round"
          pathLength={1}
          strokeDasharray={1}
          strokeDashoffset={1 - p}
        />
      ))}
    </svg>
  );
};

/**
 * Minimal top-left sketchbook title mark (no distracting slide-progress legend).
 */
export const SketchHeader: React.FC<{
  id: string;
  title: string;
}> = ({ id, title }) => (
  <div
    style={{
      position: "absolute",
      top: 16,
      left: 34,
      display: "flex",
      alignItems: "center",
      gap: 10,
      zIndex: 40,
      fontFamily: TOKENS.fontSketch,
    }}
  >
    <span
      style={{
        fontSize: 14,
        fontWeight: 700,
        padding: "2px 9px",
        borderRadius: 7,
        backgroundColor: TOKENS.ink,
        color: TOKENS.paper,
        fontFamily: TOKENS.fontMono,
      }}
    >
      {id}
    </span>
    <span style={{ fontSize: 18, color: TOKENS.ink }}>{title}</span>
  </div>
);

/**
 * Clean, understated sketchbook subtitle strip at bottom-center.
 */
export const SketchCaption: React.FC<{ text: string }> = ({ text }) => {
  if (!text) return null;
  return (
    <div
      style={{
        position: "absolute",
        bottom: 16,
        left: 72,
        right: 72,
        display: "flex",
        justifyContent: "center",
        pointerEvents: "none",
        zIndex: 55,
      }}
    >
      <div
        style={{
          maxWidth: 920,
          padding: "7px 18px",
          borderRadius: 10,
          backgroundColor: "rgba(34, 32, 30, 0.88)",
          color: "#FBF9F4",
          fontSize: 15,
          lineHeight: 1.38,
          fontFamily: TOKENS.fontSans,
          fontWeight: 500,
          textAlign: "center",
        }}
      >
        {text}
      </div>
    </div>
  );
};
