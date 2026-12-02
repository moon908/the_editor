import JSZip from "jszip";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";

export type ScanMode = "magic" | "bw" | "grayscale" | "original";

export interface ScanEnhanceOptions {
  mode: ScanMode;
  brightness: number; // -50 to 50
  contrast: number; // -50 to 100
  sharpness: number; // 0 to 100
  rotation: 0 | 90 | 180 | 270;
}

export interface PhotoEnhanceOptions {
  scale: 1 | 2;
  autoEnhance: boolean;
  sharpness: number; // 0 to 100
  denoise: number; // 0 to 100
  vibrance: number; // -50 to 100
  brightness: number; // -50 to 50
  contrast: number; // -50 to 100
}

export type ImageOutputFormat = "image/jpeg" | "image/png" | "image/webp";

export interface ImageCompressItemResult {
  originalName: string;
  outputName: string;
  originalSize: number;
  outputSize: number;
  blob: Blob;
  previewUrl: string;
  width: number;
  height: number;
}

export interface OcrPageResult {
  pageNumber: number;
  text: string;
  confidence: number;
}

export interface OcrPdfResult {
  pages: OcrPageResult[];
  fullText: string;
  searchablePdfBytes: Uint8Array;
  filename: string;
}

function loadImageFromFile(file: File | Blob): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Could not decode image file."));
    };
    img.src = url;
  });
}

function clampByte(v: number): number {
  return v < 0 ? 0 : v > 255 ? 255 : Math.round(v);
}

function applyUnsharpMask(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  amount: number
): void {
  if (amount <= 0) return;
  const strength = (amount / 100) * 1.6;
  const copy = new Uint8ClampedArray(data);

  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const idx = (y * width + x) * 4;
      for (let c = 0; c < 3; c++) {
        const center = copy[idx + c];
        const neighbors =
          (copy[((y - 1) * width + x) * 4 + c] +
            copy[((y + 1) * width + x) * 4 + c] +
            copy[(y * width + (x - 1)) * 4 + c] +
            copy[(y * width + (x + 1)) * 4 + c]) *
          0.25;
        data[idx + c] = clampByte(center + strength * (center - neighbors));
      }
    }
  }
}

function applyFastDenoise(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  amount: number
): void {
  if (amount <= 0) return;
  const blend = (amount / 100) * 0.75;
  const threshold = 28;
  const copy = new Uint8ClampedArray(data);

  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const idx = (y * width + x) * 4;
      for (let c = 0; c < 3; c++) {
        const center = copy[idx + c];
        let sum = center;
        let count = 1;
        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            if (dx === 0 && dy === 0) continue;
            const nVal = copy[((y + dy) * width + (x + dx)) * 4 + c];
            if (Math.abs(nVal - center) < threshold) {
              sum += nVal;
              count++;
            }
          }
        }
        const avg = sum / count;
        data[idx + c] = clampByte(center * (1 - blend) + avg * blend);
      }
    }
  }
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  mime: string,
  quality = 0.92
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error("Canvas export failed."));
      },
      mime,
      quality
    );
  });
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("Failed to read processed blob."));
    reader.readAsDataURL(blob);
  });
}

let imageWorker: Worker | null = null;
let workerReqId = 0;
const workerCallbacks = new Map<
  number,
  {
    resolve: (res: { blob: Blob; dataUrl: string; width: number; height: number }) => void;
    reject: (err: Error) => void;
  }
>();

function getOrCreateImageWorker(): Worker | null {
  if (
    typeof window === "undefined" ||
    typeof Worker === "undefined" ||
    typeof OffscreenCanvas === "undefined"
  ) {
    return null;
  }
  if (!imageWorker) {
    imageWorker = new Worker(
      new URL("../workers/image-processor.worker.ts", import.meta.url)
    );
    imageWorker.onmessage = async (
      event: MessageEvent<{
        id: number;
        ok: boolean;
        blob?: Blob;
        width?: number;
        height?: number;
        error?: string;
      }>
    ) => {
      const { id, ok, blob, width, height, error } = event.data;
      const cb = workerCallbacks.get(id);
      if (!cb) return;
      workerCallbacks.delete(id);
      if (!ok || !blob || !width || !height) {
        cb.reject(new Error(error || "Worker processing failed."));
        return;
      }
      try {
        const dataUrl = await blobToDataUrl(blob);
        cb.resolve({ blob, dataUrl, width, height });
      } catch (err) {
        cb.reject(err instanceof Error ? err : new Error("Blob conversion failed."));
      }
    };
  }
  return imageWorker;
}

