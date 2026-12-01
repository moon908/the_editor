import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Compress PDF Online Free — Reduce PDF File Size",
  description:
    "Reduce PDF file size while preserving sharp typography and quality. Choose extreme, recommended, or lossless compression in your browser.",
  alternates: { canonical: "/compress" },
  openGraph: {
    title: "Compress PDF Online Free | PaperlyLabs",
    description:
      "Reduce PDF file size up to 85% directly in your browser with zero uploads.",
    url: "/compress",
  },
};

export default function CompressLayout({ children }: { children: React.ReactNode }) {
  return children;
}
