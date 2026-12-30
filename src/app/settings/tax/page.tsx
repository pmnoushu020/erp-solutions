"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Check, Globe2, Loader2, Percent, Plus } from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";
import { useWorkspace } from "@/components/WorkspaceProvider";
import type { CountryZonePreset } from "@/lib/country-presets";
import { AmountInput } from "@/components/AmountInput";

interface TaxCodeItem {
  id: string;
  taxCategory: string;
  name: string;
  nameAr: string | null;
  rate: string | number;
  zatcaReasonCode: string | null;
  description: string | null;
  isActive: boolean;
}

export default function TaxSettingsPage() {
  const { locale } = useLanguage();
  const { refreshWorkspace } = useWorkspace();
  const isAr = locale === "ar";

  const [defaultRate, setDefaultRate] = useState("15");
  const [countryProfile, setCountryProfile] = useState<CountryZonePreset | null>(
    null
  );
  const [taxCodes, setTaxCodes] = useState<TaxCodeItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const [newName, setNewName] = useState("");
  const [newCat, setNewCat] = useState("S");
  const [newRate, setNewRate] = useState("15");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/settings/tax", { cache: "no-store" });
      const data = await res.json();
      if (data.defaultTaxRate !== undefined) {
        setDefaultRate(String(data.defaultTaxRate));
      }
      if (data.countryProfile) {
        setCountryProfile(data.countryProfile);
      }
      setTaxCodes(Array.isArray(data.taxCodes) ? data.taxCodes : []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleSaveDefault = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/settings/tax", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ defaultTaxRate: Number(defaultRate) || 0 }),
      });
      if (res.ok) {
        await refreshWorkspace();
        setNotice(isAr ? "تم حفظ نسبة الضريبة الافتراضية." : "Default tax rate updated.");
        setTimeout(() => setNotice(null), 2500);
      }
    } finally {
      setSaving(false);
    }
  };

  const handleLoadCountryTaxPreset = async () => {
    setSaving(true);
    try {
      const res = await fetch("/api/settings/tax", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          loadCountryTaxPreset: true,
          countryCode: countryProfile?.code,
        }),
      });
      if (res.ok) {
        await refreshWorkspace();
        await load();
        setNotice(
          isAr
            ? "تم تحميل شرائح الضريبة الافتراضية لبلد المنشأة."
            : `Loaded ${countryProfile?.name ?? "country"} default ${countryProfile?.taxSystemName ?? "tax"} slabs & rate.`
        );
        setTimeout(() => setNotice(null), 3500);
      }
    } finally {
      setSaving(false);
    }
  };

  const handleAddTaxCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    await fetch("/api/settings/tax", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        newTaxCode: {
          name: newName.trim(),
          taxCategory: newCat,
          rate: Number(newRate) || 0,
        },
      }),
    });
    setNewName("");
    await load();
  };

  const toggleTaxCode = async (id: string) => {
    await fetch("/api/settings/tax", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ toggleTaxCodeId: id }),
    });
    await load();
  };

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Loader2 className="h-5 w-5 animate-spin text-slate-400" />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            {isAr ? "إعدادات الضرائب" : "Tax Settings"}
          </h1>
          <p className="mt-0.5 text-xs text-slate-500">
            {isAr
              ? "إدارة نسبة الضريبة الافتراضية وأكواد الضرائب المرتبطة بالفواتير والمشتريات والمصروفات."
              : "Configure default tax rate and regional tax categories synced across Sales, Purchases, Expenses, and Assets."}
          </p>
        </div>
        {countryProfile && (
          <div className="inline-flex items-center gap-2 rounded-xs border border-blue-200 bg-blue-50/70 px-3 py-1.5 text-xs font-semibold text-blue-900">
            <Globe2 className="h-3.5 w-3.5 text-[#2b58c8]" />
            <span>
              {countryProfile.name} · {countryProfile.taxSystemName} ({countryProfile.taxIdLabel})
            </span>
          </div>
        )}
      </div>

      {notice && (
        <div className="rounded-xs border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-800">
          {notice}
        </div>
      )}

      {/* Default VAT Rate */}
      <form
        onSubmit={handleSaveDefault}
        className="flex flex-wrap items-end gap-4 rounded-xs border border-slate-200 bg-white p-5 shadow-2xs"
      >
        <div>
          <label className="mb-1.5 block text-xs font-bold text-slate-700">
            {isAr
              ? "نسبة الضريبة الافتراضية (%)"
              : `Default Workspace ${countryProfile?.taxSystemName ? countryProfile.taxSystemName.split(" ")[0] : "Tax"} Rate (%)`}
          </label>
          <div className="flex items-center gap-2">
            <AmountInput
              value={defaultRate}
              onChange={(e) => setDefaultRate(e.target.value)}
              className="w-36 rounded-xs border border-slate-300 px-3 py-2 text-end text-xs font-mono"
            />
            <Percent className="h-4 w-4 text-slate-400" />
          </div>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-1.5 rounded-xs bg-[#5cb071] px-4 py-2 text-xs font-semibold text-white hover:bg-[#4ea062] disabled:opacity-60"
        >
          <Check className="h-3.5 w-3.5" />
          <span>{isAr ? "حفظ النسبة" : "Save Rate"}</span>
        </button>

        {countryProfile && (
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleLoadCountryTaxPreset()}
            className="ms-auto inline-flex items-center gap-1.5 rounded-xs border border-blue-200 bg-blue-50 px-3.5 py-2 text-xs font-semibold text-[#2b58c8] hover:bg-blue-100 disabled:opacity-60"
          >
            <Globe2 className="h-3.5 w-3.5" />
            <span>
              {isAr
                ? `استعادة شرائح ضريبة ${countryProfile.name}`
                : `Load ${countryProfile.name} Default Tax Slabs (${countryProfile.defaultTaxRate}%)`}
            </span>
          </button>
        )}
      </form>

      {/* Tax Codes */}
      <div className="rounded-xs border border-slate-200 bg-white p-5 shadow-2xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
          <h2 className="text-sm font-bold text-slate-800">
            {isAr ? "أكواد وفئات الضريبة" : "Tax Codes"}
          </h2>

          <form onSubmit={handleAddTaxCode} className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              required
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder={isAr ? "اسم الضريبة..." : "Tax code name..."}
              className="rounded-xs border border-slate-300 px-2.5 py-1.5 text-xs"
            />
            <select
              value={newCat}
              onChange={(e) => setNewCat(e.target.value)}
              className="rounded-xs border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
            >
              <option value="S">Standard (S)</option>
              <option value="Z">Zero Rated (Z)</option>
              <option value="E">Exempt (E)</option>
              <option value="O">Out of Scope (O)</option>
            </select>
            <AmountInput
              value={newRate}
              onChange={(e) => setNewRate(e.target.value)}
              className="w-20 rounded-xs border border-slate-300 px-2.5 py-1.5 text-end text-xs"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1 rounded-xs bg-[#2b58c8] px-3 py-1.5 text-xs font-semibold text-white"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>{isAr ? "إضافة" : "Add"}</span>
            </button>
          </form>
        </div>

        <table className="w-full border-collapse text-sm">
          <thead>
            <tr className="border-b border-slate-200 bg-[#f4f6f9] text-[11px] font-bold uppercase text-slate-600">
              <th className="px-3 py-2.5 text-start">{isAr ? "الاسم" : "Name"}</th>
              <th className="px-3 py-2.5 text-start">{isAr ? "الفئة" : "Category"}</th>
              <th className="px-3 py-2.5 text-end">{isAr ? "النسبة %" : "Rate %"}</th>
              <th className="px-3 py-2.5 text-center">{isAr ? "الحالة" : "Status"}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {taxCodes.map((tc) => (
              <tr key={tc.id} className="hover:bg-slate-50">
                <td className="px-3 py-2.5 text-xs font-semibold text-slate-800">
                  {isAr && tc.nameAr ? tc.nameAr : tc.name}
                </td>
                <td className="px-3 py-2.5 font-mono text-xs text-slate-600">{tc.taxCategory}</td>
                <td className="px-3 py-2.5 text-end font-mono text-xs font-bold">
                  {Number(tc.rate).toFixed(2)}%
                </td>
                <td className="px-3 py-2.5 text-center">
                  <button
                    type="button"
                    onClick={() => void toggleTaxCode(tc.id)}
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                      tc.isActive
                        ? "bg-emerald-50 text-emerald-700"
                        : "bg-slate-100 text-slate-500"
                    }`}
                  >
                    {tc.isActive ? (isAr ? "نشط" : "Active") : (isAr ? "معطل" : "Inactive")}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
