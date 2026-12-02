import type { Metadata } from "next";
import { PDF_TOOLS } from "@/lib/pdf-tools-catalog";

const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "") ||
  "https://paperlylabs.com";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const tool = PDF_TOOLS.find((t) => t.href === `/tools/${slug}`);

  if (!tool) {
    return {
      title: "Online PDF & Image Tool — Paperly Labs",
      description: "Free browser-native PDF and image tool by Paperly Labs. Zero uploads.",
    };
  }

  const title = `Free Online ${tool.title} — No Upload & Private`;
  const description = `${tool.description} 100% free, no upload, local browser processing by Paperly Labs.`;

  return {
    title,
    description,
    keywords: [
      `free online ${tool.title.toLowerCase()}`,
      `${tool.title.toLowerCase()} no upload`,
      `${tool.title.toLowerCase()} in browser`,
      tool.title,
      tool.category,
      "Paperly",
      "Paperly Labs",
    ],
    alternates: {
      canonical: tool.href,
    },
    openGraph: {
      title: `${title} | Paperly Labs`,
      description,
      url: `${SITE_URL}${tool.href}`,
      type: "website",
    },
    twitter: {
      card: "summary_large_image",
      title: `${title} | Paperly Labs`,
      description,
    },
  };
}

export default async function ToolSlugLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const tool = PDF_TOOLS.find((t) => t.href === `/tools/${slug}`);

  const jsonLd = tool
    ? {
        "@context": "https://schema.org",
        "@type": "SoftwareApplication",
        name: `${tool.title} — Paperly Labs`,
        description: tool.description,
        url: `${SITE_URL}${tool.href}`,
        applicationCategory: "UtilitiesApplication",
        operatingSystem: "Any (Web Browser)",
        browserRequirements: "Requires JavaScript and HTML5 Canvas / WebAssembly",
        offers: {
          "@type": "Offer",
          price: "0",
          priceCurrency: "USD",
        },
        featureList: [
          "100% Client-Side Browser Processing",
          "Zero File Storage or Server Uploads",
          tool.footerMeta,
        ],
      }
    : null;

  return (
    <>
      {jsonLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
      )}
      {children}
    </>
  );
}
