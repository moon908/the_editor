"use client";

import { useEffect, useState } from "react";
import { FileDropzone } from "@/components/FileDropzone";
import { downloadBlob, downloadBytes, formatBytes } from "@/lib/pdf-engine";
import {
  compressAndConvertImages,
  enhanceDocumentImage,
  enhancePhotoImage,
  exportBlobsToPdf,
  ImageCompressItemResult,
  ImageOutputFormat,
  ocrPdfFile,
  OcrPdfResult,
  PhotoEnhanceOptions,
  removeImageBackground,
  ScanEnhanceOptions,
  ScanMode,
} from "@/lib/image-and-ocr-engine";

function RollingProgressRing({
  percent,
  size = "sm",
  color = "currentColor",
}: {
  percent: number;
  size?: "sm" | "lg";
  color?: string;
}) {
  const clamped = Math.max(0, Math.min(100, Math.round(percent)));
  if (size === "sm") {
    return (
      <span className="inline-flex items-center gap-2">
        <svg
          className="w-4 h-4 animate-spin"
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
        >
          <circle
            cx="12"
            cy="12"
            r="9"
            stroke={color}
            strokeOpacity="0.25"
            strokeWidth="3"
          />
          <path
            d="M21 12a9 9 0 0 0-9-9"
            stroke={color}
            strokeWidth="3"
            strokeLinecap="round"
          />
        </svg>
        <span className="tabular-nums">{clamped}%</span>
      </span>
    );
  }

  const radius = 28;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (clamped / 100) * circumference;

  return (
    <div className="relative inline-flex items-center justify-center w-20 h-20">
      <svg className="w-20 h-20 -rotate-90" viewBox="0 0 68 68">
        <circle
          cx="34"
          cy="34"
          r={radius}
          fill="none"
          stroke="#E2E8F0"
          strokeWidth="5"
        />
        <circle
          cx="34"
          cy="34"
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth="5"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          className="transition-all duration-200"
        />
      </svg>
      <svg
        className="absolute inset-0 w-20 h-20 animate-spin"
        viewBox="0 0 68 68"
        fill="none"
      >
        <path
          d="M34 6a28 28 0 0 1 19.8 8.2"
          stroke={color}
          strokeWidth="5"
          strokeLinecap="round"
          strokeOpacity="0.35"
        />
      </svg>
      <span className="absolute text-sm font-extrabold text-text-primary tabular-nums">
        {clamped}%
      </span>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 1. Scan & Document Enhancer Studio                                         */
/* -------------------------------------------------------------------------- */
export function ScanEnhancerStudio() {
  const [files, setFiles] = useState<File[]>([]);
  const [activeIdx, setActiveIdx] = useState(0);
  const [options, setOptions] = useState<ScanEnhanceOptions>({
    mode: "magic",
    brightness: 6,
    contrast: 25,
    sharpness: 35,
    rotation: 0,
  });
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [originalUrl, setOriginalUrl] = useState<string | null>(null);
  const [showOriginal, setShowOriginal] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const activeFile = files[activeIdx] ?? null;

  useEffect(() => {
    if (!activeFile) {
      setOriginalUrl(null);
      setPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(activeFile);
    setOriginalUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [activeFile]);

  useEffect(() => {
    if (!activeFile) return;
    let cancelled = false;
    setIsProcessing(true);
    setErrorMsg(null);
    const timer = setTimeout(async () => {
      try {
        const res = await enhanceDocumentImage(activeFile, options);
        if (!cancelled) setPreviewUrl(res.dataUrl);
      } catch (err) {
        if (!cancelled) {
          setErrorMsg(err instanceof Error ? err.message : "Enhancement failed.");
        }
      } finally {
        if (!cancelled) setIsProcessing(false);
      }
    }, 120);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [activeFile, options]);

  const handleDownloadImage = async () => {
    if (!activeFile) return;
    setIsExporting(true);
    try {
      const res = await enhanceDocumentImage(activeFile, options);
      const base = activeFile.name.replace(/\.[^.]+$/, "");
      downloadBlob(res.blob, `${base}_scanned.jpg`);
    } finally {
      setIsExporting(false);
    }
  };

  const handleExportPdf = async () => {
    if (files.length === 0) return;
    setIsExporting(true);
    setErrorMsg(null);
    try {
      const blobs: Blob[] = [];
      for (const f of files) {
        const res = await enhanceDocumentImage(f, options);
        blobs.push(res.blob);
      }
      const pdfBytes = await exportBlobsToPdf(blobs);
      downloadBytes(pdfBytes, "PaperlyLabs_Scanned_Document.pdf");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to export PDF.");
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-6 py-10 space-y-6">
      <div className="text-center space-y-2">
        <h1 className="text-4xl font-extrabold text-text-primary">
          Scan &amp; Document <span className="text-[#007AFF]">Enhancer</span>
        </h1>
        <p className="text-base text-text-muted">
          Remove shadows, boost text contrast, and turn phone photos into crisp PDF scans.
        </p>
      </div>

      {files.length === 0 ? (
        <FileDropzone
          accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
          multiple
          buttonLabel="Select Document Photos"
          accentColorClass="text-[#007AFF]"
          accentBgClass="bg-[#007AFF] hover:bg-blue-600"
          hintText="or drop photos of receipts, notes, or documents here"
          onFilesSelected={(selected) => {
            setFiles(selected);
            setActiveIdx(0);
          }}
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-8 bg-surface-pure rounded-2xl border border-surface-border p-5 shadow-sm space-y-4">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div className="flex items-center gap-2 overflow-x-auto">
                {files.map((f, idx) => (
                  <button
                    key={`${f.name}-${idx}`}
                    type="button"
                    onClick={() => setActiveIdx(idx)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                      idx === activeIdx
                        ? "bg-[#007AFF] text-white"
                        : "bg-[#F2F2F7] text-text-primary hover:bg-slate-200"
                    }`}
                  >
                    Page {idx + 1}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onMouseDown={() => setShowOriginal(true)}
                  onMouseUp={() => setShowOriginal(false)}
                  onMouseLeave={() => setShowOriginal(false)}
                  onClick={() => setShowOriginal((v) => !v)}
                  className="px-3 py-1.5 rounded-lg text-xs font-bold bg-[#F2F2F7] text-text-primary hover:bg-slate-200 cursor-pointer"
                >
                  {showOriginal ? "Showing Original" : "Compare Original"}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setFiles([]);
                    setPreviewUrl(null);
                  }}
                  className="px-3 py-1.5 rounded-lg text-xs font-bold text-tool-merge hover:bg-red-50 cursor-pointer"
                >
                  Clear
                </button>
              </div>
            </div>

            <div className="relative rounded-xl bg-[#F2F2F7] min-h-[420px] flex items-center justify-center overflow-hidden p-4">
              {isProcessing && (
                <span className="absolute top-3 right-3 px-3 py-1 rounded-full bg-text-primary/80 text-white text-xs font-semibold">
                  Enhancing...
                </span>
              )}
              {(showOriginal ? originalUrl : previewUrl || originalUrl) && (
                <img
                  src={(showOriginal ? originalUrl : previewUrl || originalUrl) ?? ""}
                  alt="Scan preview"
                  className="max-h-[520px] w-auto object-contain rounded-lg shadow-md"
                />
              )}
            </div>
          </div>

          <div className="lg:col-span-4 bg-surface-pure rounded-2xl border border-surface-border p-6 shadow-sm space-y-5 h-fit">
            <div>
              <label className="block text-xs font-bold uppercase text-secondary mb-2">
                Scan Preset
              </label>
              <div className="grid grid-cols-2 gap-2">
                {(
                  [
                    { id: "magic", label: "Magic Scan" },
                    { id: "bw", label: "B&W Crisp" },
                    { id: "grayscale", label: "Grayscale" },
                    { id: "original", label: "Original" },
                  ] as { id: ScanMode; label: string }[]
                ).map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() =>
                      setOptions((prev) => ({
                        ...prev,
                        mode: preset.id,
                        contrast: preset.id === "bw" ? 40 : preset.id === "magic" ? 25 : 0,
                      }))
                    }
                    className={`py-2 px-3 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                      options.mode === preset.id
                        ? "bg-[#007AFF] text-white border-[#007AFF]"
                        : "bg-[#F2F2F7] text-text-primary border-transparent hover:border-slate-300"
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-3">
              <div>
                <div className="flex justify-between text-xs font-semibold text-secondary mb-1">
                  <span>Contrast</span>
                  <span>{options.contrast}</span>
                </div>
                <input
                  type="range"
                  min={-40}
                  max={90}
                  value={options.contrast}
                  onChange={(e) =>
                    setOptions((p) => ({ ...p, contrast: Number(e.target.value) }))
                  }
                  className="w-full accent-[#007AFF]"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs font-semibold text-secondary mb-1">
                  <span>Brightness</span>
                  <span>{options.brightness}</span>
                </div>
                <input
                  type="range"
                  min={-50}
                  max={50}
                  value={options.brightness}
                  onChange={(e) =>
                    setOptions((p) => ({ ...p, brightness: Number(e.target.value) }))
                  }
                  className="w-full accent-[#007AFF]"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs font-semibold text-secondary mb-1">
                  <span>Text Sharpness</span>
                  <span>{options.sharpness}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={options.sharpness}
                  onChange={(e) =>
                    setOptions((p) => ({ ...p, sharpness: Number(e.target.value) }))
                  }
                  className="w-full accent-[#007AFF]"
                />
              </div>
            </div>

            <button
              type="button"
              onClick={() =>
                setOptions((p) => ({
                  ...p,
                  rotation: ((p.rotation + 90) % 360) as 0 | 90 | 180 | 270,
                }))
              }
              className="w-full py-2.5 rounded-xl bg-[#F2F2F7] hover:bg-slate-200 text-text-primary text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
            >
              <span className="material-symbols-outlined text-base">rotate_right</span>
              Rotate 90° ({options.rotation}°)
            </button>

            {errorMsg && <p className="text-xs font-bold text-error">{errorMsg}</p>}

            <div className="space-y-2.5 pt-2">
              <button
                type="button"
                disabled={isExporting}
                onClick={handleExportPdf}
                className="w-full py-3 rounded-xl bg-[#007AFF] hover:bg-blue-600 disabled:opacity-60 text-white font-bold text-sm shadow-md cursor-pointer"
              >
                {isExporting
                  ? "Exporting..."
                  : `Export ${files.length > 1 ? `${files.length} Pages ` : ""}as PDF`}
              </button>
              <button
                type="button"
                disabled={isExporting}
                onClick={handleDownloadImage}
                className="w-full py-2.5 rounded-xl border border-surface-border hover:bg-[#F2F2F7] text-text-primary font-bold text-xs cursor-pointer"
              >
                Download Current Page as JPG
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 2. Image Enhancer & Upscaler Studio                                        */
/* -------------------------------------------------------------------------- */
export function ImageEnhancerStudio() {
  const [file, setFile] = useState<File | null>(null);
  const [originalUrl, setOriginalUrl] = useState<string | null>(null);
  const [enhancedUrl, setEnhancedUrl] = useState<string | null>(null);
  const [dimensions, setDimensions] = useState<{ w: number; h: number } | null>(null);
  const [splitPct, setSplitPct] = useState(50);
  const [isProcessing, setIsProcessing] = useState(false);
  const [options, setOptions] = useState<PhotoEnhanceOptions>({
    scale: 2,
    autoEnhance: true,
    sharpness: 45,
    denoise: 25,
    vibrance: 20,
    brightness: 4,
    contrast: 15,
  });

  useEffect(() => {
    if (!file) {
      setOriginalUrl(null);
      setEnhancedUrl(null);
      return;
    }
    const url = URL.createObjectURL(file);
    setOriginalUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  useEffect(() => {
    if (!file) return;
    let cancelled = false;
    setIsProcessing(true);
    const timer = setTimeout(async () => {
      try {
        const res = await enhancePhotoImage(file, options);
        if (!cancelled) {
          setEnhancedUrl(res.dataUrl);
          setDimensions({ w: res.width, h: res.height });
        }
      } finally {
        if (!cancelled) setIsProcessing(false);
      }
    }, 150);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [file, options]);

  const handleDownload = async () => {
    if (!file) return;
    setIsProcessing(true);
    try {
      const res = await enhancePhotoImage(file, options);
      const base = file.name.replace(/\.[^.]+$/, "");
      downloadBlob(res.blob, `${base}_enhanced_${options.scale}x.png`);
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-6 py-10 space-y-6">
      <div className="text-center space-y-2">
        <h1 className="text-4xl font-extrabold text-text-primary">
          Image <span className="text-[#5856D6]">Enhancer</span> &amp; Upscaler
        </h1>
        <p className="text-base text-text-muted">
          Sharpen details, reduce noise, auto-balance lighting, and upscale 2x in your browser.
        </p>
      </div>

      {!file ? (
        <FileDropzone
          accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
          multiple={false}
          buttonLabel="Select Image to Enhance"
          accentColorClass="text-[#5856D6]"
          accentBgClass="bg-[#5856D6] hover:bg-indigo-700"
          hintText="or drop a JPG, PNG, or WebP photo here"
          onFilesSelected={(f) => setFile(f[0] ?? null)}
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-8 bg-surface-pure rounded-2xl border border-surface-border p-5 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <div className="text-xs font-semibold text-secondary">
                {file.name}
                {dimensions && (
                  <span className="ml-2 px-2 py-0.5 rounded-full bg-[#F2F2F7] font-bold">
                    {dimensions.w} × {dimensions.h} px
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={() => setFile(null)}
                className="text-xs font-bold text-tool-merge cursor-pointer"
              >
                Change Image
              </button>
            </div>

            {/* Interactive Before / After Split Preview */}
            <div className="relative rounded-xl bg-[#F2F2F7] min-h-[420px] flex items-center justify-center overflow-hidden select-none p-4">
              {isProcessing && (
                <span className="absolute top-3 right-3 z-20 px-3 py-1 rounded-full bg-text-primary/80 text-white text-xs font-semibold">
                  Processing...
                </span>
              )}
              {originalUrl && (
                <div className="relative inline-block max-w-full">
                  <img
                    src={enhancedUrl || originalUrl}
                    alt="Enhanced"
                    className="max-h-[500px] w-auto object-contain rounded-lg block"
                  />
                  <div
                    className="absolute inset-0 overflow-hidden rounded-lg"
                    style={{ clipPath: `inset(0 ${100 - splitPct}% 0 0)` }}
                  >
                    <img
                      src={originalUrl}
                      alt="Original"
                      className="w-full h-full object-contain block"
                    />
                  </div>
                  <div
                    className="absolute top-0 bottom-0 w-0.5 bg-white shadow-md pointer-events-none"
                    style={{ left: `${splitPct}%` }}
                  />
                  <span className="absolute top-2 left-2 px-2 py-0.5 rounded bg-black/60 text-white text-[10px] font-bold">
                    BEFORE
                  </span>
                  <span className="absolute top-2 right-2 px-2 py-0.5 rounded bg-[#5856D6]/90 text-white text-[10px] font-bold">
                    AFTER
                  </span>
                </div>
              )}
            </div>

            <div className="flex items-center gap-3">
              <span className="text-xs font-bold text-secondary">Split View</span>
              <input
                type="range"
                min={0}
                max={100}
                value={splitPct}
                onChange={(e) => setSplitPct(Number(e.target.value))}
                className="flex-1 accent-[#5856D6]"
              />
            </div>
          </div>

          <div className="lg:col-span-4 bg-surface-pure rounded-2xl border border-surface-border p-6 shadow-sm space-y-5 h-fit">
            <div>
              <label className="block text-xs font-bold uppercase text-secondary mb-2">
                Resolution Upscale
              </label>
              <div className="grid grid-cols-2 gap-2">
                {([1, 2] as const).map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setOptions((p) => ({ ...p, scale: s }))}
                    className={`py-2 rounded-xl text-xs font-bold cursor-pointer ${
                      options.scale === s
                        ? "bg-[#5856D6] text-white"
                        : "bg-[#F2F2F7] text-text-primary"
                    }`}
                  >
                    {s === 1 ? "1x Original" : "2x Upscale"}
                  </button>
                ))}
              </div>
            </div>

            <label className="flex items-center justify-between p-3 rounded-xl bg-[#F2F2F7] cursor-pointer">
              <span className="text-xs font-bold text-text-primary">
                Auto Lighting &amp; Color
              </span>
              <input
                type="checkbox"
                checked={options.autoEnhance}
                onChange={(e) =>
                  setOptions((p) => ({ ...p, autoEnhance: e.target.checked }))
                }
                className="accent-[#5856D6] w-4 h-4"
              />
            </label>

            <div className="space-y-3">
              {(
                [
                  { key: "sharpness", label: "Sharpness", min: 0, max: 100 },
                  { key: "denoise", label: "Denoise", min: 0, max: 100 },
                  { key: "vibrance", label: "Vibrance", min: -50, max: 100 },
                  { key: "contrast", label: "Contrast", min: -50, max: 100 },
                  { key: "brightness", label: "Brightness", min: -50, max: 50 },
                ] as const
              ).map((ctrl) => (
                <div key={ctrl.key}>
                  <div className="flex justify-between text-xs font-semibold text-secondary mb-1">
                    <span>{ctrl.label}</span>
                    <span>{options[ctrl.key]}</span>
                  </div>
                  <input
                    type="range"
                    min={ctrl.min}
                    max={ctrl.max}
                    value={options[ctrl.key]}
                    onChange={(e) =>
                      setOptions((p) => ({ ...p, [ctrl.key]: Number(e.target.value) }))
                    }
                    className="w-full accent-[#5856D6]"
                  />
                </div>
              ))}
            </div>

            <button
              type="button"
              disabled={isProcessing}
              onClick={handleDownload}
              className="w-full py-3 rounded-xl bg-[#5856D6] hover:bg-indigo-700 disabled:opacity-60 text-white font-bold text-sm shadow-md cursor-pointer"
            >
              Download Enhanced PNG
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 3. Background Remover Studio                                               */
/* -------------------------------------------------------------------------- */
export function BackgroundRemoverStudio() {
  const [file, setFile] = useState<File | null>(null);
  const [bgColor, setBgColor] = useState<string | null>(null);
  const [customHex, setCustomHex] = useState("#007AFF");
  const [resultUrl, setResultUrl] = useState<string | null>(null);
  const [resultBlob, setResultBlob] = useState<Blob | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [progressPct, setProgressPct] = useState(0);
  const [progressStage, setProgressStage] = useState<string>("Initializing");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleRemove = async (selectedColor: string | null = bgColor) => {
    if (!file) return;
    setIsProcessing(true);
    setErrorMsg(null);
    setProgressPct(5);
    setProgressStage("Initializing AI engine");
    try {
      const res = await removeImageBackground(file, selectedColor, (stage, pct) => {
        setProgressStage(stage);
        setProgressPct(pct);
      });
      setProgressPct(100);
      setResultUrl(res.dataUrl);
      setResultBlob(res.blob);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Failed to remove image background."
      );
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-6 py-10 space-y-6">
      <div className="text-center space-y-2">
        <h1 className="text-4xl font-extrabold text-text-primary">
          Background <span className="text-[#007AFF]">Remover</span>
        </h1>
        <p className="text-base text-text-muted">
          1-click AI subject cutout in your browser. Export transparent PNGs or ID-ready backgrounds.
        </p>
      </div>

      {!file ? (
        <FileDropzone
          accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
          multiple={false}
          buttonLabel="Select Image"
          accentColorClass="text-[#007AFF]"
          accentBgClass="bg-[#007AFF] hover:bg-blue-600"
          hintText="or drop a portrait, product photo, or logo here"
          onFilesSelected={(f) => {
            setFile(f[0] ?? null);
            setResultUrl(null);
            setResultBlob(null);
            setErrorMsg(null);
          }}
        />
      ) : (
        <div className="bg-surface-pure rounded-2xl border border-surface-border p-6 shadow-sm space-y-5">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div>
              <span className="font-bold text-sm text-text-primary">{file.name}</span>
              <span className="ml-2 text-xs text-text-muted">({formatBytes(file.size)})</span>
            </div>
            <button
              type="button"
              onClick={() => {
                setFile(null);
                setResultUrl(null);
                setResultBlob(null);
              }}
              className="text-xs font-bold text-tool-merge cursor-pointer"
            >
              Change Image
            </button>
          </div>

          <div className="space-y-2">
            <label className="block text-xs font-bold uppercase text-secondary">
              Output Background
            </label>
            <div className="flex flex-wrap items-center gap-2">
              {[
                { label: "Transparent", value: null },
                { label: "Pure White", value: "#FFFFFF" },
                { label: "Passport Blue", value: "#007AFF" },
                { label: "Soft Gray", value: "#F2F2F7" },
              ].map((opt) => (
                <button
                  key={opt.label}
                  type="button"
                  onClick={() => setBgColor(opt.value)}
                  className={`px-4 py-2 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                    bgColor === opt.value
                      ? "bg-[#007AFF] text-white border-[#007AFF]"
                      : "bg-[#F2F2F7] text-text-primary border-transparent"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
              <label className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#F2F2F7] text-xs font-bold cursor-pointer">
                <span>Custom</span>
                <input
                  type="color"
                  value={customHex}
                  onChange={(e) => {
                    setCustomHex(e.target.value);
                    setBgColor(e.target.value);
                  }}
                  className="w-6 h-6 rounded border-0 cursor-pointer"
                />
              </label>
            </div>
          </div>

          {errorMsg && <p className="text-xs font-bold text-error">{errorMsg}</p>}

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              disabled={isProcessing}
              onClick={() => handleRemove(bgColor)}
              className="px-8 py-3 rounded-xl bg-[#007AFF] hover:bg-blue-600 disabled:opacity-80 text-white font-bold text-sm shadow-md cursor-pointer inline-flex items-center justify-center min-w-[180px]"
            >
              {isProcessing ? (
                <RollingProgressRing percent={progressPct} size="sm" color="#FFFFFF" />
              ) : (
                "Remove Background"
              )}
            </button>
            {resultBlob && (
              <button
                type="button"
                onClick={() =>
                  downloadBlob(
                    resultBlob,
                    `${file.name.replace(/\.[^.]+$/, "")}_nobg.png`
                  )
                }
                className="px-6 py-3 rounded-xl bg-tool-compress hover:bg-emerald-600 text-white font-bold text-sm shadow-md cursor-pointer"
              >
                Download PNG
              </button>
            )}
          </div>

          {isProcessing && (
            <div className="rounded-xl bg-[#F2F2F7] py-12 flex flex-col items-center justify-center gap-3">
              <RollingProgressRing percent={progressPct} size="lg" color="#007AFF" />
              <p className="text-xs font-semibold text-secondary">{progressStage}</p>
            </div>
          )}

          {resultUrl && !isProcessing && (
            <div
              className="rounded-xl p-6 flex items-center justify-center border border-surface-border"
              style={{
                backgroundImage:
                  "linear-gradient(45deg, #e2e8f0 25%, transparent 25%), linear-gradient(-45deg, #e2e8f0 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #e2e8f0 75%), linear-gradient(-45deg, transparent 75%, #e2e8f0 75%)",
                backgroundSize: "20px 20px",
                backgroundPosition: "0 0, 0 10px, 10px -10px, -10px 0px",
              }}
            >
              <img
                src={resultUrl}
                alt="Cutout preview"
                className="max-h-[440px] w-auto object-contain rounded-lg"
              />
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 4. OCR PDF Studio                                                          */
/* -------------------------------------------------------------------------- */
export function OcrPdfStudio() {
  const [file, setFile] = useState<File | null>(null);
  const [language, setLanguage] = useState("eng");
  const [isProcessing, setIsProcessing] = useState(false);
  const [progressPct, setProgressPct] = useState(0);
  const [result, setResult] = useState<OcrPdfResult | null>(null);
  const [copied, setCopied] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleRunOcr = async () => {
    if (!file) return;
    setIsProcessing(true);
    setErrorMsg(null);
    setResult(null);
    setProgressPct(0);
    try {
      const res = await ocrPdfFile(file, language, (page, total) => {
        setProgressPct(Math.round((page / total) * 100));
      });
      setProgressPct(100);
      setResult(res);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "OCR processing failed.");
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-6 py-10 space-y-6">
      <div className="text-center space-y-2">
        <h1 className="text-4xl font-extrabold text-text-primary">
          OCR <span className="text-[#D75800]">PDF</span>
        </h1>
        <p className="text-base text-text-muted">
          Extract text from scanned PDFs and create searchable PDFs directly in your browser.
        </p>
      </div>

      {!file ? (
        <FileDropzone
          multiple={false}
          buttonLabel="Select Scanned PDF"
          accentColorClass="text-[#D75800]"
          accentBgClass="bg-[#D75800] hover:bg-orange-700"
          hintText="or drop a scanned PDF document to recognize text"
          onFilesSelected={(f) => {
            setFile(f[0] ?? null);
            setResult(null);
            setErrorMsg(null);
          }}
        />
      ) : (
        <div className="bg-surface-pure rounded-2xl border border-surface-border p-6 shadow-sm space-y-5">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div>
              <span className="font-bold text-sm text-text-primary">{file.name}</span>
              <span className="ml-2 text-xs text-text-muted">({formatBytes(file.size)})</span>
            </div>
            <button
              type="button"
              onClick={() => {
                setFile(null);
                setResult(null);
              }}
              className="text-xs font-bold text-tool-merge cursor-pointer"
            >
              Change File
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <div>
              <label className="block text-xs font-bold uppercase text-secondary mb-1">
                Document Language
              </label>
              <select
                value={language}
                onChange={(e) => setLanguage(e.target.value)}
                className="px-4 py-2.5 rounded-xl bg-[#F2F2F7] text-sm font-semibold text-text-primary focus:outline-none"
              >
                <option value="eng">English</option>
                <option value="spa">Spanish</option>
                <option value="fra">French</option>
                <option value="deu">German</option>
                <option value="por">Portuguese</option>
                <option value="hin">Hindi</option>
              </select>
            </div>

            <div className="pt-5">
              <button
                type="button"
                disabled={isProcessing}
                onClick={handleRunOcr}
                className="px-8 py-2.5 rounded-xl bg-[#D75800] hover:bg-orange-700 disabled:opacity-80 text-white font-bold text-sm shadow-md cursor-pointer inline-flex items-center justify-center min-w-[160px]"
              >
                {isProcessing ? (
                  <RollingProgressRing percent={progressPct} size="sm" color="#FFFFFF" />
                ) : (
                  "Run OCR on PDF"
                )}
              </button>
            </div>
          </div>

          {errorMsg && <p className="text-xs font-bold text-error">{errorMsg}</p>}

          {result && (
            <div className="space-y-4 pt-2">
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => downloadBytes(result.searchablePdfBytes, result.filename)}
                  className="px-6 py-2.5 rounded-xl bg-[#007AFF] hover:bg-blue-600 text-white font-bold text-xs shadow-sm cursor-pointer"
                >
                  Download Searchable PDF
                </button>
                <button
                  type="button"
                  onClick={() =>
                    downloadBlob(
                      new Blob([result.fullText], { type: "text/plain;charset=utf-8" }),
                      `${file.name.replace(/\.pdf$/i, "")}_ocr.txt`
                    )
                  }
                  className="px-5 py-2.5 rounded-xl bg-[#F2F2F7] hover:bg-slate-200 text-text-primary font-bold text-xs cursor-pointer"
                >
                  Download .TXT
                </button>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(result.fullText);
                    setCopied(true);
                    setTimeout(() => setCopied(false), 1800);
                  }}
                  className="px-5 py-2.5 rounded-xl bg-[#F2F2F7] hover:bg-slate-200 text-text-primary font-bold text-xs cursor-pointer"
                >
                  {copied ? "Copied!" : "Copy All Text"}
                </button>
              </div>

              <textarea
                readOnly
                value={result.fullText}
                rows={12}
                className="w-full p-4 rounded-xl bg-[#F2F2F7] text-xs font-mono text-text-primary border border-surface-border focus:outline-none"
              />
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 5. Image Compressor & Bulk Converter Studio                                */
/* -------------------------------------------------------------------------- */
export function ImageCompressorStudio() {
  const [files, setFiles] = useState<File[]>([]);
  const [format, setFormat] = useState<ImageOutputFormat>("image/webp");
  const [quality, setQuality] = useState(0.82);
  const [maxDim, setMaxDim] = useState<number>(2560);
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState<{ current: number; total: number } | null>(null);
  const [results, setResults] = useState<ImageCompressItemResult[]>([]);
  const [zipBlob, setZipBlob] = useState<Blob | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleCompress = async () => {
    if (files.length === 0) return;
    setIsProcessing(true);
    setErrorMsg(null);
    setResults([]);
    setZipBlob(null);
    try {
      const res = await compressAndConvertImages(
        files,
        { format, quality, maxWidthOrHeight: maxDim },
        (current, total) => setProgress({ current, total })
      );
      setResults(res.items);
      setZipBlob(res.zipBlob);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Failed to compress/convert images."
      );
    } finally {
      setIsProcessing(false);
      setProgress(null);
    }
  };

  const totalOrig = results.reduce((a, b) => a + b.originalSize, 0);
  const totalOut = results.reduce((a, b) => a + b.outputSize, 0);
  const savedPct =
    totalOrig > 0 ? Math.max(0, Math.round(((totalOrig - totalOut) / totalOrig) * 100)) : 0;

  return (
    <div className="max-w-5xl mx-auto px-6 py-10 space-y-6">
      <div className="text-center space-y-2">
        <h1 className="text-4xl font-extrabold text-text-primary">
          Image <span className="text-tool-compress">Compressor</span> &amp; Converter
        </h1>
        <p className="text-base text-text-muted">
          Shrink JPG, PNG, and WebP images by up to 85% and bulk-convert formats locally.
        </p>
      </div>

      {files.length === 0 ? (
        <FileDropzone
          accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
          multiple
          buttonLabel="Select Images to Compress"
          accentColorClass="text-tool-compress"
          accentBgClass="bg-tool-compress hover:bg-emerald-600"
          hintText="or drop multiple JPG, PNG, or WebP images here"
          onFilesSelected={(selected) => {
            setFiles(selected);
            setResults([]);
            setZipBlob(null);
          }}
        />
      ) : (
        <div className="bg-surface-pure rounded-2xl border border-surface-border p-6 shadow-sm space-y-5">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <span className="font-bold text-sm text-text-primary">
              {files.length} image{files.length > 1 ? "s" : ""} selected (
              {formatBytes(files.reduce((s, f) => s + f.size, 0))})
            </span>
            <button
              type="button"
              onClick={() => {
                setFiles([]);
                setResults([]);
                setZipBlob(null);
              }}
              className="text-xs font-bold text-tool-merge cursor-pointer"
            >
              Clear All
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-bold uppercase text-secondary mb-1.5">
                Output Format
              </label>
              <div className="flex gap-2">
                {(
                  [
                    { label: "WebP", value: "image/webp" },
                    { label: "JPG", value: "image/jpeg" },
                    { label: "PNG", value: "image/png" },
                  ] as { label: string; value: ImageOutputFormat }[]
                ).map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setFormat(opt.value)}
                    className={`flex-1 py-2 rounded-xl text-xs font-bold cursor-pointer ${
                      format === opt.value
                        ? "bg-tool-compress text-white"
                        : "bg-[#F2F2F7] text-text-primary"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase text-secondary mb-1.5">
                Quality ({Math.round(quality * 100)}%)
              </label>
              <input
                type="range"
                min={0.35}
                max={0.98}
                step={0.03}
                value={quality}
                onChange={(e) => setQuality(parseFloat(e.target.value))}
                className="w-full accent-tool-compress mt-2"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase text-secondary mb-1.5">
                Max Dimension
              </label>
              <select
                value={maxDim}
                onChange={(e) => setMaxDim(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-xl bg-[#F2F2F7] text-xs font-bold text-text-primary"
              >
                <option value={4096}>Original (up to 4K)</option>
                <option value={2560}>2560px (2K)</option>
                <option value={1920}>1920px (Full HD)</option>
                <option value={1280}>1280px (Web)</option>
              </select>
            </div>
          </div>

          {errorMsg && <p className="text-xs font-bold text-error">{errorMsg}</p>}

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              disabled={isProcessing}
              onClick={handleCompress}
              className="px-8 py-3 rounded-xl bg-tool-compress hover:bg-emerald-600 disabled:opacity-80 text-white font-bold text-sm shadow-md cursor-pointer inline-flex items-center justify-center min-w-[180px]"
            >
              {isProcessing ? (
                <RollingProgressRing
                  percent={
                    progress ? Math.round((progress.current / progress.total) * 100) : 0
                  }
                  size="sm"
                  color="#FFFFFF"
                />
              ) : (
                "Compress & Convert"
              )}
            </button>
            {zipBlob && results.length > 1 && (
              <button
                type="button"
                onClick={() => downloadBlob(zipBlob, "PaperlyLabs_Images.zip")}
                className="px-6 py-3 rounded-xl bg-[#007AFF] hover:bg-blue-600 text-white font-bold text-sm shadow-md cursor-pointer"
              >
                Download All (.zip) • Saved {savedPct}%
              </button>
            )}
          </div>

          {results.length > 0 && (
            <div className="divide-y divide-surface-border border border-surface-border rounded-xl overflow-hidden">
              {results.map((item, idx) => {
                const diff =
                  item.originalSize > 0
                    ? Math.round(
                        ((item.originalSize - item.outputSize) / item.originalSize) * 100
                      )
                    : 0;
                return (
                  <div
                    key={`${item.outputName}-${idx}`}
                    className="flex items-center justify-between gap-4 p-3 bg-surface-pure"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <img
                        src={item.previewUrl}
                        alt={item.outputName}
                        className="w-11 h-11 rounded-lg object-cover bg-[#F2F2F7]"
                      />
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-text-primary truncate">
                          {item.outputName}
                        </p>
                        <p className="text-[11px] text-text-muted">
                          {formatBytes(item.originalSize)} →{" "}
                          <strong className="text-tool-compress">
                            {formatBytes(item.outputSize)}
                          </strong>{" "}
                          ({diff >= 0 ? `-${diff}%` : `+${Math.abs(diff)}%`}) •{" "}
                          {item.width}×{item.height}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => downloadBlob(item.blob, item.outputName)}
                      className="px-3 py-1.5 rounded-lg bg-[#F2F2F7] hover:bg-slate-200 text-xs font-bold text-text-primary shrink-0 cursor-pointer"
                    >
                      Download
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
