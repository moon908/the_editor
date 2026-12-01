import { PDFDocument, PDFFont, StandardFonts, rgb } from "pdf-lib";
import JSZip from "jszip";
import { encryptPDF } from "@pdfsmaller/pdf-encrypt-lite";
import {
  Document,
  HeadingLevel,
  ImageRun,
  Packer,
  PageBreak,
  Paragraph,
  TextRun,
} from "docx";
import PptxGenJS from "pptxgenjs";
import * as XLSX from "xlsx";
import mammoth from "mammoth";

/**
 * Sanitize text for pdf-lib StandardFonts (WinAnsi encoding) so Unicode
 * punctuation or symbols never throw encoding errors.
 */
function sanitizeWinAnsi(input: string): string {
  return input
    .replace(/[\u2018\u2019\u201A]/g, "'")
    .replace(/[\u201C\u201D\u201E]/g, '"')
    .replace(/[\u2013\u2014]/g, "-")
    .replace(/\u2026/g, "...")
    .replace(/\u2022/g, "*")
    .replace(/\u00A0/g, " ")
    .replace(/[^\x20-\x7E\xA1-\xFF]/g, " ");
}

function wrapText(
  text: string,
  font: PDFFont,
  fontSize: number,
  maxWidth: number
): string[] {
  const safe = sanitizeWinAnsi(text).replace(/\s+/g, " ").trim();
  if (!safe) return [];
  const words = safe.split(" ");
  const lines: string[] = [];
  let current = "";

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (font.widthOfTextAtSize(candidate, fontSize) <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      if (font.widthOfTextAtSize(word, fontSize) <= maxWidth) {
        current = word;
      } else {
        // Hard-break a very long token
        let chunk = "";
        for (const ch of word) {
          if (font.widthOfTextAtSize(chunk + ch, fontSize) <= maxWidth) {
            chunk += ch;
          } else {
            if (chunk) lines.push(chunk);
            chunk = ch;
          }
        }
        current = chunk;
      }
    }
  }
  if (current) lines.push(current);
  return lines;
}

async function loadPdfJsDocument(file: File) {
  const buf = await file.arrayBuffer();
  const pdfjs = await import("pdfjs-dist");
  pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
  const loadingTask = pdfjs.getDocument({ data: new Uint8Array(buf.slice(0)) });
  return loadingTask.promise;
}

// ============================================================================
// 1. PDF to JPG
// ============================================================================
export interface PdfToJpgPage {
  pageNumber: number;
  blob: Blob;
  dataUrl: string;
  width: number;
  height: number;
  filename: string;
}

export async function pdfToJpg(
  file: File,
  options: { dpi?: 150 | 200 | 300; quality?: number } = {},
  onProgress?: (current: number, total: number) => void
): Promise<{
  pages: PdfToJpgPage[];
  zipBlob: Blob;
  zipFilename: string;
}> {
  const dpi = options.dpi ?? 200;
  const quality = options.quality ?? 0.92;
  const scale = dpi / 72;
  const baseName = file.name.replace(/\.pdf$/i, "");

  const pdfDoc = await loadPdfJsDocument(file);
  const numPages = pdfDoc.numPages;
  const pages: PdfToJpgPage[] = [];
  const zip = new JSZip();

  for (let i = 1; i <= numPages; i++) {
    onProgress?.(i, numPages);
    const page = await pdfDoc.getPage(i);
    const viewport = page.getViewport({ scale });

    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.floor(viewport.width));
    canvas.height = Math.max(1, Math.floor(viewport.height));
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas 2D context unavailable.");

    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    await page.render({
      canvasContext: ctx,
      viewport,
      canvas,
    }).promise;

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/jpeg", quality)
    );
    if (!blob) throw new Error(`Failed to encode page ${i} as JPG.`);

    const dataUrl = canvas.toDataURL("image/jpeg", quality);
    const filename = `${baseName}_page_${String(i).padStart(2, "0")}.jpg`;
    zip.file(filename, blob);

    pages.push({
      pageNumber: i,
      blob,
      dataUrl,
      width: canvas.width,
      height: canvas.height,
      filename,
    });

    canvas.width = 0;
    canvas.height = 0;
  }

  const zipBlob = await zip.generateAsync({ type: "blob" });
  return {
    pages,
    zipBlob,
    zipFilename: `${baseName}_jpg_images.zip`,
  };
}