async function runInImageWorker(
  payload:
    | { kind: "scan"; file: File; options: ScanEnhanceOptions }
    | { kind: "photo"; file: File; options: PhotoEnhanceOptions }
): Promise<{ blob: Blob; dataUrl: string; width: number; height: number } | null> {
  const worker = getOrCreateImageWorker();
  if (!worker) return null;
  const id = ++workerReqId;
  return new Promise((resolve, reject) => {
    workerCallbacks.set(id, { resolve, reject });
    worker.postMessage({ id, ...payload });
  });
}

/**
 * 1. Scan & Document Enhancer
 * Cleans up phone-captured documents (shadow normalization, contrast boost, B&W scan, sharpen).
 */
export async function enhanceDocumentImage(
  file: File,
  options: ScanEnhanceOptions
): Promise<{ blob: Blob; dataUrl: string; width: number; height: number }> {
  try {
    const workerRes = await runInImageWorker({ kind: "scan", file, options });
    if (workerRes) return workerRes;
  } catch {
    // Fall back to main-thread Canvas if OffscreenCanvas worker is unsupported
  }

  const img = await loadImageFromFile(file);
  const rotated = options.rotation === 90 || options.rotation === 270;
  const targetW = rotated ? img.naturalHeight : img.naturalWidth;
  const targetH = rotated ? img.naturalWidth : img.naturalHeight;

  // Cap max working dimension to keep client-side processing snappy
  const maxDim = 2400;
  const scale = Math.min(1, maxDim / Math.max(targetW, targetH));
  const w = Math.max(1, Math.round(targetW * scale));
  const h = Math.max(1, Math.round(targetH * scale));

  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D context unavailable.");

  ctx.save();
  ctx.translate(w / 2, h / 2);
  ctx.rotate((options.rotation * Math.PI) / 180);
  const drawW = rotated ? h : w;
  const drawH = rotated ? w : h;
  ctx.drawImage(img, -drawW / 2, -drawH / 2, drawW, drawH);
  ctx.restore();

  const imageData = ctx.getImageData(0, 0, w, h);
  const data = imageData.data;

  // Estimate local background illumination on a coarse grid for shadow removal in magic/bw modes
  let bgGrid: Float32Array | null = null;
  const gridStep = 16;
  const gw = Math.ceil(w / gridStep);
  const gh = Math.ceil(h / gridStep);

  if (options.mode === "magic" || options.mode === "bw") {
    bgGrid = new Float32Array(gw * gh);
    for (let gy = 0; gy < gh; gy++) {
      for (let gx = 0; gx < gw; gx++) {
        let maxLum = 180;
        const yEnd = Math.min(h, (gy + 1) * gridStep);
        const xEnd = Math.min(w, (gx + 1) * gridStep);
        for (let y = gy * gridStep; y < yEnd; y += 2) {
          for (let x = gx * gridStep; x < xEnd; x += 2) {
            const idx = (y * w + x) * 4;
            const lum = 0.299 * data[idx] + 0.587 * data[idx + 1] + 0.114 * data[idx + 2];
            if (lum > maxLum) maxLum = lum;
          }
        }
        bgGrid[gy * gw + gx] = maxLum;
      }
    }
  }

  const contrastFactor =
    (259 * (options.contrast * 1.5 + 255)) / (255 * (259 - options.contrast * 1.5));
  const brightOffset = options.brightness * 1.8;

  for (let y = 0; y < h; y++) {
    const gy = Math.min(gh - 1, Math.floor(y / gridStep));
    for (let x = 0; x < w; x++) {
      const idx = (y * w + x) * 4;
      let r = data[idx];
      let g = data[idx + 1];
      let b = data[idx + 2];

      if (bgGrid) {
        const gx = Math.min(gw - 1, Math.floor(x / gridStep));
        const localBg = bgGrid[gy * gw + gx] || 255;
        const norm = 250 / Math.max(90, localBg);
        r = Math.min(255, r * norm);
        g = Math.min(255, g * norm);
        b = Math.min(255, b * norm);
      }

      if (options.mode === "grayscale" || options.mode === "bw") {
        let lum = 0.299 * r + 0.587 * g + 0.114 * b;
        lum = contrastFactor * (lum - 128) + 128 + brightOffset;
        if (options.mode === "bw") {
          // Soft-thresholded crisp scan look
          lum = lum > 168 ? 255 : lum < 95 ? 0 : ((lum - 95) / 73) * 255;
        }
        const v = clampByte(lum);
        data[idx] = v;
        data[idx + 1] = v;
        data[idx + 2] = v;
      } else if (options.mode === "magic") {
        r = contrastFactor * (r - 128) + 128 + brightOffset;
        g = contrastFactor * (g - 128) + 128 + brightOffset;
        b = contrastFactor * (b - 128) + 128 + brightOffset;
        // Boost whites for clean paper look
        const lum = 0.299 * r + 0.587 * g + 0.114 * b;
        if (lum > 205) {
          const boost = (lum - 205) * 0.9;
          r += boost;
          g += boost;
          b += boost;
        }
        data[idx] = clampByte(r);
        data[idx + 1] = clampByte(g);
        data[idx + 2] = clampByte(b);
      } else {
        data[idx] = clampByte(contrastFactor * (r - 128) + 128 + brightOffset);
        data[idx + 1] = clampByte(contrastFactor * (g - 128) + 128 + brightOffset);
        data[idx + 2] = clampByte(contrastFactor * (b - 128) + 128 + brightOffset);
      }
    }
  }

  applyUnsharpMask(data, w, h, options.sharpness);
  ctx.putImageData(imageData, 0, 0);

  const blob = await canvasToBlob(canvas, "image/jpeg", 0.92);
  const dataUrl = canvas.toDataURL("image/jpeg", 0.92);
  return { blob, dataUrl, width: w, height: h };
}

