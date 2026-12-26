"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  ClipboardCheck,
  Loader2,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";
import { useWorkspace } from "@/components/WorkspaceProvider";
import type {
  PrefilledLineItem,
  PrefilledTemplateItem,
  TemplateModuleTag,
} from "@/lib/templates";

const MODULE_META: Record<
  TemplateModuleTag,
  { en: string; ar: string; href: string; cls: string }
> = {
  SALES_INVOICE: { en: "Sales Invoice", ar: "فاتورة مبيعات", href: "/sales/invoicing/invoices/new", cls: "bg-blue-50 text-[#2b58c8]" },
  PURCHASE_INVOICE: { en: "Purchase Invoice", ar: "فاتورة مشتريات", href: "/purchases/invoices", cls: "bg-amber-50 text-amber-700" },
  EXPENSE: { en: "Expenses", ar: "المصروفات", href: "/finance/expenses", cls: "bg-rose-50 text-rose-700" },
  INCOME: { en: "Incomes", ar: "الإيرادات", href: "/finance/incomes", cls: "bg-emerald-50 text-emerald-700" },
  JOURNAL: { en: "Journal Entry", ar: "قيد يومية", href: "/accounting/journal-entries/new", cls: "bg-purple-50 text-purple-700" },
  REQUISITION: { en: "Requisition", ar: "طلب مخزون", href: "/inventory/requisitions", cls: "bg-orange-50 text-orange-700" },
  GENERAL: { en: "General", ar: "عام", href: "/templates/printable/general-voucher", cls: "bg-slate-100 text-slate-700" },
};

