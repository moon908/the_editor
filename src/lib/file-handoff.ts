/**
 * Lightweight in-memory handoff store for passing File[] between
 * the Homepage Smart Dropzone / Tool Chaining and target Studio pages
 * during Next.js client-side navigation.
 */

let pendingFiles: File[] = [];

export function setHandoffFiles(files: File[]): void {
  pendingFiles = files;
}

export function consumeHandoffFiles(): File[] {
  const files = pendingFiles;
  pendingFiles = [];
  return files;
}

export type DetectedFileKind = "pdf" | "image" | "word" | "excel" | "powerpoint" | "other";

export function detectFileKind(file: File): DetectedFileKind {
  const name = file.name.toLowerCase();
  const type = file.type.toLowerCase();

  if (type === "application/pdf" || name.endsWith(".pdf")) return "pdf";
  if (
    type.startsWith("image/") ||
    /\.(jpe?g|png|webp|gif|bmp|avif)$/i.test(name)
  ) {
    return "image";
  }
  if (/\.(docx?|rtf)$/i.test(name) || type.includes("word")) return "word";
  if (/\.(xlsx?|csv)$/i.test(name) || type.includes("sheet") || type.includes("excel")) {
    return "excel";
  }
  if (/\.(pptx?)$/i.test(name) || type.includes("presentation")) return "powerpoint";
  return "other";
}

export interface SmartToolSuggestion {
  label: string;
  href: string;
  icon: string;
  accent: string;
}

export function getSmartSuggestions(kind: DetectedFileKind): SmartToolSuggestion[] {
  switch (kind) {
    case "image":
      return [
        { label: "Remove Background", href: "/tools/background-remover", icon: "content_cut", accent: "#007AFF" },
        { label: "Passport & ID Photo", href: "/tools/passport-photo", icon: "badge", accent: "#007AFF" },
        { label: "Enhance 2x", href: "/tools/image-enhancer", icon: "auto_fix_high", accent: "#5856D6" },
        { label: "Scan & Doc Fix", href: "/tools/scan-enhancer", icon: "document_scanner", accent: "#007AFF" },
        { label: "Compress & Convert", href: "/tools/image-compressor", icon: "photo_size_select_large", accent: "#10B981" },
        { label: "Convert to PDF", href: "/tools/jpg-to-pdf", icon: "picture_as_pdf", accent: "#D75800" },
      ];
    case "pdf":
      return [
        { label: "OCR PDF (Extract Text)", href: "/tools/ocr-pdf", icon: "text_fields", accent: "#D75800" },
        { label: "Compress PDF", href: "/compress", icon: "compress", accent: "#10B981" },
        { label: "Merge PDF", href: "/merge", icon: "call_merge", accent: "#E5322D" },
        { label: "Split PDF", href: "/split", icon: "call_split", accent: "#6366F1" },
        { label: "Sign PDF", href: "/tools/sign-pdf", icon: "draw", accent: "#5856D6" },
        { label: "Fill PDF Forms", href: "/tools/fill-pdf", icon: "assignment", accent: "#007AFF" },
        { label: "Redact PDF", href: "/tools/redact-pdf", icon: "ink_eraser", accent: "#E5322D" },
        { label: "Crop PDF", href: "/tools/crop-pdf", icon: "crop", accent: "#5856D6" },
        { label: "Page Numbers", href: "/tools/page-numbers", icon: "format_list_numbered", accent: "#007AFF" },
        { label: "PDF to Word", href: "/tools/pdf-to-word", icon: "description", accent: "#007AFF" },
      ];
    case "word":
      return [
        { label: "Word to PDF", href: "/tools/word-to-pdf", icon: "article", accent: "#007AFF" },
      ];
    case "excel":
      return [
        { label: "Excel to PDF", href: "/tools/excel-to-pdf", icon: "grid_on", accent: "#10B981" },
      ];
    case "powerpoint":
      return [
        { label: "PowerPoint to PDF", href: "/tools/powerpoint-to-pdf", icon: "present_to_all", accent: "#D75800" },
      ];
    default:
      return [
        { label: "Image Enhancer", href: "/tools/image-enhancer", icon: "auto_fix_high", accent: "#5856D6" },
        { label: "Merge PDF", href: "/merge", icon: "call_merge", accent: "#E5322D" },
      ];
  }
}
