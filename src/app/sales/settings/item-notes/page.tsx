"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  CheckCircle2,
  FileText,
  Plus,
  Trash2,
  Pencil,
  Save,
  X,
  Loader2,
} from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";
import { useWorkspace } from "@/components/WorkspaceProvider";

interface ItemNoteRecord {
  id: string;
  title: string;
  content: string;
  contentAr: string | null;
  isActive: boolean;
}

export default function ItemNotesSettingsPage() {
  const { t, locale } = useLanguage();
  const { workspace, refreshWorkspace, arabicEnabled } = useWorkspace();
  const isAr = locale === "ar";

  const [enableItemNotes, setEnableItemNotes] = useState(
    Boolean(workspace.enableItemNotes)
  );
  const [notes, setNotes] = useState<ItemNoteRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [savingToggle, setSavingToggle] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Add/Edit form state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [contentAr, setContentAr] = useState("");
  const [savingNote, setSavingNote] = useState(false);

  const loadItemNotes = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/sales-settings/item-notes", {
        cache: "no-store",
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to load item notes.");
        return;
      }
      setEnableItemNotes(Boolean(data.enableItemNotes));
      setNotes(Array.isArray(data.notes) ? data.notes : []);
    } catch {
      setError("Network error while loading item notes.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadItemNotes();
  }, [loadItemNotes]);

  const showNotice = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice(null), 3000);
  };

  const handleToggleChange = async (enabled: boolean) => {
    setEnableItemNotes(enabled);
    setSavingToggle(true);
    setError(null);
    try {
      const res = await fetch("/api/workspace", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ enableItemNotes: enabled }),
      });
      const data = await res.json();
      if (!res.ok) {
        setEnableItemNotes(!enabled);
        setError(data.error || "Failed to update item notes setting.");
        return;
      }
      await refreshWorkspace();
      showNotice(
        enabled
          ? isAr
            ? "تم تفعيل ملاحظات الأصناف."
            : "Item notes enabled."
          : isAr
            ? "تم تعطيل ملاحظات الأصناف."
            : "Item notes disabled."
      );
    } catch {
      setEnableItemNotes(!enabled);
      setError("Network error while updating item notes setting.");
    } finally {
      setSavingToggle(false);
    }
  };

  const resetForm = () => {
    setEditingId(null);
    setTitle("");
    setContent("");
    setContentAr("");
  };

  const handleSaveNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !content.trim()) {
      setError(
        isAr
          ? "يرجى إدخال عنوان الملاحظة ونصها."
          : "Please enter both a title and note content."
      );
      return;
    }

    setSavingNote(true);
    setError(null);
    try {
      const url = editingId
        ? `/api/sales-settings/item-notes/${editingId}`
        : "/api/sales-settings/item-notes";
      const method = editingId ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          content: content.trim(),
          contentAr: contentAr.trim() || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to save item note.");
        return;
      }
      resetForm();
      await loadItemNotes();
      showNotice(
        editingId
          ? isAr
            ? "تم تحديث الملاحظة."
            : "Item note updated."
          : isAr
            ? "تمت إضافة الملاحظة."
            : "Item note added."
      );
    } catch {
      setError("Network error while saving item note.");
    } finally {
      setSavingNote(false);
    }
  };

  const handleEdit = (note: ItemNoteRecord) => {
    setEditingId(note.id);
    setTitle(note.title);
    setContent(note.content);
    setContentAr(note.contentAr ?? "");
  };

  const handleDelete = async (id: string) => {
    if (
      !window.confirm(
        isAr ? "هل تريد حذف ملاحظة الصنف هذه؟" : "Delete this item note?"
      )
    ) {
      return;
    }
    setError(null);
    try {
      const res = await fetch(`/api/sales-settings/item-notes/${id}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(data.error || "Failed to delete item note.");
        return;
      }
      if (editingId === id) resetForm();
      await loadItemNotes();
      showNotice(isAr ? "تم حذف الملاحظة." : "Item note deleted.");
    } catch {
      setError("Network error while deleting item note.");
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            {t.salesSettings.cards.itemNotes.title}
          </h1>
          <p className="mt-1 text-base text-slate-600">
            {t.salesSettings.cards.itemNotes.desc}
          </p>
        </div>

        <Link
          href="/sales/settings"
          className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          <ArrowLeft className="h-4 w-4 rtl:rotate-180" />
          <span>{t.salesSettings.invoicingForm.backToSalesSettings}</span>
        </Link>
      </div>

      {error && (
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

      {/* Enable / Disable Radio Group Card */}
      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-800">
              <FileText className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">
                {isAr ? "تفعيل ملاحظات الأصناف" : "Item Notes Status"}
              </h2>
              <p className="mt-0.5 text-sm text-slate-600">
                {isAr
                  ? "اختر ما إذا كنت تريد إظهار ملاحظات الأصناف داخل بنود الفواتير والطباعة."
                  : "Choose whether to enable item notes on invoice line items and printed documents."}
              </p>
            </div>
          </div>
          {savingToggle && (
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              {t.common.saving}
            </span>
          )}
        </div>

        <fieldset
          className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2"
          disabled={savingToggle}
        >
          <legend className="sr-only">
            {isAr ? "حالة ملاحظات الأصناف" : "Item notes enable or disable"}
          </legend>

          <label
            className={`flex cursor-pointer items-start gap-3 rounded-xl border-2 p-4 transition ${
              enableItemNotes
                ? "border-emerald-600 bg-emerald-50/50"
                : "border-slate-200 bg-white hover:border-slate-300"
            }`}
          >
            <input
              type="radio"
              name="enableItemNotes"
              value="enabled"
              checked={enableItemNotes === true}
              onChange={() => handleToggleChange(true)}
              className="mt-0.5 h-4 w-4 border-slate-300 text-emerald-600 focus:ring-emerald-500"
            />
            <div>
              <p className="text-sm font-bold text-slate-900">
                {t.salesSettings.invoicingForm.enabled}
              </p>
              <p className="mt-0.5 text-xs text-slate-600">
                {isAr
                  ? "إظهار حقل ملاحظة الصنف في الفواتير وإمكانية اختيار ملاحظات جاهزة."
                  : "Show an item note input on invoice line items with quick preset selection."}
              </p>
            </div>
          </label>

          <label
            className={`flex cursor-pointer items-start gap-3 rounded-xl border-2 p-4 transition ${
              !enableItemNotes
                ? "border-slate-900 bg-slate-50"
                : "border-slate-200 bg-white hover:border-slate-300"
            }`}
          >
            <input
              type="radio"
              name="enableItemNotes"
              value="disabled"
              checked={enableItemNotes === false}
              onChange={() => handleToggleChange(false)}
              className="mt-0.5 h-4 w-4 border-slate-300 text-slate-900 focus:ring-slate-700"
            />
            <div>
              <p className="text-sm font-bold text-slate-900">
                {t.salesSettings.invoicingForm.disabled}
              </p>
              <p className="mt-0.5 text-xs text-slate-600">
                {isAr
                  ? "إخفاء ملاحظات الأصناف من نموذج الفاتورة."
                  : "Hide item notes from invoice line items."}
              </p>
            </div>
          </label>
        </fieldset>
      </div>

      {/* Reusable Preset Item Notes Manager */}
      <div
        className={`space-y-5 rounded-xl border border-slate-200 bg-white p-6 shadow-xs transition ${
          enableItemNotes ? "opacity-100" : "opacity-65"
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              {isAr ? "قوالب ملاحظات الأصناف" : "Preset Item Notes"}
            </h2>
            <p className="text-sm text-slate-600">
              {isAr
                ? "أنشئ ملاحظات جاهزة لاستخدامها سريعاً في بنود الفواتير."
                : "Create reusable notes that can be picked quickly on invoice line items."}
            </p>
          </div>
          {!enableItemNotes && (
            <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">
              {t.salesSettings.invoicingForm.disabled}
            </span>
          )}
        </div>

        <form
          onSubmit={handleSaveNote}
          className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4"
        >
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                {isAr ? "عنوان الملاحظة" : "Note Title"} *
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={isAr ? "مثال: الضمان" : "e.g. Warranty"}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                {arabicEnabled ? (isAr ? "النص (إنجليزي)" : "Content (EN)") : "Note Content"} *
              </label>
              <input
                type="text"
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder="Includes 12-month standard warranty"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none"
              />
            </div>
          </div>
          {arabicEnabled && (
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                {isAr ? "النص (عربي - اختياري)" : "Content (AR - Optional)"}
              </label>
              <input
                type="text"
                dir="rtl"
                value={contentAr}
                onChange={(e) => setContentAr(e.target.value)}
                placeholder="يشمل ضمان قياسي لمدة 12 شهراً"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none"
              />
            </div>
          )}
          <div className="flex flex-wrap justify-end gap-2">
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <X className="h-3.5 w-3.5" />
                <span>{t.common.cancel}</span>
              </button>
            )}
            <button
              type="submit"
              disabled={savingNote}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
            >
              {editingId ? (
                <Save className="h-3.5 w-3.5" />
              ) : (
                <Plus className="h-3.5 w-3.5" />
              )}
              <span>
                {savingNote
                  ? t.common.saving
                  : editingId
                    ? isAr
                      ? "تحديث الملاحظة"
                      : "Update Note"
                    : isAr
                      ? "إضافة ملاحظة"
                      : "Add Note"}
              </span>
            </button>
          </div>
        </form>

        {loading ? (
          <div className="py-6 text-center text-sm text-slate-500">
            {t.common.loading}
          </div>
        ) : notes.length === 0 ? (
          <div className="rounded-lg border border-dashed border-slate-200 py-8 text-center text-sm text-slate-500">
            {isAr
              ? "لا توجد ملاحظات أصناف محفوظة بعد."
              : "No preset item notes saved yet."}
          </div>
        ) : (
          <div className="divide-y divide-slate-100 rounded-xl border border-slate-200">
            {notes.map((note) => (
              <div
                key={note.id}
                className="flex flex-wrap items-start justify-between gap-3 p-4"
              >
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-bold text-slate-900">
                    {note.title}
                  </p>
                  <p className="mt-0.5 text-sm text-slate-700">
                    {isAr && note.contentAr ? note.contentAr : note.content}
                  </p>
                  {note.contentAr && (
                    <p className="mt-0.5 text-xs text-slate-500">
                      {isAr ? note.content : note.contentAr}
                    </p>
                  )}
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleEdit(note)}
                    className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                    title={t.common.edit}
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(note.id)}
                    className="rounded-lg border border-rose-200 bg-rose-50 p-1.5 text-rose-600 hover:bg-rose-100"
                    title={t.common.delete}
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
