import type { Metadata } from "next";
import { PDF_TOOLS } from "@/lib/pdf-tools-catalog";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const tool = PDF_TOOLS.find((t) => t.href === `/tools/${slug}`);

  if (!tool) {
    return {
      title: "PDF Tool",
      description: "Free browser-native PDF tool by PaperlyLabs.",
    };
  }

  const title = `${tool.title} Online Free — Fast & Private`;
  const description = `${tool.description} 100% free, zero-upload browser processing by PaperlyLabs.`;

  return {
    title,
    description,
    keywords: [
      tool.title,
      `${tool.title} online`,
      `${tool.title} free`,
      `client-side ${tool.title}`,
      "PaperlyLabs",
    ],
    alternates: {
      canonical: tool.href,
    },
    openGraph: {
      title: `${title} | PaperlyLabs`,
      description,
      url: tool.href,
      type: "website",
    },
    twitter: {
      card: "summary_large_image",
      title: `${title} | PaperlyLabs`,
      description,
    },
  };
}

export default function ToolSlugLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
