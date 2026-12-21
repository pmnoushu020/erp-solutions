"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  LineChart,
  Settings,
  Plus,
  SlidersHorizontal,
  AlertCircle,
  Pencil,
  Trash2,
  X,
  CheckCircle2,
  Loader2,
  ArrowRight,
} from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";
import { useWorkspace } from "@/components/WorkspaceProvider";
import { formatCurrency } from "@/lib/format";

type RequisitionType = "INBOUND" | "OUTBOUND" | "TRANSFER";
type RequisitionSource =
  | "MANUAL"
  | "SALES_INVOICE"
  | "PURCHASE_ORDER"
  | "STOCK_TRANSFER"
  | "ADJUSTMENT"
  | "RETURN";
type RequisitionStatus = "DRAFT" | "APPROVED" | "COMPLETED" | "CANCELLED";

interface ProductOption {
  id: string;
  code: string;
  name: string;
  nameAr: string | null;
  unit: string;
  costPrice: string | number;
}

interface RequisitionItemRecord {
  id?: string;
  productId: string | null;
  productName: string;
  code: string | null;
  unit: string;
  quantity: string | number;
  unitCost: string | number;
  notes: string | null;
}

interface RequisitionRecord {
  id: string;
  requisitionNumber: string;
  type: RequisitionType;
  source: RequisitionSource;
  warehouse: string;
  targetWarehouse: string | null;
  status: RequisitionStatus;
  requisitionDate: string;
  referenceNo: string | null;
  notes: string | null;
  items: RequisitionItemRecord[];
}

interface DraftItem {
  key: string;
  productId: string;
  productName: string;
  code: string;
  unit: string;
  quantity: string;
  unitCost: string;
}

const PAGE_SIZE = 10;

const SOURCE_OPTIONS: Array<{
  value: RequisitionSource;
  en: string;
  ar: string;
}> = [
  { value: "MANUAL", en: "Manual", ar: "يدوي" },
  { value: "PURCHASE_ORDER", en: "Purchase Order", ar: "أمر شراء" },
  { value: "SALES_INVOICE", en: "Sales Invoice", ar: "فاتورة مبيعات" },
  { value: "STOCK_TRANSFER", en: "Stock Transfer", ar: "تحويل مخزني" },
  { value: "ADJUSTMENT", en: "Adjustment", ar: "تسوية مخزون" },
  { value: "RETURN", en: "Return", ar: "مرتجع" },
];

const STATUS_OPTIONS: Array<{
  value: RequisitionStatus;
  en: string;
  ar: string;
  badge: string;
}> = [
  {
    value: "DRAFT",
    en: "Draft",
    ar: "مسودة",
    badge: "bg-slate-100 text-slate-700",
  },
  {
    value: "APPROVED",
    en: "Approved",
    ar: "معتمد",
    badge: "bg-sky-100 text-sky-800",
  },
  {
    value: "COMPLETED",
    en: "Completed",
    ar: "مكتمل",
    badge: "bg-emerald-100 text-emerald-800",
  },
  {
    value: "CANCELLED",
    en: "Cancelled",
    ar: "ملغى",
    badge: "bg-rose-100 text-rose-700",
  },
];

const TYPE_OPTIONS: Array<{
  value: RequisitionType;
  en: string;
  ar: string;
  badge: string;
}> = [
  {
    value: "INBOUND",
    en: "Inbound",
    ar: "إذن إضافة",
    badge: "bg-emerald-50 text-emerald-700",
  },
  {
    value: "OUTBOUND",
    en: "Outbound",
    ar: "إذن صرف",
    badge: "bg-amber-50 text-amber-800",
  },
  {
    value: "TRANSFER",
    en: "Transfer",
    ar: "تحويل",
    badge: "bg-indigo-50 text-indigo-700",
  },
];

function createEmptyItem(): DraftItem {
  return {
    key: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    productId: "",
    productName: "",
    code: "",
    unit: "Pcs",
    quantity: "1",
    unitCost: "0",
  };
}

function todayDateInput(): string {
  return new Date().toISOString().slice(0, 10);
}

