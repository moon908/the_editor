import {
  PDFCheckBox,
  PDFDocument,
  PDFDropdown,
  PDFOptionList,
  PDFRadioGroup,
  PDFTextField,
  StandardFonts,
  rgb,
} from "pdf-lib";

/* -------------------------------------------------------------------------- */
/* Shared PDF.js Page Renderer                                                */
/* -------------------------------------------------------------------------- */
export async function renderPdfPageToDataUrl(
  file: File,
  pageNumber: number,
  scale = 1.5
): Promise<{ dataUrl: string; width: number; height: number; pageCount: number }> {
  const pdfjs = await import("pdfjs-dist");
  pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
  const buf = await file.arrayBuffer();
  const doc = await pdfjs.getDocument({ data: new Uint8Array(buf.slice(0)) }).promise;
  const clampedPage = Math.max(1, Math.min(doc.numPages, pageNumber));
  const page = await doc.getPage(clampedPage);
  const viewport = page.getViewport({ scale });

  const canvas = document.createElement("canvas");
  canvas.width = Math.round(viewport.width);
  canvas.height = Math.round(viewport.height);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D context unavailable.");

  await page.render({ canvas, canvasContext: ctx, viewport }).promise;
  return {
    dataUrl: canvas.toDataURL("image/png"),
    width: canvas.width,
    height: canvas.height,
    pageCount: doc.numPages,
  };
}

/* -------------------------------------------------------------------------- */
/* 1. PDF Redact & Sanitize                                                   */
/* -------------------------------------------------------------------------- */
export interface RedactRect {
  pageNumber: number; // 1-based
  xPct: number; // 0..1
  yPct: number; // 0..1
  wPct: number; // 0..1
  hPct: number; // 0..1
}

export async function redactAndSanitizePdf(
  file: File,
  rects: RedactRect[],
  options: { stripMetadata: boolean },
  onProgress?: (current: number, total: number) => void
): Promise<Uint8Array> {
  const pdfjs = await import("pdfjs-dist");
  pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
  const buf = await file.arrayBuffer();
  const srcDoc = await pdfjs.getDocument({ data: new Uint8Array(buf.slice(0)) }).promise;
  const total = srcDoc.numPages;

  const outPdf = await PDFDocument.create();

  for (let p = 1; p <= total; p++) {
    onProgress?.(p, total);
    const page = await srcDoc.getPage(p);
    const origViewport = page.getViewport({ scale: 1.0 });
    const renderViewport = page.getViewport({ scale: 2.0 });

    const canvas = document.createElement("canvas");
    canvas.width = Math.round(renderViewport.width);
    canvas.height = Math.round(renderViewport.height);
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas 2D context unavailable.");

    await page.render({ canvas, canvasContext: ctx, viewport: renderViewport }).promise;

    // Burn black-out redaction boxes into rasterized canvas
    const pageRects = rects.filter((r) => r.pageNumber === p);
    if (pageRects.length > 0) {
      ctx.fillStyle = "#000000";
      for (const r of pageRects) {
        ctx.fillRect(
          r.xPct * canvas.width,
          r.yPct * canvas.height,
          r.wPct * canvas.width,
          r.hPct * canvas.height
        );
      }
    }

    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (b) => (b ? resolve(b) : reject(new Error("Failed to encode page."))),
        "image/jpeg",
        0.9
      );
    });
    const jpgBytes = new Uint8Array(await blob.arrayBuffer());
    const img = await outPdf.embedJpg(jpgBytes);
    const outPage = outPdf.addPage([origViewport.width, origViewport.height]);
    outPage.drawImage(img, {
      x: 0,
      y: 0,
      width: origViewport.width,
      height: origViewport.height,
    });
  }

  if (options.stripMetadata) {
    outPdf.setTitle("");
    outPdf.setAuthor("");
    outPdf.setSubject("");
    outPdf.setKeywords([]);
    outPdf.setProducer("Paperly Labs");
    outPdf.setCreator("Paperly Labs");
  }

  return outPdf.save();
}

/* -------------------------------------------------------------------------- */
/* 2. Interactive PDF Form Filler                                             */
/* -------------------------------------------------------------------------- */
export type FormFieldType = "text" | "checkbox" | "dropdown" | "radio" | "optionlist";

export interface DetectedFormField {
  name: string;
  type: FormFieldType;
  value: string | boolean | string[];
  options?: string[];
}

