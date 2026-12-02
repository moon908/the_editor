"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { PDF_TOOLS, ToolCategory } from "@/lib/pdf-tools-catalog";

type FilterOption = "all" | ToolCategory;

const FILTER_CHIPS: { id: FilterOption; label: string }[] = [
  { id: "all", label: `All Tools (${PDF_TOOLS.length})` },
  { id: "organize", label: "Organize" },
  { id: "optimize", label: "Optimize" },
  { id: "convert", label: "Convert" },
  { id: "image", label: "Image & Scan" },
  { id: "security", label: "Security & Sign" },
];

export default function HomePage() {
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState<FilterOption>("all");
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.key === "/" &&
        document.activeElement?.tagName !== "INPUT" &&
        document.activeElement?.tagName !== "TEXTAREA"
      ) {
        e.preventDefault();
        searchRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const filteredTools = useMemo(() => {
    const q = search.trim().toLowerCase();
    return PDF_TOOLS.filter((tool) => {
      const matchesCat = category === "all" || tool.category === category;
      const matchesQuery =
        !q ||
        tool.title.toLowerCase().includes(q) ||
        tool.description.toLowerCase().includes(q) ||
        tool.category.toLowerCase().includes(q);
      return matchesCat && matchesQuery;
    });
  }, [search, category]);

  return (
    <div className="flex flex-col w-full">
      {/* Interactive Background Ambiance */}
      <div className="relative w-full overflow-hidden">
        <div className="absolute -top-40 -left-20 w-96 h-96 rounded-full bg-tool-merge/5 blur-3xl pointer-events-none" />
        <div className="absolute top-20 right-0 w-[30rem] h-[30rem] rounded-full bg-tool-split/5 blur-3xl pointer-events-none" />
        <div className="absolute top-[48rem] left-1/3 w-80 h-80 rounded-full bg-tool-compress/5 blur-3xl pointer-events-none" />

        {/* Hero Section */}
        <section className="relative z-10 w-full max-w-7xl mx-auto px-6 pt-12 pb-10 flex flex-col items-center text-center">
          {/* Eyebrow Pill Badge */}
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-surface-pure shadow-sm border border-surface-border/60 mb-5">
            <span className="inline-flex items-center justify-center w-2 h-2 rounded-full bg-tool-compress animate-pulse" />
            <span className="text-xs font-semibold text-secondary">
              Paperly Online PDF Editor
            </span>
            <span className="text-secondary/40 font-bold">•</span>
            <span className="text-xs font-bold text-tool-merge inline-flex items-center gap-1">
              Zero File Storage{" "}
              <span className="material-symbols-outlined text-xs">
                verified_user
              </span>
            </span>
          </div>

          {/* Main Headline */}
          <h1 className="text-4xl sm:text-5xl lg:text-[3.5rem] font-extrabold text-text-primary max-w-4xl tracking-tight leading-[1.12]">
            Paperly — Your All-in-One Online PDF Editor
          </h1>

          {/* Subtitle */}
          <p className="text-lg text-text-muted max-w-2xl mt-4">
            Edit, manage, and organize PDF documents online with Paperly. Merge,
            split, compress, rotate, watermark, sign, protect, and convert PDFs
            directly in your browser.
          </p>

          {/* Instant Filter Bar */}
          <div className="w-full max-w-2xl mt-10">
            <div className="relative flex items-center bg-surface-pure rounded-full shadow-md border border-surface-border/60 transition-all focus-within:shadow-xl focus-within:ring-2 focus-within:ring-tool-merge/20">
              <div className="pl-5 flex items-center pointer-events-none text-text-muted">
                <span className="material-symbols-outlined text-xl">search</span>
              </div>
              <input
                ref={searchRef}
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Find a tool (e.g. compress, merge, watermark, sign)..."
                className="w-full py-4 pl-3 pr-28 bg-transparent text-base text-text-primary placeholder:text-text-muted/60 focus:outline-none"
              />
              <div className="absolute right-3 flex items-center gap-1.5 pointer-events-none">
                <kbd className="hidden sm:inline-flex items-center justify-center h-7 px-2 text-xs font-bold bg-surface-container-low text-secondary rounded shadow-sm">
                  /
                </kbd>
                <span className="hidden sm:inline-block text-xs font-semibold text-text-muted/70">
                  quick find
                </span>
              </div>
            </div>

            {/* Filter Category Chips */}
            <div className="flex items-center justify-center flex-wrap gap-2 mt-4">
              {FILTER_CHIPS.map((chip) => {
                const active = category === chip.id;
                return (
                  <button
                    key={chip.id}
                    type="button"
                    onClick={() => setCategory(chip.id)}
                    className={`px-4 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                      active
                        ? "bg-text-primary text-surface-pure shadow-sm"
                        : "bg-surface-pure text-secondary hover:text-text-primary shadow-sm border border-surface-border/50"
                    }`}
                  >
                    {chip.label}
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* Tool Cards Catalog Grid */}
        <section className="relative z-10 w-full max-w-7xl mx-auto px-6 pb-16">
          {filteredTools.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
              {filteredTools.map((tool) => (
                <Link
                  key={tool.id}
                  href={tool.href}
                  className="group relative flex flex-col justify-between p-6 bg-surface-pure rounded-xl border border-surface-border/60 shadow-sm hover:shadow-xl hover:-translate-y-1 transition-all duration-200 overflow-hidden"
                >
                  <div className="flex flex-col">
                    <div className="flex items-center justify-between mb-4">
                      <div
                        className={`w-12 h-12 rounded-xl ${tool.iconBg} flex items-center justify-center ${tool.iconText} shadow-inner`}
                      >
                        <span className="material-symbols-outlined text-2xl">
                          {tool.icon}
                        </span>
                      </div>
                      {tool.badge && (
                        <span
                          className={`inline-flex items-center gap-1 text-[11px] ${tool.badge.text} ${tool.badge.bg} px-2.5 py-0.5 rounded-full font-bold`}
                        >
                          {tool.badge.label}
                        </span>
                      )}
                    </div>
                    <h2
                      className={`text-xl font-semibold text-text-primary ${tool.hoverText} transition-colors`}
                    >
                      {tool.title}
                    </h2>
                    <p className="text-sm text-text-muted mt-1.5 line-clamp-3">
                      {tool.description}
                    </p>
                  </div>

                  <div className="flex items-center justify-between pt-4 mt-4 border-t border-surface-border/40">
                    <span className="text-xs font-bold text-secondary">
                      {tool.footerMeta}
                    </span>
                    <span
                      className={`material-symbols-outlined text-text-muted ${tool.hoverText} group-hover:translate-x-1 transition-all`}
                    >
                      arrow_forward
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <div className="w-16 h-16 rounded-full bg-surface-container flex items-center justify-center text-secondary mb-4">
                <span className="material-symbols-outlined text-3xl">
                  search_off
                </span>
              </div>
              <h3 className="text-xl font-semibold text-text-primary">
                No tools found matching your search
              </h3>
              <p className="text-base text-text-muted max-w-md mt-1">
                Try typing common terms like “merge”, “compress”, “watermark”,
                or “sign”.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSearch("");
                  setCategory("all");
                }}
                className="mt-4 px-5 py-2 rounded-full bg-surface-pure text-sm font-semibold text-tool-merge shadow-sm border border-surface-border hover:bg-surface-container transition-colors cursor-pointer"
              >
                Clear Search
              </button>
            </div>
          )}
        </section>
      </div>

      {/* Social Proof & Trust Section */}
      <section className="w-full bg-surface-pure py-16 border-t border-surface-border/60">
        <div className="w-full max-w-7xl mx-auto px-6 flex flex-col items-center">
          <div className="text-center max-w-3xl mb-10">
            <span className="text-xs text-tool-merge uppercase tracking-wider font-bold">
              Uncompromising Security & Speed
            </span>
            <h2 className="text-3xl sm:text-4xl font-bold text-text-primary mt-2 tracking-tight">
              The PDF software trusted for private, instant workflows
            </h2>
            <p className="text-base text-text-muted mt-2">
              Every core operation runs locally in your browser via WebAssembly
              &amp; pdf-lib—no server queues, no file uploads, zero retention.
            </p>
          </div>

          <div className="w-full grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="flex flex-col items-center text-center p-6 rounded-xl bg-surface-canvas border border-surface-border/60 shadow-sm">
              <div className="w-12 h-12 rounded-full bg-red-100/60 flex items-center justify-center text-tool-merge mb-3">
                <span className="material-symbols-outlined text-2xl">
                  description
                </span>
              </div>
              <span className="text-4xl font-extrabold text-text-primary tracking-tight">
                100%
              </span>
              <span className="text-lg font-semibold text-text-primary mt-1">
                Client-Side Privacy
              </span>
              <p className="text-sm text-text-muted mt-1 max-w-xs">
                Files stay in your browser memory and are never transmitted to
                third-party storage.
              </p>
            </div>

            <div className="flex flex-col items-center text-center p-6 rounded-xl bg-surface-canvas border border-surface-border/60 shadow-sm">
              <div className="w-12 h-12 rounded-full bg-emerald-100/60 flex items-center justify-center text-tool-compress mb-3">
                <span className="material-symbols-outlined text-2xl">
                  bolt
                </span>
              </div>
              <span className="text-4xl font-extrabold text-text-primary tracking-tight">
                &lt; 1s
              </span>
              <span className="text-lg font-semibold text-text-primary mt-1">
                Instant Processing
              </span>
              <p className="text-sm text-text-muted mt-1 max-w-xs">
                Zero upload/download roundtrips—merge, split, rotate, and
                compress in milliseconds.
              </p>
            </div>

            <div className="flex flex-col items-center text-center p-6 rounded-xl bg-surface-canvas border border-surface-border/60 shadow-sm">
              <div className="w-12 h-12 rounded-full bg-indigo-100/60 flex items-center justify-center text-tool-split mb-3">
                <span className="material-symbols-outlined text-2xl">
                  verified_user
                </span>
              </div>
              <span className="text-4xl font-extrabold text-text-primary tracking-tight">
                99.99%
              </span>
              <span className="text-lg font-semibold text-text-primary mt-1">
                Format Fidelity
              </span>
              <p className="text-sm text-text-muted mt-1 max-w-xs">
                Preserves vector graphics, embedded fonts, annotations, and
                exact page geometry.
              </p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
