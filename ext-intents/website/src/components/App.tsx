import React, { useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  BarChart3,
  BookOpen,
  Check,
  Code2,
  Copy,
  ExternalLink,
  FileCode2,
  GitBranch,
  Grid,
  List,
  Menu,
  Moon,
  PlayCircle,
  Search,
  Sparkles,
  Sun,
  X,
} from "lucide-react";
import { PAGES, PageId } from "../data/docsData";
import { BenchmarkSection } from "./BenchmarkSection";
import { ClientMatrixPage } from "./ClientMatrixPage";
import { InteractiveWalkthrough } from "./InteractiveWalkthrough";
import { LifecycleAndSepPage } from "./LifecycleAndSepPage";
import { NotionIntegrationPage } from "./NotionIntegrationPage";
import { OverviewPage } from "./OverviewPage";
import { SearchModal } from "./SearchModal";
import { SpecReference } from "./SpecReference";

const PAGE_ICONS: Record<PageId, React.ReactNode> = {
  overview: <BookOpen size={14} />,
  specification: <FileCode2 size={14} />,
  walkthrough: <PlayCircle size={14} />,
  "notion-guide": <Code2 size={14} />,
  benchmarks: <BarChart3 size={14} />,
  "client-matrix": <Grid size={14} />,
  governance: <GitBranch size={14} />,
};