export async function inspectPdfFormFields(file: File): Promise<DetectedFormField[]> {
  const buf = await file.arrayBuffer();
  const pdf = await PDFDocument.load(buf, { ignoreEncryption: true });
  const form = pdf.getForm();
  const fields = form.getFields();

  const detected: DetectedFormField[] = [];
  for (const field of fields) {
    const name = field.getName();
    if (field instanceof PDFTextField) {
      detected.push({ name, type: "text", value: field.getText() ?? "" });
    } else if (field instanceof PDFCheckBox) {
      detected.push({ name, type: "checkbox", value: field.isChecked() });
    } else if (field instanceof PDFDropdown) {
      detected.push({
        name,
        type: "dropdown",
        value: field.getSelected()[0] ?? "",
        options: field.getOptions(),
      });
    } else if (field instanceof PDFRadioGroup) {
      detected.push({
        name,
        type: "radio",
        value: field.getSelected() ?? "",
        options: field.getOptions(),
      });
    } else if (field instanceof PDFOptionList) {
      detected.push({
        name,
        type: "optionlist",
        value: field.getSelected(),
        options: field.getOptions(),
      });
    }
  }
  return detected;
}

export async function fillPdfFormFields(
  file: File,
  values: Record<string, string | boolean | string[]>,
  flatten: boolean
): Promise<Uint8Array> {
  const buf = await file.arrayBuffer();
  const pdf = await PDFDocument.load(buf, { ignoreEncryption: true });
  const form = pdf.getForm();

  for (const field of form.getFields()) {
    const name = field.getName();
    if (!(name in values)) continue;
    const val = values[name];

    if (field instanceof PDFTextField) {
      field.setText(typeof val === "string" ? val : String(val ?? ""));
    } else if (field instanceof PDFCheckBox) {
      if (val) field.check();
      else field.uncheck();
    } else if (field instanceof PDFDropdown) {
      if (typeof val === "string" && val) field.select(val);
    } else if (field instanceof PDFRadioGroup) {
      if (typeof val === "string" && val) field.select(val);
    } else if (field instanceof PDFOptionList) {
      if (Array.isArray(val) && val.length > 0) field.select(val);
    }
  }

  if (flatten) {
    form.flatten();
  }
  return pdf.save();
}

/* -------------------------------------------------------------------------- */
/* 3. Crop PDF                                                                */
/* -------------------------------------------------------------------------- */
export interface CropMarginsPct {
  top: number; // 0..0.45
  right: number;
  bottom: number;
  left: number;
}

export async function cropPdfPages(
  file: File,
  margins: CropMarginsPct,
  targetPage: number | "all"
): Promise<Uint8Array> {
  const buf = await file.arrayBuffer();
  const pdf = await PDFDocument.load(buf, { ignoreEncryption: true });
  const pages = pdf.getPages();

  pages.forEach((page, idx) => {
    if (targetPage !== "all" && idx + 1 !== targetPage) return;
    const { x, y, width, height } = page.getMediaBox();
    const newX = x + width * margins.left;
    const newY = y + height * margins.bottom;
    const newW = Math.max(20, width * (1 - margins.left - margins.right));
    const newH = Math.max(20, height * (1 - margins.top - margins.bottom));
    page.setCropBox(newX, newY, newW, newH);
    page.setMediaBox(newX, newY, newW, newH);
  });

  return pdf.save();
}

/* -------------------------------------------------------------------------- */
/* 4. Add Page Numbers                                                        */
/* -------------------------------------------------------------------------- */
export type PageNumberPosition =
  | "bottom-center"
  | "bottom-right"
  | "bottom-left"
  | "top-center"
  | "top-right";

export type PageNumberFormat = "page-of-total" | "n-slash-total" | "number-only";

export async function addPageNumbersPdf(
  file: File,
  options: {
    position: PageNumberPosition;
    format: PageNumberFormat;
    fontSize: number;
    startFromPage: number;
    startNumber: number;
  }
): Promise<Uint8Array> {
  const buf = await file.arrayBuffer();
  const pdf = await PDFDocument.load(buf, { ignoreEncryption: true });
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const pages = pdf.getPages();
  const total = pages.length;

  pages.forEach((page, idx) => {
    const pageNum = idx + 1;
    if (pageNum < options.startFromPage) return;

    const displayNum = options.startNumber + (pageNum - options.startFromPage);
    const displayTotal = options.startNumber + (total - options.startFromPage);

    const label =
      options.format === "page-of-total"
        ? `Page ${displayNum} of ${displayTotal}`
        : options.format === "n-slash-total"
        ? `${displayNum} / ${displayTotal}`
        : `${displayNum}`;

    const { width, height } = page.getSize();
    const textW = font.widthOfTextAtSize(label, options.fontSize);
    const margin = 28;

    let x = (width - textW) / 2;
    let y = margin;

    if (options.position.includes("right")) x = width - textW - margin;
    if (options.position.includes("left")) x = margin;
    if (options.position.startsWith("top")) y = height - margin - options.fontSize;

    page.drawText(label, {
      x,
      y,
      size: options.fontSize,
      font,
      color: rgb(0.15, 0.18, 0.24),
    });
  });

  return pdf.save();
}

