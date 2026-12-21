"use client";

import React, { useRef, useState } from "react";
import { CloudUpload, ImageIcon, Trash2 } from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";

const MAX_LOGO_BYTES = 2 * 1024 * 1024;

export function LogoDropzone({
  value,
  onChange,
}: {
  value: string;
  onChange: (nextUrl: string) => void;
}) {
  const { locale } = useLanguage();
  const isAr = locale === "ar";
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleFile = (file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setError(isAr ? "يرجى اختيار ملف صورة صالح" : "Please upload an image file (PNG, JPG, SVG, WebP).");
      return;
    }
    if (file.size > MAX_LOGO_BYTES) {
      setError(isAr ? "الحد الأقصى لحجم الشعار 2 ميجابايت" : "Logo file must be under 2 MB.");
      return;
    }
    setError(null);
    const reader = new FileReader();
    reader.onload = () => onChange(String(reader.result || ""));
    reader.readAsDataURL(file);
  };

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-4">
        {/* Preview Box */}
        <div className="flex h-20 w-24 shrink-0 items-center justify-center overflow-hidden rounded-xs border border-slate-200 bg-slate-50 p-1.5">
          {value ? (
            <img
              src={value}
              alt="Company logo"
              className="max-h-full max-w-full object-contain"
            />
          ) : (
            <ImageIcon className="h-8 w-8 text-slate-300" />
          )}
        </div>

        {/* Dropzone */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragOver(true);
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragOver(false);
            handleFile(e.dataTransfer.files?.[0]);
          }}
          onClick={() => inputRef.current?.click()}
          className={`flex flex-1 min-w-[240px] cursor-pointer items-center justify-center gap-3 rounded-xs border border-dashed px-4 py-5 transition-colors ${
            dragOver
              ? "border-[#2b58c8] bg-blue-50/40"
              : "border-slate-300 bg-white hover:border-slate-400"
          }`}
        >
          <input
            ref={inputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              handleFile(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
          <CloudUpload className="h-5 w-5 text-[#2b58c8]" />
          <div className="text-xs text-slate-600">
            <span>
              {isAr ? "أسقط صورة الشعار هنا أو " : "Drop logo image here or "}
              <span className="font-semibold text-[#2b58c8] hover:underline">
                {isAr ? "اختر من جهازك" : "select from your computer"}
              </span>
            </span>
            <p className="mt-0.5 text-[11px] text-slate-400">
              PNG, JPG, SVG, WebP (Max 2 MB)
            </p>
          </div>
        </div>

        {value && (
          <button
            type="button"
            onClick={() => onChange("")}
            className="inline-flex items-center gap-1 rounded-xs border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-100"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>{isAr ? "حذف الشعار" : "Remove Logo"}</span>
          </button>
        )}
      </div>

      {error && <p className="text-xs text-rose-600">{error}</p>}
    </div>
  );
}
