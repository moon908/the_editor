"use client";

import { useState } from "react";
import { FileDropzone } from "@/components/FileDropzone";
import { RollingProgressRing } from "@/components/RollingProgressRing";
import {
  downloadBlob,
  formatBytes,
  getPdfInfo,
  PdfMetadataInfo,
  splitPdf,
} from "@/lib/pdf-engine";

export default function SplitPdfPage() {
  const [file, setFile] = useState<File | null>(null);
  const [info, setInfo] = useState<PdfMetadataInfo | null>(null);
  const [mode, setMode] = useState<"ranges" | "all" | "fixed">("ranges");
  const [ranges, setRanges] = useState("1-2, 3-4");
  const [fixedSize, setFixedSize] = useState(1);
  const [isProcessing, setIsProcessing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const handleFile = async (files: File[]) => {
    const f = files[0];
    if (!f) return;
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const meta = await getPdfInfo(f);
      setFile(f);
      setInfo(meta);
      const mid = Math.max(1, Math.floor(meta.pageCount / 2));
      setRanges(
        meta.pageCount > 1 ? `1-${mid}, ${mid + 1}-${meta.pageCount}` : "1"
      );
    } catch {
      setErrorMsg("Could not read this PDF file.");
    }
  };

  const handleSplit = async () => {
    if (!file) return;
    setIsProcessing(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const res = await splitPdf(file, mode, { ranges, fixedSize });
      downloadBlob(res.blob, res.filename);
      setSuccessMsg(
        `Exported ${res.fileCount} ${
          res.fileCount === 1 ? "PDF" : "PDFs (ZIP)"
        } as ${res.filename}`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to split PDF.");
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="w-full px-6 pt-8 pb-20 min-h-[calc(100vh-4rem)]">
      <div className="max-w-5xl mx-auto flex flex-col items-center text-center mb-10">
        <div className="inline-flex items-center gap-1.5 px-4 py-1 rounded-full bg-indigo-50 text-tool-split text-xs font-bold mb-4">
          <span className="material-symbols-outlined text-sm">call_split</span>
          Range &amp; Page Extractor
        </div>
        <h1 className="text-4xl sm:text-5xl font-extrabold text-text-primary tracking-tight">
          Split <span className="text-tool-split">PDF</span> file
        </h1>
        <p className="text-lg text-text-muted mt-2 max-w-2xl">
          Separate one page or a whole set into independent PDF files or a
          clean ZIP archive.
        </p>
      </div>

      {!file || !info ? (
        <div className="max-w-4xl mx-auto">
          <FileDropzone
            multiple={false}
            buttonLabel="Select PDF to Split"
            accentColorClass="text-tool-split"
            accentBgClass="bg-tool-split hover:bg-indigo-600"
            onFilesSelected={handleFile}
          />
        </div>
      ) : (
        <div className="max-w-5xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-7 bg-surface-pure rounded-xl p-6 shadow-sm border border-surface-border/60 space-y-5">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-bold text-text-primary">
                  {file.name}
                </h2>
                <p className="text-sm text-text-muted">
                  {info.pageCount} pages • {formatBytes(file.size)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setFile(null);
                  setInfo(null);
                  setSuccessMsg(null);
                }}
                className="text-xs font-semibold text-text-muted hover:text-tool-merge px-3 py-1.5 rounded-full bg-surface-container-low cursor-pointer"
              >
                Change file
              </button>
            </div>

            <div className="grid grid-cols-3 gap-2">
              {[
                { id: "ranges", label: "Custom Ranges", icon: "tune" },
                { id: "all", label: "Extract All Pages", icon: "layers" },
                { id: "fixed", label: "Fixed Interval", icon: "view_agenda" },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setMode(tab.id as "ranges" | "all" | "fixed")}
                  className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                    mode === tab.id
                      ? "border-tool-split bg-indigo-50/50 text-tool-split font-bold"
                      : "border-surface-border bg-surface-canvas text-secondary hover:text-text-primary font-semibold"
                  }`}
                >
                  <span className="material-symbols-outlined text-xl block mb-1">
                    {tab.icon}
                  </span>
                  <span className="text-xs">{tab.label}</span>
                </button>
              ))}
            </div>

            {mode === "ranges" && (
              <div className="space-y-2">
                <label className="block text-xs font-bold uppercase tracking-wider text-secondary">
                  Page Ranges (comma-separated)
                </label>
                <input
                  type="text"
                  value={ranges}
                  onChange={(e) => setRanges(e.target.value)}
                  placeholder="e.g. 1-3, 4, 5-8"
                  className="w-full px-4 py-3 rounded-xl bg-surface-canvas border border-surface-border text-sm font-semibold text-text-primary focus:outline-none focus:ring-2 focus:ring-tool-split/30"
                />
                <p className="text-xs text-text-muted">
                  Each comma-separated range creates a separate PDF inside a ZIP
                  (or a single PDF if only 1 range).
                </p>
              </div>
            )}

            {mode === "all" && (
              <div className="p-4 rounded-xl bg-surface-canvas border border-surface-border text-sm text-text-muted">
                Every single page (1 to {info.pageCount}) will be extracted into
                its own PDF and bundled into a ZIP download.
              </div>
            )}

            {mode === "fixed" && (
              <div className="space-y-2">
                <label className="block text-xs font-bold uppercase tracking-wider text-secondary">
                  Pages per split file
                </label>
                <input
                  type="number"
                  min={1}
                  max={info.pageCount}
                  value={fixedSize}
                  onChange={(e) =>
                    setFixedSize(Math.max(1, parseInt(e.target.value || "1", 10)))
                  }
                  className="w-32 px-4 py-2.5 rounded-xl bg-surface-canvas border border-surface-border text-sm font-bold text-text-primary"
                />
              </div>
            )}
          </div>

          <div className="lg:col-span-5 bg-surface-pure rounded-xl p-6 shadow-md border border-surface-border/60 space-y-4">
            <h2 className="text-xl font-bold text-text-primary">
              Export Summary
            </h2>
            <p className="text-sm text-text-muted">
              Processed 100% locally in your browser.
            </p>

            {errorMsg && (
              <div className="p-3 rounded-lg bg-error-container text-on-error-container text-xs font-semibold">
                {errorMsg}
              </div>
            )}

            {successMsg && (
              <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold">
                {successMsg}
              </div>
            )}

            <button
              type="button"
              disabled={isProcessing}
              onClick={handleSplit}
              className="w-full py-3.5 px-6 rounded-full bg-tool-split hover:bg-indigo-600 disabled:opacity-75 text-white font-bold text-base shadow-lg transition-all flex items-center justify-center gap-2 cursor-pointer"
            >
              {isProcessing ? (
                <RollingProgressRing size="sm" color="#FFFFFF" />
              ) : (
                <>
                  <span className="material-symbols-outlined text-xl">call_split</span>
                  <span>Split PDF</span>
                </>
              )}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
