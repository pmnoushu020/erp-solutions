"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ChevronDown,
  LineChart,
  Plus,
  ArrowLeft,
  Pencil,
  Trash2,
  X,
  Loader2,
  CheckCircle2,
  Printer,
  RefreshCw,
} from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";

type StocktakingStatus = "DRAFT" | "IN_PROGRESS" | "SETTLED";

interface ProductOption {
  id: string;
  code: string;
  name: string;
  nameAr: string | null;
  unit: string;
  stockQty: string | number;
  costPrice: string | number;
}

interface StocktakingItemRecord {
  id?: string;
  productId: string | null;
  productName: string;
  code: string | null;
  unit: string;
  systemQty: string | number;
  countedQty: string | number;
  unitCost: string | number;
  notes: string | null;
}

interface StocktakingRecord {
  id: string;
  stocktakingNumber: string;
  warehouse: string;
  status: StocktakingStatus;
  stocktakingDate: string;
  notes: string | null;
  items: StocktakingItemRecord[];
}

interface DraftItem {
  key: string;
  productId: string;
  productName: string;
  code: string;
  unit: string;
  systemQty: string;
  countedQty: string;
  unitCost: string;
}

const STATUS_OPTIONS: Array<{
  value: StocktakingStatus;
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
    value: "IN_PROGRESS",
    en: "In Progress",
    ar: "قيد الجرد",
    badge: "bg-amber-100 text-amber-800",
  },
  {
    value: "SETTLED",
    en: "Settled",
    ar: "معتمد / مسوى",
    badge: "bg-emerald-100 text-emerald-800",
  },
];

function createEmptyItem(): DraftItem {
  return {
    key: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    productId: "",
    productName: "",
    code: "",
    unit: "Pcs",
    systemQty: "0",
    countedQty: "0",
    unitCost: "0",
  };
}

function todayDateInput(): string {
  return new Date().toISOString().slice(0, 10);
}

function nowTimeInput(): string {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, "0")}:${String(
    d.getMinutes()
  ).padStart(2, "0")}`;
}

function formatDateTimeDisplay(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso.slice(0, 10);
  const datePart = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(
    2,
    "0"
  )}-${String(d.getDate()).padStart(2, "0")}`;
  const timePart = `${String(d.getHours()).padStart(2, "0")}:${String(
    d.getMinutes()
  ).padStart(2, "0")}`;
  return `${datePart} ${timePart}`;
}

