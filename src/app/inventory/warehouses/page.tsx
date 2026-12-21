"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  LineChart,
  Plus,
  MoreHorizontal,
  Eye,
  PencilLine,
  AlignLeft,
  X,
  Loader2,
  CheckCircle2,
  Printer,
  Trash2,
  Save,
  Search,
  UserPlus,
} from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";
import { useWorkspace } from "@/components/WorkspaceProvider";
import { formatCurrency } from "@/lib/format";

type WarehousePermission = "EVERYONE" | "ONLY_ME" | "SPECIFIC_USERS" | "ROLES";

const PERMISSION_OPTIONS: Array<{
  value: WarehousePermission;
  en: string;
  ar: string;
}> = [
  { value: "EVERYONE", en: "Everyone", ar: "الجميع" },
  { value: "ONLY_ME", en: "Only Me", ar: "أنا فقط" },
  { value: "SPECIFIC_USERS", en: "Specific Users", ar: "مستخدمون محددون" },
  { value: "ROLES", en: "Roles", ar: "أدوار محددة" },
];

interface WarehouseRecord {
  id: string;
  code: string;
  name: string;
  nameAr: string | null;
  location: string | null;
  shippingAddress: string | null;
  manager: string | null;
  phone: string | null;
  description: string | null;
  viewPermission: WarehousePermission;
  viewUsers: string[];
  createInvoicesPermission: WarehousePermission;
  createInvoicesUsers: string[];
  updateStockPermission: WarehousePermission;
  updateStockUsers: string[];
  isPrimary: boolean;
  isActive: boolean;
}

