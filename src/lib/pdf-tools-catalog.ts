export type ToolCategory = "organize" | "optimize" | "convert" | "security";

export interface PdfToolItem {
  id: string;
  title: string;
  description: string;
  category: ToolCategory;
  href: string;
  icon: string;
  iconBg: string;
  iconText: string;
  hoverText: string;
  badge?: {
    label: string;
    bg: string;
    text: string;
  };
  footerMeta: string;
  isClientReady: boolean;
}

export const PDF_TOOLS: PdfToolItem[] = [
  {
    id: "merge-pdf",
    title: "Merge PDF",
    description:
      "Combine PDFs in the order you want with the easiest PDF merger available.",
    category: "organize",
    href: "/merge",
    icon: "call_merge",
    iconBg: "bg-red-50",
    iconText: "text-tool-merge",
    hoverText: "group-hover:text-tool-merge",
    badge: { label: "POPULAR", bg: "bg-red-50", text: "text-tool-merge" },
    footerMeta: "Free • Multi-file",
    isClientReady: true,
  },
  {
    id: "split-pdf",
    title: "Split PDF",
    description:
      "Separate one page or a whole set for easy conversion into independent PDF files.",
    category: "organize",
    href: "/split",
    icon: "call_split",
    iconBg: "bg-indigo-50",
    iconText: "text-tool-split",
    hoverText: "group-hover:text-tool-split",
    footerMeta: "Ranges & Pages",
    isClientReady: true,
  },
  {
    id: "compress-pdf",
    title: "Compress PDF",
    description:
      "Reduce file size while optimizing for maximal PDF quality.",
    category: "optimize",
    href: "/compress",
    icon: "compress",
    iconBg: "bg-emerald-50",
    iconText: "text-tool-compress",
    hoverText: "group-hover:text-tool-compress",
    badge: { label: "-85% MAX", bg: "bg-emerald-50", text: "text-tool-compress" },
    footerMeta: "Lossless Quality",
    isClientReady: true,
  },
  {
    id: "organize-pdf",
    title: "Organize PDF",
    description:
      "Sort, add and delete PDF pages. Drag and drop the page thumbnails.",
    category: "organize",
    href: "/organize",
    icon: "grid_view",
    iconBg: "bg-indigo-50",
    iconText: "text-indigo-700",
    hoverText: "group-hover:text-indigo-700",
    badge: { label: "STUDIO", bg: "bg-indigo-50", text: "text-indigo-700" },
    footerMeta: "Interactive Canvas",
    isClientReady: true,
  },
  {
    id: "rotate-pdf",
    title: "Rotate PDF",
    description:
      "Rotate your PDFs the way you need them. Even rotate multiple pages at once!",
    category: "organize",
    href: "/organize",
    icon: "rotate_right",
    iconBg: "bg-blue-50",
    iconText: "text-blue-600",
    hoverText: "group-hover:text-blue-600",
    footerMeta: "90° / 180° / 270°",
    isClientReady: true,
  },
  {
    id: "delete-pages",
    title: "Delete Pages",
    description: "Remove unwanted pages from your PDF document easily.",
    category: "organize",
    href: "/organize",
    icon: "delete_sweep",
    iconBg: "bg-red-50",
    iconText: "text-primary",
    hoverText: "group-hover:text-primary",
    footerMeta: "Visual Selector",
    isClientReady: true,
  },
  {
    id: "jpg-to-pdf",
    title: "JPG to PDF",
    description: "Convert JPG, PNG, and WebP images to a crisp multi-page PDF.",
    category: "convert",
    href: "/tools/jpg-to-pdf",
    icon: "picture_as_pdf",
    iconBg: "bg-amber-50",
    iconText: "text-amber-600",
    hoverText: "group-hover:text-amber-600",
    badge: { label: "INSTANT", bg: "bg-amber-50", text: "text-amber-700" },
    footerMeta: "Bulk Convert",
    isClientReady: true,
  },
  {
    id: "sign-pdf",
    title: "Sign PDF",
    description:
      "Sign yourself with a drawn or typed electronic signature securely.",
    category: "security",
    href: "/tools/sign-pdf",
    icon: "draw",
    iconBg: "bg-violet-50",
    iconText: "text-purple-600",
    hoverText: "group-hover:text-purple-600",
    badge: { label: "LEGAL ESIGN", bg: "bg-purple-50", text: "text-purple-700" },
    footerMeta: "eIDAS Ready",
    isClientReady: true,
  },
  {
    id: "watermark",
    title: "Watermark",
    description: "Stamp custom text over your PDF pages in seconds.",
    category: "security",
    href: "/tools/watermark",
    icon: "branding_watermark",
    iconBg: "bg-pink-50",
    iconText: "text-pink-600",
    hoverText: "group-hover:text-pink-600",
    footerMeta: "Custom Opacity",
    isClientReady: true,
  },
  {
    id: "edit-pdf",
    title: "Edit Metadata",
    description:
      "Inspect and update PDF document title, author, subject, and keywords.",
    category: "organize",
    href: "/tools/edit-metadata",
    icon: "edit_document",
    iconBg: "bg-rose-50",
    iconText: "text-rose-600",
    hoverText: "group-hover:text-rose-600",
    badge: { label: "NEW", bg: "bg-rose-50", text: "text-rose-700" },
    footerMeta: "Document Properties",
    isClientReady: true,
  },
  {
    id: "pdf-to-word",
    title: "PDF to Word",
    description:
      "Easily convert your PDF files into easy to edit DOC and DOCX documents with top accuracy.",
    category: "convert",
    href: "/tools/pdf-to-word",
    icon: "description",
    iconBg: "bg-sky-50",
    iconText: "text-sky-600",
    hoverText: "group-hover:text-sky-600",
    badge: { label: "OCR READY", bg: "bg-sky-50", text: "text-sky-700" },
    footerMeta: "DOCX Output",
    isClientReady: true,
  },
  {
    id: "pdf-to-powerpoint",
    title: "PDF to PowerPoint",
    description:
      "Turn your PDF presentations into editable PPT and PPTX slideshows.",
    category: "convert",
    href: "/tools/pdf-to-powerpoint",
    icon: "slideshow",
    iconBg: "bg-orange-50",
    iconText: "text-orange-600",
    hoverText: "group-hover:text-orange-600",
    footerMeta: "1:1 Slides Format",
    isClientReady: true,
  },
  {
    id: "pdf-to-excel",
    title: "PDF to Excel",
    description:
      "Pull data straight from PDFs into Excel spreadsheets in a few short seconds.",
    category: "convert",
    href: "/tools/pdf-to-excel",
    icon: "table_view",
    iconBg: "bg-emerald-50",
    iconText: "text-emerald-700",
    hoverText: "group-hover:text-emerald-700",
    footerMeta: "Tables & Formulas",
    isClientReady: true,
  },
  {
    id: "word-to-pdf",
    title: "Word to PDF",
    description:
      "Make DOC and DOCX files easy to read by converting them to PDF.",
    category: "convert",
    href: "/tools/word-to-pdf",
    icon: "article",
    iconBg: "bg-blue-50",
    iconText: "text-blue-700",
    hoverText: "group-hover:text-blue-700",
    footerMeta: "Precise Formatting",
    isClientReady: true,
  },
  {
    id: "powerpoint-to-pdf",
    title: "PowerPoint to PDF",
    description:
      "Make PPT and PPTX presentations easy to view by converting them to PDF.",
    category: "convert",
    href: "/tools/powerpoint-to-pdf",
    icon: "present_to_all",
    iconBg: "bg-amber-50",
    iconText: "text-tool-convert-word",
    hoverText: "group-hover:text-tool-convert-word",
    footerMeta: "High Fidelity",
    isClientReady: true,
  },
  {
    id: "excel-to-pdf",
    title: "Excel to PDF",
    description:
      "Make EXCEL spreadsheets easy to read by converting them to PDF.",
    category: "convert",
    href: "/tools/excel-to-pdf",
    icon: "grid_on",
    iconBg: "bg-teal-50",
    iconText: "text-teal-700",
    hoverText: "group-hover:text-teal-700",
    footerMeta: "Auto Fit Pages",
    isClientReady: true,
  },
  {
    id: "pdf-to-jpg",
    title: "PDF to JPG",
    description:
      "Extract all images contained in a PDF or convert each page to a JPG image.",
    category: "convert",
    href: "/tools/pdf-to-jpg",
    icon: "image",
    iconBg: "bg-cyan-50",
    iconText: "text-tool-organize",
    hoverText: "group-hover:text-tool-organize",
    footerMeta: "300 DPI Export",
    isClientReady: true,
  },
  {
    id: "protect-pdf",
    title: "Protect PDF",
    description:
      "Encrypt your PDF with a password to prevent unauthorized access.",
    category: "security",
    href: "/tools/protect-pdf",
    icon: "lock",
    iconBg: "bg-slate-100",
    iconText: "text-secondary",
    hoverText: "group-hover:text-secondary",
    badge: { label: "256-BIT AES", bg: "bg-slate-100", text: "text-secondary" },
    footerMeta: "Zero-Knowledge",
    isClientReady: true,
  },
];