// ============================================================================
// 2. Protect PDF (Password Encryption)
// ============================================================================
export interface ProtectPdfOptions {
  ownerPassword?: string;
  allowPrinting?: boolean;
  allowCopying?: boolean;
  allowModifying?: boolean;
  allowAnnotating?: boolean;
}

export async function protectPdf(
  file: File,
  userPassword: string,
  options: ProtectPdfOptions = {}
): Promise<Uint8Array> {
  const buf = await file.arrayBuffer();
  const inputBytes = new Uint8Array(buf);
  return encryptPDF(inputBytes, userPassword, {
    ownerPassword: options.ownerPassword || userPassword,
    allowPrinting: options.allowPrinting ?? true,
    allowCopying: options.allowCopying ?? false,
    allowModifying: options.allowModifying ?? false,
    allowAnnotating: options.allowAnnotating ?? false,
    allowFillingForms: options.allowModifying ?? false,
    allowExtraction: options.allowCopying ?? false,
    allowAssembly: options.allowModifying ?? false,
    allowHighQualityPrint: options.allowPrinting ?? true,
  });
}

// ============================================================================
// 3. PDF to Word (.docx)
// ============================================================================
interface ExtractedLine {
  y: number;
  text: string;
  maxFontSize: number;
}

function extractLinesFromTextItems(
  items: Array<{ str?: string; transform?: number[]; height?: number }>
): ExtractedLine[] {
  const raw = items
    .filter((it) => typeof it.str === "string" && it.str.trim().length > 0 && Array.isArray(it.transform))
    .map((it) => {
      const tr = it.transform!;
      const fontSize = Math.max(
        Math.abs(tr[0] ?? 12),
        Math.abs(tr[3] ?? 12),
        it.height ?? 12
      );
      return {
        str: it.str!,
        x: tr[4] ?? 0,
        y: tr[5] ?? 0,
        fontSize,
      };
    });

  // Sort top-to-bottom (higher Y first in PDF coordinates), then left-to-right
  raw.sort((a, b) => b.y - a.y || a.x - b.x);

  const lines: { y: number; items: typeof raw; maxFontSize: number }[] = [];
  for (const item of raw) {
    const existing = lines.find((l) => Math.abs(l.y - item.y) <= 4);
    if (existing) {
      existing.items.push(item);
      existing.maxFontSize = Math.max(existing.maxFontSize, item.fontSize);
    } else {
      lines.push({ y: item.y, items: [item], maxFontSize: item.fontSize });
    }
  }

  return lines.map((line) => {
    line.items.sort((a, b) => a.x - b.x);
    let text = "";
    let prevEnd = -Infinity;
    for (const it of line.items) {
      if (text && it.x - prevEnd > 3) text += " ";
      text += it.str;
      prevEnd = it.x + it.str.length * (it.fontSize * 0.45);
    }
    return {
      y: line.y,
      text: text.trim(),
      maxFontSize: line.maxFontSize,
    };
  });
}

export async function pdfToWord(
  file: File,
  options: { mode?: "text" | "visual" } = {},
  onProgress?: (current: number, total: number) => void
): Promise<{
  blob: Blob;
  filename: string;
  pageCount: number;
  extractedChars: number;
}> {
  const mode = options.mode ?? "text";
  const baseName = file.name.replace(/\.pdf$/i, "");
  const pdfDoc = await loadPdfJsDocument(file);
  const numPages = pdfDoc.numPages;

  const children: Paragraph[] = [];
  let extractedChars = 0;

  for (let i = 1; i <= numPages; i++) {
    onProgress?.(i, numPages);
    const page = await pdfDoc.getPage(i);

    if (mode === "text") {
      const content = await page.getTextContent();
      const lines = extractLinesFromTextItems(
        content.items as Array<{ str?: string; transform?: number[]; height?: number }>
      );

      if (lines.length > 0) {
        for (const line of lines) {
          extractedChars += line.text.length;
          if (line.maxFontSize >= 18) {
            children.push(
              new Paragraph({
                heading: HeadingLevel.HEADING_1,
                children: [new TextRun({ text: line.text, bold: true })],
                spacing: { before: 200, after: 120 },
              })
            );
          } else if (line.maxFontSize >= 14) {
            children.push(
              new Paragraph({
                heading: HeadingLevel.HEADING_2,
                children: [new TextRun({ text: line.text, bold: true })],
                spacing: { before: 160, after: 80 },
              })
            );
          } else {
            children.push(
              new Paragraph({
                children: [new TextRun({ text: line.text, size: 22 })],
                spacing: { after: 100 },
              })
            );
          }
        }
      } else {
        // Fallback for scanned pages with no selectable text: embed page snapshot
        const imgPara = await renderPdfPageAsDocxParagraph(page);
        children.push(imgPara);
      }
    } else {
      const imgPara = await renderPdfPageAsDocxParagraph(page);
      children.push(imgPara);
    }

    if (i < numPages) {
      children.push(new Paragraph({ children: [new PageBreak()] }));
    }
  }

  const doc = new Document({
    sections: [{ children }],
  });

  const blob = await Packer.toBlob(doc);
  return {
    blob,
    filename: `${baseName}.docx`,
    pageCount: numPages,
    extractedChars,
  };
}

