"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Plus,
  Pencil,
  Trash2,
  Loader2,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";
import {
  SupplierFormModal,
  type SupplierRecord,
} from "@/components/purchases/SupplierFormModal";

export default function ManageSuppliersPage() {
  const { t, locale } = useLanguage();
  const isAr = locale === "ar";

  const [suppliers, setSuppliers] = useState<SupplierRecord[]>([]);
  const [keyword, setKeyword] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [showModal, setShowModal] = useState(false);
  const [editingSupplier, setEditingSupplier] = useState<SupplierRecord | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/purchases/suppliers", { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to load suppliers.");
        return;
      }
      setSuppliers(Array.isArray(data.suppliers) ? data.suppliers : []);
    } catch {
      setError("Network error while loading suppliers.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const filtered = useMemo(() => {
    const q = keyword.trim().toLowerCase();
    if (!q) return suppliers;
    return suppliers.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        (s.nameAr?.toLowerCase().includes(q) ?? false) ||
        s.supplierCode.toLowerCase().includes(q) ||
        (s.phone?.toLowerCase().includes(q) ?? false) ||
        (s.email?.toLowerCase().includes(q) ?? false)
    );
  }, [suppliers, keyword]);

  const openAdd = () => {
    setEditingSupplier(null);
    setError(null);
    setShowModal(true);
  };

  const openEdit = (s: SupplierRecord) => {
    setEditingSupplier(s);
    setError(null);
    setShowModal(true);
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm(isAr ? "هل تريد حذف هذا المورد؟" : "Delete this supplier?")) return;
    const res = await fetch(`/api/purchases/suppliers/${id}`, { method: "DELETE" });
    if (res.ok) {
      await loadData();
      setNotice(isAr ? "تم حذف المورد." : "Supplier deleted.");
      setTimeout(() => setNotice(null), 3000);
    } else {
      const data = await res.json();
      setError(data.error || "Cannot delete supplier with linked transactions.");
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="text-sm font-medium text-slate-700">
          {filtered.length} {isAr ? "مورد" : "supplier(s)"}
        </span>
        <button
          type="button"
          onClick={openAdd}
          className="inline-flex items-center gap-1.5 rounded-xs bg-[#5cb071] px-4 py-2 text-sm font-semibold text-white hover:bg-[#4ea063]"
        >
          <Plus className="h-4 w-4" strokeWidth={2.5} />
          <span>{isAr ? "إضافة مورد" : "Add Supplier"}</span>
        </button>
      </div>

      {error && !showModal && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}
      {notice && (
        <div className="inline-flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm font-medium text-emerald-800">
          <CheckCircle2 className="h-4 w-4" />
          <span>{notice}</span>
        </div>
      )}

      <div className="overflow-hidden rounded-xs border border-slate-200 bg-white shadow-2xs">
        <div className="border-b border-slate-100 bg-slate-50/70 px-5 py-3">
          <h2 className="text-sm font-bold text-slate-900">
            {isAr ? "بحث" : "Search"}
          </h2>
        </div>
        <div className="p-5">
          <input
            type="text"
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            placeholder={
              isAr
                ? "ابحث بالاسم أو الكود أو الهاتف أو البريد..."
                : "Search by name, code, phone, or email..."
            }
            className="w-full max-w-md rounded-xs border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
          />
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center gap-2 rounded-xs border border-slate-200 bg-white p-10 text-sm text-slate-500">
          <Loader2 className="h-4 w-4 animate-spin" />
          <span>{t.common.loading}</span>
        </div>
      ) : filtered.length === 0 ? (
        <div className="flex items-center gap-2.5 rounded-xs border border-[#e3b366] bg-[#fdf2df] px-5 py-4 text-sm text-[#75501a]">
          <AlertCircle className="h-5 w-5 shrink-0 text-[#c99028]" />
          <p>
            {isAr ? "لم يتم العثور على موردين، " : "No suppliers found, "}
            <button type="button" onClick={openAdd} className="font-semibold underline">
              {isAr ? "اضغط هنا للإضافة" : "click here to add"}
            </button>
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xs border border-slate-200 bg-white shadow-2xs">
          <table className="w-full min-w-[760px] border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-600">
                <th className="px-4 py-3 text-start">{isAr ? "الكود" : "Code"}</th>
                <th className="px-4 py-3 text-start">{isAr ? "المورد" : "Supplier"}</th>
                <th className="px-4 py-3 text-start">{isAr ? "التواصل" : "Contact"}</th>
                <th className="px-4 py-3 text-start">{isAr ? "الرقم الضريبي" : "VAT #"}</th>
                <th className="px-4 py-3 text-center">{isAr ? "الفواتير" : "Invoices"}</th>
                <th className="px-4 py-3 text-center">{isAr ? "الحالة" : "Status"}</th>
                <th className="px-4 py-3 text-end">{t.common.actions}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((s) => (
                <tr key={s.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3 font-mono text-xs font-bold text-slate-800">
                    <div>{s.supplierCode}</div>
                    {s.accountCode && (
                      <Link
                        href="/accounting/chart-of-accounts"
                        title={isAr ? "مرتبط بدليل الحسابات" : "Linked in Chart of Accounts"}
                        className="mt-1 inline-block rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700 hover:bg-emerald-100"
                      >
                        {isAr ? `حساب: ${s.accountCode}` : `AP: ${s.accountCode}`}
                      </Link>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-bold text-slate-900">
                      {isAr && s.nameAr ? s.nameAr : s.name}
                    </div>
                    {s.city && <div className="text-xs text-slate-500">{s.city}</div>}
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600">
                    <div>{s.phone || "—"}</div>
                    {s.email && <div className="text-slate-400">{s.email}</div>}
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-slate-600">
                    {s.vatNumber || "—"}
                  </td>
                  <td className="px-4 py-3 text-center text-xs font-semibold">
                    {s._count?.purchaseInvoices ?? 0}
                  </td>
                  <td className="px-4 py-3 text-center">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                        s.isActive
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-slate-100 text-slate-600"
                      }`}
                    >
                      {s.isActive ? t.common.active : t.common.inactive}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => openEdit(s)}
                        className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-50"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDelete(s.id)}
                        className="rounded-lg border border-rose-200 bg-rose-50 p-1.5 text-rose-600 hover:bg-rose-100"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <SupplierFormModal
        open={showModal}
        initialSupplier={editingSupplier}
        zIndexClass="z-50"
        onClose={() => setShowModal(false)}
        onSaved={async (_, mode) => {
          await loadData();
          setNotice(
            mode === "edit"
              ? isAr
                ? "تم تحديث بيانات المورد."
                : "Supplier updated."
              : isAr
                ? "تمت إضافة المورد بنجاح."
                : "Supplier added."
          );
          setTimeout(() => setNotice(null), 3000);
        }}
      />
    </div>
  );
}