export async function exportBlobsToPdf(blobs: Blob[]): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  for (const blob of blobs) {
    const bytes = new Uint8Array(await blob.arrayBuffer());
    const img =
      blob.type === "image/png" ? await pdf.embedPng(bytes) : await pdf.embedJpg(bytes);
    const page = pdf.addPage([img.width, img.height]);
    page.drawImage(img, { x: 0, y: 0, width: img.width, height: img.height });
  }
  return pdf.save();
}

/**
 * 2. Image Enhancer & Upscaler
 * Multi-pass upscaling + denoise + auto-levels + vibrance + unsharp mask.
 */
export async function enhancePhotoImage(
  file: File,
  options: PhotoEnhanceOptions
): Promise<{ blob: Blob; dataUrl: string; width: number; height: number }> {
  try {
    const workerRes = await runInImageWorker({ kind: "photo", file, options });
    if (workerRes) return workerRes;
  } catch {
    // Fall back to main-thread Canvas if OffscreenCanvas worker is unsupported
  }

  const img = await loadImageFromFile(file);
  const maxBase = 2000;
  const baseScale = Math.min(1, maxBase / Math.max(img.naturalWidth, img.naturalHeight));
  const baseW = Math.max(1, Math.round(img.naturalWidth * baseScale));
  const baseH = Math.max(1, Math.round(img.naturalHeight * baseScale));

  const targetW = baseW * options.scale;
  const targetH = baseH * options.scale;

  const canvas = document.createElement("canvas");
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D context unavailable.");

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(img, 0, 0, targetW, targetH);

  const imageData = ctx.getImageData(0, 0, targetW, targetH);
  const data = imageData.data;

  // Denoise before sharpening
  applyFastDenoise(data, targetW, targetH, options.denoise);

  // Auto-levels histogram stretch (1st to 99th percentile approximation)
  let minR = 255, minG = 255, minB = 255;
  let maxR = 0, maxG = 0, maxB = 0;
  if (options.autoEnhance) {
    const step = Math.max(1, Math.floor((targetW * targetH) / 40000));
    for (let i = 0; i < data.length; i += 4 * step) {
      if (data[i] < minR) minR = data[i];
      if (data[i + 1] < minG) minG = data[i + 1];
      if (data[i + 2] < minB) minB = data[i + 2];
      if (data[i] > maxR) maxR = data[i];
      if (data[i + 1] > maxG) maxG = data[i + 1];
      if (data[i + 2] > maxB) maxB = data[i + 2];
    }
    minR = Math.min(minR, 40);
    minG = Math.min(minG, 40);
    minB = Math.min(minB, 40);
    maxR = Math.max(maxR, 215);
    maxG = Math.max(maxG, 215);
    maxB = Math.max(maxB, 215);
  }

  const contrastFactor =
    (259 * (options.contrast * 1.4 + 255)) / (255 * (259 - options.contrast * 1.4));
  const brightOffset = options.brightness * 1.6;
  const vib = options.vibrance / 100;

  for (let i = 0; i < data.length; i += 4) {
    let r = data[i];
    let g = data[i + 1];
    let b = data[i + 2];

    if (options.autoEnhance) {
      r = ((r - minR) / Math.max(1, maxR - minR)) * 255;
      g = ((g - minG) / Math.max(1, maxG - minG)) * 255;
      b = ((b - minB) / Math.max(1, maxB - minB)) * 255;
    }

    r = contrastFactor * (r - 128) + 128 + brightOffset;
    g = contrastFactor * (g - 128) + 128 + brightOffset;
    b = contrastFactor * (b - 128) + 128 + brightOffset;

    if (vib !== 0) {
      const maxC = Math.max(r, g, b);
      const avg = (r + g + b) / 3;
      const amt = ((Math.abs(maxC - avg) * 2) / 255) * vib;
      r += (maxC - r) * -amt + (r - avg) * vib * 0.6;
      g += (maxC - g) * -amt + (g - avg) * vib * 0.6;
      b += (maxC - b) * -amt + (b - avg) * vib * 0.6;
    }

    data[i] = clampByte(r);
    data[i + 1] = clampByte(g);
    data[i + 2] = clampByte(b);
  }

  applyUnsharpMask(data, targetW, targetH, options.sharpness);
  ctx.putImageData(imageData, 0, 0);

  const blob = await canvasToBlob(canvas, "image/png");
  const dataUrl = canvas.toDataURL("image/png");
  return { blob, dataUrl, width: targetW, height: targetH };
}

