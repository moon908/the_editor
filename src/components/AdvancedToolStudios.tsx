"use client";

import { useEffect, useRef, useState } from "react";
import { FileDropzone } from "@/components/FileDropzone";
import { RollingProgressRing } from "@/components/RollingProgressRing";
import { downloadBlob, downloadBytes, formatBytes } from "@/lib/pdf-engine";
import { consumeHandoffFiles } from "@/lib/file-handoff";
import { removeImageBackground } from "@/lib/image-and-ocr-engine";
import {
  addPageNumbersPdf,
  comparePdfPage,
  ComparePageResult,
  cropPdfPages,
  CropMarginsPct,
  DetectedFormField,
  fillPdfFormFields,
  generatePassportPhotoAndSheet,
  inspectPdfFormFields,
  PageNumberFormat,
  PageNumberPosition,
  PASSPORT_PRESETS,
  PassportPreset,
  redactAndSanitizePdf,
  RedactRect,
  renderPdfPageToDataUrl,
} from "@/lib/advanced-pdf-engine";

/* -------------------------------------------------------------------------- */
/* 1. PDF Redact & Sanitize Studio                                            */
/* -------------------------------------------------------------------------- */
export function RedactPdfStudio() {
  const [file, setFile] = useState<File | null>(null);
  const [pageNumber, setPageNumber] = useState(1);
  const [pageCount, setPageCount] = useState(1);
  const [pageUrl, setPageUrl] = useState<string | null>(null);
  const [rects, setRects] = useState<RedactRect[]>([]);
  const [stripMetadata, setStripMetadata] = useState(true);
  const [isProcessing, setIsProcessing] = useState(false);
  const [progressPct, setProgressPct] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const containerRef = useRef<HTMLDivElement>(null);
  const [dragStart, setDragStart] = useState<{ x: number; y: number } | null>(null);
  const [draftRect, setDraftRect] = useState<{ x: number; y: number; w: number; h: number } | null>(
    null
  );

  useEffect(() => {
    const incoming = consumeHandoffFiles();
    if (incoming.length > 0) setFile(incoming[0]);
  }, []);

  useEffect(() => {
    if (!file) return;
    let cancelled = false;
    renderPdfPageToDataUrl(file, pageNumber, 1.5)
      .then((res) => {
        if (!cancelled) {
          setPageUrl(res.dataUrl);
          setPageCount(res.pageCount);
        }
      })
      .catch((err) => {
        if (!cancelled) setErrorMsg(err instanceof Error ? err.message : "Failed to render PDF.");
      });
    return () => {
      cancelled = true;
    };
  }, [file, pageNumber]);

  const getRelCoords = (e: React.MouseEvent<HTMLDivElement>) => {
    const box = containerRef.current?.getBoundingClientRect();
    if (!box) return { x: 0, y: 0 };
    return {
      x: Math.max(0, Math.min(1, (e.clientX - box.left) / box.width)),
      y: Math.max(0, Math.min(1, (e.clientY - box.top) / box.height)),
    };
  };

  const handleMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    const pt = getRelCoords(e);
    setDragStart(pt);
    setDraftRect({ x: pt.x, y: pt.y, w: 0, h: 0 });
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!dragStart) return;
    const pt = getRelCoords(e);
    setDraftRect({
      x: Math.min(dragStart.x, pt.x),
      y: Math.min(dragStart.y, pt.y),
      w: Math.abs(pt.x - dragStart.x),
      h: Math.abs(pt.y - dragStart.y),
    });
  };

  const handleMouseUp = () => {
    if (draftRect && draftRect.w > 0.01 && draftRect.h > 0.01) {
      setRects((prev) => [
        ...prev,
        {
          pageNumber,
          xPct: draftRect.x,
          yPct: draftRect.y,
          wPct: draftRect.w,
          hPct: draftRect.h,
        },
      ]);
    }
    setDragStart(null);
    setDraftRect(null);
  };

  const handleApplyRedact = async () => {
    if (!file) return;
    setIsProcessing(true);
    setErrorMsg(null);
    setProgressPct(0);
    try {
      const bytes = await redactAndSanitizePdf(
        file,
        rects,
        { stripMetadata },
        (cur, tot) => setProgressPct(Math.round((cur / tot) * 100))
      );
      setProgressPct(100);
      const base = file.name.replace(/\.pdf$/i, "");
      downloadBytes(bytes, `${base}_redacted.pdf`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to redact PDF.");
    } finally {
      setIsProcessing(false);
    }
  };

  const currentRects = rects.filter((r) => r.pageNumber === pageNumber);

  return (
    <div className="max-w-6xl mx-auto px-6 py-10 space-y-6">
      <div className="text-center space-y-2">
        <h1 className="text-4xl font-extrabold text-text-primary">
          Redact &amp; <span className="text-text-primary underline decoration-tool-merge">Sanitize</span> PDF
        </h1>
        <p className="text-base text-text-muted">
          Draw black-out boxes over sensitive info, flatten pages permanently, and strip metadata.
        </p>
      </div>

      {!file ? (
        <FileDropzone
          multiple={false}
          buttonLabel="Select PDF to Redact"
          accentColorClass="text-tool-merge"
          accentBgClass="bg-tool-merge hover:bg-primary"
          onFilesSelected={(f) => {
            setFile(f[0] ?? null);
            setRects([]);
            setPageNumber(1);
          }}
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-8 bg-surface-pure rounded-2xl border border-surface-border p-5 shadow-sm space-y-4">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={pageNumber <= 1}
                  onClick={() => setPageNumber((p) => Math.max(1, p - 1))}
                  className="px-3 py-1.5 rounded-lg bg-[#F2F2F7] disabled:opacity-40 text-xs font-bold cursor-pointer"
                >
                  Prev
                </button>
                <span className="text-xs font-bold text-secondary">
                  Page {pageNumber} of {pageCount}
                </span>
                <button
                  type="button"
                  disabled={pageNumber >= pageCount}
                  onClick={() => setPageNumber((p) => Math.min(pageCount, p + 1))}
                  className="px-3 py-1.5 rounded-lg bg-[#F2F2F7] disabled:opacity-40 text-xs font-bold cursor-pointer"
                >
                  Next
                </button>
              </div>
              <span className="text-xs font-semibold text-text-muted">
                Click &amp; drag on the page to draw redaction boxes
              </span>
            </div>

            <div className="rounded-xl bg-[#F2F2F7] p-4 flex justify-center overflow-auto">
              {pageUrl && (
                <div
                  ref={containerRef}
                  onMouseDown={handleMouseDown}
                  onMouseMove={handleMouseMove}
                  onMouseUp={handleMouseUp}
                  className="relative inline-block select-none cursor-crosshair shadow-md"
                >
                  <img
                    src={pageUrl}
                    alt={`Page ${pageNumber}`}
                    draggable={false}
                    className="max-h-[600px] w-auto block"
                  />
                  {currentRects.map((r, i) => (
                    <div
                      key={i}
                      style={{
                        left: `${r.xPct * 100}%`,
                        top: `${r.yPct * 100}%`,
                        width: `${r.wPct * 100}%`,
                        height: `${r.hPct * 100}%`,
                      }}
                      className="absolute bg-black/90 border border-red-500/60"
                    />
                  ))}
                  {draftRect && (
                    <div
                      style={{
                        left: `${draftRect.x * 100}%`,
                        top: `${draftRect.y * 100}%`,
                        width: `${draftRect.w * 100}%`,
                        height: `${draftRect.h * 100}%`,
                      }}
                      className="absolute bg-black/60 border-2 border-dashed border-red-500 pointer-events-none"
                    />
                  )}
                </div>
              )}
            </div>
          </div>

          <div className="lg:col-span-4 bg-surface-pure rounded-2xl border border-surface-border p-6 shadow-sm space-y-5 h-fit">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase text-secondary">
                Redaction Boxes ({rects.length})
              </span>
              <button
                type="button"
                onClick={() => {
                  setFile(null);
                  setRects([]);
                }}
                className="text-xs font-bold text-tool-merge cursor-pointer"
              >
                Change PDF
              </button>
            </div>

            {rects.length > 0 && (
              <button
                type="button"
                onClick={() => setRects((prev) => prev.slice(0, -1))}
                className="w-full py-2 rounded-xl bg-[#F2F2F7] hover:bg-slate-200 text-xs font-bold text-text-primary cursor-pointer"
              >
                Undo Last Box
              </button>
            )}

            <label className="flex items-center justify-between p-3 rounded-xl bg-[#F2F2F7] cursor-pointer">
              <div>
                <p className="text-xs font-bold text-text-primary">Strip All Metadata</p>
                <p className="text-[11px] text-text-muted">
                  Removes author, title, keywords &amp; producer
                </p>
              </div>
              <input
                type="checkbox"
                checked={stripMetadata}
                onChange={(e) => setStripMetadata(e.target.checked)}
                className="accent-tool-merge w-4 h-4"
              />
            </label>

            {errorMsg && <p className="text-xs font-bold text-error">{errorMsg}</p>}

            <button
              type="button"
              disabled={isProcessing}
              onClick={handleApplyRedact}
              className="w-full py-3 rounded-xl bg-text-primary hover:opacity-90 disabled:opacity-80 text-white font-bold text-sm shadow-md cursor-pointer inline-flex items-center justify-center"
            >
              {isProcessing ? (
                <RollingProgressRing percent={progressPct} size="sm" color="#FFFFFF" />
              ) : (
                "Apply Redaction & Download"
              )}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 2. Interactive PDF Form Filler Studio                                      */
/* -------------------------------------------------------------------------- */
export function FillPdfStudio() {
  const [file, setFile] = useState<File | null>(null);
  const [fields, setFields] = useState<DetectedFormField[]>([]);
  const [values, setValues] = useState<Record<string, string | boolean | string[]>>({});
  const [flatten, setFlatten] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    const incoming = consumeHandoffFiles();
    if (incoming.length > 0) setFile(incoming[0]);
  }, []);

  useEffect(() => {
    if (!file) return;
    setIsLoading(true);
    setErrorMsg(null);
    inspectPdfFormFields(file)
      .then((detected) => {
        setFields(detected);
        const initial: Record<string, string | boolean | string[]> = {};
        for (const f of detected) initial[f.name] = f.value;
        setValues(initial);
      })
      .catch((err) => {
        setErrorMsg(err instanceof Error ? err.message : "Could not inspect PDF form.");
      })
      .finally(() => setIsLoading(false));
  }, [file]);

  const handleSave = async () => {
    if (!file) return;
    setIsSaving(true);
    setErrorMsg(null);
    try {
      const bytes = await fillPdfFormFields(file, values, flatten);
      const base = file.name.replace(/\.pdf$/i, "");
      downloadBytes(bytes, `${base}_filled.pdf`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to save filled PDF.");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-6 py-10 space-y-6">
      <div className="text-center space-y-2">
        <h1 className="text-4xl font-extrabold text-text-primary">
          Fill PDF <span className="text-[#007AFF]">Forms</span>
        </h1>
        <p className="text-base text-text-muted">
          Automatically detect fillable AcroForm fields and complete government or tax PDFs locally.
        </p>
      </div>

      {!file ? (
        <FileDropzone
          multiple={false}
          buttonLabel="Select Fillable PDF Form"
          accentColorClass="text-[#007AFF]"
          accentBgClass="bg-[#007AFF] hover:bg-blue-600"
          onFilesSelected={(f) => setFile(f[0] ?? null)}
        />
      ) : (
        <div className="bg-surface-pure rounded-2xl border border-surface-border p-6 shadow-sm space-y-5">
          <div className="flex items-center justify-between">
            <div>
              <span className="font-bold text-sm text-text-primary">{file.name}</span>
              <span className="ml-2 text-xs text-text-muted">
                ({formatBytes(file.size)} • {fields.length} fields detected)
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                setFile(null);
                setFields([]);
              }}
              className="text-xs font-bold text-tool-merge cursor-pointer"
            >
              Change File
            </button>
          </div>

          {isLoading ? (
            <div className="py-10 flex justify-center">
              <RollingProgressRing size="lg" color="#007AFF" />
            </div>
          ) : fields.length === 0 ? (
            <div className="p-6 rounded-xl bg-[#F2F2F7] text-center space-y-2">
              <p className="text-sm font-bold text-text-primary">
                No interactive AcroForm fields found in this PDF.
              </p>
              <p className="text-xs text-text-muted">
                This PDF appears to be flat/non-fillable. Use Sign PDF to place signatures or text stamps.
              </p>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-h-[480px] overflow-y-auto pr-1">
                {fields.map((f) => (
                  <div key={f.name} className="space-y-1">
                    <label className="block text-xs font-bold text-secondary truncate">
                      {f.name}
                    </label>
                    {f.type === "text" && (
                      <input
                        type="text"
                        value={String(values[f.name] ?? "")}
                        onChange={(e) =>
                          setValues((prev) => ({ ...prev, [f.name]: e.target.value }))
                        }
                        className="w-full px-3 py-2 rounded-xl bg-[#F2F2F7] text-sm text-text-primary focus:outline-none focus:ring-2 focus:ring-[#007AFF]/40"
                      />
                    )}
                    {f.type === "checkbox" && (
                      <label className="inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-[#F2F2F7] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={Boolean(values[f.name])}
                          onChange={(e) =>
                            setValues((prev) => ({ ...prev, [f.name]: e.target.checked }))
                          }
                          className="accent-[#007AFF] w-4 h-4"
                        />
                        <span className="text-xs font-semibold">Checked</span>
                      </label>
                    )}
                    {(f.type === "dropdown" || f.type === "radio") && (
                      <select
                        value={String(values[f.name] ?? "")}
                        onChange={(e) =>
                          setValues((prev) => ({ ...prev, [f.name]: e.target.value }))
                        }
                        className="w-full px-3 py-2 rounded-xl bg-[#F2F2F7] text-sm text-text-primary"
                      >
                        <option value="">Select...</option>
                        {f.options?.map((opt) => (
                          <option key={opt} value={opt}>
                            {opt}
                          </option>
                        ))}
                      </select>
                    )}
                  </div>
                ))}
              </div>

              <label className="flex items-center gap-2.5 text-xs font-bold text-text-primary cursor-pointer pt-2">
                <input
                  type="checkbox"
                  checked={flatten}
                  onChange={(e) => setFlatten(e.target.checked)}
                  className="accent-[#007AFF] w-4 h-4"
                />
                Flatten form fields (lock values permanently)
              </label>

              {errorMsg && <p className="text-xs font-bold text-error">{errorMsg}</p>}

              <button
                type="button"
                disabled={isSaving}
                onClick={handleSave}
                className="px-8 py-3 rounded-xl bg-[#007AFF] hover:bg-blue-600 disabled:opacity-80 text-white font-bold text-sm shadow-md cursor-pointer inline-flex items-center justify-center min-w-[180px]"
              >
                {isSaving ? (
                  <RollingProgressRing size="sm" color="#FFFFFF" />
                ) : (
                  "Download Filled PDF"
                )}
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 3. Crop PDF Studio                                                         */
/* -------------------------------------------------------------------------- */
export function CropPdfStudio() {
  const [file, setFile] = useState<File | null>(null);
  const [pageNumber, setPageNumber] = useState(1);
  const [pageCount, setPageCount] = useState(1);
  const [pageUrl, setPageUrl] = useState<string | null>(null);
  const [margins, setMargins] = useState<CropMarginsPct>({
    top: 0.05,
    right: 0.05,
    bottom: 0.05,
    left: 0.05,
  });
  const [applyAll, setApplyAll] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    const incoming = consumeHandoffFiles();
    if (incoming.length > 0) setFile(incoming[0]);
  }, []);

  useEffect(() => {
    if (!file) return;
    renderPdfPageToDataUrl(file, pageNumber, 1.4).then((res) => {
      setPageUrl(res.dataUrl);
      setPageCount(res.pageCount);
    });
  }, [file, pageNumber]);

  const handleCrop = async () => {
    if (!file) return;
    setIsSaving(true);
    try {
      const bytes = await cropPdfPages(file, margins, applyAll ? "all" : pageNumber);
      downloadBytes(bytes, `${file.name.replace(/\.pdf$/i, "")}_cropped.pdf`);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-6 py-10 space-y-6">
      <div className="text-center space-y-2">
        <h1 className="text-4xl font-extrabold text-text-primary">
          Crop <span className="text-[#5856D6]">PDF</span>
        </h1>
        <p className="text-base text-text-muted">
          Trim white margins or adjust page framing across one or all PDF pages.
        </p>
      </div>

      {!file ? (
        <FileDropzone
          multiple={false}
          buttonLabel="Select PDF to Crop"
          accentColorClass="text-[#5856D6]"
          accentBgClass="bg-[#5856D6] hover:bg-indigo-700"
          onFilesSelected={(f) => setFile(f[0] ?? null)}
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-8 bg-surface-pure rounded-2xl border border-surface-border p-5 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={pageNumber <= 1}
                  onClick={() => setPageNumber((p) => p - 1)}
                  className="px-3 py-1.5 rounded-lg bg-[#F2F2F7] disabled:opacity-40 text-xs font-bold cursor-pointer"
                >
                  Prev
                </button>
                <span className="text-xs font-bold text-secondary">
                  Page {pageNumber} / {pageCount}
                </span>
                <button
                  type="button"
                  disabled={pageNumber >= pageCount}
                  onClick={() => setPageNumber((p) => p + 1)}
                  className="px-3 py-1.5 rounded-lg bg-[#F2F2F7] disabled:opacity-40 text-xs font-bold cursor-pointer"
                >
                  Next
                </button>
              </div>
              <button
                type="button"
                onClick={() => setFile(null)}
                className="text-xs font-bold text-tool-merge cursor-pointer"
              >
                Change PDF
              </button>
            </div>

            <div className="rounded-xl bg-[#F2F2F7] p-4 flex justify-center">
              {pageUrl && (
                <div className="relative inline-block shadow-md">
                  <img src={pageUrl} alt="Crop preview" className="max-h-[540px] w-auto block" />
                  <div
                    style={{
                      top: `${margins.top * 100}%`,
                      right: `${margins.right * 100}%`,
                      bottom: `${margins.bottom * 100}%`,
                      left: `${margins.left * 100}%`,
                    }}
                    className="absolute border-2 border-[#5856D6] bg-[#5856D6]/10 pointer-events-none"
                  />
                </div>
              )}
            </div>
          </div>

          <div className="lg:col-span-4 bg-surface-pure rounded-2xl border border-surface-border p-6 shadow-sm space-y-4 h-fit">
            {(["top", "right", "bottom", "left"] as const).map((side) => (
              <div key={side}>
                <div className="flex justify-between text-xs font-bold text-secondary mb-1 capitalize">
                  <span>{side} Margin</span>
                  <span>{Math.round(margins[side] * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={0.4}
                  step={0.01}
                  value={margins[side]}
                  onChange={(e) =>
                    setMargins((m) => ({ ...m, [side]: parseFloat(e.target.value) }))
                  }
                  className="w-full accent-[#5856D6]"
                />
              </div>
            ))}

            <label className="flex items-center gap-2 text-xs font-bold text-text-primary cursor-pointer pt-2">
              <input
                type="checkbox"
                checked={applyAll}
                onChange={(e) => setApplyAll(e.target.checked)}
                className="accent-[#5856D6] w-4 h-4"
              />
              Apply crop to all {pageCount} pages
            </label>

            <button
              type="button"
              disabled={isSaving}
              onClick={handleCrop}
              className="w-full py-3 rounded-xl bg-[#5856D6] hover:bg-indigo-700 disabled:opacity-80 text-white font-bold text-sm shadow-md cursor-pointer inline-flex items-center justify-center"
            >
              {isSaving ? (
                <RollingProgressRing size="sm" color="#FFFFFF" />
              ) : (
                "Crop & Download PDF"
              )}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 4. Add Page Numbers Studio                                                 */
/* -------------------------------------------------------------------------- */
export function PageNumbersStudio() {
  const [file, setFile] = useState<File | null>(null);
  const [position, setPosition] = useState<PageNumberPosition>("bottom-center");
  const [format, setFormat] = useState<PageNumberFormat>("page-of-total");
  const [fontSize, setFontSize] = useState(11);
  const [startFromPage, setStartFromPage] = useState(1);
  const [startNumber, setStartNumber] = useState(1);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    const incoming = consumeHandoffFiles();
    if (incoming.length > 0) setFile(incoming[0]);
  }, []);

  const handleApply = async () => {
    if (!file) return;
    setIsSaving(true);
    try {
      const bytes = await addPageNumbersPdf(file, {
        position,
        format,
        fontSize,
        startFromPage,
        startNumber,
      });
      downloadBytes(bytes, `${file.name.replace(/\.pdf$/i, "")}_numbered.pdf`);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-6 py-10 space-y-6">
      <div className="text-center space-y-2">
        <h1 className="text-4xl font-extrabold text-text-primary">
          Add <span className="text-[#007AFF]">Page Numbers</span>
        </h1>
        <p className="text-base text-text-muted">
          Stamp clean, customizable page numbers onto your PDF in seconds.
        </p>
      </div>

      {!file ? (
        <FileDropzone
          multiple={false}
          buttonLabel="Select PDF"
          accentColorClass="text-[#007AFF]"
          accentBgClass="bg-[#007AFF] hover:bg-blue-600"
          onFilesSelected={(f) => setFile(f[0] ?? null)}
        />
      ) : (
        <div className="bg-surface-pure rounded-2xl border border-surface-border p-6 shadow-sm space-y-5">
          <div className="flex items-center justify-between">
            <span className="font-bold text-sm text-text-primary">
              {file.name} ({formatBytes(file.size)})
            </span>
            <button
              type="button"
              onClick={() => setFile(null)}
              className="text-xs font-bold text-tool-merge cursor-pointer"
            >
              Change File
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold uppercase text-secondary mb-1.5">
                Position
              </label>
              <select
                value={position}
                onChange={(e) => setPosition(e.target.value as PageNumberPosition)}
                className="w-full px-3 py-2.5 rounded-xl bg-[#F2F2F7] text-sm font-semibold"
              >
                <option value="bottom-center">Bottom Center</option>
                <option value="bottom-right">Bottom Right</option>
                <option value="bottom-left">Bottom Left</option>
                <option value="top-center">Top Center</option>
                <option value="top-right">Top Right</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase text-secondary mb-1.5">
                Format
              </label>
              <select
                value={format}
                onChange={(e) => setFormat(e.target.value as PageNumberFormat)}
                className="w-full px-3 py-2.5 rounded-xl bg-[#F2F2F7] text-sm font-semibold"
              >
                <option value="page-of-total">Page 1 of N</option>
                <option value="n-slash-total">1 / N</option>
                <option value="number-only">1</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase text-secondary mb-1.5">
                Font Size ({fontSize}pt)
              </label>
              <input
                type="range"
                min={8}
                max={20}
                value={fontSize}
                onChange={(e) => setFontSize(Number(e.target.value))}
                className="w-full accent-[#007AFF] mt-2"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-bold uppercase text-secondary mb-1">
                  Start on Page
                </label>
                <input
                  type="number"
                  min={1}
                  value={startFromPage}
                  onChange={(e) => setStartFromPage(Math.max(1, Number(e.target.value)))}
                  className="w-full px-3 py-2 rounded-xl bg-[#F2F2F7] text-sm font-bold"
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase text-secondary mb-1">
                  First Number
                </label>
                <input
                  type="number"
                  min={1}
                  value={startNumber}
                  onChange={(e) => setStartNumber(Math.max(1, Number(e.target.value)))}
                  className="w-full px-3 py-2 rounded-xl bg-[#F2F2F7] text-sm font-bold"
                />
              </div>
            </div>
          </div>

          <button
            type="button"
            disabled={isSaving}
            onClick={handleApply}
            className="px-8 py-3 rounded-xl bg-[#007AFF] hover:bg-blue-600 disabled:opacity-80 text-white font-bold text-sm shadow-md cursor-pointer inline-flex items-center justify-center min-w-[200px]"
          >
            {isSaving ? (
              <RollingProgressRing size="sm" color="#FFFFFF" />
            ) : (
              "Add Page Numbers & Download"
            )}
          </button>
        </div>
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 5. Passport & ID Photo Studio                                              */
/* -------------------------------------------------------------------------- */
export function PassportPhotoStudio() {
  const [file, setFile] = useState<File | null>(null);
  const [preset, setPreset] = useState<PassportPreset>(PASSPORT_PRESETS[0]);
  const [bgColor, setBgColor] = useState("#FFFFFF");
  const [zoom, setZoom] = useState(1.0);
  const [offsetY, setOffsetY] = useState(0);
  const [cutoutBlob, setCutoutBlob] = useState<Blob | null>(null);
  const [singleResult, setSingleResult] = useState<{ blob: Blob; url: string } | null>(null);
  const [sheetResult, setSheetResult] = useState<{ blob: Blob; url: string } | null>(null);
  const [isRemovingBg, setIsRemovingBg] = useState(false);
  const [progressPct, setProgressPct] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    const incoming = consumeHandoffFiles();
    if (incoming.length > 0) setFile(incoming[0]);
  }, []);

  useEffect(() => {
    if (!cutoutBlob) return;
    generatePassportPhotoAndSheet(cutoutBlob, preset, bgColor, zoom, offsetY).then((res) => {
      setSingleResult({ blob: res.singleBlob, url: res.singleUrl });
      setSheetResult({ blob: res.sheetBlob, url: res.sheetUrl });
    });
  }, [cutoutBlob, preset, bgColor, zoom, offsetY]);

  const handleGenerate = async () => {
    if (!file) return;
    setIsRemovingBg(true);
    setErrorMsg(null);
    setProgressPct(5);
    try {
      const res = await removeImageBackground(file, null, (_stage, pct) => setProgressPct(pct));
      setProgressPct(100);
      setCutoutBlob(res.blob);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to process portrait.");
    } finally {
      setIsRemovingBg(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-6 py-10 space-y-6">
      <div className="text-center space-y-2">
        <h1 className="text-4xl font-extrabold text-text-primary">
          Passport &amp; <span className="text-[#007AFF]">ID Photo</span> Studio
        </h1>
        <p className="text-base text-text-muted">
          Auto-remove backgrounds, crop to official country sizes, and generate a printable 4×6 sheet.
        </p>
      </div>

      {!file ? (
        <FileDropzone
          accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
          multiple={false}
          buttonLabel="Select Portrait Photo"
          accentColorClass="text-[#007AFF]"
          accentBgClass="bg-[#007AFF] hover:bg-blue-600"
          hintText="or drop a front-facing portrait photo here"
          onFilesSelected={(f) => {
            setFile(f[0] ?? null);
            setCutoutBlob(null);
            setSingleResult(null);
            setSheetResult(null);
          }}
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 bg-surface-pure rounded-2xl border border-surface-border p-6 shadow-sm space-y-5 h-fit">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-text-primary truncate">{file.name}</span>
              <button
                type="button"
                onClick={() => {
                  setFile(null);
                  setCutoutBlob(null);
                }}
                className="text-xs font-bold text-tool-merge cursor-pointer"
              >
                Change
              </button>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase text-secondary mb-2">
                Country / Size Preset
              </label>
              <div className="space-y-2">
                {PASSPORT_PRESETS.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setPreset(p)}
                    className={`w-full px-4 py-2.5 rounded-xl text-left flex items-center justify-between text-xs font-bold cursor-pointer ${
                      preset.id === p.id
                        ? "bg-[#007AFF] text-white"
                        : "bg-[#F2F2F7] text-text-primary"
                    }`}
                  >
                    <span>{p.label}</span>
                    <span className="opacity-80">{p.sizeLabel}</span>
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase text-secondary mb-2">
                Background Color
              </label>
              <div className="flex gap-2">
                {[
                  { label: "White", val: "#FFFFFF" },
                  { label: "Light Blue", val: "#E0F2FE" },
                  { label: "Soft Gray", val: "#F2F2F7" },
                ].map((c) => (
                  <button
                    key={c.val}
                    type="button"
                    onClick={() => setBgColor(c.val)}
                    className={`flex-1 py-2 rounded-xl text-xs font-bold border cursor-pointer ${
                      bgColor === c.val
                        ? "border-[#007AFF] bg-blue-50 text-[#007AFF]"
                        : "border-surface-border bg-surface-pure"
                    }`}
                  >
                    {c.label}
                  </button>
                ))}
              </div>
            </div>

            {cutoutBlob && (
              <div className="space-y-3">
                <div>
                  <div className="flex justify-between text-xs font-semibold text-secondary mb-1">
                    <span>Zoom</span>
                    <span>{zoom.toFixed(2)}x</span>
                  </div>
                  <input
                    type="range"
                    min={0.8}
                    max={1.8}
                    step={0.05}
                    value={zoom}
                    onChange={(e) => setZoom(parseFloat(e.target.value))}
                    className="w-full accent-[#007AFF]"
                  />
                </div>
                <div>
                  <div className="flex justify-between text-xs font-semibold text-secondary mb-1">
                    <span>Vertical Position</span>
                    <span>{offsetY}px</span>
                  </div>
                  <input
                    type="range"
                    min={-150}
                    max={150}
                    value={offsetY}
                    onChange={(e) => setOffsetY(Number(e.target.value))}
                    className="w-full accent-[#007AFF]"
                  />
                </div>
              </div>
            )}

            {errorMsg && <p className="text-xs font-bold text-error">{errorMsg}</p>}

            {!cutoutBlob ? (
              <button
                type="button"
                disabled={isRemovingBg}
                onClick={handleGenerate}
                className="w-full py-3 rounded-xl bg-[#007AFF] hover:bg-blue-600 disabled:opacity-80 text-white font-bold text-sm shadow-md cursor-pointer inline-flex items-center justify-center"
              >
                {isRemovingBg ? (
                  <RollingProgressRing percent={progressPct} size="sm" color="#FFFFFF" />
                ) : (
                  "Create Passport Photo"
                )}
              </button>
            ) : (
              <div className="space-y-2.5">
                {singleResult && (
                  <button
                    type="button"
                    onClick={() => downloadBlob(singleResult.blob, `passport_${preset.id}.png`)}
                    className="w-full py-3 rounded-xl bg-[#007AFF] hover:bg-blue-600 text-white font-bold text-sm shadow-md cursor-pointer"
                  >
                    Download Single ID Photo
                  </button>
                )}
                {sheetResult && (
                  <button
                    type="button"
                    onClick={() =>
                      downloadBlob(sheetResult.blob, `passport_4x6_sheet_${preset.id}.jpg`)
                    }
                    className="w-full py-3 rounded-xl bg-tool-compress hover:bg-emerald-600 text-white font-bold text-sm shadow-md cursor-pointer"
                  >
                    Download Printable 4×6 Sheet
                  </button>
                )}
              </div>
            )}
          </div>

          <div className="lg:col-span-7 bg-surface-pure rounded-2xl border border-surface-border p-6 shadow-sm flex flex-col items-center justify-center gap-6">
            {!cutoutBlob ? (
              <p className="text-sm text-text-muted py-16 text-center">
                Click <strong>Create Passport Photo</strong> to remove the background and preview your{" "}
                {preset.label} photo &amp; 4×6 print sheet.
              </p>
            ) : (
              <>
                {singleResult && (
                  <div className="text-center space-y-2">
                    <span className="text-xs font-bold uppercase text-secondary">
                      Single Photo ({preset.widthPx}×{preset.heightPx}px)
                    </span>
                    <img
                      src={singleResult.url}
                      alt="Single passport"
                      className="h-52 w-auto rounded-lg border border-surface-border shadow-sm mx-auto"
                    />
                  </div>
                )}
                {sheetResult && (
                  <div className="text-center space-y-2">
                    <span className="text-xs font-bold uppercase text-secondary">
                      Printable 4×6 in Sheet (300 DPI)
                    </span>
                    <img
                      src={sheetResult.url}
                      alt="Printable 4x6 sheet"
                      className="max-h-64 w-auto rounded-lg border border-surface-border shadow-sm mx-auto"
                    />
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 6. Compare PDFs Studio                                                     */
/* -------------------------------------------------------------------------- */
export function ComparePdfStudio() {
  const [leftFile, setLeftFile] = useState<File | null>(null);
  const [rightFile, setRightFile] = useState<File | null>(null);
  const [pageNumber, setPageNumber] = useState(1);
  const [maxPages, setMaxPages] = useState(1);
  const [viewMode, setViewMode] = useState<"diff" | "side-by-side">("diff");
  const [isComparing, setIsComparing] = useState(false);
  const [comparison, setComparison] = useState<ComparePageResult | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!leftFile || !rightFile) return;
    let cancelled = false;
    setIsComparing(true);
    setErrorMsg(null);
    comparePdfPage(leftFile, rightFile, pageNumber)
      .then((res) => {
        if (!cancelled) {
          setComparison(res.result);
          setMaxPages(Math.max(res.leftPageCount, res.rightPageCount));
        }
      })
      .catch((err) => {
        if (!cancelled) setErrorMsg(err instanceof Error ? err.message : "Comparison failed.");
      })
      .finally(() => {
        if (!cancelled) setIsComparing(false);
      });
    return () => {
      cancelled = true;
    };
  }, [leftFile, rightFile, pageNumber]);

  return (
    <div className="max-w-6xl mx-auto px-6 py-10 space-y-6">
      <div className="text-center space-y-2">
        <h1 className="text-4xl font-extrabold text-text-primary">
          Compare <span className="text-[#D75800]">PDFs</span>
        </h1>
        <p className="text-base text-text-muted">
          Spot visual pixel changes and text differences between two versions of a PDF.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-surface-pure rounded-2xl border border-surface-border p-4">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold uppercase text-secondary">Original PDF</span>
            {leftFile && (
              <button
                type="button"
                onClick={() => {
                  setLeftFile(null);
                  setComparison(null);
                }}
                className="text-xs font-bold text-tool-merge cursor-pointer"
              >
                Change
              </button>
            )}
          </div>
          {!leftFile ? (
            <FileDropzone
              multiple={false}
              buttonLabel="Select Original PDF"
              accentColorClass="text-[#007AFF]"
              accentBgClass="bg-[#007AFF] hover:bg-blue-600"
              onFilesSelected={(f) => {
                setLeftFile(f[0] ?? null);
                setPageNumber(1);
              }}
            />
          ) : (
            <p className="text-sm font-bold text-text-primary truncate">
              {leftFile.name} ({formatBytes(leftFile.size)})
            </p>
          )}
        </div>

        <div className="bg-surface-pure rounded-2xl border border-surface-border p-4">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold uppercase text-secondary">Modified PDF</span>
            {rightFile && (
              <button
                type="button"
                onClick={() => {
                  setRightFile(null);
                  setComparison(null);
                }}
                className="text-xs font-bold text-tool-merge cursor-pointer"
              >
                Change
              </button>
            )}
          </div>
          {!rightFile ? (
            <FileDropzone
              multiple={false}
              buttonLabel="Select Modified PDF"
              accentColorClass="text-[#D75800]"
              accentBgClass="bg-[#D75800] hover:bg-orange-700"
              onFilesSelected={(f) => {
                setRightFile(f[0] ?? null);
                setPageNumber(1);
              }}
            />
          ) : (
            <p className="text-sm font-bold text-text-primary truncate">
              {rightFile.name} ({formatBytes(rightFile.size)})
            </p>
          )}
        </div>
      </div>

      {errorMsg && <p className="text-xs font-bold text-error text-center">{errorMsg}</p>}

      {comparison && (
        <div className="bg-surface-pure rounded-2xl border border-surface-border p-6 shadow-sm space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={pageNumber <= 1}
                onClick={() => setPageNumber((p) => p - 1)}
                className="px-3 py-1.5 rounded-lg bg-[#F2F2F7] disabled:opacity-40 text-xs font-bold cursor-pointer"
              >
                Prev
              </button>
              <span className="text-xs font-bold text-secondary">
                Page {pageNumber} of {maxPages}
              </span>
              <button
                type="button"
                disabled={pageNumber >= maxPages}
                onClick={() => setPageNumber((p) => p + 1)}
                className="px-3 py-1.5 rounded-lg bg-[#F2F2F7] disabled:opacity-40 text-xs font-bold cursor-pointer"
              >
                Next
              </button>
              <span className="ml-2 px-2.5 py-1 rounded-full bg-red-50 text-tool-merge text-xs font-bold">
                {comparison.changedPct}% visual change
              </span>
            </div>

            <div className="flex gap-2">
              {(["diff", "side-by-side"] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setViewMode(m)}
                  className={`px-4 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${
                    viewMode === m
                      ? "bg-[#D75800] text-white"
                      : "bg-[#F2F2F7] text-text-primary"
                  }`}
                >
                  {m === "diff" ? "Visual Diff Overlay" : "Side-by-Side"}
                </button>
              ))}
            </div>
          </div>

          {isComparing ? (
            <div className="py-12 flex justify-center">
              <RollingProgressRing size="lg" color="#D75800" />
            </div>
          ) : viewMode === "diff" ? (
            <div className="rounded-xl bg-[#F2F2F7] p-4 flex justify-center">
              <img
                src={comparison.diffUrl}
                alt="Visual diff"
                className="max-h-[540px] w-auto rounded-lg shadow-sm"
              />
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 rounded-xl bg-[#F2F2F7] p-4">
              <img src={comparison.leftUrl} alt="Original" className="w-full rounded-lg shadow-sm" />
              <img src={comparison.rightUrl} alt="Modified" className="w-full rounded-lg shadow-sm" />
            </div>
          )}

          <div className="space-y-2">
            <h3 className="text-xs font-bold uppercase text-secondary">Text Differences</h3>
            <div className="max-h-60 overflow-y-auto rounded-xl bg-[#F2F2F7] p-4 space-y-1 text-xs font-mono">
              {comparison.textDiff.length === 0 ? (
                <p className="text-text-muted">No selectable text detected on this page.</p>
              ) : (
                comparison.textDiff.map((line, i) => (
                  <div
                    key={i}
                    className={
                      line.type === "added"
                        ? "bg-emerald-100 text-emerald-900 px-2 py-0.5 rounded"
                        : line.type === "removed"
                        ? "bg-red-100 text-red-900 px-2 py-0.5 rounded line-through"
                        : "text-text-muted px-2 py-0.5"
                    }
                  >
                    {line.type === "added" ? "+ " : line.type === "removed" ? "- " : "  "}
                    {line.text}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
