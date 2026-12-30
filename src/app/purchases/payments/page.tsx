"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Plus,
  Pencil,
  Trash2,
  X,
  Loader2,
  CheckCircle2,
  AlertCircle,
  LineChart,
  PieChart,
  SlidersHorizontal,
  Printer,
  BookOpen,
} from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";
import { useWorkspace } from "@/components/WorkspaceProvider";
import { formatCurrency } from "@/lib/format";
import { SearchableSelect } from "@/components/SearchableSelect";
import type { ChartAccountRecord } from "@/components/accounting/AccountFormModal";
import {
  isCashOrBankAccount,
  type TreasuryAccountLite,
} from "@/lib/account-helpers";
import {
  PaymentVoucherForm,
  type EditableSupplierPayment,
} from "@/components/purchases/PaymentVoucherForm";
import {
  SupplierPaymentReceiptModal,
  type ReceiptPaymentData,
} from "@/components/purchases/SupplierPaymentReceiptModal";

interface SupplierOption {
  id: string;
  name: string;
  nameAr: string | null;
  supplierCode?: string | null;
  phone?: string | null;
  vatNumber?: string | null;
  address?: string | null;
  city?: string | null;
}

interface TreasuryOption extends TreasuryAccountLite {
  currentBalance: string | number;
}

interface PaymentRecord {
  id: string;
  paymentNumber: string;
  supplierId: string;
  supplier: SupplierOption;
  purchaseInvoiceId: string | null;
  purchaseInvoice: { id: string; invoiceNumber: string; total: string | number } | null;
  status: string;
  paymentMethod: string;
  paymentDate: string;
  amount: string | number;
  referenceNo: string | null;
  notes: string | null;
  treasuryAccountId?: string | null;
  journalEntry?: { id: string; entryNumber: string; status: string } | null;
}

interface LedgerPaymentEntry {
  id: string;
  entryNumber: string;
  entryDate: string;
  referenceNo: string | null;
  description: string | null;
  notes: string | null;
  status: string;
  totalDebit: string | number;
  lines: Array<{
    id: string;
    debit: string | number;
    credit: string | number;
    account: { id: string; code: string; name: string; nameAr: string | null };
  }>;
}

interface UnifiedPaymentRow {
  rowKey: string;
  kind: "SUPPLIER" | "LEDGER";
  number: string;
  payeeName: string;
  accountId: string | null;
  invoiceNumber: string | null;
  methodCode: string;
  methodLabel: string;
  date: string;
  amount: number;
  status: string;
  journalEntryId: string | null;
  journalEntryNumber: string | null;
  rawSupplierPayment?: PaymentRecord;
  rawLedgerEntry?: LedgerPaymentEntry;
}

const METHODS = [
  { value: "BANK_TRANSFER", en: "Bank", ar: "بنك" },
  { value: "CASH", en: "Cash", ar: "نقدي" },
  { value: "CARD", en: "Card", ar: "بطاقة" },
  { value: "CHEQUE", en: "Cheque", ar: "شيك" },
];

function extractMethodFromNotes(notes: string | null): string {
  if (!notes) return "BANK_TRANSFER";
  if (/Method:\s*CASH/i.test(notes)) return "CASH";
  if (/Method:\s*CARD/i.test(notes)) return "CARD";
  if (/Method:\s*CHEQUE/i.test(notes)) return "CHEQUE";
  return "BANK_TRANSFER";
}

function formatMethodLabel(code: string, isAr: boolean): string {
  const m = METHODS.find((item) => item.value === code);
  if (m) return isAr ? m.ar : m.en;
  return code;
}

