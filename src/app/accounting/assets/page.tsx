"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Plus, Pencil, Trash2, Loader2 } from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";
import { useWorkspace } from "@/components/WorkspaceProvider";
import { formatCurrency } from "@/lib/format";

interface FixedAssetRecord {
  id: string;
  assetCode: string;
  name: string;
  nameAr: string | null;
  category: string | null;
  barcode: string | null;
  quantity: number;
  usedBy: string | null;
  purchaseDate: string;
  purchaseCost: string | number;
  currency: string;
  accumulatedDepreciation: string | number;
  depreciationMethod: string;
  locationName: string | null;
  storageName: string | null;
  status: string;
}

export default function AssetsPage() {
  const { locale, t } = useLanguage();
  const { workspace } = useWorkspace();
  const isAr = locale === "ar";
  const defaultCurrency = workspace.defaultCurrency || "SAR";

  const [assets, setAssets] = useState<FixedAssetRecord[]>([]);
  const [keyword, setKeyword] = useState("");
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/accounting/assets", { cache: "no-store" });
      const data = await res.json();
      setAssets(Array.isArray(data.assets) ? data.assets : []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const filtered = useMemo(() => {
    const q = keyword.trim().toLowerCase();
    if (!q) return assets;
    return assets.filter(
      (a) =>
        a.assetCode.toLowerCase().includes(q) ||
        a.name.toLowerCase().includes(q) ||
        (a.category?.toLowerCase().includes(q) ?? false) ||
        (a.barcode?.toLowerCase().includes(q) ?? false) ||
        (a.locationName?.toLowerCase().includes(q) ?? false)
    );
  }, [assets, keyword]);

  const handleDelete = async (id: string) => {
    if (!window.confirm(isAr ? "هل تريد حذف الأصل؟" : "Delete this asset?")) {
      return;
    }
    await fetch(`/api/accounting/assets/${id}`, { method: "DELETE" });
    await loadData();
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">
            {isAr ? "الأصول" : "Assets"}
          </h1>
          <p className="text-xs text-slate-500">
            {filtered.length} {isAr ? "أصل" : "asset(s)"}
          </p>
        </div>
        <Link
          href="/accounting/assets/new"
          className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white shadow-xs hover:bg-emerald-700"
        >
          <Plus className="h-4 w-4" strokeWidth={2.5} />
          <span>{isAr ? "إضافة أصل" : "Add Asset"}</span>
        </Link>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
        <input
          type="text"
          value={keyword}
          onChange={(e) => setKeyword(e.target.value)}
          placeholder={
            isAr
              ? "ابحث بالرمز أو الاسم أو الباركود أو الموقع..."
              : "Search by code, name, category, barcode, or location..."
          }
          className="w-full max-w-md rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
        />
      </div>

      {loading ? (
        <div className="flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white p-12 text-sm text-slate-500">
          <Loader2 className="h-4 w-4 animate-spin" />
          <span>{t.common.loading}</span>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-xs">
          <table className="w-full min-w-[820px] border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-600">
                <th className="px-4 py-3 text-start">{isAr ? "الرمز" : "Code"}</th>
                <th className="px-4 py-3 text-start">{isAr ? "الأصل" : "Asset"}</th>
                <th className="px-4 py-3 text-start">{isAr ? "الموقع / المخزن" : "Location / Storage"}</th>
                <th className="px-4 py-3 text-start">{isAr ? "المستخدم" : "Used By"}</th>
                <th className="px-4 py-3 text-start">{isAr ? "تاريخ الشراء" : "Purchase Date"}</th>
                <th className="px-4 py-3 text-end">{isAr ? "التكلفة" : "Cost"}</th>
                <th className="px-4 py-3 text-end">{isAr ? "صافي القيمة" : "Net Book Value"}</th>
                <th className="px-4 py-3 text-center">{isAr ? "الحالة" : "Status"}</th>
                <th className="px-4 py-3 text-end">{isAr ? "إجراءات" : "Actions"}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-4 py-12 text-center text-sm text-slate-500">
                    {isAr
                      ? "لا توجد أصول مسجلة بعد."
                      : 'No fixed assets yet. Click "Add Asset" to register one.'}
                  </td>
                </tr>
              ) : (
                filtered.map((asset) => {
                  const curr = asset.currency || defaultCurrency;
                  const netBook =
                    Number(asset.purchaseCost) -
                    Number(asset.accumulatedDepreciation);
                  return (
                    <tr key={asset.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 font-mono font-semibold text-slate-900">
                        {asset.assetCode}
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-semibold text-slate-900">
                          {isAr && asset.nameAr ? asset.nameAr : asset.name}
                          {asset.quantity > 1 && (
                            <span className="ms-1.5 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-600">
                              ×{asset.quantity}
                            </span>
                          )}
                        </div>
                        {(asset.category || asset.barcode) && (
                          <div className="text-xs text-slate-500">
                            {[asset.category, asset.barcode ? `#${asset.barcode}` : null]
                              .filter(Boolean)
                              .join(" · ")}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600">
                        {[asset.locationName, asset.storageName]
                          .filter(Boolean)
                          .join(" · ") || "—"}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600">
                        {asset.usedBy || "—"}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600">
                        {asset.purchaseDate.slice(0, 10)}
                      </td>
                      <td className="px-4 py-3 text-end font-mono">
                        {formatCurrency(Number(asset.purchaseCost), curr, locale)}
                      </td>
                      <td className="px-4 py-3 text-end font-mono font-semibold text-emerald-700">
                        {formatCurrency(netBook, curr, locale)}
                      </td>
                      <td className="px-4 py-3 text-center">
                        <span className="inline-flex rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                          {asset.status}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-1.5">
                          <Link
                            href={`/accounting/assets/${asset.id}/edit`}
                            className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-50"
                          >
                            <Pencil className="h-4 w-4" />
                          </Link>
                          <button
                            type="button"
                            onClick={() => void handleDelete(asset.id)}
                            className="rounded-lg border border-rose-200 bg-rose-50 p-1.5 text-rose-600 hover:bg-rose-100"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