/* -------------------------------------------------------------------------- */
/* 5. Passport & ID Photo Studio                                              */
/* -------------------------------------------------------------------------- */
export interface PassportPreset {
  id: string;
  label: string;
  sizeLabel: string;
  widthPx: number; // at 300 DPI
  heightPx: number;
}

export const PASSPORT_PRESETS: PassportPreset[] = [
  { id: "us", label: "US Passport", sizeLabel: "2 × 2 in (51×51 mm)", widthPx: 600, heightPx: 600 },
  { id: "eu-in", label: "India / UK / EU", sizeLabel: "35 × 45 mm", widthPx: 413, heightPx: 531 },
  { id: "ca", label: "Canada / Visa", sizeLabel: "50 × 70 mm", widthPx: 591, heightPx: 827 },
];

export async function generatePassportPhotoAndSheet(
  cutoutBlob: Blob,
  preset: PassportPreset,
  bgColor: string,
  zoom = 1.0,
  offsetY = 0
): Promise<{
  singleBlob: Blob;
  singleUrl: string;
  sheetBlob: Blob;
  sheetUrl: string;
}> {
  const url = URL.createObjectURL(cutoutBlob);
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => {
      URL.revokeObjectURL(url);
      resolve(el);
    };
    el.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Failed to load cutout image."));
    };
    el.src = url;
  });

  // 1. Single cropped passport photo
  const singleCanvas = document.createElement("canvas");
  singleCanvas.width = preset.widthPx;
  singleCanvas.height = preset.heightPx;
  const sCtx = singleCanvas.getContext("2d");
  if (!sCtx) throw new Error("Canvas 2D context unavailable.");

  sCtx.fillStyle = bgColor;
  sCtx.fillRect(0, 0, preset.widthPx, preset.heightPx);

  const coverScale =
    Math.max(preset.widthPx / img.naturalWidth, preset.heightPx / img.naturalHeight) * zoom;
  const drawW = img.naturalWidth * coverScale;
  const drawH = img.naturalHeight * coverScale;
  const drawX = (preset.widthPx - drawW) / 2;
  const drawY = (preset.heightPx - drawH) / 2 + offsetY;
  sCtx.drawImage(img, drawX, drawY, drawW, drawH);

  const singleBlob = await new Promise<Blob>((resolve, reject) => {
    singleCanvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error("Failed to encode single photo."))),
      "image/png"
    );
  });
  const singleUrl = singleCanvas.toDataURL("image/png");

  // 2. Printable 4×6 inch sheet (1800 × 1200 px at 300 DPI)
  const sheetW = 1800;
  const sheetH = 1200;
  const sheetCanvas = document.createElement("canvas");
  sheetCanvas.width = sheetW;
  sheetCanvas.height = sheetH;
  const shCtx = sheetCanvas.getContext("2d");
  if (!shCtx) throw new Error("Canvas 2D context unavailable.");

  shCtx.fillStyle = "#FFFFFF";
  shCtx.fillRect(0, 0, sheetW, sheetH);

  const cols = Math.max(1, Math.floor((sheetW - 80) / (preset.widthPx + 30)));
  const rows = Math.max(1, Math.floor((sheetH - 80) / (preset.heightPx + 30)));
  const totalGridW = cols * preset.widthPx + (cols - 1) * 30;
  const totalGridH = rows * preset.heightPx + (rows - 1) * 30;
  const startX = (sheetW - totalGridW) / 2;
  const startY = (sheetH - totalGridH) / 2;

  shCtx.strokeStyle = "#CBD5E1";
  shCtx.lineWidth = 2;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const px = startX + c * (preset.widthPx + 30);
      const py = startY + r * (preset.heightPx + 30);
      shCtx.drawImage(singleCanvas, px, py);
      shCtx.strokeRect(px, py, preset.widthPx, preset.heightPx);
    }
  }

  const sheetBlob = await new Promise<Blob>((resolve, reject) => {
    sheetCanvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error("Failed to encode 4x6 sheet."))),
      "image/jpeg",
      0.95
    );
  });
  const sheetUrl = sheetCanvas.toDataURL("image/jpeg", 0.95);

  return { singleBlob, singleUrl, sheetBlob, sheetUrl };
}

/* -------------------------------------------------------------------------- */
/* 6. Compare PDFs (Visual Pixel Diff + Text Diff)                            */
/* -------------------------------------------------------------------------- */
export interface TextDiffLine {
  type: "same" | "added" | "removed";
  text: string;
}

