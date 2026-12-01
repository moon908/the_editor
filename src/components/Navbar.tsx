"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { PaperlyLogo } from "@/components/PaperlyLogo";
import { PDF_TOOLS } from "@/lib/pdf-tools-catalog";

const PRIMARY_NAV = [
  { label: "Merge", href: "/merge" },
  { label: "Split", href: "/split" },
  { label: "Compress", href: "/compress" },
  { label: "Organize", href: "/organize" },
];

const CONVERT_MENU_TOOLS = PDF_TOOLS.filter((t) => t.category === "convert");
const SECURITY_EDIT_TOOLS = PDF_TOOLS.filter(
  (t) => t.category === "security" || t.id === "edit-pdf"
);

export function Navbar() {
  const pathname = usePathname();
  const [convertOpen, setConvertOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const isToolsRoute = pathname.startsWith("/tools/");

  const linkClass = (active: boolean) =>
    `px-3.5 py-2 rounded-lg text-sm font-medium transition-colors ${
      active
        ? "bg-[#F2F2F7] text-[#007AFF] font-semibold"
        : "text-slate-600 hover:text-slate-900 hover:bg-slate-100/70"
    }`;

  return (
    <header className="fixed top-0 inset-x-0 z-50 bg-white/95 backdrop-blur-md border-b border-slate-200/70">
      <div className="max-w-7xl mx-auto h-16 px-4 sm:px-6 flex items-center justify-between gap-6">
        {/* Brand */}
        <Link
          href="/"
          onClick={() => setMobileOpen(false)}
          className="flex items-center gap-2.5 group shrink-0"
        >
          <PaperlyLogo className="w-8 h-8 rounded-xl shadow-sm group-hover:scale-105 transition-transform" />
          <span className="text-xl font-extrabold text-text-primary tracking-tight">
            Paperly<span className="text-tool-merge">Labs</span>
          </span>
        </Link>

        {/* Simple Modern Desktop Nav */}
        <nav aria-label="Primary" className="hidden md:flex items-center gap-1">
          {PRIMARY_NAV.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={linkClass(pathname === item.href)}
            >
              {item.label}
            </Link>
          ))}

          {/* Convert & Security Dropdown */}
          <div
            className="relative"
            onMouseEnter={() => setConvertOpen(true)}
            onMouseLeave={() => setConvertOpen(false)}
          >
            <button
              type="button"
              onClick={() => setConvertOpen((v) => !v)}
              className={`flex items-center gap-1 cursor-pointer ${linkClass(
                isToolsRoute || convertOpen
              )}`}
            >
              <span>Convert &amp; Security</span>
              <span
                className={`material-symbols-outlined text-base transition-transform duration-150 ${
                  convertOpen ? "rotate-180" : ""
                }`}
              >
                keyboard_arrow_down
              </span>
            </button>

            {convertOpen && (
              <div className="absolute right-0 top-full pt-2 w-[480px] z-50">
                <div className="bg-white rounded-2xl shadow-lg border border-slate-200/80 p-3 grid grid-cols-2 gap-3">
                  <div>
                    <div className="px-2.5 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                      Convert
                    </div>
                    <div className="flex flex-col gap-0.5">
                      {CONVERT_MENU_TOOLS.map((tool) => (
                        <Link
                          key={tool.id}
                          href={tool.href}
                          onClick={() => setConvertOpen(false)}
                          className={`flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                            pathname === tool.href
                              ? "bg-[#F2F2F7] text-[#007AFF] font-semibold"
                              : "text-slate-700 hover:bg-slate-100/80"
                          }`}
                        >
                          <span
                            className={`w-6 h-6 rounded-md ${tool.iconBg} ${tool.iconText} flex items-center justify-center shrink-0`}
                          >
                            <span className="material-symbols-outlined text-sm">
                              {tool.icon}
                            </span>
                          </span>
                          <span className="truncate">{tool.title}</span>
                        </Link>
                      ))}
                    </div>
                  </div>

                  <div className="border-l border-slate-100 pl-3 flex flex-col justify-between">
                    <div>
                      <div className="px-2.5 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                        Security &amp; Edit
                      </div>
                      <div className="flex flex-col gap-0.5">
                        {SECURITY_EDIT_TOOLS.map((tool) => (
                          <Link
                            key={tool.id}
                            href={tool.href}
                            onClick={() => setConvertOpen(false)}
                            className={`flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                              pathname === tool.href
                                ? "bg-[#F2F2F7] text-[#007AFF] font-semibold"
                                : "text-slate-700 hover:bg-slate-100/80"
                            }`}
                          >
                            <span
                              className={`w-6 h-6 rounded-md ${tool.iconBg} ${tool.iconText} flex items-center justify-center shrink-0`}
                            >
                              <span className="material-symbols-outlined text-sm">
                                {tool.icon}
                              </span>
                            </span>
                            <span className="truncate">{tool.title}</span>
                          </Link>
                        ))}
                      </div>
                    </div>

                    <Link
                      href="/"
                      onClick={() => setConvertOpen(false)}
                      className="mt-2 flex items-center justify-between px-2.5 py-2 rounded-lg bg-[#F2F2F7] hover:bg-slate-200/70 text-xs font-semibold text-slate-800 transition-colors"
                    >
                      <span>All {PDF_TOOLS.length} Tools</span>
                      <span className="material-symbols-outlined text-sm text-[#007AFF]">
                        arrow_forward
                      </span>
                    </Link>
                  </div>
                </div>
              </div>
            )}
          </div>

          <Link
            href="/"
            className={`flex items-center gap-1.5 ${linkClass(pathname === "/")}`}
          >
            <span>All Tools</span>
            <span className="text-[11px] font-semibold px-1.5 py-0.5 rounded-md bg-slate-100 text-slate-500">
              {PDF_TOOLS.length}
            </span>
          </Link>
        </nav>

        {/* Mobile Menu Button */}
        <button
          type="button"
          aria-label="Toggle navigation menu"
          onClick={() => setMobileOpen((v) => !v)}
          className="md:hidden inline-flex items-center justify-center w-9 h-9 rounded-lg bg-[#F2F2F7] text-slate-700 hover:bg-slate-200/70 transition-colors cursor-pointer"
        >
          <span className="material-symbols-outlined text-xl">
            {mobileOpen ? "close" : "menu"}
          </span>
        </button>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="md:hidden bg-white border-b border-slate-200 px-4 py-3 space-y-3 max-h-[80vh] overflow-y-auto shadow-md">
          <div className="grid grid-cols-2 gap-1.5">
            {[{ label: "All Tools", href: "/" }, ...PRIMARY_NAV].map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={`px-3 py-2 rounded-lg text-xs font-semibold text-center transition-colors ${
                  pathname === item.href
                    ? "bg-[#007AFF] text-white"
                    : "bg-[#F2F2F7] text-slate-700"
                }`}
              >
                {item.label}
              </Link>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-1">
            {[...CONVERT_MENU_TOOLS, ...SECURITY_EDIT_TOOLS].map((tool) => (
              <Link
                key={tool.id}
                href={tool.href}
                onClick={() => setMobileOpen(false)}
                className="px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-700 hover:bg-[#F2F2F7] truncate"
              >
                {tool.title}
              </Link>
            ))}
          </div>
        </div>
      )}
    </header>
  );
}