async function renderPdfPageAsDocxParagraph(
  page: Awaited<ReturnType<Awaited<ReturnType<typeof loadPdfJsDocument>>["getPage"]>>
): Promise<Paragraph> {
  const viewport = page.getViewport({ scale: 1.5 });
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.floor(viewport.width));
  canvas.height = Math.max(1, Math.floor(viewport.height));
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D context unavailable.");
  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  await page.render({ canvasContext: ctx, viewport, canvas }).promise;
  const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/png"));
  if (!blob) throw new Error("Failed to render PDF page image.");
  const buf = new Uint8Array(await blob.arrayBuffer());

  const maxDocWidth = 580;
  const ratio = canvas.height / canvas.width;
  const w = Math.min(maxDocWidth, canvas.width);
  const h = Math.round(w * ratio);

  canvas.width = 0;
  canvas.height = 0;

  return new Paragraph({
    children: [
      new ImageRun({
        data: buf,
        transformation: { width: w, height: h },
        type: "png",
      }),
    ],
  });
}

// ============================================================================
// 4. PDF to PowerPoint (.pptx)
// ============================================================================
export async function pdfToPowerPoint(
  file: File,
  onProgress?: (current: number, total: number) => void
): Promise<{
  blob: Blob;
  filename: string;
  slideCount: number;
}> {
  const baseName = file.name.replace(/\.pdf$/i, "");
  const pdfDoc = await loadPdfJsDocument(file);
  const numPages = pdfDoc.numPages;

  const pptx = new PptxGenJS();
  pptx.title = baseName;

  for (let i = 1; i <= numPages; i++) {
    onProgress?.(i, numPages);
    const page = await pdfDoc.getPage(i);
    const baseVp = page.getViewport({ scale: 1 });
    const renderVp = page.getViewport({ scale: 2 });

    if (i === 1) {
      const slideW = 10;
      const slideH = Number(((baseVp.height / baseVp.width) * slideW).toFixed(2));
      pptx.defineLayout({ name: "PDF_CUSTOM", width: slideW, height: slideH });
      pptx.layout = "PDF_CUSTOM";
    }

    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.floor(renderVp.width));
    canvas.height = Math.max(1, Math.floor(renderVp.height));
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas 2D context unavailable.");
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    await page.render({ canvasContext: ctx, viewport: renderVp, canvas }).promise;
    const dataUrl = canvas.toDataURL("image/jpeg", 0.9);

    canvas.width = 0;
    canvas.height = 0;

    const slide = pptx.addSlide();
    const slideW = 10;
    const slideH = Number(((baseVp.height / baseVp.width) * slideW).toFixed(2));
    slide.addImage({
      data: dataUrl,
      x: 0,
      y: 0,
      w: slideW,
      h: slideH,
    });

    // Add extracted text as speaker notes
    const content = await page.getTextContent();
    const notesText = (content.items as Array<{ str?: string }>)
      .map((it) => it.str ?? "")
      .join(" ")
      .trim();
    if (notesText) {
      slide.addNotes(notesText);
    }
  }

  const out = await pptx.write({ outputType: "blob" });
  const blob = out instanceof Blob ? out : new Blob([out as ArrayBuffer]);
  return {
    blob,
    filename: `${baseName}.pptx`,
    slideCount: numPages,
  };
}

