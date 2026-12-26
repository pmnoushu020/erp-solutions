"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  BarChart3,
  LayoutGrid,
  Loader2,
  Plus,
  Printer,
  Trash2,
  X,
} from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";
import { useWorkspace } from "@/components/WorkspaceProvider";
import type {
  CustomDashboardItem,
  RelationType,
} from "@/app/api/dashboard/custom/route";

interface RelationPreview {
  kpis: Array<{ label: string; labelAr: string; value: string }>;
  chart: Array<{ label: string; value: number }>;
  columns: string[];
  rows: string[][];
}

const RELATION_OPTIONS: Array<{
  key: RelationType;
  en: string;
  ar: string;
  desc: string;
}> = [
  {
    key: "CLIENT_INVOICES_PAYMENTS",
    en: "Clients ↔ Invoices & Payments",
    ar: "العملاء ↔ الفواتير والمدفوعات",
    desc: "Links each client to total billed invoices, received payments, and open receivables.",
  },
  {
    key: "SUPPLIER_BILLS_PAYMENTS",
    en: "Suppliers ↔ Purchase Bills & Payments",
    ar: "الموردون ↔ فواتير المشتريات والمدفوعات",
    desc: "Tracks vendor bills, supplier payments, and outstanding payables.",
  },
  {
    key: "TREASURY_INCOMES_EXPENSES",
    en: "Treasuries ↔ Incomes, Expenses & Staff",
    ar: "الخزائن ↔ الإيرادات والمصروفات والموظفين",
    desc: "Connects cash & bank treasuries with inflows, outflows, and assigned employees.",
  },
  {
    key: "EMPLOYEE_TREASURY_ASSETS",
    en: "Employees ↔ Roles, Treasuries & Fixed Assets",
    ar: "الموظفون ↔ الأدوار والخزائن والأصول",
    desc: "Maps employees to their roles, default treasuries/warehouses, and assigned assets.",
  },
  {
    key: "PRODUCT_SALES_STOCK",
    en: "Products ↔ Stock On-Hand & Quantities Sold",
    ar: "المنتجات ↔ المخزون والمبيعات",
    desc: "Compares product catalog stock levels and valuation against invoiced quantities.",
  },
  {
    key: "ZATCA_COMPLIANCE_INVOICES",
    en: "ZATCA Compliance ↔ Branches & VAT Invoices",
    ar: "الزكاة والدخل ↔ الفروع وفواتير الضريبة",
    desc: "Shows registered Fatoora branches alongside B2B/B2C tax invoices.",
  },
];

