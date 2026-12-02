"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { FileDropzone } from "@/components/FileDropzone";
import { RollingProgressRing } from "@/components/RollingProgressRing";
import {
  ExcelToPdfStudio,
  PdfToExcelStudio,
  PdfToJpgStudio,
  PdfToPowerPointStudio,
  PdfToWordStudio,
  PowerPointToPdfStudio,
  ProtectPdfStudio,
  WordToPdfStudio,
} from "@/components/ToolStudios";
import {
  BackgroundRemoverStudio,
  ImageCompressorStudio,
  ImageEnhancerStudio,
  OcrPdfStudio,
  ScanEnhancerStudio,
} from "@/components/ImageAndOcrStudios";
import {
  ComparePdfStudio,
  CropPdfStudio,
  FillPdfStudio,
  PageNumbersStudio,
  PassportPhotoStudio,
  RedactPdfStudio,
} from "@/components/AdvancedToolStudios";
import {
  downloadBytes,
  formatBytes,
  getPdfInfo,
  imagesToPdf,
  signPdf,
  updateMetadataPdf,
  watermarkPdf,
} from "@/lib/pdf-engine";
import { PDF_TOOLS } from "@/lib/pdf-tools-catalog";
import { consumeHandoffFiles } from "@/lib/file-handoff";

export default function DynamicToolPage() {
  const params = useParams<{ slug: string }>();
  const slug = params?.slug ?? "";
  const toolMeta = PDF_TOOLS.find((t) => t.href === `/tools/${slug}`);

  if (slug === "jpg-to-pdf") return <JpgToPdfStudio />;
  if (slug === "watermark") return <WatermarkStudio />;
  if (slug === "sign-pdf") return <SignPdfStudio />;
  if (slug === "edit-metadata") return <MetadataStudio />;
  if (slug === "pdf-to-jpg") return <PdfToJpgStudio />;
  if (slug === "protect-pdf") return <ProtectPdfStudio />;
  if (slug === "pdf-to-word") return <PdfToWordStudio />;
  if (slug === "pdf-to-powerpoint") return <PdfToPowerPointStudio />;
  if (slug === "pdf-to-excel") return <PdfToExcelStudio />;
  if (slug === "word-to-pdf") return <WordToPdfStudio />;
  if (slug === "excel-to-pdf") return <ExcelToPdfStudio />;
  if (slug === "powerpoint-to-pdf") return <PowerPointToPdfStudio />;
  if (slug === "scan-enhancer") return <ScanEnhancerStudio />;
  if (slug === "image-enhancer") return <ImageEnhancerStudio />;
  if (slug === "background-remover") return <BackgroundRemoverStudio />;
  if (slug === "ocr-pdf") return <OcrPdfStudio />;
  if (slug === "image-compressor") return <ImageCompressorStudio />;
  if (slug === "redact-pdf") return <RedactPdfStudio />;
  if (slug === "fill-pdf") return <FillPdfStudio />;
  if (slug === "crop-pdf") return <CropPdfStudio />;
  if (slug === "page-numbers") return <PageNumbersStudio />;
  if (slug === "passport-photo") return <PassportPhotoStudio />;
  if (slug === "compare-pdf") return <ComparePdfStudio />;

  return (
    <div className="max-w-3xl mx-auto px-6 py-16 text-center space-y-6">
      <div className="w-16 h-16 rounded-2xl bg-surface-pure shadow-md border border-surface-border mx-auto flex items-center justify-center text-tool-merge">
        <span className="material-symbols-outlined text-3xl">
          {toolMeta?.icon ?? "build"}
        </span>
      </div>
      <h1 className="text-3xl sm:text-4xl font-extrabold text-text-primary">
        {toolMeta?.title ?? "PDF Tool"}
      </h1>
      <p className="text-base text-text-muted max-w-xl mx-auto">
        {toolMeta?.description ??
          "This conversion requires a dedicated server-side rendering worker (e.g. LibreOffice / Ghostscript)."}
      </p>
      <div className="p-5 rounded-xl bg-surface-pure border border-surface-border text-sm text-text-muted max-w-lg mx-auto">
        All 100% browser-native tools—<strong>Merge</strong>,{" "}
        <strong>Split</strong>, <strong>Compress</strong>,{" "}
        <strong>Organize &amp; Rotate</strong>, <strong>JPG to PDF</strong>,{" "}
        <strong>Watermark</strong>, <strong>Sign PDF</strong>, and{" "}
        <strong>Edit Metadata</strong>—are live right now with zero uploads.
      </div>
      <div className="flex items-center justify-center gap-3 flex-wrap">
        <Link
          href="/"
          className="px-6 py-2.5 rounded-full bg-text-primary text-white text-sm font-bold hover:opacity-90 transition-opacity"
        >
          Back to All Tools
        </Link>
        <Link
          href="/merge"
          className="px-6 py-2.5 rounded-full bg-tool-merge text-white text-sm font-bold hover:bg-primary transition-colors"
        >
          Open Merge Studio
        </Link>
      </div>
    </div>
  );
}

