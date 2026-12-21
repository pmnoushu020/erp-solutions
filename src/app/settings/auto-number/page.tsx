"use client";

import React, { useEffect, useState } from "react";
import { Check, Hash, Loader2 } from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";
import type { AutoNumberRow } from "@/lib/system-settings";

export default function AutoNumberSettingsPage() {
  const { locale } = useLanguage();
  const isAr = locale === "ar";

  const [rows, setRows] = useState<AutoNumberRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/settings/auto-number", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        setRows(Array.isArray(d.rows) ? d.rows : []);
      })
      .finally(() => setLoading(false));
  }, []);

  const updateRow = (key: string, patch: Partial<AutoNumberRow>) => {
    setRows((prev) =>
      prev.map((r) => {
        if (r.key !== key) return r;
        const merged = { ...r, ...patch };
        merged.sample = `${merged.prefix}${String(merged.nextNumber).padStart(
          Math.max(1, merged.padding),
          "0"
        )}`;
        return merged;
      })
    );
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setNotice(null);
    try {
      const res = await fetch("/api/settings/auto-number", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rows }),
      });
      if (res.ok) {
        setNotice(
          isAr
            ? "تم تحديث إعدادات الترقيم التلقائي ومزامنتها مع كل الأقسام."
            : "Auto number settings updated and synced across all modules."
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
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            {isAr ? "إعدادات الترقيم التلقائي" : "Auto Number Settings"}
          </h1>
          <p className="mt-0.5 text-xs text-slate-500">
            {isAr
              ? "ضبط البادئة والرقم التالي وعدد الخانات لجميع مستندات النظام."
              : "Unified prefix, next sequence number, and padding synced across Sales, Purchases, Finance, Accounting, and Employees."}
          </p>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-1.5 rounded-xs bg-[#5cb071] px-4 py-2 text-xs font-semibold text-white hover:bg-[#4ea062] disabled:opacity-60"
        >
          {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
          <span>{isAr ? "حفظ الترقيم" : "Save Auto Numbers"}</span>
        </button>
      </div>

      {notice && (
        <div className="rounded-xs border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-800">
          {notice}
        </div>
      )}

      <div className="overflow-x-auto rounded-xs border border-slate-200 bg-white shadow-2xs">
        <table className="w-full min-w-[680px] border-collapse text-sm">
          <thead>
            <tr className="border-b border-slate-200 bg-[#f4f6f9] text-[11px] font-bold uppercase text-slate-600">
              <th className="px-4 py-3 text-start">{isAr ? "المستند / القسم" : "Document / Module"}</th>
              <th className="px-4 py-3 text-start">{isAr ? "البادئة" : "Prefix"}</th>
              <th className="px-4 py-3 text-start">{isAr ? "الرقم التالي" : "Next Number"}</th>
              <th className="px-4 py-3 text-start">{isAr ? "عدد الخانات" : "Padding"}</th>
              <th className="px-4 py-3 text-start">{isAr ? "معاينة" : "Preview"}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.map((r) => (
              <tr key={r.key} className="hover:bg-slate-50">
                <td className="px-4 py-3 text-xs font-bold text-slate-800">
                  <div className="flex items-center gap-2">
                    <Hash className="h-3.5 w-3.5 text-[#2b58c8]" />
                    <span>{isAr ? r.moduleAr : r.module}</span>
                  </div>
                </td>
                <td className="px-4 py-3">
                  <input
                    type="text"
                    value={r.prefix}
                    onChange={(e) => updateRow(r.key, { prefix: e.target.value })}
                    className="w-28 rounded-xs border border-slate-300 px-2.5 py-1.5 font-mono text-xs"
                  />
                </td>
                <td className="px-4 py-3">
                  <input
                    type="number"
                    min="1"
                    value={r.nextNumber}
                    onChange={(e) =>
                      updateRow(r.key, { nextNumber: Number(e.target.value) || 1 })
                    }
                    className="w-24 rounded-xs border border-slate-300 px-2.5 py-1.5 text-xs"
                  />
                </td>
                <td className="px-4 py-3">
                  <input
                    type="number"
                    min="1"
                    max="10"
                    value={r.padding}
                    onChange={(e) =>
                      updateRow(r.key, { padding: Number(e.target.value) || 4 })
                    }
                    className="w-20 rounded-xs border border-slate-300 px-2.5 py-1.5 text-xs"
                  />
                </td>
                <td className="px-4 py-3">
                  <span className="rounded-xs bg-blue-50 px-2.5 py-1 font-mono text-xs font-bold text-[#2b58c8]">
                    {r.sample}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </form>
  );
}
