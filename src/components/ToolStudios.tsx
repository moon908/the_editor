"use client";

import { useState } from "react";
import { FileDropzone } from "@/components/FileDropzone";
import { RollingProgressRing } from "@/components/RollingProgressRing";
import { downloadBlob, downloadBytes, formatBytes } from "@/lib/pdf-engine";
import {
  excelToPdf,
  pdfToExcel,
  pdfToJpg,
  PdfToJpgPage,
  pdfToPowerPoint,
  pdfToWord,
  powerpointToPdf,
  protectPdf,
  wordToPdf,
} from "@/lib/pdf-converters";

export function PdfToJpgStudio() {
  const [file, setFile] = useState<File | null>(null);
  const [dpi, setDpi] = useState<150 | 200 | 300>(200);
  const [quality, setQuality] = useState(0.92);
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState<{ current: number; total: number } | null>(null);
  const [pages, setPages] = useState<PdfToJpgPage[]>([]);
  const [zipResult, setZipResult] = useState<{ blob: Blob; filename: string } | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleConvert = async () => {
    if (!file) return;
    setIsProcessing(true);
    setErrorMsg(null);
    setPages([]);
    setZipResult(null);
    try {
      const res = await pdfToJpg(file, { dpi, quality }, (current, total) =>
        setProgress({ current, total })
      );
      setPages(res.pages);
      setZipResult({ blob: res.zipBlob, filename: res.zipFilename });
      if (res.pages.length === 1) {
        downloadBlob(res.pages[0].blob, res.pages[0].filename);
      } else {
        downloadBlob(res.zipBlob, res.zipFilename);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to convert PDF to JPG.");
    } finally {
      setIsProcessing(false);
      setProgress(null);
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-6 py-10 space-y-6">
      <div className="text-center space-y-2">
        <h1 className="text-4xl font-extrabold text-text-primary">
          PDF to <span className="text-tool-organize">JPG</span>
        </h1>
        <p className="text-base text-text-muted">
          Render every PDF page as a crisp, high-resolution JPG image in your browser.
        </p>
      </div>

      {!file ? (
        <FileDropzone
          multiple={false}
          buttonLabel="Select PDF to Convert"
          accentColorClass="text-tool-organize"
          accentBgClass="bg-cyan-600 hover:bg-cyan-700"
          onFilesSelected={(f) => {
            setFile(f[0] ?? null);
            setPages([]);
            setZipResult(null);
            setErrorMsg(null);
          }}
        />
      ) : (
        <div className="bg-surface-pure rounded-xl p-6 border border-surface-border shadow-sm space-y-5">
          <div className="flex items-center justify-between">
            <div>
              <span className="font-bold text-sm text-text-primary">{file.name}</span>
              <span className="ml-2 text-xs text-text-muted">({formatBytes(file.size)})</span>
            </div>
            <button
              type="button"
              onClick={() => {
                setFile(null);
                setPages([]);
                setZipResult(null);
              }}
              className="text-xs font-semibold text-tool-merge cursor-pointer"
            >
              Change
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold uppercase text-secondary mb-1.5">
                Export Resolution
              </label>
              <div className="flex gap-2">
                {([150, 200, 300] as const).map((val) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => setDpi(val)}
                    className={`flex-1 py-2 rounded-lg text-xs font-bold border transition-colors cursor-pointer ${
                      dpi === val
                        ? "bg-cyan-600 text-white border-cyan-600"
                        : "bg-surface-canvas text-text-primary border-surface-border hover:border-cyan-400"
                    }`}
                  >
                    {val} DPI
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase text-secondary mb-1.5">
                JPG Quality ({Math.round(quality * 100)}%)
              </label>
              <input
                type="range"
                min={0.6}
                max={0.98}
                step={0.02}
                value={quality}
                onChange={(e) => setQuality(parseFloat(e.target.value))}
                className="w-full accent-cyan-600 mt-2"
              />
            </div>
          </div>

          {errorMsg && <p className="text-xs font-bold text-error">{errorMsg}</p>}

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              disabled={isProcessing}
              onClick={handleConvert}
              className="px-8 py-3 rounded-full bg-cyan-600 hover:bg-cyan-700 disabled:opacity-80 text-white font-bold text-sm shadow-md cursor-pointer inline-flex items-center justify-center min-w-[160px]"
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
                "Convert to JPG"
              )}
            </button>

            {zipResult && pages.length > 1 && (
              <button
                type="button"
                onClick={() => downloadBlob(zipResult.blob, zipResult.filename)}
                className="px-6 py-3 rounded-full bg-surface-canvas border border-surface-border hover:border-cyan-500 text-text-primary font-bold text-sm cursor-pointer"
              >
                Download All ({pages.length} JPGs) as ZIP
              </button>
            )}
          </div>

          {pages.length > 0 && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-2">
              {pages.map((p) => (
                <div
                  key={p.pageNumber}
                  className="bg-surface-canvas rounded-xl p-2.5 border border-surface-border flex flex-col gap-2"
                >
                  <img
                    src={p.dataUrl}
                    alt={`Converted JPG preview of ${file.name} — page ${p.pageNumber}`}
                    className="w-full h-36 object-contain bg-white rounded-lg border border-surface-border"
                  />
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-text-muted">Page {p.pageNumber}</span>
                    <button
                      type="button"
                      onClick={() => downloadBlob(p.blob, p.filename)}
                      className="font-bold text-cyan-700 hover:underline cursor-pointer"
                    >
                      Save JPG
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export function ProtectPdfStudio() {
  const [file, setFile] = useState<File | null>(null);
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [allowPrinting, setAllowPrinting] = useState(true);
  const [allowCopying, setAllowCopying] = useState(false);
  const [allowModifying, setAllowModifying] = useState(false);
  const [allowAnnotating, setAllowAnnotating] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleProtect = async () => {
    if (!file) return;
    setErrorMsg(null);
    setMsg(null);

    if (!password) {
      setErrorMsg("Please enter a password to encrypt the PDF.");
      return;
    }
    if (password !== confirmPassword) {
      setErrorMsg("Passwords do not match.");
      return;
    }

    setIsProcessing(true);
    try {
      const bytes = await protectPdf(file, password, {
        allowPrinting,
        allowCopying,
        allowModifying,
        allowAnnotating,
      });
      const out = file.name.replace(/\.pdf$/i, "") + "_protected.pdf";
      downloadBytes(bytes, out);
      setMsg(`Encrypted & downloaded ${out}`);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Could not encrypt this PDF file."
      );
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-6 py-10 space-y-6">
      <div className="text-center space-y-2">
        <h1 className="text-4xl font-extrabold text-text-primary">
          Protect <span className="text-secondary">PDF</span>
        </h1>
        <p className="text-base text-text-muted">
          Encrypt your PDF with a password and permission controls directly in your browser.
        </p>
      </div>

      {!file ? (
        <FileDropzone
          multiple={false}
          buttonLabel="Select PDF to Protect"
          accentColorClass="text-secondary"
          accentBgClass="bg-slate-800 hover:bg-slate-900"
          onFilesSelected={(f) => {
            setFile(f[0] ?? null);
            setMsg(null);
            setErrorMsg(null);
          }}
        />
      ) : (
        <div className="bg-surface-pure rounded-xl p-6 border border-surface-border shadow-sm space-y-5">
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

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold uppercase text-secondary mb-1">
                Open Password
              </label>
              <div className="relative">
                <input
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter password"
                  className="w-full px-3.5 py-2.5 rounded-lg bg-surface-canvas border border-surface-border text-sm pr-14"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-secondary cursor-pointer"
                >
                  {showPassword ? "Hide" : "Show"}
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase text-secondary mb-1">
                Confirm Password
              </label>
              <input
                type={showPassword ? "text" : "password"}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter password"
                className="w-full px-3.5 py-2.5 rounded-lg bg-surface-canvas border border-surface-border text-sm"
              />
            </div>
          </div>

          <div>
            <span className="block text-xs font-bold uppercase text-secondary mb-2">
              Document Permissions
            </span>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs font-medium">
              <label className="flex items-center gap-2 p-2.5 rounded-lg bg-surface-canvas border border-surface-border cursor-pointer">
                <input
                  type="checkbox"
                  checked={allowPrinting}
                  onChange={(e) => setAllowPrinting(e.target.checked)}
                />
                Allow Printing
              </label>
              <label className="flex items-center gap-2 p-2.5 rounded-lg bg-surface-canvas border border-surface-border cursor-pointer">
                <input
                  type="checkbox"
                  checked={allowCopying}
                  onChange={(e) => setAllowCopying(e.target.checked)}
                />
                Allow Copying
              </label>
              <label className="flex items-center gap-2 p-2.5 rounded-lg bg-surface-canvas border border-surface-border cursor-pointer">
                <input
                  type="checkbox"
                  checked={allowModifying}
                  onChange={(e) => setAllowModifying(e.target.checked)}
                />
                Allow Editing
              </label>
              <label className="flex items-center gap-2 p-2.5 rounded-lg bg-surface-canvas border border-surface-border cursor-pointer">
                <input
                  type="checkbox"
                  checked={allowAnnotating}
                  onChange={(e) => setAllowAnnotating(e.target.checked)}
                />
                Allow Comments
              </label>
            </div>
          </div>

          {errorMsg && <p className="text-xs font-bold text-error">{errorMsg}</p>}
          {msg && <p className="text-xs font-bold text-tool-compress">{msg}</p>}

          <button
            type="button"
            disabled={isProcessing}
            onClick={handleProtect}
            className="px-8 py-3 rounded-full bg-slate-800 hover:bg-slate-900 disabled:opacity-80 text-white font-bold text-sm shadow-md cursor-pointer inline-flex items-center justify-center min-w-[200px]"
          >
            {isProcessing ? (
              <RollingProgressRing size="sm" color="#FFFFFF" />
            ) : (
              "Encrypt & Download PDF"
            )}
          </button>
        </div>
      )}
    </div>
  );
}

export function PdfToWordStudio() {
  const [file, setFile] = useState<File | null>(null);
  const [mode, setMode] = useState<"text" | "visual">("text");
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState<{ current: number; total: number } | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleConvert = async () => {
    if (!file) return;
    setIsProcessing(true);
    setMsg(null);
    setErrorMsg(null);
    try {
      const res = await pdfToWord(file, { mode }, (current, total) =>
        setProgress({ current, total })
      );
      downloadBlob(res.blob, res.filename);
      setMsg(
        `Downloaded ${res.filename} (${res.pageCount} ${
          res.pageCount === 1 ? "page" : "pages"
        })`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Conversion failed.");
    } finally {
      setIsProcessing(false);
      setProgress(null);
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-6 py-10 space-y-6">
      <div className="text-center space-y-2">
        <h1 className="text-4xl font-extrabold text-text-primary">
          PDF to <span className="text-sky-600">Word</span>
        </h1>
        <p className="text-base text-text-muted">
          Convert your PDF into an editable Microsoft Word (.docx) document.
        </p>
      </div>

      {!file ? (
        <FileDropzone
          multiple={false}
          buttonLabel="Select PDF to Convert"
          accentColorClass="text-sky-600"
          accentBgClass="bg-sky-600 hover:bg-sky-700"
          onFilesSelected={(f) => {
            setFile(f[0] ?? null);
            setMsg(null);
            setErrorMsg(null);
          }}
        />
      ) : (
        <div className="bg-surface-pure rounded-xl p-6 border border-surface-border shadow-sm space-y-5">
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

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setMode("text")}
              className={`p-4 rounded-xl border text-left transition-colors cursor-pointer ${
                mode === "text"
                  ? "border-sky-600 bg-sky-50/60"
                  : "border-surface-border bg-surface-canvas"
              }`}
            >
              <div className="font-bold text-sm text-text-primary">Editable Text (.docx)</div>
              <div className="text-xs text-text-muted mt-1">
                Extracts headings and paragraphs for easy editing in Word.
              </div>
            </button>
            <button
              type="button"
              onClick={() => setMode("visual")}
              className={`p-4 rounded-xl border text-left transition-colors cursor-pointer ${
                mode === "visual"
                  ? "border-sky-600 bg-sky-50/60"
                  : "border-surface-border bg-surface-canvas"
              }`}
            >
              <div className="font-bold text-sm text-text-primary">Exact Page Layout</div>
              <div className="text-xs text-text-muted mt-1">
                Preserves exact visual layout for scanned or complex PDFs.
              </div>
            </button>
          </div>

          {errorMsg && <p className="text-xs font-bold text-error">{errorMsg}</p>}
          {msg && <p className="text-xs font-bold text-tool-compress">{msg}</p>}

          <button
            type="button"
            disabled={isProcessing}
            onClick={handleConvert}
            className="px-8 py-3 rounded-full bg-sky-600 hover:bg-sky-700 disabled:opacity-80 text-white font-bold text-sm shadow-md cursor-pointer inline-flex items-center justify-center min-w-[200px]"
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
              "Convert to Word (.docx)"
            )}
          </button>
        </div>
      )}
    </div>
  );
}

export function PdfToPowerPointStudio() {
  const [file, setFile] = useState<File | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState<{ current: number; total: number } | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleConvert = async () => {
    if (!file) return;
    setIsProcessing(true);
    setMsg(null);
    setErrorMsg(null);
    try {
      const res = await pdfToPowerPoint(file, (current, total) =>
        setProgress({ current, total })
      );
      downloadBlob(res.blob, res.filename);
      setMsg(`Downloaded ${res.filename} (${res.slideCount} slides)`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Conversion failed.");
    } finally {
      setIsProcessing(false);
      setProgress(null);
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-6 py-10 space-y-6">
      <div className="text-center space-y-2">
        <h1 className="text-4xl font-extrabold text-text-primary">
          PDF to <span className="text-orange-600">PowerPoint</span>
        </h1>
        <p className="text-base text-text-muted">
          Turn your PDF pages into a 1:1 PowerPoint (.pptx) slideshow with speaker notes.
        </p>
      </div>

      {!file ? (
        <FileDropzone
          multiple={false}
          buttonLabel="Select PDF to Convert"
          accentColorClass="text-orange-600"
          accentBgClass="bg-orange-600 hover:bg-orange-700"
          onFilesSelected={(f) => {
            setFile(f[0] ?? null);
            setMsg(null);
            setErrorMsg(null);
          }}
        />
      ) : (
        <div className="bg-surface-pure rounded-xl p-6 border border-surface-border shadow-sm space-y-4">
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
          {errorMsg && <p className="text-xs font-bold text-error">{errorMsg}</p>}
          {msg && <p className="text-xs font-bold text-tool-compress">{msg}</p>}
          <button
            type="button"
            disabled={isProcessing}
            onClick={handleConvert}
            className="px-8 py-3 rounded-full bg-orange-600 hover:bg-orange-700 disabled:opacity-80 text-white font-bold text-sm shadow-md cursor-pointer inline-flex items-center justify-center min-w-[220px]"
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
              "Convert to PowerPoint (.pptx)"
            )}
          </button>
        </div>
      )}
    </div>
  );
}

export function PdfToExcelStudio() {
  const [file, setFile] = useState<File | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState<{ current: number; total: number } | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleConvert = async () => {
    if (!file) return;
    setIsProcessing(true);
    setMsg(null);
    setErrorMsg(null);
    try {
      const res = await pdfToExcel(file, (current, total) =>
        setProgress({ current, total })
      );
      downloadBlob(res.blob, res.filename);
      setMsg(
        `Downloaded ${res.filename} (${res.pageCount} sheets, ${res.rowCount} rows extracted)`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Conversion failed.");
    } finally {
      setIsProcessing(false);
      setProgress(null);
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-6 py-10 space-y-6">
      <div className="text-center space-y-2">
        <h1 className="text-4xl font-extrabold text-text-primary">
          PDF to <span className="text-emerald-700">Excel</span>
        </h1>
        <p className="text-base text-text-muted">
          Extract tabular data from PDF pages into an Excel (.xlsx) workbook.
        </p>
      </div>

      {!file ? (
        <FileDropzone
          multiple={false}
          buttonLabel="Select PDF to Extract"
          accentColorClass="text-emerald-700"
          accentBgClass="bg-emerald-700 hover:bg-emerald-800"
          onFilesSelected={(f) => {
            setFile(f[0] ?? null);
            setMsg(null);
            setErrorMsg(null);
          }}
        />
      ) : (
        <div className="bg-surface-pure rounded-xl p-6 border border-surface-border shadow-sm space-y-4">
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
          {errorMsg && <p className="text-xs font-bold text-error">{errorMsg}</p>}
          {msg && <p className="text-xs font-bold text-tool-compress">{msg}</p>}
          <button
            type="button"
            disabled={isProcessing}
            onClick={handleConvert}
            className="px-8 py-3 rounded-full bg-emerald-700 hover:bg-emerald-800 disabled:opacity-80 text-white font-bold text-sm shadow-md cursor-pointer inline-flex items-center justify-center min-w-[200px]"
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
              "Convert to Excel (.xlsx)"
            )}
          </button>
        </div>
      )}
    </div>
  );
}

export function WordToPdfStudio() {
  const [file, setFile] = useState<File | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleConvert = async () => {
    if (!file) return;
    setIsProcessing(true);
    setMsg(null);
    setErrorMsg(null);
    try {
      const bytes = await wordToPdf(file);
      const out = file.name.replace(/\.(docx|doc)$/i, "") + ".pdf";
      downloadBytes(bytes, out);
      setMsg(`Created ${out} (${formatBytes(bytes.byteLength)})`);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : "Please upload a valid .docx Word document."
      );
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-6 py-10 space-y-6">
      <div className="text-center space-y-2">
        <h1 className="text-4xl font-extrabold text-text-primary">
          Word to <span className="text-blue-700">PDF</span>
        </h1>
        <p className="text-base text-text-muted">
          Convert Microsoft Word (.docx) documents into clean, shareable PDFs.
        </p>
      </div>

      {!file ? (
        <FileDropzone
          accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
          multiple={false}
          buttonLabel="Select Word (.docx) File"
          accentColorClass="text-blue-700"
          accentBgClass="bg-blue-700 hover:bg-blue-800"
          hintText="or drop a .docx document here"
          onFilesSelected={(f) => {
            setFile(f[0] ?? null);
            setMsg(null);
            setErrorMsg(null);
          }}
        />
      ) : (
        <div className="bg-surface-pure rounded-xl p-6 border border-surface-border shadow-sm space-y-4">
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
          {errorMsg && <p className="text-xs font-bold text-error">{errorMsg}</p>}
          {msg && <p className="text-xs font-bold text-tool-compress">{msg}</p>}
          <button
            type="button"
            disabled={isProcessing}
            onClick={handleConvert}
            className="px-8 py-3 rounded-full bg-blue-700 hover:bg-blue-800 disabled:opacity-80 text-white font-bold text-sm shadow-md cursor-pointer inline-flex items-center justify-center min-w-[150px]"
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

export function ExcelToPdfStudio() {
  const [file, setFile] = useState<File | null>(null);
  const [orientation, setOrientation] = useState<"landscape" | "portrait">("landscape");
  const [isProcessing, setIsProcessing] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleConvert = async () => {
    if (!file) return;
    setIsProcessing(true);
    setMsg(null);
    setErrorMsg(null);
    try {
      const res = await excelToPdf(file, { orientation });
      const out = file.name.replace(/\.(xlsx|xls|csv)$/i, "") + ".pdf";
      downloadBytes(res.bytes, out);
      setMsg(
        `Created ${out} (${res.sheetCount} ${
          res.sheetCount === 1 ? "sheet" : "sheets"
        }, ${formatBytes(res.bytes.byteLength)})`
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : "Please upload a valid .xlsx, .xls, or .csv spreadsheet."
      );
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-6 py-10 space-y-6">
      <div className="text-center space-y-2">
        <h1 className="text-4xl font-extrabold text-text-primary">
          Excel to <span className="text-teal-700">PDF</span>
        </h1>
        <p className="text-base text-text-muted">
          Convert .xlsx, .xls, or .csv spreadsheets into auto-fitted PDF tables.
        </p>
      </div>

      {!file ? (
        <FileDropzone
          accept=".xlsx,.xls,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel,text/csv"
          multiple={false}
          buttonLabel="Select Excel / CSV File"
          accentColorClass="text-teal-700"
          accentBgClass="bg-teal-700 hover:bg-teal-800"
          hintText="or drop an .xlsx, .xls, or .csv file here"
          onFilesSelected={(f) => {
            setFile(f[0] ?? null);
            setMsg(null);
            setErrorMsg(null);
          }}
        />
      ) : (
        <div className="bg-surface-pure rounded-xl p-6 border border-surface-border shadow-sm space-y-4">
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
            <label className="block text-xs font-bold uppercase text-secondary mb-1.5">
              Page Orientation
            </label>
            <div className="flex gap-2 max-w-xs">
              {(["landscape", "portrait"] as const).map((o) => (
                <button
                  key={o}
                  type="button"
                  onClick={() => setOrientation(o)}
                  className={`flex-1 py-2 rounded-lg text-xs font-bold capitalize border transition-colors cursor-pointer ${
                    orientation === o
                      ? "bg-teal-700 text-white border-teal-700"
                      : "bg-surface-canvas text-text-primary border-surface-border"
                  }`}
                >
                  {o}
                </button>
              ))}
            </div>
          </div>

          {errorMsg && <p className="text-xs font-bold text-error">{errorMsg}</p>}
          {msg && <p className="text-xs font-bold text-tool-compress">{msg}</p>}

          <button
            type="button"
            disabled={isProcessing}
            onClick={handleConvert}
            className="px-8 py-3 rounded-full bg-teal-700 hover:bg-teal-800 disabled:opacity-80 text-white font-bold text-sm shadow-md cursor-pointer inline-flex items-center justify-center min-w-[150px]"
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

export function PowerPointToPdfStudio() {
  const [file, setFile] = useState<File | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState<{ current: number; total: number } | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleConvert = async () => {
    if (!file) return;
    setIsProcessing(true);
    setMsg(null);
    setErrorMsg(null);
    try {
      const res = await powerpointToPdf(file, (current, total) =>
        setProgress({ current, total })
      );
      const out = file.name.replace(/\.(pptx|ppt)$/i, "") + ".pdf";
      downloadBytes(res.bytes, out);
      setMsg(`Created ${out} (${res.slideCount} slides)`);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : "Please upload a valid .pptx PowerPoint presentation."
      );
    } finally {
      setIsProcessing(false);
      setProgress(null);
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-6 py-10 space-y-6">
      <div className="text-center space-y-2">
        <h1 className="text-4xl font-extrabold text-text-primary">
          PowerPoint to <span className="text-amber-600">PDF</span>
        </h1>
        <p className="text-base text-text-muted">
          Convert .pptx slideshows into clean, portable PDF presentations.
        </p>
      </div>

      {!file ? (
        <FileDropzone
          accept=".pptx,application/vnd.openxmlformats-officedocument.presentationml.presentation"
          multiple={false}
          buttonLabel="Select PowerPoint (.pptx)"
          accentColorClass="text-amber-600"
          accentBgClass="bg-amber-600 hover:bg-amber-700"
          hintText="or drop a .pptx presentation here"
          onFilesSelected={(f) => {
            setFile(f[0] ?? null);
            setMsg(null);
            setErrorMsg(null);
          }}
        />
      ) : (
        <div className="bg-surface-pure rounded-xl p-6 border border-surface-border shadow-sm space-y-4">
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
          {errorMsg && <p className="text-xs font-bold text-error">{errorMsg}</p>}
          {msg && <p className="text-xs font-bold text-tool-compress">{msg}</p>}
          <button
            type="button"
            disabled={isProcessing}
            onClick={handleConvert}
            className="px-8 py-3 rounded-full bg-amber-600 hover:bg-amber-700 disabled:opacity-80 text-white font-bold text-sm shadow-md cursor-pointer inline-flex items-center justify-center min-w-[150px]"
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
              "Convert to PDF"
            )}
          </button>
        </div>
      )}
    </div>
  );
}