function readInitialPage(): PageId {
  const hash = window.location.hash.replace(/^#/, "") as PageId;
  return PAGES.some((p) => p.id === hash) ? hash : "overview";
}

function readInitialTheme(): "light" | "dark" {
  const attr = document.documentElement.getAttribute("data-theme");
  if (attr === "dark" || attr === "light") return attr;
  const prefersDark =
    typeof window !== "undefined" &&
    window.matchMedia?.("(prefers-color-scheme: dark)").matches;
  return prefersDark ? "dark" : "light";
}

export const App: React.FC = () => {
  const [page, setPage] = useState<PageId>(readInitialPage);
  const [theme, setTheme] = useState<"light" | "dark">(readInitialTheme);
  const [bannerOpen, setBannerOpen] = useState(true);
  const [searchOpen, setSearchOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [activeAnchor, setActiveAnchor] = useState<string>("");
  const [copiedPage, setCopiedPage] = useState(false);

  const currentMeta = useMemo(
    () => PAGES.find((p) => p.id === page) ?? PAGES[0],
    [page],
  );
  const currentIndex = PAGES.findIndex((p) => p.id === currentMeta.id);
  const prevPage = currentIndex > 0 ? PAGES[currentIndex - 1] : undefined;
  const nextPage = currentIndex < PAGES.length - 1 ? PAGES[currentIndex + 1] : undefined;

  const sidebarGroups = useMemo(() => {
    const groups: Array<{ name: string; pages: typeof PAGES }> = [];
    for (const p of PAGES) {
      let grp = groups.find((g) => g.name === p.group);
      if (!grp) {
        grp = { name: p.group, pages: [] };
        groups.push(grp);
      }
      grp.pages.push(p);
    }
    return groups;
  }, []);

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
  }, [theme]);

  useEffect(() => {
    const mq = window.matchMedia?.("(prefers-color-scheme: dark)");
    if (!mq) return;
    const handler = (ev: MediaQueryListEvent) => {
      try {
        if (!localStorage.getItem("mcp-intents-theme")) {
          setTheme(ev.matches ? "dark" : "light");
        }
      } catch {
        setTheme(ev.matches ? "dark" : "light");
      }
    };
    mq.addEventListener?.("change", handler);
    return () => mq.removeEventListener?.("change", handler);
  }, []);

  useEffect(() => {
    const onHash = () => setPage(readInitialPage());
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    setActiveAnchor(currentMeta.toc[0]?.id ?? "");
    const ids = currentMeta.toc.map((t) => t.id);
    const elements = ids
      .map((id) => document.getElementById(id))
      .filter((el): el is HTMLElement => Boolean(el));

    if (!elements.length || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries.find((entry) => entry.isIntersecting);
        if (visible?.target.id) {
          setActiveAnchor(visible.target.id);
        }
      },
      { rootMargin: "-110px 0px -68% 0px", threshold: 0.05 },
    );

    for (const el of elements) observer.observe(el);
    return () => observer.disconnect();
  }, [currentMeta]);

  const navigate = (next: PageId, anchor?: string) => {
    setPage(next);
    setMobileMenuOpen(false);
    if (window.location.hash !== `#${next}`) {
      window.history.pushState(null, "", `#${next}`);
    }
    if (anchor) {
      setTimeout(() => {
        document.getElementById(anchor)?.scrollIntoView({ behavior: "smooth" });
        setActiveAnchor(anchor);
      }, 40);
    } else {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const toggleTheme = () => {
    const next = theme === "dark" ? "light" : "dark";
    setTheme(next);
    try {
      localStorage.setItem("mcp-intents-theme", next);
    } catch {
      // ignore storage failure
    }
  };

  const handleCopyPage = () => {
    const md = `# ${currentMeta.title}\n\n${currentMeta.description}\n\nExtension ID: org.mcpintents/intents (v0.2)\nSection: ${currentMeta.eyebrow}\n`;
    navigator.clipboard?.writeText(md).catch(() => {});
    setCopiedPage(true);
    setTimeout(() => setCopiedPage(false), 1600);
  };

  return (
    <>
      {bannerOpen && (
        <div className="announcement-banner">
          <span>
            <strong>MCP Intents</strong> (<code>org.mcpintents/intents</code> · v0.2) is an{" "}
            <strong>Experimental</strong> MCP Extension proposal aligned with SEP-2133 &amp; SEP-3392.
          </span>
          <button
            type="button"
            className="banner-link"
            onClick={() => navigate("governance", "sep-draft")}
          >
            Read the Extensions Track SEP Draft →
          </button>
          <button
            type="button"
            className="banner-close"
            onClick={() => setBannerOpen(false)}
            aria-label="Dismiss announcement"
          >
            <X size={14} />
          </button>
        </div>
      )}

      <header className="site-header">
        <div className="header-top">
          <div className="brand-group">
            <button
              type="button"
              className="mobile-menu-btn"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Toggle navigation menu"
            >
              {mobileMenuOpen ? <X size={16} /> : <Menu size={16} />}
            </button>

            <button
              type="button"
              className="brand-button"
              onClick={() => navigate("overview")}
            >
              {/* Monochrome MCP interlocking emblem */}
              <svg width="24" height="24" viewBox="0 0 180 180" fill="none" aria-hidden="true">
                <path
                  d="M24 85L86 23C95 14 109 14 118 23C126 31 126 45 118 54L70 101"
                  stroke="currentColor"
                  strokeWidth="14"
                  strokeLinecap="round"
                />
                <path
                  d="M71 101L118 54C126 45 140 45 149 54C158 63 158 77 149 86L93 142C90 145 90 150 93 153L104 164"
                  stroke="currentColor"
                  strokeWidth="14"
                  strokeLinecap="round"
                />
                <path
                  d="M102 38L56 85C47 93 47 107 56 116C64 125 78 125 87 116L133 70"
                  stroke="currentColor"
                  strokeWidth="14"
                  strokeLinecap="round"
                />
              </svg>
              <span className="brand-wordmark">
                <span>MCP Intents</span>
                <span className="version-pill">v0.2</span>
              </span>
            </button>
          </div>

          <button
            type="button"
            className="search-trigger"
            onClick={() => setSearchOpen(true)}
            aria-label="Search documentation"
          >
            <span className="search-trigger-left">
              <Search size={14} />
              <span>Search documentation...</span>
            </span>
            <span className="kbd">⌘K</span>
          </button>

          <div className="header-actions">
            <a
              className="header-ext-link"
              href="https://modelcontextprotocol.io/extensions/overview"
              target="_blank"
              rel="noreferrer"
            >
              MCP Extensions <ExternalLink size={12} />
            </a>
            <a
              className="header-ext-link"
              href="https://github.com/modelcontextprotocol"
              target="_blank"
              rel="noreferrer"
            >
              GitHub <ExternalLink size={12} />
            </a>
            <button
              type="button"
              className="theme-toggle"
              onClick={toggleTheme}
              aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
              title={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
            >
              {theme === "dark" ? <Sun size={15} /> : <Moon size={15} />}
            </button>
          </div>
        </div>

        <nav className="header-tabs-wrap" aria-label="Primary documentation sections">
          {PAGES.map((p) => (
            <button
              key={p.id}
              type="button"
              className={`header-tab ${p.id === page ? "active" : ""}`}
              onClick={() => navigate(p.id)}
            >
              {p.tabLabel}
            </button>
          ))}
        </nav>
      </header>

      <div className="docs-shell">
        <aside className={`sidebar-left ${mobileMenuOpen ? "mobile-open" : ""}`} aria-label="Sidebar navigation">
          {sidebarGroups.map((grp) => (
            <div key={grp.name} className="sidebar-group">
              <div className="sidebar-group-title">{grp.name}</div>
              <ul className="sidebar-nav-list">
                {grp.pages.map((p) => (
                  <li key={p.id}>
                    <button
                      type="button"
                      className={`sidebar-item ${p.id === page ? "active" : ""}`}
                      onClick={() => navigate(p.id)}
                    >
                      <span className="sidebar-item-left">
                        {PAGE_ICONS[p.id]}
                        <span>{p.sidebarTitle}</span>
                      </span>
                      {p.badge && (
                        <span
                          className={`stage-badge ${
                            p.badge === "Experimental" ? "stage-experimental" : "badge-neutral"
                          }`}
                          style={{ fontSize: 10, padding: "1px 6px" }}
                        >
                          {p.badge}
                        </span>
                      )}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ))}

          <div className="sidebar-footer">
            <button
              type="button"
              className="sidebar-ext-btn"
              onClick={() => navigate("specification", "schema-explorer")}
            >
              <span>JSON Schema (Draft 2020-12)</span>
              <FileCode2 size={13} />
            </button>
            <button
              type="button"
              className="sidebar-ext-btn"
              onClick={() => navigate("governance", "sep-draft")}
            >
              <span>Extensions Track SEP Draft</span>
              <Sparkles size={13} />
            </button>
          </div>
        </aside>

        <main className="main-content">
          <div className="page-eyebrow-row">
            <div className="page-eyebrow">
              <span>{currentMeta.eyebrow}</span>
              <span className="stage-badge stage-experimental">Experimental · v0.2</span>
            </div>
            <button type="button" className="copy-page-btn" onClick={handleCopyPage}>
              {copiedPage ? <Check size={13} /> : <Copy size={13} />}
              <span>{copiedPage ? "Copied markdown" : "Copy page"}</span>
            </button>
          </div>

          <div className="prose">
            <h1>{currentMeta.title}</h1>
            <p className="page-lead">{currentMeta.description}</p>
          </div>

          {page === "overview" && <OverviewPage onNavigate={navigate} />}
          {page === "specification" && <SpecReference />}
          {page === "walkthrough" && <InteractiveWalkthrough />}
          {page === "notion-guide" && <NotionIntegrationPage />}
          {page === "benchmarks" && <BenchmarkSection />}
          {page === "client-matrix" && <ClientMatrixPage />}
          {page === "governance" && <LifecycleAndSepPage />}

          <nav className="page-nav-grid" aria-label="Pagination">
            {prevPage ? (
              <button
                type="button"
                className="page-nav-card"
                onClick={() => navigate(prevPage.id)}
              >
                <span className="page-nav-dir">
                  <ArrowLeft size={12} /> Previous
                </span>
                <span className="page-nav-title">{prevPage.title}</span>
              </button>
            ) : (
              <div />
            )}

            {nextPage ? (
              <button
                type="button"
                className="page-nav-card next"
                onClick={() => navigate(nextPage.id)}
              >
                <span className="page-nav-dir">
                  Next <ArrowRight size={12} />
                </span>
                <span className="page-nav-title">{nextPage.title}</span>
              </button>
            ) : (
              <div />
            )}
          </nav>

          <footer className="site-footer">
            <span>
              <strong>MCP Intents</strong> (<code>org.mcpintents/intents</code>) · MIT Licensed · Prepared for{" "}
              <a
                href="https://modelcontextprotocol.io/extensions/overview"
                target="_blank"
                rel="noreferrer"
                style={{ textDecoration: "underline", textUnderlineOffset: 3 }}
              >
                Model Context Protocol Extensions
              </a>{" "}
              (SEP-2133 &amp; SEP-3392).
            </span>
            <span>Standalone static build · Mintlify-compatible</span>
          </footer>
        </main>

        <aside className="sidebar-right" aria-label="On this page">
          <div className="toc-heading">
            <List size={14} />
            <span>On this page</span>
          </div>
          <ul className="toc-list">
            {currentMeta.toc.map((item) => (
              <li key={item.id}>
                <a
                  href={`#${page}`}
                  className={`toc-link ${item.indent ? "indent" : ""} ${
                    activeAnchor === item.id ? "active" : ""
                  }`}
                  onClick={(e) => {
                    e.preventDefault();
                    document.getElementById(item.id)?.scrollIntoView({ behavior: "smooth" });
                    setActiveAnchor(item.id);
                  }}
                >
                  {item.label}
                </a>
              </li>
            ))}
          </ul>
        </aside>
      </div>

      <SearchModal open={searchOpen} onClose={() => setSearchOpen(false)} onNavigate={navigate} />
    </>
  );
};
