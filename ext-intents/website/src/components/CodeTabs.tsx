import React, { useState } from "react";
import { Check, Copy } from "lucide-react";

export interface CodeTabItem {
  label: string;
  language?: "json" | "ts" | "bash";
  code: string;
}

interface CodeTabsProps {
  tabs?: CodeTabItem[];
  title?: string;
  code?: string;
  language?: "json" | "ts" | "bash";
}

function highlightLine(line: string, lang: "json" | "ts" | "bash"): React.ReactNode {
  if (lang === "bash") {
    if (line.trim().startsWith("#")) {
      return <span className="syn-comment">{line}</span>;
    }
    return line;
  }

  if (lang === "json") {
    // Highlight JSON property keys, strings, booleans, numbers
    const keyMatch = line.match(/^(\s*)("[^"]+")(\s*:\s*)(.*)$/);
    if (keyMatch) {
      const [, indent, key, colon, rest] = keyMatch;
      return (
        <>
          {indent}
          <span className="syn-key">{key}</span>
          {colon}
          {highlightJsonValue(rest)}
        </>
      );
    }
    return highlightJsonValue(line);
  }

  // Lightweight TypeScript highlighting
  const trimmed = line.trim();
  if (trimmed.startsWith("//") || trimmed.startsWith("/*") || trimmed.startsWith("*")) {
    return <span className="syn-comment">{line}</span>;
  }
  const parts = line.split(/("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|`(?:[^`\\]|\\.)*`|\b(?:import|from|export|const|let|type|interface|async|await|return|new|true|false|null|undefined)\b)/g);
  return parts.map((part, idx) => {
    if (!part) return null;
    if (/^["'`]/.test(part)) {
      return (
        <span key={idx} className="syn-str">
          {part}
        </span>
      );
    }
    if (
      /^(import|from|export|const|let|type|interface|async|await|return|new|true|false|null|undefined)$/.test(
        part,
      )
    ) {
      return (
        <span key={idx} className="syn-kw">
          {part}
        </span>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

function highlightJsonValue(val: string): React.ReactNode {
  const parts = val.split(/("(?:[^"\\]|\\.)*"|\b(?:true|false|null)\b|\b-?\d+(?:\.\d+)?\b)/g);
  return parts.map((part, idx) => {
    if (!part) return null;
    if (part.startsWith('"')) {
      return (
        <span key={idx} className="syn-str">
          {part}
        </span>
      );
    }
    if (/^(true|false|null)$/.test(part)) {
      return (
        <span key={idx} className="syn-kw">
          {part}
        </span>
      );
    }
    if (/^-?\d+(\.\d+)?$/.test(part)) {
      return (
        <span key={idx} className="syn-num">
          {part}
        </span>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

export const CodeTabs: React.FC<CodeTabsProps> = ({
  tabs,
  title,
  code,
  language = "json",
}) => {
  const [activeIndex, setActiveIndex] = useState(0);
  const [copied, setCopied] = useState(false);

  const items: CodeTabItem[] = tabs ?? [{ label: title ?? language, language, code: code ?? "" }];
  const current = items[Math.min(activeIndex, items.length - 1)];

  const handleCopy = () => {
    navigator.clipboard?.writeText(current.code).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };

  const lines = current.code.trimEnd().split("\n");
  const lang = current.language ?? language;

  return (
    <div className="code-block-shell">
      <div className="code-block-header">
        {tabs && tabs.length > 1 ? (
          <div className="code-tabs-list" role="tablist">
            {tabs.map((tab, idx) => (
              <button
                key={tab.label}
                type="button"
                role="tab"
                aria-selected={idx === activeIndex}
                className={`code-tab-btn ${idx === activeIndex ? "active" : ""}`}
                onClick={() => setActiveIndex(idx)}
              >
                {tab.label}
              </button>
            ))}
          </div>
        ) : (
          <span className="code-filename">{current.label}</span>
        )}
        <button type="button" className="code-copy-btn" onClick={handleCopy} aria-label="Copy code">
          {copied ? <Check size={13} /> : <Copy size={13} />}
          <span>{copied ? "Copied" : "Copy"}</span>
        </button>
      </div>
      <pre className="code-pre">
        <code>
          {lines.map((line, i) => (
            <React.Fragment key={i}>
              {highlightLine(line, lang)}
              {i < lines.length - 1 ? "\n" : ""}
            </React.Fragment>
          ))}
        </code>
      </pre>
    </div>
  );
};
