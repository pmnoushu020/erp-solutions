"use client";

import React, { useState } from "react";
import {
  Plus,
  FileBarChart,
  BarChart3,
  User,
  Users,
  Receipt,
  DollarSign,
  CreditCard,
  Truck,
  Package,
  Calendar,
  CalendarDays,
  CalendarRange,
  FileText,
  ClipboardList,
  Eye,
  X,
  Printer,
  Loader2,
  type LucideIcon,
} from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";

interface ReportAction {
  label: string;
  labelAr: string;
  mode: "details" | "summary" | "view";
  icon: LucideIcon;
}

interface ReportItem {
  key: string;
  title: string;
  titleAr: string;
  icon: LucideIcon;
  color: string;
  actions: ReportAction[];
}

interface ReportSection {
  title: string;
  titleAr: string;
  headerIcon: LucideIcon;
  items: ReportItem[];
}

const DETAILS_SUMMARY: ReportAction[] = [
  { label: "Details", labelAr: "التفاصيل", mode: "details", icon: FileText },
  { label: "Summary", labelAr: "الملخص", mode: "summary", icon: ClipboardList },
];

const VIEW_ONLY: ReportAction[] = [
  { label: "View", labelAr: "عرض", mode: "view", icon: Eye },
];

const SECTIONS: ReportSection[] = [
  {
    title: "Purchases Segmented Reports",
    titleAr: "تقارير المشتريات التفصيلية",
    headerIcon: FileBarChart,
    items: [
      { key: "purchases-by-supplier", title: "Purchases By Supplier", titleAr: "المشتريات حسب المورد", icon: User, color: "bg-[#e3a84f]", actions: DETAILS_SUMMARY },
      { key: "purchases-by-entered-by", title: "Purchases by Entered By", titleAr: "المشتريات حسب المُدخل", icon: User, color: "bg-[#659f9e]", actions: DETAILS_SUMMARY },
      { key: "purchase-invoice-net-position", title: "Purchase Invoice Net Position", titleAr: "صافي موقف فواتير المشتريات", icon: Receipt, color: "bg-[#9d549d]", actions: VIEW_ONLY },
    ],
  },
  {
    title: "Suppliers Reports",
    titleAr: "تقارير الموردين",
    headerIcon: BarChart3,
    items: [
      { key: "suppliers-list", title: "Suppliers List", titleAr: "قائمة الموردين", icon: Users, color: "bg-[#d66d75]", actions: VIEW_ONLY },
      { key: "suppliers-balance", title: "Suppliers Balance", titleAr: "أرصدة الموردين", icon: DollarSign, color: "bg-[#9bb352]", actions: DETAILS_SUMMARY },
      { key: "aged-creditors", title: "Aged Creditors (Ledger)", titleAr: "أعمار الدائنين", icon: CreditCard, color: "bg-[#5584a7]", actions: VIEW_ONLY },
      { key: "suppliers-purchase-invoices", title: "Suppliers Purchase Invoices", titleAr: "فواتير مشتريات الموردين", icon: Truck, color: "bg-[#64a0a0]", actions: VIEW_ONLY },
      { key: "purchase-order-payments", title: "Purchase Order Payments", titleAr: "مدفوعات أوامر الشراء", icon: Truck, color: "bg-[#eeb14b]", actions: VIEW_ONLY },
      { key: "suppliers-statement", title: "Suppliers Statement", titleAr: "كشف حساب الموردين", icon: Truck, color: "bg-[#9d549d]", actions: VIEW_ONLY },
    ],
  },
  {
    title: "Product Purchases Report",
    titleAr: "تقرير مشتريات المنتجات",
    headerIcon: FileBarChart,
    items: [
      { key: "product-purchases-by-product", title: "Product Purchases Report - by Product", titleAr: "تقرير مشتريات المنتجات - حسب المنتج", icon: Package, color: "bg-[#eeb14b]", actions: DETAILS_SUMMARY },
      { key: "product-purchases-by-supplier", title: "Product Purchases Report - by Supplier", titleAr: "تقرير مشتريات المنتجات - حسب المورد", icon: User, color: "bg-[#659f9e]", actions: DETAILS_SUMMARY },
      { key: "product-purchases-by-entered-by", title: "Product Purchases Report - by Entered By", titleAr: "تقرير مشتريات المنتجات - حسب المُدخل", icon: User, color: "bg-[#d66d75]", actions: DETAILS_SUMMARY },
    ],
  },
  {
    title: "Payments Periodic Reports",
    titleAr: "تقارير المدفوعات الدورية",
    headerIcon: BarChart3,
    items: [
      { key: "daily-payments", title: "Daily Payments", titleAr: "المدفوعات اليومية", icon: Calendar, color: "bg-[#4d9ee8]", actions: DETAILS_SUMMARY },
      { key: "weekly-payments", title: "Weekly Payments", titleAr: "المدفوعات الأسبوعية", icon: CalendarDays, color: "bg-[#4391d9]", actions: DETAILS_SUMMARY },
      { key: "monthly-payments", title: "Monthly Payments", titleAr: "المدفوعات الشهرية", icon: CalendarRange, color: "bg-[#3d7ec2]", actions: DETAILS_SUMMARY },
      { key: "yearly-payments", title: "Yearly Payments", titleAr: "المدفوعات السنوية", icon: Calendar, color: "bg-[#3b6ca1]", actions: DETAILS_SUMMARY },
    ],
  },
];

