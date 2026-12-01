import { PDFDocument, StandardFonts, degrees, rgb } from "pdf-lib";
import JSZip from "jszip";

export interface PdfMetadataInfo {
  pageCount: number;
  title: string;
  author: string;
  subject: string;
  keywords: string;
  pageWidthPt: number;
  pageHeightPt: number;
  sizeBytes: number;
}

export function formatBytes(bytes: number): string {
  if (bytes === 0) return "0 B";
  const k = 1024;
  const sizes = ["B", "KB", "MB", "GB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  const value = bytes / Math.pow(k, i);
  return `${value.toFixed(i === 0 ? 0 : 2)} ${sizes[i]}`;
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function downloadBytes(bytes: Uint8Array, filename: string): void {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const blob = new Blob([copy], { type: "application/pdf" });
  downloadBlob(blob, filename);
}

export async function getPdfInfo(file: File): Promise<PdfMetadataInfo> {
  const buf = await file.arrayBuffer();
  const pdf = await PDFDocument.load(buf, { ignoreEncryption: true });
  const pages = pdf.getPages();
  const first = pages[0];
  const size = first ? first.getSize() : { width: 612, height: 792 };

  return {
    pageCount: pdf.getPageCount(),
    title: pdf.getTitle() ?? "",
    author: pdf.getAuthor() ?? "",
    subject: pdf.getSubject() ?? "",
    keywords: pdf.getKeywords() ?? "",
    pageWidthPt: Math.round(size.width),
    pageHeightPt: Math.round(size.height),
    sizeBytes: file.size,
  };
}

export async function mergePdfs(
  items: { file: File; rotation?: number }[]
): Promise<Uint8Array> {
  const merged = await PDFDocument.create();

  for (const item of items) {
    const buf = await item.file.arrayBuffer();
    const src = await PDFDocument.load(buf, { ignoreEncryption: true });
    const indices = src.getPageIndices();
    const copied = await merged.copyPages(src, indices);
    const rot = item.rotation ?? 0;

    for (const page of copied) {
      if (rot !== 0) {
        const current = page.getRotation().angle;
        page.setRotation(degrees((current + rot) % 360));
      }
      merged.addPage(page);
    }
  }

  return merged.save({ useObjectStreams: true });
}

export interface OrganizePageInstruction {
  originalIndex: number;
  rotation: number;
  deleted: boolean;
}

export async function organizePdf(
  file: File,
  instructions: OrganizePageInstruction[]
): Promise<Uint8Array> {
  const buf = await file.arrayBuffer();
  const src = await PDFDocument.load(buf, { ignoreEncryption: true });
  const out = await PDFDocument.create();

  const active = instructions.filter((p) => !p.deleted);
  if (active.length === 0) {
    throw new Error("At least one page must remain in the PDF.");
  }

  const copied = await out.copyPages(
    src,
    active.map((p) => p.originalIndex)
  );

  copied.forEach((page, i) => {
    const extraRot = active[i].rotation;
    if (extraRot !== 0) {
      const current = page.getRotation().angle;
      page.setRotation(degrees((current + extraRot) % 360));
    }
    out.addPage(page);
  });

  return out.save({ useObjectStreams: true });
}

export function parsePageRanges(rangeStr: string, maxPages: number): number[][] {
  const groups: number[][] = [];
  const parts = rangeStr
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  for (const part of parts) {
    if (part.includes("-")) {
      const [startRaw, endRaw] = part.split("-").map((n) => parseInt(n.trim(), 10));
      if (Number.isNaN(startRaw) || Number.isNaN(endRaw)) continue;
      const start = Math.max(1, Math.min(startRaw, maxPages));
      const end = Math.max(1, Math.min(endRaw, maxPages));
      const [lo, hi] = start <= end ? [start, end] : [end, start];
      const pages: number[] = [];
      for (let p = lo; p <= hi; p++) pages.push(p - 1);
      if (pages.length > 0) groups.push(pages);
    } else {
      const num = parseInt(part, 10);
      if (!Number.isNaN(num) && num >= 1 && num <= maxPages) {
        groups.push([num - 1]);
      }
    }
  }
  return groups;
}

export async function splitPdf(
  file: File,
  mode: "ranges" | "all" | "fixed",
  options: { ranges?: string; fixedSize?: number }
): Promise<{ blob: Blob; filename: string; fileCount: number }> {
  const buf = await file.arrayBuffer();
  const src = await PDFDocument.load(buf, { ignoreEncryption: true });
  const total = src.getPageCount();
  const baseName = file.name.replace(/\.pdf$/i, "");

  let groups: number[][] = [];
  if (mode === "all") {
    groups = Array.from({ length: total }, (_, i) => [i]);
  } else if (mode === "fixed") {
    const step = Math.max(1, options.fixedSize ?? 1);
    for (let i = 0; i < total; i += step) {
      const g: number[] = [];
      for (let j = i; j < Math.min(i + step, total); j++) g.push(j);
      groups.push(g);
    }
  } else {
    groups = parsePageRanges(options.ranges ?? `1-${total}`, total);
  }

  if (groups.length === 0) {
    throw new Error("No valid page ranges specified.");
  }

  if (groups.length === 1) {
    const single = await PDFDocument.create();
    const pages = await single.copyPages(src, groups[0]);
    pages.forEach((p) => single.addPage(p));
    const bytes = await single.save({ useObjectStreams: true });
    const copy = new Uint8Array(bytes.byteLength);
    copy.set(bytes);
    return {
      blob: new Blob([copy], { type: "application/pdf" }),
      filename: `${baseName}_split.pdf`,
      fileCount: 1,
    };
  }

  const zip = new JSZip();
  for (let i = 0; i < groups.length; i++) {
    const doc = await PDFDocument.create();
    const pages = await doc.copyPages(src, groups[i]);
    pages.forEach((p) => doc.addPage(p));
    const bytes = await doc.save({ useObjectStreams: true });
    zip.file(`${baseName}_part_${i + 1}.pdf`, bytes);
  }

  const zipBlob = await zip.generateAsync({ type: "blob" });
  return {
    blob: zipBlob,
    filename: `${baseName}_split_pages.zip`,
    fileCount: groups.length,
  };
}

async function rasterCompressPdf(
  buf: ArrayBuffer,
  scale: number,
  jpegQuality: number,
  onProgress?: (current: number, total: number) => void
): Promise<Uint8Array> {
  const pdfjs = await import("pdfjs-dist");
  pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";

  const loadingTask = pdfjs.getDocument({ data: new Uint8Array(buf.slice(0)) });
  const pdfDoc = await loadingTask.promise;
  const numPages = pdfDoc.numPages;

  const out = await PDFDocument.create();
  out.setCreator("PaperlyLabs Optimizer");
  out.setProducer("PaperlyLabs");

  for (let i = 1; i <= numPages; i++) {
    onProgress?.(i, numPages);
    const page = await pdfDoc.getPage(i);
    const baseViewport = page.getViewport({ scale: 1 });
    const renderViewport = page.getViewport({ scale });

    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.floor(renderViewport.width));
    canvas.height = Math.max(1, Math.floor(renderViewport.height));
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas 2D context unavailable.");

    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    await page.render({
      canvasContext: ctx,
      viewport: renderViewport,
      canvas,
    }).promise;

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/jpeg", jpegQuality)
    );
    if (!blob) throw new Error("Failed to encode compressed page image.");

    const jpgBytes = await blob.arrayBuffer();
    const jpgImage = await out.embedJpg(jpgBytes);
    const outPage = out.addPage([baseViewport.width, baseViewport.height]);
    outPage.drawImage(jpgImage, {
      x: 0,
      y: 0,
      width: baseViewport.width,
      height: baseViewport.height,
    });

    canvas.width = 0;
    canvas.height = 0;
  }

  return out.save({ useObjectStreams: true });
}

