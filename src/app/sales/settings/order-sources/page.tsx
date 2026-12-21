"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Plus,
  Trash2,
  GripVertical,
  CheckCircle2,
  Save,
  Loader2,
} from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";

interface SourceRow {
  clientKey: string;
  name: string;
  isActive: boolean;
}

function makeRowKey() {
  return `src_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export default function OrderSourcesSettingsPage() {
  const { t, locale } = useLanguage();
  const isAr = locale === "ar";

  const [rows, setRows] = useState<SourceRow[]>([]);
  const [defaultKey, setDefaultKey] = useState("");
  const [mandatory, setMandatory] = useState(false);

  const [draggingKey, setDraggingKey] = useState<string | null>(null);
  const [dragOverKey, setDragOverKey] = useState<string | null>(null);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadSources = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/sales-settings/order-sources", {
        cache: "no-store",
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to load order sources.");
        return;
      }
      const loaded: SourceRow[] = Array.isArray(data.sources)
        ? data.sources.map(
            (s: { id: string; name: string; isActive: boolean }) => ({
              clientKey: s.id,
              name: s.name,
              isActive: Boolean(s.isActive),
            })
          )
        : [];
      setRows(loaded);
      setDefaultKey(data.defaultOrderSourceId ?? "");
      setMandatory(Boolean(data.mandatory));
    } catch {
      setError("Network error while loading order sources.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSources();
  }, [loadSources]);

  const handleAddRow = () => {
    setRows((prev) => [
      ...prev,
      { clientKey: makeRowKey(), name: "", isActive: true },
    ]);
    setSaved(false);
  };

  const handleUpdateRow = (
    clientKey: string,
    patch: Partial<SourceRow>
  ) => {
    setRows((prev) =>
      prev.map((row) =>
        row.clientKey === clientKey ? { ...row, ...patch } : row
      )
    );
    if (patch.isActive === false && defaultKey === clientKey) {
      setDefaultKey("");
    }
    setSaved(false);
  };

  const handleRemoveRow = (clientKey: string) => {
    setRows((prev) => prev.filter((row) => row.clientKey !== clientKey));
    if (defaultKey === clientKey) setDefaultKey("");
    setSaved(false);
  };

  const handleDrop = (targetKey: string) => {
    if (!draggingKey || draggingKey === targetKey) {
      setDraggingKey(null);
      setDragOverKey(null);
      return;
    }
    setRows((prev) => {
      const fromIdx = prev.findIndex((r) => r.clientKey === draggingKey);
      const toIdx = prev.findIndex((r) => r.clientKey === targetKey);
      if (fromIdx === -1 || toIdx === -1) return prev;
      const next = [...prev];
      const [moved] = next.splice(fromIdx, 1);
      next.splice(toIdx, 0, moved);
      return next;
    });
    setDraggingKey(null);
    setDragOverKey(null);
    setSaved(false);
  };

  const handleSave = async () => {
    setSaving(true);
    setSaved(false);
    setError(null);
    try {
      const res = await fetch("/api/sales-settings/order-sources", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sources: rows.map((r) => ({
            clientKey: r.clientKey,
            name: r.name.trim(),
            isActive: r.isActive,
          })),
          defaultKey,
          mandatory,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to save order sources.");
        return;
      }
      const nextRows: SourceRow[] = Array.isArray(data.sources)
        ? data.sources.map(
            (s: { id: string; name: string; isActive: boolean }) => ({
              clientKey: s.id,
              name: s.name,
              isActive: Boolean(s.isActive),
            })
          )
        : [];
      setRows(nextRows);
      setDefaultKey(data.defaultOrderSourceId ?? "");
      setMandatory(Boolean(data.mandatory));
      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    } catch {
      setError("Network error while saving order sources.");
    } finally {
      setSaving(false);
    }
  };

  const activeNamedRows = rows.filter(
    (r) => r.isActive && r.name.trim().length > 0
  );

  return (
    <div className="mx-auto max-w-5xl space-y-5">
      {/* Top Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/sales/settings"
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          <ArrowLeft className="h-4 w-4 rtl:rotate-180" />
          <span>{t.salesSettings.invoicingForm.backToSalesSettings}</span>
        </Link>

        <button
          type="button"
          disabled={saving || loading}
          onClick={handleSave}
          className="inline-flex items-center gap-2 rounded-sm bg-[#5cb071] px-5 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-[#4ea063] disabled:opacity-60"
        >
          {saving ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Save className="h-4 w-4" />
          )}
          <span>{saving ? t.common.saving : t.common.save}</span>
        </button>
      </div>

      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      {saved && (
        <div className="inline-flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm font-medium text-emerald-800">
          <CheckCircle2 className="h-4 w-4" />
          <span>
            {isAr
              ? "تم حفظ مصادر الطلبات بنجاح."
              : "Order sources saved."}
          </span>
        </div>
      )}

      {/* Main Card matching screenshot */}
      <div className="overflow-hidden rounded-sm border border-slate-200 bg-white shadow-xs">
        {/* Card Header */}
        <div className="border-b border-slate-100 px-6 py-4">
          <h1 className="text-base font-bold text-slate-900">
            {isAr ? "مصادر الطلبات" : "Order Sources"}
          </h1>
        </div>

        <div className="space-y-6 p-6">
          {/* Sources Table Box */}
          <div>
            <div className="overflow-hidden rounded-xs border border-slate-200">
              <div className="border-b border-slate-200 bg-slate-50/80 px-4 py-3">
                <h2 className="text-sm font-bold text-slate-900">
                  {isAr ? "المصادر" : "Sources"}
                </h2>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 bg-white text-xs font-medium text-slate-600">
                      <th className="w-11 border-e border-slate-200 px-2 py-2.5" />
                      <th className="w-1/2 border-e border-slate-200 px-4 py-2.5 text-start">
                        {isAr ? "الاسم" : "Name"}{" "}
                        <span className="text-rose-500">*</span>
                      </th>
                      <th className="border-e border-slate-200 px-4 py-2.5 text-start">
                        {isAr ? "الحالة" : "Status"}
                      </th>
                      <th className="w-12 px-2 py-2.5" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {loading ? (
                      <tr>
                        <td
                          colSpan={4}
                          className="px-4 py-6 text-center text-sm text-slate-500"
                        >
                          {t.common.loading}
                        </td>
                      </tr>
                    ) : (
                      rows.map((row) => {
                        const isOver = dragOverKey === row.clientKey;
                        return (
                          <tr
                            key={row.clientKey}
                            draggable
                            onDragStart={() => setDraggingKey(row.clientKey)}
                            onDragOver={(e) => {
                              e.preventDefault();
                              if (dragOverKey !== row.clientKey) {
                                setDragOverKey(row.clientKey);
                              }
                            }}
                            onDragLeave={() => {
                              if (dragOverKey === row.clientKey) {
                                setDragOverKey(null);
                              }
                            }}
                            onDrop={() => handleDrop(row.clientKey)}
                            onDragEnd={() => {
                              setDraggingKey(null);
                              setDragOverKey(null);
                            }}
                            className={`bg-white transition ${
                              isOver ? "bg-blue-50/70" : ""
                            }`}
                          >
                            <td className="border-e border-slate-200 px-2 py-2 text-center">
                              <span className="inline-flex cursor-grab text-slate-400 hover:text-slate-700 active:cursor-grabbing">
                                <GripVertical className="h-4 w-4" />
                              </span>
                            </td>
                            <td className="border-e border-slate-200 px-3 py-2">
                              <input
                                type="text"
                                value={row.name}
                                onChange={(e) =>
                                  handleUpdateRow(row.clientKey, {
                                    name: e.target.value,
                                  })
                                }
                                placeholder={
                                  isAr ? "أدخل اسم المصدر..." : "Enter source name"
                                }
                                className="w-full rounded-xs border border-slate-200 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                              />
                            </td>
                            <td className="border-e border-slate-200 px-3 py-2">
                              <select
                                value={row.isActive ? "ACTIVE" : "INACTIVE"}
                                onChange={(e) =>
                                  handleUpdateRow(row.clientKey, {
                                    isActive: e.target.value === "ACTIVE",
                                  })
                                }
                                className="w-full rounded-xs border border-slate-200 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                              >
                                <option value="ACTIVE">
                                  {t.common.active}
                                </option>
                                <option value="INACTIVE">
                                  {t.common.inactive}
                                </option>
                              </select>
                            </td>
                            <td className="px-2 py-2 text-center">
                              <button
                                type="button"
                                onClick={() => handleRemoveRow(row.clientKey)}
                                className="rounded p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                                title={t.common.delete}
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Soft "+ Add" button directly under table matching screenshot */}
            <button
              type="button"
              onClick={handleAddRow}
              className="inline-flex items-center gap-2 rounded-b-xs bg-[#e9edf5] px-5 py-2.5 text-sm font-bold text-slate-900 transition hover:bg-[#dce3f0]"
            >
              <Plus className="h-4 w-4 text-emerald-600" strokeWidth={3} />
              <span>{isAr ? "إضافة" : "Add"}</span>
            </button>
          </div>

          {/* Bottom Row: Default Order Source + Mandatory Toggle */}
          <div className="grid grid-cols-1 items-end gap-5 pt-2 sm:grid-cols-2">
            <div>
              <label
                htmlFor="default-order-source"
                className="mb-2 block text-sm font-medium text-slate-700"
              >
                {isAr ? "مصدر الطلب الافتراضي" : "Default Order Source"}
              </label>
              <select
                id="default-order-source"
                value={defaultKey}
                onChange={(e) => {
                  setDefaultKey(e.target.value);
                  setSaved(false);
                }}
                className="w-full rounded-xs border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
              >
                <option value="">
                  {isAr ? "[بدون افتراضي]" : "[No Default]"}
                </option>
                {activeNamedRows.map((row) => (
                  <option key={row.clientKey} value={row.clientKey}>
                    {row.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-3 rounded-xs bg-slate-50 px-4 py-2.5">
              <button
                type="button"
                role="switch"
                aria-checked={mandatory}
                onClick={() => {
                  setMandatory((prev) => !prev);
                  setSaved(false);
                }}
                className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full transition-colors ${
                  mandatory ? "bg-emerald-600" : "bg-slate-300"
                }`}
              >
                <span
                  className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-xs ring-0 transition ${
                    mandatory
                      ? "translate-x-5 rtl:-translate-x-5"
                      : "translate-x-0.5 rtl:-translate-x-0.5"
                  } mt-0.5`}
                />
              </button>
              <span className="text-sm font-bold text-slate-900">
                {isAr ? "إلزامي" : "Mandatory"}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
