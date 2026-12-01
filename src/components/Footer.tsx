import Link from "next/link";
import { PaperlyLogo } from "@/components/PaperlyLogo";

export function Footer() {
  return (
    <footer className="w-full bg-surface-pure border-t border-surface-border py-12 px-6 mt-auto">
      <div className="max-w-7xl mx-auto grid grid-cols-1 md:grid-cols-4 gap-8">
        <div className="space-y-3">
          <Link href="/" className="flex items-center gap-2">
            <PaperlyLogo className="w-7 h-7 rounded-lg" />
            <span className="text-lg font-bold text-text-primary tracking-tight">
              Paperly<span className="text-tool-merge">Labs</span>
            </span>
          </Link>
          <p className="text-sm text-text-muted leading-relaxed">
            Every tool you need to work with PDFs in one place—running locally
            in your browser with zero file uploads.
          </p>
        </div>

        <div>
          <h4 className="text-xs font-bold uppercase tracking-wider text-text-primary mb-3">
            Core Studio
          </h4>
          <ul className="space-y-2 text-sm text-text-muted">
            <li>
              <Link href="/merge" className="hover:text-tool-merge transition-colors">
                Merge PDF
              </Link>
            </li>
            <li>
              <Link href="/split" className="hover:text-tool-split transition-colors">
                Split PDF
              </Link>
            </li>
            <li>
              <Link href="/compress" className="hover:text-tool-compress transition-colors">
                Compress PDF
              </Link>
            </li>
            <li>
              <Link href="/organize" className="hover:text-tool-organize transition-colors">
                Organize & Rotate Pages
              </Link>
            </li>
          </ul>
        </div>

        <div>
          <h4 className="text-xs font-bold uppercase tracking-wider text-text-primary mb-3">
            Convert & Sign
          </h4>
          <ul className="space-y-2 text-sm text-text-muted">
            <li>
              <Link href="/tools/jpg-to-pdf" className="hover:text-text-primary transition-colors">
                JPG / PNG to PDF
              </Link>
            </li>
            <li>
              <Link href="/tools/sign-pdf" className="hover:text-text-primary transition-colors">
                Sign PDF
              </Link>
            </li>
            <li>
              <Link href="/tools/watermark" className="hover:text-text-primary transition-colors">
                Watermark PDF
              </Link>
            </li>
            <li>
              <Link href="/tools/edit-metadata" className="hover:text-text-primary transition-colors">
                Edit Metadata
              </Link>
            </li>
          </ul>
        </div>

        <div>
          <h4 className="text-xs font-bold uppercase tracking-wider text-text-primary mb-3">
            Privacy Guarantee
          </h4>
          <div className="p-4 rounded-xl bg-surface-canvas border border-surface-border space-y-2">
            <div className="flex items-center gap-2 text-xs font-bold text-tool-compress">
              <span className="material-symbols-outlined text-base">
                verified_user
              </span>
              <span>Zero Server Storage</span>
            </div>
            <p className="text-xs text-text-muted leading-relaxed">
              Your documents never leave your device. All merging, splitting,
              compression, and signing happen directly in browser memory.
            </p>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto mt-10 pt-6 border-t border-surface-border flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-text-muted">
        <span>© {new Date().getFullYear()} PaperlyLabs. Built with Next.js & pdf-lib.</span>
        <span>ISO/IEC 27001 Privacy-First Architecture</span>
      </div>
    </footer>
  );
}