export async function compressPdf(
  file: File,
  level: "extreme" | "recommended" | "less",
  onProgress?: (current: number, total: number) => void
): Promise<{
  bytes: Uint8Array;
  originalBytes: number;
  compressedBytes: number;
  savingsPercent: number;
}> {
  const buf = await file.arrayBuffer();
  const originalBytes = file.size;

  // Always compute a clean lossless repack as baseline
  const src = await PDFDocument.load(buf, { ignoreEncryption: true });
  const losslessDoc = await PDFDocument.create();
  const copied = await losslessDoc.copyPages(src, src.getPageIndices());
  copied.forEach((p) => losslessDoc.addPage(p));
  if (level !== "extreme" && src.getTitle()) {
    losslessDoc.setTitle(src.getTitle()!);
  }
  losslessDoc.setProducer("PaperlyLabs");
  const losslessBytes = await losslessDoc.save({ useObjectStreams: true });

  let bestBytes: Uint8Array = losslessBytes;

  if (level === "extreme") {
    const rasterBytes = await rasterCompressPdf(buf, 1.0, 0.45, onProgress);
    if (rasterBytes.byteLength < bestBytes.byteLength) {
      bestBytes = rasterBytes;
    }
  } else if (level === "recommended") {
    const rasterBytes = await rasterCompressPdf(buf, 1.4, 0.68, onProgress);
    if (rasterBytes.byteLength < bestBytes.byteLength) {
      bestBytes = rasterBytes;
    }
  } else {
    // "less" tries lossless first; if lossless didn't shrink, downsample gently at high quality
    if (losslessBytes.byteLength >= originalBytes * 0.95) {
      const rasterBytes = await rasterCompressPdf(buf, 1.8, 0.84, onProgress);
      if (rasterBytes.byteLength < bestBytes.byteLength) {
        bestBytes = rasterBytes;
      }
    }
  }

  // Never return a file larger than the original
  if (bestBytes.byteLength >= originalBytes) {
    bestBytes = new Uint8Array(buf);
  }

  const compressedBytes = bestBytes.byteLength;
  const savingsPercent = Math.max(
    0,
    Math.round(((originalBytes - compressedBytes) / originalBytes) * 100)
  );

  return {
    bytes: bestBytes,
    originalBytes,
    compressedBytes,
    savingsPercent,
  };
}