// ============================================================================
// 5. PDF to Excel (.xlsx)
// ============================================================================
export async function pdfToExcel(
  file: File,
  onProgress?: (current: number, total: number) => void
): Promise<{
  blob: Blob;
  filename: string;
  pageCount: number;
  rowCount: number;
}> {
  const baseName = file.name.replace(/\.pdf$/i, "");
  const pdfDoc = await loadPdfJsDocument(file);
  const numPages = pdfDoc.numPages;

  const wb = XLSX.utils.book_new();
  let totalRows = 0;

  for (let i = 1; i <= numPages; i++) {
    onProgress?.(i, numPages);
    const page = await pdfDoc.getPage(i);
    const content = await page.getTextContent();

    const items = (
      content.items as Array<{ str?: string; transform?: number[]; width?: number }>
    )
      .filter((it) => typeof it.str === "string" && it.str.trim().length > 0 && Array.isArray(it.transform))
      .map((it) => ({
        str: it.str!.trim(),
        x: it.transform![4] ?? 0,
        y: it.transform![5] ?? 0,
        w: it.width ?? it.str!.length * 5,
      }));

    items.sort((a, b) => b.y - a.y || a.x - b.x);

    const rows: Array<typeof items> = [];
    for (const item of items) {
      const row = rows.find((r) => Math.abs(r[0].y - item.y) <= 4);
      if (row) {
        row.push(item);
      } else {
        rows.push([item]);
      }
    }

    const aoa: string[][] = rows.map((row) => {
      row.sort((a, b) => a.x - b.x);
      const cells: string[] = [];
      let currentCell = "";
      let prevEnd = -Infinity;

      for (const item of row) {
        if (!currentCell) {
          currentCell = item.str;
          prevEnd = item.x + item.w;
        } else if (item.x - prevEnd > 14) {
          cells.push(currentCell);
          currentCell = item.str;
          prevEnd = item.x + item.w;
        } else {
          currentCell += ` ${item.str}`;
          prevEnd = item.x + item.w;
        }
      }
      if (currentCell) cells.push(currentCell);
      return cells;
    });

    totalRows += aoa.length;
    const sheetData = aoa.length > 0 ? aoa : [["(No selectable text found on this page)"]];
    const ws = XLSX.utils.aoa_to_sheet(sheetData);
    XLSX.utils.book_append_sheet(wb, ws, `Page ${i}`);
  }

  const outBytes = XLSX.write(wb, { bookType: "xlsx", type: "array" }) as ArrayBuffer;
  const blob = new Blob([outBytes], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });

  return {
    blob,
    filename: `${baseName}.xlsx`,
    pageCount: numPages,
    rowCount: totalRows,
  };
}

