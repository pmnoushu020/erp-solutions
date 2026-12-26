"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  LineChart,
  Settings,
  CloudUpload,
  Layers,
  Plus,
  SlidersHorizontal,
  AlertCircle,
  Pencil,
  Trash2,
  X,
  CheckCircle2,
  Loader2,
  Upload,
  Image as ImageIcon,
} from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";
import { useWorkspace } from "@/components/WorkspaceProvider";
import { formatCurrency } from "@/lib/format";
import {
  ProductFormModal,
  type ProductRecord,
} from "@/components/inventory/ProductFormModal";

interface ItemGroupRecord {
  id: string;
  name: string;
  nameAr: string | null;
  description: string | null;
  isActive: boolean;
  _count: { products: number };
}

const PAGE_SIZE = 10;

export default function ProductsAndServicesPage() {
  const { t, locale } = useLanguage();
  const { workspace, arabicEnabled } = useWorkspace();
  const isAr = locale === "ar";
  const currency = workspace.defaultCurrency || "SAR";

  const [products, setProducts] = useState<ProductRecord[]>([]);
  const [itemGroups, setItemGroups] = useState<ItemGroupRecord[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkOpen, setBulkOpen] = useState(false);
  const bulkRef = useRef<HTMLDivElement>(null);

  // Search form draft & applied filters
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [showStats, setShowStats] = useState(false);

  const [draftKeyword, setDraftKeyword] = useState("");
  const [draftCategory, setDraftCategory] = useState("");
  const [draftBrand, setDraftBrand] = useState("");
  const [draftStatus, setDraftStatus] = useState<"ALL" | "ACTIVE" | "INACTIVE">("ALL");
  const [draftBarcode, setDraftBarcode] = useState("");
  const [draftType, setDraftType] = useState<"ALL" | "PRODUCT" | "SERVICE">("ALL");
  const [draftGroupId, setDraftGroupId] = useState("");
  const [draftMinPrice, setDraftMinPrice] = useState("");
  const [draftMaxPrice, setDraftMaxPrice] = useState("");

  const [applied, setApplied] = useState({
    keyword: "",
    category: "",
    brand: "",
    status: "ALL" as "ALL" | "ACTIVE" | "INACTIVE",
    barcode: "",
    type: "ALL" as "ALL" | "PRODUCT" | "SERVICE",
    groupId: "",
    minPrice: "",
    maxPrice: "",
  });

  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Add/Edit Product Modal
  const [showProductModal, setShowProductModal] = useState(false);
  const [editingProduct, setEditingProduct] = useState<ProductRecord | null>(null);

  // Item Groups Modal
  const [showGroupsModal, setShowGroupsModal] = useState(false);
  const [groupName, setGroupName] = useState("");
  const [groupNameAr, setGroupNameAr] = useState("");
  const [savingGroup, setSavingGroup] = useState(false);

  // Import CSV Modal
  const [showImportModal, setShowImportModal] = useState(false);
  const [importText, setImportText] = useState("");
  const [importing, setImporting] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/inventory/products", { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to load products & services.");
        return;
      }
      setProducts(Array.isArray(data.products) ? data.products : []);
      setItemGroups(Array.isArray(data.itemGroups) ? data.itemGroups : []);
    } catch {
      setError("Network error while loading products & services.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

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

  const uniqueCategories = useMemo(
    () =>
      Array.from(
        new Set(products.map((p) => p.category).filter((v): v is string => Boolean(v)))
      ).sort(),
    [products]
  );

  const uniqueBrands = useMemo(
    () =>
      Array.from(
        new Set(products.map((p) => p.brand).filter((v): v is string => Boolean(v)))
      ).sort(),
    [products]
  );

  const filtered = useMemo(() => {
    const q = applied.keyword.trim().toLowerCase();
    const bc = applied.barcode.trim().toLowerCase();
    const minP = applied.minPrice !== "" ? Number(applied.minPrice) : null;
    const maxP = applied.maxPrice !== "" ? Number(applied.maxPrice) : null;

    return products.filter((p) => {
      if (q) {
        const hit =
          p.name.toLowerCase().includes(q) ||
          (p.nameAr?.toLowerCase().includes(q) ?? false) ||
          p.code.toLowerCase().includes(q) ||
          (p.barcode?.toLowerCase().includes(q) ?? false);
        if (!hit) return false;
      }
      if (applied.category && p.category !== applied.category) return false;
      if (applied.brand && p.brand !== applied.brand) return false;
      if (applied.status === "ACTIVE" && !p.isActive) return false;
      if (applied.status === "INACTIVE" && p.isActive) return false;
      if (bc && !(p.barcode?.toLowerCase().includes(bc) ?? false)) return false;
      if (applied.type !== "ALL" && p.type !== applied.type) return false;
      if (applied.groupId && p.itemGroupId !== applied.groupId) return false;
      const price = Number(p.sellingPrice);
      if (minP !== null && Number.isFinite(minP) && price < minP) return false;
      if (maxP !== null && Number.isFinite(maxP) && price > maxP) return false;
      return true;
    });
  }, [products, applied]);

  const totalCount = filtered.length;
  const totalPages = totalCount === 0 ? 0 : Math.ceil(totalCount / PAGE_SIZE);
  const safePage = totalPages === 0 ? 0 : Math.min(page, totalPages);
  const startIdx = safePage === 0 ? 0 : (safePage - 1) * PAGE_SIZE;
  const pageItems = filtered.slice(startIdx, startIdx + PAGE_SIZE);
  const rangeStart = totalCount === 0 ? 0 : startIdx + 1;
  const rangeEnd = Math.min(startIdx + PAGE_SIZE, totalCount);

  const handleSearch = () => {
    setApplied({
      keyword: draftKeyword,
      category: draftCategory,
      brand: draftBrand,
      status: draftStatus,
      barcode: draftBarcode,
      type: draftType,
      groupId: draftGroupId,
      minPrice: draftMinPrice,
      maxPrice: draftMaxPrice,
    });
    setPage(1);
  };

  const handleReset = () => {
    setDraftKeyword("");
    setDraftCategory("");
    setDraftBrand("");
    setDraftStatus("ALL");
    setDraftBarcode("");
    setDraftType("ALL");
    setDraftGroupId("");
    setDraftMinPrice("");
    setDraftMaxPrice("");
    setApplied({
      keyword: "",
      category: "",
      brand: "",
      status: "ALL",
      barcode: "",
      type: "ALL",
      groupId: "",
      minPrice: "",
      maxPrice: "",
    });
    setPage(1);
  };

  const openAddModal = () => {
    setEditingProduct(null);
    setError(null);
    setShowProductModal(true);
  };

  const openEditModal = (p: ProductRecord) => {
    setEditingProduct(p);
    setError(null);
    setShowProductModal(true);
  };

  const handleDelete = async (id: string) => {
    if (
      !window.confirm(
        isAr ? "هل تريد حذف هذا المنتج؟" : "Delete this product/service?"
      )
    ) {
      return;
    }
    setError(null);
    const res = await fetch(`/api/inventory/products/${id}`, { method: "DELETE" });
    if (res.ok) {
      setSelectedIds((prev) => prev.filter((item) => item !== id));
      await loadData();
      showNotice(isAr ? "تم الحذف بنجاح." : "Product/service deleted.");
    }
  };

  const handleBulkDelete = async () => {
    setBulkOpen(false);
    if (selectedIds.length === 0) return;
    if (
      !window.confirm(
        isAr
          ? `حذف ${selectedIds.length} عناصر محددة؟`
          : `Delete ${selectedIds.length} selected item(s)?`
      )
    ) {
      return;
    }
    for (const id of selectedIds) {
      await fetch(`/api/inventory/products/${id}`, { method: "DELETE" });
    }
    setSelectedIds([]);
    await loadData();
    showNotice(isAr ? "تم حذف العناصر المحددة." : "Selected items deleted.");
  };

  const handleBulkStatus = async (isActive: boolean) => {
    setBulkOpen(false);
    if (selectedIds.length === 0) return;
    for (const id of selectedIds) {
      await fetch(`/api/inventory/products/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive }),
      });
    }
    await loadData();
    showNotice(
      isActive
        ? isAr
          ? "تم تفعيل العناصر المحددة."
          : "Selected items activated."
        : isAr
          ? "تم تعطيل العناصر المحددة."
          : "Selected items deactivated."
    );
  };

  const handleAddGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!groupName.trim()) return;
    setSavingGroup(true);
    try {
      const res = await fetch("/api/inventory/item-groups", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: groupName.trim(),
          nameAr: groupNameAr.trim() || null,
        }),
      });
      if (res.ok) {
        setGroupName("");
        setGroupNameAr("");
        await loadData();
        showNotice(isAr ? "تمت إضافة المجموعة." : "Item group added.");
      }
    } finally {
      setSavingGroup(false);
    }
  };

  const handleDeleteGroup = async (id: string) => {
    const res = await fetch(`/api/inventory/item-groups/${id}`, {
      method: "DELETE",
    });
    if (res.ok) {
      await loadData();
    }
  };

  const parsedImport = useMemo(() => {
    const lines = importText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    const items: Array<{
      name: string;
      code: string | null;
      sellingPrice: number;
      stockQty: number;
      type: "PRODUCT" | "SERVICE";
    }> = [];
    for (const line of lines) {
      const cols = line.split(line.includes("\t") ? "\t" : ",").map((c) => c.trim());
      if (!cols[0]) continue;
      if (cols[0].toLowerCase() === "name") continue;
      items.push({
        name: cols[0],
        code: cols[1] || null,
        sellingPrice: Number(cols[2]) || 0,
        stockQty: Number(cols[3]) || 0,
        type: (cols[4] ?? "").toUpperCase() === "SERVICE" ? "SERVICE" : "PRODUCT",
      });
    }
    return items;
  }, [importText]);

  const handleImportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (parsedImport.length === 0) return;
    setImporting(true);
    try {
      const res = await fetch("/api/inventory/products", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bulkItems: parsedImport }),
      });
      const data = await res.json();
      if (res.ok) {
        setShowImportModal(false);
        setImportText("");
        await loadData();
        showNotice(
          isAr
            ? `تم استيراد ${data.createdCount} منتج.`
            : `Imported ${data.createdCount} item(s).`
        );
      }
    } finally {
      setImporting(false);
    }
  };

  const toggleSelectAllPage = () => {
    const ids = pageItems.map((p) => p.id);
    const allSel = ids.length > 0 && ids.every((id) => selectedIds.includes(id));
    if (allSel) {
      setSelectedIds((prev) => prev.filter((id) => !ids.includes(id)));
    } else {
      setSelectedIds((prev) => Array.from(new Set([...prev, ...ids])));
    }
  };

  const lowStockCount = products.filter(
    (p) => p.type === "PRODUCT" && Number(p.stockQty) <= Number(p.lowStockAlert)
  ).length;

  return (
    <div className="space-y-4">
      {/* Top Toolbar matching screenshot */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          {/* Select-all + dropdown */}
          <div className="relative" ref={bulkRef}>
            <div className="inline-flex items-center overflow-hidden rounded-xs border border-slate-200 bg-[#e9edf3]">
              <label className="flex cursor-pointer items-center px-2.5 py-2">
                <input
                  type="checkbox"
                  checked={
                    pageItems.length > 0 &&
                    pageItems.every((p) => selectedIds.includes(p.id))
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
                  onClick={() => handleBulkStatus(true)}
                  className="block w-full px-3.5 py-2 text-start text-sm text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                >
                  {isAr ? "تفعيل المحدد" : "Set Active"}
                </button>
                <button
                  type="button"
                  disabled={selectedIds.length === 0}
                  onClick={() => handleBulkStatus(false)}
                  className="block w-full px-3.5 py-2 text-start text-sm text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                >
                  {isAr ? "تعطيل المحدد" : "Set Inactive"}
                </button>
                <button
                  type="button"
                  disabled={selectedIds.length === 0}
                  onClick={handleBulkDelete}
                  className="block w-full px-3.5 py-2 text-start text-sm text-rose-600 hover:bg-rose-50 disabled:opacity-40"
                >
                  {isAr ? "حذف المحدد" : "Delete Selected"}
                </button>
              </div>
            )}
          </div>

          <span className="text-sm font-medium text-slate-700">
            {rangeStart} - {rangeEnd} {isAr ? "من" : "of"} {totalCount}
          </span>

          <div className="inline-flex items-center overflow-hidden rounded-xs border border-slate-200 bg-white">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="bg-[#e9edf3] px-2.5 py-2 text-slate-600 hover:bg-slate-200 disabled:opacity-50"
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
            >
              <ChevronRight className="h-4 w-4 rtl:rotate-180" />
            </button>
          </div>
        </div>

        {/* Right Toolbar Buttons matching screenshot */}
        <div className="flex flex-wrap items-center gap-2">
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

          <Link
            href="/inventory/settings"
            className="rounded-xs border border-slate-200 bg-[#e9edf3] px-3 py-2 text-slate-700 transition hover:bg-slate-200"
            title={t.nav.inventorySettings}
          >
            <Settings className="h-4 w-4" />
          </Link>

          <button
            type="button"
            onClick={() => {
              setImportText("");
              setShowImportModal(true);
            }}
            className="rounded-xs border border-slate-200 bg-[#e9edf3] px-3 py-2 text-slate-700 transition hover:bg-slate-200"
            title={isAr ? "استيراد منتجات (CSV)" : "Import Products (CSV)"}
          >
            <CloudUpload className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={() => setShowGroupsModal(true)}
            className="inline-flex items-center gap-2 rounded-xs bg-[#56a8dc] px-4 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-[#4696c9]"
          >
            <Layers className="h-4 w-4" />
            <span>{isAr ? "مجموعات الأصناف" : "Item Groups"}</span>
          </button>

          <button
            type="button"
            onClick={openAddModal}
            className="inline-flex items-center gap-1.5 rounded-xs bg-[#5cb071] px-4 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-[#4ea063]"
          >
            <Plus className="h-4 w-4" strokeWidth={2.5} />
            <span>{isAr ? "إضافة" : "Add"}</span>
          </button>
        </div>
      </div>

      {/* Optional Summary Stats */}
      {showStats && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-sm border border-slate-200 bg-white px-4 py-3 shadow-2xs">
            <p className="text-xs font-semibold uppercase text-slate-500">
              {isAr ? "المنتجات" : "Products"}
            </p>
            <p className="mt-1 text-xl font-bold text-slate-900">
              {products.filter((p) => p.type === "PRODUCT").length}
            </p>
          </div>
          <div className="rounded-sm border border-slate-200 bg-white px-4 py-3 shadow-2xs">
            <p className="text-xs font-semibold uppercase text-slate-500">
              {isAr ? "الخدمات" : "Services"}
            </p>
            <p className="mt-1 text-xl font-bold text-sky-700">
              {products.filter((p) => p.type === "SERVICE").length}
            </p>
          </div>
          <div className="rounded-sm border border-slate-200 bg-white px-4 py-3 shadow-2xs">
            <p className="text-xs font-semibold uppercase text-slate-500">
              {isAr ? "نشط" : "Active"}
            </p>
            <p className="mt-1 text-xl font-bold text-emerald-700">
              {products.filter((p) => p.isActive).length}
            </p>
          </div>
          <div className="rounded-sm border border-slate-200 bg-white px-4 py-3 shadow-2xs">
            <p className="text-xs font-semibold uppercase text-slate-500">
              {isAr ? "مخزون منخفض" : "Low Stock"}
            </p>
            <p className="mt-1 text-xl font-bold text-amber-600">
              {lowStockCount}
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
                {isAr ? "كلمات البحث" : "Search Keywords"}
              </label>
              <input
                type="text"
                value={draftKeyword}
                onChange={(e) => setDraftKeyword(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleSearch()}
                placeholder={
                  isAr ? "أدخل الاسم أو الكود" : "Enter name or code"
                }
                className="w-full rounded-xs border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700">
                {isAr ? "التصنيف" : "Category"}
              </label>
              <select
                value={draftCategory}
                onChange={(e) => setDraftCategory(e.target.value)}
                className="w-full rounded-xs border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 focus:border-blue-500 focus:outline-none"
              >
                <option value="">
                  {isAr ? "[أي تصنيف]" : "[Any Category]"}
                </option>
                {uniqueCategories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700">
                {isAr ? "العلامة التجارية" : "Brand"}
              </label>
              <select
                value={draftBrand}
                onChange={(e) => setDraftBrand(e.target.value)}
                className="w-full rounded-xs border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 focus:border-blue-500 focus:outline-none"
              >
                <option value="">
                  {isAr ? "[أي علامة تجارية]" : "[Any Brand]"}
                </option>
                {uniqueBrands.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700">
                {isAr ? "الحالة" : "Status"}
              </label>
              <select
                value={draftStatus}
                onChange={(e) =>
                  setDraftStatus(e.target.value as "ALL" | "ACTIVE" | "INACTIVE")
                }
                className="w-full rounded-xs border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 focus:border-blue-500 focus:outline-none"
              >
                <option value="ALL">{t.common.all}</option>
                <option value="ACTIVE">{t.common.active}</option>
                <option value="INACTIVE">{t.common.inactive}</option>
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700">
                {isAr ? "الباركود" : "Barcode"}
              </label>
              <input
                type="text"
                value={draftBarcode}
                onChange={(e) => setDraftBarcode(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleSearch()}
                className="w-full rounded-xs border border-slate-200 bg-white px-3 py-2 font-mono text-sm text-slate-900 focus:border-blue-500 focus:outline-none"
              />
            </div>
          </div>

          {showAdvanced && (
            <div className="grid grid-cols-1 gap-4 border-t border-slate-100 pt-4 sm:grid-cols-4">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700">
                  {isAr ? "النوع" : "Type"}
                </label>
                <select
                  value={draftType}
                  onChange={(e) =>
                    setDraftType(e.target.value as "ALL" | "PRODUCT" | "SERVICE")
                  }
                  className="w-full rounded-xs border border-slate-200 bg-white px-3 py-2 text-sm"
                >
                  <option value="ALL">{t.common.all}</option>
                  <option value="PRODUCT">{isAr ? "منتج" : "Product"}</option>
                  <option value="SERVICE">{isAr ? "خدمة" : "Service"}</option>
                </select>
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700">
                  {isAr ? "مجموعة الأصناف" : "Item Group"}
                </label>
                <select
                  value={draftGroupId}
                  onChange={(e) => setDraftGroupId(e.target.value)}
                  className="w-full rounded-xs border border-slate-200 bg-white px-3 py-2 text-sm"
                >
                  <option value="">{t.common.all}</option>
                  {itemGroups.map((g) => (
                    <option key={g.id} value={g.id}>
                      {isAr && g.nameAr ? g.nameAr : g.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700">
                  {isAr ? "الحد الأدنى للسعر" : "Min Price"}
                </label>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  value={draftMinPrice}
                  onChange={(e) => setDraftMinPrice(e.target.value)}
                  className="w-full rounded-xs border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700">
                  {isAr ? "الحد الأقصى للسعر" : "Max Price"}
                </label>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  value={draftMaxPrice}
                  onChange={(e) => setDraftMaxPrice(e.target.value)}
                  className="w-full rounded-xs border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <button
              type="button"
              onClick={() => setShowAdvanced((prev) => !prev)}
              className={`inline-flex items-center gap-2 rounded-xs border px-3.5 py-2 text-xs font-bold transition ${
                showAdvanced
                  ? "border-blue-400 bg-blue-50 text-blue-700"
                  : "border-slate-200 bg-white text-slate-800 hover:bg-slate-50"
              }`}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              <span>{isAr ? "بحث متقدم" : "Advanced Search"}</span>
            </button>

            <div className="flex items-center gap-2">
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
      </div>

      {/* Results Header matching screenshot */}
      <div className="rounded-sm border border-slate-200 bg-white px-5 py-3 shadow-2xs">
        <span className="text-sm font-medium text-slate-600">
          {isAr ? "النتائج" : "Results"}
        </span>
      </div>

      {/* Results Content / Empty Banner matching screenshot */}
      {loading ? (
        <div className="flex items-center justify-center gap-2 rounded-sm border border-slate-200 bg-white p-10 text-sm text-slate-500">
          <Loader2 className="h-4 w-4 animate-spin" />
          <span>{t.common.loading}</span>
        </div>
      ) : pageItems.length === 0 ? (
        <div className="flex items-center gap-2.5 rounded-sm border border-[#e3b366] bg-[#fdf2df] px-5 py-4 text-sm text-[#75501a]">
          <AlertCircle className="h-5 w-5 shrink-0 text-[#c99028]" />
          <p>
            {isAr ? "لم يتم العثور على منتجات، " : "No products found, "}
            <button
              type="button"
              onClick={handleReset}
              className="font-semibold underline hover:text-[#52360e]"
            >
              {isAr ? "جرّب مسح البحث" : "try to clear the search"}
            </button>
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-sm border border-slate-200 bg-white shadow-2xs">
          <table className="w-full min-w-[880px] border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-600">
                <th className="w-10 px-4 py-3 text-start">
                  <input
                    type="checkbox"
                    checked={
                      pageItems.length > 0 &&
                      pageItems.every((p) => selectedIds.includes(p.id))
                    }
                    onChange={toggleSelectAllPage}
                    className="h-4 w-4 rounded border-slate-300 text-emerald-600"
                  />
                </th>
                <th className="px-4 py-3 text-start">
                  {isAr ? "الكود / الباركود" : "Code / Barcode"}
                </th>
                <th className="px-4 py-3 text-start">
                  {isAr ? "المنتج / الخدمة" : "Product / Service"}
                </th>
                <th className="px-4 py-3 text-start">
                  {isAr ? "النوع" : "Type"}
                </th>
                <th className="px-4 py-3 text-start">
                  {isAr ? "التصنيف / العلامة" : "Category / Brand"}
                </th>
                <th className="px-4 py-3 text-end">
                  {isAr ? "المخزون" : "Stock"}
                </th>
                <th className="px-4 py-3 text-end">
                  {isAr ? "سعر البيع" : "Sale Price"}
                </th>
                <th className="px-4 py-3 text-center">
                  {isAr ? "الحالة" : "Status"}
                </th>
                <th className="px-4 py-3 text-end">{t.common.actions}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {pageItems.map((p) => {
                const low =
                  p.type === "PRODUCT" &&
                  Number(p.stockQty) <= Number(p.lowStockAlert);
                return (
                  <tr key={p.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <input
                        type="checkbox"
                        checked={selectedIds.includes(p.id)}
                        onChange={() =>
                          setSelectedIds((prev) =>
                            prev.includes(p.id)
                              ? prev.filter((id) => id !== p.id)
                              : [...prev, p.id]
                          )
                        }
                        className="h-4 w-4 rounded border-slate-300 text-emerald-600"
                      />
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-700">
                      <div className="font-semibold text-slate-900">{p.code}</div>
                      {p.barcode && (
                        <div className="text-[11px] text-slate-500">
                          {p.barcode}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        {p.imageUrl ? (
                          <img
                            src={p.imageUrl}
                            alt={isAr && p.nameAr ? p.nameAr : p.name}
                            className="h-10 w-10 shrink-0 rounded-md border border-slate-200 object-cover"
                          />
                        ) : (
                          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md border border-dashed border-slate-200 bg-slate-50 text-slate-300">
                            <ImageIcon className="h-4 w-4" />
                          </div>
                        )}
                        <div>
                          <div className="font-bold text-slate-900">
                            {isAr && p.nameAr ? p.nameAr : p.name}
                          </div>
                          {p.itemGroup && (
                            <span className="mt-0.5 inline-block rounded bg-sky-50 px-1.5 py-0.5 text-[11px] font-medium text-sky-700">
                              {isAr && p.itemGroup.nameAr
                                ? p.itemGroup.nameAr
                                : p.itemGroup.name}
                            </span>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded-md px-2 py-0.5 text-xs font-semibold ${
                          p.type === "SERVICE"
                            ? "bg-indigo-50 text-indigo-700"
                            : "bg-slate-100 text-slate-700"
                        }`}
                      >
                        {p.type === "SERVICE"
                          ? isAr
                            ? "خدمة"
                            : "Service"
                          : isAr
                            ? "منتج"
                            : "Product"}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      {[p.category, p.brand].filter(Boolean).join(" / ") || "—"}
                    </td>
                    <td className="px-4 py-3 text-end font-semibold">
                      {p.type === "SERVICE" ? (
                        <span className="text-slate-400">—</span>
                      ) : (
                        <span className={low ? "text-amber-600" : "text-slate-900"}>
                          {Number(p.stockQty)} {p.unit}
                        </span>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-end font-bold text-slate-900">
                      {formatCurrency(p.sellingPrice, currency, locale)}
                    </td>
                    <td className="px-4 py-3 text-center">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                          p.isActive
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-slate-100 text-slate-600"
                        }`}
                      >
                        {p.isActive ? t.common.active : t.common.inactive}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEditModal(p)}
                          className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                          title={t.common.edit}
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(p.id)}
                          className="rounded-lg border border-rose-200 bg-rose-50 p-1.5 text-rose-600 hover:bg-rose-100"
                          title={t.common.delete}
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <ProductFormModal
        open={showProductModal}
        initialProduct={editingProduct}
        itemGroups={itemGroups}
        zIndexClass="z-50"
        onClose={() => setShowProductModal(false)}
        onSaved={async (_, mode) => {
          await loadData();
          showNotice(
            mode === "edit"
              ? isAr
                ? "تم تحديث المنتج بنجاح."
                : "Product/service updated."
              : isAr
                ? "تمت إضافة المنتج بنجاح."
                : "Product/service added."
          );
        }}
      />

      {/* Item Groups Modal */}
      {showGroupsModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-lg font-bold text-slate-900">
                {isAr ? "مجموعات الأصناف" : "Item Groups"}
              </h3>
              <button
                type="button"
                onClick={() => setShowGroupsModal(false)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleAddGroup} className="mt-4 flex flex-wrap gap-2">
              <input
                type="text"
                required
                value={groupName}
                onChange={(e) => setGroupName(e.target.value)}
                placeholder={arabicEnabled ? (isAr ? "اسم المجموعة (EN)" : "Group name (EN)") : "Group name"}
                className="min-w-[140px] flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              {arabicEnabled && (
                <input
                  type="text"
                  dir="rtl"
                  value={groupNameAr}
                  onChange={(e) => setGroupNameAr(e.target.value)}
                  placeholder={isAr ? "الاسم (عربي)" : "Name (AR)"}
                  className="min-w-[120px] flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              )}
              <button
                type="submit"
                disabled={savingGroup}
                className="inline-flex items-center gap-1 rounded-lg bg-[#56a8dc] px-4 py-2 text-sm font-semibold text-white hover:bg-[#4696c9]"
              >
                <Plus className="h-4 w-4" />
                <span>{isAr ? "إضافة" : "Add"}</span>
              </button>
            </form>

            <div className="mt-4 max-h-60 divide-y divide-slate-100 overflow-y-auto rounded-lg border border-slate-200">
              {itemGroups.length === 0 ? (
                <p className="p-6 text-center text-sm text-slate-500">
                  {isAr ? "لا توجد مجموعات أصناف بعد." : "No item groups added yet."}
                </p>
              ) : (
                itemGroups.map((g) => (
                  <div
                    key={g.id}
                    className="flex items-center justify-between gap-2 px-4 py-2.5 text-sm"
                  >
                    <div>
                      <span className="font-semibold text-slate-900">
                        {isAr && g.nameAr ? g.nameAr : g.name}
                      </span>
                      <span className="ms-2 text-xs text-slate-500">
                        ({g._count.products} {isAr ? "منتج" : "items"})
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteGroup(g.id)}
                      className="rounded p-1 text-rose-500 hover:bg-rose-50"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Import Products CSV Modal */}
      {showImportModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <form
            onSubmit={handleImportSubmit}
            className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-lg font-bold text-slate-900">
                {isAr ? "استيراد منتجات (CSV / لصق)" : "Import Products (CSV / Paste)"}
              </h3>
              <button
                type="button"
                onClick={() => setShowImportModal(false)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
                <span>Name, Code, Selling Price, Stock Qty, Type</span>
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-blue-200 bg-blue-50 px-2.5 py-1 font-semibold text-blue-700 hover:bg-blue-100">
                  <Upload className="h-3.5 w-3.5" />
                  <span>{isAr ? "رفع CSV" : "Upload CSV"}</span>
                  <input
                    type="file"
                    accept=".csv,.txt"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      const reader = new FileReader();
                      reader.onload = () => {
                        if (typeof reader.result === "string") {
                          setImportText(reader.result);
                        }
                      };
                      reader.readAsText(file);
                    }}
                  />
                </label>
              </div>
              <textarea
                rows={6}
                value={importText}
                onChange={(e) => setImportText(e.target.value)}
                placeholder={"POS Terminal, POS-01, 850, 25, PRODUCT\nSetup Fee, SRV-01, 500, 0, SERVICE"}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs"
              />
              <p className="text-xs font-semibold text-emerald-700">
                {parsedImport.length} {isAr ? "عنصر جاهز للاستيراد" : "item(s) detected"}
              </p>
            </div>

            <div className="mt-6 flex justify-end gap-2.5 border-t border-slate-200 pt-4">
              <button
                type="button"
                onClick={() => setShowImportModal(false)}
                className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                {t.common.cancel}
              </button>
              <button
                type="submit"
                disabled={importing || parsedImport.length === 0}
                className="inline-flex items-center gap-2 rounded-lg bg-[#5cb071] px-5 py-2 text-sm font-semibold text-white hover:bg-[#4ea063] disabled:opacity-60"
              >
                {importing && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>{isAr ? "استيراد الآن" : "Import"}</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