export async function watermarkPdf(
  file: File,
  text: string,
  options: {
    opacity: number;
    fontSize: number;
    rotation: number;
    hexColor: string;
  }
): Promise<Uint8Array> {
  const buf = await file.arrayBuffer();
  const doc = await PDFDocument.load(buf, { ignoreEncryption: true });
  const font = await doc.embedFont(StandardFonts.HelveticaBold);
  const pages = doc.getPages();

  const hex = options.hexColor.replace("#", "");
  const r = parseInt(hex.substring(0, 2) || "E5", 16) / 255;
  const g = parseInt(hex.substring(2, 4) || "32", 16) / 255;
  const b = parseInt(hex.substring(4, 6) || "2D", 16) / 255;

  for (const page of pages) {
    const { width, height } = page.getSize();
    const textWidth = font.widthOfTextAtSize(text, options.fontSize);
    page.drawText(text, {
      x: Math.max(24, (width - textWidth * 0.7) / 2),
      y: height / 2,
      size: options.fontSize,
      font,
      color: rgb(r, g, b),
      opacity: options.opacity,
      rotate: degrees(options.rotation),
    });
  }

  return doc.save({ useObjectStreams: true });
}

export async function imagesToPdf(files: File[]): Promise<Uint8Array> {
  const doc = await PDFDocument.create();

  for (const file of files) {
    const buf = await file.arrayBuffer();
    const lower = file.name.toLowerCase();
    const isPng = file.type === "image/png" || lower.endsWith(".png");
    const isJpg =
      file.type === "image/jpeg" ||
      lower.endsWith(".jpg") ||
      lower.endsWith(".jpeg");

    let img;
    if (isPng) {
      img = await doc.embedPng(buf);
    } else if (isJpg) {
      img = await doc.embedJpg(buf);
    } else {
      // Decode WebP / GIF / BMP via browser Image + Canvas and embed as PNG
      const pngBytes = await new Promise<Uint8Array>((resolve, reject) => {
        const url = URL.createObjectURL(file);
        const image = new Image();
        image.onload = () => {
          const canvas = document.createElement("canvas");
          canvas.width = image.naturalWidth;
          canvas.height = image.naturalHeight;
          const ctx = canvas.getContext("2d");
          if (!ctx) {
            URL.revokeObjectURL(url);
            reject(new Error("Canvas 2D context unavailable."));
            return;
          }
          ctx.drawImage(image, 0, 0);
          canvas.toBlob(async (blob) => {
            URL.revokeObjectURL(url);
            if (!blob) {
              reject(new Error("Failed to convert image."));
              return;
            }
            resolve(new Uint8Array(await blob.arrayBuffer()));
          }, "image/png");
        };
        image.onerror = () => {
          URL.revokeObjectURL(url);
          reject(new Error(`Unsupported image: ${file.name}`));
        };
        image.src = url;
      });
      img = await doc.embedPng(pngBytes);
    }

    const page = doc.addPage([img.width, img.height]);
    page.drawImage(img, {
      x: 0,
      y: 0,
      width: img.width,
      height: img.height,
    });
  }

  return doc.save({ useObjectStreams: true });
}

export async function signPdf(
  file: File,
  signatureDataUrl: string,
  options: { pageNumber: number; xPct: number; yPct: number; widthPct: number }
): Promise<Uint8Array> {
  const buf = await file.arrayBuffer();
  const doc = await PDFDocument.load(buf, { ignoreEncryption: true });
  const pages = doc.getPages();
  const idx = Math.max(0, Math.min(options.pageNumber - 1, pages.length - 1));
  const page = pages[idx];

  const base64 = signatureDataUrl.split(",")[1];
  const imgBytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
  const sigImg = await doc.embedPng(imgBytes);

  const { width, height } = page.getSize();
  const drawW = (options.widthPct / 100) * width;
  const drawH = (sigImg.height / sigImg.width) * drawW;
  const x = (options.xPct / 100) * (width - drawW);
  const y = (1 - options.yPct / 100) * (height - drawH);

  page.drawImage(sigImg, {
    x: Math.max(12, x),
    y: Math.max(12, y),
    width: drawW,
    height: drawH,
  });

  return doc.save({ useObjectStreams: true });
}

export async function updateMetadataPdf(
  file: File,
  meta: { title: string; author: string; subject: string; keywords: string }
): Promise<Uint8Array> {
  const buf = await file.arrayBuffer();
  const doc = await PDFDocument.load(buf, { ignoreEncryption: true });
  doc.setTitle(meta.title);
  doc.setAuthor(meta.author);
  doc.setSubject(meta.subject);
  doc.setKeywords(
    meta.keywords
      .split(",")
      .map((k) => k.trim())
      .filter(Boolean)
  );
  return doc.save({ useObjectStreams: true });
}
