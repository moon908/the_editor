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

const DEFAULT_TITLE = "Paperly – Online PDF Editor";
const DEFAULT_DESCRIPTION =
  "Edit, manage, and organize PDF documents online with Paperly. A simple and powerful PDF editor for all your document needs.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: DEFAULT_TITLE,
    template: "%s | Paperly",
  },
  description: DEFAULT_DESCRIPTION,
  keywords: [
    "Paperly",
    "PaperlyLabs",
    "online PDF editor",
    "PDF editor",
    "merge PDF",
    "split PDF",
    "compress PDF",
    "organize PDF",
    "rotate PDF",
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
    "edit PDF metadata",
  ],
  authors: [{ name: "Paperly", url: SITE_URL }],
  creator: "Paperly",
  publisher: "Paperly",
  applicationName: "Paperly",
  alternates: {
    canonical: "/",
  },
  openGraph: {
    type: "website",
    locale: "en_US",
    url: SITE_URL,
    siteName: "Paperly",
    title: DEFAULT_TITLE,
    description: DEFAULT_DESCRIPTION,
  },
  twitter: {
    card: "summary_large_image",
    title: DEFAULT_TITLE,
    description: DEFAULT_DESCRIPTION,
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
      "@type": "Organization",
      name: "Paperly",
      alternateName: "PaperlyLabs",
      url: SITE_URL,
      logo: `${SITE_URL}/icon.svg`,
    },
    {
      "@type": "WebSite",
      name: "Paperly",
      alternateName: ["PaperlyLabs", "Paperly Labs", "paperlylabs.com"],
      url: SITE_URL,
    },
    {
      "@type": "SoftwareApplication",
      name: DEFAULT_TITLE,
      url: SITE_URL,
      applicationCategory: "UtilitiesApplication",
      operatingSystem: "Any",
      browserRequirements: "Requires JavaScript. Works in modern browsers.",
      offers: {
        "@type": "Offer",
        price: "0",
        priceCurrency: "USD",
      },
      description: DEFAULT_DESCRIPTION,
      featureList: PDF_TOOLS.map((t) => t.title),
    },
    {
      "@type": "ItemList",
      name: "Paperly Online PDF Tools",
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
