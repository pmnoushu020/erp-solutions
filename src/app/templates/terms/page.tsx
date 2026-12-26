"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Loader2, Pencil, Plus, Scale, Trash2, X } from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";
import { useWorkspace } from "@/components/WorkspaceProvider";
import type { TermsTemplateItem } from "@/lib/templates";

const MOD_LABELS: Record<TermsTemplateItem["module"], { en: string; ar: string }> = {
  SALES_INVOICE: { en: "Sales Invoices", ar: "فواتير المبيعات" },
  ESTIMATE: { en: "Estimates / Quotations", ar: "عروض الأسعار" },
  PURCHASE_INVOICE: { en: "Purchase Invoices", ar: "فواتير المشتريات" },
  REFUND: { en: "Refunds & Returns", ar: "المرتجعات والاسترداد" },
  GENERAL: { en: "General Commercial Terms", ar: "شروط تجارية عامة" },
};

export default function TermsAndConditionsPage() {
  const { locale, t } = useLanguage();
  const { arabicEnabled } = useWorkspace();
  const isAr = locale === "ar";

  const [items, setItems] = useState<TermsTemplateItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  const [title, setTitle] = useState("");
  const [titleAr, setTitleAr] = useState("");
  const [mod, setMod] = useState<TermsTemplateItem["module"]>("SALES_INVOICE");
  const [content, setContent] = useState("");
  const [contentAr, setContentAr] = useState("");
  const [isDefault, setIsDefault] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/templates/terms", { cache: "no-store" });
      const data = await res.json();
      if (res.ok) setItems(Array.isArray(data.items) ? data.items : []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const openAdd = () => {
    setEditingId(null);
    setTitle("");
    setTitleAr("");
    setMod("GENERAL");
    setContent("");
    setContentAr("");
    setIsDefault(false);
    setShowModal(true);
  };

  const openEdit = (item: TermsTemplateItem) => {
    setEditingId(item.id);
    setTitle(item.title);
    setTitleAr(item.titleAr || "");
    setMod(item.module);
    setContent(item.content);
    setContentAr(item.contentAr || "");
    setIsDefault(item.isDefault);
    setShowModal(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !content.trim()) return;
    setSaving(true);
    try {
      const res = await fetch("/api/templates/terms", {
        method: editingId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(editingId ? { id: editingId } : {}),
          title: title.trim(),
          titleAr: titleAr.trim() || title.trim(),
          module: mod,
          content: content.trim(),
          contentAr: contentAr.trim() || content.trim(),
          isDefault,
          isActive: true,
        }),
      });
      if (res.ok) {
        setShowModal(false);
        await load();
      }
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (item: TermsTemplateItem) => {
    if (!window.confirm(isAr ? `حذف "${item.title}"؟` : `Delete "${item.title}"?`)) return;
    await fetch(`/api/templates/terms?id=${encodeURIComponent(item.id)}`, {
      method: "DELETE",
    });
    await load();
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            {isAr ? "الشروط والأحكام" : "Terms & Conditions"}
          </h1>
          <p className="mt-0.5 text-xs text-slate-500">
            {isAr
              ? "إدارة قوالب الشروط والأحكام الافتراضية للمبيعات والمشتريات وعروض الأسعار والقوالب العامة."
              : "Manage reusable Terms & Conditions templates synced with sales invoices, estimates, purchases, and general documents."}
          </p>
        </div>

        <button
          type="button"
          onClick={openAdd}
          className="inline-flex items-center gap-1.5 rounded-xs bg-[#5cb071] px-4 py-2 text-xs font-semibold text-white hover:bg-[#4ea062]"
        >
          <Plus className="h-4 w-4" />
          <span>{isAr ? "إضافة شروط جديدة" : "Create Terms Template"}</span>
        </button>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-16">
          <Loader2 className="h-5 w-5 animate-spin text-slate-400" />
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {items.map((item) => {
            const lbl = MOD_LABELS[item.module] ?? MOD_LABELS.GENERAL;
            return (
              <div
                key={item.id}
                className="rounded-xs border border-slate-200 bg-white p-5 shadow-2xs space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Scale className="h-4 w-4 text-[#2b58c8]" />
                    <div>
                      <h2 className="text-sm font-bold text-slate-900">
                        {isAr && item.titleAr ? item.titleAr : item.title}
                      </h2>
                      <span className="text-[11px] text-slate-500">
                        {isAr ? lbl.ar : lbl.en}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    {item.isDefault && (
                      <span className="rounded-xs bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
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

                <p className="whitespace-pre-line rounded-xs border border-slate-100 bg-slate-50 p-3 text-xs leading-relaxed text-slate-700">
                  {isAr && item.contentAr ? item.contentAr : item.content}
                </p>
              </div>
            );
          })}
        </div>
      )}

      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <form
            onSubmit={handleSave}
            className="w-full max-w-xl space-y-4 rounded-lg bg-white p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-base font-bold text-slate-900">
                {editingId
                  ? isAr ? "تعديل الشروط والأحكام" : "Edit Terms & Conditions"
                  : isAr ? "إضافة قالب شروط وأحكام" : "Create Terms & Conditions"}
              </h3>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="rounded-xs p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  {arabicEnabled ? (isAr ? "العنوان (EN)" : "Title (EN)") : "Title"} *
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full rounded-xs border border-slate-300 px-3 py-2 text-xs"
                />
              </div>
              {arabicEnabled && (
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    {isAr ? "العنوان (AR)" : "Title (AR)"}
                  </label>
                  <input
                    type="text"
                    dir="rtl"
                    value={titleAr}
                    onChange={(e) => setTitleAr(e.target.value)}
                    className="w-full rounded-xs border border-slate-300 px-3 py-2 text-xs"
                  />
                </div>
              )}
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  {isAr ? "المستند المرتبط" : "Document Type"}
                </label>
                <select
                  value={mod}
                  onChange={(e) => setMod(e.target.value as TermsTemplateItem["module"])}
                  className="w-full rounded-xs border border-slate-300 bg-white px-3 py-2 text-xs"
                >
                  {(Object.keys(MOD_LABELS) as TermsTemplateItem["module"][]).map((k) => (
                    <option key={k} value={k}>
                      {isAr ? MOD_LABELS[k].ar : MOD_LABELS[k].en}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                {arabicEnabled ? (isAr ? "نص الشروط (EN)" : "Terms Text (EN)") : "Terms Text"} *
              </label>
              <textarea
                rows={4}
                required
                value={content}
                onChange={(e) => setContent(e.target.value)}
                className="w-full rounded-xs border border-slate-300 px-3 py-2 text-xs"
              />
            </div>

            {arabicEnabled && (
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  {isAr ? "نص الشروط (AR)" : "Terms Text (AR)"}
                </label>
                <textarea
                  rows={4}
                  dir="rtl"
                  value={contentAr}
                  onChange={(e) => setContentAr(e.target.value)}
                  className="w-full rounded-xs border border-slate-300 px-3 py-2 text-xs"
                />
              </div>
            )}

            <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-slate-700">
              <input
                type="checkbox"
                checked={isDefault}
                onChange={(e) => setIsDefault(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-[#2b58c8]"
              />
              <span>
                {isAr
                  ? "تعيين كافتراضي (يُحدّث شروط الفواتير تلقائياً)"
                  : "Set as Default (syncs with Default Sales Invoice Terms)"}
              </span>
            </label>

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
