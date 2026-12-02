"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { PDF_TOOLS, ToolCategory } from "@/lib/pdf-tools-catalog";
import { formatBytes } from "@/lib/pdf-engine";
import {
  detectFileKind,
  getSmartSuggestions,
  setHandoffFiles,
} from "@/lib/file-handoff";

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
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState<FilterOption>("all");
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [droppedFiles, setDroppedFiles] = useState<File[]>([]);
  const [isSmartDragging, setIsSmartDragging] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);
  const smartInputRef = useRef<HTMLInputElement>(null);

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
          {/* Main Headline */}
          <h1 className="text-4xl sm:text-5xl lg:text-[3.5rem] font-extrabold text-text-primary max-w-4xl tracking-tight leading-[1.12]">
            Your All-in-One <span className="text-[#007AFF]">PDF</span> &amp;{" "}
            <span className="text-[#5856D6]">Image</span> Studio
          </h1>

          {/* Subtitle */}
          <p className="text-lg text-text-muted max-w-2xl mt-4">
            Merge, split, compress, OCR, and sign PDFs—or enhance photos,
            clean up document scans, and remove backgrounds with AI.{" "}
            <span className="font-semibold text-text-primary">
              100% private, right in your browser.
            </span>
          </p>

          {/* Smart Homepage Dropzone */}
          <div className="w-full max-w-2xl mt-7">
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsSmartDragging(true);
              }}
              onDragLeave={() => setIsSmartDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsSmartDragging(false);
                if (e.dataTransfer.files?.length) {
                  setDroppedFiles(Array.from(e.dataTransfer.files));
                }
              }}
              className={`rounded-2xl border-2 border-dashed p-4 transition-all bg-surface-pure/90 shadow-sm ${
                isSmartDragging
                  ? "border-[#007AFF] bg-blue-50/50 scale-[1.01]"
                  : "border-surface-border hover:border-[#007AFF]/60"
              }`}
            >
              <input
                ref={smartInputRef}
                type="file"
                multiple
                accept=".pdf,.jpg,.jpeg,.png,.webp,.doc,.docx,.xls,.xlsx,.ppt,.pptx"
                className="hidden"
                onChange={(e) => {
                  if (e.target.files?.length) {
                    setDroppedFiles(Array.from(e.target.files));
                  }
                  e.target.value = "";
                }}
              />

              {droppedFiles.length === 0 ? (
                <button
                  type="button"
                  onClick={() => smartInputRef.current?.click()}
                  className="w-full flex items-center justify-center gap-3 py-1.5 text-sm font-semibold text-text-muted hover:text-text-primary cursor-pointer"
                >
                  <span className="material-symbols-outlined text-xl text-[#007AFF]">
                    cloud_upload
                  </span>
                  <span>
                    <strong className="text-[#007AFF]">Drop any PDF, Image, or Office file</strong>{" "}
                    here to auto-pick the right tool
                  </span>
                </button>
              ) : (
                <div className="space-y-3 text-left">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="material-symbols-outlined text-lg text-[#007AFF]">
                        task
                      </span>
                      <span className="text-xs font-bold text-text-primary truncate">
                        {droppedFiles.length === 1
                          ? `${droppedFiles[0].name} (${formatBytes(droppedFiles[0].size)})`
                          : `${droppedFiles.length} files ready (${formatBytes(
                              droppedFiles.reduce((a, b) => a + b.size, 0)
                            )})`}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setDroppedFiles([])}
                      className="text-xs font-bold text-tool-merge hover:underline shrink-0 cursor-pointer"
                    >
                      Clear
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {getSmartSuggestions(detectFileKind(droppedFiles[0])).map((s) => (
                      <button
                        key={s.href}
                        type="button"
                        onClick={() => {
                          setHandoffFiles(droppedFiles);
                          router.push(s.href);
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#F2F2F7] hover:bg-[#007AFF] hover:text-white text-xs font-bold text-text-primary transition-colors cursor-pointer"
                      >
                        <span className="material-symbols-outlined text-sm">
                          {s.icon}
                        </span>
                        {s.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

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
        <section
          id="tools-catalog"
          className="relative z-10 w-full max-w-7xl mx-auto px-6 pb-16 scroll-mt-8"
        >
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

      {/* Featured AI & Visual Studio Spotlight */}
      <section className="w-full py-16 bg-[#F2F2F7]/70 border-t border-surface-border/60">
        <div className="w-full max-w-7xl mx-auto px-6 space-y-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div>
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#5856D6]/10 text-[#5856D6] text-xs font-bold uppercase tracking-wider">
                New Visual &amp; AI Suite
              </span>
              <h2 className="text-3xl sm:text-4xl font-extrabold text-text-primary mt-2 tracking-tight">
                Beyond PDFs: Enhance, Cutout &amp; OCR
              </h2>
            </div>
            <p className="text-sm text-text-muted max-w-md">
              Turn messy phone snapshots into crisp scans, upscale blurry images
              2x, and remove backgrounds—with zero cloud uploads.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
            {[
              {
                title: "Scan & Doc Enhancer",
                desc: "Auto-remove shadows, sharpen text, and export multi-page PDFs.",
                href: "/tools/scan-enhancer",
                icon: "document_scanner",
                accent: "#007AFF",
                tag: "MAGIC SCAN",
              },
              {
                title: "2x Image Enhancer",
                desc: "Denoise, auto-balance lighting, and compare with a live split slider.",
                href: "/tools/image-enhancer",
                icon: "auto_fix_high",
                accent: "#5856D6",
                tag: "BEFORE / AFTER",
              },
              {
                title: "AI Background Remover",
                desc: "1-click transparent PNG or passport-ready solid backgrounds.",
                href: "/tools/background-remover",
                icon: "content_cut",
                accent: "#007AFF",
                tag: "ON-DEVICE AI",
              },
              {
                title: "OCR PDF Studio",
                desc: "Extract editable text and build searchable PDFs in 6 languages.",
                href: "/tools/ocr-pdf",
                icon: "text_fields",
                accent: "#D75800",
                tag: "SEARCHABLE PDF",
              },
            ].map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="group bg-surface-pure rounded-2xl p-6 border border-surface-border/70 shadow-sm hover:shadow-xl hover:-translate-y-1 transition-all flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <div
                      className="w-11 h-11 rounded-xl flex items-center justify-center text-white shadow-sm"
                      style={{ backgroundColor: item.accent }}
                    >
                      <span className="material-symbols-outlined text-xl">
                        {item.icon}
                      </span>
                    </div>
                    <span className="text-[10px] font-bold px-2.5 py-1 rounded-full bg-[#F2F2F7] text-secondary">
                      {item.tag}
                    </span>
                  </div>
                  <h3 className="text-lg font-bold text-text-primary group-hover:text-[#007AFF] transition-colors">
                    {item.title}
                  </h3>
                  <p className="text-sm text-text-muted mt-1.5">{item.desc}</p>
                </div>
                <div className="mt-5 pt-3 border-t border-surface-border/40 flex items-center justify-between text-xs font-bold text-text-primary">
                  <span>Open Studio</span>
                  <span className="material-symbols-outlined text-base group-hover:translate-x-1 transition-transform">
                    arrow_forward
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* FAQ + Final CTA Banner */}
      <section className="w-full py-16 bg-[#F2F2F7]/70 border-t border-surface-border/60">
        <div className="w-full max-w-4xl mx-auto px-6 space-y-12">
          <div>
            <h2 className="text-3xl font-extrabold text-text-primary text-center mb-8">
              Frequently Asked Questions
            </h2>
            <div className="space-y-3">
              {[
                {
                  q: "Are my PDFs or images ever uploaded to a server?",
                  a: "No. Every tool—including Merge, Split, Compress, Scan Enhancer, Image Enhancer, Background Remover, and OCR—runs locally inside your browser using WebAssembly and HTML5 Canvas.",
                },
                {
                  q: "Is Paperly Labs free to use?",
                  a: "Yes. All 23+ tools are free with no watermarks added to your exports and no account required.",
                },
                {
                  q: "Why does AI Background Remover take a few seconds on the first run?",
                  a: "The first time you use it, your browser downloads and caches the compact on-device AI segmentation model so your images stay 100% private. Subsequent runs are much faster.",
                },
                {
                  q: "What image and document formats are supported?",
                  a: "PDF, JPG, PNG, WebP, DOCX, XLSX, and PPTX—plus batch ZIP downloads for multi-file conversions.",
                },
              ].map((item, idx) => {
                const isOpen = openFaq === idx;
                return (
                  <div
                    key={item.q}
                    className="bg-surface-pure rounded-2xl border border-surface-border/70 overflow-hidden"
                  >
                    <button
                      type="button"
                      onClick={() => setOpenFaq(isOpen ? null : idx)}
                      className="w-full px-6 py-4 flex items-center justify-between text-left cursor-pointer"
                    >
                      <span className="font-bold text-sm sm:text-base text-text-primary">
                        {item.q}
                      </span>
                      <span className="material-symbols-outlined text-secondary">
                        {isOpen ? "expand_less" : "expand_more"}
                      </span>
                    </button>
                    {isOpen && (
                      <div className="px-6 pb-4 text-sm text-text-muted">{item.a}</div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          <div className="rounded-3xl bg-text-primary text-white p-8 sm:p-10 text-center space-y-4 shadow-xl">
            <h2 className="text-2xl sm:text-3xl font-extrabold">
              Ready to get more done in less time?
            </h2>
            <p className="text-sm sm:text-base text-slate-300 max-w-xl mx-auto">
              Jump straight into any PDF or AI image studio—no installation, no
              waiting, and complete privacy.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <Link
                href="/merge"
                className="px-6 py-3 rounded-xl bg-[#007AFF] hover:bg-blue-600 text-white text-sm font-bold transition-colors"
              >
                Open Merge Studio
              </Link>
              <Link
                href="/tools/image-enhancer"
                className="px-6 py-3 rounded-xl bg-white/10 hover:bg-white/20 text-white text-sm font-bold transition-colors"
              >
                Enhance an Image
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
