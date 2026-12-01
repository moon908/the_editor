import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Split PDF Online Free — Extract Pages & Ranges",
  description:
    "Split PDF documents by page ranges, fixed page counts, or extract every page into separate PDFs directly in your browser.",
  alternates: { canonical: "/split" },
  openGraph: {
    title: "Split PDF Online Free | PaperlyLabs",
    description:
      "Separate one page or a whole set of pages into independent PDF files in your browser.",
    url: "/split",
  },
};

export default function SplitLayout({ children }: { children: React.ReactNode }) {
  return children;
}
