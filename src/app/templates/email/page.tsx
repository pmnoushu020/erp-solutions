"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Loader2, Mail, Pencil, Plus, Trash2, X } from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";
import { useWorkspace } from "@/components/WorkspaceProvider";
import type { EmailTemplateItem } from "@/lib/templates";

const MERGE_TAGS = [
  "{client_name}",
  "{supplier_name}",
  "{invoice_number}",
  "{document_number}",
  "{total}",
  "{currency}",
  "{due_date}",
  "{company_name}",
];

export default function EmailTemplatesPage() {
  const { locale, t } = useLanguage();
  const { arabicEnabled } = useWorkspace();
  const isAr = locale === "ar";

  const [items, setItems] = useState<EmailTemplateItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  const [name, setName] = useState("");
  const [nameAr, setNameAr] = useState("");
  const [eventKey, setEventKey] = useState("GENERAL");
  const [subject, setSubject] = useState("");
  const [subjectAr, setSubjectAr] = useState("");
  const [body, setBody] = useState("");
  const [bodyAr, setBodyAr] = useState("");
  const [isDefault, setIsDefault] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/templates/email", { cache: "no-store" });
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
    setName("");
    setNameAr("");
    setEventKey("GENERAL");
    setSubject("");
    setSubjectAr("");
    setBody("");
    setBodyAr("");
    setIsDefault(false);
    setShowModal(true);
  };

  const openEdit = (item: EmailTemplateItem) => {
    setEditingId(item.id);
    setName(item.name);
    setNameAr(item.nameAr || "");
    setEventKey(item.eventKey || "GENERAL");
    setSubject(item.subject);
    setSubjectAr(item.subjectAr || "");
    setBody(item.body);
    setBodyAr(item.bodyAr || "");
    setIsDefault(item.isDefault);
    setShowModal(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !subject.trim()) return;
    setSaving(true);
    try {
      const res = await fetch("/api/templates/email", {
        method: editingId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(editingId ? { id: editingId } : {}),
          name: name.trim(),
          nameAr: nameAr.trim() || name.trim(),
          eventKey,
          subject: subject.trim(),
          subjectAr: subjectAr.trim() || subject.trim(),
          body,
          bodyAr: bodyAr || body,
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

  const handleDelete = async (item: EmailTemplateItem) => {
    if (!window.confirm(isAr ? `حذف "${item.name}"؟` : `Delete "${item.name}"?`)) return;
    await fetch(`/api/templates/email?id=${encodeURIComponent(item.id)}`, {
      method: "DELETE",
    });
    await load();
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            {isAr ? "قوالب البريد الإلكتروني" : "Email Templates"}
          </h1>
          <p className="mt-0.5 text-xs text-slate-500">
            {isAr
              ? "إدارة قوالب البريد الإلكتروني للفواتير والمشتريات والمدفوعات والتنبيهات العامة."
              : "Customize email templates for invoices, purchase documents, payment receipts, reminders, and general notices."}
          </p>
        </div>

        <button
          type="button"
          onClick={openAdd}
          className="inline-flex items-center gap-1.5 rounded-xs bg-[#5cb071] px-4 py-2 text-xs font-semibold text-white hover:bg-[#4ea062]"
        >
          <Plus className="h-4 w-4" />
          <span>{isAr ? "إنشاء قالب بريد جديد" : "Create Email Template"}</span>
        </button>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-16">
          <Loader2 className="h-5 w-5 animate-spin text-slate-400" />
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {items.map((item) => (
            <div
              key={item.id}
              className="rounded-xs border border-slate-200 bg-white p-5 shadow-2xs space-y-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Mail className="h-4 w-4 text-[#2b58c8]" />
                  <div>
                    <h2 className="text-sm font-bold text-slate-900">
                      {isAr && item.nameAr ? item.nameAr : item.name}
                    </h2>
                    <span className="font-mono text-[10px] text-slate-400">
                      {item.eventKey}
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

              <div className="rounded-xs border border-slate-100 bg-slate-50 p-3 text-xs space-y-1.5">
                <p className="font-semibold text-slate-800">
                  {isAr ? "الموضوع:" : "Subject:"}{" "}
                  {isAr && item.subjectAr ? item.subjectAr : item.subject}
                </p>
                <p className="whitespace-pre-line text-slate-600">
                  {isAr && item.bodyAr ? item.bodyAr : item.body}
                </p>
              </div>
            </div>
          ))}
        </div>
      )}

      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <form
            onSubmit={handleSave}
            className="max-h-[92vh] w-full max-w-2xl space-y-4 overflow-y-auto rounded-lg bg-white p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-base font-bold text-slate-900">
                {editingId
                  ? isAr ? "تعديل قالب البريد" : "Edit Email Template"
                  : isAr ? "إنشاء قالب بريد جديد" : "Create New Email Template"}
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
                  {isAr ? "الحدث المرتبط" : "Event"}
                </label>
                <select
                  value={eventKey}
                  onChange={(e) => setEventKey(e.target.value)}
                  className="w-full rounded-xs border border-slate-300 bg-white px-3 py-2 text-xs"
                >
                  <option value="INVOICE_CREATED">Sales Invoice Sent</option>
                  <option value="INVOICE_OVERDUE">Overdue Invoice Reminder</option>
                  <option value="PURCHASE_CREATED">Purchase Bill / PO</option>
                  <option value="PAYMENT_RECEIVED">Payment Receipt</option>
                  <option value="EXPENSE_APPROVED">Expense Voucher</option>
                  <option value="GENERAL">General Notification</option>
                </select>
              </div>
            </div>

            <div className="rounded-xs border border-blue-100 bg-blue-50/40 p-2.5 text-[11px]">
              <p className="mb-1.5 font-semibold text-slate-700">
                {isAr ? "المتغيرات المتاحة (اضغط للإدراج في النص):" : "Merge Tags (click to insert into body):"}
              </p>
              <div className="flex flex-wrap gap-1.5">
                {MERGE_TAGS.map((tag) => (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => setBody((prev) => `${prev}${prev ? " " : ""}${tag}`)}
                    className="rounded-xs border border-blue-200 bg-white px-2 py-0.5 font-mono text-[10px] font-semibold text-[#2b58c8] hover:bg-blue-50"
                  >
                    {tag}
                  </button>
                ))}
              </div>
            </div>

            <div className={`grid grid-cols-1 gap-3 ${arabicEnabled ? "sm:grid-cols-2" : ""}`}>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  {arabicEnabled ? (isAr ? "الموضوع (EN)" : "Subject (EN)") : "Subject"} *
                </label>
                <input
                  type="text"
                  required
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  className="w-full rounded-xs border border-slate-300 px-3 py-2 text-xs"
                />
              </div>
              {arabicEnabled && (
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    {isAr ? "الموضوع (AR)" : "Subject (AR)"}
                  </label>
                  <input
                    type="text"
                    dir="rtl"
                    value={subjectAr}
                    onChange={(e) => setSubjectAr(e.target.value)}
                    className="w-full rounded-xs border border-slate-300 px-3 py-2 text-xs"
                  />
                </div>
              )}
            </div>

            <div className={`grid grid-cols-1 gap-3 ${arabicEnabled ? "sm:grid-cols-2" : ""}`}>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  {arabicEnabled ? (isAr ? "النص (EN)" : "Body (EN)") : "Body"}
                </label>
                <textarea
                  rows={5}
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  className="w-full rounded-xs border border-slate-300 px-3 py-2 text-xs"
                />
              </div>
              {arabicEnabled && (
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    {isAr ? "النص (AR)" : "Body (AR)"}
                  </label>
                  <textarea
                    rows={5}
                    dir="rtl"
                    value={bodyAr}
                    onChange={(e) => setBodyAr(e.target.value)}
                    className="w-full rounded-xs border border-slate-300 px-3 py-2 text-xs"
                  />
                </div>
              )}
            </div>

            <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-slate-700">
              <input
                type="checkbox"
                checked={isDefault}
                onChange={(e) => setIsDefault(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-[#2b58c8]"
              />
              <span>{isAr ? "تعيين كقالب افتراضي لهذا الحدث" : "Set as Default for Event"}</span>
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