function JpgToPdfStudio() {
  const [images, setImages] = useState<File[]>([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    const incoming = consumeHandoffFiles();
    if (incoming.length > 0) setImages(incoming);
  }, []);

  const handleConvert = async () => {
    if (images.length === 0) return;
    setIsProcessing(true);
    setMsg(null);
    try {
      const bytes = await imagesToPdf(images);
      downloadBytes(bytes, "PaperlyLabs_Images.pdf");
      setMsg(`Created PaperlyLabs_Images.pdf (${formatBytes(bytes.byteLength)})`);
    } catch {
      setMsg("Please ensure all files are valid JPG or PNG images.");
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-6 py-10 space-y-6">
      <div className="text-center space-y-2">
        <h1 className="text-4xl font-extrabold text-text-primary">
          JPG &amp; PNG to <span className="text-amber-600">PDF</span>
        </h1>
        <p className="text-base text-text-muted">
          Combine multiple JPG or PNG images into a single crisp PDF document.
        </p>
      </div>

      <FileDropzone
        accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
        multiple
        buttonLabel="Select JPG / PNG / WebP Images"
        accentColorClass="text-amber-600"
        accentBgClass="bg-amber-600 hover:bg-amber-700"
        hintText="or drop images here"
        onFilesSelected={(files) => setImages((prev) => [...prev, ...files])}
      />

      {images.length > 0 && (
        <div className="bg-surface-pure rounded-xl p-6 border border-surface-border shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <span className="font-bold text-text-primary">
              {images.length} {images.length === 1 ? "image" : "images"} ready
            </span>
            <button
              type="button"
              onClick={() => setImages([])}
              className="text-xs font-semibold text-text-muted hover:text-error cursor-pointer"
            >
              Clear
            </button>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {images.map((img, i) => (
              <div
                key={`${img.name}-${i}`}
                className="p-3 rounded-lg bg-surface-canvas border border-surface-border text-xs truncate font-medium"
              >
                #{i + 1} • {img.name}
              </div>
            ))}
          </div>
          {msg && (
            <p className="text-xs font-semibold text-tool-compress">{msg}</p>
          )}
          <button
            type="button"
            disabled={isProcessing}
            onClick={handleConvert}
            className="px-8 py-3 rounded-full bg-amber-600 hover:bg-amber-700 disabled:opacity-80 text-white font-bold text-sm shadow-md cursor-pointer inline-flex items-center justify-center min-w-[160px]"
          >
            {isProcessing ? (
              <RollingProgressRing size="sm" color="#FFFFFF" />
            ) : (
              "Convert to PDF"
            )}
          </button>
        </div>
      )}
    </div>
  );
}

function WatermarkStudio() {
  const [file, setFile] = useState<File | null>(null);
  const [text, setText] = useState("CONFIDENTIAL");
  const [opacity, setOpacity] = useState(0.25);
  const [fontSize, setFontSize] = useState(48);
  const [rotation, setRotation] = useState(45);
  const [hexColor, setHexColor] = useState("#E5322D");
  const [isProcessing, setIsProcessing] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const handleApply = async () => {
    if (!file || !text.trim()) return;
    setIsProcessing(true);
    setMsg(null);
    try {
      const bytes = await watermarkPdf(file, text, {
        opacity,
        fontSize,
        rotation,
        hexColor,
      });
      const out = file.name.replace(/\.pdf$/i, "") + "_watermarked.pdf";
      downloadBytes(bytes, out);
      setMsg(`Downloaded ${out}`);
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-6 py-10 space-y-6">
      <div className="text-center space-y-2">
        <h1 className="text-4xl font-extrabold text-text-primary">
          Watermark <span className="text-pink-600">PDF</span>
        </h1>
        <p className="text-base text-text-muted">
          Stamp custom diagonal or horizontal text across every page.
        </p>
      </div>

      {!file ? (
        <FileDropzone
          multiple={false}
          buttonLabel="Select PDF to Watermark"
          accentColorClass="text-pink-600"
          accentBgClass="bg-pink-600 hover:bg-pink-700"
          onFilesSelected={(f) => setFile(f[0] ?? null)}
        />
      ) : (
        <div className="bg-surface-pure rounded-xl p-6 border border-surface-border shadow-sm grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <span className="font-bold text-sm truncate">{file.name}</span>
              <button
                type="button"
                onClick={() => setFile(null)}
                className="text-xs font-semibold text-tool-merge cursor-pointer"
              >
                Change
              </button>
            </div>
            <div>
              <label className="block text-xs font-bold uppercase text-secondary mb-1">
                Watermark Text
              </label>
              <input
                type="text"
                value={text}
                onChange={(e) => setText(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg bg-surface-canvas border border-surface-border text-sm font-semibold"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold uppercase text-secondary mb-1">
                  Opacity ({Math.round(opacity * 100)}%)
                </label>
                <input
                  type="range"
                  min={0.05}
                  max={0.9}
                  step={0.05}
                  value={opacity}
                  onChange={(e) => setOpacity(parseFloat(e.target.value))}
                  className="w-full accent-pink-600"
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase text-secondary mb-1">
                  Font Size ({fontSize}pt)
                </label>
                <input
                  type="range"
                  min={18}
                  max={96}
                  step={2}
                  value={fontSize}
                  onChange={(e) => setFontSize(parseInt(e.target.value, 10))}
                  className="w-full accent-pink-600"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold uppercase text-secondary mb-1">
                  Rotation ({rotation}°)
                </label>
                <input
                  type="range"
                  min={-90}
                  max={90}
                  step={5}
                  value={rotation}
                  onChange={(e) => setRotation(parseInt(e.target.value, 10))}
                  className="w-full accent-pink-600"
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase text-secondary mb-1">
                  Color
                </label>
                <input
                  type="color"
                  value={hexColor}
                  onChange={(e) => setHexColor(e.target.value)}
                  className="h-9 w-full rounded cursor-pointer"
                />
              </div>
            </div>
          </div>

          <div className="flex flex-col justify-between items-center bg-surface-canvas rounded-xl p-6 border border-surface-border">
            <div className="w-44 h-56 bg-white rounded-lg shadow-sm border border-surface-border flex items-center justify-center overflow-hidden relative">
              <span
                className="font-extrabold select-none whitespace-nowrap"
                style={{
                  color: hexColor,
                  opacity,
                  transform: `rotate(${-rotation}deg)`,
                  fontSize: `${Math.max(12, fontSize / 3)}px`,
                }}
              >
                {text || "WATERMARK"}
              </span>
            </div>

            {msg && (
              <p className="text-xs font-bold text-tool-compress mt-3">{msg}</p>
            )}

            <button
              type="button"
              disabled={isProcessing}
              onClick={handleApply}
              className="mt-4 w-full py-3 rounded-full bg-pink-600 hover:bg-pink-700 disabled:opacity-80 text-white font-bold text-sm shadow-md cursor-pointer inline-flex items-center justify-center"
            >
              {isProcessing ? (
                <RollingProgressRing size="sm" color="#FFFFFF" />
              ) : (
                "Apply Watermark & Download"
              )}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function SignPdfStudio() {
  const [file, setFile] = useState<File | null>(null);
  const [pageCount, setPageCount] = useState(1);
  const [pageNumber, setPageNumber] = useState(1);
  const [xPct, setXPct] = useState(65);
  const [yPct, setYPct] = useState(80);
  const [isDrawing, setIsDrawing] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const handleFile = async (files: File[]) => {
    const f = files[0];
    if (!f) return;
    const info = await getPdfInfo(f);
    setFile(f);
    setPageCount(info.pageCount);
    setPageNumber(info.pageCount);
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.strokeStyle = "#0F172A";
    ctx.lineWidth = 3;
    ctx.lineCap = "round";
  }, [file]);

  const startDraw = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.beginPath();
    ctx.moveTo(e.clientX - rect.left, e.clientY - rect.top);
    setIsDrawing(true);
  };

  const draw = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawing) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.lineTo(e.clientX - rect.left, e.clientY - rect.top);
    ctx.stroke();
  };

  const clearCanvas = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    ctx?.clearRect(0, 0, canvas.width, canvas.height);
  };

  const handleSign = async () => {
    if (!file || !canvasRef.current) return;
    const dataUrl = canvasRef.current.toDataURL("image/png");
    const bytes = await signPdf(file, dataUrl, {
      pageNumber,
      xPct,
      yPct,
      widthPct: 24,
    });
    const out = file.name.replace(/\.pdf$/i, "") + "_signed.pdf";
    downloadBytes(bytes, out);
    setMsg(`Signed & downloaded ${out}`);
  };

  return (
    <div className="max-w-5xl mx-auto px-6 py-10 space-y-6">
      <div className="text-center space-y-2">
        <h1 className="text-4xl font-extrabold text-text-primary">
          Sign <span className="text-purple-600">PDF</span>
        </h1>
        <p className="text-base text-text-muted">
          Draw your electronic signature and stamp it onto any page.
        </p>
      </div>

      {!file ? (
        <FileDropzone
          multiple={false}
          buttonLabel="Select PDF to Sign"
          accentColorClass="text-purple-600"
          accentBgClass="bg-purple-600 hover:bg-purple-700"
          onFilesSelected={handleFile}
        />
      ) : (
        <div className="bg-surface-pure rounded-xl p-6 border border-surface-border shadow-sm grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm font-bold text-text-primary">
                Draw Signature
              </span>
              <button
                type="button"
                onClick={clearCanvas}
                className="text-xs font-semibold text-tool-merge cursor-pointer"
              >
                Clear Pad
              </button>
            </div>
            <canvas
              ref={canvasRef}
              width={420}
              height={180}
              onPointerDown={startDraw}
              onPointerMove={draw}
              onPointerUp={() => setIsDrawing(false)}
              onPointerLeave={() => setIsDrawing(false)}
              className="w-full h-44 bg-surface-canvas border-2 border-dashed border-surface-border rounded-xl touch-none cursor-crosshair"
            />
          </div>

          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-sm font-bold truncate">{file.name}</span>
              <button
                type="button"
                onClick={() => setFile(null)}
                className="text-xs font-semibold text-text-muted hover:text-error cursor-pointer"
              >
                Change
              </button>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase text-secondary mb-1">
                Target Page (1 - {pageCount})
              </label>
              <input
                type="number"
                min={1}
                max={pageCount}
                value={pageNumber}
                onChange={(e) =>
                  setPageNumber(
                    Math.max(1, Math.min(pageCount, parseInt(e.target.value || "1", 10)))
                  )
                }
                className="w-28 px-3 py-2 rounded-lg bg-surface-canvas border border-surface-border text-sm font-bold"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold uppercase text-secondary mb-1">
                  Horizontal ({xPct}%)
                </label>
                <input
                  type="range"
                  min={5}
                  max={90}
                  value={xPct}
                  onChange={(e) => setXPct(parseInt(e.target.value, 10))}
                  className="w-full accent-purple-600"
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase text-secondary mb-1">
                  Vertical ({yPct}%)
                </label>
                <input
                  type="range"
                  min={5}
                  max={95}
                  value={yPct}
                  onChange={(e) => setYPct(parseInt(e.target.value, 10))}
                  className="w-full accent-purple-600"
                />
              </div>
            </div>

            {msg && (
              <p className="text-xs font-bold text-tool-compress">{msg}</p>
            )}

            <button
              type="button"
              onClick={handleSign}
              className="w-full py-3 rounded-full bg-purple-600 hover:bg-purple-700 text-white font-bold text-sm shadow-md cursor-pointer"
            >
              Sign &amp; Download PDF
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function MetadataStudio() {
  const [file, setFile] = useState<File | null>(null);
  const [title, setTitle] = useState("");
  const [author, setAuthor] = useState("");
  const [subject, setSubject] = useState("");
  const [keywords, setKeywords] = useState("");
  const [msg, setMsg] = useState<string | null>(null);

  const handleFile = async (files: File[]) => {
    const f = files[0];
    if (!f) return;
    const info = await getPdfInfo(f);
    setFile(f);
    setTitle(info.title);
    setAuthor(info.author);
    setSubject(info.subject);
    setKeywords(info.keywords);
  };

  const handleSave = async () => {
    if (!file) return;
    const bytes = await updateMetadataPdf(file, {
      title,
      author,
      subject,
      keywords,
    });
    const out = file.name.replace(/\.pdf$/i, "") + "_updated.pdf";
    downloadBytes(bytes, out);
    setMsg(`Saved ${out}`);
  };

  return (
    <div className="max-w-4xl mx-auto px-6 py-10 space-y-6">
      <div className="text-center space-y-2">
        <h1 className="text-4xl font-extrabold text-text-primary">
          Edit PDF <span className="text-rose-600">Metadata</span>
        </h1>
        <p className="text-base text-text-muted">
          Inspect and update document title, author, subject, and keywords.
        </p>
      </div>

      {!file ? (
        <FileDropzone
          multiple={false}
          buttonLabel="Select PDF to Edit"
          accentColorClass="text-rose-600"
          accentBgClass="bg-rose-600 hover:bg-rose-700"
          onFilesSelected={handleFile}
        />
      ) : (
        <div className="bg-surface-pure rounded-xl p-6 border border-surface-border shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <span className="font-bold text-sm">{file.name}</span>
            <button
              type="button"
              onClick={() => setFile(null)}
              className="text-xs font-semibold text-tool-merge cursor-pointer"
            >
              Change
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold uppercase text-secondary mb-1">
                Title
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-surface-canvas border border-surface-border text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase text-secondary mb-1">
                Author
              </label>
              <input
                type="text"
                value={author}
                onChange={(e) => setAuthor(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-surface-canvas border border-surface-border text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase text-secondary mb-1">
                Subject
              </label>
              <input
                type="text"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-surface-canvas border border-surface-border text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase text-secondary mb-1">
                Keywords (comma-separated)
              </label>
              <input
                type="text"
                value={keywords}
                onChange={(e) => setKeywords(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-surface-canvas border border-surface-border text-sm"
              />
            </div>
          </div>
          {msg && (
            <p className="text-xs font-bold text-tool-compress">{msg}</p>
          )}
          <button
            type="button"
            onClick={handleSave}
            className="px-8 py-3 rounded-full bg-rose-600 hover:bg-rose-700 text-white font-bold text-sm shadow-md cursor-pointer"
          >
            Save Metadata &amp; Download
          </button>
        </div>
      )}
    </div>
  );
}
