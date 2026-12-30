"use client";

import React, { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  BookOpen,
  Calendar,
  Download,
  ExternalLink,
  Loader2,
  Printer,
  RotateCcw,
} from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";
import { useWorkspace } from "@/components/WorkspaceProvider";
import { SearchableSelect } from "@/components/SearchableSelect";
import { formatCurrency } from "@/lib/format";

interface AccountSummary {
  id: string;
  code: string;
  name: string;
  nameAr: string | null;
  accountType: string;
  parentCode: string | null;
  isGroup: boolean;
  isActive: boolean;
  openingBaseBalance: number;
}

interface SelectedAccountInfo {
  id: string;
  code: string;
  name: string;
  nameAr: string | null;
  accountType: string;
  isGroup: boolean;
  includedAccountsCount: number;
}

interface LedgerRow {
  id: string;
  journalEntryId: string;
  entryNumber: string;
  entryDate: string;
  currency: string;
  sourceType: string;
  referenceNo: string | null;
  entryDescription: string | null;
  lineDescription: string | null;
  status: string;
  accountCode: string;
  accountName: string;
  accountNameAr: string | null;
  costCenter: string | null;
  debit: number;
  credit: number;
  runningBalance: number;
}

const TYPE_PILLS = [
  { value: "ALL", en: "All Types", ar: "الكل" },
  { value: "ASSET", en: "Assets", ar: "الأصول" },
  { value: "LIABILITY", en: "Liabilities", ar: "الالتزامات" },
  { value: "EQUITY", en: "Equity", ar: "حقوق الملكية" },
  { value: "BRANCH", en: "Branch", ar: "الفروع" },
  { value: "INCOME", en: "Income", ar: "الإيرادات" },
  { value: "EXPENSE", en: "Expenses", ar: "المصروفات" },
] as const;

function formatDrCr(signedAmount: number, currency: string, locale: "en" | "ar") {
  const abs = Math.abs(signedAmount);
  const side = signedAmount >= 0 ? "DR" : "CR";
  return {
    formatted: formatCurrency(abs, currency, locale),
    side,
  };
}

function getDefaultMonthRange() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const today = now.toISOString().slice(0, 10);
  return { from: `${y}-${m}-01`, to: today };
}

function AccountLedgerContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { locale } = useLanguage();
  const { workspace } = useWorkspace();
  const isAr = locale === "ar";
  const currency = workspace.defaultCurrency || "SAR";

  const defaults = useMemo(() => getDefaultMonthRange(), []);
  const initialAccountId = searchParams.get("accountId") ?? "";
  const initialFrom = searchParams.get("from") ?? defaults.from;
  const initialTo = searchParams.get("to") ?? defaults.to;

  const [accountId, setAccountId] = useState(initialAccountId);
  const [typeFilter, setTypeFilter] = useState("ALL");
  const [fromDate, setFromDate] = useState(initialFrom);
  const [toDate, setToDate] = useState(initialTo);
  const [includeDrafts, setIncludeDrafts] = useState(false);

  const [accounts, setAccounts] = useState<AccountSummary[]>([]);
  const [selectedAccount, setSelectedAccount] =
    useState<SelectedAccountInfo | null>(null);
  const [openingBalance, setOpeningBalance] = useState(0);
  const [periodDebit, setPeriodDebit] = useState(0);
  const [periodCredit, setPeriodCredit] = useState(0);
  const [closingBalance, setClosingBalance] = useState(0);
  const [transactions, setTransactions] = useState<LedgerRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const paramId = searchParams.get("accountId") ?? "";
    if (paramId && paramId !== accountId) {
      setAccountId(paramId);
    }
  }, [searchParams, accountId]);

  const loadLedger = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const qs = new URLSearchParams();
      if (accountId) qs.set("accountId", accountId);
      if (fromDate) qs.set("from", fromDate);
      if (toDate) qs.set("to", toDate);
      if (includeDrafts) qs.set("includeDrafts", "true");

      const res = await fetch(`/api/accounting/ledger?${qs.toString()}`, {
        cache: "no-store",
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Failed to load account ledger.");
        return;
      }
      setAccounts(Array.isArray(json.accounts) ? json.accounts : []);
      setSelectedAccount(json.selectedAccount ?? null);
      setOpeningBalance(Number(json.openingBalance ?? 0));
      setPeriodDebit(Number(json.periodDebit ?? 0));
      setPeriodCredit(Number(json.periodCredit ?? 0));
      setClosingBalance(Number(json.closingBalance ?? 0));
      setTransactions(
        Array.isArray(json.transactions) ? json.transactions : []
      );
    } catch {
      setError(
        isAr ? "تعذر تحميل كشف حساب الأستاذ" : "Failed to load account ledger."
      );
    } finally {
      setLoading(false);
    }
  }, [accountId, fromDate, toDate, includeDrafts, isAr]);

  useEffect(() => {
    void loadLedger();
  }, [loadLedger]);

  const handleSelectAccount = (nextId: string) => {
    setAccountId(nextId);
    const qs = new URLSearchParams(searchParams.toString());
    if (nextId) qs.set("accountId", nextId);
    else qs.delete("accountId");
    router.replace(`/accounting/ledger?${qs.toString()}`, { scroll: false });
  };

  const applyRangePreset = (
    preset: "MONTH" | "LAST_MONTH" | "QUARTER" | "YEAR" | "ALL"
  ) => {
    const now = new Date();
    const today = now.toISOString().slice(0, 10);
    if (preset === "ALL") {
      setFromDate("");
      setToDate("");
    } else if (preset === "MONTH") {
      const m = String(now.getMonth() + 1).padStart(2, "0");
      setFromDate(`${now.getFullYear()}-${m}-01`);
      setToDate(today);
    } else if (preset === "LAST_MONTH") {
      const start = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      const end = new Date(now.getFullYear(), now.getMonth(), 0);
      setFromDate(start.toISOString().slice(0, 10));
      setToDate(end.toISOString().slice(0, 10));
    } else if (preset === "QUARTER") {
      const d = new Date(now);
      d.setMonth(d.getMonth() - 3);
      setFromDate(d.toISOString().slice(0, 10));
      setToDate(today);
    } else {
      setFromDate(`${now.getFullYear()}-01-01`);
      setToDate(today);
    }
  };

  const filteredAccountOptions = useMemo(() => {
    return accounts.filter((a) => {
      if (typeFilter === "ALL") return true;
      const norm = a.accountType === "REVENUE" ? "INCOME" : a.accountType;
      return norm === typeFilter;
    });
  }, [accounts, typeFilter]);

  const exportCsv = () => {
    if (!selectedAccount) return;
    const esc = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const headers = [
      "Date",
      "Entry #",
      "Account Code",
      "Account Name",
      "Source",
      "Reference",
      "Cost Center",
      "Particulars",
      "Debit",
      "Credit",
      "Running Balance",
      "Dr/Cr",
    ];
    const rows = [
      [
        fromDate || "Opening",
        "—",
        selectedAccount.code,
        selectedAccount.name,
        "OPENING",
        "—",
        "—",
        "Opening Balance Brought Forward",
        openingBalance >= 0 ? Math.abs(openingBalance).toFixed(2) : "0.00",
        openingBalance < 0 ? Math.abs(openingBalance).toFixed(2) : "0.00",
        Math.abs(openingBalance).toFixed(2),
        openingBalance >= 0 ? "DR" : "CR",
      ],
      ...transactions.map((tr) => [
        tr.entryDate.slice(0, 10),
        tr.entryNumber,
        tr.accountCode,
        tr.accountName,
        tr.sourceType,
        tr.referenceNo ?? "",
        tr.costCenter ?? "",
        tr.lineDescription || tr.entryDescription || "",
        tr.debit.toFixed(2),
        tr.credit.toFixed(2),
        Math.abs(tr.runningBalance).toFixed(2),
        tr.runningBalance >= 0 ? "DR" : "CR",
      ]),
    ];
    const csv = [
      headers.map(esc).join(","),
      ...rows.map((r) => r.map(esc).join(",")),
    ].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `ledger-${selectedAccount.code}-${fromDate || "all"}-to-${toDate || "all"}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const openBal = formatDrCr(openingBalance, currency, locale);
  const closeBal = formatDrCr(closingBalance, currency, locale);

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link
            href="/accounting/chart-of-accounts"
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 print:hidden"
          >
            <ArrowLeft className="h-3.5 w-3.5 rtl:rotate-180" />
            <span>{isAr ? "دليل الحسابات" : "Chart of Accounts"}</span>
          </Link>
          <div>
            <h1 className="flex items-center gap-2 text-xl font-bold text-slate-900">
              <BookOpen className="h-5 w-5 text-[#2b58c8]" />
              <span>
                {isAr ? "كشف حساب الأستاذ (من - إلى)" : "Account Ledger Statement"}
              </span>
            </h1>
            <p className="text-xs text-slate-500">
              {isAr
                ? "اختر أي حساب (عميل، مورد، بنك، مصروف، إيراد، أو مجموعة) وحدد الفترة الزمنية لعرض حركاته فقط."
                : "Select any particular account (Client, Supplier, Bank, Cash, Expense, Income, Asset, or Group) and pick From / To dates."}
            </p>
          </div>
        </div>

        {selectedAccount && (
          <div className="flex items-center gap-2 print:hidden">
            <button
              type="button"
              onClick={exportCsv}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Download className="h-3.5 w-3.5" />
              <span>{isAr ? "تصدير CSV" : "Export CSV"}</span>
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#2b58c8] px-3 py-2 text-xs font-semibold text-white hover:bg-[#2349a8]"
            >
              <Printer className="h-3.5 w-3.5" />
              <span>{isAr ? "طباعة" : "Print"}</span>
            </button>
          </div>
        )}
      </div>

      {/* Filter Panel: Account Type + Searchable Account Picker + From -> To Date */}
      <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xs print:hidden">
        {/* Account Type Filter Pills */}
        <div className="flex flex-wrap items-center gap-1.5">
          {TYPE_PILLS.map((pill) => (
            <button
              key={pill.value}
              type="button"
              onClick={() => setTypeFilter(pill.value)}
              className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                typeFilter === pill.value
                  ? "bg-slate-900 text-white"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              {isAr ? pill.ar : pill.en}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-12 md:items-end">
          {/* Particular Account Picker */}
          <div className="md:col-span-5">
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              {isAr ? "اختر الحساب *" : "Particular Account *"}
            </label>
            <SearchableSelect
              value={accountId}
              onChange={handleSelectAccount}
              placeholder={
                isAr
                  ? "ابحث بالرمز أو اسم الحساب (عميل، مورد، بنك، مصروف...)"
                  : "Search by code or account name (client, supplier, bank, expense...)"
              }
              options={filteredAccountOptions.map((a) => ({
                value: a.id,
                label: `${a.code} — ${isAr && a.nameAr ? a.nameAr : a.name}${
                  a.isGroup ? (isAr ? " [مجموعة]" : " [Group]") : ""
                }`,
                subLabel: a.accountType,
                keywords: `${a.code} ${a.name} ${a.nameAr ?? ""} ${a.accountType}`,
              }))}
            />
          </div>

          {/* From Date */}
          <div className="md:col-span-2">
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              <span className="inline-flex items-center gap-1">
                <Calendar className="h-3.5 w-3.5 text-slate-400" />
                <span>{isAr ? "من تاريخ" : "From Date"}</span>
              </span>
            </label>
            <input
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-emerald-500 focus:outline-none"
            />
          </div>

          {/* To Date */}
          <div className="md:col-span-2">
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              <span className="inline-flex items-center gap-1">
                <Calendar className="h-3.5 w-3.5 text-slate-400" />
                <span>{isAr ? "إلى تاريخ" : "To Date"}</span>
              </span>
            </label>
            <input
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-emerald-500 focus:outline-none"
            />
          </div>

          {/* Quick Range Presets */}
          <div className="flex flex-wrap items-center gap-1.5 md:col-span-3">
            {(
              [
                ["MONTH", isAr ? "هذا الشهر" : "This Month"],
                ["LAST_MONTH", isAr ? "الشهر الماضي" : "Last Month"],
                ["QUARTER", isAr ? "3 أشهر" : "3 Months"],
                ["YEAR", isAr ? "هذه السنة" : "This Year"],
                ["ALL", isAr ? "الكل" : "All"],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => applyRangePreset(key)}
                className="rounded-md border border-slate-200 bg-slate-50 px-2 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5 text-xs">
          <label className="inline-flex cursor-pointer items-center gap-2 text-slate-600">
            <input
              type="checkbox"
              checked={includeDrafts}
              onChange={(e) => setIncludeDrafts(e.target.checked)}
              className="h-3.5 w-3.5 accent-[#2b58c8]"
            />
            <span>
              {isAr
                ? "تضمين القيود المسودة غير المرحّلة"
                : "Include unposted Draft journal entries"}
            </span>
          </label>
          <button
            type="button"
            onClick={() => {
              const d = getDefaultMonthRange();
              setFromDate(d.from);
              setToDate(d.to);
              setIncludeDrafts(false);
            }}
            className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-800"
          >
            <RotateCcw className="h-3 w-3" />
            <span>{isAr ? "إعادة ضبط التواريخ" : "Reset Dates"}</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      {/* Empty prompt until user chooses a particular account */}
      {!accountId && !loading && (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <BookOpen className="mx-auto h-9 w-9 text-[#2b58c8]/70" />
          <h2 className="mt-3 text-base font-bold text-slate-900">
            {isAr
              ? "اختر حساباً لعرض دفتر الأستاذ الخاص به"
              : "Pick an account above to view its ledger"}
          </h2>
          <p className="mx-auto mt-1 max-w-md text-xs text-slate-500">
            {isAr
              ? "يمكنك البحث عن أي حساب (عميل، مورد، خزينة، بنك، مصروف، أو إيراد) ورؤية الرصيد الافتتاحي والحركات والرصيد التراكمي للفترة المحددة."
              : "Search for any Client, Supplier, Bank, Cash, Expense, Income, Equity, or Tax account above to view its Opening Balance, From–To transactions, and Running Balance."}
          </p>
        </div>
      )}

      {loading && (
        <div className="flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white p-10 text-sm text-slate-500">
          <Loader2 className="h-4 w-4 animate-spin" />
          <span>{isAr ? "جاري تحميل الحركات..." : "Loading ledger transactions..."}</span>
        </div>
      )}

      {!loading && selectedAccount && (
        <>
          {/* Selected Account Banner (Visible in Print too) */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-5 py-3.5 shadow-xs">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded bg-slate-900 px-2 py-0.5 font-mono text-xs font-bold text-white">
                  {selectedAccount.code}
                </span>
                <h2 className="text-base font-bold text-slate-900">
                  {isAr && selectedAccount.nameAr
                    ? selectedAccount.nameAr
                    : selectedAccount.name}
                </h2>
                <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-[11px] font-semibold text-[#2b58c8]">
                  {selectedAccount.accountType}
                </span>
                {selectedAccount.isGroup && (
                  <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800">
                    {isAr
                      ? `مجموعة (${selectedAccount.includedAccountsCount} حسابات)`
                      : `Group (${selectedAccount.includedAccountsCount} accounts)`}
                  </span>
                )}
              </div>
              <p className="mt-0.5 text-xs text-slate-500">
                {isAr ? "الفترة:" : "Period:"}{" "}
                <span className="font-semibold text-slate-700">
                  {fromDate || (isAr ? "البداية" : "Beginning")} →{" "}
                  {toDate || (isAr ? "الآن" : "Present")}
                </span>{" "}
                · {transactions.length}{" "}
                {isAr ? "حركة في هذه الفترة" : "transaction(s)"}
              </p>
            </div>
          </div>

          {/* 4 KPI Summary Cards */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
              <p className="text-xs font-medium text-slate-500">
                {isAr ? "الرصيد الافتتاحي" : "Opening Balance"}
              </p>
              <div className="mt-1 flex items-baseline gap-2">
                <span className="font-mono text-lg font-bold text-slate-900">
                  {openBal.formatted}
                </span>
                <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-700">
                  {openBal.side}
                </span>
              </div>
            </div>

            <div className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-4 shadow-xs">
              <p className="text-xs font-medium text-emerald-700">
                {isAr ? "إجمالي المدين (الفترة)" : "Total Debit (Period)"}
              </p>
              <p className="mt-1 font-mono text-lg font-bold text-emerald-800">
                {formatCurrency(periodDebit, currency, locale)}
              </p>
            </div>

            <div className="rounded-xl border border-rose-200 bg-rose-50/40 p-4 shadow-xs">
              <p className="text-xs font-medium text-rose-700">
                {isAr ? "إجمالي الدائن (الفترة)" : "Total Credit (Period)"}
              </p>
              <p className="mt-1 font-mono text-lg font-bold text-rose-800">
                {formatCurrency(periodCredit, currency, locale)}
              </p>
            </div>

            <div className="rounded-xl border border-blue-200 bg-blue-50/50 p-4 shadow-xs">
              <p className="text-xs font-medium text-[#2b58c8]">
                {isAr ? "الرصيد الختامي" : "Closing Balance"}
              </p>
              <div className="mt-1 flex items-baseline gap-2">
                <span className="font-mono text-lg font-bold text-[#2b58c8]">
                  {closeBal.formatted}
                </span>
                <span className="rounded bg-blue-100 px-1.5 py-0.5 text-[10px] font-bold text-[#2b58c8]">
                  {closeBal.side}
                </span>
              </div>
            </div>
          </div>

          {/* Transactions Table */}
          <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-xs">
            <table className="w-full min-w-[860px] border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-600">
                  <th className="px-3.5 py-3 text-start">{isAr ? "التاريخ" : "Date"}</th>
                  <th className="px-3.5 py-3 text-start">{isAr ? "رقم القيد" : "Entry #"}</th>
                  {selectedAccount.isGroup && (
                    <th className="px-3.5 py-3 text-start">{isAr ? "الحساب" : "Sub-Account"}</th>
                  )}
                  <th className="px-3.5 py-3 text-start">{isAr ? "المصدر / المرجع" : "Source / Ref"}</th>
                  <th className="px-3.5 py-3 text-start">{isAr ? "البيان" : "Particulars"}</th>
                  <th className="px-3.5 py-3 text-end">{isAr ? "مدين" : "Debit"}</th>
                  <th className="px-3.5 py-3 text-end">{isAr ? "دائن" : "Credit"}</th>
                  <th className="px-3.5 py-3 text-end">{isAr ? "الرصيد التراكمي" : "Running Balance"}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {/* Opening Balance Row */}
                <tr className="bg-slate-50/80 font-semibold text-slate-700">
                  <td className="px-3.5 py-2.5 font-mono">
                    {fromDate || "—"}
                  </td>
                  <td className="px-3.5 py-2.5 text-slate-500">—</td>
                  {selectedAccount.isGroup && (
                    <td className="px-3.5 py-2.5 text-slate-500">—</td>
                  )}
                  <td className="px-3.5 py-2.5">
                    <span className="rounded bg-slate-200 px-1.5 py-0.5 text-[10px] font-bold text-slate-700">
                      OPENING
                    </span>
                  </td>
                  <td className="px-3.5 py-2.5">
                    {isAr
                      ? "رصيد مرحّل (قبل بداية الفترة)"
                      : "Opening Balance Brought Forward"}
                  </td>
                  <td className="px-3.5 py-2.5 text-end font-mono">
                    {openingBalance >= 0
                      ? formatCurrency(Math.abs(openingBalance), currency, locale)
                      : "—"}
                  </td>
                  <td className="px-3.5 py-2.5 text-end font-mono">
                    {openingBalance < 0
                      ? formatCurrency(Math.abs(openingBalance), currency, locale)
                      : "—"}
                  </td>
                  <td className="px-3.5 py-2.5 text-end font-mono font-bold text-slate-900">
                    {openBal.formatted}{" "}
                    <span className="text-[10px] text-slate-500">{openBal.side}</span>
                  </td>
                </tr>

                {transactions.length === 0 ? (
                  <tr>
                    <td
                      colSpan={selectedAccount.isGroup ? 8 : 7}
                      className="px-4 py-8 text-center text-xs text-slate-400"
                    >
                      {isAr
                        ? "لا توجد حركات مسجلة لهذا الحساب خلال الفترة المحددة."
                        : "No transactions posted to this account between the selected From and To dates."}
                    </td>
                  </tr>
                ) : (
                  transactions.map((tr) => {
                    const rb = formatDrCr(tr.runningBalance, currency, locale);
                    return (
                      <tr key={tr.id} className="hover:bg-slate-50/70">
                        <td className="whitespace-nowrap px-3.5 py-2.5 font-mono text-slate-700">
                          {tr.entryDate.slice(0, 10)}
                        </td>
                        <td className="whitespace-nowrap px-3.5 py-2.5">
                          <Link
                            href={`/accounting/journal-entries/${tr.journalEntryId}/edit`}
                            className="inline-flex items-center gap-1 font-mono font-semibold text-[#2b58c8] hover:underline"
                            title={isAr ? "فتح القيد" : "Open Journal Entry"}
                          >
                            <span>{tr.entryNumber}</span>
                            <ExternalLink className="h-3 w-3 print:hidden" />
                          </Link>
                          {tr.status === "DRAFT" && (
                            <span className="ms-1.5 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800">
                              DRAFT
                            </span>
                          )}
                        </td>
                        {selectedAccount.isGroup && (
                          <td className="px-3.5 py-2.5 text-slate-700">
                            <span className="font-mono text-slate-500">
                              {tr.accountCode}
                            </span>{" "}
                            {isAr && tr.accountNameAr
                              ? tr.accountNameAr
                              : tr.accountName}
                          </td>
                        )}
                        <td className="px-3.5 py-2.5">
                          <div className="font-medium text-slate-700">
                            {tr.sourceType}
                          </div>
                          {tr.referenceNo && (
                            <div className="font-mono text-[11px] text-slate-500">
                              {tr.referenceNo}
                            </div>
                          )}
                        </td>
                        <td className="px-3.5 py-2.5 text-slate-700">
                          <div>
                            {tr.lineDescription || tr.entryDescription || "—"}
                          </div>
                          {tr.costCenter && (
                            <div className="text-[11px] text-slate-500">
                              {tr.costCenter}
                            </div>
                          )}
                        </td>
                        <td className="whitespace-nowrap px-3.5 py-2.5 text-end font-mono font-semibold text-emerald-700">
                          {tr.debit > 0
                            ? formatCurrency(tr.debit, currency, locale)
                            : "—"}
                        </td>
                        <td className="whitespace-nowrap px-3.5 py-2.5 text-end font-mono font-semibold text-rose-700">
                          {tr.credit > 0
                            ? formatCurrency(tr.credit, currency, locale)
                            : "—"}
                        </td>
                        <td className="whitespace-nowrap px-3.5 py-2.5 text-end font-mono font-bold text-slate-900">
                          {rb.formatted}{" "}
                          <span
                            className={`text-[10px] ${
                              rb.side === "DR"
                                ? "text-emerald-700"
                                : "text-rose-700"
                            }`}
                          >
                            {rb.side}
                          </span>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
              <tfoot>
                <tr className="border-t-2 border-slate-200 bg-slate-100/80 font-bold text-slate-900">
                  <td
                    colSpan={selectedAccount.isGroup ? 5 : 4}
                    className="px-3.5 py-3 text-end uppercase"
                  >
                    {isAr ? "إجمالي الفترة والرصيد الختامي:" : "Period Totals & Closing Balance:"}
                  </td>
                  <td className="whitespace-nowrap px-3.5 py-3 text-end font-mono text-emerald-800">
                    {formatCurrency(periodDebit, currency, locale)}
                  </td>
                  <td className="whitespace-nowrap px-3.5 py-3 text-end font-mono text-rose-800">
                    {formatCurrency(periodCredit, currency, locale)}
                  </td>
                  <td className="whitespace-nowrap px-3.5 py-3 text-end font-mono text-[#2b58c8]">
                    {closeBal.formatted}{" "}
                    <span className="text-[10px]">{closeBal.side}</span>
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </>
      )}
    </div>
  );
}

export default function AccountLedgerPage() {
  return (
    <Suspense
      fallback={
        <div className="flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white p-12 text-sm text-slate-500">
          <Loader2 className="h-4 w-4 animate-spin" />
          <span>Loading Account Ledger...</span>
        </div>
      }
    >
      <AccountLedgerContent />
    </Suspense>
  );
}