export default function PrefilledTemplatesPage() {
  const { locale, t } = useLanguage();
  const { activeCurrencies, workspace, arabicEnabled } = useWorkspace();
  const isAr = locale === "ar";
  const defaultCurrency = workspace.defaultCurrency || "SAR";

  const [items, setItems] = useState<PrefilledTemplateItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [modFilter, setModFilter] = useState<"ALL" | TemplateModuleTag>("ALL");
  const [search, setSearch] = useState("");
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  // Form
  const [name, setName] = useState("");
  const [nameAr, setNameAr] = useState("");
  const [moduleTag, setModuleTag] = useState<TemplateModuleTag>("PURCHASE_INVOICE");
  const [description, setDescription] = useState("");
  const [defaultCategory, setDefaultCategory] = useState("");
  const [defaultTaxType, setDefaultTaxType] = useState<"EXCLUSIVE" | "INCLUSIVE" | "NO_TAX">("EXCLUSIVE");
  const [defaultTaxRate, setDefaultTaxRate] = useState("15");
  const [defaultPaymentMethod, setDefaultPaymentMethod] = useState("BANK_TRANSFER");
  const [defaultCurrencyVal, setDefaultCurrencyVal] = useState(defaultCurrency);
  const [defaultNotes, setDefaultNotes] = useState("");
  const [lineItems, setLineItems] = useState<PrefilledLineItem[]>([
    { description: "", qty: 1, unitPrice: 0 },
  ]);
  const [isDefault, setIsDefault] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/templates/prefilled", { cache: "no-store" });
      const data = await res.json();
      if (res.ok) setItems(Array.isArray(data.items) ? data.items : []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      if (modFilter !== "ALL" && item.module !== modFilter) return false;
      if (q) {
        const hay = `${item.name} ${item.nameAr} ${item.description} ${item.defaultCategory}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [items, modFilter, search]);

  const openAdd = () => {
    setEditingId(null);
    setName("");
    setNameAr("");
    setModuleTag("GENERAL");
    setDescription("");
    setDefaultCategory("");
    setDefaultTaxType("EXCLUSIVE");
    setDefaultTaxRate("15");
    setDefaultPaymentMethod("BANK_TRANSFER");
    setDefaultCurrencyVal(defaultCurrency);
    setDefaultNotes("");
    setLineItems([{ description: "", qty: 1, unitPrice: 0 }]);
    setIsDefault(false);
    setShowModal(true);
  };

  const openEdit = (item: PrefilledTemplateItem) => {
    setEditingId(item.id);
    setName(item.name);
    setNameAr(item.nameAr || "");
    setModuleTag(item.module);
    setDescription(item.description || "");
    setDefaultCategory(item.defaultCategory || "");
    setDefaultTaxType(item.defaultTaxType || "EXCLUSIVE");
    setDefaultTaxRate(String(item.defaultTaxRate ?? 15));
    setDefaultPaymentMethod(item.defaultPaymentMethod || "BANK_TRANSFER");
    setDefaultCurrencyVal(item.defaultCurrency || defaultCurrency);
    setDefaultNotes(item.defaultNotes || "");
    setLineItems(
      item.items?.length ? item.items : [{ description: "", qty: 1, unitPrice: 0 }]
    );
    setIsDefault(item.isDefault);
    setShowModal(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    try {
      const payload = {
        ...(editingId ? { id: editingId } : {}),
        name: name.trim(),
        nameAr: nameAr.trim() || name.trim(),
        module: moduleTag,
        description: description.trim(),
        defaultCategory: defaultCategory.trim() || "General",
        defaultTaxType,
        defaultTaxRate: defaultTaxType === "NO_TAX" ? 0 : Number(defaultTaxRate) || 0,
        defaultPaymentMethod,
        defaultCurrency: defaultCurrencyVal,
        defaultNotes: defaultNotes.trim(),
        items: lineItems.filter((li) => li.description.trim() !== ""),
        isDefault,
        isActive: true,
      };
      const res = await fetch("/api/templates/prefilled", {
        method: editingId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        setShowModal(false);
        await load();
      }
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (item: PrefilledTemplateItem) => {
    if (!window.confirm(isAr ? `حذف "${item.name}"؟` : `Delete "${item.name}"?`)) {
      return;
    }
    await fetch(`/api/templates/prefilled?id=${encodeURIComponent(item.id)}`, {
      method: "DELETE",
    });
    await load();
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            {isAr ? "القوالب المعبأة مسبقاً" : "Prefilled Templates"}
          </h1>
          <p className="mt-0.5 text-xs text-slate-500">
            {isAr
              ? "قوالب جاهزة للمشتريات والمصروفات والإيرادات والمبيعات والقوالب العامة مع إمكانية إنشاء قوالب مخصصة."
              : "Reusable prefilled templates for sales, purchase invoices, expenses, incomes, journals, and general vouchers."}
          </p>
        </div>
        <button
          type="button"
          onClick={openAdd}
          className="inline-flex items-center gap-1.5 rounded-xs bg-[#5cb071] px-4 py-2 text-xs font-semibold text-white hover:bg-[#4ea062]"
        >
          <Plus className="h-4 w-4" />
          <span>{isAr ? "إنشاء قالب جديد" : "Create New Template"}</span>
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xs border border-slate-200 bg-white p-3 shadow-2xs">
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setModFilter("ALL")}
            className={`rounded-xs px-2.5 py-1 text-xs font-semibold ${
              modFilter === "ALL"
                ? "bg-[#2b58c8] text-white"
                : "border border-slate-200 bg-slate-50 text-slate-700"
            }`}
          >
            {isAr ? "الكل" : "All"}
          </button>
          {(Object.keys(MODULE_META) as TemplateModuleTag[]).map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => setModFilter(key)}
              className={`rounded-xs px-2.5 py-1 text-xs font-semibold ${
                modFilter === key
                  ? "bg-[#2b58c8] text-white"
                  : "border border-slate-200 bg-slate-50 text-slate-700"
              }`}
            >
              {isAr ? MODULE_META[key].ar : MODULE_META[key].en}
            </button>
          ))}
        </div>

        <div className="relative">
          <Search className="pointer-events-none absolute start-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={isAr ? "بحث في القوالب..." : "Search templates..."}
            className="w-48 rounded-xs border border-slate-300 bg-white py-1 pe-2.5 ps-8 text-xs"
          />
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-16">
          <Loader2 className="h-5 w-5 animate-spin text-slate-400" />
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((item) => {
            const meta = MODULE_META[item.module] ?? MODULE_META.GENERAL;
            return (
              <div
                key={item.id}
                className="flex flex-col justify-between rounded-xs border border-slate-200 bg-white p-5 shadow-2xs"
              >
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <span className={`rounded-xs px-2 py-0.5 text-[10px] font-bold ${meta.cls}`}>
                      {isAr ? meta.ar : meta.en}
                    </span>
                    <div className="flex items-center gap-1">
                      {item.isDefault && (
                        <span className="rounded-xs bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700">
                          {isAr ? "افتراضي" : "Default"}
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => openEdit(item)}
                        className="rounded-xs p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-800"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDelete(item)}
                        className="rounded-xs p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <ClipboardCheck className="h-4 w-4 shrink-0 text-[#2b58c8]" />
                    <h3 className="text-sm font-bold text-slate-900">
                      {isAr && item.nameAr ? item.nameAr : item.name}
                    </h3>
                  </div>

                  <p className="text-xs text-slate-600">{item.description || "—"}</p>

                  <div className="grid grid-cols-2 gap-2 rounded-xs bg-slate-50 p-2.5 text-[11px] text-slate-600">
                    <span>
                      {isAr ? "التصنيف:" : "Category:"}{" "}
                      <strong className="text-slate-800">{item.defaultCategory}</strong>
                    </span>
                    <span>
                      {isAr ? "الضريبة:" : "Tax:"}{" "}
                      <strong className="text-slate-800">
                        {item.defaultTaxRate}% ({item.defaultTaxType})
                      </strong>
                    </span>
                    <span>
                      {isAr ? "الدفع:" : "Method:"}{" "}
                      <strong className="text-slate-800">{item.defaultPaymentMethod}</strong>
                    </span>
                    <span>
                      {isAr ? "البنود:" : "Items:"}{" "}
                      <strong className="text-slate-800">{item.items?.length ?? 0}</strong>
                    </span>
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3">
                  <span className="font-mono text-[11px] text-slate-400">
                    {item.defaultCurrency}
                  </span>
                  <Link
                    href={meta.href}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#2b58c8] hover:underline"
                  >
                    <span>{isAr ? "فتح في الوحدة" : "Open Module"}</span>
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <form
            onSubmit={handleSave}
            className="max-h-[92vh] w-full max-w-2xl space-y-4 overflow-y-auto rounded-lg bg-white p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-base font-bold text-slate-900">
                {editingId
                  ? isAr ? "تعديل قالب معبأ مسبقاً" : "Edit Prefilled Template"
                  : isAr ? "إنشاء قالب معبأ مسبقاً" : "Create New Prefilled Template"}
              </h3>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="rounded-xs p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className={`grid grid-cols-1 gap-3 ${arabicEnabled ? "sm:grid-cols-3" : "sm:grid-cols-2"}`}>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  {arabicEnabled ? (isAr ? "اسم القالب (EN)" : "Template Name (EN)") : "Template Name"} *
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full rounded-xs border border-slate-300 px-3 py-2 text-xs"
                />
              </div>
              {arabicEnabled && (
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    {isAr ? "اسم القالب (AR)" : "Template Name (AR)"}
                  </label>
                  <input
                    type="text"
                    dir="rtl"
                    value={nameAr}
                    onChange={(e) => setNameAr(e.target.value)}
                    className="w-full rounded-xs border border-slate-300 px-3 py-2 text-xs"
                  />
                </div>
              )}
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  {isAr ? "الوحدة" : "Module"}
                </label>
                <select
                  value={moduleTag}
                  onChange={(e) => setModuleTag(e.target.value as TemplateModuleTag)}
                  className="w-full rounded-xs border border-slate-300 bg-white px-3 py-2 text-xs"
                >
                  {(Object.keys(MODULE_META) as TemplateModuleTag[]).map((k) => (
                    <option key={k} value={k}>
                      {isAr ? MODULE_META[k].ar : MODULE_META[k].en}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  {isAr ? "التصنيف الافتراضي" : "Default Category"}
                </label>
                <input
                  type="text"
                  value={defaultCategory}
                  onChange={(e) => setDefaultCategory(e.target.value)}
                  className="w-full rounded-xs border border-slate-300 px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  {isAr ? "نوع الضريبة" : "Tax Type"}
                </label>
                <select
                  value={defaultTaxType}
                  onChange={(e) =>
                    setDefaultTaxType(e.target.value as typeof defaultTaxType)
                  }
                  className="w-full rounded-xs border border-slate-300 bg-white px-3 py-2 text-xs"
                >
                  <option value="EXCLUSIVE">Exclusive</option>
                  <option value="INCLUSIVE">Inclusive</option>
                  <option value="NO_TAX">No Tax</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  {isAr ? "نسبة الضريبة %" : "Tax Rate %"}
                </label>
                <input
                  type="number"
                  step="0.01"
                  value={defaultTaxRate}
                  onChange={(e) => setDefaultTaxRate(e.target.value)}
                  className="w-full rounded-xs border border-slate-300 px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  {isAr ? "العملة" : "Currency"}
                </label>
                <select
                  value={defaultCurrencyVal}
                  onChange={(e) => setDefaultCurrencyVal(e.target.value)}
                  className="w-full rounded-xs border border-slate-300 bg-white px-3 py-2 text-xs"
                >
                  {activeCurrencies.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.code}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                {isAr ? "الوصف" : "Description"}
              </label>
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full rounded-xs border border-slate-300 px-3 py-2 text-xs"
              />
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label className="text-xs font-semibold text-slate-700">
                  {isAr ? "البنود الافتراضية" : "Default Line Items"}
                </label>
                <button
                  type="button"
                  onClick={() =>
                    setLineItems((prev) => [
                      ...prev,
                      { description: "", qty: 1, unitPrice: 0 },
                    ])
                  }
                  className="text-xs font-semibold text-[#2b58c8] hover:underline"
                >
                  + {isAr ? "إضافة بند" : "Add Line"}
                </button>
              </div>
              <div className="space-y-2">
                {lineItems.map((li, idx) => (
                  <div key={idx} className="grid grid-cols-12 gap-2">
                    <input
                      type="text"
                      value={li.description}
                      onChange={(e) =>
                        setLineItems((prev) =>
                          prev.map((x, i) =>
                            i === idx ? { ...x, description: e.target.value } : x
                          )
                        )
                      }
                      placeholder={isAr ? "وصف البند" : "Item description"}
                      className="col-span-6 rounded-xs border border-slate-300 px-2.5 py-1.5 text-xs"
                    />
                    <input
                      type="number"
                      step="0.01"
                      value={li.qty}
                      onChange={(e) =>
                        setLineItems((prev) =>
                          prev.map((x, i) =>
                            i === idx ? { ...x, qty: Number(e.target.value) || 0 } : x
                          )
                        )
                      }
                      placeholder="Qty"
                      className="col-span-2 rounded-xs border border-slate-300 px-2 py-1.5 text-end text-xs"
                    />
                    <input
                      type="number"
                      step="0.01"
                      value={li.unitPrice}
                      onChange={(e) =>
                        setLineItems((prev) =>
                          prev.map((x, i) =>
                            i === idx
                              ? { ...x, unitPrice: Number(e.target.value) || 0 }
                              : x
                          )
                        )
                      }
                      placeholder="Price"
                      className="col-span-3 rounded-xs border border-slate-300 px-2 py-1.5 text-end text-xs"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setLineItems((prev) => prev.filter((_, i) => i !== idx))
                      }
                      className="col-span-1 text-slate-400 hover:text-rose-600"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  {isAr ? "طريقة الدفع" : "Payment Method"}
                </label>
                <select
                  value={defaultPaymentMethod}
                  onChange={(e) => setDefaultPaymentMethod(e.target.value)}
                  className="w-full rounded-xs border border-slate-300 bg-white px-3 py-2 text-xs"
                >
                  <option value="BANK_TRANSFER">Bank Transfer</option>
                  <option value="CASH">Cash</option>
                  <option value="CARD">Card</option>
                  <option value="CHEQUE">Cheque</option>
                  <option value="JOURNAL">Journal</option>
                </select>
              </div>
              <div className="flex items-end pb-1">
                <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-slate-700">
                  <input
                    type="checkbox"
                    checked={isDefault}
                    onChange={(e) => setIsDefault(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-[#2b58c8]"
                  />
                  <span>{isAr ? "تعيين كقالب افتراضي" : "Set as Default"}</span>
                </label>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                {isAr ? "الملاحظات الافتراضية" : "Default Notes"}
              </label>
              <textarea
                rows={2}
                value={defaultNotes}
                onChange={(e) => setDefaultNotes(e.target.value)}
                className="w-full rounded-xs border border-slate-300 px-3 py-2 text-xs"
              />
            </div>

            <div className="flex justify-end gap-2 border-t border-slate-200 pt-4">
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="rounded-xs border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                {t.common.cancel}
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-xs bg-[#5cb071] px-5 py-2 text-xs font-semibold text-white hover:bg-[#4ea062] disabled:opacity-60"
              >
                {t.common.save}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