// ============================================================================
// 6. Word (.docx) to PDF
// ============================================================================
export async function wordToPdf(
  file: File,
  onProgress?: (stage: string) => void
): Promise<Uint8Array> {
  onProgress?.("Reading Word document...");
  const buf = await file.arrayBuffer();
  const result = await mammoth.convertToHtml({ arrayBuffer: buf });
  const html = result.value || "";

  onProgress?.("Laying out PDF pages...");
  const parser = new DOMParser();
  const parsed = parser.parseFromString(`<div>${html}</div>`, "text/html");
  const root = parsed.body.firstElementChild ?? parsed.body;

  const pdf = await PDFDocument.create();
  pdf.setCreator("PaperlyLabs Word to PDF");
  const regular = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const italic = await pdf.embedFont(StandardFonts.HelveticaOblique);

  const pageWidth = 595.28; // A4
  const pageHeight = 841.89;
  const margin = 52;
  const contentWidth = pageWidth - margin * 2;

  let page = pdf.addPage([pageWidth, pageHeight]);
  let y = pageHeight - margin;

  const ensureSpace = (needed: number) => {
    if (y - needed < margin) {
      page = pdf.addPage([pageWidth, pageHeight]);
      y = pageHeight - margin;
    }
  };

  const drawTextBlock = (
    text: string,
    opts: {
      font?: PDFFont;
      size?: number;
      lineHeight?: number;
      indent?: number;
      spaceAfter?: number;
      color?: ReturnType<typeof rgb>;
    } = {}
  ) => {
    const f = opts.font ?? regular;
    const size = opts.size ?? 11;
    const lh = opts.lineHeight ?? size * 1.45;
    const indent = opts.indent ?? 0;
    const color = opts.color ?? rgb(0.06, 0.09, 0.16);
    const lines = wrapText(text, f, size, contentWidth - indent);
    for (const line of lines) {
      ensureSpace(lh);
      page.drawText(line, { x: margin + indent, y: y - size, size, font: f, color });
      y -= lh;
    }
    if (lines.length > 0 && opts.spaceAfter) {
      y -= opts.spaceAfter;
    }
  };

  const processNode = async (el: Element) => {
    const tag = el.tagName.toLowerCase();

    if (tag === "h1") {
      y -= 6;
      drawTextBlock(el.textContent ?? "", { font: bold, size: 20, spaceAfter: 8 });
      return;
    }
    if (tag === "h2") {
      y -= 4;
      drawTextBlock(el.textContent ?? "", { font: bold, size: 15, spaceAfter: 6 });
      return;
    }
    if (tag === "h3" || tag === "h4") {
      y -= 3;
      drawTextBlock(el.textContent ?? "", { font: bold, size: 12.5, spaceAfter: 4 });
      return;
    }
    if (tag === "p") {
      // Check for embedded images inside <p>
      const imgs = Array.from(el.querySelectorAll("img"));
      const txt = (el.textContent ?? "").trim();
      if (txt) {
        const hasOnlyBold =
          el.children.length === 1 &&
          (el.children[0].tagName.toLowerCase() === "strong" ||
            el.children[0].tagName.toLowerCase() === "b") &&
          el.children[0].textContent === el.textContent;
        const hasOnlyItalic =
          el.children.length === 1 &&
          (el.children[0].tagName.toLowerCase() === "em" ||
            el.children[0].tagName.toLowerCase() === "i") &&
          el.children[0].textContent === el.textContent;
        drawTextBlock(txt, {
          font: hasOnlyBold ? bold : hasOnlyItalic ? italic : regular,
          size: 11,
          spaceAfter: 6,
        });
      }
      for (const imgEl of imgs) {
        await drawEmbeddedImg(imgEl.getAttribute("src") ?? "");
      }
      return;
    }
    if (tag === "ul" || tag === "ol") {
      const items = Array.from(el.children).filter(
        (c) => c.tagName.toLowerCase() === "li"
      );
      items.forEach((li, idx) => {
        const prefix = tag === "ol" ? `${idx + 1}. ` : "* ";
        drawTextBlock(`${prefix}${li.textContent ?? ""}`, {
          indent: 14,
          size: 11,
          spaceAfter: 3,
        });
      });
      y -= 4;
      return;
    }
    if (tag === "table") {
      const trs = Array.from(el.querySelectorAll("tr"));
      for (let rIdx = 0; rIdx < trs.length; rIdx++) {
        const cells = Array.from(trs[rIdx].querySelectorAll("th,td"));
        if (cells.length === 0) continue;
        const colW = contentWidth / cells.length;
        const isHeader = rIdx === 0 && trs[rIdx].querySelector("th") !== null;
        const cellFont = isHeader ? bold : regular;
        const fontSize = 9.5;
        const rowLines = cells.map((c) =>
          wrapText(c.textContent ?? "", cellFont, fontSize, colW - 8)
        );
        const maxLines = Math.max(1, ...rowLines.map((l) => l.length));
        const rowH = maxLines * 13 + 8;
        ensureSpace(rowH);

        if (isHeader) {
          page.drawRectangle({
            x: margin,
            y: y - rowH,
            width: contentWidth,
            height: rowH,
            color: rgb(0.95, 0.96, 0.98),
          });
        }

        cells.forEach((_, cIdx) => {
          const cx = margin + cIdx * colW;
          page.drawRectangle({
            x: cx,
            y: y - rowH,
            width: colW,
            height: rowH,
            borderColor: rgb(0.82, 0.85, 0.9),
            borderWidth: 0.6,
          });
          rowLines[cIdx].forEach((line, lIdx) => {
            page.drawText(line, {
              x: cx + 4,
              y: y - 13 - lIdx * 13,
              size: fontSize,
              font: cellFont,
              color: rgb(0.06, 0.09, 0.16),
            });
          });
        });
        y -= rowH;
      }
      y -= 8;
      return;
    }
    if (tag === "img") {
      await drawEmbeddedImg(el.getAttribute("src") ?? "");
      return;
    }

    for (const child of Array.from(el.children)) {
      await processNode(child);
    }
  };

  const drawEmbeddedImg = async (src: string) => {
    if (!src.startsWith("data:image/")) return;
    try {
      const [header, b64] = src.split(",");
      if (!b64) return;
      const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
      const embedded = header.includes("png")
        ? await pdf.embedPng(bytes)
        : await pdf.embedJpg(bytes);
      const scale = Math.min(1, contentWidth / embedded.width, 320 / embedded.height);
      const w = embedded.width * scale;
      const h = embedded.height * scale;
      ensureSpace(h + 8);
      page.drawImage(embedded, { x: margin, y: y - h, width: w, height: h });
      y -= h + 10;
    } catch {
      // Skip unsupported image formats gracefully
    }
  };

  for (const child of Array.from(root.children)) {
    await processNode(child);
  }

  return pdf.save({ useObjectStreams: true });
}

