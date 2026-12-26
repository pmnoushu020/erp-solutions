"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  LineChart,
  Plus,
  ArrowUpDown,
  Pencil,
  Trash2,
  X,
  CheckCircle2,
  Loader2,
  FolderTree,
} from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";
import { useWorkspace } from "@/components/WorkspaceProvider";

interface CategoryRecord {
  id: string;
  name: string;
  nameAr: string | null;
  parentId: string | null;
  description: string | null;
  isActive: boolean;
  createdAt: string;
  parent: { id: string; name: string; nameAr: string | null } | null;
  _count: { children: number };
}

type SortMode = "NAME_ASC" | "NAME_DESC" | "NEWEST";

const PAGE_SIZE = 10;

export default function ClientCategoriesPage() {
  const { t, locale } = useLanguage();
  const { arabicEnabled } = useWorkspace();
  const isAr = locale === "ar";

  const [categories, setCategories] = useState<CategoryRecord[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkOpen, setBulkOpen] = useState(false);
  const bulkRef = useRef<HTMLDivElement>(null);

  // Filter draft & applied state
  const [draftNameFilter, setDraftNameFilter] = useState("ALL");
  const [draftParentFilter, setDraftParentFilter] = useState("ALL");
  const [nameFilter, setNameFilter] = useState("ALL");
  const [parentFilter, setParentFilter] = useState("ALL");

  const [sortMode, setSortMode] = useState<SortMode>("NAME_ASC");
  const [page, setPage] = useState(1);
  const [showStats, setShowStats] = useState(false);

  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Add / Edit Category Modal
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formName, setFormName] = useState("");
  const [formNameAr, setFormNameAr] = useState("");
  const [formParentId, setFormParentId] = useState("");
  const [formDescription, setFormDescription] = useState("");
  const [formIsActive, setFormIsActive] = useState(true);
  const [saving, setSaving] = useState(false);

  const loadCategories = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/client-settings/categories", {
        cache: "no-store",
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to load categories.");
        return;
      }
      setCategories(Array.isArray(data.categories) ? data.categories : []);
    } catch {
      setError("Network error while loading categories.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCategories();
  }, [loadCategories]);

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (bulkRef.current && !bulkRef.current.contains(e.target as Node)) {
        setBulkOpen(false);
      }
    };
    document.addEventListener("mousedown", onOutside);
    return () => document.removeEventListener("mousedown", onOutside);
  }, []);

  const showNotice = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice(null), 3000);
  };

  const filtered = useMemo(() => {
    let list = categories.filter((c) => {
      if (nameFilter !== "ALL" && c.id !== nameFilter) return false;
      if (parentFilter === "ROOT" && c.parentId !== null) return false;
      if (
        parentFilter !== "ALL" &&
        parentFilter !== "ROOT" &&
        c.parentId !== parentFilter
      ) {
        return false;
      }
      return true;
    });

    list = [...list].sort((a, b) => {
      if (sortMode === "NAME_DESC") return b.name.localeCompare(a.name);
      if (sortMode === "NEWEST") {
        return (
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        );
      }
      return a.name.localeCompare(b.name);
    });

    return list;
  }, [categories, nameFilter, parentFilter, sortMode]);

  const totalCount = filtered.length;
  const totalPages = totalCount === 0 ? 0 : Math.ceil(totalCount / PAGE_SIZE);
  const safePage = totalPages === 0 ? 0 : Math.min(page, totalPages);
  const startIdx = safePage === 0 ? 0 : (safePage - 1) * PAGE_SIZE;
  const pageItems = filtered.slice(startIdx, startIdx + PAGE_SIZE);
  const rangeStart = totalCount === 0 ? 0 : startIdx + 1;
  const rangeEnd = Math.min(startIdx + PAGE_SIZE, totalCount);

  const cycleSort = () => {
    setSortMode((prev) =>
      prev === "NAME_ASC"
        ? "NAME_DESC"
        : prev === "NAME_DESC"
          ? "NEWEST"
          : "NAME_ASC"
    );
  };

  const sortLabel =
    sortMode === "NAME_ASC"
      ? isAr
        ? "ترتيب: أ-ي"
        : "Sort: A–Z"
      : sortMode === "NAME_DESC"
        ? isAr
          ? "ترتيب: ي-أ"
          : "Sort: Z–A"
        : isAr
          ? "ترتيب: الأحدث"
          : "Sort: Newest";

  const handleSearch = () => {
    setNameFilter(draftNameFilter);
    setParentFilter(draftParentFilter);
    setPage(1);
  };

  const handleReset = () => {
    setDraftNameFilter("ALL");
    setDraftParentFilter("ALL");
    setNameFilter("ALL");
    setParentFilter("ALL");
    setPage(1);
  };

  const openNewModal = () => {
    setEditingId(null);
    setFormName("");
    setFormNameAr("");
    setFormParentId("");
    setFormDescription("");
    setFormIsActive(true);
    setError(null);
    setShowModal(true);
  };

  const openEditModal = (cat: CategoryRecord) => {
    setEditingId(cat.id);
    setFormName(cat.name);
    setFormNameAr(cat.nameAr ?? "");
    setFormParentId(cat.parentId ?? "");
    setFormDescription(cat.description ?? "");
    setFormIsActive(Boolean(cat.isActive));
    setError(null);
    setShowModal(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formName.trim()) {
      setError(
        isAr ? "يرجى إدخال اسم التصنيف." : "Please enter a category name."
      );
      return;
    }

    setSaving(true);
    setError(null);
    try {
      const url = editingId
        ? `/api/client-settings/categories/${editingId}`
        : "/api/client-settings/categories";
      const method = editingId ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: formName.trim(),
          nameAr: formNameAr.trim() || null,
          parentId: formParentId || null,
          description: formDescription.trim() || null,
          isActive: formIsActive,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to save category.");
        return;
      }
      setShowModal(false);
      await loadCategories();
      showNotice(
        editingId
          ? isAr
            ? "تم تحديث التصنيف."
            : "Category updated."
          : isAr
            ? "تمت إضافة التصنيف."
            : "Category added."
      );
    } catch {
      setError("Network error while saving category.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (
      !window.confirm(
        isAr ? "هل تريد حذف هذا التصنيف؟" : "Delete this category?"
      )
    ) {
      return;
    }
    setError(null);
    try {
      const res = await fetch(`/api/client-settings/categories/${id}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(data.error || "Failed to delete category.");
        return;
      }
      setSelectedIds((prev) => prev.filter((item) => item !== id));
      await loadCategories();
      showNotice(isAr ? "تم حذف التصنيف." : "Category deleted.");
    } catch {
      setError("Network error while deleting category.");
    }
  };

  const handleBulkDelete = async () => {
    setBulkOpen(false);
    if (selectedIds.length === 0) return;
    if (
      !window.confirm(
        isAr
          ? `حذف ${selectedIds.length} تصنيفات محددة؟`
          : `Delete ${selectedIds.length} selected category(ies)?`
      )
    ) {
      return;
    }
    setError(null);
    for (const id of selectedIds) {
      await fetch(`/api/client-settings/categories/${id}`, {
        method: "DELETE",
      });
    }
    setSelectedIds([]);
    await loadCategories();
    showNotice(isAr ? "تم حذف التصنيفات المحددة." : "Selected categories deleted.");
  };

  const toggleSelectAllPage = () => {
    const pageIds = pageItems.map((c) => c.id);
    const allSelected =
      pageIds.length > 0 && pageIds.every((id) => selectedIds.includes(id));
    if (allSelected) {
      setSelectedIds((prev) => prev.filter((id) => !pageIds.includes(id)));
    } else {
      setSelectedIds((prev) => Array.from(new Set([...prev, ...pageIds])));
    }
  };

  const parentChoices = categories.filter((c) => c.id !== editingId);

  return (
    <div className="space-y-4">
      {/* Subtle back link */}
      <div className="flex items-center gap-2">
        <Link
          href="/clients/settings"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-emerald-700"
        >
          <ArrowLeft className="h-3.5 w-3.5 rtl:rotate-180" />
          <span>
            {isAr ? "العودة لإعدادات العملاء" : "Back to Client Settings"}
          </span>
        </Link>
      </div>

      {/* Top Toolbar matching screenshot */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          {/* Select-all checkbox + dropdown */}
          <div className="relative" ref={bulkRef}>
            <div className="inline-flex items-center overflow-hidden rounded-xs border border-slate-200 bg-[#e9edf3]">
              <label className="flex cursor-pointer items-center px-2.5 py-2">
                <input
                  type="checkbox"
                  checked={
                    pageItems.length > 0 &&
                    pageItems.every((c) => selectedIds.includes(c.id))
                  }
                  onChange={toggleSelectAllPage}
                  className="h-4 w-4 rounded border-slate-300 text-emerald-600"
                />
              </label>
              <button
                type="button"
                onClick={() => setBulkOpen((prev) => !prev)}
                className="border-s border-slate-300 px-2 py-2 text-slate-600 hover:bg-slate-200/70"
                aria-label="Bulk actions"
              >
                <ChevronDown className="h-4 w-4" />
              </button>
            </div>
            {bulkOpen && (
              <div className="absolute start-0 z-20 mt-1 w-48 rounded-lg border border-slate-200 bg-white py-1 shadow-lg">
                <button
                  type="button"
                  disabled={selectedIds.length === 0}
                  onClick={handleBulkDelete}
                  className="flex w-full items-center gap-2 px-3.5 py-2 text-start text-sm text-rose-600 hover:bg-rose-50 disabled:opacity-40"
                >
                  <Trash2 className="h-4 w-4" />
                  <span>
                    {isAr ? "حذف المحدد" : "Delete Selected"}
                  </span>
                </button>
              </div>
            )}
          </div>

          <span className="h-5 w-px bg-slate-300" />

          {/* Count & Pagination matching screenshot */}
          <span className="text-sm font-medium text-slate-700">
            {rangeStart} - {rangeEnd} {isAr ? "من" : "of"} {totalCount}
          </span>

          <div className="inline-flex items-center overflow-hidden rounded-xs border border-slate-200 bg-white">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="bg-[#e9edf3] px-2.5 py-2 text-slate-600 hover:bg-slate-200 disabled:opacity-50"
              aria-label="Previous page"
            >
              <ChevronLeft className="h-4 w-4 rtl:rotate-180" />
            </button>
            <span className="px-4 py-1.5 text-sm text-slate-500">
              {isAr ? "صفحة" : "Page"} {safePage} {isAr ? "من" : "of"}{" "}
              {totalPages}
            </span>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="bg-[#e9edf3] px-2.5 py-2 text-slate-600 hover:bg-slate-200 disabled:opacity-50"
              aria-label="Next page"
            >
              <ChevronRight className="h-4 w-4 rtl:rotate-180" />
            </button>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowStats((prev) => !prev)}
            className={`rounded-xs border px-3 py-2 transition ${
              showStats
                ? "border-slate-400 bg-slate-200 text-slate-900"
                : "border-slate-200 bg-[#e9edf3] text-slate-700 hover:bg-slate-200"
            }`}
            title={isAr ? "إحصائيات" : "Summary stats"}
          >
            <LineChart className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={openNewModal}
            className="inline-flex items-center gap-1.5 rounded-xs bg-[#5cb071] px-4 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-[#4ea063]"
          >
            <Plus className="h-4 w-4" strokeWidth={2.5} />
            <span>{isAr ? "تصنيف جديد" : "New Category"}</span>
          </button>
        </div>
      </div>

      {/* Optional Stats Strip */}
      {showStats && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="rounded-sm border border-slate-200 bg-white px-4 py-3 shadow-2xs">
            <p className="text-xs font-semibold uppercase text-slate-500">
              {isAr ? "إجمالي التصنيفات" : "Total Categories"}
            </p>
            <p className="mt-1 text-xl font-bold text-slate-900">
              {categories.length}
            </p>
          </div>
          <div className="rounded-sm border border-slate-200 bg-white px-4 py-3 shadow-2xs">
            <p className="text-xs font-semibold uppercase text-slate-500">
              {isAr ? "تصنيفات رئيسية" : "Top-Level Categories"}
            </p>
            <p className="mt-1 text-xl font-bold text-emerald-700">
              {categories.filter((c) => !c.parentId).length}
            </p>
          </div>
          <div className="rounded-sm border border-slate-200 bg-white px-4 py-3 shadow-2xs">
            <p className="text-xs font-semibold uppercase text-slate-500">
              {isAr ? "تصنيفات فرعية" : "Sub-Categories"}
            </p>
            <p className="mt-1 text-xl font-bold text-sky-700">
              {categories.filter((c) => Boolean(c.parentId)).length}
            </p>
          </div>
        </div>
      )}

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

      {/* Search Card matching screenshot */}
      <div className="overflow-hidden rounded-sm border border-slate-200 bg-white shadow-2xs">
        <div className="border-b border-slate-100 bg-slate-50/70 px-5 py-3">
          <h2 className="text-sm font-bold text-slate-900">
            {isAr ? "بحث" : "Search"}
          </h2>
        </div>
        <div className="space-y-4 p-5">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700">
                {isAr ? "الاسم" : "Name"}
              </label>
              <select
                value={draftNameFilter}
                onChange={(e) => setDraftNameFilter(e.target.value)}
                className="w-full rounded-xs border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 focus:border-blue-500 focus:outline-none"
              >
                <option value="ALL">{t.common.all}</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {isAr && c.nameAr ? c.nameAr : c.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700">
                {isAr ? "التصنيف الأب" : "Parent Category"}
              </label>
              <select
                value={draftParentFilter}
                onChange={(e) => setDraftParentFilter(e.target.value)}
                className="w-full rounded-xs border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 focus:border-blue-500 focus:outline-none"
              >
                <option value="ALL">{t.common.all}</option>
                <option value="ROOT">
                  {isAr ? "تصنيف رئيسي (بدون أب)" : "Top Level (No Parent)"}
                </option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {isAr && c.nameAr ? c.nameAr : c.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={handleReset}
              className="rounded-xs border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              {isAr ? "إعادة تعيين" : "Reset"}
            </button>
            <button
              type="button"
              onClick={handleSearch}
              className="rounded-xs bg-[#e9edf5] px-5 py-2 text-sm font-bold text-slate-900 hover:bg-[#dce3f0]"
            >
              {isAr ? "بحث" : "Search"}
            </button>
          </div>
        </div>
      </div>

      {/* Results Header + List matching screenshot */}
      <div className="overflow-hidden rounded-sm border border-slate-200 bg-white shadow-2xs">
        <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50/70 px-5 py-3">
          <span className="text-sm font-medium text-slate-600">
            {isAr ? "النتائج" : "Results"}
          </span>
          <button
            type="button"
            onClick={cycleSort}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
          >
            <span>{sortLabel}</span>
            <ArrowUpDown className="h-4 w-4 text-slate-400" />
          </button>
        </div>

        {loading ? (
          <div className="flex items-center justify-center gap-2 p-10 text-sm text-slate-500">
            <Loader2 className="h-4 w-4 animate-spin" />
            <span>{t.common.loading}</span>
          </div>
        ) : pageItems.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            <FolderTree className="mx-auto mb-2 h-8 w-8 text-slate-300" />
            {isAr
              ? "لا توجد تصنيفات بعد. انقر على «+ تصنيف جديد» للبدء."
              : "No categories found. Click “+ New Category” to create one."}
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {pageItems.map((cat) => (
              <div
                key={cat.id}
                className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 hover:bg-slate-50/70"
              >
                <div className="flex min-w-0 items-start gap-3">
                  <input
                    type="checkbox"
                    checked={selectedIds.includes(cat.id)}
                    onChange={() =>
                      setSelectedIds((prev) =>
                        prev.includes(cat.id)
                          ? prev.filter((id) => id !== cat.id)
                          : [...prev, cat.id]
                      )
                    }
                    className="mt-1 h-4 w-4 rounded border-slate-300 text-emerald-600"
                  />
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-slate-900">
                        {isAr && cat.nameAr ? cat.nameAr : cat.name}
                      </span>
                      {cat.parent && (
                        <span className="rounded bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600">
                          {isAr ? "تحت:" : "Parent:"}{" "}
                          {isAr && cat.parent.nameAr
                            ? cat.parent.nameAr
                            : cat.parent.name}
                        </span>
                      )}
                      <span
                        className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
                          cat.isActive
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-slate-100 text-slate-600"
                        }`}
                      >
                        {cat.isActive ? t.common.active : t.common.inactive}
                      </span>
                    </div>
                    {cat.description && (
                      <p className="mt-0.5 text-xs text-slate-500">
                        {cat.description}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => openEditModal(cat)}
                    className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                    title={t.common.edit}
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(cat.id)}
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

      {/* Add / Edit Category Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <form
            onSubmit={handleSave}
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-lg font-bold text-slate-900">
                {editingId
                  ? isAr
                    ? "تعديل التصنيف"
                    : "Edit Category"
                  : isAr
                    ? "تصنيف جديد"
                    : "New Category"}
              </h3>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 space-y-4">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  {arabicEnabled ? (isAr ? "الاسم (إنجليزي)" : "Name (EN)") : "Category Name"}{" "}
                  <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  placeholder="e.g. Enterprise"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
                  autoFocus
                />
              </div>

              {arabicEnabled && (
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    {isAr ? "الاسم (عربي)" : "Name (AR)"}
                  </label>
                  <input
                    type="text"
                    dir="rtl"
                    value={formNameAr}
                    onChange={(e) => setFormNameAr(e.target.value)}
                    placeholder="مثال: شركات كبرى"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
                  />
                </div>
              )}

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  {isAr ? "التصنيف الأب" : "Parent Category"}
                </label>
                <select
                  value={formParentId}
                  onChange={(e) => setFormParentId(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
                >
                  <option value="">
                    {isAr ? "بدون (تصنيف رئيسي)" : "None (Main Category)"}
                  </option>
                  {parentChoices.map((c) => (
                    <option key={c.id} value={c.id}>
                      {isAr && c.nameAr ? c.nameAr : c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  {isAr ? "الوصف (اختياري)" : "Description (Optional)"}
                </label>
                <textarea
                  rows={2}
                  value={formDescription}
                  onChange={(e) => setFormDescription(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  {isAr ? "الحالة" : "Status"}
                </label>
                <select
                  value={formIsActive ? "ACTIVE" : "INACTIVE"}
                  onChange={(e) => setFormIsActive(e.target.value === "ACTIVE")}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  <option value="ACTIVE">{t.common.active}</option>
                  <option value="INACTIVE">{t.common.inactive}</option>
                </select>
              </div>
            </div>

            <div className="mt-6 flex justify-end gap-2.5 border-t border-slate-200 pt-4">
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                {t.common.cancel}
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 rounded-lg bg-[#5cb071] px-5 py-2 text-sm font-semibold text-white hover:bg-[#4ea063] disabled:opacity-60"
              >
                {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>{saving ? t.common.saving : t.common.save}</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
