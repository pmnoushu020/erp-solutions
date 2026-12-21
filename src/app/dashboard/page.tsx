"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  BarChart3,
  CheckCircle2,
  CreditCard,
  FilePlus2,
  FileText,
  Landmark,
  Loader2,
  ShieldCheck,
  TrendingUp,
  UserPlus,
  Users,
  Wallet,
} from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";
import { formatCurrency } from "@/lib/format";

interface DashboardPayload {
  currency: string;
  kpis: {
    totalInvoiced: number;
    totalCollected: number;
    openReceivables: number;
    overdueCount: number;
    invoicesCount: number;
    clientsCount: number;
    totalCashBalance: number;
    paymentsCount: number;
  };
  invoicesMonthly: Array<{
    month: string;
    invoiced: number;
    collected: number;
    count: number;
  }>;
  invoiceStatuses: Array<{ status: string; count: number; amount: number }>;
  recentInvoices: Array<{
    id: string;
    invoiceNumber: string;
    clientName: string;
    issueDate: string;
    total: number;
    paidAmount: number;
    status: string;
    currency: string;
  }>;
  paymentsMonthly: Array<{ month: string; inflow: number; outflow: number }>;
  paymentsByMethod: Array<{ method: string; amount: number; count: number }>;
  recentPayments: Array<{
    id: string;
    paymentNumber: string;
    clientName: string;
    invoiceNumber: string;
    paymentDate: string;
    paymentMethod: string;
    amount: number;
    currency: string;
  }>;
  treasuries: Array<{
    id: string;
    name: string;
    nameAr: string | null;
    currency: string;
    currentBalance: string | number;
    isDefault: boolean;
  }>;
  zatcaStatus: {
    organizationName: string;
    vatNumber: string;
    phase: string;
    environment: string;
    branchesCount: number;
    completedSteps: number;
    totalSteps: number;
    isComplete: boolean;
  };
}

const STATUS_COLORS: Record<string, string> = {
  PAID: "bg-[#5cb071]",
  PARTIAL: "bg-[#2b58c8]",
  SENT: "bg-sky-500",
  DRAFT: "bg-slate-400",
  OVERDUE: "bg-rose-500",
  CANCELLED: "bg-slate-300",
};