export default function PurchasesReportsPage() {
  const { locale } = useLanguage();
  const isAr = locale === "ar";

  const [viewerOpen, setViewerOpen] = useState(false);
  const [viewerTitle, setViewerTitle] = useState("");
  const [columns, setColumns] = useState<string[]>([]);
  const [rows, setRows] = useState<string[][]>([]);
  const [loading, setLoading] = useState(false);

  const [builderOpen, setBuilderOpen] = useState(false);
  const [builderReport, setBuilderReport] = useState("purchases-by-supplier");
  const [builderMode, setBuilderMode] = useState<"details" | "summary">("summary");

  const openReport = async (key: string, title: string, mode: string) => {
    setViewerTitle(title);
    setViewerOpen(true);
    setLoading(true);
    try {
      const res = await fetch(
        `/api/purchases/reports?report=${encodeURIComponent(key)}&mode=${encodeURIComponent(mode)}`,
        { cache: "no-store" }
      );
      const data = await res.json();
      setColumns(Array.isArray(data.columns) ? data.columns : []);
      setRows(Array.isArray(data.rows) ? data.rows : []);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Top Bar matching screenshot */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-medium text-slate-600">
          {isAr ? "تقارير المشتريات" : "Purchases Reports"}
        </h1>
        <button
          type="button"
          onClick={() => setBuilderOpen(true)}
          className="inline-flex items-center gap-1.5 rounded-xs bg-[#2b58c8] px-4 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-[#234ab0]"
        >
          <Plus className="h-4 w-4" strokeWidth={2.5} />
          <span>{isAr ? "بناء تقريرك" : "Build Your Report"}</span>
        </button>
      </div>

      {/* 2x2 Report Cards Grid matching screenshot */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
        {SECTIONS.map((section) => {
          const HeaderIcon = section.headerIcon;
          return (
            <div
              key={section.title}
              className="overflow-hidden rounded-xs border border-slate-200 bg-white shadow-2xs"
            >
              <div className="flex items-center gap-2 border-b border-slate-100 bg-slate-50/60 px-5 py-3.5">
                <HeaderIcon className="h-4 w-4 text-slate-800" />
                <h2 className="text-sm font-bold text-slate-900">
                  {isAr ? section.titleAr : section.title}
                </h2>
              </div>

              <div className="divide-y divide-slate-100">
                {section.items.map((item) => {
                  const Icon = item.icon;
                  return (
                    <div
                      key={item.key}
                      className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 hover:bg-slate-50/60"
                    >
                      <div className="flex min-w-0 items-center gap-3.5">
                        <div
                          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-white ${item.color}`}
                        >
                          <Icon className="h-5 w-5" />
                        </div>
                        <span className="text-sm font-medium text-slate-600">
                          {isAr ? item.titleAr : item.title}
                        </span>
                      </div>

                      <div className="flex items-center gap-5">
                        {item.actions.map((act) => {
                          const ActIcon = act.icon;
                          return (
                            <button
                              key={act.mode}
                              type="button"
                              onClick={() =>
                                void openReport(
                                  item.key,
                                  `${isAr ? item.titleAr : item.title} (${isAr ? act.labelAr : act.label})`,
                                  act.mode
                                )
                              }
                              className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 transition hover:text-blue-600"
                            >
                              <ActIcon className="h-4 w-4" />
                              <span>{isAr ? act.labelAr : act.label}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      {/* Report Viewer Modal */}
      {viewerOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <div className="max-h-[90vh] w-full max-w-4xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-lg font-bold text-slate-900">{viewerTitle}</h3>
              <div className="flex items-center gap-2 print:hidden">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <Printer className="h-3.5 w-3.5" />
                  <span>{isAr ? "طباعة" : "Print"}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setViewerOpen(false)}
                  className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            {loading ? (
              <div className="flex items-center justify-center gap-2 py-14 text-sm text-slate-500">
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>{isAr ? "جاري تحميل التقرير..." : "Loading report..."}</span>
              </div>
            ) : rows.length === 0 ? (
              <p className="py-14 text-center text-sm text-slate-500">
                {isAr ? "لا توجد بيانات لهذا التقرير بعد." : "No data available for this report yet."}
              </p>
            ) : (
              <div className="mt-4 overflow-x-auto rounded-lg border border-slate-200">
                <table className="w-full border-collapse text-sm">
                  <thead className="bg-slate-50 text-xs font-semibold uppercase text-slate-600">
                    <tr>
                      {columns.map((col) => (
                        <th key={col} className="px-3.5 py-2.5 text-start">
                          {col}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {rows.map((row, rIdx) => (
                      <tr key={rIdx} className="hover:bg-slate-50/70">
                        {row.map((cell, cIdx) => (
                          <td key={cIdx} className="px-3.5 py-2.5 text-xs text-slate-800">
                            {cell}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Build Your Report Modal */}
      {builderOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setBuilderOpen(false);
              void openReport(builderReport, isAr ? "تقرير مخصص" : "Custom Report", builderMode);
            }}
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-lg font-bold text-slate-900">
                {isAr ? "بناء تقريرك" : "Build Your Report"}
              </h3>
              <button
                type="button"
                onClick={() => setBuilderOpen(false)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="mt-4 space-y-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  {isAr ? "نوع التقرير" : "Report Type"}
                </label>
                <select
                  value={builderReport}
                  onChange={(e) => setBuilderReport(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  <option value="purchases-by-supplier">Purchases By Supplier</option>
                  <option value="suppliers-list">Suppliers List</option>
                  <option value="suppliers-balance">Suppliers Balance</option>
                  <option value="product-purchases-by-product">Product Purchases</option>
                  <option value="monthly-payments">Monthly Payments</option>
                  <option value="daily-payments">Daily Payments</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  {isAr ? "نمط العرض" : "View Mode"}
                </label>
                <select
                  value={builderMode}
                  onChange={(e) => setBuilderMode(e.target.value as "details" | "summary")}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  <option value="summary">{isAr ? "ملخص" : "Summary"}</option>
                  <option value="details">{isAr ? "التفاصيل" : "Details"}</option>
                </select>
              </div>
            </div>
            <div className="mt-6 flex justify-end gap-2 border-t border-slate-200 pt-4">
              <button
                type="button"
                onClick={() => setBuilderOpen(false)}
                className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700"
              >
                {isAr ? "إلغاء" : "Cancel"}
              </button>
              <button
                type="submit"
                className="rounded-lg bg-[#2b58c8] px-5 py-2 text-sm font-semibold text-white hover:bg-[#234ab0]"
              >
                {isAr ? "إنشاء التقرير" : "Generate Report"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
