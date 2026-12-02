"use client";

import { useState } from "react";
import { FileDropzone } from "@/components/FileDropzone";
import { RollingProgressRing } from "@/components/RollingProgressRing";
import {
  downloadBytes,
  formatBytes,
  getPdfInfo,
  mergePdfs,
} from "@/lib/pdf-engine";

interface QueuedPdf {
  id: string;
  file: File;
  pages: number;
  rotation: number;
}

export default function MergePdfPage() {
  const [queue, setQueue] = useState<QueuedPdf[]>([]);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [outputName, setOutputName] = useState("PaperlyLabs_Merged.pdf");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successInfo, setSuccessInfo] = useState<{
    filename: string;
    size: string;
    pages: number;
  } | null>(null);

  const handleFilesSelected = async (files: File[]) => {
    setErrorMsg(null);
    setSuccessInfo(null);
    const pdfs = files.filter(
      (f) => f.type === "application/pdf" || f.name.toLowerCase().endsWith(".pdf")
    );
    if (pdfs.length === 0) {
      setErrorMsg("Please select valid PDF files.");
      return;
    }

    const loaded: QueuedPdf[] = [];
    for (const file of pdfs) {
      try {
        const info = await getPdfInfo(file);
        loaded.push({
          id: `${file.name}-${file.size}-${Math.random().toString(36).slice(2)}`,
          file,
          pages: info.pageCount,
          rotation: 0,
        });
      } catch {
        setErrorMsg(`Could not read "${file.name}". It may be corrupted.`);
      }
    }
    setQueue((prev) => [...prev, ...loaded]);
  };

  const rotateItem = (id: string) => {
    setQueue((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, rotation: (item.rotation + 90) % 360 } : item
      )
    );
  };

  const removeItem = (id: string) => {
    setQueue((prev) => prev.filter((item) => item.id !== id));
  };

  const moveItem = (fromIndex: number, toIndex: number) => {
    if (fromIndex === toIndex) return;
    setQueue((prev) => {
      const copy = [...prev];
      const [moved] = copy.splice(fromIndex, 1);
      copy.splice(toIndex, 0, moved);
      return copy;
    });
  };

  const handleMerge = async () => {
    if (queue.length < 2) {
      setErrorMsg("Add at least 2 PDF files to merge.");
      return;
    }
    setIsProcessing(true);
    setErrorMsg(null);
    try {
      const mergedBytes = await mergePdfs(
        queue.map((q) => ({ file: q.file, rotation: q.rotation }))
      );
      const safeName = outputName.trim().endsWith(".pdf")
        ? outputName.trim()
        : `${outputName.trim() || "PaperlyLabs_Merged"}.pdf`;
      downloadBytes(mergedBytes, safeName);
      setSuccessInfo({
        filename: safeName,
        size: formatBytes(mergedBytes.byteLength),
        pages: queue.reduce((acc, q) => acc + q.pages, 0),
      });
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Failed to merge PDFs."
      );
    } finally {
      setIsProcessing(false);
    }
  };

  const totalPages = queue.reduce((acc, q) => acc + q.pages, 0);
  const totalBytes = queue.reduce((acc, q) => acc + q.file.size, 0);

  return (
    <div className="w-full bg-gradient-to-b from-surface-canvas via-surface-container-low to-surface-canvas pt-8 pb-20 px-6 relative overflow-hidden min-h-[calc(100vh-4rem)]">
      <div className="absolute -top-32 -left-20 w-96 h-96 rounded-full bg-tool-merge/5 blur-3xl pointer-events-none" />
      <div className="absolute top-1/2 -right-32 w-80 h-80 rounded-full bg-tool-split/5 blur-3xl pointer-events-none" />

      {/* Header */}
      <div className="max-w-6xl mx-auto flex flex-col items-center text-center mb-10 relative z-10">
        <div className="inline-flex items-center gap-1.5 px-4 py-1 rounded-full bg-error-container text-on-error-container text-xs font-semibold mb-4 shadow-sm">
          <span className="material-symbols-outlined text-sm material-symbols-filled">
            auto_fix_high
          </span>
          Document Flow Studio • Precision Engine
        </div>
        <h1 className="text-4xl sm:text-5xl font-extrabold text-text-primary tracking-tight max-w-3xl">
          Merge <span className="text-tool-merge">PDF</span> files
        </h1>
        <p className="text-lg text-text-muted mt-2 max-w-2xl">
          Combine PDFs in the order you want with the easiest, fastest, and most
          secure PDF merger available online.
        </p>
      </div>

      {/* Main Grid */}
      <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8 items-start relative z-10">
        {/* Left 8 cols */}
        <div className="lg:col-span-8 flex flex-col gap-6">
          <FileDropzone
            buttonLabel="Select PDF files"
            multiple
            onFilesSelected={handleFilesSelected}
          />

          {/* Queue Card */}
          <div className="bg-surface-pure rounded-xl p-6 shadow-md border border-surface-border/60 flex flex-col gap-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span className="w-2.5 h-2.5 rounded-full bg-tool-merge animate-pulse" />
                <h2 className="text-xl font-semibold text-text-primary">
                  Queued Files to Merge
                </h2>
                <span className="px-2.5 py-0.5 rounded-full bg-surface-container-high text-secondary text-xs font-bold">
                  {queue.length} {queue.length === 1 ? "item" : "items"}
                </span>
              </div>
              <div className="flex items-center gap-1.5 text-secondary text-sm">
                <span className="material-symbols-outlined text-sm">
                  swap_horizontal_circle
                </span>
                <span>Drag cards to reorder sequence</span>
              </div>
            </div>

            {queue.length === 0 ? (
              <div className="py-12 text-center text-text-muted border border-dashed border-surface-border rounded-xl bg-surface-canvas/50">
                <span className="material-symbols-outlined text-4xl text-text-muted/50 mb-2">
                  queue
                </span>
                <p className="text-sm font-medium">
                  No PDFs queued yet. Select or drop 2 or more PDF files above.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
                {queue.map((item, idx) => (
                  <div
                    key={item.id}
                    draggable
                    onDragStart={() => setDragIndex(idx)}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={() => {
                      if (dragIndex !== null) {
                        moveItem(dragIndex, idx);
                        setDragIndex(null);
                      }
                    }}
                    className={`group relative bg-surface-canvas rounded-xl p-4 border border-surface-border/70 shadow-sm hover:shadow-lg transition-all duration-200 cursor-grab active:cursor-grabbing flex flex-col justify-between aspect-[3/4] ${
                      dragIndex === idx ? "opacity-50 scale-95" : ""
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1 mb-2">
                      <span className="material-symbols-outlined text-text-muted hover:text-text-primary">
                        drag_indicator
                      </span>
                      <span className="px-2 py-0.5 rounded bg-surface-container-high text-text-primary text-[11px] font-bold">
                        #{idx + 1}
                      </span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => rotateItem(item.id)}
                          className="p-1 rounded-full text-secondary hover:text-text-primary hover:bg-surface-container-highest transition-colors cursor-pointer"
                          title="Rotate clockwise"
                        >
                          <span className="material-symbols-outlined text-sm">
                            rotate_right
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => removeItem(item.id)}
                          className="p-1 rounded-full text-secondary hover:text-error hover:bg-error-container transition-colors cursor-pointer"
                          title="Remove file"
                        >
                          <span className="material-symbols-outlined text-sm">
                            close
                          </span>
                        </button>
                      </div>
                    </div>

                    <div className="flex-1 bg-surface-pure rounded-lg shadow-inner p-3 flex flex-col items-center justify-center relative overflow-hidden">
                      <div
                        className="w-full h-full flex flex-col justify-between p-2 transition-transform duration-300"
                        style={{ transform: `rotate(${item.rotation}deg)` }}
                      >
                        <div className="space-y-1.5 opacity-60">
                          <div className="h-2.5 w-3/4 bg-text-primary/20 rounded" />
                          <div className="h-1.5 w-full bg-text-primary/10 rounded" />
                          <div className="h-1.5 w-5/6 bg-text-primary/10 rounded" />
                        </div>
                        <div className="flex items-center justify-center my-auto">
                          <span className="material-symbols-outlined text-4xl text-tool-merge/30">
                            picture_as_pdf
                          </span>
                        </div>
                        <div className="h-1.5 w-1/2 bg-text-primary/10 rounded opacity-50" />
                      </div>
                      <div className="absolute bottom-2 left-2 bg-surface-pure/95 backdrop-blur-sm px-2 py-0.5 rounded text-tool-merge text-[11px] font-bold shadow-sm">
                        {item.pages} {item.pages === 1 ? "Page" : "Pages"}
                      </div>
                      {item.rotation !== 0 && (
                        <div className="absolute bottom-2 right-2 bg-text-primary text-white px-1.5 py-0.5 rounded text-[10px] font-bold">
                          {item.rotation}°
                        </div>
                      )}
                    </div>

                    <div className="mt-3 pt-1">
                      <p
                        className="text-sm font-semibold text-text-primary truncate"
                        title={item.file.name}
                      >
                        {item.file.name}
                      </p>
                      <div className="flex items-center justify-between text-secondary text-xs font-medium mt-0.5">
                        <span>PDF Document</span>
                        <span>{formatBytes(item.file.size)}</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right 4 cols: Sticky Action Panel */}
        <div className="lg:col-span-4 lg:sticky lg:top-24 bg-surface-pure rounded-xl p-6 shadow-md border border-surface-border/60 flex flex-col gap-5">
          <div>
            <h2 className="text-xl font-bold text-text-primary">
              Merge Options
            </h2>
            <p className="text-sm text-text-muted mt-1">
              Review sequence and output filename before merging.
            </p>
          </div>

          <div className="space-y-3 bg-surface-canvas p-4 rounded-xl border border-surface-border/60">
            <div className="flex items-center justify-between text-sm">
              <span className="text-text-muted">Files queued</span>
              <span className="font-bold text-text-primary">{queue.length}</span>
            </div>
            <div className="flex items-center justify-between text-sm">
              <span className="text-text-muted">Total pages</span>
              <span className="font-bold text-text-primary">{totalPages}</span>
            </div>
            <div className="flex items-center justify-between text-sm">
              <span className="text-text-muted">Combined size</span>
              <span className="font-bold text-text-primary">
                {formatBytes(totalBytes)}
              </span>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-secondary mb-1.5">
              Output Filename
            </label>
            <input
              type="text"
              value={outputName}
              onChange={(e) => setOutputName(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-lg bg-surface-canvas border border-surface-border text-sm font-medium text-text-primary focus:outline-none focus:ring-2 focus:ring-tool-merge/30"
            />
          </div>

          {errorMsg && (
            <div className="p-3 rounded-lg bg-error-container text-on-error-container text-xs font-semibold flex items-center gap-2">
              <span className="material-symbols-outlined text-base">error</span>
              <span>{errorMsg}</span>
            </div>
          )}

          {successInfo && (
            <div className="p-3.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs space-y-1">
              <div className="font-bold flex items-center gap-1.5">
                <span className="material-symbols-outlined text-base text-tool-compress">
                  check_circle
                </span>
                Merged &amp; Downloaded!
              </div>
              <p>
                {successInfo.filename} • {successInfo.pages} pages •{" "}
                {successInfo.size}
              </p>
            </div>
          )}

          <button
            type="button"
            disabled={queue.length < 2 || isProcessing}
            onClick={handleMerge}
            className="w-full py-3.5 px-6 rounded-full bg-tool-merge hover:bg-primary disabled:opacity-40 disabled:cursor-not-allowed text-white font-bold text-base shadow-lg hover:shadow-xl transition-all flex items-center justify-center gap-2 cursor-pointer"
          >
            {isProcessing ? (
              <RollingProgressRing size="sm" color="#FFFFFF" />
            ) : (
              <>
                <span className="material-symbols-outlined text-xl">call_merge</span>
                <span>Merge PDF</span>
              </>
            )}
          </button>

          {queue.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setQueue([]);
                setSuccessInfo(null);
              }}
              className="w-full py-2 text-xs font-semibold text-text-muted hover:text-error transition-colors cursor-pointer"
            >
              Clear all queued files
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
