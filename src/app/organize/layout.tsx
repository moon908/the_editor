import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Organize, Rotate & Delete PDF Pages Online Free",
  description:
    "Reorder, rotate (90°/180°/270°), and delete PDF pages with an interactive visual thumbnail studio directly in your browser.",
  alternates: { canonical: "/organize" },
  openGraph: {
    title: "Organize, Rotate & Delete PDF Pages | PaperlyLabs",
    description:
      "Sort, rotate, and remove PDF pages visually in your browser with zero uploads.",
    url: "/organize",
  },
};

export default function OrganizeLayout({ children }: { children: React.ReactNode }) {
  return children;
}
