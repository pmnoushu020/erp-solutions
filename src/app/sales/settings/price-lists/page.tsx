"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Settings,
  ChevronDown,
  Plus,
  Trash2,
  Pencil,
  Upload,
  CheckCircle2,
  X,
  Power,
  Loader2,
} from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";

interface PriceListRecord {
  id: string;
  name: string;
  isActive: boolean;
}

/**
 * Parses lines in:
 *   Name
 *   Name, Active
 *   Name, Inactive
 */
function parseBulkPriceLists(raw: string): Array<{
  name: string;
  isActive: boolean;
}> {
  const lines = raw
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  const result: Array<{ name: string; isActive: boolean }> = [];
  for (const line of lines) {
    const delimiter = line.includes("\t") ? "\t" : ",";
    const cols = line
      .split(delimiter)
      .map((c) => c.trim().replace(/^"|"$/g, ""));
    const name = cols[0];
    if (!name) continue;
    const lowerName = name.toLowerCase();
    if (
      (lowerName === "name" || lowerName === "price list") &&
      cols[1]?.toLowerCase() === "status"
    ) {
      continue;
    }
    const statusRaw = (cols[1] ?? "active").toLowerCase();
    const isActive = !(
      statusRaw === "inactive" ||
      statusRaw === "disabled" ||
      statusRaw === "false" ||
      statusRaw === "0" ||
      statusRaw === "غير نشط"
    );
    result.push({ name, isActive });
  }
  return result;
}

