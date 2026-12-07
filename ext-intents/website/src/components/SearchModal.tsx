import React, { useEffect, useMemo, useRef, useState } from "react";
import { FileText, Hash, Search, X } from "lucide-react";
import { PAGES, PageId, SCENARIO_EVALS } from "../data/docsData";

interface SearchModalProps {
  open: boolean;
  onClose: () => void;
  onNavigate: (page: PageId, anchor?: string) => void;
}

interface SearchEntry {
  pageId: PageId;
  anchor?: string;
  title: string;
  subtitle: string;
  kind: "page" | "section" | "scenario";
}

export const SearchModal: React.FC<SearchModalProps> = ({ open, onClose, onNavigate }) => {
  const [query, setQuery] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setQuery("");
      setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open]);

  const entries = useMemo<SearchEntry[]>(() => {
    const out: SearchEntry[] = [];
    for (const p of PAGES) {
      out.push({
        pageId: p.id,
        title: p.title,
        subtitle: p.description,
        kind: "page",
      });
      for (const t of p.toc) {
        out.push({
          pageId: p.id,
          anchor: t.id,
          title: t.label,
          subtitle: `${p.title} · Section`,
          kind: "section",
        });
      }
    }
    for (const s of SCENARIO_EVALS) {
      out.push({
        pageId: "benchmarks",
        anchor: "scenario-audit",
        title: `${s.shortId}: ${s.title}`,
        subtitle: s.description,
        kind: "scenario",
      });
    }
    return out;
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return entries.filter((e) => e.kind === "page");
    return entries
      .filter(
        (e) =>
          e.title.toLowerCase().includes(q) ||
          e.subtitle.toLowerCase().includes(q),
      )
      .slice(0, 10);
  }, [entries, query]);

  if (!open) return null;

  return (
    <div className="modal-backdrop" onClick={onClose} role="dialog" aria-modal="true" aria-label="Search documentation">
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-input-row">
          <Search size={16} style={{ color: "var(--fg-muted)" }} />
          <input
            ref={inputRef}
            className="modal-input"
            placeholder="Search MCP Intents spec, Notion guide, scenarios, SEP..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Escape") onClose();
              if (e.key === "Enter" && filtered[0]) {
                onNavigate(filtered[0].pageId, filtered[0].anchor);
                onClose();
              }
            }}
          />
          <button
            type="button"
            onClick={onClose}
            style={{ background: "transparent", border: 0, color: "var(--fg-muted)", padding: 4 }}
            aria-label="Close search"
          >
            <X size={16} />
          </button>
        </div>
        <div className="modal-results">
          {filtered.length === 0 ? (
            <div style={{ padding: "24px 12px", textAlign: "center", fontSize: 13.5, color: "var(--fg-muted)" }}>
              No matching sections for &ldquo;{query}&rdquo;.
            </div>
          ) : (
            filtered.map((item, idx) => (
              <button
                key={`${item.pageId}-${item.anchor ?? idx}`}
                type="button"
                className="modal-result-item"
                onClick={() => {
                  onNavigate(item.pageId, item.anchor);
                  onClose();
                }}
              >
                <span style={{ display: "flex", alignItems: "center", gap: 7, fontSize: 13.5, fontWeight: 600 }}>
                  {item.kind === "page" ? <FileText size={14} /> : <Hash size={14} />}
                  {item.title}
                </span>
                <span style={{ fontSize: 12.5, color: "var(--fg-muted)", paddingLeft: 21 }}>
                  {item.subtitle.length > 96 ? `${item.subtitle.slice(0, 96)}...` : item.subtitle}
                </span>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
