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

interface PartyDetails {
  kind: "CLIENT" | "SUPPLIER" | "BANK" | "LEDGER";
  code: string;
  accountNumber: string;
  name: string;
  nameAr: string | null;
  address: string | null;
  phone: string | null;
  taxId: string | null;
}

interface SelectedAccountInfo {
  id: string;
  code: string;
  name: string;
  nameAr: string | null;
  accountType: string;
  isGroup: boolean;
  includedAccountsCount: number;
  partyDetails?: PartyDetails;
}

interface LedgerRow {
  id: string;
  journalEntryId: string;
  entryNumber: string;
  entryDate: string;
  currency: string;
  sourceType: string;
  vchType: string;
  vchTypeAr: string;
  vchNo: string;
  referenceNo: string | null;
  toBy: "To" | "By";
  counterAccountName: string | null;
  counterAccountNameAr: string | null;
  counterAccountCode: string | null;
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

function formatVoucherDate(isoDate: string): string {
  if (!isoDate) return "—";
  const d = new Date(isoDate.length === 10 ? `${isoDate}T00:00:00Z` : isoDate);
  if (Number.isNaN(d.getTime())) return isoDate.slice(0, 10);
  const months = [
    "Jan",
    "Feb",
    "Mar",
    "Apr",
    "May",
    "Jun",
    "Jul",
    "Aug",
    "Sep",
    "Oct",
    "Nov",
    "Dec",
  ];
  const day = String(d.getUTCDate()).padStart(2, "0");
  const mon = months[d.getUTCMonth()];
  const yr = String(d.getUTCFullYear()).slice(-2);
  return `${day}-${mon}-${yr}`;
}

function formatNum(n: number): string {
  return Math.abs(n).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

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

function AccountStatementContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { locale } = useLanguage();
  const { workspace, countryProfile } = useWorkspace();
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

  const loadStatement = useCallback(async () => {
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
        setError(json.error || "Failed to load account statement.");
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
        isAr ? "تعذر تحميل كشف الحساب" : "Failed to load account statement."
      );
    } finally {
      setLoading(false);
    }
  }, [accountId, fromDate, toDate, includeDrafts, isAr]);

  useEffect(() => {
    void loadStatement();
  }, [loadStatement]);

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

  const openDr = openingBalance > 0 ? openingBalance : 0;
  const openCr = openingBalance < 0 ? Math.abs(openingBalance) : 0;
  const totalWithOpenDr = openDr + periodDebit;
  const totalWithOpenCr = openCr + periodCredit;
  const closeBalanceToCredit = closingBalance > 0 ? closingBalance : 0;
  const closeBalanceToDebit = closingBalance < 0 ? Math.abs(closingBalance) : 0;
  const balancedGrandTotal = Math.max(
    totalWithOpenDr + closeBalanceToDebit,
    totalWithOpenCr + closeBalanceToCredit
  );

  const periodText = `${fromDate ? formatVoucherDate(fromDate) : "Beginning"} to ${
    toDate ? formatVoucherDate(toDate) : "Present"
  }`;

  const party = selectedAccount?.partyDetails;
  const accountNumberDisplay =
    party?.accountNumber || selectedAccount?.code || "";

  const exportCsv = () => {
    if (!selectedAccount) return;
    const esc = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;

    const companyName = isAr && workspace.nameAr ? workspace.nameAr : workspace.name;
    const accountTitle =
      isAr && selectedAccount.nameAr ? selectedAccount.nameAr : selectedAccount.name;

    // Top repeated header metadata block + detail rows below
    const topBlock: string[][] = [
      ["Company Name", companyName],
      ...(workspace.address ? [["Company Address", workspace.address]] : []),
      ...(workspace.vatNumber
        ? [[countryProfile.taxIdLabel || "Tax ID", workspace.vatNumber]]
        : []),
      ["Report", "Account Statement"],
      ["Account Name", accountTitle],
      ["Account Code", selectedAccount.code],
      ["Account Number", accountNumberDisplay],
      ["Account Type", selectedAccount.accountType],
      ...(party?.address ? [["Party Address", party.address]] : []),
      ...(party?.phone ? [["Party Contact", party.phone]] : []),
      ...(party?.taxId ? [[`${countryProfile.taxIdLabel || "Tax ID"} (Party)`, party.taxId]] : []),
      ["Period", periodText],
      ["Currency", currency],
      [],
    ];

    const tableHeaders = [
      "Company Name",
      "Period",
      "Account Code",
      "Account Number",
      "Account Name",
      "Date",
      "To / By",
      "Particulars",
      "Vch Type",
      "Vch No.",
      "Journal #",
      "Cost Center",
      "Narration",
      "Debit",
      "Credit",
      "Balance",
      "Dr / Cr",
    ];

    const detailRows: string[][] = [];

    if (openingBalance !== 0) {
      detailRows.push([
        companyName,
        periodText,
        selectedAccount.code,
        accountNumberDisplay,
        accountTitle,
        fromDate ? formatVoucherDate(fromDate) : "Opening",
        openingBalance >= 0 ? "To" : "By",
        "Opening Balance",
        "Opening",
        "—",
        "—",
        "—",
        "Opening Balance Brought Forward",
        openDr > 0 ? openDr.toFixed(2) : "",
        openCr > 0 ? openCr.toFixed(2) : "",
        Math.abs(openingBalance).toFixed(2),
        openingBalance >= 0 ? "DR" : "CR",
      ]);
    }

    for (const tr of transactions) {
      const counterLabel =
        (isAr && tr.counterAccountNameAr
          ? tr.counterAccountNameAr
          : tr.counterAccountName) ||
        tr.lineDescription ||
        tr.entryDescription ||
        tr.vchType;
      detailRows.push([
        companyName,
        periodText,
        selectedAccount.code,
        accountNumberDisplay,
        accountTitle,
        formatVoucherDate(tr.entryDate),
        tr.toBy,
        counterLabel,
        isAr ? tr.vchTypeAr : tr.vchType,
        tr.vchNo,
        tr.entryNumber,
        tr.costCenter ?? "",
        tr.lineDescription || tr.entryDescription || "",
        tr.debit > 0 ? tr.debit.toFixed(2) : "",
        tr.credit > 0 ? tr.credit.toFixed(2) : "",
        Math.abs(tr.runningBalance).toFixed(2),
        tr.runningBalance >= 0 ? "DR" : "CR",
      ]);
    }

    // Sub-total row
    detailRows.push([
      companyName,
      periodText,
      selectedAccount.code,
      accountNumberDisplay,
      accountTitle,
      "",
      "",
      "Total",
      "",
      "",
      "",
      "",
      "",
      totalWithOpenDr.toFixed(2),
      totalWithOpenCr.toFixed(2),
      Math.abs(closingBalance).toFixed(2),
      closingBalance >= 0 ? "DR" : "CR",
    ]);

    // Closing Balance balancing line
    if (closingBalance !== 0) {
      detailRows.push([
        companyName,
        periodText,
        selectedAccount.code,
        accountNumberDisplay,
        accountTitle,
        toDate ? formatVoucherDate(toDate) : "",
        closingBalance > 0 ? "By" : "To",
        "Closing Balance",
        "",
        "",
        "",
        "",
        "",
        closeBalanceToDebit > 0 ? closeBalanceToDebit.toFixed(2) : "",
        closeBalanceToCredit > 0 ? closeBalanceToCredit.toFixed(2) : "",
        "0.00",
        "",
      ]);
    }

    // Grand Balanced Total
    detailRows.push([
      companyName,
      periodText,
      selectedAccount.code,
      accountNumberDisplay,
      accountTitle,
      "",
      "",
      "Grand Total (Balanced)",
      "",
      "",
      "",
      "",
      "",
      balancedGrandTotal.toFixed(2),
      balancedGrandTotal.toFixed(2),
      "",
      "",
    ]);

    const csv = [
      ...topBlock.map((r) => r.map(esc).join(",")),
      tableHeaders.map(esc).join(","),
      ...detailRows.map((r) => r.map(esc).join(",")),
    ].join("\n");

    const blob = new Blob([`\uFEFF${csv}`], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `account-statement-${selectedAccount.code}-${fromDate || "all"}-to-${toDate || "all"}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const openBal = formatDrCr(openingBalance, currency, locale);
  const closeBal = formatDrCr(closingBalance, currency, locale);

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <div className="flex items-center gap-3">
          <Link
            href="/accounting/chart-of-accounts"
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <ArrowLeft className="h-3.5 w-3.5 rtl:rotate-180" />
            <span>{isAr ? "دليل الحسابات" : "Chart of Accounts"}</span>
          </Link>
          <div>
            <h1 className="flex items-center gap-2 text-xl font-bold text-slate-900">
              <BookOpen className="h-5 w-5 text-[#2b58c8]" />
              <span>{isAr ? "كشف الحساب" : "Account Statement"}</span>
            </h1>
            <p className="text-xs text-slate-500">
              {isAr
                ? "كشف حساب بنظام السندات لأي حساب معين (عميل، مورد، بنك، مصروف، إيراد) خلال الفترة من - إلى."
                : "Voucher-style Account Statement for any particular account (Client, Supplier, Bank, Expense, Income, Asset, or Group) from Date to Date."}
            </p>
          </div>
        </div>

        {selectedAccount && (
          <div className="flex items-center gap-2">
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

      {/* Filter Panel */}
      <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xs print:hidden">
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

      {!accountId && !loading && (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <BookOpen className="mx-auto h-9 w-9 text-[#2b58c8]/70" />
          <h2 className="mt-3 text-base font-bold text-slate-900">
            {isAr
              ? "اختر حساباً لعرض كشف الحساب"
              : "Select an account above to view its Account Statement"}
          </h2>
          <p className="mx-auto mt-1 max-w-md text-xs text-slate-500">
            {isAr
              ? "ابحث عن أي عميل أو مورد أو بنك أو حساب مصروف/إيراد وحدد الفترة من - إلى لعرض كشف الحساب بنظام السندات."
              : "Search for any Client, Supplier, Bank, Cash, Expense, Income, Equity, or Tax account and choose From / To dates to inspect its voucher-style statement."}
          </p>
        </div>
      )}

      {loading && (
        <div className="flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white p-10 text-sm text-slate-500">
          <Loader2 className="h-4 w-4 animate-spin" />
          <span>{isAr ? "جاري تحميل كشف الحساب..." : "Loading Account Statement..."}</span>
        </div>
      )}

      {!loading && selectedAccount && (
        <>
          {/* Compact KPI Strip (Hidden when printing so statement prints like a clean voucher sheet) */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4 print:hidden">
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
                {isAr ? "إجمالي المدين (الفترة)" : "Period Debit"}
              </p>
              <p className="mt-1 font-mono text-lg font-bold text-emerald-800">
                {formatCurrency(periodDebit, currency, locale)}
              </p>
            </div>

            <div className="rounded-xl border border-rose-200 bg-rose-50/40 p-4 shadow-xs">
              <p className="text-xs font-medium text-rose-700">
                {isAr ? "إجمالي الدائن (الفترة)" : "Period Credit"}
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

          {/* Printable Tally Voucher-Style Account Statement Card */}
          <div className="rounded-xl border border-slate-300 bg-white p-6 shadow-xs print:border-0 print:p-0 print:shadow-none">
            {/* Centered Company & Ledger Account Header */}
            <div className="mx-auto max-w-2xl pb-4 text-center space-y-1">
              <h2 className="text-lg font-extrabold uppercase tracking-wide text-slate-900">
                {isAr && workspace.nameAr ? workspace.nameAr : workspace.name}
              </h2>
              {workspace.address && (
                <p className="text-xs text-slate-600">{workspace.address}</p>
              )}
              {workspace.vatNumber && (
                <p className="text-xs font-medium text-slate-700">
                  {countryProfile.taxIdLabel || "TRN"} : {workspace.vatNumber}
                </p>
              )}

              <div className="pt-2">
                <p className="text-sm font-bold uppercase tracking-wide text-slate-900">
                  {isAr && selectedAccount.nameAr
                    ? selectedAccount.nameAr
                    : selectedAccount.name}
                </p>
                <p className="text-xs font-medium text-slate-600">
                  {isAr ? "كشف الحساب" : "Account Statement"}{" "}
                  <span className="font-mono text-slate-500">
                    ({isAr ? "كود:" : "Code:"} {selectedAccount.code}
                    {accountNumberDisplay && accountNumberDisplay !== selectedAccount.code
                      ? ` · ${isAr ? "رقم:" : "Acc #:"} ${accountNumberDisplay}`
                      : ""}
                    )
                  </span>
                </p>
                {party?.address && (
                  <p className="text-xs text-slate-600">{party.address}</p>
                )}
                {party?.phone && (
                  <p className="text-xs text-slate-600">MOB: {party.phone}</p>
                )}
                {party?.taxId && (
                  <p className="text-xs text-slate-600">
                    {countryProfile.taxIdLabel || "Tax ID"}: {party.taxId}
                  </p>
                )}
              </div>

              <p className="pt-1 text-xs font-semibold text-slate-800">
                {periodText}
              </p>
            </div>

            <div className="mb-1 flex items-center justify-between text-[11px] text-slate-500">
              <span>
                {isAr ? "العملة:" : "Currency:"}{" "}
                <strong className="text-slate-700">{currency}</strong>
                {selectedAccount.isGroup && (
                  <span className="ms-2">
                    ({isAr
                      ? `يشمل ${selectedAccount.includedAccountsCount} حسابات`
                      : `Includes ${selectedAccount.includedAccountsCount} accounts`}
                    )
                  </span>
                )}
              </span>
              <span>Page 1</span>
            </div>

            {/* Voucher Ledger Table */}
            <div className="overflow-x-auto">
              <table className="w-full min-w-[820px] border-collapse text-xs">
                <thead>
                  <tr className="border-y border-slate-400 bg-slate-50/70 font-bold text-slate-800">
                    <th className="w-24 px-3 py-2.5 text-start">
                      {isAr ? "التاريخ" : "Date"}
                    </th>
                    <th className="px-3 py-2.5 text-start">
                      {isAr ? "البيان / الحساب المقابل" : "Particulars"}
                    </th>
                    <th className="w-28 px-3 py-2.5 text-start">
                      {isAr ? "نوع السند" : "Vch Type"}
                    </th>
                    <th className="w-28 px-3 py-2.5 text-end">
                      {isAr ? "رقم السند" : "Vch No."}
                    </th>
                    <th className="w-32 px-3 py-2.5 text-end">
                      {isAr ? "مدين" : "Debit"}
                    </th>
                    <th className="w-32 px-3 py-2.5 text-end">
                      {isAr ? "دائن" : "Credit"}
                    </th>
                    <th className="w-36 px-3 py-2.5 text-end print:hidden">
                      {isAr ? "الرصيد" : "Balance"}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {openingBalance !== 0 && (
                    <tr className="bg-slate-50/60 font-semibold text-slate-800">
                      <td className="whitespace-nowrap px-3 py-2 font-mono">
                        {fromDate ? formatVoucherDate(fromDate) : "—"}
                      </td>
                      <td className="px-3 py-2">
                        <span className="inline-block w-7 font-normal text-slate-500">
                          {openingBalance >= 0 ? "To" : "By"}
                        </span>
                        <span className="font-bold">
                          {isAr ? "رصيد افتتاحي مرحّل" : "Opening Balance"}
                        </span>
                      </td>
                      <td className="px-3 py-2 text-slate-500">—</td>
                      <td className="px-3 py-2 text-end text-slate-500">—</td>
                      <td className="whitespace-nowrap px-3 py-2 text-end font-mono font-semibold text-slate-900">
                        {openDr > 0 ? formatNum(openDr) : ""}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2 text-end font-mono font-semibold text-slate-900">
                        {openCr > 0 ? formatNum(openCr) : ""}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2 text-end font-mono text-slate-700 print:hidden">
                        {formatNum(openingBalance)}{" "}
                        <span className="text-[10px] text-slate-500">
                          {openBal.side}
                        </span>
                      </td>
                    </tr>
                  )}

                  {transactions.length === 0 ? (
                    <tr>
                      <td
                        colSpan={7}
                        className="px-4 py-8 text-center text-xs text-slate-400"
                      >
                        {isAr
                          ? "لا توجد حركات مسجلة لهذا الحساب خلال الفترة المحددة."
                          : "No voucher transactions posted to this account between the selected From and To dates."}
                      </td>
                    </tr>
                  ) : (
                    transactions.map((tr) => {
                      const counterLabel =
                        (isAr && tr.counterAccountNameAr
                          ? tr.counterAccountNameAr
                          : tr.counterAccountName) ||
                        tr.lineDescription ||
                        tr.entryDescription ||
                        (isAr ? tr.vchTypeAr : tr.vchType);
                      const rb = formatDrCr(tr.runningBalance, currency, locale);

                      return (
                        <tr key={tr.id} className="hover:bg-slate-50/70">
                          <td className="whitespace-nowrap px-3 py-2 font-mono text-slate-700">
                            {formatVoucherDate(tr.entryDate)}
                          </td>
                          <td className="px-3 py-2">
                            <div className="flex items-baseline">
                              <span className="inline-block w-7 shrink-0 text-slate-500">
                                {tr.toBy}
                              </span>
                              <div className="min-w-0">
                                <div className="font-semibold text-slate-900">
                                  {counterLabel}
                                </div>
                                {(tr.lineDescription || tr.entryDescription || selectedAccount.isGroup) && (
                                  <div className="text-[11px] text-slate-500">
                                    {selectedAccount.isGroup
                                      ? `[${tr.accountCode} ${tr.accountName}] `
                                      : ""}
                                    {tr.lineDescription || tr.entryDescription}
                                    {tr.costCenter ? ` · ${tr.costCenter}` : ""}
                                  </div>
                                )}
                              </div>
                            </div>
                          </td>
                          <td className="whitespace-nowrap px-3 py-2 font-medium text-slate-800">
                            {isAr ? tr.vchTypeAr : tr.vchType}
                            {tr.status === "DRAFT" && (
                              <span className="ms-1 rounded bg-amber-100 px-1 py-0.5 text-[10px] font-bold text-amber-800">
                                DRAFT
                              </span>
                            )}
                          </td>
                          <td className="whitespace-nowrap px-3 py-2 text-end font-mono">
                            <Link
                              href={`/accounting/journal-entries/${tr.journalEntryId}/edit`}
                              className="inline-flex items-center gap-1 font-semibold text-slate-800 hover:text-[#2b58c8] hover:underline"
                              title={isAr ? "فتح القيد اليومي" : `Open Journal ${tr.entryNumber}`}
                            >
                              <span>{tr.vchNo}</span>
                              <ExternalLink className="h-2.5 w-2.5 text-slate-400 print:hidden" />
                            </Link>
                          </td>
                          <td className="whitespace-nowrap px-3 py-2 text-end font-mono font-semibold text-slate-900">
                            {tr.debit > 0 ? formatNum(tr.debit) : ""}
                          </td>
                          <td className="whitespace-nowrap px-3 py-2 text-end font-mono font-semibold text-slate-900">
                            {tr.credit > 0 ? formatNum(tr.credit) : ""}
                          </td>
                          <td className="whitespace-nowrap px-3 py-2 text-end font-mono text-slate-700 print:hidden">
                            {formatNum(tr.runningBalance)}{" "}
                            <span
                              className={`text-[10px] font-bold ${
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
                  {/* Period Sub-totals Row */}
                  <tr className="border-t border-slate-400 font-semibold text-slate-800">
                    <td colSpan={4} className="px-3 py-2" />
                    <td className="whitespace-nowrap px-3 py-2 text-end font-mono">
                      {formatNum(totalWithOpenDr)}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2 text-end font-mono">
                      {formatNum(totalWithOpenCr)}
                    </td>
                    <td className="px-3 py-2 print:hidden" />
                  </tr>

                  {/* Closing Balance Balancing Line (Just like Tally Screenshot) */}
                  {closingBalance !== 0 && (
                    <tr className="font-bold text-slate-900">
                      <td className="px-3 py-1.5" />
                      <td className="px-3 py-1.5">
                        <span className="inline-block w-7 font-normal text-slate-500">
                          {closingBalance > 0 ? "By" : "To"}
                        </span>
                        <span>
                          {isAr ? "الرصيد الختامي" : "Closing Balance"}
                        </span>
                      </td>
                      <td colSpan={2} />
                      <td className="whitespace-nowrap px-3 py-1.5 text-end font-mono">
                        {closeBalanceToDebit > 0
                          ? formatNum(closeBalanceToDebit)
                          : ""}
                      </td>
                      <td className="whitespace-nowrap px-3 py-1.5 text-end font-mono">
                        {closeBalanceToCredit > 0
                          ? formatNum(closeBalanceToCredit)
                          : ""}
                      </td>
                      <td className="px-3 py-1.5 text-end font-mono text-[#2b58c8] print:hidden">
                        {formatNum(closingBalance)} {closeBal.side}
                      </td>
                    </tr>
                  )}

                  {/* Double-underlined Balanced Totals Row */}
                  <tr className="border-y-2 border-slate-900 bg-slate-50/50 font-extrabold text-slate-900">
                    <td colSpan={4} className="px-3 py-2" />
                    <td className="whitespace-nowrap px-3 py-2 text-end font-mono">
                      {formatNum(balancedGrandTotal)}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2 text-end font-mono">
                      {formatNum(balancedGrandTotal)}
                    </td>
                    <td className="px-3 py-2 print:hidden" />
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

export default function AccountStatementPage() {
  return (
    <Suspense
      fallback={
        <div className="flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white p-12 text-sm text-slate-500">
          <Loader2 className="h-4 w-4 animate-spin" />
          <span>Loading Account Statement...</span>
        </div>
      }
    >
      <AccountStatementContent />
    </Suspense>
  );
}