/**
 * 3. Background Remover
 * Uses @imgly/background-removal client-side WASM/ONNX, with optional solid color fill.
 */
export async function removeImageBackground(
  file: File,
  backgroundColor: string | null,
  onProgress?: (stage: string, progress: number) => void
): Promise<{ blob: Blob; dataUrl: string }> {
  onProgress?.("Initializing AI engine", 5);
  const { removeBackground } = await import("@imgly/background-removal");

  let maxPct = 5;
  const reportMonotonic = (stage: string, pct: number) => {
    const clamped = Math.max(maxPct, Math.min(99, Math.round(pct)));
    maxPct = clamped;
    onProgress?.(stage, clamped);
  };

  const runWithConfig = async (publicPath?: string) => {
    return removeBackground(file, {
      ...(publicPath ? { publicPath } : {}),
      model: "isnet_quint8",
      device: "cpu",
      progress: (key: string, current: number, total: number) => {
        if (total <= 0) return;
        const ratio = Math.min(1, current / total);
        if (key.startsWith("fetch:")) {
          // Map fetch progress into 8%..82%
          const label = key.includes("model")
            ? "Downloading AI model"
            : "Loading WASM runtime";
          reportMonotonic(label, 8 + ratio * 74);
        } else if (key.startsWith("compute:")) {
          // Map compute progress into 85%..98%
          reportMonotonic("Removing background", 85 + ratio * 13);
        }
      },
    });
  };

  let cutoutBlob: Blob;
  try {
    cutoutBlob = await runWithConfig();
  } catch {
    // Fallback to unpkg CDN if default staticimgly.com is blocked or unreachable
    reportMonotonic("Retrying via fallback CDN", Math.max(maxPct, 10));
    cutoutBlob = await runWithConfig(
      "https://unpkg.com/@imgly/background-removal-data@1.7.0/dist/"
    );
  }

  onProgress?.("Finalizing image", 99);

  if (!backgroundColor) {
    const dataUrl = await new Promise<string>((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.readAsDataURL(cutoutBlob);
    });
    return { blob: cutoutBlob, dataUrl };
  }

  // Composite transparent PNG onto solid background color
  const img = await loadImageFromFile(cutoutBlob);
  const canvas = document.createElement("canvas");
  canvas.width = img.naturalWidth;
  canvas.height = img.naturalHeight;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D context unavailable.");

  ctx.fillStyle = backgroundColor;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, 0, 0);

  const blob = await canvasToBlob(canvas, "image/png");
  const dataUrl = canvas.toDataURL("image/png");
  return { blob, dataUrl };
}

/**
 * 4. OCR PDF
 * Renders PDF pages with pdfjs-dist, recognizes text with tesseract.js,
 * and embeds an invisible selectable text layer into a new searchable PDF.
 */