// ============================================================================
// 7. Excel (.xlsx / .xls / .csv) to PDF
// ============================================================================
export async function excelToPdf(
  file: File,
  options: { orientation?: "portrait" | "landscape" } = {}
): Promise<{ bytes: Uint8Array; sheetCount: number }> {
  const orientation = options.orientation ?? "landscape";
  const buf = await file.arrayBuffer();
  const wb = XLSX.read(buf, { type: "array" });

  const pdf = await PDFDocument.create();
  pdf.setCreator("PaperlyLabs Excel to PDF");
  const regular = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);

  const pageWidth = orientation === "landscape" ? 841.89 : 595.28;
  const pageHeight = orientation === "landscape" ? 595.28 : 841.89;
  const margin = 36;
  const contentWidth = pageWidth - margin * 2;

  for (const sheetName of wb.SheetNames) {
    const ws = wb.Sheets[sheetName];
    const rows = XLSX.utils.sheet_to_json<unknown[]>(ws, {
      header: 1,
      defval: "",
    });

    const cleanRows = rows
      .map((r) => (Array.isArray(r) ? r.map((c) => String(c ?? "")) : []))
      .filter((r) => r.some((c) => c.trim() !== ""));

    const numCols = Math.max(1, ...cleanRows.map((r) => r.length));
    const colMaxLen = Array.from({ length: numCols }, (_, cIdx) => {
      let maxL = 6;
      for (const row of cleanRows.slice(0, 100)) {
        maxL = Math.max(maxL, (row[cIdx] ?? "").length);
      }
      return Math.min(maxL, 36);
    });
    const totalWeight = colMaxLen.reduce((a, b) => a + b, 0) || numCols;
    const colWidths = colMaxLen.map((w) => (w / totalWeight) * contentWidth);

    let page = pdf.addPage([pageWidth, pageHeight]);
    let y = pageHeight - margin;

    const drawSheetHeader = () => {
      page.drawText(sanitizeWinAnsi(sheetName), {
        x: margin,
        y: y - 14,
        size: 13,
        font: bold,
        color: rgb(0.06, 0.09, 0.16),
      });
      y -= 24;
    };

    drawSheetHeader();

    if (cleanRows.length === 0) {
      page.drawText("(Empty sheet)", {
        x: margin,
        y: y - 12,
        size: 10,
        font: regular,
        color: rgb(0.4, 0.45, 0.55),
      });
      continue;
    }

    const fontSize = Math.max(7, Math.min(9.5, 11 - Math.floor(numCols / 4)));
    const lineH = fontSize + 3.5;

    for (let rIdx = 0; rIdx < cleanRows.length; rIdx++) {
      const row = cleanRows[rIdx];
      const isHeader = rIdx === 0;
      const cellFont = isHeader ? bold : regular;
      const wrappedCells = Array.from({ length: numCols }, (_, cIdx) =>
        wrapText(row[cIdx] ?? "", cellFont, fontSize, Math.max(16, colWidths[cIdx] - 6))
      );
      const maxLines = Math.max(1, ...wrappedCells.map((l) => l.length));
      const rowH = maxLines * lineH + 6;

      if (y - rowH < margin) {
        page = pdf.addPage([pageWidth, pageHeight]);
        y = pageHeight - margin;
        drawSheetHeader();
      }

      if (isHeader) {
        page.drawRectangle({
          x: margin,
          y: y - rowH,
          width: contentWidth,
          height: rowH,
          color: rgb(0.93, 0.95, 0.97),
        });
      } else if (rIdx % 2 === 1) {
        page.drawRectangle({
          x: margin,
          y: y - rowH,
          width: contentWidth,
          height: rowH,
          color: rgb(0.985, 0.99, 0.995),
        });
      }

      let x = margin;
      for (let cIdx = 0; cIdx < numCols; cIdx++) {
        const w = colWidths[cIdx];
        page.drawRectangle({
          x,
          y: y - rowH,
          width: w,
          height: rowH,
          borderColor: rgb(0.84, 0.87, 0.91),
          borderWidth: 0.5,
        });
        wrappedCells[cIdx].forEach((line, lIdx) => {
          page.drawText(line, {
            x: x + 3,
            y: y - fontSize - 3 - lIdx * lineH,
            size: fontSize,
            font: cellFont,
            color: rgb(0.06, 0.09, 0.16),
          });
        });
        x += w;
      }
      y -= rowH;
    }
  }

  const bytes = await pdf.save({ useObjectStreams: true });
  return { bytes, sheetCount: wb.SheetNames.length };
}

