import type { Metadata } from "next";
import { Suspense } from "react";
import "./globals.css";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { TopLoader } from "@/components/TopLoader";
import { PDF_TOOLS } from "@/lib/pdf-tools-catalog";

const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "") ||
  "https://paperlylabs.com";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "PaperlyLabs — Free Online PDF Editor, Converter & Studio",
    template: "%s | PaperlyLabs",
  },
  description:
    "100% free, private, zero-storage PDF suite. Merge, split, compress, organize, rotate, watermark, sign, protect, and convert PDFs to Word, Excel, PowerPoint, and JPG directly in your browser.",
  keywords: [
    "PDF editor",
    "merge PDF",
    "split PDF",
    "compress PDF",
    "PDF to Word",
    "Word to PDF",
    "PDF to Excel",
    "Excel to PDF",
    "PDF to PowerPoint",
    "PowerPoint to PDF",
    "PDF to JPG",
    "JPG to PDF",
    "protect PDF",
    "sign PDF",
    "watermark PDF",
    "client-side PDF tools",
    "free online PDF tools",
    "PaperlyLabs",
  ],
  authors: [{ name: "PaperlyLabs" }],
  creator: "PaperlyLabs",
  publisher: "PaperlyLabs",
  applicationName: "PaperlyLabs",
  alternates: {
    canonical: "/",
  },
  openGraph: {
    type: "website",
    locale: "en_US",
    url: SITE_URL,
    siteName: "PaperlyLabs",
    title: "PaperlyLabs — Free Online PDF Editor, Converter & Studio",
    description:
      "Merge, split, compress, organize, sign, protect, and convert PDFs to Word, Excel, PowerPoint, and JPG—100% in your browser with zero file uploads.",
  },
  twitter: {
    card: "summary_large_image",
    title: "PaperlyLabs — Free Online PDF Editor & Converter",
    description:
      "18 free, private, zero-upload PDF tools that run directly in your browser.",
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
};

const jsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebSite",
      name: "PaperlyLabs",
      alternateName: ["Paperly Labs", "paperlylabs.com"],
      url: SITE_URL,
    },
    {
      "@type": "WebApplication",
      name: "PaperlyLabs",
      url: SITE_URL,
      applicationCategory: "UtilitiesApplication",
      operatingSystem: "Any",
      browserRequirements: "Requires JavaScript. Works in modern browsers.",
      offers: {
        "@type": "Offer",
        price: "0",
        priceCurrency: "USD",
      },
      description:
        "100% client-side PDF toolkit for merging, splitting, compressing, organizing, signing, protecting, and converting PDFs.",
      featureList: PDF_TOOLS.map((t) => t.title),
    },
    {
      "@type": "ItemList",
      name: "PaperlyLabs PDF Tools",
      itemListElement: PDF_TOOLS.map((tool, index) => ({
        "@type": "ListItem",
        position: index + 1,
        name: tool.title,
        description: tool.description,
        url: `${SITE_URL}${tool.href}`,
      })),
    },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <head>
        <link
          href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap"
          rel="stylesheet"
        />
        <link
          href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:opsz,wght,FILL,GRAD@20..48,100..700,0..1,-50..200&display=swap"
          rel="stylesheet"
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
      </head>
      <body className="bg-surface-canvas font-sans text-text-primary antialiased min-h-screen flex flex-col">
        <Suspense fallback={null}>
          <TopLoader />
        </Suspense>
        <Navbar />
        <main className="w-full pt-16 bg-surface-canvas flex-1">
          {children}
        </main>
        <Footer />
      </body>
    </html>
  );
}
