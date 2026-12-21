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

interface ItemGroupRecord {
  id: string;
  name: string;
  nameAr: string | null;
  description: string | null;
  isActive: boolean;
  _count: { products: number };
}

interface ProductRecord {
  id: string;
  code: string;
  barcode: string | null;
  type: "PRODUCT" | "SERVICE";
  name: string;
  nameAr: string | null;
  description: string | null;
  category: string | null;
  brand: string | null;
  itemGroupId: string | null;
  itemGroup: { id: string; name: string; nameAr: string | null } | null;
  unit: string;
  costPrice: string | number;
  sellingPrice: string | number;
  taxRate: string | number;
  stockQty: string | number;
  lowStockAlert: string | number;
  imageUrl: string | null;
  isActive: boolean;
}

const PAGE_SIZE = 10;

const UNIT_OPTIONS = ["Pcs", "Box", "Set", "Kg", "Liter", "Meter", "Hour", "Day", "Month", "Service"];

export default function ProductsAndServicesPage() {
  const { t, locale } = useLanguage();
  const { workspace } = useWorkspace();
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
  const [editingId, setEditingId] = useState<string | null>(null);
  const [pType, setPType] = useState<"PRODUCT" | "SERVICE">("PRODUCT");
  const [pName, setPName] = useState("");
  const [pNameAr, setPNameAr] = useState("");
  const [pCode, setPCode] = useState("");
  const [pBarcode, setPBarcode] = useState("");
  const [pCategory, setPCategory] = useState("");
  const [pBrand, setPBrand] = useState("");
  const [pGroupId, setPGroupId] = useState("");
  const [pUnit, setPUnit] = useState("Pcs");
  const [pCostPrice, setPCostPrice] = useState("0");
  const [pSellingPrice, setPSellingPrice] = useState("0");
  const [pTaxRate, setPTaxRate] = useState(String(Number(workspace.defaultTaxRate ?? 15)));
  const [pStockQty, setPStockQty] = useState("0");
  const [pLowStock, setPLowStock] = useState("5");
  const [pDescription, setPDescription] = useState("");
  const [pImageUrl, setPImageUrl] = useState<string | null>(null);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [isDraggingPhoto, setIsDraggingPhoto] = useState(false);
  const photoInputRef = useRef<HTMLInputElement>(null);
  const [pActive, setPActive] = useState(true);
  const [savingProduct, setSavingProduct] = useState(false);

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
    setEditingId(null);
    setPType("PRODUCT");
    setPName("");
    setPNameAr("");
    setPCode("");
    setPBarcode("");
    setPCategory("");
    setPBrand("");
    setPGroupId("");
    setPUnit("Pcs");
    setPCostPrice("0");
    setPSellingPrice("0");
    setPTaxRate(String(Number(workspace.defaultTaxRate ?? 15)));
    setPStockQty("0");
    setPLowStock("5");
    setPDescription("");
    setPImageUrl(null);
    setPhotoError(null);
    setIsDraggingPhoto(false);
    setPActive(true);
    setError(null);
    setShowProductModal(true);
  };

  const openEditModal = (p: ProductRecord) => {
    setEditingId(p.id);
    setPType(p.type);
    setPName(p.name);
    setPNameAr(p.nameAr ?? "");
    setPCode(p.code);
    setPBarcode(p.barcode ?? "");
    setPCategory(p.category ?? "");
    setPBrand(p.brand ?? "");
    setPGroupId(p.itemGroupId ?? "");
    setPUnit(p.unit || "Pcs");
    setPCostPrice(String(Number(p.costPrice)));
    setPSellingPrice(String(Number(p.sellingPrice)));
    setPTaxRate(String(Number(p.taxRate)));
    setPStockQty(String(Number(p.stockQty)));
    setPLowStock(String(Number(p.lowStockAlert)));
    setPDescription(p.description ?? "");
    setPImageUrl(p.imageUrl ?? null);
    setPhotoError(null);
    setIsDraggingPhoto(false);
    setPActive(Boolean(p.isActive));
    setError(null);
    setShowProductModal(true);
  };

  const handlePhotoFile = async (file: File | undefined | null) => {
    if (!file) return;
    const allowed = ["image/jpeg", "image/png", "image/webp", "image/gif"];
    if (!allowed.includes(file.type)) {
      setPhotoError(
        isAr
          ? "صيغة الملف غير مدعومة. يرجى رفع صورة JPG أو PNG أو WebP أو GIF."
          : "Unsupported file format. Please upload JPG, PNG, WebP, or GIF."
      );
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setPhotoError(
        isAr
          ? "حجم الصورة يجب ألا يتجاوز 5 ميجابايت."
          : "Image size must be 5 MB or less."
      );
      return;
    }
    setPhotoError(null);
    setUploadingPhoto(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch("/api/inventory/products/photo", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) {
        setPhotoError(
          data.error || (isAr ? "فشل رفع الصورة." : "Failed to upload photo.")
        );
        return;
      }
      setPImageUrl(data.url);
    } catch {
      setPhotoError(
        isAr
          ? "خطأ في الشبكة أثناء رفع الصورة."
          : "Network error while uploading photo."
      );
    } finally {
      setUploadingPhoto(false);
      if (photoInputRef.current) {
        photoInputRef.current.value = "";
      }
    }
  };

  const handlePhotoDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDraggingPhoto(false);
    const file = e.dataTransfer.files?.[0];
    void handlePhotoFile(file);
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pName.trim()) {
      setError(
        isAr ? "يرجى إدخال اسم المنتج أو الخدمة." : "Product/service name is required."
      );
      return;
    }

    setSavingProduct(true);
    setError(null);
    try {
      const url = editingId
        ? `/api/inventory/products/${editingId}`
        : "/api/inventory/products";
      const method = editingId ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: pType,
          name: pName.trim(),
          nameAr: pNameAr.trim() || null,
          code: pCode.trim() || null,
          barcode: pBarcode.trim() || null,
          category: pCategory.trim() || null,
          brand: pBrand.trim() || null,
          itemGroupId: pGroupId || null,
          unit: pUnit.trim() || "Pcs",
          costPrice: Number(pCostPrice) || 0,
          sellingPrice: Number(pSellingPrice) || 0,
          taxRate: Number(pTaxRate) || 0,
          stockQty: pType === "SERVICE" ? 0 : Number(pStockQty) || 0,
          lowStockAlert: Number(pLowStock) || 5,
          description: pDescription.trim() || null,
          imageUrl: pImageUrl,
          isActive: pActive,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to save product/service.");
        return;
      }
      setShowProductModal(false);
      await loadData();
      showNotice(
        editingId
          ? isAr
            ? "تم تحديث المنتج بنجاح."
            : "Product/service updated."
          : isAr
            ? "تمت إضافة المنتج بنجاح."
            : "Product/service added."
      );
    } catch {
      setError("Network error while saving product/service.");
    } finally {
      setSavingProduct(false);
    }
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

      {/* Add / Edit Product or Service Modal */}
      {showProductModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <form
            onSubmit={handleSaveProduct}
            className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-lg font-bold text-slate-900">
                {editingId
                  ? isAr
                    ? "تعديل منتج / خدمة"
                    : "Edit Product / Service"
                  : isAr
                    ? "إضافة منتج / خدمة"
                    : "Add Product / Service"}
              </h3>
              <button
                type="button"
                onClick={() => setShowProductModal(false)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 space-y-4">
              <div className="flex gap-2">
                {(["PRODUCT", "SERVICE"] as const).map((tp) => (
                  <button
                    key={tp}
                    type="button"
                    onClick={() => setPType(tp)}
                    className={`flex-1 rounded-lg border-2 py-2 text-sm font-bold transition ${
                      pType === tp
                        ? "border-emerald-600 bg-emerald-50 text-emerald-800"
                        : "border-slate-200 text-slate-600 hover:border-slate-300"
                    }`}
                  >
                    {tp === "PRODUCT"
                      ? isAr
                        ? "منتج"
                        : "Product"
                      : isAr
                        ? "خدمة"
                        : "Service"}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    {isAr ? "الاسم (إنجليزي)" : "Name (EN)"} *
                  </label>
                  <input
                    type="text"
                    required
                    value={pName}
                    onChange={(e) => setPName(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
                    autoFocus
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    {isAr ? "الاسم (عربي)" : "Name (AR)"}
                  </label>
                  <input
                    type="text"
                    dir="rtl"
                    value={pNameAr}
                    onChange={(e) => setPNameAr(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    {isAr ? "الكود / SKU (تلقائي إذا ترك فارغاً)" : "Code / SKU (auto if blank)"}
                  </label>
                  <input
                    type="text"
                    value={pCode}
                    onChange={(e) => setPCode(e.target.value)}
                    placeholder="PRD-0001"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm focus:border-emerald-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    {isAr ? "الباركود" : "Barcode"}
                  </label>
                  <input
                    type="text"
                    value={pBarcode}
                    onChange={(e) => setPBarcode(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm focus:border-emerald-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    {isAr ? "التصنيف" : "Category"}
                  </label>
                  <input
                    type="text"
                    value={pCategory}
                    onChange={(e) => setPCategory(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    {isAr ? "العلامة التجارية" : "Brand"}
                  </label>
                  <input
                    type="text"
                    value={pBrand}
                    onChange={(e) => setPBrand(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    {isAr ? "مجموعة الأصناف" : "Item Group"}
                  </label>
                  <select
                    value={pGroupId}
                    onChange={(e) => setPGroupId(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                  >
                    <option value="">{isAr ? "بدون مجموعة" : "None"}</option>
                    {itemGroups.map((g) => (
                      <option key={g.id} value={g.id}>
                        {isAr && g.nameAr ? g.nameAr : g.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    {isAr ? "الوحدة" : "Unit"}
                  </label>
                  <select
                    value={pUnit}
                    onChange={(e) => setPUnit(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                  >
                    {UNIT_OPTIONS.map((u) => (
                      <option key={u} value={u}>
                        {u}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    {isAr ? `التكلفة (${currency})` : `Cost Price (${currency})`}
                  </label>
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    value={pCostPrice}
                    onChange={(e) => setPCostPrice(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-end text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    {isAr ? `سعر البيع (${currency})` : `Selling Price (${currency})`}
                  </label>
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    value={pSellingPrice}
                    onChange={(e) => setPSellingPrice(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-end text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    {isAr ? "الضريبة %" : "VAT %"}
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    step="0.01"
                    value={pTaxRate}
                    onChange={(e) => setPTaxRate(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-end text-sm"
                  />
                </div>
              </div>

              {pType === "PRODUCT" && (
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      {isAr ? "الكمية المتوفرة" : "Stock Quantity"}
                    </label>
                    <input
                      type="number"
                      min={0}
                      step="0.01"
                      value={pStockQty}
                      onChange={(e) => setPStockQty(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-end text-sm"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      {isAr ? "تنبيه انخفاض المخزون" : "Low Stock Alert"}
                    </label>
                    <input
                      type="number"
                      min={0}
                      step="0.01"
                      value={pLowStock}
                      onChange={(e) => setPLowStock(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-end text-sm"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      {isAr ? "الحالة" : "Status"}
                    </label>
                    <select
                      value={pActive ? "ACTIVE" : "INACTIVE"}
                      onChange={(e) => setPActive(e.target.value === "ACTIVE")}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                    >
                      <option value="ACTIVE">{t.common.active}</option>
                      <option value="INACTIVE">{t.common.inactive}</option>
                    </select>
                  </div>
                </div>
              )}

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  {isAr ? "الوصف" : "Description"}
                </label>
                <textarea
                  rows={2}
                  value={pDescription}
                  onChange={(e) => setPDescription(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                  {isAr ? "صورة المنتج / الخدمة" : "Photo"}
                </label>
                <input
                  ref={photoInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif"
                  className="hidden"
                  onChange={(e) => void handlePhotoFile(e.target.files?.[0])}
                />
                {pImageUrl ? (
                  <div
                    onDragOver={(e) => {
                      e.preventDefault();
                      setIsDraggingPhoto(true);
                    }}
                    onDragLeave={() => setIsDraggingPhoto(false)}
                    onDrop={handlePhotoDrop}
                    className={`flex flex-wrap items-center justify-between gap-4 rounded-xl border-2 border-dashed p-3 transition ${
                      isDraggingPhoto
                        ? "border-emerald-500 bg-emerald-50/60"
                        : "border-slate-200 bg-slate-50/60"
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <img
                        src={pImageUrl}
                        alt={pName || "Product photo"}
                        className="h-20 w-20 rounded-lg border border-slate-200 bg-white object-cover"
                      />
                      <div className="text-xs text-slate-600">
                        <p className="font-semibold text-slate-800">
                          {isAr ? "تم إضافة الصورة" : "Photo added"}
                        </p>
                        <p className="mt-0.5 text-slate-500">
                          {isAr
                            ? "اسحب صورة أخرى هنا للاستبدال"
                            : "Drop another file here to replace"}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={uploadingPhoto}
                        onClick={() => photoInputRef.current?.click()}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                      >
                        <Upload className="h-3.5 w-3.5" />
                        <span>{isAr ? "تغيير" : "Change"}</span>
                      </button>
                      <button
                        type="button"
                        disabled={uploadingPhoto}
                        onClick={() => {
                          setPImageUrl(null);
                          setPhotoError(null);
                        }}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-100 disabled:opacity-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>{isAr ? "حذف" : "Remove"}</span>
                      </button>
                    </div>
                  </div>
                ) : (
                  <div
                    role="button"
                    tabIndex={0}
                    onClick={() => !uploadingPhoto && photoInputRef.current?.click()}
                    onKeyDown={(e) => {
                      if ((e.key === "Enter" || e.key === " ") && !uploadingPhoto) {
                        e.preventDefault();
                        photoInputRef.current?.click();
                      }
                    }}
                    onDragOver={(e) => {
                      e.preventDefault();
                      setIsDraggingPhoto(true);
                    }}
                    onDragLeave={() => setIsDraggingPhoto(false)}
                    onDrop={handlePhotoDrop}
                    className={`flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed px-4 py-6 text-center transition ${
                      isDraggingPhoto
                        ? "border-emerald-500 bg-emerald-50/70"
                        : "border-slate-300 bg-slate-50/50 hover:border-emerald-400 hover:bg-emerald-50/30"
                    }`}
                  >
                    {uploadingPhoto ? (
                      <div className="flex flex-col items-center gap-2 text-emerald-700">
                        <Loader2 className="h-7 w-7 animate-spin" />
                        <span className="text-sm font-medium">
                          {isAr ? "جاري رفع الصورة..." : "Uploading photo..."}
                        </span>
                      </div>
                    ) : (
                      <>
                        <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-full bg-white text-slate-500 shadow-2xs ring-1 ring-slate-200">
                          <CloudUpload className="h-5 w-5" />
                        </div>
                        <p className="text-sm text-slate-700">
                          {isAr ? "أفلت الملف هنا أو " : "Drop file here or "}
                          <span className="font-semibold text-emerald-600 underline underline-offset-2">
                            {isAr
                              ? "اختر من جهازك"
                              : "select from your computer"}
                          </span>
                        </p>
                        <p className="mt-1 text-xs text-slate-400">
                          {isAr
                            ? "PNG, JPG, WebP أو GIF (الحد الأقصى 5 ميجابايت)"
                            : "PNG, JPG, WebP, or GIF (max 5 MB)"}
                        </p>
                      </>
                    )}
                  </div>
                )}
                {photoError && (
                  <p className="mt-1.5 text-xs font-medium text-rose-600">
                    {photoError}
                  </p>
                )}
              </div>
            </div>

            <div className="mt-6 flex justify-end gap-2.5 border-t border-slate-200 pt-4">
              <button
                type="button"
                onClick={() => setShowProductModal(false)}
                className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                {t.common.cancel}
              </button>
              <button
                type="submit"
                disabled={savingProduct || uploadingPhoto}
                className="inline-flex items-center gap-2 rounded-lg bg-[#5cb071] px-5 py-2 text-sm font-semibold text-white hover:bg-[#4ea063] disabled:opacity-60"
              >
                {savingProduct && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>{savingProduct ? t.common.saving : t.common.save}</span>
              </button>
            </div>
          </form>
        </div>
      )}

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
                placeholder={isAr ? "اسم المجموعة (EN)" : "Group name (EN)"}
                className="min-w-[140px] flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                type="text"
                dir="rtl"
                value={groupNameAr}
                onChange={(e) => setGroupNameAr(e.target.value)}
                placeholder={isAr ? "الاسم (عربي)" : "Name (AR)"}
                className="min-w-[120px] flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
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
