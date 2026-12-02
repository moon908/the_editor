"use client";

import { useState } from "react";
import { FileDropzone } from "@/components/FileDropzone";
import { RollingProgressRing } from "@/components/RollingProgressRing";
import {
  downloadBytes,
  formatBytes,
  getPdfInfo,
  organizePdf,
} from "@/lib/pdf-engine";

interface PageItem {
  id: string;
  originalIndex: number;
  rotation: number;
  selected: boolean;
  deleted: boolean;
}

export default function OrganizePdfPage() {
  const [file, setFile] = useState<File | null>(null);
  const [pages, setPages] = useState<PageItem[]>([]);
  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  const handleFile = async (files: File[]) => {
    const f = files[0];
    if (!f) return;
    setErrorMsg(null);
    setSavedMsg(null);
    try {
      const info = await getPdfInfo(f);
      setFile(f);
      setPages(
        Array.from({ length: info.pageCount }, (_, idx) => ({
          id: `page-${idx + 1}-${Math.random().toString(36).slice(2, 6)}`,
          originalIndex: idx,
          rotation: 0,
          selected: false,
          deleted: false,
        }))
      );
    } catch {
      setErrorMsg("Could not read this PDF file.");
    }
  };

  const toggleSelect = (id: string) => {
    setPages((prev) =>
      prev.map((p) => (p.id === id ? { ...p, selected: !p.selected } : p))
    );
  };

  const selectAll = () => {
    setPages((prev) => prev.map((p) => ({ ...p, selected: !p.deleted })));
  };

  const deselectAll = () => {
    setPages((prev) => prev.map((p) => ({ ...p, selected: false })));
  };

  const rotatePage = (id: string) => {
    setPages((prev) =>
      prev.map((p) =>
        p.id === id ? { ...p, rotation: (p.rotation + 90) % 360 } : p
      )
    );
  };

  const toggleDeletePage = (id: string) => {
    setPages((prev) =>
      prev.map((p) =>
        p.id === id ? { ...p, deleted: !p.deleted, selected: false } : p
      )
    );
  };

  const deleteSelected = () => {
    setPages((prev) =>
      prev.map((p) =>
        p.selected ? { ...p, deleted: true, selected: false } : p
      )
    );
  };

  const rotateSelected = () => {
    const hasSelected = pages.some((p) => p.selected && !p.deleted);
    setPages((prev) =>
      prev.map((p) => {
        if (p.deleted) return p;
        if (!hasSelected || p.selected) {
          return { ...p, rotation: (p.rotation + 90) % 360 };
        }
        return p;
      })
    );
  };

  const movePage = (from: number, to: number) => {
    if (from === to) return;
    setPages((prev) => {
      const copy = [...prev];
      const [item] = copy.splice(from, 1);
      copy.splice(to, 0, item);
      return copy;
    });
  };

  const handleApply = async () => {
    if (!file) return;
    setIsProcessing(true);
    setErrorMsg(null);
    setSavedMsg(null);
    try {
      const bytes = await organizePdf(
        file,
        pages.map((p) => ({
          originalIndex: p.originalIndex,
          rotation: p.rotation,
          deleted: p.deleted,
        }))
      );
      const outName = file.name.replace(/\.pdf$/i, "") + "_organized.pdf";
      downloadBytes(bytes, outName);
      setSavedMsg(`Saved ${outName} (${formatBytes(bytes.byteLength)})`);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Failed to organize PDF."
      );
    } finally {
      setIsProcessing(false);
    }
  };

  const selectedCount = pages.filter((p) => p.selected && !p.deleted).length;
  const deletedCount = pages.filter((p) => p.deleted).length;
  const activeCount = pages.length - deletedCount;

  return (
    <div className="w-full px-6 max-w-7xl mx-auto pt-8 pb-32 min-h-[calc(100vh-4rem)]">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 mb-6">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-secondary-container text-on-secondary-container text-xs font-bold">
            <span className="material-symbols-outlined text-sm text-tool-organize">
              auto_stories
            </span>
            <span>PAGE WORKSPACE • FIDELITY STUDIO</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-bold text-text-primary tracking-tight">
            Organize PDF Pages
          </h1>
          <p className="text-base text-text-muted">
            Drag to reorder, delete unwanted pages, or rotate pages 90° with
            ease.
          </p>
        </div>

        {file && (
          <div className="flex items-center gap-3 bg-surface-pure rounded-xl p-3 shadow-sm border border-surface-border/60">
            <div className="w-10 h-10 rounded-lg bg-error-container/40 flex items-center justify-center text-primary shrink-0">
              <span className="material-symbols-outlined">picture_as_pdf</span>
            </div>
            <div className="min-w-0 pr-2">
              <p className="text-sm font-semibold text-text-primary truncate max-w-[220px]">
                {file.name}
              </p>
              <p className="text-xs text-text-muted">
                {pages.length} pages • {formatBytes(file.size)}
                {deletedCount > 0 && (
                  <span className="text-primary font-semibold">
                    {" "}
                    • {deletedCount} to remove
                  </span>
                )}
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setFile(null);
                setPages([]);
                setSavedMsg(null);
              }}
              className="w-8 h-8 rounded-full bg-surface-container-low hover:bg-surface-container flex items-center justify-center text-secondary transition-colors cursor-pointer"
              title="Change Document"
            >
              <span className="material-symbols-outlined text-sm">
                swap_horiz
              </span>
            </button>
          </div>
        )}
      </div>

      {!file ? (
        <div className="max-w-4xl mx-auto mt-8">
          <FileDropzone
            multiple={false}
            buttonLabel="Select PDF to Organize"
            accentColorClass="text-tool-organize"
            accentBgClass="bg-tool-organize hover:bg-cyan-600"
            onFilesSelected={handleFile}
          />
        </div>
      ) : (
        <>
          {/* Controls Bar */}
          <div className="bg-surface-pure rounded-xl p-3 shadow-sm border border-surface-border/60 mb-6 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={selectAll}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold text-text-primary bg-surface-container-low hover:bg-surface-container transition-colors cursor-pointer"
              >
                <span className="material-symbols-outlined text-sm">
                  select_all
                </span>
                Select All
              </button>
              <button
                type="button"
                onClick={deselectAll}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold text-secondary hover:text-text-primary hover:bg-surface-container-low transition-colors cursor-pointer"
              >
                <span className="material-symbols-outlined text-sm">
                  tab_unselected
                </span>
                Deselect
              </button>
              <div className="h-5 w-px bg-surface-border mx-1" />
              <button
                type="button"
                disabled={selectedCount === 0}
                onClick={deleteSelected}
                className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full text-xs font-semibold bg-error-container text-on-error-container hover:bg-error/20 disabled:opacity-40 transition-all cursor-pointer"
              >
                <span className="material-symbols-outlined text-sm text-primary">
                  delete
                </span>
                Delete Selected ({selectedCount})
              </button>
              <button
                type="button"
                onClick={rotateSelected}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold text-text-primary bg-surface-container-low hover:bg-surface-container transition-colors cursor-pointer"
              >
                <span className="material-symbols-outlined text-sm">
                  rotate_right
                </span>
                Rotate {selectedCount > 0 ? "Selected" : "All"} 90°
              </button>
            </div>

            <div className="text-xs font-semibold text-text-muted">
              Drag any page card to reorder
            </div>
          </div>

          {errorMsg && (
            <div className="mb-4 p-3 rounded-xl bg-error-container text-on-error-container text-sm font-semibold">
              {errorMsg}
            </div>
          )}

          {/* Pages Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4">
            {pages.map((page, idx) => (
              <div
                key={page.id}
                draggable={!page.deleted}
                onDragStart={() => setDragIdx(idx)}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => {
                  if (dragIdx !== null) {
                    movePage(dragIdx, idx);
                    setDragIdx(null);
                  }
                }}
                className={`group relative flex flex-col bg-surface-pure rounded-xl p-2.5 border transition-all duration-200 ${
                  page.deleted
                    ? "opacity-45 border-dashed border-error/50 bg-red-50/30"
                    : page.selected
                    ? "border-tool-organize ring-2 ring-tool-organize/30 shadow-md cursor-grab"
                    : "border-surface-border/70 shadow-sm hover:shadow-md cursor-grab"
                }`}
              >
                <div className="relative w-full aspect-[3/4] bg-surface-container-low rounded-lg overflow-hidden flex flex-col justify-between p-3">
                  <div className="flex items-center justify-between z-10">
                    <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-surface-pure text-text-primary shadow-sm">
                      #{page.originalIndex + 1}
                    </span>
                    {!page.deleted && (
                      <input
                        type="checkbox"
                        checked={page.selected}
                        onChange={() => toggleSelect(page.id)}
                        className="w-4 h-4 rounded accent-tool-organize cursor-pointer"
                      />
                    )}
                  </div>

                  {/* Page visual */}
                  <div
                    className="my-auto flex flex-col items-center justify-center transition-transform duration-300"
                    style={{ transform: `rotate(${page.rotation}deg)` }}
                  >
                    <div className="w-full space-y-1.5 opacity-60 px-2">
                      <div className="w-2/3 h-2 bg-text-primary/20 rounded" />
                      <div className="w-full h-1.5 bg-text-primary/10 rounded" />
                      <div className="w-4/5 h-1.5 bg-text-primary/10 rounded" />
                      <div className="w-full h-10 bg-tool-organize/15 rounded-md mt-2 flex items-center justify-center">
                        <span className="material-symbols-outlined text-tool-organize text-lg">
                          article
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between text-[10px] text-text-muted font-mono">
                    <span>{page.deleted ? "REMOVED" : `POS ${idx + 1}`}</span>
                    {page.rotation !== 0 && <span>{page.rotation}°</span>}
                  </div>

                  {/* Hover Quick Actions */}
                  <div className="absolute inset-0 bg-surface-pure/85 backdrop-blur-[2px] opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2 z-20">
                    {!page.deleted && (
                      <button
                        type="button"
                        onClick={() => rotatePage(page.id)}
                        className="w-9 h-9 rounded-full bg-surface-pure text-text-primary shadow hover:bg-surface-container flex items-center justify-center cursor-pointer"
                        title="Rotate 90°"
                      >
                        <span className="material-symbols-outlined text-base">
                          rotate_right
                        </span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => toggleDeletePage(page.id)}
                      className={`w-9 h-9 rounded-full shadow flex items-center justify-center cursor-pointer ${
                        page.deleted
                          ? "bg-tool-compress text-white"
                          : "bg-error-container text-primary hover:bg-error hover:text-white"
                      }`}
                      title={page.deleted ? "Restore Page" : "Remove Page"}
                    >
                      <span className="material-symbols-outlined text-base">
                        {page.deleted ? "restore_from_trash" : "delete"}
                      </span>
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Sticky Bottom Action Bar */}
          <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-40 w-[92%] max-w-3xl bg-surface-pure/95 backdrop-blur-md border border-surface-border shadow-2xl rounded-full px-6 py-3 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 text-sm">
              <span className="font-bold text-text-primary">
                {activeCount} {activeCount === 1 ? "page" : "pages"} remaining
              </span>
              {savedMsg && (
                <span className="hidden sm:inline-flex items-center gap-1 text-xs font-semibold text-tool-compress">
                  <span className="material-symbols-outlined text-sm">
                    check_circle
                  </span>
                  {savedMsg}
                </span>
              )}
            </div>

            <button
              type="button"
              disabled={activeCount === 0 || isProcessing}
              onClick={handleApply}
              className="inline-flex items-center justify-center gap-2 bg-tool-organize hover:bg-cyan-600 disabled:opacity-40 text-white font-bold text-sm px-6 py-2.5 rounded-full shadow-md transition-all cursor-pointer min-w-[180px]"
            >
              {isProcessing ? (
                <RollingProgressRing size="sm" color="#FFFFFF" />
              ) : (
                <>
                  <span className="material-symbols-outlined text-lg">download</span>
                  <span>Apply &amp; Download PDF</span>
                </>
              )}
            </button>
          </div>
        </>
      )}
    </div>
  );
}