export default function SalesDashboardPage() {
  const { locale, t } = useLanguage();
  const isAr = locale === "ar";

  const [data, setData] = useState<DashboardPayload | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/dashboard", { cache: "no-store" })
      .then((r) => r.json())
      .then((json) => {
        if (json.kpis) setData(json);
      })
      .finally(() => setLoading(false));
  }, []);

  const maxInvBar = useMemo(() => {
    if (!data?.invoicesMonthly.length) return 1;
    return Math.max(
      1,
      ...data.invoicesMonthly.map((m) => Math.max(m.invoiced, m.collected))
    );
  }, [data]);

  const maxPayBar = useMemo(() => {
    if (!data?.paymentsMonthly.length) return 1;
    return Math.max(
      1,
      ...data.paymentsMonthly.map((m) => Math.max(m.inflow, m.outflow))
    );
  }, [data]);

  if (loading || !data) {
    return (
      <div className="flex h-64 items-center justify-center gap-2 text-xs text-slate-500">
        <Loader2 className="h-5 w-5 animate-spin text-slate-400" />
        <span>{t.common.loading}</span>
      </div>
    );
  }

  const curr = data.currency;
  const totalStatusAmount = data.invoiceStatuses.reduce((s, x) => s + x.amount, 0);
  const totalMethodAmount = data.paymentsByMethod.reduce((s, x) => s + x.amount, 0);

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            {isAr ? "لوحة التحكم — المبيعات" : "Sales Dashboard"}
          </h1>
          <p className="mt-0.5 text-xs text-slate-500">
            {isAr
              ? "إجراءات سريعة، مخططات الفواتير والمدفوعات، وحالة إعداد الزكاة والدخل (ZATCA)."
              : "Quick sales shortcuts, invoice & payment analytics, treasury liquidity, and ZATCA onboarding."}
          </p>
        </div>

        <Link
          href="/dashboard/dashboards"
          className="inline-flex items-center gap-1.5 rounded-xs border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
        >
          <BarChart3 className="h-3.5 w-3.5 text-[#2b58c8]" />
          <span>{isAr ? "لوحات التحكم المخصصة" : "Custom Dashboards"}</span>
        </Link>
      </div>

      {/* 4 Quick Action Cards: Create Invoice, Invoice, Client, New Client */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Link
          href="/sales/invoicing/invoices/new"
          className="group flex items-center gap-3.5 rounded-xs border border-emerald-200 bg-white p-4 shadow-2xs transition hover:border-[#5cb071] hover:shadow-sm"
        >
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md bg-emerald-50 text-[#5cb071]">
            <FilePlus2 className="h-5 w-5" />
          </div>
          <div>
            <p className="text-sm font-bold text-slate-900 group-hover:text-emerald-700">
              {isAr ? "إنشاء فاتورة" : "Create Invoice"}
            </p>
            <p className="text-[11px] text-slate-500">
              {isAr ? "إصدار فاتورة ضريبية جديدة" : "Issue new tax invoice"}
            </p>
          </div>
        </Link>

        <Link
          href="/sales/invoicing/invoices"
          className="group flex items-center gap-3.5 rounded-xs border border-blue-200 bg-white p-4 shadow-2xs transition hover:border-[#2b58c8] hover:shadow-sm"
        >
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md bg-blue-50 text-[#2b58c8]">
            <FileText className="h-5 w-5" />
          </div>
          <div>
            <p className="text-sm font-bold text-slate-900 group-hover:text-[#2b58c8]">
              {isAr ? "الفواتير" : "Invoices"} ({data.kpis.invoicesCount})
            </p>
            <p className="text-[11px] text-slate-500">
              {isAr ? "عرض وإدارة فواتير المبيعات" : "Manage all sales invoices"}
            </p>
          </div>
        </Link>

        <Link
          href="/clients"
          className="group flex items-center gap-3.5 rounded-xs border border-slate-200 bg-white p-4 shadow-2xs transition hover:border-slate-400 hover:shadow-sm"
        >
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md bg-slate-100 text-slate-700">
            <Users className="h-5 w-5" />
          </div>
          <div>
            <p className="text-sm font-bold text-slate-900 group-hover:text-[#2b58c8]">
              {isAr ? "العملاء" : "Clients"} ({data.kpis.clientsCount})
            </p>
            <p className="text-[11px] text-slate-500">
              {isAr ? "استعراض دليل وأرصدة العملاء" : "Browse client directory"}
            </p>
          </div>
        </Link>

        <Link
          href="/clients/new"
          className="group flex items-center gap-3.5 rounded-xs border border-slate-200 bg-white p-4 shadow-2xs transition hover:border-[#5cb071] hover:shadow-sm"
        >
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md bg-indigo-50 text-indigo-600">
            <UserPlus className="h-5 w-5" />
          </div>
          <div>
            <p className="text-sm font-bold text-slate-900 group-hover:text-indigo-700">
              {isAr ? "عميل جديد" : "New Client"}
            </p>
            <p className="text-[11px] text-slate-500">
              {isAr ? "تسجيل عميل جديد والرقم الضريبي" : "Add business or retail client"}
            </p>
          </div>
        </Link>
      </div>

      {/* Finish Your ZATCA Setup Banner */}
      <div className="rounded-xs border border-blue-200 bg-linear-to-r from-white via-blue-50/40 to-emerald-50/30 p-5 shadow-2xs">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#2b58c8] text-white">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-sm font-bold text-slate-900">
                  {data.zatcaStatus.isComplete
                    ? isAr ? "إعداد الفوترة الإلكترونية (ZATCA) مكتمل" : "ZATCA E-Invoicing Setup Active"
                    : isAr ? "أكمل إعداد الفوترة الإلكترونية (ZATCA)" : "Finish Your ZATCA Setup"}
                </h2>
                <span className="rounded-full bg-blue-100 px-2 py-0.5 text-[10px] font-bold text-[#2b58c8]">
                  {data.zatcaStatus.completedSteps} / {data.zatcaStatus.totalSteps}{" "}
                  {isAr ? "خطوات" : "Steps"}
                </span>
              </div>
              <p className="text-xs text-slate-600">
                {isAr
                  ? `المرحلة: ${data.zatcaStatus.phase} · البيئة: ${data.zatcaStatus.environment} · الرقم الضريبي: ${data.zatcaStatus.vatNumber || "غير مضاف (اختياري)"}`
                  : `Phase: ${data.zatcaStatus.phase} · Env: ${data.zatcaStatus.environment} · VAT #: ${data.zatcaStatus.vatNumber || "Optional"} · Branches: ${data.zatcaStatus.branchesCount}`}
              </p>
              <div className="flex flex-wrap items-center gap-2 pt-1 text-[11px] font-medium text-slate-600">
                <span>1. Phase</span>
                <span>→</span>
                <span>2. Company</span>
                <span>→</span>
                <span>3. Branches</span>
                <span>→</span>
                <span>4. Template</span>
                <span>→</span>
                <span>5. Review</span>
              </div>
            </div>
          </div>

          <Link
            href="/dashboard/zatca-setup"
            className="inline-flex items-center gap-1.5 rounded-xs bg-[#2b58c8] px-4 py-2.5 text-xs font-semibold text-white shadow-xs hover:bg-[#2349a8]"
          >
            <span>
              {data.zatcaStatus.isComplete
                ? isAr ? "مراجعة إعداد ZATCA" : "Review ZATCA Setup"
                : isAr ? "إكمال إعداد ZATCA" : "Finish Your ZATCA Setup"}
            </span>
            <ArrowRight className="h-3.5 w-3.5 rtl:rotate-180" />
          </Link>
        </div>
      </div>

      {/* 4 Live Sales & Cash KPI Cards */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xs border border-slate-200 bg-white p-4 shadow-2xs">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>{isAr ? "إجمالي المبيعات المفوترة" : "Total Invoiced Revenue"}</span>
            <TrendingUp className="h-4 w-4 text-[#2b58c8]" />
          </div>
          <p className="mt-1.5 text-xl font-bold text-slate-900">
            {formatCurrency(data.kpis.totalInvoiced, curr, locale)}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-400">
            {data.kpis.invoicesCount} {isAr ? "فاتورة" : "invoices"}
          </p>
        </div>

        <div className="rounded-xs border border-emerald-200 bg-emerald-50/40 p-4 shadow-2xs">
          <div className="flex items-center justify-between text-xs text-emerald-700">
            <span>{isAr ? "إجمالي المدفوعات المحصلة" : "Payments Collected"}</span>
            <CheckCircle2 className="h-4 w-4" />
          </div>
          <p className="mt-1.5 text-xl font-bold text-emerald-800">
            {formatCurrency(data.kpis.totalCollected, curr, locale)}
          </p>
          <p className="mt-0.5 text-[11px] text-emerald-700/80">
            {data.kpis.paymentsCount} {isAr ? "دفعة مسجلة" : "recorded payments"}
          </p>
        </div>

        <div className="rounded-xs border border-amber-200 bg-amber-50/40 p-4 shadow-2xs">
          <div className="flex items-center justify-between text-xs text-amber-800">
            <span>{isAr ? "الذمم المدينة المفتوحة" : "Open Receivables"}</span>
            <Wallet className="h-4 w-4" />
          </div>
          <p className="mt-1.5 text-xl font-bold text-amber-900">
            {formatCurrency(data.kpis.openReceivables, curr, locale)}
          </p>
          <p className="mt-0.5 text-[11px] text-amber-700">
            {data.kpis.overdueCount} {isAr ? "فواتير متأخرة" : "overdue invoices"}
          </p>
        </div>

        <div className="rounded-xs border border-blue-200 bg-blue-50/40 p-4 shadow-2xs">
          <div className="flex items-center justify-between text-xs text-[#2b58c8]">
            <span>{isAr ? "سيولة الخزائن والبنوك" : "Treasury Cash Balance"}</span>
            <Landmark className="h-4 w-4" />
          </div>
          <p className="mt-1.5 text-xl font-bold text-slate-900">
            {formatCurrency(data.kpis.totalCashBalance, curr, locale)}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">
            {data.treasuries.length} {isAr ? "خزائن وحسابات نشطة" : "active treasuries"}
          </p>
        </div>
      </div>

      {/* INVOICES CHART DETAILS SECTION */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="rounded-xs border border-slate-200 bg-white p-5 shadow-2xs lg:col-span-2">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                {isAr ? "تفاصيل مخطط الفواتير" : "Invoices Chart Details"}
              </h2>
              <p className="text-[11px] text-slate-500">
                {isAr
                  ? "مقارنة الفواتير الصادرة مقابل المحصلة شهرياً"
                  : "Monthly Invoiced Sales vs. Collected Amounts"}
              </p>
            </div>
            <div className="flex items-center gap-4 text-[11px] font-semibold">
              <span className="inline-flex items-center gap-1.5 text-[#2b58c8]">
                <span className="h-2.5 w-2.5 rounded-xs bg-[#2b58c8]" />
                {isAr ? "المفوتر" : "Invoiced"}
              </span>
              <span className="inline-flex items-center gap-1.5 text-emerald-700">
                <span className="h-2.5 w-2.5 rounded-xs bg-[#5cb071]" />
                {isAr ? "المحصل" : "Collected"}
              </span>
            </div>
          </div>

          {data.invoicesMonthly.length === 0 ? (
            <div className="flex h-44 flex-col items-center justify-center text-xs text-slate-400">
              <BarChart3 className="mb-2 h-8 w-8 text-slate-200" />
              <p>
                {isAr
                  ? "لا توجد فواتير بعد. أنشئ أول فاتورة لعرض المخطط."
                  : "No invoices recorded yet. Create your first invoice to populate the chart."}
              </p>
            </div>
          ) : (
            <div className="flex items-end gap-5 overflow-x-auto pb-2 pt-4">
              {data.invoicesMonthly.map((m) => {
                const invH = Math.max(6, Math.round((m.invoiced / maxInvBar) * 100));
                const colH = Math.max(6, Math.round((m.collected / maxInvBar) * 100));
                return (
                  <div
                    key={m.month}
                    className="flex min-w-[72px] flex-col items-center gap-1.5"
                  >
                    <div className="flex h-40 items-end gap-1.5">
                      <div
                        className="w-5 rounded-t-xs bg-[#2b58c8] transition-all"
                        style={{ height: `${m.invoiced > 0 ? invH : 3}%` }}
                        title={`${m.month} Invoiced: ${m.invoiced.toFixed(2)} ${curr}`}
                      />
                      <div
                        className="w-5 rounded-t-xs bg-[#5cb071] transition-all"
                        style={{ height: `${m.collected > 0 ? colH : 3}%` }}
                        title={`${m.month} Collected: ${m.collected.toFixed(2)} ${curr}`}
                      />
                    </div>
                    <span className="font-mono text-[11px] font-semibold text-slate-600">
                      {m.month}
                    </span>
                    <span className="text-[10px] text-slate-400">
                      {m.count} {isAr ? "فاتورة" : "inv"}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Invoice Status Breakdown */}
        <div className="rounded-xs border border-slate-200 bg-white p-5 shadow-2xs space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h3 className="text-sm font-bold text-slate-900">
              {isAr ? "حالات الفواتير" : "Invoices by Status"}
            </h3>
            <Link
              href="/reports/sales"
              className="text-[11px] font-semibold text-[#2b58c8] hover:underline"
            >
              {isAr ? "التقرير الكامل" : "Full Report"}
            </Link>
          </div>

          {data.invoiceStatuses.length === 0 ? (
            <p className="py-10 text-center text-xs text-slate-400">
              {isAr ? "لا توجد بيانات حالات بعد" : "No invoice status data yet"}
            </p>
          ) : (
            <div className="space-y-3">
              {data.invoiceStatuses.map((st) => {
                const pct =
                  totalStatusAmount > 0
                    ? Math.round((st.amount / totalStatusAmount) * 100)
                    : 0;
                const barCls = STATUS_COLORS[st.status] ?? "bg-[#2b58c8]";
                return (
                  <div key={st.status} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-slate-700">
                        {st.status} ({st.count})
                      </span>
                      <span className="font-mono font-bold text-slate-900">
                        {formatCurrency(st.amount, curr, locale)} ({pct}%)
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                      <div className={`h-full ${barCls}`} style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* PAYMENTS CHART DETAILS SECTION */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="rounded-xs border border-slate-200 bg-white p-5 shadow-2xs lg:col-span-2">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                {isAr ? "تفاصيل مخطط المدفوعات" : "Payments & Cash Flow Chart"}
              </h2>
              <p className="text-[11px] text-slate-500">
                {isAr
                  ? "مقارنة التدفقات النقدية الواردة مقابل المدفوعات والمصروفات"
                  : "Monthly Payment Collections & Inflows vs. Outflows"}
              </p>
            </div>
            <div className="flex items-center gap-4 text-[11px] font-semibold">
              <span className="inline-flex items-center gap-1.5 text-emerald-700">
                <span className="h-2.5 w-2.5 rounded-xs bg-[#5cb071]" />
                {isAr ? "مقبوضات" : "Receipts / Inflow"}
              </span>
              <span className="inline-flex items-center gap-1.5 text-rose-600">
                <span className="h-2.5 w-2.5 rounded-xs bg-rose-500" />
                {isAr ? "مدفوعات" : "Expenses / Outflow"}
              </span>
            </div>
          </div>

          {data.paymentsMonthly.length === 0 ? (
            <div className="flex h-40 flex-col items-center justify-center text-xs text-slate-400">
              <CreditCard className="mb-2 h-8 w-8 text-slate-200" />
              <p>
                {isAr
                  ? "لا توجد مدفوعات مسجلة بعد."
                  : "No payment activity recorded yet."}
              </p>
            </div>
          ) : (
            <div className="flex items-end gap-5 overflow-x-auto pb-2 pt-4">
              {data.paymentsMonthly.map((m) => {
                const inH = Math.max(6, Math.round((m.inflow / maxPayBar) * 100));
                const outH = Math.max(6, Math.round((m.outflow / maxPayBar) * 100));
                return (
                  <div
                    key={m.month}
                    className="flex min-w-[72px] flex-col items-center gap-1.5"
                  >
                    <div className="flex h-36 items-end gap-1.5">
                      <div
                        className="w-5 rounded-t-xs bg-[#5cb071]"
                        style={{ height: `${m.inflow > 0 ? inH : 3}%` }}
                        title={`${m.month} Inflow: ${m.inflow.toFixed(2)} ${curr}`}
                      />
                      <div
                        className="w-5 rounded-t-xs bg-rose-500"
                        style={{ height: `${m.outflow > 0 ? outH : 3}%` }}
                        title={`${m.month} Outflow: ${m.outflow.toFixed(2)} ${curr}`}
                      />
                    </div>
                    <span className="font-mono text-[11px] font-semibold text-slate-600">
                      {m.month}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Payment Methods & Treasuries */}
        <div className="rounded-xs border border-slate-200 bg-white p-5 shadow-2xs space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h3 className="text-sm font-bold text-slate-900">
              {isAr ? "وسائل الدفع والخزائن" : "Payment Methods & Treasuries"}
            </h3>
            <Link
              href="/sales/client-payments"
              className="text-[11px] font-semibold text-[#2b58c8] hover:underline"
            >
              {isAr ? "عرض الكل" : "View All"}
            </Link>
          </div>

          {data.paymentsByMethod.length > 0 ? (
            <div className="space-y-2.5">
              {data.paymentsByMethod.map((pm) => {
                const pct =
                  totalMethodAmount > 0
                    ? Math.round((pm.amount / totalMethodAmount) * 100)
                    : 0;
                return (
                  <div key={pm.method} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="font-medium text-slate-700">
                        {pm.method} ({pm.count})
                      </span>
                      <span className="font-mono font-bold text-slate-900">
                        {formatCurrency(pm.amount, curr, locale)}
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full bg-[#2b58c8]"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="text-xs text-slate-400">
              {isAr ? "لا توجد مدفوعات عملاء بعد" : "No client payments yet"}
            </p>
          )}

          <div className="border-t border-slate-100 pt-3 space-y-2">
            <p className="text-[11px] font-bold uppercase text-slate-500">
              {isAr ? "أرصدة الخزائن" : "Active Treasuries"}
            </p>
            {data.treasuries.slice(0, 4).map((tr) => (
              <Link
                key={tr.id}
                href={`/finance/accounts/${tr.id}`}
                className="flex items-center justify-between rounded-xs border border-slate-100 bg-slate-50 px-3 py-2 text-xs hover:border-blue-200"
              >
                <span className="font-semibold text-slate-800">
                  {isAr && tr.nameAr ? tr.nameAr : tr.name}
                </span>
                <span className="font-mono font-bold text-[#2b58c8]">
                  {formatCurrency(tr.currentBalance, tr.currency || curr, locale)}
                </span>
              </Link>
            ))}
          </div>
        </div>
      </div>

      {/* Recent Invoices & Recent Payments Tables */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="overflow-x-auto rounded-xs border border-slate-200 bg-white shadow-2xs">
          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
            <h3 className="text-xs font-bold uppercase text-slate-800">
              {isAr ? "أحدث الفواتير" : "Recent Invoices"}
            </h3>
            <Link
              href="/sales/invoicing/invoices"
              className="text-xs font-semibold text-[#2b58c8] hover:underline"
            >
              {isAr ? "إدارة الفواتير" : "Manage All"}
            </Link>
          </div>
          <table className="w-full border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-100 bg-[#f4f6f9] text-[11px] font-bold text-slate-500">
                <th className="px-3 py-2 text-start">#</th>
                <th className="px-3 py-2 text-start">{isAr ? "العميل" : "Client"}</th>
                <th className="px-3 py-2 text-start">{isAr ? "التاريخ" : "Date"}</th>
                <th className="px-3 py-2 text-end">{isAr ? "الإجمالي" : "Total"}</th>
                <th className="px-3 py-2 text-center">{isAr ? "الحالة" : "Status"}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.recentInvoices.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-slate-400">
                    {isAr ? "لا توجد فواتير" : "No invoices yet"}
                  </td>
                </tr>
              ) : (
                data.recentInvoices.map((inv) => (
                  <tr key={inv.id} className="hover:bg-slate-50">
                    <td className="px-3 py-2 font-mono font-semibold text-[#2b58c8]">
                      <Link href={`/sales/invoicing/invoices/${inv.id}`}>
                        {inv.invoiceNumber}
                      </Link>
                    </td>
                    <td className="px-3 py-2 text-slate-800">{inv.clientName}</td>
                    <td className="px-3 py-2 font-mono text-slate-500">
                      {inv.issueDate.slice(0, 10)}
                    </td>
                    <td className="px-3 py-2 text-end font-mono font-bold text-slate-900">
                      {formatCurrency(inv.total, inv.currency || curr, locale)}
                    </td>
                    <td className="px-3 py-2 text-center">
                      <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-700">
                        {inv.status}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="overflow-x-auto rounded-xs border border-slate-200 bg-white shadow-2xs">
          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
            <h3 className="text-xs font-bold uppercase text-slate-800">
              {isAr ? "أحدث المدفوعات" : "Recent Payments"}
            </h3>
            <Link
              href="/sales/client-payments"
              className="text-xs font-semibold text-[#2b58c8] hover:underline"
            >
              {isAr ? "سجل المدفوعات" : "View All"}
            </Link>
          </div>
          <table className="w-full border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-100 bg-[#f4f6f9] text-[11px] font-bold text-slate-500">
                <th className="px-3 py-2 text-start">#</th>
                <th className="px-3 py-2 text-start">{isAr ? "العميل" : "Client"}</th>
                <th className="px-3 py-2 text-start">{isAr ? "الطريقة" : "Method"}</th>
                <th className="px-3 py-2 text-end">{isAr ? "المبلغ" : "Amount"}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.recentPayments.length === 0 ? (
                <tr>
                  <td colSpan={4} className="py-8 text-center text-slate-400">
                    {isAr ? "لا توجد مدفوعات" : "No payments recorded yet"}
                  </td>
                </tr>
              ) : (
                data.recentPayments.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50">
                    <td className="px-3 py-2 font-mono font-semibold text-slate-800">
                      {p.paymentNumber}
                    </td>
                    <td className="px-3 py-2 text-slate-800">{p.clientName}</td>
                    <td className="px-3 py-2 text-slate-500">{p.paymentMethod}</td>
                    <td className="px-3 py-2 text-end font-mono font-bold text-emerald-700">
                      {formatCurrency(p.amount, p.currency || curr, locale)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
