import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Merge PDF Files Online Free — Combine PDFs Instantly",
  description:
    "Combine multiple PDF files in the exact order you want directly in your browser. 100% free, private, zero file uploads.",
  alternates: { canonical: "/merge" },
  openGraph: {
    title: "Merge PDF Files Online Free | PaperlyLabs",
    description:
      "Combine multiple PDF files in the exact order you want directly in your browser.",
    url: "/merge",
  },
};

export default function MergeLayout({ children }: { children: React.ReactNode }) {
  return children;
}