export default function CustomDashboardsPage() {
  const { locale, t } = useLanguage();
  const { arabicEnabled } = useWorkspace();
  const isAr = locale === "ar";

  const [dashboards, setDashboards] = useState<CustomDashboardItem[]>([]);
  const [activeDashboard, setActiveDashboard] =
    useState<CustomDashboardItem | null>(null);
  const [previewData, setPreviewData] = useState<RelationPreview | null>(null);
  const [selectedId, setSelectedId] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [showCreateModal, setShowCreateModal] = useState(false);
  const [name, setName] = useState("");
  const [nameAr, setNameAr] = useState("");
  const [description, setDescription] = useState("");
  const [relation, setRelation] = useState<RelationType>("CLIENT_INVOICES_PAYMENTS");
  const [dateRange, setDateRange] = useState<CustomDashboardItem["dateRange"]>("ALL");
  const [widgets, setWidgets] = useState<Array<"kpis" | "chart" | "table">>([
    "kpis",
    "chart",
    "table",
  ]);
  const [isDefault, setIsDefault] = useState(false);

  const loadDashboards = useCallback(async (idOverride?: string) => {
    setLoading(true);
    try {
      const idParam = idOverride ?? selectedId;
      const url = idParam
        ? `/api/dashboard/custom?id=${encodeURIComponent(idParam)}`
        : "/api/dashboard/custom";
      const res = await fetch(url, { cache: "no-store" });
      const data = await res.json();
      if (res.ok) {
        setDashboards(Array.isArray(data.dashboards) ? data.dashboards : []);
        setActiveDashboard(data.activeDashboard ?? null);
        setPreviewData(data.previewData ?? null);
        if (!selectedId && data.activeDashboard?.id) {
          setSelectedId(data.activeDashboard.id);
        }
      }
    } finally {
      setLoading(false);
    }
  }, [selectedId]);

  useEffect(() => {
    void loadDashboards();
  }, [loadDashboards]);

  const maxChart = useMemo(() => {
    if (!previewData?.chart?.length) return 1;
    return Math.max(1, ...previewData.chart.map((c) => Math.abs(c.value)));
  }, [previewData]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    try {
      const res = await fetch("/api/dashboard/custom", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          nameAr: nameAr.trim() || name.trim(),
          description: description.trim(),
          relation,
          widgets,
          dateRange,
          isDefault,
        }),
      });
      const json = await res.json();
      if (res.ok && json.dashboard?.id) {
        setShowCreateModal(false);
        setName("");
        setNameAr("");
        setDescription("");
        setSelectedId(json.dashboard.id);
        await loadDashboards(json.dashboard.id);
      }
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (
      !window.confirm(
        isAr ? "هل تريد حذف لوحة التحكم هذه؟" : "Delete this custom dashboard?"
      )
    ) {
      return;
    }
    await fetch(`/api/dashboard/custom?id=${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    setSelectedId("");
    await loadDashboards("");
  };

  const toggleWidget = (w: "kpis" | "chart" | "table") => {
    setWidgets((prev) =>
      prev.includes(w) ? prev.filter((x) => x !== w) : [...prev, w]
    );
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            {isAr ? "لوحات التحكم المخصصة" : "Dashboards"}
          </h1>
          <p className="mt-0.5 text-xs text-slate-500">
            {isAr
              ? "إنشاء وعرض لوحات تحكم متعددة بعلاقات مختلفة بين وحدات النظام حسب احتياج العميل."
              : "Build custom multi-relation dashboards tailored to client reporting requirements."}
          </p>
        </div>

        <div className="no-print flex items-center gap-2">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-xs border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Printer className="h-3.5 w-3.5" />
            <span>{isAr ? "طباعة" : "Print"}</span>
          </button>
          <button
            type="button"
            onClick={() => setShowCreateModal(true)}
            className="inline-flex items-center gap-1.5 rounded-xs bg-[#5cb071] px-4 py-2 text-xs font-semibold text-white hover:bg-[#4ea062]"
          >
            <Plus className="h-4 w-4" />
            <span>{isAr ? "إنشاء لوحة تحكم جديدة" : "New Dashboard"}</span>
          </button>
        </div>
      </div>

      {/* Saved Custom Dashboards Selector Strip */}
      <div className="no-print grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {dashboards.map((d) => {
          const active = activeDashboard?.id === d.id;
          const relInfo = RELATION_OPTIONS.find((r) => r.key === d.relation);
          return (
            <div
              key={d.id}
              onClick={() => {
                setSelectedId(d.id);
                void loadDashboards(d.id);
              }}
              className={`cursor-pointer rounded-xs border p-4 transition ${
                active
                  ? "border-[#2b58c8] bg-blue-50/40 shadow-2xs"
                  : "border-slate-200 bg-white hover:border-slate-300"
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2">
                  <LayoutGrid
                    className={`h-4 w-4 ${active ? "text-[#2b58c8]" : "text-slate-400"}`}
                  />
                  <h2
                    className={`text-xs font-bold ${
                      active ? "text-[#2b58c8]" : "text-slate-900"
                    }`}
                  >
                    {isAr && d.nameAr ? d.nameAr : d.name}
                  </h2>
                </div>
                {dashboards.length > 1 && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      void handleDelete(d.id);
                    }}
                    className="rounded-xs p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                    title={isAr ? "حذف" : "Delete"}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
              <p className="mt-1 text-[11px] font-medium text-[#2b58c8]">
                {relInfo ? (isAr ? relInfo.ar : relInfo.en) : d.relation}
              </p>
              {d.description && (
                <p className="mt-1 line-clamp-2 text-[11px] text-slate-500">
                  {d.description}
                </p>
              )}
            </div>
          );
        })}
      </div>

      {loading ? (
        <div className="flex h-48 items-center justify-center">
          <Loader2 className="h-5 w-5 animate-spin text-slate-400" />
        </div>
      ) : activeDashboard && previewData ? (
        <div className="space-y-4">
          {activeDashboard.widgets.includes("kpis") && (
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              {previewData.kpis.map((k, idx) => (
                <div
                  key={idx}
                  className="rounded-xs border border-slate-200 bg-white p-4 shadow-2xs"
                >
                  <p className="text-[11px] font-medium text-slate-500">
                    {isAr ? k.labelAr : k.label}
                  </p>
                  <p className="mt-1 text-lg font-bold text-slate-900">{k.value}</p>
                </div>
              ))}
            </div>
          )}

          {activeDashboard.widgets.includes("chart") && previewData.chart.length > 0 && (
            <div className="rounded-xs border border-slate-200 bg-white p-5 shadow-2xs space-y-3">
              <h3 className="flex items-center gap-2 text-xs font-bold uppercase text-slate-800">
                <BarChart3 className="h-4 w-4 text-[#2b58c8]" />
                <span>
                  {isAr ? "مخطط العلاقة" : "Relation Chart"} —{" "}
                  {isAr && activeDashboard.nameAr
                    ? activeDashboard.nameAr
                    : activeDashboard.name}
                </span>
              </h3>
              <div className="space-y-2.5">
                {previewData.chart.map((pt, i) => {
                  const pct = Math.max(
                    3,
                    Math.round((Math.abs(pt.value) / maxChart) * 100)
                  );
                  return (
                    <div key={`${pt.label}-${i}`} className="space-y-1">
                      <div className="flex justify-between text-xs">
                        <span className="font-medium text-slate-700">{pt.label}</span>
                        <span className="font-mono font-bold text-slate-900">
                          {pt.value.toFixed(2)}
                        </span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                        <div
                          className="h-full bg-[#2b58c8]"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {activeDashboard.widgets.includes("table") && (
            <div className="overflow-x-auto rounded-xs border border-slate-200 bg-white shadow-2xs">
              <table className="w-full min-w-[680px] border-collapse text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-[#f4f6f9] text-[11px] font-bold uppercase text-slate-600">
                    {previewData.columns.map((c, idx) => (
                      <th key={idx} className="px-3.5 py-2.5 text-start">
                        {c}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {previewData.rows.length === 0 ? (
                    <tr>
                      <td
                        colSpan={Math.max(1, previewData.columns.length)}
                        className="py-10 text-center text-xs text-slate-400"
                      >
                        {isAr ? "لا توجد بيانات مرتبطة بعد." : "No connected records yet."}
                      </td>
                    </tr>
                  ) : (
                    previewData.rows.map((row, rIdx) => (
                      <tr key={rIdx} className="hover:bg-slate-50">
                        {row.map((cell, cIdx) => (
                          <td
                            key={cIdx}
                            className={`px-3.5 py-2.5 text-xs ${
                              /^-?\d+\.\d{2}$/.test(cell)
                                ? "font-mono font-semibold text-slate-800"
                                : "text-slate-700"
                            }`}
                          >
                            {cell}
                          </td>
                        ))}
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : null}

      {/* Create New Custom Dashboard Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <form
            onSubmit={handleCreate}
            className="max-h-[92vh] w-full max-w-xl space-y-4 overflow-y-auto rounded-lg bg-white p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-base font-bold text-slate-900">
                {isAr ? "إنشاء لوحة تحكم جديدة" : "Create New Dashboard"}
              </h3>
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="rounded-xs p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className={`grid grid-cols-1 gap-3 ${arabicEnabled ? "sm:grid-cols-2" : ""}`}>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  {arabicEnabled ? (isAr ? "اسم اللوحة (EN)" : "Dashboard Name (EN)") : "Dashboard Name"} *
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Executive Client Receivables"
                  className="w-full rounded-xs border border-slate-300 px-3 py-2 text-xs"
                />
              </div>
              {arabicEnabled && (
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    {isAr ? "اسم اللوحة (AR)" : "Dashboard Name (AR)"}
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
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                {isAr ? "العلاقة المرتبطة بالبيانات" : "Module Data Relation"} *
              </label>
              <select
                value={relation}
                onChange={(e) => setRelation(e.target.value as RelationType)}
                className="w-full rounded-xs border border-slate-300 bg-white px-3 py-2 text-xs"
              >
                {RELATION_OPTIONS.map((r) => (
                  <option key={r.key} value={r.key}>
                    {isAr ? r.ar : r.en}
                  </option>
                ))}
              </select>
              <p className="mt-1 text-[11px] text-slate-500">
                {RELATION_OPTIONS.find((r) => r.key === relation)?.desc}
              </p>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  {isAr ? "النطاق الزمني" : "Date Scope"}
                </label>
                <select
                  value={dateRange}
                  onChange={(e) =>
                    setDateRange(e.target.value as CustomDashboardItem["dateRange"])
                  }
                  className="w-full rounded-xs border border-slate-300 bg-white px-3 py-2 text-xs"
                >
                  <option value="ALL">All Time</option>
                  <option value="30D">Last 30 Days</option>
                  <option value="90D">Last 90 Days</option>
                  <option value="YEAR">This Year</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  {isAr ? "العناصر الظاهرة" : "Display Widgets"}
                </label>
                <div className="flex flex-wrap gap-3 pt-1.5 text-xs">
                  {(
                    [
                      ["kpis", isAr ? "مؤشرات الأداء" : "KPIs"],
                      ["chart", isAr ? "رسم بياني" : "Chart"],
                      ["table", isAr ? "جدول العلاقة" : "Table"],
                    ] as const
                  ).map(([k, lbl]) => (
                    <label key={k} className="inline-flex items-center gap-1.5">
                      <input
                        type="checkbox"
                        checked={widgets.includes(k)}
                        onChange={() => toggleWidget(k)}
                        className="h-3.5 w-3.5 rounded border-slate-300 text-[#2b58c8]"
                      />
                      <span>{lbl}</span>
                    </label>
                  ))}
                </div>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                {isAr ? "الوصف" : "Description"}
              </label>
              <textarea
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full rounded-xs border border-slate-300 px-3 py-2 text-xs"
              />
            </div>

            <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-slate-700">
              <input
                type="checkbox"
                checked={isDefault}
                onChange={(e) => setIsDefault(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-[#2b58c8]"
              />
              <span>{isAr ? "تعيين كلوحة افتراضية" : "Set as Default Custom Dashboard"}</span>
            </label>

            <div className="flex justify-end gap-2 border-t border-slate-200 pt-4">
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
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
