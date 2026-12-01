"use client";

import { useRef, useState } from "react";

interface FileDropzoneProps {
  accept?: string;
  multiple?: boolean;
  buttonLabel?: string;
  accentColorClass?: string;
  accentBgClass?: string;
  hintText?: string;
  onFilesSelected: (files: File[]) => void;
}

export function FileDropzone({
  accept = ".pdf,application/pdf",
  multiple = true,
  buttonLabel = "Select PDF files",
  accentColorClass = "text-tool-merge",
  accentBgClass = "bg-tool-merge hover:bg-primary",
  hintText = "or drop PDFs directly into this workspace",
  onFilesSelected,
}: FileDropzoneProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);

  const handleFiles = (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    onFilesSelected(Array.from(fileList));
  };

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setIsDragging(true);
      }}
      onDragLeave={() => setIsDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setIsDragging(false);
        handleFiles(e.dataTransfer.files);
      }}
      className={`relative group bg-surface-pure rounded-xl p-10 shadow-md transition-all duration-300 flex flex-col items-center justify-center min-h-[280px] overflow-hidden ${
        isDragging ? "ring-2 ring-tool-merge bg-red-50/30" : ""
      }`}
    >
      <div className="absolute inset-4 rounded-lg pointer-events-none transition-colors duration-300 bg-surface-container-lowest/50 flex items-center justify-center">
        <svg className="absolute inset-0 w-full h-full" xmlns="http://www.w3.org/2000/svg">
          <rect
            className="group-hover:stroke-tool-merge transition-colors duration-300"
            fill="none"
            height="calc(100% - 4px)"
            rx="10"
            stroke={isDragging ? "#E5322D" : "#CBD5E1"}
            strokeDasharray="10 8"
            strokeWidth="2"
            width="calc(100% - 4px)"
            x="2"
            y="2"
          />
        </svg>
      </div>

      <div className="relative z-10 flex flex-col items-center text-center p-4 max-w-lg">
        <div
          className={`w-16 h-16 rounded-full bg-error-container ${accentColorClass} flex items-center justify-center mb-4 shadow-sm group-hover:scale-105 transition-transform duration-300`}
        >
          <span className="material-symbols-outlined text-3xl">upload_file</span>
        </div>

        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          className={`cursor-pointer inline-flex items-center gap-2 ${accentBgClass} text-white text-lg font-semibold px-8 py-3.5 rounded-full shadow-lg hover:shadow-xl hover:-translate-y-0.5 active:translate-y-0 transition-all`}
        >
          <span className="material-symbols-outlined text-2xl">folder_open</span>
          <span>{buttonLabel}</span>
        </button>

        <input
          ref={inputRef}
          type="file"
          accept={accept}
          multiple={multiple}
          className="hidden"
          onChange={(e) => {
            handleFiles(e.target.files);
            e.target.value = "";
          }}
        />

        <p className="text-base text-text-muted mt-3">{hintText}</p>

        <div className="mt-3 flex items-center gap-2 text-xs font-bold text-secondary">
          <span className="inline-flex items-center gap-1">
            <span className="material-symbols-outlined text-xs text-tool-compress">
              lock
            </span>
            Local Browser Processing
          </span>
          <span>•</span>
          <span>Zero File Storage</span>
        </div>
      </div>
    </div>
  );
}