// ============================================================================
// 8. PowerPoint (.pptx) to PDF
// ============================================================================
export async function powerpointToPdf(
  file: File,
  onProgress?: (current: number, total: number) => void
): Promise<{ bytes: Uint8Array; slideCount: number }> {
  const buf = await file.arrayBuffer();
  const zip = await JSZip.loadAsync(buf);

  const parser = new DOMParser();

  // Determine slide size in points (1 pt = 12700 EMU)
  let slideW = 720;
  let slideH = 405;
  const presXmlStr = await zip.file("ppt/presentation.xml")?.async("string");
  if (presXmlStr) {
    const presDoc = parser.parseFromString(presXmlStr, "application/xml");
    const sldSz = presDoc.getElementsByTagName("p:sldSz")[0];
    if (sldSz) {
      const cx = parseInt(sldSz.getAttribute("cx") ?? "0", 10);
      const cy = parseInt(sldSz.getAttribute("cy") ?? "0", 10);
      if (cx > 0 && cy > 0) {
        slideW = cx / 12700;
        slideH = cy / 12700;
      }
    }
  }

  const slideFiles = Object.keys(zip.files)
    .filter((name) => /^ppt\/slides\/slide\d+\.xml$/i.test(name))
    .sort((a, b) => {
      const na = parseInt(a.match(/\d+/)?.[0] ?? "0", 10);
      const nb = parseInt(b.match(/\d+/)?.[0] ?? "0", 10);
      return na - nb;
    });

  if (slideFiles.length === 0) {
    throw new Error("No slides found. Please upload a valid .pptx file.");
  }

  const pdf = await PDFDocument.create();
  pdf.setCreator("PaperlyLabs PowerPoint to PDF");
  const regular = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);

  for (let i = 0; i < slideFiles.length; i++) {
    onProgress?.(i + 1, slideFiles.length);
    const slidePath = slideFiles[i];
    const slideXmlStr = await zip.file(slidePath)!.async("string");
    const slideDoc = parser.parseFromString(slideXmlStr, "application/xml");

    const page = pdf.addPage([slideW, slideH]);

    // Load relationships for embedded images
    const relsPath = slidePath.replace(
      /ppt\/slides\/(slide\d+\.xml)/i,
      "ppt/slides/_rels/$1.rels"
    );
    const relMap = new Map<string, string>();
    const relsStr = await zip.file(relsPath)?.async("string");
    if (relsStr) {
      const relsDoc = parser.parseFromString(relsStr, "application/xml");
      for (const rel of Array.from(relsDoc.getElementsByTagName("Relationship"))) {
        const id = rel.getAttribute("Id");
        const target = rel.getAttribute("Target");
        if (id && target) {
          const normalized = target.startsWith("../")
            ? `ppt/${target.slice(3)}`
            : `ppt/slides/${target}`;
          relMap.set(id, normalized);
        }
      }
    }

    // Background color if present
    const bgEl = slideDoc.getElementsByTagName("p:bg")[0];
    const bgSrgb = bgEl?.getElementsByTagName("a:srgbClr")[0]?.getAttribute("val");
    if (bgSrgb && /^[0-9A-Fa-f]{6}$/.test(bgSrgb)) {
      const r = parseInt(bgSrgb.slice(0, 2), 16) / 255;
      const g = parseInt(bgSrgb.slice(2, 4), 16) / 255;
      const b = parseInt(bgSrgb.slice(4, 6), 16) / 255;
      page.drawRectangle({ x: 0, y: 0, width: slideW, height: slideH, color: rgb(r, g, b) });
    }

    // Draw pictures (<p:pic>)
    const pics = Array.from(slideDoc.getElementsByTagName("p:pic"));
    for (const pic of pics) {
      const blip = pic.getElementsByTagName("a:blip")[0];
      const rId = blip?.getAttribute("r:embed");
      const mediaPath = rId ? relMap.get(rId) : undefined;
      if (!mediaPath) continue;
      const mediaFile = zip.file(mediaPath);
      if (!mediaFile) continue;

      const xfrm = pic.getElementsByTagName("a:xfrm")[0];
      const off = xfrm?.getElementsByTagName("a:off")[0];
      const ext = xfrm?.getElementsByTagName("a:ext")[0];
      const x = parseInt(off?.getAttribute("x") ?? "0", 10) / 12700;
      const yTop = parseInt(off?.getAttribute("y") ?? "0", 10) / 12700;
      const w = parseInt(ext?.getAttribute("cx") ?? "0", 10) / 12700;
      const h = parseInt(ext?.getAttribute("cy") ?? "0", 10) / 12700;
      if (w <= 0 || h <= 0) continue;

      try {
        const bytes = await mediaFile.async("uint8array");
        const lower = mediaPath.toLowerCase();
        const img = lower.endsWith(".png")
          ? await pdf.embedPng(bytes)
          : lower.endsWith(".jpg") || lower.endsWith(".jpeg")
            ? await pdf.embedJpg(bytes)
            : null;
        if (img) {
          page.drawImage(img, {
            x,
            y: slideH - yTop - h,
            width: w,
            height: h,
          });
        }
      } catch {
        // Ignore unsupported image codecs
      }
    }

    // Draw text shapes (<p:sp>)
    const shapes = Array.from(slideDoc.getElementsByTagName("p:sp"));
    for (const sp of shapes) {
      const xfrm = sp.getElementsByTagName("a:xfrm")[0];
      const off = xfrm?.getElementsByTagName("a:off")[0];
      const ext = xfrm?.getElementsByTagName("a:ext")[0];
      const x = (parseInt(off?.getAttribute("x") ?? "0", 10) / 12700) || 40;
      const yTop = (parseInt(off?.getAttribute("y") ?? "0", 10) / 12700) || 40;
      const w = (parseInt(ext?.getAttribute("cx") ?? "0", 10) / 12700) || slideW - 80;

      const paras = Array.from(sp.getElementsByTagName("a:p"));
      let curY = slideH - yTop;

      for (const p of paras) {
        const runs = Array.from(p.getElementsByTagName("a:r"));
        const text = runs
          .map((r) => r.getElementsByTagName("a:t")[0]?.textContent ?? "")
          .join("")
          .trim();
        if (!text) {
          curY -= 12;
          continue;
        }

        const rPr = runs[0]?.getElementsByTagName("a:rPr")[0];
        const szAttr = parseInt(rPr?.getAttribute("sz") ?? "1800", 10);
        const fontSize = Math.max(8, Math.min(48, szAttr / 100));
        const isBold = rPr?.getAttribute("b") === "1";
        const srgb = rPr?.getElementsByTagName("a:srgbClr")[0]?.getAttribute("val");
        let color = rgb(0.06, 0.09, 0.16);
        if (srgb && /^[0-9A-Fa-f]{6}$/.test(srgb)) {
          color = rgb(
            parseInt(srgb.slice(0, 2), 16) / 255,
            parseInt(srgb.slice(2, 4), 16) / 255,
            parseInt(srgb.slice(4, 6), 16) / 255
          );
        }

        const f = isBold ? bold : regular;
        const lines = wrapText(text, f, fontSize, Math.max(40, w - 8));
        for (const line of lines) {
          if (curY - fontSize < 8) break;
          page.drawText(line, {
            x: Math.max(8, x),
            y: curY - fontSize,
            size: fontSize,
            font: f,
            color,
          });
          curY -= fontSize * 1.3;
        }
        curY -= 4;
      }
    }
  }

  const bytes = await pdf.save({ useObjectStreams: true });
  return { bytes, slideCount: slideFiles.length };
}