export interface ComparePageResult {
  pageNumber: number;
  leftUrl: string;
  rightUrl: string;
  diffUrl: string;
  changedPct: number;
  textDiff: TextDiffLine[];
}

export async function comparePdfPage(
  leftFile: File,
  rightFile: File,
  pageNumber: number
): Promise<{
  result: ComparePageResult;
  leftPageCount: number;
  rightPageCount: number;
}> {
  const pdfjs = await import("pdfjs-dist");
  pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";

  const [leftBuf, rightBuf] = await Promise.all([
    leftFile.arrayBuffer(),
    rightFile.arrayBuffer(),
  ]);
  const [leftDoc, rightDoc] = await Promise.all([
    pdfjs.getDocument({ data: new Uint8Array(leftBuf.slice(0)) }).promise,
    pdfjs.getDocument({ data: new Uint8Array(rightBuf.slice(0)) }).promise,
  ]);

  const renderPage = async (doc: typeof leftDoc, pNum: number) => {
    const safePage = Math.min(doc.numPages, Math.max(1, pNum));
    const page = await doc.getPage(safePage);
    const viewport = page.getViewport({ scale: 1.35 });
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(viewport.width);
    canvas.height = Math.round(viewport.height);
    const ctx = canvas.getContext("2d")!;
    await page.render({ canvas, canvasContext: ctx, viewport }).promise;
    const textContent = await page.getTextContent();
    const lines = textContent.items
      .map((it) => ("str" in it ? it.str : ""))
      .filter(Boolean)
      .join(" ")
      .split(/(?<=[.!?])\s+|\n+/)
      .map((s) => s.trim())
      .filter(Boolean);
    return { canvas, ctx, lines };
  };

  const [left, right] = await Promise.all([
    renderPage(leftDoc, pageNumber),
    renderPage(rightDoc, pageNumber),
  ]);

  const w = Math.max(left.canvas.width, right.canvas.width);
  const h = Math.max(left.canvas.height, right.canvas.height);

  const lData = left.ctx.getImageData(0, 0, left.canvas.width, left.canvas.height);
  const rData = right.ctx.getImageData(0, 0, right.canvas.width, right.canvas.height);

  const diffCanvas = document.createElement("canvas");
  diffCanvas.width = w;
  diffCanvas.height = h;
  const dCtx = diffCanvas.getContext("2d")!;
  dCtx.fillStyle = "#FFFFFF";
  dCtx.fillRect(0, 0, w, h);
  dCtx.globalAlpha = 0.35;
  dCtx.drawImage(right.canvas, 0, 0);
  dCtx.globalAlpha = 1;

  const dImg = dCtx.getImageData(0, 0, w, h);
  let diffPixels = 0;
  const totalPixels = w * h;

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const dIdx = (y * w + x) * 4;
      const inL = x < left.canvas.width && y < left.canvas.height;
      const inR = x < right.canvas.width && y < right.canvas.height;
      const lIdx = (y * left.canvas.width + x) * 4;
      const rIdx = (y * right.canvas.width + x) * 4;

      const lr = inL ? lData.data[lIdx] : 255;
      const lg = inL ? lData.data[lIdx + 1] : 255;
      const lb = inL ? lData.data[lIdx + 2] : 255;
      const rr = inR ? rData.data[rIdx] : 255;
      const rg = inR ? rData.data[rIdx + 1] : 255;
      const rb = inR ? rData.data[rIdx + 2] : 255;

      const delta = Math.abs(lr - rr) + Math.abs(lg - rg) + Math.abs(lb - rb);
      if (delta > 45) {
        diffPixels++;
        dImg.data[dIdx] = 229;
        dImg.data[dIdx + 1] = 50;
        dImg.data[dIdx + 2] = 45;
        dImg.data[dIdx + 3] = 230;
      }
    }
  }
  dCtx.putImageData(dImg, 0, 0);

  // Simple line-level text diff
  const rightSet = new Set(right.lines);
  const leftSet = new Set(left.lines);
  const textDiff: TextDiffLine[] = [];

  for (const line of left.lines) {
    if (rightSet.has(line)) textDiff.push({ type: "same", text: line });
    else textDiff.push({ type: "removed", text: line });
  }
  for (const line of right.lines) {
    if (!leftSet.has(line)) textDiff.push({ type: "added", text: line });
  }

  return {
    result: {
      pageNumber,
      leftUrl: left.canvas.toDataURL("image/png"),
      rightUrl: right.canvas.toDataURL("image/png"),
      diffUrl: diffCanvas.toDataURL("image/png"),
      changedPct: Number(((diffPixels / Math.max(1, totalPixels)) * 100).toFixed(2)),
      textDiff,
    },
    leftPageCount: leftDoc.numPages,
    rightPageCount: rightDoc.numPages,
  };
}
