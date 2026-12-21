"use client";

import React, { useEffect, useState } from "react";
import { Check, Loader2, Paintbrush } from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";
import { useWorkspace } from "@/components/WorkspaceProvider";
import { LogoDropzone } from "@/components/LogoDropzone";
import { DEFAULT_BRANDING, type BrandingConfig } from "@/lib/system-settings";

const SWATCHES = [
  { name: "Emerald", color: "#059669" },
  { name: "Royal Blue", color: "#2b58c8" },
  { name: "Teal", color: "#0d9488" },
  { name: "Indigo", color: "#4f46e5" },
  { name: "Slate", color: "#0f172a" },
];

export default function SystemLogoAndColorPage() {
  const { locale } = useLanguage();
  const { refreshWorkspace } = useWorkspace();
  const isAr = locale === "ar";

  const [branding, setBranding] = useState<BrandingConfig>(DEFAULT_BRANDING);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/settings/branding", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        if (d.branding) setBranding(d.branding);
      })
      .finally(() => setLoading(false));
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setNotice(null);
    try {
      const res = await fetch("/api/settings/branding", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ branding }),
      });
      if (res.ok) {
        await refreshWorkspace();
        setNotice(
          isAr
            ? "تم حفظ شعار النظام والألوان بنجاح."
            : "System logo and brand colors saved."
        );
        setTimeout(() => setNotice(null), 3000);
      }
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Loader2 className="h-5 w-5 animate-spin text-slate-400" />
      </div>
    );
  }

  return (
    <form onSubmit={handleSave} className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xs bg-blue-50 text-[#2b58c8]">
            <Paintbrush className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight text-slate-900">
              {isAr ? "شعار النظام والألوان" : "System Logo & Color"}
            </h1>
            <p className="text-xs text-slate-500">
              {isAr
                ? "تخصيص شعار المنشأة والألوان الرئيسية وترويسة القائمة الجانبية."
                : "Customize company logo, brand colors, and sidebar appearance across the workspace."}
            </p>
          </div>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-1.5 rounded-xs bg-[#5cb071] px-4 py-2 text-xs font-semibold text-white hover:bg-[#4ea062] disabled:opacity-60"
        >
          {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
          <span>{isAr ? "حفظ المظهر" : "Save Logo & Colors"}</span>
        </button>
      </div>

      {notice && (
        <div className="rounded-xs border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-800">
          {notice}
        </div>
      )}

      {/* Company Logo Dropzone */}
      <div className="rounded-xs border border-slate-200 bg-white p-5 shadow-2xs space-y-3">
        <h2 className="border-b border-slate-100 pb-2 text-sm font-bold text-slate-800">
          {isAr ? "شعار المنشأة" : "System Logo"}
        </h2>
        <LogoDropzone
          value={branding.logoDataUrl}
          onChange={(nextUrl) =>
            setBranding((prev) => ({ ...prev, logoDataUrl: nextUrl }))
          }
        />
        <label className="inline-flex cursor-pointer items-center gap-2 pt-1 text-xs font-medium text-slate-700">
          <input
            type="checkbox"
            checked={branding.showLogoInSidebar}
            onChange={(e) =>
              setBranding((prev) => ({
                ...prev,
                showLogoInSidebar: e.target.checked,
              }))
            }
            className="h-4 w-4 rounded border-slate-300 text-[#2b58c8]"
          />
          <span>
            {isAr
              ? "عرض شعار المنشأة في القائمة الجانبية"
              : "Display company logo in sidebar header"}
          </span>
        </label>
      </div>

      {/* Colors & Theme */}
      <div className="rounded-xs border border-slate-200 bg-white p-5 shadow-2xs space-y-4">
        <h2 className="border-b border-slate-100 pb-2 text-sm font-bold text-slate-800">
          {isAr ? "ألوان النظام والمظهر" : "Brand Colors & Theme"}
        </h2>

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <div>
            <label className="mb-2 block text-xs font-semibold text-slate-700">
              {isAr ? "اللون الرئيسي" : "Primary Color"}
            </label>
            <div className="flex flex-wrap items-center gap-2">
              {SWATCHES.map((s) => (
                <button
                  key={s.color}
                  type="button"
                  onClick={() =>
                    setBranding({ ...branding, primaryColor: s.color })
                  }
                  className={`h-8 w-8 rounded-full border-2 transition ${
                    branding.primaryColor === s.color
                      ? "border-slate-900 scale-110"
                      : "border-transparent"
                  }`}
                  style={{ backgroundColor: s.color }}
                  title={s.name}
                />
              ))}
              <input
                type="color"
                value={branding.primaryColor}
                onChange={(e) =>
                  setBranding({ ...branding, primaryColor: e.target.value })
                }
                className="h-8 w-10 cursor-pointer rounded-xs border border-slate-300"
              />
              <span className="font-mono text-xs text-slate-600">
                {branding.primaryColor}
              </span>
            </div>
          </div>

          <div>
            <label className="mb-2 block text-xs font-semibold text-slate-700">
              {isAr ? "نمط القائمة الجانبية" : "Sidebar Theme"}
            </label>
            <select
              value={branding.sidebarTheme}
              onChange={(e) =>
                setBranding({
                  ...branding,
                  sidebarTheme: e.target.value as BrandingConfig["sidebarTheme"],
                })
              }
              className="w-full rounded-xs border border-slate-300 bg-white px-3 py-2 text-xs"
            >
              <option value="SLATE_DARK">Slate Dark</option>
              <option value="NAVY_DARK">Midnight Navy</option>
              <option value="CARBON">Carbon Black</option>
            </select>
          </div>
        </div>
      </div>
    </form>
  );
}