export default function ManageRequisitionsPage() {
  const { t, locale } = useLanguage();
  const { workspace } = useWorkspace();
  const isAr = locale === "ar";
  const currency = workspace.defaultCurrency || "SAR";

  const [requisitions, setRequisitions] = useState<RequisitionRecord[]>([]);
  const [products, setProducts] = useState<ProductOption[]>([]);
  const [warehouses, setWarehouses] = useState<string[]>([
    "Main Warehouse",
    "Branch Warehouse",
  ]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkOpen, setBulkOpen] = useState(false);
  const [addMenuOpen, setAddMenuOpen] = useState(false);
  const bulkRef = useRef<HTMLDivElement>(null);
  const addMenuRef = useRef<HTMLDivElement>(null);

  // Search form draft & applied filters
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [showStats, setShowStats] = useState(false);

  const [draftNumber, setDraftNumber] = useState("");
  const [draftSource, setDraftSource] = useState<"ALL" | RequisitionSource>("ALL");
  const [draftWarehouse, setDraftWarehouse] = useState("ALL");
  const [draftType, setDraftType] = useState<"ALL" | RequisitionType>("ALL");
  const [draftStatus, setDraftStatus] = useState<"ALL" | RequisitionStatus>("ALL");
  const [draftDateFrom, setDraftDateFrom] = useState("");
  const [draftDateTo, setDraftDateTo] = useState("");

  const [applied, setApplied] = useState({
    number: "",
    source: "ALL" as "ALL" | RequisitionSource,
    warehouse: "ALL",
    type: "ALL" as "ALL" | RequisitionType,
    status: "ALL" as "ALL" | RequisitionStatus,
    dateFrom: "",
    dateTo: "",
  });

  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Add / Edit Modal state
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [rType, setRType] = useState<RequisitionType>("INBOUND");
  const [rNumber, setRNumber] = useState("");
  const [rSource, setRSource] = useState<RequisitionSource>("MANUAL");
  const [rWarehouse, setRWarehouse] = useState("Main Warehouse");
  const [rTargetWarehouse, setRTargetWarehouse] = useState("Branch Warehouse");
  const [rStatus, setRStatus] = useState<RequisitionStatus>("DRAFT");
  const [rDate, setRDate] = useState(todayDateInput());
  const [rReferenceNo, setRReferenceNo] = useState("");
  const [rNotes, setRNotes] = useState("");
  const [rItems, setRItems] = useState<DraftItem[]>([createEmptyItem()]);
  const [saving, setSaving] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/inventory/requisitions", {
        cache: "no-store",
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to load requisitions.");
        return;
      }
      setRequisitions(Array.isArray(data.requisitions) ? data.requisitions : []);
      setProducts(Array.isArray(data.products) ? data.products : []);
      if (Array.isArray(data.warehouses) && data.warehouses.length > 0) {
        setWarehouses(data.warehouses);
      }
    } catch {
      setError("Network error while loading requisitions.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (bulkRef.current && !bulkRef.current.contains(e.target as Node)) {
        setBulkOpen(false);
      }
      if (addMenuRef.current && !addMenuRef.current.contains(e.target as Node)) {
        setAddMenuOpen(false);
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
    const q = applied.number.trim().toLowerCase();
    return requisitions.filter((r) => {
      if (q) {
        const hit =
          r.requisitionNumber.toLowerCase().includes(q) ||
          (r.referenceNo?.toLowerCase().includes(q) ?? false);
        if (!hit) return false;
      }
      if (applied.source !== "ALL" && r.source !== applied.source) return false;
      if (
        applied.warehouse !== "ALL" &&
        r.warehouse !== applied.warehouse &&
        r.targetWarehouse !== applied.warehouse
      ) {
        return false;
      }
      if (applied.type !== "ALL" && r.type !== applied.type) return false;
      if (applied.status !== "ALL" && r.status !== applied.status) return false;
      const d = r.requisitionDate.slice(0, 10);
      if (applied.dateFrom && d < applied.dateFrom) return false;
      if (applied.dateTo && d > applied.dateTo) return false;
      return true;
    });
  }, [requisitions, applied]);

  const totalCount = filtered.length;
  const totalPages = totalCount === 0 ? 0 : Math.ceil(totalCount / PAGE_SIZE);
  const safePage = totalPages === 0 ? 0 : Math.min(page, totalPages);
  const startIdx = safePage === 0 ? 0 : (safePage - 1) * PAGE_SIZE;
  const pageItems = filtered.slice(startIdx, startIdx + PAGE_SIZE);
  const rangeStart = totalCount === 0 ? 0 : startIdx + 1;
  const rangeEnd = Math.min(startIdx + PAGE_SIZE, totalCount);

  const handleSearch = () => {
    setApplied({
      number: draftNumber,
      source: draftSource,
      warehouse: draftWarehouse,
      type: draftType,
      status: draftStatus,
      dateFrom: draftDateFrom,
      dateTo: draftDateTo,
    });
    setPage(1);
  };

  const handleReset = () => {
    setDraftNumber("");
    setDraftSource("ALL");
    setDraftWarehouse("ALL");
    setDraftType("ALL");
    setDraftStatus("ALL");
    setDraftDateFrom("");
    setDraftDateTo("");
    setApplied({
      number: "",
      source: "ALL",
      warehouse: "ALL",
      type: "ALL",
      status: "ALL",
      dateFrom: "",
      dateTo: "",
    });
    setPage(1);
  };

  const openAddModal = (initialType: RequisitionType = "INBOUND") => {
    setAddMenuOpen(false);
    setEditingId(null);
    setRType(initialType);
    setRNumber("");
    setRSource(initialType === "TRANSFER" ? "STOCK_TRANSFER" : "MANUAL");
    setRWarehouse(warehouses[0] || "Main Warehouse");
    setRTargetWarehouse(warehouses[1] || "Branch Warehouse");
    setRStatus("DRAFT");
    setRDate(todayDateInput());
    setRReferenceNo("");
    setRNotes("");
    setRItems([createEmptyItem()]);
    setError(null);
    setShowModal(true);
  };

  const openEditModal = (r: RequisitionRecord) => {
    setEditingId(r.id);
    setRType(r.type);
    setRNumber(r.requisitionNumber);
    setRSource(r.source);
    setRWarehouse(r.warehouse);
    setRTargetWarehouse(r.targetWarehouse || warehouses[1] || "Branch Warehouse");
    setRStatus(r.status);
    setRDate(r.requisitionDate.slice(0, 10));
    setRReferenceNo(r.referenceNo ?? "");
    setRNotes(r.notes ?? "");
    setRItems(
      r.items.length > 0
        ? r.items.map((item, idx) => ({
            key: item.id || `${r.id}-${idx}`,
            productId: item.productId ?? "",
            productName: item.productName,
            code: item.code ?? "",
            unit: item.unit || "Pcs",
            quantity: String(Number(item.quantity)),
            unitCost: String(Number(item.unitCost)),
          }))
        : [createEmptyItem()]
    );
    setError(null);
    setShowModal(true);
  };

  const handleSelectProduct = (key: string, productId: string) => {
    const product = products.find((p) => p.id === productId);
    setRItems((prev) =>
      prev.map((item) => {
        if (item.key !== key) return item;
        if (!product) {
          return { ...item, productId: "" };
        }
        return {
          ...item,
          productId: product.id,
          productName: isAr && product.nameAr ? product.nameAr : product.name,
          code: product.code,
          unit: product.unit || "Pcs",
          unitCost: String(Number(product.costPrice)),
        };
      })
    );
  };

  const updateItemField = (
    key: string,
    field: keyof DraftItem,
    value: string
  ) => {
    setRItems((prev) =>
      prev.map((item) => (item.key === key ? { ...item, [field]: value } : item))
    );
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rWarehouse.trim()) {
      setError(isAr ? "يرجى تحديد المستودع." : "Warehouse is required.");
      return;
    }
    if (rType === "TRANSFER" && !rTargetWarehouse.trim()) {
      setError(
        isAr
          ? "يرجى تحديد المستودع المحول إليه."
          : "Target warehouse is required for transfers."
      );
      return;
    }

    const validItems = rItems
      .filter((item) => item.productName.trim() !== "")
      .map((item) => ({
        productId: item.productId || null,
        productName: item.productName.trim(),
        code: item.code.trim() || null,
        unit: item.unit.trim() || "Pcs",
        quantity: Number(item.quantity) || 1,
        unitCost: Number(item.unitCost) || 0,
      }));

    setSaving(true);
    setError(null);
    try {
      const url = editingId
        ? `/api/inventory/requisitions/${editingId}`
        : "/api/inventory/requisitions";
      const method = editingId ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          requisitionNumber: rNumber.trim() || null,
          type: rType,
          source: rSource,
          warehouse: rWarehouse.trim(),
          targetWarehouse: rType === "TRANSFER" ? rTargetWarehouse.trim() : null,
          status: rStatus,
          requisitionDate: rDate,
          referenceNo: rReferenceNo.trim() || null,
          notes: rNotes.trim() || null,
          items: validItems,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to save requisition.");
        return;
      }
      setShowModal(false);
      await loadData();
      showNotice(
        editingId
          ? isAr
            ? "تم تحديث طلب الصرف بنجاح."
            : "Requisition updated."
          : isAr
            ? "تمت إضافة طلب الصرف بنجاح."
            : "Requisition added."
      );
    } catch {
      setError("Network error while saving requisition.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (
      !window.confirm(
        isAr ? "هل تريد حذف طلب الصرف هذا؟" : "Delete this requisition?"
      )
    ) {
      return;
    }
    const res = await fetch(`/api/inventory/requisitions/${id}`, {
      method: "DELETE",
    });
    if (res.ok) {
      setSelectedIds((prev) => prev.filter((item) => item !== id));
      await loadData();
      showNotice(isAr ? "تم حذف طلب الصرف." : "Requisition deleted.");
    }
  };

  const handleBulkDelete = async () => {
    setBulkOpen(false);
    if (selectedIds.length === 0) return;
    if (
      !window.confirm(
        isAr
          ? `حذف ${selectedIds.length} طلبات محددة؟`
          : `Delete ${selectedIds.length} selected requisition(s)?`
      )
    ) {
      return;
    }
    for (const id of selectedIds) {
      await fetch(`/api/inventory/requisitions/${id}`, { method: "DELETE" });
    }
    setSelectedIds([]);
    await loadData();
    showNotice(isAr ? "تم حذف الطلبات المحددة." : "Selected requisitions deleted.");
  };

  const handleBulkStatus = async (status: RequisitionStatus) => {
    setBulkOpen(false);
    if (selectedIds.length === 0) return;
    for (const id of selectedIds) {
      await fetch(`/api/inventory/requisitions/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
    }
    await loadData();
    showNotice(
      isAr ? "تم تحديث حالة الطلبات المحددة." : "Selected requisitions updated."
    );
  };

  const toggleSelectAllPage = () => {
    const ids = pageItems.map((r) => r.id);
    const allSel = ids.length > 0 && ids.every((id) => selectedIds.includes(id));
    if (allSel) {
      setSelectedIds((prev) => prev.filter((id) => !ids.includes(id)));
    } else {
      setSelectedIds((prev) => Array.from(new Set([...prev, ...ids])));
    }
  };

  const sourceLabel = (src: RequisitionSource) => {
    const match = SOURCE_OPTIONS.find((s) => s.value === src);
    return match ? (isAr ? match.ar : match.en) : src;
  };

  const statusMeta = (st: RequisitionStatus) =>
    STATUS_OPTIONS.find((s) => s.value === st) ?? STATUS_OPTIONS[0];

  const typeMeta = (tp: RequisitionType) =>
    TYPE_OPTIONS.find((x) => x.value === tp) ?? TYPE_OPTIONS[0];

  const draftTotalCost = rItems.reduce(
    (sum, item) => sum + (Number(item.quantity) || 0) * (Number(item.unitCost) || 0),
    0
  );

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
                    pageItems.every((r) => selectedIds.includes(r.id))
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
                  onClick={() => handleBulkStatus("APPROVED")}
                  className="block w-full px-3.5 py-2 text-start text-sm text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                >
                  {isAr ? "اعتماد المحدد" : "Set Approved"}
                </button>
                <button
                  type="button"
                  disabled={selectedIds.length === 0}
                  onClick={() => handleBulkStatus("COMPLETED")}
                  className="block w-full px-3.5 py-2 text-start text-sm text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                >
                  {isAr ? "تحديد كمكتمل" : "Set Completed"}
                </button>
                <button
                  type="button"
                  disabled={selectedIds.length === 0}
                  onClick={() => handleBulkStatus("CANCELLED")}
                  className="block w-full px-3.5 py-2 text-start text-sm text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                >
                  {isAr ? "إلغاء المحدد" : "Set Cancelled"}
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

          {/* Split + Add button with dropdown */}
          <div className="relative" ref={addMenuRef}>
            <div className="inline-flex overflow-hidden rounded-xs shadow-xs">
              <button
                type="button"
                onClick={() => openAddModal("INBOUND")}
                className="inline-flex items-center gap-1.5 bg-[#5cb071] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#4ea063]"
              >
                <Plus className="h-4 w-4" strokeWidth={2.5} />
                <span>{isAr ? "إضافة" : "Add"}</span>
              </button>
              <button
                type="button"
                onClick={() => setAddMenuOpen((prev) => !prev)}
                className="border-s border-[#4ea063] bg-[#5cb071] px-2 py-2 text-white transition hover:bg-[#4ea063]"
                aria-label="Add requisition options"
              >
                <ChevronDown className="h-4 w-4" />
              </button>
            </div>
            {addMenuOpen && (
              <div className="absolute end-0 z-20 mt-1 w-56 rounded-lg border border-slate-200 bg-white py-1 shadow-lg">
                <button
                  type="button"
                  onClick={() => openAddModal("INBOUND")}
                  className="block w-full px-3.5 py-2 text-start text-sm text-slate-700 hover:bg-slate-50"
                >
                  {isAr ? "إذن إضافة مخزني" : "Add Inbound Requisition"}
                </button>
                <button
                  type="button"
                  onClick={() => openAddModal("OUTBOUND")}
                  className="block w-full px-3.5 py-2 text-start text-sm text-slate-700 hover:bg-slate-50"
                >
                  {isAr ? "إذن صرف مخزني" : "Add Outbound Requisition"}
                </button>
                <button
                  type="button"
                  onClick={() => openAddModal("TRANSFER")}
                  className="block w-full px-3.5 py-2 text-start text-sm text-slate-700 hover:bg-slate-50"
                >
                  {isAr ? "إذن تحويل بين مستودعات" : "Add Transfer Requisition"}
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Optional Summary Stats */}
      {showStats && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-sm border border-slate-200 bg-white px-4 py-3 shadow-2xs">
            <p className="text-xs font-semibold uppercase text-slate-500">
              {isAr ? "الإجمالي" : "Total"}
            </p>
            <p className="mt-1 text-xl font-bold text-slate-900">
              {requisitions.length}
            </p>
          </div>
          <div className="rounded-sm border border-slate-200 bg-white px-4 py-3 shadow-2xs">
            <p className="text-xs font-semibold uppercase text-slate-500">
              {isAr ? "إضافة" : "Inbound"}
            </p>
            <p className="mt-1 text-xl font-bold text-emerald-700">
              {requisitions.filter((r) => r.type === "INBOUND").length}
            </p>
          </div>
          <div className="rounded-sm border border-slate-200 bg-white px-4 py-3 shadow-2xs">
            <p className="text-xs font-semibold uppercase text-slate-500">
              {isAr ? "صرف" : "Outbound"}
            </p>
            <p className="mt-1 text-xl font-bold text-amber-600">
              {requisitions.filter((r) => r.type === "OUTBOUND").length}
            </p>
          </div>
          <div className="rounded-sm border border-slate-200 bg-white px-4 py-3 shadow-2xs">
            <p className="text-xs font-semibold uppercase text-slate-500">
              {isAr ? "تحويل" : "Transfer"}
            </p>
            <p className="mt-1 text-xl font-bold text-indigo-700">
              {requisitions.filter((r) => r.type === "TRANSFER").length}
            </p>
          </div>
        </div>
      )}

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
                {isAr ? "رقم الطلب" : "Requisition Number"}
              </label>
              <input
                type="text"
                value={draftNumber}
                onChange={(e) => setDraftNumber(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleSearch()}
                className="w-full rounded-xs border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700">
                {isAr ? "مصدر الطلب" : "Requisition Source"}
              </label>
              <select
                value={draftSource}
                onChange={(e) =>
                  setDraftSource(e.target.value as "ALL" | RequisitionSource)
                }
                className="w-full rounded-xs border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 focus:border-blue-500 focus:outline-none"
              >
                <option value="ALL">{t.common.all}</option>
                {SOURCE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {isAr ? opt.ar : opt.en}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700">
                {isAr ? "المستودع" : "Warehouse"}
              </label>
              <select
                value={draftWarehouse}
                onChange={(e) => setDraftWarehouse(e.target.value)}
                className="w-full rounded-xs border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 focus:border-blue-500 focus:outline-none"
              >
                <option value="ALL">{t.common.all}</option>
                {warehouses.map((w) => (
                  <option key={w} value={w}>
                    {w}
                  </option>
                ))}
              </select>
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
                    setDraftType(e.target.value as "ALL" | RequisitionType)
                  }
                  className="w-full rounded-xs border border-slate-200 bg-white px-3 py-2 text-sm"
                >
                  <option value="ALL">{t.common.all}</option>
                  {TYPE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {isAr ? opt.ar : opt.en}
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
                    setDraftStatus(e.target.value as "ALL" | RequisitionStatus)
                  }
                  className="w-full rounded-xs border border-slate-200 bg-white px-3 py-2 text-sm"
                >
                  <option value="ALL">{t.common.all}</option>
                  {STATUS_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {isAr ? opt.ar : opt.en}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700">
                  {isAr ? "من تاريخ" : "Date From"}
                </label>
                <input
                  type="date"
                  value={draftDateFrom}
                  onChange={(e) => setDraftDateFrom(e.target.value)}
                  className="w-full rounded-xs border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700">
                  {isAr ? "إلى تاريخ" : "Date To"}
                </label>
                <input
                  type="date"
                  value={draftDateTo}
                  onChange={(e) => setDraftDateTo(e.target.value)}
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
            {isAr ? "لم يتم العثور على طلبات، " : "No Requisitions found, "}
            <button
              type="button"
              onClick={() => openAddModal("INBOUND")}
              className="font-semibold underline hover:text-[#52360e]"
            >
              {isAr ? "اضغط هنا للإضافة" : "click here to add"}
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
                      pageItems.every((r) => selectedIds.includes(r.id))
                    }
                    onChange={toggleSelectAllPage}
                    className="h-4 w-4 rounded border-slate-300 text-emerald-600"
                  />
                </th>
                <th className="px-4 py-3 text-start">
                  {isAr ? "رقم الطلب" : "Requisition #"}
                </th>
                <th className="px-4 py-3 text-start">
                  {isAr ? "النوع" : "Type"}
                </th>
                <th className="px-4 py-3 text-start">
                  {isAr ? "المصدر" : "Source"}
                </th>
                <th className="px-4 py-3 text-start">
                  {isAr ? "المستودع" : "Warehouse"}
                </th>
                <th className="px-4 py-3 text-start">
                  {isAr ? "التاريخ" : "Date"}
                </th>
                <th className="px-4 py-3 text-end">
                  {isAr ? "الأصناف" : "Items"}
                </th>
                <th className="px-4 py-3 text-center">
                  {isAr ? "الحالة" : "Status"}
                </th>
                <th className="px-4 py-3 text-end">{t.common.actions}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {pageItems.map((r) => {
                const tm = typeMeta(r.type);
                const sm = statusMeta(r.status);
                const totalValue = r.items.reduce(
                  (sum, it) => sum + Number(it.quantity) * Number(it.unitCost),
                  0
                );
                return (
                  <tr key={r.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <input
                        type="checkbox"
                        checked={selectedIds.includes(r.id)}
                        onChange={() =>
                          setSelectedIds((prev) =>
                            prev.includes(r.id)
                              ? prev.filter((id) => id !== r.id)
                              : [...prev, r.id]
                          )
                        }
                        className="h-4 w-4 rounded border-slate-300 text-emerald-600"
                      />
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-mono text-xs font-bold text-slate-900">
                        {r.requisitionNumber}
                      </div>
                      {r.referenceNo && (
                        <div className="text-[11px] text-slate-500">
                          {isAr ? "مرجع:" : "Ref:"} {r.referenceNo}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded-md px-2 py-0.5 text-xs font-semibold ${tm.badge}`}
                      >
                        {isAr ? tm.ar : tm.en}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-700">
                      {sourceLabel(r.source)}
                    </td>
                    <td className="px-4 py-3 text-xs font-medium text-slate-800">
                      <span className="inline-flex items-center gap-1">
                        <span>{r.warehouse}</span>
                        {r.type === "TRANSFER" && r.targetWarehouse && (
                          <>
                            <ArrowRight className="h-3 w-3 text-slate-400 rtl:rotate-180" />
                            <span>{r.targetWarehouse}</span>
                          </>
                        )}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      {r.requisitionDate.slice(0, 10)}
                    </td>
                    <td className="px-4 py-3 text-end text-xs">
                      <div className="font-semibold text-slate-900">
                        {r.items.length} {isAr ? "صنف" : "item(s)"}
                      </div>
                      {totalValue > 0 && (
                        <div className="text-[11px] text-slate-500">
                          {formatCurrency(totalValue, currency, locale)}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 text-center">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${sm.badge}`}
                      >
                        {isAr ? sm.ar : sm.en}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEditModal(r)}
                          className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                          title={t.common.edit}
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(r.id)}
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

      {/* Add / Edit Requisition Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <form
            onSubmit={handleSave}
            className="max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-lg font-bold text-slate-900">
                {editingId
                  ? isAr
                    ? "تعديل طلب الصرف"
                    : "Edit Requisition"
                  : isAr
                    ? "إضافة طلب صرف"
                    : "Add Requisition"}
              </h3>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {error && (
              <div className="mt-4 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700">
                {error}
              </div>
            )}

            <div className="mt-4 space-y-4">
              {/* Type tabs */}
              <div className="flex gap-2">
                {TYPE_OPTIONS.map((tp) => (
                  <button
                    key={tp.value}
                    type="button"
                    onClick={() => setRType(tp.value)}
                    className={`flex-1 rounded-lg border-2 py-2 text-sm font-bold transition ${
                      rType === tp.value
                        ? "border-emerald-600 bg-emerald-50 text-emerald-800"
                        : "border-slate-200 text-slate-600 hover:border-slate-300"
                    }`}
                  >
                    {isAr ? tp.ar : tp.en}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    {isAr ? "رقم الطلب (تلقائي)" : "Requisition # (auto)"}
                  </label>
                  <input
                    type="text"
                    value={rNumber}
                    onChange={(e) => setRNumber(e.target.value)}
                    placeholder="REQ-0001"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm focus:border-emerald-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    {isAr ? "التاريخ" : "Date"}
                  </label>
                  <input
                    type="date"
                    value={rDate}
                    onChange={(e) => setRDate(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    {isAr ? "الحالة" : "Status"}
                  </label>
                  <select
                    value={rStatus}
                    onChange={(e) =>
                      setRStatus(e.target.value as RequisitionStatus)
                    }
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                  >
                    {STATUS_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {isAr ? opt.ar : opt.en}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    {isAr ? "المصدر" : "Source"}
                  </label>
                  <select
                    value={rSource}
                    onChange={(e) =>
                      setRSource(e.target.value as RequisitionSource)
                    }
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                  >
                    {SOURCE_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {isAr ? opt.ar : opt.en}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    {rType === "TRANSFER"
                      ? isAr
                        ? "من مستودع"
                        : "From Warehouse"
                      : isAr
                        ? "المستودع"
                        : "Warehouse"}
                  </label>
                  <input
                    type="text"
                    list="warehouse-options"
                    value={rWarehouse}
                    onChange={(e) => setRWarehouse(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
                  />
                  <datalist id="warehouse-options">
                    {warehouses.map((w) => (
                      <option key={w} value={w} />
                    ))}
                  </datalist>
                </div>
                {rType === "TRANSFER" ? (
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      {isAr ? "إلى مستودع" : "To Warehouse"}
                    </label>
                    <input
                      type="text"
                      list="warehouse-options"
                      value={rTargetWarehouse}
                      onChange={(e) => setRTargetWarehouse(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
                    />
                  </div>
                ) : (
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      {isAr ? "رقم المرجع" : "Reference No."}
                    </label>
                    <input
                      type="text"
                      value={rReferenceNo}
                      onChange={(e) => setRReferenceNo(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
                    />
                  </div>
                )}
              </div>

              {/* Items section */}
              <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50/50 p-3.5">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-bold uppercase tracking-wide text-slate-700">
                    {isAr ? "الأصناف" : "Items"}
                  </h4>
                  <button
                    type="button"
                    onClick={() =>
                      setRItems((prev) => [...prev, createEmptyItem()])
                    }
                    className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>{isAr ? "إضافة صنف" : "Add Item"}</span>
                  </button>
                </div>

                <div className="space-y-2">
                  {rItems.map((item) => (
                    <div
                      key={item.key}
                      className="grid grid-cols-1 gap-2 rounded-lg border border-slate-200 bg-white p-2.5 sm:grid-cols-12 sm:items-end"
                    >
                      <div className="sm:col-span-5">
                        <label className="mb-1 block text-[11px] font-medium text-slate-500">
                          {isAr ? "المنتج / الاسم" : "Product / Name"}
                        </label>
                        <div className="flex flex-col gap-1.5">
                          {products.length > 0 && (
                            <select
                              value={item.productId}
                              onChange={(e) =>
                                handleSelectProduct(item.key, e.target.value)
                              }
                              className="w-full rounded-md border border-slate-200 bg-slate-50 px-2 py-1.5 text-xs"
                            >
                              <option value="">
                                {isAr
                                  ? "-- اختر من المنتجات --"
                                  : "-- Select from products --"}
                              </option>
                              {products.map((p) => (
                                <option key={p.id} value={p.id}>
                                  {p.code} — {isAr && p.nameAr ? p.nameAr : p.name}
                                </option>
                              ))}
                            </select>
                          )}
                          <input
                            type="text"
                            value={item.productName}
                            onChange={(e) =>
                              updateItemField(
                                item.key,
                                "productName",
                                e.target.value
                              )
                            }
                            placeholder={isAr ? "اسم الصنف" : "Item name"}
                            className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-xs"
                          />
                        </div>
                      </div>
                      <div className="sm:col-span-2">
                        <label className="mb-1 block text-[11px] font-medium text-slate-500">
                          {isAr ? "الوحدة" : "Unit"}
                        </label>
                        <input
                          type="text"
                          value={item.unit}
                          onChange={(e) =>
                            updateItemField(item.key, "unit", e.target.value)
                          }
                          className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-xs"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label className="mb-1 block text-[11px] font-medium text-slate-500">
                          {isAr ? "الكمية" : "Qty"}
                        </label>
                        <input
                          type="number"
                          min={0.01}
                          step="0.01"
                          value={item.quantity}
                          onChange={(e) =>
                            updateItemField(item.key, "quantity", e.target.value)
                          }
                          className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-end text-xs"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label className="mb-1 block text-[11px] font-medium text-slate-500">
                          {isAr ? "التكلفة" : "Unit Cost"}
                        </label>
                        <input
                          type="number"
                          min={0}
                          step="0.01"
                          value={item.unitCost}
                          onChange={(e) =>
                            updateItemField(item.key, "unitCost", e.target.value)
                          }
                          className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-end text-xs"
                        />
                      </div>
                      <div className="flex justify-end sm:col-span-1">
                        <button
                          type="button"
                          onClick={() =>
                            setRItems((prev) =>
                              prev.length > 1
                                ? prev.filter((x) => x.key !== item.key)
                                : [createEmptyItem()]
                            )
                          }
                          className="rounded-md p-1.5 text-rose-500 hover:bg-rose-50"
                          title={t.common.delete}
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="flex justify-end pt-1 text-xs font-bold text-slate-700">
                  {isAr ? "الإجمالي التقديري:" : "Estimated Total:"}{" "}
                  <span className="ms-1.5 text-slate-900">
                    {formatCurrency(draftTotalCost, currency, locale)}
                  </span>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  {isAr ? "ملاحظات" : "Notes"}
                </label>
                <textarea
                  rows={2}
                  value={rNotes}
                  onChange={(e) => setRNotes(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
                />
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