export default function PriceListsSettingsPage() {
  const { t, locale } = useLanguage();
  const isAr = locale === "ar";

  const [priceLists, setPriceLists] = useState<PriceListRecord[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Bulk Update Dropdown
  const [bulkMenuOpen, setBulkMenuOpen] = useState(false);
  const bulkMenuRef = useRef<HTMLDivElement>(null);

  // Simple Create / Edit Modal (Name + Status only)
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formName, setFormName] = useState("");
  const [formStatus, setFormStatus] = useState<"ACTIVE" | "INACTIVE">("ACTIVE");
  const [saving, setSaving] = useState(false);

  // Bulk Add Modal (Name + Status lines / CSV)
  const [showBulkModal, setShowBulkModal] = useState(false);
  const [bulkText, setBulkText] = useState("");
  const [bulkSaving, setBulkSaving] = useState(false);

  const loadPriceLists = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/sales-settings/price-lists", {
        cache: "no-store",
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to load price lists.");
        return;
      }
      setPriceLists(Array.isArray(data.priceLists) ? data.priceLists : []);
    } catch {
      setError("Network error while loading price lists.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadPriceLists();
  }, [loadPriceLists]);

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (
        bulkMenuRef.current &&
        !bulkMenuRef.current.contains(e.target as Node)
      ) {
        setBulkMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", onOutside);
    return () => document.removeEventListener("mousedown", onOutside);
  }, []);

  const parsedBulk = useMemo(() => parseBulkPriceLists(bulkText), [bulkText]);

  const showNotice = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice(null), 3000);
  };

  const openNewModal = () => {
    setEditingId(null);
    setFormName("");
    setFormStatus("ACTIVE");
    setError(null);
    setShowModal(true);
  };

  const openEditModal = (list: PriceListRecord) => {
    setEditingId(list.id);
    setFormName(list.name);
    setFormStatus(list.isActive ? "ACTIVE" : "INACTIVE");
    setError(null);
    setShowModal(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formName.trim()) {
      setError(
        isAr ? "يرجى إدخال اسم قائمة الأسعار." : "Please enter a name."
      );
      return;
    }

    setSaving(true);
    setError(null);
    try {
      const url = editingId
        ? `/api/sales-settings/price-lists/${editingId}`
        : "/api/sales-settings/price-lists";
      const method = editingId ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: formName.trim(),
          isActive: formStatus === "ACTIVE",
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to save price list.");
        return;
      }
      setShowModal(false);
      await loadPriceLists();
      showNotice(
        editingId
          ? isAr
            ? "تم تحديث قائمة الأسعار."
            : "Price list updated."
          : isAr
            ? "تمت إضافة قائمة الأسعار."
            : "Price list added."
      );
    } catch {
      setError("Network error while saving price list.");
    } finally {
      setSaving(false);
    }
  };

  const handleBulkAddSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (parsedBulk.length === 0) {
      setError(
        isAr ? "يرجى إدخال قائمة أسعار واحدة على الأقل." : "Enter at least one price list."
      );
      return;
    }
    setBulkSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/sales-settings/price-lists/bulk-update", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "BULK_CREATE",
          priceLists: parsedBulk,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to bulk add price lists.");
        return;
      }
      setShowBulkModal(false);
      setBulkText("");
      await loadPriceLists();
      showNotice(
        isAr
          ? `تمت إضافة ${data.count} قوائم أسعار.`
          : `Added ${data.count} price list(s).`
      );
    } catch {
      setError("Network error while adding price lists.");
    } finally {
      setBulkSaving(false);
    }
  };

  const handleBulkStatus = async (isActive: boolean) => {
    setBulkMenuOpen(false);
    const ids =
      selectedIds.length > 0 ? selectedIds : priceLists.map((p) => p.id);
    if (ids.length === 0) return;

    setError(null);
    try {
      const res = await fetch("/api/sales-settings/price-lists/bulk-update", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "SET_STATUS",
          priceListIds: ids,
          isActive,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to update status.");
        return;
      }
      await loadPriceLists();
      showNotice(
        isActive
          ? isAr
            ? `تم تفعيل ${data.updatedLists} قوائم.`
            : `Activated ${data.updatedLists} price list(s).`
          : isAr
            ? `تم تعطيل ${data.updatedLists} قوائم.`
            : `Deactivated ${data.updatedLists} price list(s).`
      );
    } catch {
      setError("Network error updating statuses.");
    }
  };

  const handleDelete = async (id: string) => {
    if (
      !window.confirm(
        isAr
          ? "هل تريد حذف قائمة الأسعار هذه؟"
          : "Delete this price list?"
      )
    ) {
      return;
    }
    setError(null);
    try {
      const res = await fetch(`/api/sales-settings/price-lists/${id}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(data.error || "Failed to delete price list.");
        return;
      }
      setSelectedIds((prev) => prev.filter((item) => item !== id));
      await loadPriceLists();
      showNotice(isAr ? "تم حذف قائمة الأسعار." : "Price list deleted.");
    } catch {
      setError("Network error while deleting price list.");
    }
  };

  const handleCsvUpload = (file: File | null) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") setBulkText(reader.result);
    };
    reader.readAsText(file);
  };

  const toggleSelectAll = () => {
    if (selectedIds.length === priceLists.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(priceLists.map((p) => p.id));
    }
  };

  const toggleSelectOne = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  return (
    <div className="space-y-6">
      {/* Top Action Bar matching screenshot */}
      <div className="-mx-4 -mt-4 flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-white px-5 py-3.5 shadow-2xs sm:-mx-6 sm:-mt-6">
        <div className="flex flex-wrap items-center gap-3">
          <Link
            href="/sales/settings"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <ArrowLeft className="h-3.5 w-3.5 rtl:rotate-180" />
            <span>{t.salesSettings.invoicingForm.backToSalesSettings}</span>
          </Link>
          <h1 className="text-lg font-bold text-slate-900">
            {t.salesSettings.cards.priceLists.title}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Blue "Bulk Update" dropdown */}
          <div className="relative" ref={bulkMenuRef}>
            <div className="inline-flex overflow-hidden rounded-sm shadow-xs">
              <button
                type="button"
                onClick={() => setBulkMenuOpen((prev) => !prev)}
                className="inline-flex items-center gap-2 bg-[#2b58c8] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#234ab0]"
              >
                <Settings className="h-4 w-4" />
                <span>{isAr ? "تحديث جماعي" : "Bulk Update"}</span>
              </button>
              <button
                type="button"
                onClick={() => setBulkMenuOpen((prev) => !prev)}
                aria-label="Bulk update options"
                className="inline-flex items-center border-s border-white/25 bg-[#2b58c8] px-2.5 py-2 text-white transition hover:bg-[#234ab0]"
              >
                <ChevronDown className="h-4 w-4" />
              </button>
            </div>

            {bulkMenuOpen && (
              <div className="absolute end-0 z-30 mt-1.5 w-60 overflow-hidden rounded-lg border border-slate-200 bg-white py-1.5 shadow-xl">
                <button
                  type="button"
                  onClick={() => {
                    setBulkMenuOpen(false);
                    setBulkText("");
                    setError(null);
                    setShowBulkModal(true);
                  }}
                  className="flex w-full items-center gap-2.5 px-4 py-2.5 text-start text-sm text-slate-700 hover:bg-slate-50"
                >
                  <Upload className="h-4 w-4 text-blue-600" />
                  <span>
                    {isAr ? "إضافة جماعية (CSV / لصق)" : "Bulk Add (CSV / Paste)"}
                  </span>
                </button>
                <button
                  type="button"
                  disabled={priceLists.length === 0}
                  onClick={() => handleBulkStatus(true)}
                  className="flex w-full items-center gap-2.5 px-4 py-2.5 text-start text-sm text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                >
                  <Power className="h-4 w-4 text-emerald-600" />
                  <span>{isAr ? "تفعيل المحدد" : "Set Active"}</span>
                </button>
                <button
                  type="button"
                  disabled={priceLists.length === 0}
                  onClick={() => handleBulkStatus(false)}
                  className="flex w-full items-center gap-2.5 px-4 py-2.5 text-start text-sm text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                >
                  <Power className="h-4 w-4 text-slate-400" />
                  <span>{isAr ? "تعطيل المحدد" : "Set Inactive"}</span>
                </button>
              </div>
            )}
          </div>

          {/* Green "+ New Price List" button */}
          <button
            type="button"
            onClick={openNewModal}
            className="inline-flex items-center gap-1.5 rounded-sm bg-[#5cb071] px-4 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-[#4ea063]"
          >
            <Plus className="h-4 w-4" strokeWidth={2.5} />
            <span>{isAr ? "قائمة أسعار جديدة" : "New Price List"}</span>
          </button>
        </div>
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

      {/* Main Content: Empty state or clean Name + Status table */}
      {loading ? (
        <div className="flex items-center justify-center gap-2 rounded-sm border border-slate-200 bg-white p-12 text-sm text-slate-500 shadow-xs">
          <Loader2 className="h-4 w-4 animate-spin" />
          <span>{t.common.loading}</span>
        </div>
      ) : priceLists.length === 0 ? (
        <div className="rounded-sm border border-slate-200 bg-white px-6 py-12 text-center shadow-xs">
          <p className="text-base font-bold text-slate-900">
            {isAr ? "لم يتم إضافة قوائم أسعار بعد" : "No Price Lists Added Yet"}
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white shadow-xs">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-600">
                <th className="w-10 px-4 py-3 text-start">
                  <input
                    type="checkbox"
                    checked={
                      priceLists.length > 0 &&
                      selectedIds.length === priceLists.length
                    }
                    onChange={toggleSelectAll}
                    className="h-4 w-4 rounded border-slate-300 text-blue-600"
                  />
                </th>
                <th className="px-4 py-3 text-start">
                  {isAr ? "الاسم" : "Name"}
                </th>
                <th className="w-40 px-4 py-3 text-start">
                  {isAr ? "الحالة" : "Status"}
                </th>
                <th className="w-28 px-4 py-3 text-end">{t.common.actions}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {priceLists.map((list) => (
                <tr key={list.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3">
                    <input
                      type="checkbox"
                      checked={selectedIds.includes(list.id)}
                      onChange={() => toggleSelectOne(list.id)}
                      className="h-4 w-4 rounded border-slate-300 text-blue-600"
                    />
                  </td>
                  <td className="px-4 py-3 font-semibold text-slate-900">
                    {list.name}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                        list.isActive
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-slate-100 text-slate-600"
                      }`}
                    >
                      {list.isActive ? t.common.active : t.common.inactive}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => openEditModal(list)}
                        className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                        title={t.common.edit}
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(list.id)}
                        className="rounded-lg border border-rose-200 bg-rose-50 p-1.5 text-rose-600 hover:bg-rose-100"
                        title={t.common.delete}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Create / Edit Modal — ONLY Name & Status */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <form
            onSubmit={handleSave}
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h2 className="text-lg font-bold text-slate-900">
                {editingId
                  ? isAr
                    ? "تعديل قائمة الأسعار"
                    : "Edit Price List"
                  : isAr
                    ? "قائمة أسعار جديدة"
                    : "New Price List"}
              </h2>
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
                <label className="mb-1.5 block text-sm font-medium text-slate-700">
                  {isAr ? "الاسم" : "Name"}{" "}
                  <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  placeholder={isAr ? "أدخل اسم قائمة الأسعار" : "Enter price list name"}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                  autoFocus
                />
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-medium text-slate-700">
                  {isAr ? "الحالة" : "Status"}
                </label>
                <select
                  value={formStatus}
                  onChange={(e) =>
                    setFormStatus(e.target.value as "ACTIVE" | "INACTIVE")
                  }
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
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

      {/* Bulk Add Modal — ONLY Name & Status */}
      {showBulkModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <form
            onSubmit={handleBulkAddSubmit}
            className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h2 className="text-lg font-bold text-slate-900">
                {isAr
                  ? "إضافة قوائم أسعار جماعية"
                  : "Bulk Add Price Lists"}
              </h2>
              <button
                type="button"
                onClick={() => setShowBulkModal(false)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
                <span>
                  {isAr
                    ? "سطر لكل قائمة: الاسم, الحالة (Active / Inactive)"
                    : "One per line: Name, Status (Active / Inactive)"}
                </span>
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-blue-200 bg-blue-50 px-2.5 py-1 font-semibold text-blue-700 hover:bg-blue-100">
                  <Upload className="h-3.5 w-3.5" />
                  <span>{isAr ? "رفع CSV" : "Upload CSV"}</span>
                  <input
                    type="file"
                    accept=".csv,.txt"
                    className="hidden"
                    onChange={(e) => handleCsvUpload(e.target.files?.[0] ?? null)}
                  />
                </label>
              </div>
              <textarea
                rows={6}
                value={bulkText}
                onChange={(e) => setBulkText(e.target.value)}
                placeholder={"Retail, Active\nWholesale, Active\nVIP Seasonal, Inactive"}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs focus:border-blue-500 focus:outline-none"
              />
              <p className="text-xs font-semibold text-emerald-700">
                {isAr
                  ? `تم التعرف على ${parsedBulk.length} قائمة أسعار.`
                  : `${parsedBulk.length} price list(s) detected.`}
              </p>
            </div>

            <div className="mt-6 flex justify-end gap-2.5 border-t border-slate-200 pt-4">
              <button
                type="button"
                onClick={() => setShowBulkModal(false)}
                className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                {t.common.cancel}
              </button>
              <button
                type="submit"
                disabled={bulkSaving || parsedBulk.length === 0}
                className="inline-flex items-center gap-2 rounded-lg bg-[#2b58c8] px-5 py-2 text-sm font-semibold text-white hover:bg-[#234ab0] disabled:opacity-60"
              >
                {bulkSaving && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>{isAr ? "إضافة الآن" : "Add Price Lists"}</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
