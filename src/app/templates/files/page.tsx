"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  CloudUpload,
  Download,
  FileText,
  FolderOpen,
  Loader2,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";
import type { ManagedFileItem } from "@/lib/templates";

const MAX_FILE_BYTES = 2 * 1024 * 1024;

export default function ManageTemplateFilesPage() {
  const { locale, t } = useLanguage();
  const isAr = locale === "ar";
  const fileRef = useRef<HTMLInputElement | null>(null);

  const [items, setItems] = useState<ManagedFileItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [catFilter, setCatFilter] = useState("ALL");
  const [error, setError] = useState<string | null>(null);

  const [showModal, setShowModal] = useState(false);
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<ManagedFileItem["category"]>("GENERAL");
  const [notes, setNotes] = useState("");
  const [fileDraft, setFileDraft] = useState<{
    fileName: string;
    mimeType: string;
    size: number;
    dataUrl: string;
  } | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/templates/files", { cache: "no-store" });
      const data = await res.json();
      if (res.ok) setItems(Array.isArray(data.items) ? data.items : []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handlePickFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    if (f.size > MAX_FILE_BYTES) {
      setError(isAr ? "الحد الأقصى لحجم الملف 2 ميجابايت" : "File exceeds 2 MB limit.");
      return;
    }
    setError(null);
    const reader = new FileReader();
    reader.onload = () => {
      setFileDraft({
        fileName: f.name,
        mimeType: f.type || "application/octet-stream",
        size: f.size,
        dataUrl: String(reader.result || ""),
      });
      if (!title.trim()) setTitle(f.name.replace(/\.[^.]+$/, ""));
    };
    reader.readAsDataURL(f);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !fileDraft) {
      setError(isAr ? "يرجى اختيار ملف وإدخال العنوان" : "Please choose a file and enter a title.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/templates/files", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          category,
          notes: notes.trim(),
          ...fileDraft,
        }),
      });
      if (res.ok) {
        setShowModal(false);
        setTitle("");
        setNotes("");
        setFileDraft(null);
        await load();
      }
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (item: ManagedFileItem) => {
    if (!window.confirm(isAr ? `حذف "${item.title}"؟` : `Delete "${item.title}"?`)) return;
    await fetch(`/api/templates/files?id=${encodeURIComponent(item.id)}`, {
      method: "DELETE",
    });
    await load();
  };

  const filtered =
    catFilter === "ALL" ? items : items.filter((i) => i.category === catFilter);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            {isAr ? "إدارة الملفات والمستندات" : "Manage Files / Documents"}
          </h1>
          <p className="mt-0.5 text-xs text-slate-500">
            {isAr
              ? "مكتبة المستندات والملفات الجاهزة والترويسات الرسمية والعقود عبر جميع الأقسام."
              : "Central library for company letterheads, contracts, stamps, and reusable document templates."}
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setError(null);
            setShowModal(true);
          }}
          className="inline-flex items-center gap-1.5 rounded-xs bg-[#5cb071] px-4 py-2 text-xs font-semibold text-white hover:bg-[#4ea062]"
        >
          <Plus className="h-4 w-4" />
          <span>{isAr ? "رفع ملف / مستند" : "Upload Document Template"}</span>
        </button>
      </div>

      {/* Category Filter */}
      <div className="flex flex-wrap gap-1.5 rounded-xs border border-slate-200 bg-white p-3 shadow-2xs">
        {["ALL", "GENERAL", "SALES", "PURCHASES", "FINANCE", "ACCOUNTING", "EMPLOYEES"].map(
          (cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCatFilter(cat)}
              className={`rounded-xs px-3 py-1 text-xs font-semibold ${
                catFilter === cat
                  ? "bg-[#2b58c8] text-white"
                  : "border border-slate-200 bg-slate-50 text-slate-700"
              }`}
            >
              {cat}
            </button>
          )
        )}
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-16">
          <Loader2 className="h-5 w-5 animate-spin text-slate-400" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-xs border border-dashed border-slate-300 bg-white py-14 text-center">
          <FolderOpen className="mx-auto h-8 w-8 text-slate-300" />
          <p className="mt-2 text-xs font-medium text-slate-500">
            {isAr
              ? 'لا توجد ملفات مرفوعة بعد. اضغط على "رفع ملف / مستند" لإضافة ترويسة أو عقد أو نموذج.'
              : 'No uploaded documents yet. Click "Upload Document Template" to store reusable files.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((item) => (
            <div
              key={item.id}
              className="flex flex-col justify-between rounded-xs border border-slate-200 bg-white p-4 shadow-2xs space-y-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2.5">
                  <FileText className="h-5 w-5 shrink-0 text-[#2b58c8]" />
                  <div className="min-w-0">
                    <h3 className="truncate text-sm font-bold text-slate-900">
                      {item.title}
                    </h3>
                    <p className="truncate text-[11px] text-slate-500">
                      {item.fileName} · {Math.max(1, Math.round(item.size / 1024))} KB
                    </p>
                  </div>
                </div>
                <span className="rounded-xs bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-600">
                  {item.category}
                </span>
              </div>

              {item.notes && <p className="text-xs text-slate-600">{item.notes}</p>}

              <div className="flex items-center justify-between border-t border-slate-100 pt-2.5 text-xs">
                <span className="font-mono text-[11px] text-slate-400">
                  {item.uploadedAt.slice(0, 10)}
                </span>
                <div className="flex items-center gap-2">
                  <a
                    href={item.dataUrl}
                    download={item.fileName}
                    className="inline-flex items-center gap-1 font-semibold text-[#2b58c8] hover:underline"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>{isAr ? "تنزيل" : "Download"}</span>
                  </a>
                  <button
                    type="button"
                    onClick={() => void handleDelete(item)}
                    className="text-slate-400 hover:text-rose-600"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <form
            onSubmit={handleSave}
            className="w-full max-w-md space-y-4 rounded-lg bg-white p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-base font-bold text-slate-900">
                {isAr ? "رفع ملف / قالب مستند" : "Upload File / Document Template"}
              </h3>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="rounded-xs p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {error && (
              <p className="rounded-xs border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                {error}
              </p>
            )}

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                {isAr ? "عنوان المستند" : "Document Title"} *
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full rounded-xs border border-slate-300 px-3 py-2 text-xs"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                {isAr ? "القسم" : "Category"}
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as ManagedFileItem["category"])}
                className="w-full rounded-xs border border-slate-300 bg-white px-3 py-2 text-xs"
              >
                <option value="GENERAL">General</option>
                <option value="SALES">Sales</option>
                <option value="PURCHASES">Purchases</option>
                <option value="FINANCE">Finance</option>
                <option value="ACCOUNTING">Accounting</option>
                <option value="EMPLOYEES">Employees</option>
              </select>
            </div>

            <div>
              <input
                ref={fileRef}
                type="file"
                onChange={handlePickFile}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="flex w-full items-center justify-center gap-2 rounded-xs border border-dashed border-slate-300 bg-slate-50 px-4 py-5 text-xs font-medium text-slate-600 hover:border-[#2b58c8]"
              >
                <CloudUpload className="h-4 w-4 text-[#2b58c8]" />
                <span>
                  {fileDraft
                    ? `${fileDraft.fileName} (${Math.max(1, Math.round(fileDraft.size / 1024))} KB)`
                    : isAr
                      ? "اختر ملفاً من جهازك (حد أقصى 2 ميجابايت)"
                      : "Select file from computer (max 2 MB)"}
                </span>
              </button>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                {isAr ? "ملاحظات" : "Notes"}
              </label>
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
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