function SpecificUsersPicker({
  selectedUsers,
  availableUsers,
  onChange,
  isAr,
}: {
  selectedUsers: string[];
  availableUsers: string[];
  onChange: (users: string[]) => void;
  isAr: boolean;
}) {
  const [query, setQuery] = useState("");
  const normalizedQuery = query.trim().toLowerCase();

  const allSuggestions = useMemo(() => {
    const map = new Map<string, string>();
    for (const u of [...availableUsers, ...selectedUsers]) {
      const trimmed = u.trim();
      if (!trimmed) continue;
      const k = trimmed.toLowerCase();
      if (!map.has(k)) map.set(k, trimmed);
    }
    return Array.from(map.values()).sort((a, b) => a.localeCompare(b));
  }, [availableUsers, selectedUsers]);

  const filtered = allSuggestions.filter((u) =>
    normalizedQuery ? u.toLowerCase().includes(normalizedQuery) : true
  );

  const exactExists =
    normalizedQuery.length > 0 &&
    allSuggestions.some((u) => u.toLowerCase() === normalizedQuery);

  const isSelected = (user: string) =>
    selectedUsers.some((s) => s.toLowerCase() === user.toLowerCase());

  const toggleUser = (user: string) => {
    if (isSelected(user)) {
      onChange(
        selectedUsers.filter((s) => s.toLowerCase() !== user.toLowerCase())
      );
    } else {
      onChange([...selectedUsers, user]);
    }
  };

  const addCustomUser = () => {
    const trimmed = query.trim();
    if (!trimmed) return;
    if (!isSelected(trimmed)) {
      onChange([...selectedUsers, trimmed]);
    }
    setQuery("");
  };

  return (
    <div className="mt-2.5 max-w-md space-y-2.5 rounded-md border border-slate-200 bg-slate-50/70 p-3">
      {/* Search + Add input */}
      <div className="flex gap-2">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute start-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                addCustomUser();
              }
            }}
            placeholder={
              isAr
                ? "ابحث أو أضف اسم المستخدم / البريد..."
                : "Search users or type name/email to add..."
            }
            className="w-full rounded-xs border border-slate-200 bg-white py-1.5 pe-3 ps-8 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none"
          />
        </div>
        {query.trim() && !exactExists && (
          <button
            type="button"
            onClick={addCustomUser}
            className="inline-flex shrink-0 items-center gap-1 rounded-xs bg-[#5cb071] px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-[#4ea063]"
          >
            <UserPlus className="h-3.5 w-3.5" />
            <span>{isAr ? "إضافة" : "Add"}</span>
          </button>
        )}
      </div>

      {/* Selected user chips */}
      {selectedUsers.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {selectedUsers.map((user) => (
            <span
              key={user}
              className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-800"
            >
              <span>{user}</span>
              <button
                type="button"
                onClick={() => toggleUser(user)}
                className="rounded-full p-0.5 text-emerald-600 hover:bg-emerald-100 hover:text-emerald-900"
                aria-label={`Remove ${user}`}
              >
                <X className="h-3 w-3" />
              </button>
            </span>
          ))}
        </div>
      )}

      {/* Checkbox list */}
      <div className="max-h-36 overflow-y-auto rounded-xs border border-slate-200 bg-white">
        {filtered.length === 0 ? (
          <p className="px-3 py-3 text-center text-xs text-slate-400">
            {query.trim()
              ? isAr
                ? "لا يوجد تطابق. اضغط إضافة لإدراج هذا المستخدم."
                : 'No matching users. Click "Add" or press Enter to add.'
              : isAr
                ? "لا يوجد مستخدمون بعد — اكتب اسماً أو بريداً إلكترونياً أعلاه للإضافة."
                : "No users yet — type a name or email above to add."}
          </p>
        ) : (
          <div className="divide-y divide-slate-100">
            {filtered.map((user) => (
              <label
                key={user}
                className="flex cursor-pointer items-center gap-2.5 px-3 py-2 text-xs text-slate-700 hover:bg-slate-50"
              >
                <input
                  type="checkbox"
                  checked={isSelected(user)}
                  onChange={() => toggleUser(user)}
                  className="h-3.5 w-3.5 rounded border-slate-300 text-emerald-600"
                />
                <span className="truncate font-medium">{user}</span>
              </label>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

interface ProductSummary {
  id: string;
  code: string;
  name: string;
  nameAr: string | null;
  unit: string;
  stockQty: string | number;
  costPrice: string | number;
  sellingPrice: string | number;
  isActive: boolean;
}

interface RequisitionSummary {
  id: string;
  requisitionNumber: string;
  type: string;
  source: string;
  warehouse: string;
  targetWarehouse: string | null;
  status: string;
  requisitionDate: string;
  _count: { items: number };
}

interface InventorySummary {
  totalProducts: number;
  totalStockQty: number;
  totalCostValue: number;
  totalSellingValue: number;
}

type ActiveModal =
  | null
  | "FORM"
  | "VIEW"
  | "TRANSACTIONS"
  | "VALUE"
  | "STOCKTAKING";

export default function WarehousesPage() {
  const { t, locale } = useLanguage();
  const { workspace } = useWorkspace();
  const isAr = locale === "ar";
  const currency = workspace.defaultCurrency || "SAR";

  const [warehouses, setWarehouses] = useState<WarehouseRecord[]>([]);
  const [sharedUsers, setSharedUsers] = useState<string[]>([]);
  const [products, setProducts] = useState<ProductSummary[]>([]);
  const [requisitions, setRequisitions] = useState<RequisitionSummary[]>([]);
  const [summary, setSummary] = useState<InventorySummary>({
    totalProducts: 0,
    totalStockQty: 0,
    totalCostValue: 0,
    totalSellingValue: 0,
  });

  const [loading, setLoading] = useState(true);
  const [showStats, setShowStats] = useState(false);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Modal state
  const [activeModal, setActiveModal] = useState<ActiveModal>(null);
  const [selectedWarehouse, setSelectedWarehouse] =
    useState<WarehouseRecord | null>(null);

  // Add/Edit form fields
  const [editingId, setEditingId] = useState<string | null>(null);
  const [wName, setWName] = useState("");
  const [wNameAr, setWNameAr] = useState("");
  const [wCode, setWCode] = useState("");
  const [wLocation, setWLocation] = useState("");
  const [wShippingAddress, setWShippingAddress] = useState("");
  const [wManager, setWManager] = useState("");
  const [wPhone, setWPhone] = useState("");
  const [wDescription, setWDescription] = useState("");
  const [wViewPerm, setWViewPerm] = useState<WarehousePermission>("EVERYONE");
  const [wViewUsers, setWViewUsers] = useState<string[]>([]);
  const [wCreateInvPerm, setWCreateInvPerm] =
    useState<WarehousePermission>("EVERYONE");
  const [wCreateInvUsers, setWCreateInvUsers] = useState<string[]>([]);
  const [wUpdateStockPerm, setWUpdateStockPerm] =
    useState<WarehousePermission>("EVERYONE");
  const [wUpdateStockUsers, setWUpdateStockUsers] = useState<string[]>([]);
  const [wPrimary, setWPrimary] = useState(false);
  const [wActive, setWActive] = useState(true);
  const [saving, setSaving] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/inventory/warehouses", {
        cache: "no-store",
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to load warehouses.");
        return;
      }
      setWarehouses(Array.isArray(data.warehouses) ? data.warehouses : []);
      setProducts(Array.isArray(data.products) ? data.products : []);
      setRequisitions(Array.isArray(data.requisitions) ? data.requisitions : []);
      if (data.summary) setSummary(data.summary);
      try {
        const uRes = await fetch("/api/users/options", { cache: "no-store" });
        if (uRes.ok) {
          const uJson = await uRes.json();
          if (Array.isArray(uJson.users)) setSharedUsers(uJson.users);
        }
      } catch {
        // ignore optional users fetch
      }
    } catch {
      setError("Network error while loading warehouses.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  useEffect(() => {
    const closeMenu = () => setOpenMenuId(null);
    document.addEventListener("click", closeMenu);
    return () => document.removeEventListener("click", closeMenu);
  }, []);

  const showNotice = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice(null), 3000);
  };

  const openAddModal = () => {
    setEditingId(null);
    setWName("");
    setWNameAr("");
    setWCode("");
    setWLocation("");
    setWShippingAddress("");
    setWManager("");
    setWPhone("");
    setWDescription("");
    setWViewPerm("EVERYONE");
    setWViewUsers([]);
    setWCreateInvPerm("EVERYONE");
    setWCreateInvUsers([]);
    setWUpdateStockPerm("EVERYONE");
    setWUpdateStockUsers([]);
    setWPrimary(false);
    setWActive(true);
    setError(null);
    setActiveModal("FORM");
  };

  const openEditModal = (w: WarehouseRecord) => {
    setOpenMenuId(null);
    setEditingId(w.id);
    setWName(w.name);
    setWNameAr(w.nameAr ?? "");
    setWCode(w.code);
    setWLocation(w.location ?? "");
    setWShippingAddress(w.shippingAddress ?? "");
    setWManager(w.manager ?? "");
    setWPhone(w.phone ?? "");
    setWDescription(w.description ?? "");
    setWViewPerm(w.viewPermission || "EVERYONE");
    setWViewUsers(Array.isArray(w.viewUsers) ? w.viewUsers : []);
    setWCreateInvPerm(w.createInvoicesPermission || "EVERYONE");
    setWCreateInvUsers(
      Array.isArray(w.createInvoicesUsers) ? w.createInvoicesUsers : []
    );
    setWUpdateStockPerm(w.updateStockPermission || "EVERYONE");
    setWUpdateStockUsers(
      Array.isArray(w.updateStockUsers) ? w.updateStockUsers : []
    );
    setWPrimary(w.isPrimary);
    setWActive(w.isActive);
    setError(null);
    setActiveModal("FORM");
  };

  const openReportModal = (
    w: WarehouseRecord,
    mode: "VIEW" | "TRANSACTIONS" | "VALUE" | "STOCKTAKING"
  ) => {
    setOpenMenuId(null);
    setSelectedWarehouse(w);
    setActiveModal(mode);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!wName.trim()) {
      setError(isAr ? "اسم المستودع مطلوب." : "Warehouse name is required.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const url = editingId
        ? `/api/inventory/warehouses/${editingId}`
        : "/api/inventory/warehouses";
      const method = editingId ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: wName.trim(),
          nameAr: wNameAr.trim() || null,
          code: wCode.trim() || null,
          location: wLocation.trim() || null,
          shippingAddress: wShippingAddress.trim() || null,
          manager: wManager.trim() || null,
          phone: wPhone.trim() || null,
          description: wDescription.trim() || null,
          viewPermission: wViewPerm,
          viewUsers: wViewPerm === "SPECIFIC_USERS" ? wViewUsers : [],
          createInvoicesPermission: wCreateInvPerm,
          createInvoicesUsers:
            wCreateInvPerm === "SPECIFIC_USERS" ? wCreateInvUsers : [],
          updateStockPermission: wUpdateStockPerm,
          updateStockUsers:
            wUpdateStockPerm === "SPECIFIC_USERS" ? wUpdateStockUsers : [],
          isPrimary: wPrimary,
          isActive: wActive,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to save warehouse.");
        return;
      }
      setActiveModal(null);
      await loadData();
      showNotice(
        editingId
          ? isAr
            ? "تم تحديث المستودع بنجاح."
            : "Warehouse updated."
          : isAr
            ? "تمت إضافة المستودع بنجاح."
            : "Warehouse created."
      );
    } catch {
      setError("Network error while saving warehouse.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (w: WarehouseRecord) => {
    if (w.isPrimary) {
      setError(
        isAr
          ? "لا يمكن حذف المستودع الرئيسي."
          : "Cannot delete the primary warehouse."
      );
      return;
    }
    if (
      !window.confirm(
        isAr ? "هل تريد حذف هذا المستودع؟" : `Delete warehouse "${w.name}"?`
      )
    ) {
      return;
    }
    const res = await fetch(`/api/inventory/warehouses/${w.id}`, {
      method: "DELETE",
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Failed to delete warehouse.");
      return;
    }
    setActiveModal(null);
    await loadData();
    showNotice(isAr ? "تم حذف المستودع." : "Warehouse deleted.");
  };

  const permLabel = (value: string) => {
    const found = PERMISSION_OPTIONS.find((opt) => opt.value === value);
    return found ? (isAr ? found.ar : found.en) : value;
  };

  const availableUsers = useMemo(() => {
    const map = new Map<string, string>();
    for (const u of sharedUsers) {
      const trimmed = u.trim();
      if (!trimmed) continue;
      const k = trimmed.toLowerCase();
      if (!map.has(k)) map.set(k, trimmed);
    }
    for (const w of warehouses) {
      for (const u of [
        ...(w.viewUsers ?? []),
        ...(w.createInvoicesUsers ?? []),
        ...(w.updateStockUsers ?? []),
      ]) {
        const trimmed = u.trim();
        if (!trimmed) continue;
        const k = trimmed.toLowerCase();
        if (!map.has(k)) map.set(k, trimmed);
      }
    }
    return Array.from(map.values()).sort((a, b) => a.localeCompare(b));
  }, [warehouses, sharedUsers]);

  const warehouseTransactions = selectedWarehouse
    ? requisitions.filter(
        (r) =>
          r.warehouse === selectedWarehouse.name ||
          r.targetWarehouse === selectedWarehouse.name
      )
    : [];

  return (
    <div className="space-y-4">
      {/* Top right toolbar matching screenshot */}
      <div className="flex flex-wrap items-center justify-end gap-2">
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
          <span>{isAr ? "مستودع جديد" : "New Warehouse"}</span>
        </button>
      </div>

      {/* Optional Summary Stats */}
      {showStats && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-sm border border-slate-200 bg-white px-4 py-3 shadow-2xs">
            <p className="text-xs font-semibold uppercase text-slate-500">
              {isAr ? "إجمالي المستودعات" : "Total Warehouses"}
            </p>
            <p className="mt-1 text-xl font-bold text-slate-900">
              {warehouses.length}
            </p>
          </div>
          <div className="rounded-sm border border-slate-200 bg-white px-4 py-3 shadow-2xs">
            <p className="text-xs font-semibold uppercase text-slate-500">
              {isAr ? "المستودعات النشطة" : "Active"}
            </p>
            <p className="mt-1 text-xl font-bold text-emerald-700">
              {warehouses.filter((w) => w.isActive).length}
            </p>
          </div>
          <div className="rounded-sm border border-slate-200 bg-white px-4 py-3 shadow-2xs">
            <p className="text-xs font-semibold uppercase text-slate-500">
              {isAr ? "إجمالي الكميات" : "Stock Units"}
            </p>
            <p className="mt-1 text-xl font-bold text-sky-700">
              {summary.totalStockQty}
            </p>
          </div>
          <div className="rounded-sm border border-slate-200 bg-white px-4 py-3 shadow-2xs">
            <p className="text-xs font-semibold uppercase text-slate-500">
              {isAr ? "قيمة المخزون (تكلفة)" : "Inventory Value"}
            </p>
            <p className="mt-1 text-xl font-bold text-slate-900">
              {formatCurrency(summary.totalCostValue, currency, locale)}
            </p>
          </div>
        </div>
      )}

      {error && activeModal !== "FORM" && (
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

      {/* Warehouse Cards List matching screenshot */}
      {loading ? (
        <div className="flex items-center justify-center gap-2 rounded-sm border border-slate-200 bg-white p-10 text-sm text-slate-500">
          <Loader2 className="h-4 w-4 animate-spin" />
          <span>{t.common.loading}</span>
        </div>
      ) : (
        <div className="space-y-3">
          {warehouses.map((w) => {
            const isOpen = openMenuId === w.id;
            return (
              <div
                key={w.id}
                className="flex items-center justify-between gap-4 rounded-xs border border-slate-200 bg-white px-5 py-3 shadow-2xs"
              >
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="text-sm font-bold text-slate-900">
                    {isAr && w.nameAr ? w.nameAr : w.name}
                  </span>
                  <span className="text-xs font-medium text-slate-500">
                    #{w.code}
                  </span>
                  {w.isPrimary && (
                    <span className="rounded-full bg-[#e8f6ec] px-3 py-0.5 text-xs font-semibold text-[#4e9a62]">
                      {isAr ? "رئيسي" : "Primary"}
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-3">
                  <span
                    className={`rounded-full px-3 py-0.5 text-xs font-semibold ${
                      w.isActive
                        ? "bg-[#e8f6ec] text-[#4e9a62]"
                        : "bg-slate-100 text-slate-500"
                    }`}
                  >
                    {w.isActive ? t.common.active : t.common.inactive}
                  </span>

                  <div
                    className="relative"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      onClick={() => setOpenMenuId(isOpen ? null : w.id)}
                      className={`flex h-9 w-9 items-center justify-center rounded-xs transition ${
                        isOpen
                          ? "bg-[#cad5e6] text-slate-900"
                          : "bg-[#d9e2ef] text-slate-700 hover:bg-[#cad5e6]"
                      }`}
                      aria-label="Warehouse actions"
                    >
                      <MoreHorizontal className="h-4 w-4" />
                    </button>

                    {isOpen && (
                      <div className="absolute end-0 z-30 mt-1 w-64 rounded-xs border border-slate-200 bg-white py-1 shadow-lg">
                        <button
                          type="button"
                          onClick={() => openReportModal(w, "VIEW")}
                          className="flex w-full items-center gap-3 border-b border-slate-100 px-4 py-2.5 text-start text-sm text-slate-800 hover:bg-slate-50"
                        >
                          <Eye className="h-4 w-4 text-emerald-500" />
                          <span>{isAr ? "عرض" : "View"}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditModal(w)}
                          className="flex w-full items-center gap-3 border-b border-slate-100 px-4 py-2.5 text-start text-sm text-slate-800 hover:bg-slate-50"
                        >
                          <PencilLine className="h-4 w-4 text-blue-600" />
                          <span>{isAr ? "تعديل" : "Edit"}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => openReportModal(w, "TRANSACTIONS")}
                          className="flex w-full items-center gap-3 border-b border-slate-100 px-4 py-2.5 text-start text-sm text-slate-800 hover:bg-slate-50"
                        >
                          <AlignLeft className="h-4 w-4 text-slate-700" />
                          <span>
                            {isAr
                              ? "ملخص حركات المخزون"
                              : "Inventory Transactions Summary"}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => openReportModal(w, "VALUE")}
                          className="flex w-full items-center gap-3 border-b border-slate-100 px-4 py-2.5 text-start text-sm text-slate-800 hover:bg-slate-50"
                        >
                          <AlignLeft className="h-4 w-4 text-slate-700" />
                          <span>
                            {isAr ? "قيمة المخزون" : "Inventory Value"}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => openReportModal(w, "STOCKTAKING")}
                          className="flex w-full items-center gap-3 px-4 py-2.5 text-start text-sm text-slate-800 hover:bg-slate-50"
                        >
                          <AlignLeft className="h-4 w-4 text-slate-700" />
                          <span>
                            {isAr ? "كشف الجرد" : "Stocktaking Sheet"}
                          </span>
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Add / Edit Warehouse Form View matching screenshot */}
      {activeModal === "FORM" && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <form
            onSubmit={handleSave}
            className="max-h-[92vh] w-full max-w-4xl overflow-y-auto rounded-lg bg-[#f3f6fa] shadow-2xl"
          >
            {/* Top action bar matching screenshot */}
            <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-200 bg-[#f3f6fa] px-5 py-3">
              <h3 className="text-base font-bold text-slate-900">
                {editingId
                  ? isAr
                    ? "تعديل المستودع"
                    : "Edit Warehouse"
                  : isAr
                    ? "مستودع جديد"
                    : "New Warehouse"}
              </h3>
              <div className="flex items-center gap-2">
                {editingId && !wPrimary && (
                  <button
                    type="button"
                    onClick={() => {
                      const target = warehouses.find((x) => x.id === editingId);
                      if (target) void handleDelete(target);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xs border border-rose-200 bg-rose-50 px-3 py-2 text-sm font-semibold text-rose-600 hover:bg-rose-100"
                  >
                    <Trash2 className="h-4 w-4" />
                    <span>{t.common.delete}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setActiveModal(null)}
                  className="inline-flex items-center gap-1.5 rounded-xs border border-slate-200 bg-[#e9edf3] px-4 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-200"
                >
                  <X className="h-4 w-4" />
                  <span>{t.common.cancel}</span>
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 rounded-xs bg-[#5cb071] px-5 py-2 text-sm font-semibold text-white hover:bg-[#4ea063] disabled:opacity-60"
                >
                  {saving ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Save className="h-4 w-4" />
                  )}
                  <span>{saving ? t.common.saving : t.common.save}</span>
                </button>
              </div>
            </div>

            <div className="space-y-4 p-5">
              {error && (
                <div className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700">
                  {error}
                </div>
              )}

              {/* Card 1: Name, Status, Primary, Shipping Address */}
              <div className="rounded-xs border border-slate-200 bg-white p-5 shadow-2xs">
                <div className="grid grid-cols-1 gap-4 md:grid-cols-12 md:items-end">
                  <div className="md:col-span-5">
                    <label className="mb-1.5 block text-xs font-medium text-slate-700">
                      {isAr ? "الاسم" : "Name"} *
                    </label>
                    <input
                      type="text"
                      required
                      autoFocus
                      value={wName}
                      onChange={(e) => setWName(e.target.value)}
                      className="w-full rounded-xs border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none"
                    />
                  </div>
                  <div className="md:col-span-5">
                    <label className="mb-1.5 block text-xs font-medium text-slate-700">
                      {isAr ? "الحالة" : "Status"}
                    </label>
                    <select
                      value={wActive ? "ACTIVE" : "INACTIVE"}
                      onChange={(e) => setWActive(e.target.value === "ACTIVE")}
                      className="w-full rounded-xs border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 focus:border-blue-500 focus:outline-none"
                    >
                      <option value="ACTIVE">{t.common.active}</option>
                      <option value="INACTIVE">{t.common.inactive}</option>
                    </select>
                  </div>
                  <div className="md:col-span-2">
                    <label className="flex h-[38px] cursor-pointer items-center gap-2 rounded-xs bg-[#e9edf3] px-3 text-sm font-medium text-slate-800">
                      <input
                        type="checkbox"
                        checked={wPrimary}
                        onChange={(e) => setWPrimary(e.target.checked)}
                        className="h-4 w-4 rounded border-slate-300 text-emerald-600"
                      />
                      <span>{isAr ? "رئيسي" : "Primary"}</span>
                    </label>
                  </div>
                </div>

                <div className="mt-4 max-w-md">
                  <label className="mb-1.5 block text-xs font-medium text-slate-700">
                    {isAr ? "عنوان الشحن" : "Shipping Address"}
                  </label>
                  <textarea
                    rows={4}
                    value={wShippingAddress}
                    onChange={(e) => setWShippingAddress(e.target.value)}
                    placeholder={
                      isAr
                        ? "أدخل عنوان الشحن الكامل للمستودع..."
                        : "Enter warehouse shipping address..."
                    }
                    className="w-full rounded-xs border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none"
                  />
                </div>
              </div>

              {/* Card 2: Permissions matching screenshot */}
              <div className="overflow-hidden rounded-xs border border-slate-200 bg-white shadow-2xs">
                <div className="border-b border-slate-100 bg-slate-50/70 px-5 py-3">
                  <h4 className="text-sm font-bold text-slate-900">
                    {isAr ? "الصلاحيات" : "Permissions"}
                  </h4>
                </div>
                <div className="space-y-4 p-5">
                  <div>
                    <div className="max-w-sm">
                      <label className="mb-1.5 block text-xs font-medium text-slate-700">
                        {isAr ? "عرض" : "View"}
                      </label>
                      <select
                        value={wViewPerm}
                        onChange={(e) =>
                          setWViewPerm(e.target.value as WarehousePermission)
                        }
                        className="w-full rounded-xs border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 focus:border-blue-500 focus:outline-none"
                      >
                        {PERMISSION_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {isAr ? opt.ar : opt.en}
                          </option>
                        ))}
                      </select>
                    </div>
                    {wViewPerm === "SPECIFIC_USERS" && (
                      <SpecificUsersPicker
                        selectedUsers={wViewUsers}
                        availableUsers={availableUsers}
                        onChange={setWViewUsers}
                        isAr={isAr}
                      />
                    )}
                  </div>

                  <div>
                    <div className="max-w-sm">
                      <label className="mb-1.5 block text-xs font-medium text-slate-700">
                        {isAr ? "إنشاء الفواتير" : "Create Invoices"}
                      </label>
                      <select
                        value={wCreateInvPerm}
                        onChange={(e) =>
                          setWCreateInvPerm(
                            e.target.value as WarehousePermission
                          )
                        }
                        className="w-full rounded-xs border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 focus:border-blue-500 focus:outline-none"
                      >
                        {PERMISSION_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {isAr ? opt.ar : opt.en}
                          </option>
                        ))}
                      </select>
                    </div>
                    {wCreateInvPerm === "SPECIFIC_USERS" && (
                      <SpecificUsersPicker
                        selectedUsers={wCreateInvUsers}
                        availableUsers={availableUsers}
                        onChange={setWCreateInvUsers}
                        isAr={isAr}
                      />
                    )}
                  </div>

                  <div>
                    <div className="max-w-sm">
                      <label className="mb-1.5 block text-xs font-medium text-slate-700">
                        {isAr ? "تحديث المخزون" : "Update Stock"}
                      </label>
                      <select
                        value={wUpdateStockPerm}
                        onChange={(e) =>
                          setWUpdateStockPerm(
                            e.target.value as WarehousePermission
                          )
                        }
                        className="w-full rounded-xs border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 focus:border-blue-500 focus:outline-none"
                      >
                        {PERMISSION_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {isAr ? opt.ar : opt.en}
                          </option>
                        ))}
                      </select>
                    </div>
                    {wUpdateStockPerm === "SPECIFIC_USERS" && (
                      <SpecificUsersPicker
                        selectedUsers={wUpdateStockUsers}
                        availableUsers={availableUsers}
                        onChange={setWUpdateStockUsers}
                        isAr={isAr}
                      />
                    )}
                  </div>

                  {(wViewPerm === "ROLES" ||
                    wCreateInvPerm === "ROLES" ||
                    wUpdateStockPerm === "ROLES") && (
                    <p className="rounded-md border border-sky-200 bg-sky-50 px-3 py-2 text-xs text-sky-800">
                      {isAr
                        ? "سيتم ربط الأدوار المحددة لاحقاً عند تفعيل إدارة المستخدمين والصلاحيات."
                        : "Role assignments will be linked once Users & Permissions management is added."}
                    </p>
                  )}
                </div>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* View Warehouse Modal */}
      {activeModal === "VIEW" && selectedWarehouse && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <div className="flex items-center gap-2">
                <h3 className="text-lg font-bold text-slate-900">
                  {isAr && selectedWarehouse.nameAr
                    ? selectedWarehouse.nameAr
                    : selectedWarehouse.name}
                </h3>
                <span className="text-xs text-slate-500">
                  #{selectedWarehouse.code}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setActiveModal(null)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-3 text-sm">
              <div className="rounded-lg bg-slate-50 p-3">
                <p className="text-xs text-slate-500">
                  {isAr ? "الحالة" : "Status"}
                </p>
                <p className="mt-0.5 font-semibold text-slate-900">
                  {selectedWarehouse.isActive
                    ? t.common.active
                    : t.common.inactive}
                </p>
              </div>
              <div className="rounded-lg bg-slate-50 p-3">
                <p className="text-xs text-slate-500">
                  {isAr ? "النوع" : "Type"}
                </p>
                <p className="mt-0.5 font-semibold text-slate-900">
                  {selectedWarehouse.isPrimary
                    ? isAr
                      ? "رئيسي"
                      : "Primary"
                    : isAr
                      ? "فرعي"
                      : "Secondary"}
                </p>
              </div>
              <div className="rounded-lg bg-slate-50 p-3">
                <p className="text-xs text-slate-500">
                  {isAr ? "الموقع" : "Location"}
                </p>
                <p className="mt-0.5 font-medium text-slate-800">
                  {selectedWarehouse.location || "—"}
                </p>
              </div>
              <div className="rounded-lg bg-slate-50 p-3">
                <p className="text-xs text-slate-500">
                  {isAr ? "المسؤول" : "Manager"}
                </p>
                <p className="mt-0.5 font-medium text-slate-800">
                  {selectedWarehouse.manager || "—"}
                </p>
              </div>
              <div className="rounded-lg bg-slate-50 p-3">
                <p className="text-xs text-slate-500">
                  {isAr ? "الهاتف" : "Phone"}
                </p>
                <p className="mt-0.5 font-medium text-slate-800">
                  {selectedWarehouse.phone || "—"}
                </p>
              </div>
              <div className="rounded-lg bg-slate-50 p-3">
                <p className="text-xs text-slate-500">
                  {isAr ? "الحركات" : "Transactions"}
                </p>
                <p className="mt-0.5 font-semibold text-slate-900">
                  {warehouseTransactions.length}
                </p>
              </div>
              <div className="col-span-2 rounded-lg bg-slate-50 p-3">
                <p className="text-xs text-slate-500">
                  {isAr ? "عنوان الشحن" : "Shipping Address"}
                </p>
                <p className="mt-0.5 whitespace-pre-line font-medium text-slate-800">
                  {selectedWarehouse.shippingAddress || "—"}
                </p>
              </div>
              <div className="col-span-2 rounded-lg border border-slate-100 bg-slate-50 p-3">
                <p className="mb-2 text-xs font-semibold text-slate-600">
                  {isAr ? "الصلاحيات" : "Permissions"}
                </p>
                <div className="grid grid-cols-3 gap-2 text-xs">
                  <div>
                    <span className="block text-slate-500">
                      {isAr ? "عرض" : "View"}
                    </span>
                    <span className="font-semibold text-slate-900">
                      {permLabel(selectedWarehouse.viewPermission || "EVERYONE")}
                    </span>
                    {selectedWarehouse.viewPermission === "SPECIFIC_USERS" &&
                      selectedWarehouse.viewUsers?.length > 0 && (
                        <span className="mt-0.5 block text-[11px] text-slate-500">
                          {selectedWarehouse.viewUsers.join(", ")}
                        </span>
                      )}
                  </div>
                  <div>
                    <span className="block text-slate-500">
                      {isAr ? "إنشاء الفواتير" : "Create Invoices"}
                    </span>
                    <span className="font-semibold text-slate-900">
                      {permLabel(
                        selectedWarehouse.createInvoicesPermission || "EVERYONE"
                      )}
                    </span>
                    {selectedWarehouse.createInvoicesPermission ===
                      "SPECIFIC_USERS" &&
                      selectedWarehouse.createInvoicesUsers?.length > 0 && (
                        <span className="mt-0.5 block text-[11px] text-slate-500">
                          {selectedWarehouse.createInvoicesUsers.join(", ")}
                        </span>
                      )}
                  </div>
                  <div>
                    <span className="block text-slate-500">
                      {isAr ? "تحديث المخزون" : "Update Stock"}
                    </span>
                    <span className="font-semibold text-slate-900">
                      {permLabel(
                        selectedWarehouse.updateStockPermission || "EVERYONE"
                      )}
                    </span>
                    {selectedWarehouse.updateStockPermission ===
                      "SPECIFIC_USERS" &&
                      selectedWarehouse.updateStockUsers?.length > 0 && (
                        <span className="mt-0.5 block text-[11px] text-slate-500">
                          {selectedWarehouse.updateStockUsers.join(", ")}
                        </span>
                      )}
                  </div>
                </div>
              </div>
            </div>

            {selectedWarehouse.description && (
              <p className="mt-3 rounded-lg border border-slate-100 bg-slate-50/70 p-3 text-sm text-slate-600">
                {selectedWarehouse.description}
              </p>
            )}

            <div className="mt-6 flex justify-end gap-2 border-t border-slate-200 pt-4">
              <button
                type="button"
                onClick={() => openEditModal(selectedWarehouse)}
                className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                {t.common.edit}
              </button>
              <button
                type="button"
                onClick={() => setActiveModal(null)}
                className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"
              >
                {isAr ? "إغلاق" : "Close"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Inventory Transactions Summary Modal */}
      {activeModal === "TRANSACTIONS" && selectedWarehouse && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <div>
                <h3 className="text-lg font-bold text-slate-900">
                  {isAr
                    ? "ملخص حركات المخزون"
                    : "Inventory Transactions Summary"}
                </h3>
                <p className="text-xs text-slate-500">
                  {isAr && selectedWarehouse.nameAr
                    ? selectedWarehouse.nameAr
                    : selectedWarehouse.name}{" "}
                  #{selectedWarehouse.code}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveModal(null)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {warehouseTransactions.length === 0 ? (
              <p className="py-10 text-center text-sm text-slate-500">
                {isAr
                  ? "لا توجد حركات مسجلة لهذا المستودع بعد."
                  : "No transactions recorded for this warehouse yet."}
              </p>
            ) : (
              <div className="mt-4 overflow-x-auto rounded-lg border border-slate-200">
                <table className="w-full border-collapse text-sm">
                  <thead className="bg-slate-50 text-xs font-semibold uppercase text-slate-600">
                    <tr>
                      <th className="px-3 py-2 text-start">
                        {isAr ? "رقم الطلب" : "Requisition #"}
                      </th>
                      <th className="px-3 py-2 text-start">
                        {isAr ? "النوع" : "Type"}
                      </th>
                      <th className="px-3 py-2 text-start">
                        {isAr ? "التاريخ" : "Date"}
                      </th>
                      <th className="px-3 py-2 text-end">
                        {isAr ? "الأصناف" : "Items"}
                      </th>
                      <th className="px-3 py-2 text-center">
                        {isAr ? "الحالة" : "Status"}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {warehouseTransactions.map((tr) => (
                      <tr key={tr.id}>
                        <td className="px-3 py-2 font-mono text-xs font-semibold text-slate-900">
                          {tr.requisitionNumber}
                        </td>
                        <td className="px-3 py-2 text-xs text-slate-700">
                          {tr.type}
                        </td>
                        <td className="px-3 py-2 text-xs text-slate-600">
                          {tr.requisitionDate.slice(0, 10)}
                        </td>
                        <td className="px-3 py-2 text-end text-xs">
                          {tr._count.items}
                        </td>
                        <td className="px-3 py-2 text-center text-xs font-semibold">
                          {tr.status}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <div className="mt-6 flex justify-end border-t border-slate-200 pt-4">
              <button
                type="button"
                onClick={() => setActiveModal(null)}
                className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"
              >
                {isAr ? "إغلاق" : "Close"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Inventory Value Modal */}
      {activeModal === "VALUE" && selectedWarehouse && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <div>
                <h3 className="text-lg font-bold text-slate-900">
                  {isAr ? "قيمة المخزون" : "Inventory Value"}
                </h3>
                <p className="text-xs text-slate-500">
                  {isAr && selectedWarehouse.nameAr
                    ? selectedWarehouse.nameAr
                    : selectedWarehouse.name}{" "}
                  #{selectedWarehouse.code}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveModal(null)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                <p className="text-xs text-slate-500">
                  {isAr ? "القيمة بالتكلفة" : "Cost Value"}
                </p>
                <p className="mt-1 text-lg font-bold text-slate-900">
                  {formatCurrency(summary.totalCostValue, currency, locale)}
                </p>
              </div>
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                <p className="text-xs text-slate-500">
                  {isAr ? "القيمة بسعر البيع" : "Selling Value"}
                </p>
                <p className="mt-1 text-lg font-bold text-emerald-700">
                  {formatCurrency(summary.totalSellingValue, currency, locale)}
                </p>
              </div>
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                <p className="text-xs text-slate-500">
                  {isAr ? "الربح المتوقع" : "Expected Margin"}
                </p>
                <p className="mt-1 text-lg font-bold text-sky-700">
                  {formatCurrency(
                    summary.totalSellingValue - summary.totalCostValue,
                    currency,
                    locale
                  )}
                </p>
              </div>
            </div>

            <div className="mt-4 overflow-x-auto rounded-lg border border-slate-200">
              <table className="w-full border-collapse text-sm">
                <thead className="bg-slate-50 text-xs font-semibold uppercase text-slate-600">
                  <tr>
                    <th className="px-3 py-2 text-start">
                      {isAr ? "المنتج" : "Product"}
                    </th>
                    <th className="px-3 py-2 text-end">
                      {isAr ? "الكمية" : "Qty"}
                    </th>
                    <th className="px-3 py-2 text-end">
                      {isAr ? "التكلفة" : "Cost Value"}
                    </th>
                    <th className="px-3 py-2 text-end">
                      {isAr ? "البيع" : "Sell Value"}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {products.length === 0 ? (
                    <tr>
                      <td
                        colSpan={4}
                        className="px-3 py-6 text-center text-xs text-slate-500"
                      >
                        {isAr ? "لا توجد منتجات مسجلة." : "No products found."}
                      </td>
                    </tr>
                  ) : (
                    products.map((p) => {
                      const qty = Number(p.stockQty);
                      return (
                        <tr key={p.id}>
                          <td className="px-3 py-2 text-xs font-medium text-slate-900">
                            {isAr && p.nameAr ? p.nameAr : p.name}
                          </td>
                          <td className="px-3 py-2 text-end text-xs">
                            {qty} {p.unit}
                          </td>
                          <td className="px-3 py-2 text-end text-xs">
                            {formatCurrency(
                              qty * Number(p.costPrice),
                              currency,
                              locale
                            )}
                          </td>
                          <td className="px-3 py-2 text-end text-xs font-semibold">
                            {formatCurrency(
                              qty * Number(p.sellingPrice),
                              currency,
                              locale
                            )}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            <div className="mt-6 flex justify-end border-t border-slate-200 pt-4">
              <button
                type="button"
                onClick={() => setActiveModal(null)}
                className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"
              >
                {isAr ? "إغلاق" : "Close"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Stocktaking Sheet Modal */}
      {activeModal === "STOCKTAKING" && selectedWarehouse && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <div className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <div>
                <h3 className="text-lg font-bold text-slate-900">
                  {isAr ? "كشف الجرد" : "Stocktaking Sheet"}
                </h3>
                <p className="text-xs text-slate-500">
                  {isAr && selectedWarehouse.nameAr
                    ? selectedWarehouse.nameAr
                    : selectedWarehouse.name}{" "}
                  #{selectedWarehouse.code}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 print:hidden"
                >
                  <Printer className="h-3.5 w-3.5" />
                  <span>{isAr ? "طباعة" : "Print"}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveModal(null)}
                  className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 print:hidden"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            <div className="mt-4 overflow-x-auto rounded-lg border border-slate-200">
              <table className="w-full border-collapse text-sm">
                <thead className="bg-slate-50 text-xs font-semibold uppercase text-slate-600">
                  <tr>
                    <th className="px-3 py-2 text-start">
                      {isAr ? "الكود" : "Code"}
                    </th>
                    <th className="px-3 py-2 text-start">
                      {isAr ? "المنتج" : "Product"}
                    </th>
                    <th className="px-3 py-2 text-start">
                      {isAr ? "الوحدة" : "Unit"}
                    </th>
                    <th className="px-3 py-2 text-end">
                      {isAr ? "الكمية المسجلة" : "System Qty"}
                    </th>
                    <th className="w-28 px-3 py-2 text-center">
                      {isAr ? "الجرد الفعلي" : "Counted Qty"}
                    </th>
                    <th className="w-36 px-3 py-2 text-start">
                      {isAr ? "ملاحظات" : "Notes"}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {products.length === 0 ? (
                    <tr>
                      <td
                        colSpan={6}
                        className="px-3 py-6 text-center text-xs text-slate-500"
                      >
                        {isAr ? "لا توجد منتجات للجرد." : "No products to count."}
                      </td>
                    </tr>
                  ) : (
                    products.map((p) => (
                      <tr key={p.id}>
                        <td className="px-3 py-2 font-mono text-xs text-slate-600">
                          {p.code}
                        </td>
                        <td className="px-3 py-2 text-xs font-semibold text-slate-900">
                          {isAr && p.nameAr ? p.nameAr : p.name}
                        </td>
                        <td className="px-3 py-2 text-xs text-slate-600">
                          {p.unit}
                        </td>
                        <td className="px-3 py-2 text-end text-xs font-semibold">
                          {Number(p.stockQty)}
                        </td>
                        <td className="px-3 py-2">
                          <div className="h-6 rounded border border-slate-300" />
                        </td>
                        <td className="px-3 py-2">
                          <div className="h-6 border-b border-slate-200" />
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            <div className="mt-6 flex justify-end border-t border-slate-200 pt-4 print:hidden">
              <button
                type="button"
                onClick={() => setActiveModal(null)}
                className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"
              >
                {isAr ? "إغلاق" : "Close"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
