"use client";

import { useState } from "react";
import { FileDropzone } from "@/components/FileDropzone";
import { RollingProgressRing } from "@/components/RollingProgressRing";
import {
  compressPdf,
  downloadBytes,
  formatBytes,
  getPdfInfo,
  PdfMetadataInfo,
} from "@/lib/pdf-engine";

type CompressionLevel = "extreme" | "recommended" | "less";

const LEVELS: {
  id: CompressionLevel;
  title: string;
  subtitle: string;
  badge: string;
  estRatio: number;
}[] = [
  {
    id: "extreme",
    title: "Extreme Compression",
    subtitle:
      "Strips metadata & unused object streams for maximum size reduction.",
    badge: "SMALLEST SIZE",
    estRatio: 0.35,
  },
  {
    id: "recommended",
    title: "Recommended Compression",
    subtitle: "Best balance of sharp typography, clean vectors, and compact size.",
    badge: "RECOMMENDED",
    estRatio: 0.55,
  },
  {
    id: "less",
    title: "Less Compression",
    subtitle: "Preserves full document metadata while optimizing stream packing.",
    badge: "HIGHEST QUALITY",
    estRatio: 0.78,
  },
];

export default function CompressPdfPage() {
  const [file, setFile] = useState<File | null>(null);
  const [info, setInfo] = useState<PdfMetadataInfo | null>(null);
  const [level, setLevel] = useState<CompressionLevel>("recommended");
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState<{ current: number; total: number } | null>(null);
  const [result, setResult] = useState<{
    originalBytes: number;
    compressedBytes: number;
    savingsPercent: number;
    filename: string;
  } | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleFile = async (files: File[]) => {
    const f = files[0];
    if (!f) return;
    setErrorMsg(null);
    setResult(null);
    try {
      const meta = await getPdfInfo(f);
      setFile(f);
      setInfo(meta);
    } catch {
      setErrorMsg("Could not parse this PDF file.");
    }
  };

  const handleCompress = async () => {
    if (!file) return;
    setIsProcessing(true);
    setProgress(null);
    setErrorMsg(null);
    try {
      const res = await compressPdf(file, level, (current, total) =>
        setProgress({ current, total })
      );
      const outName = file.name.replace(/\.pdf$/i, "") + "_compressed.pdf";
      downloadBytes(res.bytes, outName);
      setResult({
        originalBytes: res.originalBytes,
        compressedBytes: res.compressedBytes,
        savingsPercent: res.savingsPercent,
        filename: outName,
      });
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Compression failed."
      );
    } finally {
      setIsProcessing(false);
      setProgress(null);
    }
  };

  return (
    <div className="w-full px-6 pt-8 pb-20 min-h-[calc(100vh-4rem)]">
      {/* Top Banner */}
      <section className="max-w-7xl mx-auto flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
        <div className="max-w-2xl">
          <div className="flex items-center gap-2 mb-2">
            <span className="inline-flex items-center justify-center w-7 h-7 rounded-full bg-tool-compress/10 text-tool-compress font-bold">
              <span className="material-symbols-outlined text-base">compress</span>
            </span>
            <span className="text-xs font-bold uppercase tracking-wider text-tool-compress">
              Professional Optimizer
            </span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold text-text-primary tracking-tight">
            Compress PDF file
          </h1>
          <p className="text-lg text-text-muted mt-1">
            Reduce file size while optimizing for maximal PDF quality and
            instant sharing.
          </p>
        </div>

        <div className="flex items-center gap-3 bg-surface-container-low px-4 py-2 rounded-full shadow-sm border border-surface-border/60">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-tool-compress animate-pulse" />
            <span className="text-xs font-semibold text-text-primary">
              {file ? "1 Document Queued" : "Ready for PDF"}
            </span>
          </div>
          <span className="text-secondary text-xs">•</span>
          <span className="text-xs font-semibold text-text-muted">
            Zero Upload
          </span>
        </div>
      </section>

      {!file || !info ? (
        <div className="max-w-4xl mx-auto">
          <FileDropzone
            multiple={false}
            buttonLabel="Select PDF to Compress"
            accentColorClass="text-tool-compress"
            accentBgClass="bg-tool-compress hover:bg-emerald-600"
            onFilesSelected={handleFile}
          />
        </div>
      ) : (
        <section className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left 8 cols */}
          <div className="lg:col-span-7 xl:col-span-8 flex flex-col gap-6">
            <div className="bg-surface-pure rounded-xl p-6 shadow-sm border border-surface-border/60 flex flex-col">
              <div className="flex items-center justify-between pb-4">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-semibold text-text-primary">
                    Ready to process
                  </span>
                  <span className="bg-surface-container-low text-secondary text-xs font-bold px-2.5 py-0.5 rounded-full">
                    {info.pageCount} pages
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setFile(null);
                      setInfo(null);
                      setResult(null);
                    }}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-text-muted hover:text-tool-merge px-3 py-1.5 rounded-full hover:bg-surface-container-low transition-colors cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-sm">
                      swap_horiz
                    </span>
                    <span>Replace file</span>
                  </button>
                </div>
              </div>

              <div className="rounded-xl bg-surface-canvas p-5 flex flex-col md:flex-row items-center gap-6 border border-surface-border/60">
                <div className="relative w-40 h-52 rounded-lg bg-surface-pure shadow-sm shrink-0 flex flex-col overflow-hidden border border-surface-border/60">
                  <div className="h-2 w-full bg-tool-compress" />
                  <div className="p-3 flex-1 flex flex-col justify-between">
                    <div className="space-y-2">
                      <div className="h-2.5 bg-surface-container-high rounded w-3/4" />
                      <div className="h-1.5 bg-surface-container rounded w-full" />
                      <div className="h-1.5 bg-surface-container rounded w-5/6" />
                    </div>
                    <div className="pt-2 flex items-center justify-between text-secondary">
                      <span className="material-symbols-outlined text-sm text-tool-compress">
                        verified
                      </span>
                      <span className="text-[11px] font-bold">
                        p. 01 / {info.pageCount}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex-1 w-full flex flex-col justify-between gap-3">
                  <div>
                    <span className="bg-tool-merge/10 text-tool-merge text-[11px] px-2.5 py-0.5 rounded-full font-bold uppercase">
                      PDF Document
                    </span>
                    <h2 className="text-xl font-bold text-text-primary tracking-tight mt-2 break-all">
                      {file.name}
                    </h2>
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-2 text-text-muted text-sm">
                      <span className="flex items-center gap-1">
                        <span className="material-symbols-outlined text-sm">
                          straighten
                        </span>
                        {info.pageWidthPt} × {info.pageHeightPt} pt
                      </span>
                      <span className="flex items-center gap-1">
                        <span className="material-symbols-outlined text-sm">
                          hard_drive
                        </span>
                        Original: <strong className="text-text-primary">{formatBytes(file.size)}</strong>
                      </span>
                    </div>
                  </div>

                  {result && (
                    <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 space-y-1">
                      <div className="flex items-center justify-between font-bold text-sm gap-2">
                        <span className="flex items-center gap-1.5">
                          <span className="material-symbols-outlined text-tool-compress">
                            check_circle
                          </span>
                          Compressed ({result.savingsPercent}% smaller)
                        </span>
                        <span>
                          {formatBytes(result.originalBytes)} →{" "}
                          {formatBytes(result.compressedBytes)}
                        </span>
                      </div>
                      <p className="text-xs text-emerald-700">
                        Downloaded {result.filename}
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Right 4 cols: Compression Level Selector */}
          <div className="lg:col-span-5 xl:col-span-4 bg-surface-pure rounded-xl p-6 shadow-md border border-surface-border/60 flex flex-col gap-5">
            <div>
              <h2 className="text-xl font-bold text-text-primary">
                Compression Level
              </h2>
              <p className="text-sm text-text-muted mt-1">
                Choose how aggressively to optimize object streams.
              </p>
            </div>

            <div className="flex flex-col gap-3">
              {LEVELS.map((opt) => {
                const selected = level === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setLevel(opt.id)}
                    className={`text-left p-4 rounded-xl border transition-all cursor-pointer ${
                      selected
                        ? "border-tool-compress bg-emerald-50/40 ring-2 ring-tool-compress/20"
                        : "border-surface-border bg-surface-canvas hover:bg-surface-container-low"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-bold text-text-primary">
                        {opt.title}
                      </span>
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                          selected
                            ? "bg-tool-compress text-white"
                            : "bg-surface-container-high text-secondary"
                        }`}
                      >
                        {opt.badge}
                      </span>
                    </div>
                    <p className="text-xs text-text-muted mt-1">{opt.subtitle}</p>
                  </button>
                );
              })}
            </div>

            {errorMsg && (
              <div className="p-3 rounded-lg bg-error-container text-on-error-container text-xs font-semibold">
                {errorMsg}
              </div>
            )}

            <button
              type="button"
              disabled={isProcessing}
              onClick={handleCompress}
              className="w-full py-3.5 px-6 rounded-full bg-tool-compress hover:bg-emerald-600 disabled:opacity-75 text-white font-bold text-base shadow-lg hover:shadow-xl transition-all flex items-center justify-center gap-2 cursor-pointer"
            >
              {isProcessing ? (
                <RollingProgressRing
                  percent={
                    progress ? Math.round((progress.current / progress.total) * 100) : undefined
                  }
                  size="sm"
                  color="#FFFFFF"
                />
              ) : (
                <>
                  <span className="material-symbols-outlined text-xl">compress</span>
                  <span>Compress PDF</span>
                </>
              )}
            </button>
          </div>
        </section>
      )}
    </div>
  );
}