export async function ocrPdfFile(
  file: File,
  language = "eng",
  onProgress?: (page: number, totalPages: number, status: string) => void
): Promise<OcrPdfResult> {
  const pdfjs = await import("pdfjs-dist");
  pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";

  const buf = await file.arrayBuffer();
  const loadingTask = pdfjs.getDocument({ data: new Uint8Array(buf.slice(0)) });
  const srcDoc = await loadingTask.promise;
  const totalPages = srcDoc.numPages;

  const { createWorker } = await import("tesseract.js");
  const worker = await createWorker(language);

  const outPdf = await PDFDocument.create();
  const font = await outPdf.embedFont(StandardFonts.Helvetica);
  const pages: OcrPageResult[] = [];

  try {
    for (let p = 1; p <= totalPages; p++) {
      onProgress?.(p, totalPages, `Recognizing page ${p} of ${totalPages}...`);
      const page = await srcDoc.getPage(p);
      const viewport = page.getViewport({ scale: 2.0 });

      const canvas = document.createElement("canvas");
      canvas.width = Math.round(viewport.width);
      canvas.height = Math.round(viewport.height);
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Canvas 2D context unavailable.");

      await page.render({ canvas, canvasContext: ctx, viewport }).promise;

      const { data } = await worker.recognize(canvas);
      const text = (data.text || "").trim();
      pages.push({
        pageNumber: p,
        text,
        confidence: Math.round(data.confidence || 0),
      });

      // Embed page raster + invisible searchable text layer
      const jpgBlob = await canvasToBlob(canvas, "image/jpeg", 0.88);
      const jpgBytes = new Uint8Array(await jpgBlob.arrayBuffer());
      const embeddedImg = await outPdf.embedJpg(jpgBytes);

      const origViewport = page.getViewport({ scale: 1.0 });
      const pdfPage = outPdf.addPage([origViewport.width, origViewport.height]);

      // Draw invisible text first (behind image or zero opacity)
      const scaleX = origViewport.width / canvas.width;
      const scaleY = origViewport.height / canvas.height;
      const lines = (text || "").split(/\r?\n/).filter(Boolean);
      const lineStep = origViewport.height / Math.max(1, lines.length + 1);

      lines.forEach((line, idx) => {
        const safe = line.replace(/[^\x20-\x7E]/g, " ").trim();
        if (!safe) return;
        const yPos = Math.max(12, origViewport.height - (idx + 1) * lineStep);
        pdfPage.drawText(safe, {
          x: 24 * scaleX * 2,
          y: yPos * (scaleY > 0 ? 1 : 1),
          size: 10,
          font,
          color: rgb(0, 0, 0),
          opacity: 0.01,
        });
      });

      pdfPage.drawImage(embeddedImg, {
        x: 0,
        y: 0,
        width: origViewport.width,
        height: origViewport.height,
      });
    }
  } finally {
    await worker.terminate();
  }

  const searchablePdfBytes = await outPdf.save();
  const baseName = file.name.replace(/\.pdf$/i, "");
  return {
    pages,
    fullText: pages.map((p) => `--- Page ${p.pageNumber} ---\n${p.text}`).join("\n\n"),
    searchablePdfBytes,
    filename: `${baseName}_OCR.pdf`,
  };
}

/**
 * 5. Image Compressor & Bulk Format Converter
 */
export async function compressAndConvertImages(
  files: File[],
  options: {
    format: ImageOutputFormat;
    quality: number; // 0.1 to 1.0
    maxWidthOrHeight?: number;
  },
  onProgress?: (current: number, total: number) => void
): Promise<{ items: ImageCompressItemResult[]; zipBlob: Blob }> {
  const imageCompression = (await import("browser-image-compression")).default;
  const zip = new JSZip();
  const items: ImageCompressItemResult[] = [];
  const ext =
    options.format === "image/png"
      ? "png"
      : options.format === "image/webp"
      ? "webp"
      : "jpg";

  for (let i = 0; i < files.length; i++) {
    const file = files[i];
    onProgress?.(i + 1, files.length);

    const compressed = await imageCompression(file, {
      maxWidthOrHeight: options.maxWidthOrHeight || 4096,
      initialQuality: options.quality,
      useWebWorker: true,
      fileType: options.format,
    });

    const img = await loadImageFromFile(compressed);
    const canvas = document.createElement("canvas");
    canvas.width = img.naturalWidth;
    canvas.height = img.naturalHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas 2D context unavailable.");
    ctx.drawImage(img, 0, 0);

    const finalBlob = await canvasToBlob(canvas, options.format, options.quality);
    const baseName = file.name.replace(/\.[^.]+$/, "");
    const outputName = `${baseName}.${ext}`;
    const previewUrl = URL.createObjectURL(finalBlob);

    zip.file(outputName, finalBlob);
    items.push({
      originalName: file.name,
      outputName,
      originalSize: file.size,
      outputSize: finalBlob.size,
      blob: finalBlob,
      previewUrl,
      width: img.naturalWidth,
      height: img.naturalHeight,
    });
  }

  const zipBlob = await zip.generateAsync({ type: "blob" });
  return { items, zipBlob };
}