export default function SuppliersPaymentsPage() {
  const { t, locale } = useLanguage();
  const { workspace } = useWorkspace();
  const isAr = locale === "ar";
  const currency = workspace.defaultCurrency || "SAR";

  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [ledgerPayments, setLedgerPayments] = useState<LedgerPaymentEntry[]>([]);
  const [treasuries, setTreasuries] = useState<TreasuryOption[]>([]);
  const [accounts, setAccounts] = useState<ChartAccountRecord[]>([]);
  const [supplierLedgerLinks, setSupplierLedgerLinks] = useState<
    Record<string, string>
  >({});

  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState<string | null>(null);
  const [showStats, setShowStats] = useState(false);
  const [showAdvanced, setShowAdvanced] = useState(false);

  // Filters draft & applied
  const [draftInvoiceNo, setDraftInvoiceNo] = useState("");
  const [draftPaymentNo, setDraftPaymentNo] = useState("");
  const [draftAccountId, setDraftAccountId] = useState("");
  const [draftMethod, setDraftMethod] = useState("");
  const [draftStatus, setDraftStatus] = useState("");
  const [draftDateFrom, setDraftDateFrom] = useState("");
  const [draftDateTo, setDraftDateTo] = useState("");

  const [applied, setApplied] = useState({
    invoiceNo: "",
    paymentNo: "",
    accountId: "",
    method: "",
    status: "",
    dateFrom: "",
    dateTo: "",
  });

  const [editingPayment, setEditingPayment] =
    useState<EditableSupplierPayment | null>(null);
  const [viewingPayment, setViewingPayment] =
    useState<ReceiptPaymentData | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [payRes, coaRes] = await Promise.all([
        fetch("/api/purchases/payments", { cache: "no-store" }),
        fetch("/api/accounting/chart-of-accounts", { cache: "no-store" }),
      ]);
      const data = await payRes.json().catch(() => ({}));
      const coaData = await coaRes.json().catch(() => ({}));
      setPayments(Array.isArray(data.payments) ? data.payments : []);
      setLedgerPayments(
        Array.isArray(data.ledgerPayments) ? data.ledgerPayments : []
      );
      setTreasuries(
        Array.isArray(data.treasuryAccounts) ? data.treasuryAccounts : []
      );
      if (coaRes.ok && Array.isArray(coaData.accounts)) {
        setAccounts(coaData.accounts);
      }
      if (coaRes.ok && coaData.supplierLedgerLinks) {
        setSupplierLedgerLinks(coaData.supplierLedgerLinks);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const activePostingLedgers = useMemo(
    () => accounts.filter((a) => a.isActive && !a.isGroup),
    [accounts]
  );

  const accountByCode = useMemo(
    () => new Map(accounts.map((a) => [a.code, a])),
    [accounts]
  );

  const treasuryLinkedChartIds = useMemo(
    () =>
      new Set(
        treasuries
          .map((tr) => tr.chartAccountId)
          .filter((id): id is string => Boolean(id))
      ),
    [treasuries]
  );

  const selectableAccounts = useMemo(
    () =>
      activePostingLedgers.filter(
        (acc) =>
          !isCashOrBankAccount(acc, treasuryLinkedChartIds, accountByCode)
      ),
    [activePostingLedgers, treasuryLinkedChartIds, accountByCode]
  );

  const unifiedRows = useMemo<UnifiedPaymentRow[]>(() => {
    const supplierRows: UnifiedPaymentRow[] = payments.map((p) => ({
      rowKey: `sp:${p.id}`,
      kind: "SUPPLIER",
      number: p.paymentNumber,
      payeeName: isAr && p.supplier.nameAr ? p.supplier.nameAr : p.supplier.name,
      accountId: supplierLedgerLinks[p.supplierId] ?? null,
      invoiceNumber: p.purchaseInvoice?.invoiceNumber ?? null,
      methodCode: p.paymentMethod,
      methodLabel: formatMethodLabel(p.paymentMethod, isAr),
      date: p.paymentDate.slice(0, 10),
      amount: Number(p.amount),
      status: p.status,
      journalEntryId: p.journalEntry?.id ?? null,
      journalEntryNumber: p.journalEntry?.entryNumber ?? null,
      rawSupplierPayment: p,
    }));

    const ledgerRows: UnifiedPaymentRow[] = ledgerPayments.map((je) => {
      const debitLine = je.lines.find((l) => Number(l.debit) > 0) ?? je.lines[0];
      const acc = debitLine?.account;
      const mCode = extractMethodFromNotes(je.notes);
      return {
        rowKey: `je:${je.id}`,
        kind: "LEDGER",
        number: je.entryNumber,
        payeeName: acc
          ? `${acc.code} — ${isAr && acc.nameAr ? acc.nameAr : acc.name}`
          : je.description || je.entryNumber,
        accountId: acc?.id ?? null,
        invoiceNumber: je.referenceNo ?? null,
        methodCode: mCode,
        methodLabel: formatMethodLabel(mCode, isAr),
        date: je.entryDate.slice(0, 10),
        amount: Number(je.totalDebit),
        status: je.status === "POSTED" ? "COMPLETED" : je.status,
        journalEntryId: je.id,
        journalEntryNumber: je.entryNumber,
        rawLedgerEntry: je,
      };
    });

    return [...supplierRows, ...ledgerRows].sort((a, b) =>
      b.date.localeCompare(a.date)
    );
  }, [payments, ledgerPayments, supplierLedgerLinks, isAr]);

  const filtered = useMemo(() => {
    const invQ = applied.invoiceNo.trim().toLowerCase();
    const payQ = applied.paymentNo.trim().toLowerCase();
    return unifiedRows.filter((row) => {
      if (invQ && !(row.invoiceNumber?.toLowerCase().includes(invQ) ?? false)) {
        return false;
      }
      if (payQ && !row.number.toLowerCase().includes(payQ)) return false;
      if (applied.accountId && row.accountId !== applied.accountId) return false;
      if (applied.method && row.methodCode !== applied.method) return false;
      if (applied.status && row.status !== applied.status) return false;
      if (applied.dateFrom && row.date < applied.dateFrom) return false;
      if (applied.dateTo && row.date > applied.dateTo) return false;
      return true;
    });
  }, [unifiedRows, applied]);

  const handleSearch = () =>
    setApplied({
      invoiceNo: draftInvoiceNo,
      paymentNo: draftPaymentNo,
      accountId: draftAccountId,
      method: draftMethod,
      status: draftStatus,
      dateFrom: draftDateFrom,
      dateTo: draftDateTo,
    });

  const handleReset = () => {
    setDraftInvoiceNo("");
    setDraftPaymentNo("");
    setDraftAccountId("");
    setDraftMethod("");
    setDraftStatus("");
    setDraftDateFrom("");
    setDraftDateTo("");
    setApplied({
      invoiceNo: "",
      paymentNo: "",
      accountId: "",
      method: "",
      status: "",
      dateFrom: "",
      dateTo: "",
    });
  };

  const handleDelete = async (row: UnifiedPaymentRow) => {
    if (!window.confirm(isAr ? "هل تريد حذف هذه الدفعة؟" : "Delete this payment?")) {
      return;
    }
    if (row.kind === "SUPPLIER" && row.rawSupplierPayment) {
      await fetch(`/api/purchases/payments/${row.rawSupplierPayment.id}`, {
        method: "DELETE",
      });
    } else if (row.kind === "LEDGER" && row.rawLedgerEntry) {
      await fetch(`/api/accounting/journal-entries/${row.rawLedgerEntry.id}`, {
        method: "DELETE",
      });
    }
    await loadData();
  };

  const totalPaid = filtered.reduce((sum, p) => sum + Number(p.amount), 0);

  return (
    <div>
      <div className={viewingPayment ? "no-print space-y-4" : "space-y-4"}>
        {/* Top Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-lg font-bold text-slate-900">
            {isAr ? "المدفوعات" : "Payments"}
          </h1>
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

            <Link
              href="/purchases/reports"
              className="inline-flex items-center gap-2 rounded-xs border border-slate-200 bg-[#e9edf3] px-4 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-200"
            >
              <PieChart className="h-4 w-4" />
              <span>{isAr ? "التقارير" : "Reports"}</span>
            </Link>

            <Link
              href="/purchases/payments/new"
              className="inline-flex items-center gap-1.5 rounded-xs bg-[#5cb071] px-4 py-2 text-sm font-semibold text-white hover:bg-[#4ea063]"
            >
              <Plus className="h-4 w-4" strokeWidth={2.5} />
              <span>{isAr ? "إضافة دفعة" : "Add Payment"}</span>
            </Link>
          </div>
        </div>

        {showStats && (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded-xs border border-slate-200 bg-white px-4 py-3 shadow-2xs">
              <p className="text-xs font-semibold uppercase text-slate-500">
                {isAr ? "عدد الدفعات" : "Payments Count"}
              </p>
              <p className="mt-1 text-xl font-bold text-slate-900">
                {filtered.length}
              </p>
            </div>
            <div className="rounded-xs border border-slate-200 bg-white px-4 py-3 shadow-2xs">
              <p className="text-xs font-semibold uppercase text-slate-500">
                {isAr ? "إجمالي المدفوع" : "Total Paid"}
              </p>
              <p className="mt-1 text-xl font-bold text-emerald-700">
                {formatCurrency(totalPaid, currency, locale)}
              </p>
            </div>
            <div className="rounded-xs border border-slate-200 bg-white px-4 py-3 shadow-2xs">
              <p className="text-xs font-semibold uppercase text-slate-500">
                {isAr ? "المكتملة" : "Completed"}
              </p>
              <p className="mt-1 text-xl font-bold text-sky-700">
                {filtered.filter((p) => p.status === "COMPLETED").length}
              </p>
            </div>
          </div>
        )}

        {notice && (
          <div className="inline-flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-800">
            <CheckCircle2 className="h-4 w-4" />
            {notice}
          </div>
        )}

        {/* Search Card */}
        <div className="overflow-hidden rounded-xs border border-slate-200 bg-white shadow-2xs">
          <div className="border-b border-slate-100 bg-slate-50/70 px-5 py-3">
            <h2 className="text-sm font-bold text-slate-900">
              {isAr ? "بحث" : "Search"}
            </h2>
          </div>
          <div className="space-y-4 p-5">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700">
                  {isAr ? "رقم فاتورة المشتريات / المرجع" : "Purchase Invoice / Ref"}
                </label>
                <input
                  type="text"
                  value={draftInvoiceNo}
                  onChange={(e) => setDraftInvoiceNo(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && handleSearch()}
                  className="w-full rounded-xs border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700">
                  {isAr ? "رقم الدفعة" : "Payment No."}
                </label>
                <input
                  type="text"
                  value={draftPaymentNo}
                  onChange={(e) => setDraftPaymentNo(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && handleSearch()}
                  className="w-full rounded-xs border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700">
                  {isAr ? "الحساب" : "Account"}
                </label>
                <SearchableSelect
                  value={draftAccountId}
                  onChange={(val) => setDraftAccountId(val)}
                  placeholder={isAr ? "أي حساب" : "Any Account"}
                  options={selectableAccounts.map((acc) => ({
                    value: acc.id,
                    label: `${acc.code} — ${isAr && acc.nameAr ? acc.nameAr : acc.name}`,
                    keywords: `${acc.code} ${acc.name} ${acc.nameAr ?? ""}`,
                  }))}
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700">
                  {isAr ? "طريقة الدفع" : "Payment Method"}
                </label>
                <select
                  value={draftMethod}
                  onChange={(e) => setDraftMethod(e.target.value)}
                  className="w-full rounded-xs border border-slate-200 bg-white px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                >
                  <option value="">
                    {isAr ? "[أي طريقة دفع]" : "[Any Payment Method]"}
                  </option>
                  {METHODS.map((m) => (
                    <option key={m.value} value={m.value}>
                      {isAr ? m.ar : m.en}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {showAdvanced && (
              <div className="grid grid-cols-1 gap-4 border-t border-slate-100 pt-4 sm:grid-cols-3">
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-700">
                    {isAr ? "الحالة" : "Status"}
                  </label>
                  <select
                    value={draftStatus}
                    onChange={(e) => setDraftStatus(e.target.value)}
                    className="w-full rounded-xs border border-slate-200 bg-white px-3 py-2 text-sm"
                  >
                    <option value="">{t.common.all}</option>
                    <option value="COMPLETED">Completed</option>
                    <option value="PENDING">Pending</option>
                    <option value="FAILED">Failed</option>
                    <option value="REVERSED">Reversed</option>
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

        {/* Results Header */}
        <div className="rounded-xs border border-slate-200 bg-white px-5 py-3 shadow-2xs">
          <span className="text-sm font-medium text-slate-500">
            {isAr ? "النتائج" : "Results"}
          </span>
        </div>

        {loading ? (
          <div className="flex items-center justify-center gap-2 rounded-xs border border-slate-200 bg-white p-10 text-sm text-slate-500">
            <Loader2 className="h-4 w-4 animate-spin" />
            {t.common.loading}
          </div>
        ) : filtered.length === 0 ? (
          <div className="flex items-center gap-2.5 rounded-xs border border-[#e3b366] bg-[#fdf2df] px-5 py-4 text-sm text-[#75501a]">
            <AlertCircle className="h-5 w-5 shrink-0 text-[#c99028]" />
            <p>
              {isAr ? "لا توجد نتائج لبحثك، " : "No result for your filter, "}
              <button
                type="button"
                onClick={handleReset}
                className="font-semibold underline hover:text-[#52360e]"
              >
                {isAr ? "اضغط هنا" : "click here"}
              </button>
              {isAr ? " لمسح الفلاتر" : " to clear Filters"}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto rounded-xs border border-slate-200 bg-white shadow-2xs">
            <table className="w-full min-w-[740px] border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase text-slate-600">
                  <th className="px-4 py-3 text-start">
                    {isAr ? "رقم الدفعة" : "Payment #"}
                  </th>
                  <th className="px-4 py-3 text-start">
                    {isAr ? "الحساب / المستفيد" : "Account / Payee"}
                  </th>
                  <th className="px-4 py-3 text-start">
                    {isAr ? "الفاتورة / المرجع" : "Invoice / Ref"}
                  </th>
                  <th className="px-4 py-3 text-start">
                    {isAr ? "الطريقة" : "Method"}
                  </th>
                  <th className="px-4 py-3 text-start">
                    {isAr ? "التاريخ" : "Date"}
                  </th>
                  <th className="px-4 py-3 text-end">
                    {isAr ? "المبلغ" : "Amount"}
                  </th>
                  <th className="px-4 py-3 text-center">
                    {isAr ? "الحالة" : "Status"}
                  </th>
                  <th className="px-4 py-3 text-end">{t.common.actions}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((row) => (
                  <tr key={row.rowKey} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-mono text-xs font-bold">
                      <div>{row.number}</div>
                      {row.journalEntryId &&
                        row.journalEntryNumber &&
                        row.journalEntryNumber !== row.number && (
                          <Link
                            href={`/accounting/journal-entries/${row.journalEntryId}/edit`}
                            title={
                              isAr
                                ? "عرض القيد المحاسبي"
                                : "View Journal Entry in Accounting"
                            }
                            className="mt-1 inline-block rounded bg-indigo-50 px-1.5 py-0.5 text-[10px] font-semibold text-indigo-700 hover:bg-indigo-100"
                          >
                            {row.journalEntryNumber}
                          </Link>
                        )}
                    </td>
                    <td className="px-4 py-3 font-medium">
                      <div className="flex items-center gap-2">
                        <span>{row.payeeName}</span>
                        {row.accountId && (
                          <Link
                            href={`/accounting/ledger?accountId=${row.accountId}`}
                            title={
                              isAr ? "عرض كشف الحساب" : "View Account Statement"
                            }
                            className="text-[#2b58c8] hover:text-blue-800"
                          >
                            <BookOpen className="h-3.5 w-3.5" />
                          </Link>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-600">
                      {row.invoiceNumber ?? "—"}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      {row.methodLabel}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      {row.date}
                    </td>
                    <td className="px-4 py-3 text-end font-bold text-emerald-700">
                      {formatCurrency(row.amount, currency, locale)}
                    </td>
                    <td className="px-4 py-3 text-center">
                      <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
                        {row.status}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-1.5">
                        {row.kind === "SUPPLIER" && row.rawSupplierPayment && (
                          <>
                            <button
                              type="button"
                              onClick={() =>
                                setViewingPayment(row.rawSupplierPayment!)
                              }
                              title={
                                isAr
                                  ? "طباعة إيصال الصرف"
                                  : "View / Print Payment Receipt"
                              }
                              className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50"
                            >
                              <Printer className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setEditingPayment(row.rawSupplierPayment!)
                              }
                              className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50"
                            >
                              <Pencil className="h-4 w-4" />
                            </button>
                          </>
                        )}
                        {row.kind === "LEDGER" && row.journalEntryId && (
                          <Link
                            href={`/accounting/journal-entries/${row.journalEntryId}/edit`}
                            title={isAr ? "تعديل السند" : "View / Edit Voucher"}
                            className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50"
                          >
                            <Pencil className="h-4 w-4" />
                          </Link>
                        )}
                        <button
                          type="button"
                          onClick={() => void handleDelete(row)}
                          className="rounded-lg border border-rose-200 bg-rose-50 p-1.5 text-rose-600 hover:bg-rose-100"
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

        {/* Inline Edit Modal reuses PaymentVoucherForm cleanly */}
        {editingPayment && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
            <div className="max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-2xl bg-slate-50 p-5 shadow-2xl">
              <div className="mb-3 flex items-center justify-between">
                <h3 className="text-lg font-bold text-slate-900">
                  {isAr
                    ? `تعديل سند الصرف ${editingPayment.paymentNumber}`
                    : `Edit Payment ${editingPayment.paymentNumber}`}
                </h3>
                <button
                  type="button"
                  onClick={() => setEditingPayment(null)}
                  className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-200"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              <PaymentVoucherForm
                editingPayment={editingPayment}
                onCancel={() => setEditingPayment(null)}
                onSaved={async () => {
                  setEditingPayment(null);
                  await loadData();
                  setNotice(isAr ? "تم تحديث الدفعة." : "Payment updated.");
                  setTimeout(() => setNotice(null), 3000);
                }}
              />
            </div>
          </div>
        )}
      </div>

      <SupplierPaymentReceiptModal
        payment={viewingPayment}
        treasuries={treasuries}
        onClose={() => setViewingPayment(null)}
      />
    </div>
  );
}