export default function ManageStocktakingsPage() {
  const router = useRouter();
  const { t, locale } = useLanguage();
  const isAr = locale === "ar";

  const [stocktakings, setStocktakings] = useState<StocktakingRecord[]>([]);
  const [products, setProducts] = useState<ProductOption[]>([]);
  const [warehouses, setWarehouses] = useState<string[]>(["Primary Warehouse"]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkOpen, setBulkOpen] = useState(false);
  const bulkRef = useRef<HTMLDivElement>(null);

  const [showStats, setShowStats] = useState(false);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Add / Edit modal
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [sNumber, setSNumber] = useState("");
  const [sWarehouse, setSWarehouse] = useState("Primary Warehouse");
  const [sStatus, setSStatus] = useState<StocktakingStatus>("DRAFT");
  const [sDate, setSDate] = useState(todayDateInput());
  const [sTime, setSTime] = useState(nowTimeInput());
  const [sNotes, setSNotes] = useState("");
  const [sItems, setSItems] = useState<DraftItem[]>([createEmptyItem()]);
  const [saving, setSaving] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/inventory/stocktakings", {
        cache: "no-store",
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to load stocktakings.");
        return;
      }
      setStocktakings(
        Array.isArray(data.stocktakings) ? data.stocktakings : []
      );
      setProducts(Array.isArray(data.products) ? data.products : []);
      if (Array.isArray(data.warehouses) && data.warehouses.length > 0) {
        setWarehouses(data.warehouses);
      }
    } catch {
      setError("Network error while loading stocktakings.");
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
    };
    document.addEventListener("mousedown", onOutside);
    return () => document.removeEventListener("mousedown", onOutside);
  }, []);

  const showNotice = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice(null), 3000);
  };

  const openAddModal = () => {
    setEditingId(null);
    setSNumber("");
    setSWarehouse(warehouses[0] || "Primary Warehouse");
    setSStatus("DRAFT");
    setSDate(todayDateInput());
    setSTime(nowTimeInput());
    setSNotes("");
    setSItems([createEmptyItem()]);
    setError(null);
    setShowModal(true);
  };

  const openEditModal = (s: StocktakingRecord) => {
    setEditingId(s.id);
    setSNumber(s.stocktakingNumber);
    setSWarehouse(s.warehouse);
    setSStatus(s.status);
    const d = new Date(s.stocktakingDate);
    if (!Number.isNaN(d.getTime())) {
      setSDate(
        `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(
          2,
          "0"
        )}-${String(d.getDate()).padStart(2, "0")}`
      );
      setSTime(
        `${String(d.getHours()).padStart(2, "0")}:${String(
          d.getMinutes()
        ).padStart(2, "0")}`
      );
    } else {
      setSDate(s.stocktakingDate.slice(0, 10));
      setSTime("00:00");
    }
    setSNotes(s.notes ?? "");
    setSItems(
      s.items.length > 0
        ? s.items.map((item, idx) => ({
            key: item.id || `${s.id}-${idx}`,
            productId: item.productId ?? "",
            productName: item.productName,
            code: item.code ?? "",
            unit: item.unit || "Pcs",
            systemQty: String(Number(item.systemQty)),
            countedQty: String(Number(item.countedQty)),
            unitCost: String(Number(item.unitCost)),
          }))
        : [createEmptyItem()]
    );
    setError(null);
    setShowModal(true);
  };

  const handleLoadAllProducts = () => {
    if (products.length === 0) return;
    setSItems(
      products.map((p) => ({
        key: `${p.id}-${Date.now()}`,
        productId: p.id,
        productName: isAr && p.nameAr ? p.nameAr : p.name,
        code: p.code,
        unit: p.unit || "Pcs",
        systemQty: String(Number(p.stockQty)),
        countedQty: String(Number(p.stockQty)),
        unitCost: String(Number(p.costPrice)),
      }))
    );
  };

  const handleSelectProduct = (key: string, productId: string) => {
    const p = products.find((x) => x.id === productId);
    setSItems((prev) =>
      prev.map((item) => {
        if (item.key !== key) return item;
        if (!p) return { ...item, productId: "" };
        return {
          ...item,
          productId: p.id,
          productName: isAr && p.nameAr ? p.nameAr : p.name,
          code: p.code,
          unit: p.unit || "Pcs",
          systemQty: String(Number(p.stockQty)),
          countedQty: String(Number(p.stockQty)),
          unitCost: String(Number(p.costPrice)),
        };
      })
    );
  };

  const updateItemField = (
    key: string,
    field: keyof DraftItem,
    value: string
  ) => {
    setSItems((prev) =>
      prev.map((item) => (item.key === key ? { ...item, [field]: value } : item))
    );
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const validItems = sItems
      .filter((item) => item.productName.trim() !== "")
      .map((item) => ({
        productId: item.productId || null,
        productName: item.productName.trim(),
        code: item.code.trim() || null,
        unit: item.unit.trim() || "Pcs",
        systemQty: Number(item.systemQty) || 0,
        countedQty: Number(item.countedQty) || 0,
        unitCost: Number(item.unitCost) || 0,
      }));

    setSaving(true);
    setError(null);
    try {
      const url = editingId
        ? `/api/inventory/stocktakings/${editingId}`
        : "/api/inventory/stocktakings";
      const method = editingId ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          stocktakingNumber: sNumber.trim() || null,
          warehouse: sWarehouse.trim() || "Primary Warehouse",
          status: sStatus,
          stocktakingDate: new Date(
            `${sDate}T${sTime || "00:00"}`
          ).toISOString(),
          notes: sNotes.trim() || null,
          items: validItems,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to save stocktaking.");
        return;
      }
      setShowModal(false);
      await loadData();
      showNotice(
        editingId
          ? isAr
            ? "تم تحديث الجرد بنجاح."
            : "Stocktaking updated."
          : isAr
            ? "تمت إضافة الجرد بنجاح."
            : "Stocktaking added."
      );
    } catch {
      setError("Network error while saving stocktaking.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (
      !window.confirm(
        isAr ? "هل تريد حذف سجل الجرد هذا؟" : "Delete this stocktaking record?"
      )
    ) {
      return;
    }
    const res = await fetch(`/api/inventory/stocktakings/${id}`, {
      method: "DELETE",
    });
    if (res.ok) {
      setSelectedIds((prev) => prev.filter((item) => item !== id));
      await loadData();
      showNotice(isAr ? "تم حذف سجل الجرد." : "Stocktaking deleted.");
    }
  };

  const handleBulkStatus = async (status: StocktakingStatus) => {
    setBulkOpen(false);
    if (selectedIds.length === 0) return;
    for (const id of selectedIds) {
      await fetch(`/api/inventory/stocktakings/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
    }
    await loadData();
    showNotice(
      isAr ? "تم تحديث حالة السجلات المحددة." : "Selected records updated."
    );
  };

  const handleBulkDelete = async () => {
    setBulkOpen(false);
    if (selectedIds.length === 0) return;
    if (
      !window.confirm(
        isAr
          ? `حذف ${selectedIds.length} سجلات محددة؟`
          : `Delete ${selectedIds.length} selected record(s)?`
      )
    ) {
      return;
    }
    for (const id of selectedIds) {
      await fetch(`/api/inventory/stocktakings/${id}`, { method: "DELETE" });
    }
    setSelectedIds([]);
    await loadData();
    showNotice(
      isAr ? "تم حذف السجلات المحددة." : "Selected records deleted."
    );
  };

  const toggleSelectAll = () => {
    const ids = stocktakings.map((s) => s.id);
    const allSel = ids.length > 0 && ids.every((id) => selectedIds.includes(id));
    setSelectedIds(allSel ? [] : ids);
  };

  const statusMeta = (st: StocktakingStatus) =>
    STATUS_OPTIONS.find((s) => s.value === st) ?? STATUS_OPTIONS[0];

  return (
    <div className="space-y-4">
      {/* Top Toolbar matching screenshot */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative" ref={bulkRef}>
          <div className="inline-flex items-center overflow-hidden rounded-xs border border-slate-200 bg-[#e9edf3]">
            <label className="flex cursor-pointer items-center px-2.5 py-2">
              <input
                type="checkbox"
                checked={
                  stocktakings.length > 0 &&
                  stocktakings.every((s) => selectedIds.includes(s.id))
                }
                onChange={toggleSelectAll}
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
                onClick={() => handleBulkStatus("IN_PROGRESS")}
                className="block w-full px-3.5 py-2 text-start text-sm text-slate-700 hover:bg-slate-50 disabled:opacity-40"
              >
                {isAr ? "تحديد كقيد الجرد" : "Set In Progress"}
              </button>
              <button
                type="button"
                disabled={selectedIds.length === 0}
                onClick={() => handleBulkStatus("SETTLED")}
                className="block w-full px-3.5 py-2 text-start text-sm text-slate-700 hover:bg-slate-50 disabled:opacity-40"
              >
                {isAr ? "اعتماد وتسوية" : "Set Settled"}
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
            onClick={openAddModal}
            className="inline-flex items-center gap-1.5 rounded-xs bg-[#5cb071] px-4 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-[#4ea063]"
          >
            <Plus className="h-4 w-4" strokeWidth={2.5} />
            <span>{isAr ? "إضافة جرد" : "Add Stocktaking"}</span>
          </button>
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
              {stocktakings.length}
            </p>
          </div>
          <div className="rounded-sm border border-slate-200 bg-white px-4 py-3 shadow-2xs">
            <p className="text-xs font-semibold uppercase text-slate-500">
              {isAr ? "مسودة" : "Draft"}
            </p>
            <p className="mt-1 text-xl font-bold text-slate-700">
              {stocktakings.filter((s) => s.status === "DRAFT").length}
            </p>
          </div>
          <div className="rounded-sm border border-slate-200 bg-white px-4 py-3 shadow-2xs">
            <p className="text-xs font-semibold uppercase text-slate-500">
              {isAr ? "قيد الجرد" : "In Progress"}
            </p>
            <p className="mt-1 text-xl font-bold text-amber-600">
              {stocktakings.filter((s) => s.status === "IN_PROGRESS").length}
            </p>
          </div>
          <div className="rounded-sm border border-slate-200 bg-white px-4 py-3 shadow-2xs">
            <p className="text-xs font-semibold uppercase text-slate-500">
              {isAr ? "معتمد / مسوى" : "Settled"}
            </p>
            <p className="mt-1 text-xl font-bold text-emerald-700">
              {stocktakings.filter((s) => s.status === "SETTLED").length}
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

      {/* Main Content / Empty State Card matching screenshot */}
      {loading ? (
        <div className="flex items-center justify-center gap-2 rounded-xs border border-slate-200 bg-white p-14 text-sm text-slate-500">
          <Loader2 className="h-4 w-4 animate-spin" />
          <span>{t.common.loading}</span>
        </div>
      ) : stocktakings.length === 0 ? (
        <div className="flex min-h-[260px] flex-col items-center justify-center rounded-xs border border-slate-200 bg-white px-6 py-14 shadow-2xs sm:flex-row sm:gap-10">
          {/* Stacked records + warning triangle illustration matching screenshot */}
          <svg
            width="124"
            height="108"
            viewBox="0 0 124 108"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            aria-hidden="true"
            className="mb-6 shrink-0 sm:mb-0"
          >
            {/* Row 1 */}
            <rect x="6" y="8" width="66" height="24" rx="4" fill="#d8dfe8" />
            <circle cx="19" cy="20" r="5" fill="#9aa7b8" />
            <rect x="29" y="15" width="32" height="4" rx="2" fill="#9aa7b8" />
            <rect x="29" y="22" width="22" height="3" rx="1.5" fill="#b4becb" />
            {/* Row 2 */}
            <rect x="6" y="39" width="66" height="24" rx="4" fill="#d8dfe8" />
            <circle cx="19" cy="51" r="5" fill="#9aa7b8" />
            <rect x="29" y="46" width="30" height="4" rx="2" fill="#9aa7b8" />
            <rect x="29" y="53" width="20" height="3" rx="1.5" fill="#b4becb" />
            {/* Row 3 */}
            <rect x="6" y="70" width="66" height="24" rx="4" fill="#d8dfe8" />
            <circle cx="19" cy="82" r="5" fill="#9aa7b8" />
            <rect x="29" y="77" width="28" height="4" rx="2" fill="#9aa7b8" />
            <rect x="29" y="84" width="18" height="3" rx="1.5" fill="#b4becb" />
            {/* Warning triangle overlay */}
            <path
              d="M78 30L116 94C118 97.3 115.6 101.5 111.7 101.5H44.3C40.4 101.5 38 97.3 40 94L78 30Z"
              fill="#e6ebf2"
              stroke="#7f8b9a"
              strokeWidth="4"
              strokeLinejoin="round"
            />
            <rect x="74.5" y="53" width="7" height="24" rx="3.5" fill="#6d7887" />
            <circle cx="78" cy="86" r="4" fill="#6d7887" />
          </svg>

          <div className="space-y-4 text-center sm:text-start">
            <h2 className="text-lg font-bold text-[#3f4b5e]">
              {isAr ? "لم تتم إضافة أي سجلات بعد" : "No Records Added Yet"}
            </h2>
            <div className="flex flex-wrap items-center justify-center gap-6 text-sm font-medium sm:justify-start">
              <button
                type="button"
                onClick={() => router.back()}
                className="inline-flex items-center gap-1.5 text-[#3f7ee8] hover:underline"
              >
                <ArrowLeft className="h-4 w-4 rtl:rotate-180" />
                <span>
                  {isAr ? "العودة للصفحة السابقة" : "Go To Previous Page"}
                </span>
              </button>
              <button
                type="button"
                onClick={openAddModal}
                className="inline-flex items-center gap-1.5 text-[#4ea063] hover:underline"
              >
                <Plus className="h-4 w-4" />
                <span>{isAr ? "إضافة جرد" : "Add Stocktaking"}</span>
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xs border border-slate-200 bg-white shadow-2xs">
          <table className="w-full min-w-[780px] border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-600">
                <th className="w-10 px-4 py-3 text-start">
                  <input
                    type="checkbox"
                    checked={
                      stocktakings.length > 0 &&
                      stocktakings.every((s) => selectedIds.includes(s.id))
                    }
                    onChange={toggleSelectAll}
                    className="h-4 w-4 rounded border-slate-300 text-emerald-600"
                  />
                </th>
                <th className="px-4 py-3 text-start">
                  {isAr ? "رقم الجرد" : "Stocktaking #"}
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
                <th className="px-4 py-3 text-end">
                  {isAr ? "الفرق" : "Variance"}
                </th>
                <th className="px-4 py-3 text-center">
                  {isAr ? "الحالة" : "Status"}
                </th>
                <th className="px-4 py-3 text-end">{t.common.actions}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {stocktakings.map((s) => {
                const sm = statusMeta(s.status);
                const variance = s.items.reduce(
                  (sum, it) =>
                    sum + (Number(it.countedQty) - Number(it.systemQty)),
                  0
                );
                return (
                  <tr key={s.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <input
                        type="checkbox"
                        checked={selectedIds.includes(s.id)}
                        onChange={() =>
                          setSelectedIds((prev) =>
                            prev.includes(s.id)
                              ? prev.filter((id) => id !== s.id)
                              : [...prev, s.id]
                          )
                        }
                        className="h-4 w-4 rounded border-slate-300 text-emerald-600"
                      />
                    </td>
                    <td className="px-4 py-3 font-mono text-xs font-bold text-slate-900">
                      {s.stocktakingNumber}
                    </td>
                    <td className="px-4 py-3 text-xs font-medium text-slate-800">
                      {s.warehouse}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      {formatDateTimeDisplay(s.stocktakingDate)}
                    </td>
                    <td className="px-4 py-3 text-end text-xs font-semibold text-slate-900">
                      {s.items.length}
                    </td>
                    <td
                      className={`px-4 py-3 text-end text-xs font-bold ${
                        variance === 0
                          ? "text-slate-500"
                          : variance > 0
                            ? "text-emerald-700"
                            : "text-rose-600"
                      }`}
                    >
                      {variance > 0 ? `+${variance}` : variance}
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
                          onClick={() => openEditModal(s)}
                          className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                          title={t.common.edit}
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(s.id)}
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

      {/* Add / Edit Stocktaking Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <form
            onSubmit={handleSave}
            className="max-h-[92vh] w-full max-w-4xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-lg font-bold text-slate-900">
                {editingId
                  ? isAr
                    ? "تعديل الجرد"
                    : "Edit Stocktaking"
                  : isAr
                    ? "إضافة جرد مخزني"
                    : "Add Stocktaking"}
              </h3>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 print:hidden"
                >
                  <Printer className="h-3.5 w-3.5" />
                  <span>{isAr ? "طباعة" : "Print"}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 print:hidden"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            {error && (
              <div className="mt-4 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700">
                {error}
              </div>
            )}

            <div className="mt-4 space-y-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-5">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    {isAr ? "رقم الجرد (تلقائي)" : "Stocktaking # (auto)"}
                  </label>
                  <input
                    type="text"
                    value={sNumber}
                    onChange={(e) => setSNumber(e.target.value)}
                    placeholder="ST-0001"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm focus:border-emerald-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    {isAr ? "المستودع" : "Warehouse"}
                  </label>
                  <select
                    value={sWarehouse}
                    onChange={(e) => setSWarehouse(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                  >
                    {warehouses.map((w) => (
                      <option key={w} value={w}>
                        {w}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    {isAr ? "التاريخ" : "Date"}
                  </label>
                  <input
                    type="date"
                    value={sDate}
                    onChange={(e) => setSDate(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    {isAr ? "الوقت" : "Time"}
                  </label>
                  <input
                    type="time"
                    value={sTime}
                    onChange={(e) => setSTime(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    {isAr ? "الحالة" : "Status"}
                  </label>
                  <select
                    value={sStatus}
                    onChange={(e) =>
                      setSStatus(e.target.value as StocktakingStatus)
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
              </div>

              {/* Items section */}
              <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50/50 p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="text-xs font-bold uppercase tracking-wide text-slate-700">
                    {isAr ? "الأصناف" : "Items"}
                  </h4>
                  <div className="flex items-center gap-2 print:hidden">
                    {products.length > 0 && (
                      <button
                        type="button"
                        onClick={handleLoadAllProducts}
                        className="inline-flex items-center gap-1 rounded-md border border-blue-200 bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-700 hover:bg-blue-100"
                      >
                        <RefreshCw className="h-3.5 w-3.5" />
                        <span>
                          {isAr ? "تحميل كل المنتجات" : "Load All Products"}
                        </span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        setSItems((prev) => [...prev, createEmptyItem()])
                      }
                      className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>{isAr ? "إضافة صنف" : "Add Item"}</span>
                    </button>
                  </div>
                </div>

                <div className="space-y-2">
                  {sItems.map((item) => {
                    const diff =
                      (Number(item.countedQty) || 0) -
                      (Number(item.systemQty) || 0);
                    return (
                      <div
                        key={item.key}
                        className="grid grid-cols-1 gap-2 rounded-lg border border-slate-200 bg-white p-2.5 sm:grid-cols-12 sm:items-end"
                      >
                        <div className="sm:col-span-5">
                          <label className="mb-1 block text-[11px] font-medium text-slate-500">
                            {isAr ? "المنتج" : "Product"}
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
                                    ? "-- اختر منتج --"
                                    : "-- Select product --"}
                                </option>
                                {products.map((p) => (
                                  <option key={p.id} value={p.id}>
                                    {p.code} —{" "}
                                    {isAr && p.nameAr ? p.nameAr : p.name}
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
                              placeholder={isAr ? "اسم المنتج" : "Product name"}
                              className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-xs"
                            />
                          </div>
                        </div>
                        <div className="sm:col-span-2">
                          <label className="mb-1 block text-[11px] font-medium text-slate-500">
                            {isAr ? "كمية النظام" : "System Qty"}
                          </label>
                          <input
                            type="number"
                            min={0}
                            step="0.01"
                            value={item.systemQty}
                            onChange={(e) =>
                              updateItemField(
                                item.key,
                                "systemQty",
                                e.target.value
                              )
                            }
                            className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-end text-xs"
                          />
                        </div>
                        <div className="sm:col-span-2">
                          <label className="mb-1 block text-[11px] font-medium text-slate-500">
                            {isAr ? "الجرد الفعلي" : "Counted Qty"}
                          </label>
                          <input
                            type="number"
                            min={0}
                            step="0.01"
                            value={item.countedQty}
                            onChange={(e) =>
                              updateItemField(
                                item.key,
                                "countedQty",
                                e.target.value
                              )
                            }
                            className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-end text-xs"
                          />
                        </div>
                        <div className="sm:col-span-2">
                          <label className="mb-1 block text-[11px] font-medium text-slate-500">
                            {isAr ? "الفرق" : "Diff"}
                          </label>
                          <div
                            className={`rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-end text-xs font-bold ${
                              diff === 0
                                ? "text-slate-500"
                                : diff > 0
                                  ? "text-emerald-700"
                                  : "text-rose-600"
                            }`}
                          >
                            {diff > 0 ? `+${diff}` : diff}
                          </div>
                        </div>
                        <div className="flex justify-end sm:col-span-1 print:hidden">
                          <button
                            type="button"
                            onClick={() =>
                              setSItems((prev) =>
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
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  {isAr ? "ملاحظات" : "Notes"}
                </label>
                <textarea
                  rows={2}
                  value={sNotes}
                  onChange={(e) => setSNotes(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
                />
              </div>
            </div>

            <div className="mt-6 flex justify-end gap-2.5 border-t border-slate-200 pt-4 print:hidden">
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
