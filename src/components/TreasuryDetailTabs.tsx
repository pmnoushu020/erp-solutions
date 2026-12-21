"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  BanknoteArrowDown,
  BanknoteArrowUp,
  BookOpen,
  Calendar,
  Download,
  Eye,
  FileText,
  Filter,
  Paperclip,
  RotateCcw,
  Search,
  Settings2,
  TrendingDown,
  TrendingUp,
  Wallet,
  X,
} from "lucide-react";
import { formatCurrency, type Locale } from "@/lib/format";

export interface AttachmentMeta {
  name?: string;
  size?: number;
  type?: string;
  dataUrl?: string;
}

export interface TreasuryAccountView {
  id: string;
  accountCode: string;
  type: "TREASURY" | "BANK_ACCOUNT";
  name: string;
  nameAr: string | null;
  bankName: string | null;
  accountNumber: string | null;
  iban: string | null;
  swiftCode: string | null;
  currency: string;
  openingBalance: string | number;
  currentBalance: string | number;
  isDefault: boolean;
  isActive: boolean;
  allowOverdraft: boolean;
  viewPermission: string;
  depositPermission: string;
  withdrawPermission: string;
  chartAccountId: string | null;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface TreasuryTxRecord {
  id: string;
  incomeNumber?: string;
  expenseNumber?: string;
  category: string | null;
  payer?: string | null;
  vendor?: string | null;
  description: string;
  amount?: string | number;
  taxType?: string;
  taxRate?: string | number;
  taxAmount?: string | number;
  total: string | number;
  currency: string;
  incomeDate?: string;
  expenseDate?: string;
  paymentMethod?: string;
  referenceNo?: string | null;
  notes?: string | null;
  attachments?: unknown;
  status: string;
  createdAt: string;
}

export interface TreasuryTransferItem {
  id: string;
  number: string;
  direction: "IN" | "OUT";
  counterparty: string;
  counterpartyId?: string | null;
  date: string;
  createdAt?: string;
  amount: number;
  currency: string;
  status?: string;
  paymentMethod?: string;
  referenceNo?: string | null;
  notes: string;
  attachments?: unknown;
}

export interface TreasuryJournalLineItem {
  id: string;
  journalEntryId: string;
  entryNumber: string;
  entryDate: string;
  currency: string;
  referenceNo: string | null;
  sourceType: string;
  description: string;
  status: string;
  debit: number;
  credit: number;
  notes: string | null;
}

type SystemTxKind =
  | "INCOME"
  | "EXPENSE"
  | "TRANSFER_IN"
  | "TRANSFER_OUT"
  | "JOURNAL";

interface NormalizedLedgerRow {
  uid: string;
  id: string;
  kind: SystemTxKind;
  number: string;
  date: string;
  createdAt: string;
  category: string;
  party: string;
  paymentMethod: string;
  description: string;
  baseAmount: number;
  taxType: string;
  taxRate: number;
  taxAmount: number;
  credit: number;
  debit: number;
  total: number;
  runningBalance: number | null;
  currency: string;
  status: string;
  referenceNo: string | null;
  notes: string | null;
  attachments: AttachmentMeta[];
  sourceHref: string;
}

function parseAttachments(raw: unknown): AttachmentMeta[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter(
    (item): item is AttachmentMeta => Boolean(item && typeof item === "object")
  );
}

function formatDateTime(iso: string) {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso.slice(0, 10);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(
    d.getDate()
  )} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function paymentMethodLabel(method: string | undefined, isAr: boolean) {
  switch (method) {
    case "CASH":
      return isAr ? "نقدي" : "Cash";
    case "CARD":
      return isAr ? "بطاقة" : "Card";
    case "CHEQUE":
      return isAr ? "شيك" : "Cheque";
    case "BANK_TRANSFER":
      return isAr ? "تحويل بنكي" : "Bank Transfer";
    default:
      return method || "—";
  }
}

function downloadCsv(filename: string, headers: string[], rows: string[][]) {
  const esc = (val: string) => `"${String(val ?? "").replace(/"/g, '""')}"`;
  const csv = [headers.map(esc).join(","), ...rows.map((r) => r.map(esc).join(","))].join(
    "\n"
  );
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function AttachmentViewer({
  attachments,
  isAr,
}: {
  attachments: AttachmentMeta[];
  isAr: boolean;
}) {
  if (attachments.length === 0) {
    return (
      <p className="text-xs text-slate-400">
        {isAr ? "لا توجد مرفقات" : "No attachments"}
      </p>
    );
  }
  return (
    <div className="space-y-2">
      {attachments.map((att, idx) => (
        <div
          key={`${att.name ?? "file"}-${idx}`}
          className="flex items-center justify-between gap-3 rounded-xs border border-slate-200 bg-slate-50 px-3 py-2 text-xs"
        >
          <div className="flex min-w-0 items-center gap-2">
            <Paperclip className="h-3.5 w-3.5 shrink-0 text-slate-400" />
            <span className="truncate font-medium text-slate-700">
              {att.name || `Attachment ${idx + 1}`}
            </span>
            {att.size ? (
              <span className="shrink-0 text-slate-400">
                ({Math.max(1, Math.round(att.size / 1024))} KB)
              </span>
            ) : null}
          </div>
          {att.dataUrl ? (
            <a
              href={att.dataUrl}
              download={att.name || `attachment-${idx + 1}`}
              className="inline-flex shrink-0 items-center gap-1 font-semibold text-[#2b58c8] hover:underline"
            >
              <Download className="h-3.5 w-3.5" />
              <span>{isAr ? "تنزيل" : "Download"}</span>
            </a>
          ) : null}
        </div>
      ))}
    </div>
  );
}

/* ========================================================================== */
/* 1. SYSTEM TRANSACTIONS TAB                                                 */
/* ========================================================================== */

export function SystemTransactionsTab({
  account,
  incomes,
  expenses,
  journalLines,
  isAr,
  locale,
  curr,
  onOpenQuickTx,
}: {
  account: TreasuryAccountView;
  incomes: TreasuryTxRecord[];
  expenses: TreasuryTxRecord[];
  journalLines: TreasuryJournalLineItem[];
  isAr: boolean;
  locale: Locale;
  curr: string;
  onOpenQuickTx: (kind: "INCOME" | "EXPENSE") => void;
}) {
  const [search, setSearch] = useState("");
  const [kindFilter, setKindFilter] = useState<string>("ALL");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [includeJournals, setIncludeJournals] = useState(true);
  const [selectedRow, setSelectedRow] = useState<NormalizedLedgerRow | null>(
    null
  );

  const cashRowsDesc = useMemo(() => {
    const raw: Omit<NormalizedLedgerRow, "runningBalance">[] = [
      ...incomes.map((i) => {
        const isTransfer =
          i.category === "Transfer In" ||
          Boolean(i.incomeNumber?.startsWith("TRF-"));
        const total = Number(i.total);
        const affectsBalance = i.status === "RECEIVED";
        return {
          uid: `inc-${i.id}`,
          id: i.id,
          kind: (isTransfer ? "TRANSFER_IN" : "INCOME") as SystemTxKind,
          number: i.incomeNumber ?? "",
          date: i.incomeDate ?? i.createdAt,
          createdAt: i.createdAt,
          category: i.category || (isAr ? "إيراد" : "General Income"),
          party: i.payer || "—",
          paymentMethod: i.paymentMethod || "BANK_TRANSFER",
          description: i.description,
          baseAmount: Number(i.amount ?? total),
          taxType: i.taxType || "EXCLUSIVE",
          taxRate: Number(i.taxRate ?? 0),
          taxAmount: Number(i.taxAmount ?? 0),
          credit: affectsBalance ? total : 0,
          debit: 0,
          total,
          currency: i.currency || curr,
          status: i.status,
          referenceNo: i.referenceNo ?? null,
          notes: i.notes ?? null,
          attachments: parseAttachments(i.attachments),
          sourceHref: "/finance/incomes",
        };
      }),
      ...expenses.map((e) => {
        const isTransfer =
          e.category === "Transfer Out" ||
          Boolean(e.expenseNumber?.startsWith("TRF-"));
        const total = Number(e.total);
        const affectsBalance = e.status === "PAID";
        return {
          uid: `exp-${e.id}`,
          id: e.id,
          kind: (isTransfer ? "TRANSFER_OUT" : "EXPENSE") as SystemTxKind,
          number: e.expenseNumber ?? "",
          date: e.expenseDate ?? e.createdAt,
          createdAt: e.createdAt,
          category: e.category || (isAr ? "مصروف" : "General Expense"),
          party: e.vendor || "—",
          paymentMethod: e.paymentMethod || "BANK_TRANSFER",
          description: e.description,
          baseAmount: Number(e.amount ?? total),
          taxType: e.taxType || "EXCLUSIVE",
          taxRate: Number(e.taxRate ?? 0),
          taxAmount: Number(e.taxAmount ?? 0),
          credit: 0,
          debit: affectsBalance ? total : 0,
          total,
          currency: e.currency || curr,
          status: e.status,
          referenceNo: e.referenceNo ?? null,
          notes: e.notes ?? null,
          attachments: parseAttachments(e.attachments),
          sourceHref: "/finance/expenses",
        };
      }),
    ];

    // Sort ascending chronologically to calculate running balance accurately
    raw.sort((a, b) => {
      const diff = new Date(a.date).getTime() - new Date(b.date).getTime();
      if (diff !== 0) return diff;
      return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
    });

    let running = Number(account.openingBalance) || 0;
    const withBalance: NormalizedLedgerRow[] = raw.map((row) => {
      running = Number((running + row.credit - row.debit).toFixed(2));
      return { ...row, runningBalance: running };
    });

    return withBalance.reverse();
  }, [account.openingBalance, incomes, expenses, curr, isAr]);

  const journalRowsDesc = useMemo<NormalizedLedgerRow[]>(
    () =>
      journalLines.map((jl) => ({
        uid: `jrn-${jl.id}`,
        id: jl.journalEntryId,
        kind: "JOURNAL",
        number: jl.entryNumber,
        date: jl.entryDate,
        createdAt: jl.entryDate,
        category: jl.sourceType || "JOURNAL",
        party: "—",
        paymentMethod: "JOURNAL",
        description: jl.description || jl.entryNumber,
        baseAmount: Math.max(jl.debit, jl.credit),
        taxType: "NO_TAX",
        taxRate: 0,
        taxAmount: 0,
        credit: jl.debit,
        debit: jl.credit,
        total: Math.max(jl.debit, jl.credit),
        runningBalance: null,
        currency: jl.currency || curr,
        status: jl.status,
        referenceNo: jl.referenceNo,
        notes: jl.notes,
        attachments: [],
        sourceHref: "/accounting/journal-entries",
      })),
    [journalLines, curr]
  );

  const combinedRows = useMemo(() => {
    const all =
      includeJournals && journalRowsDesc.length > 0
        ? [...cashRowsDesc, ...journalRowsDesc].sort(
            (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
          )
        : cashRowsDesc;

    const q = search.trim().toLowerCase();
    return all.filter((row) => {
      if (kindFilter !== "ALL" && row.kind !== kindFilter) return false;
      const dStr = row.date.slice(0, 10);
      if (dateFrom && dStr < dateFrom) return false;
      if (dateTo && dStr > dateTo) return false;
      if (q) {
        const hay = [
          row.number,
          row.description,
          row.category,
          row.party,
          row.referenceNo ?? "",
          row.notes ?? "",
        ]
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [cashRowsDesc, journalRowsDesc, includeJournals, search, kindFilter, dateFrom, dateTo]);

  const totals = useMemo(() => {
    const totalCredits = cashRowsDesc.reduce((s, r) => s + r.credit, 0);
    const totalDebits = cashRowsDesc.reduce((s, r) => s + r.debit, 0);
    return {
      totalCredits,
      totalDebits,
      net: totalCredits - totalDebits,
      count: combinedRows.length,
    };
  }, [cashRowsDesc, combinedRows.length]);

  const kindBadge = (kind: SystemTxKind) => {
    switch (kind) {
      case "INCOME":
        return (
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
            <ArrowDownLeft className="h-3 w-3" />
            {isAr ? "إيراد" : "Income"}
          </span>
        );
      case "EXPENSE":
        return (
          <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2 py-0.5 text-[11px] font-semibold text-rose-700">
            <ArrowUpRight className="h-3 w-3" />
            {isAr ? "مصروف" : "Expense"}
          </span>
        );
      case "TRANSFER_IN":
        return (
          <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2 py-0.5 text-[11px] font-semibold text-blue-700">
            <ArrowLeftRight className="h-3 w-3" />
            {isAr ? "تحويل وارد" : "Transfer In"}
          </span>
        );
      case "TRANSFER_OUT":
        return (
          <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-700">
            <ArrowLeftRight className="h-3 w-3" />
            {isAr ? "تحويل صادر" : "Transfer Out"}
          </span>
        );
      case "JOURNAL":
        return (
          <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
            <BookOpen className="h-3 w-3" />
            {isAr ? "قيد يومية" : "Journal"}
          </span>
        );
    }
  };

  return (
    <div className="space-y-4">
      {/* Summary Strip */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-xs border border-slate-200 bg-[#f8fafc] p-3.5">
          <p className="text-[11px] font-medium text-slate-500">
            {isAr ? "الرصيد الافتتاحي" : "Opening Balance"}
          </p>
          <p className="mt-1 text-base font-bold text-slate-900">
            {formatCurrency(account.openingBalance, curr, locale)}
          </p>
        </div>
        <div className="rounded-xs border border-emerald-200/80 bg-emerald-50/40 p-3.5">
          <p className="text-[11px] font-medium text-emerald-700">
            {isAr ? "إجمالي الإيداعات (+)" : "Total Credits (+)"}
          </p>
          <p className="mt-1 text-base font-bold text-emerald-700">
            {formatCurrency(totals.totalCredits, curr, locale)}
          </p>
        </div>
        <div className="rounded-xs border border-rose-200/80 bg-rose-50/40 p-3.5">
          <p className="text-[11px] font-medium text-rose-700">
            {isAr ? "إجمالي المسحوبات (-)" : "Total Debits (-)"}
          </p>
          <p className="mt-1 text-base font-bold text-rose-700">
            {formatCurrency(totals.totalDebits, curr, locale)}
          </p>
        </div>
        <div className="rounded-xs border border-blue-200/80 bg-blue-50/40 p-3.5">
          <p className="text-[11px] font-medium text-[#2b58c8]">
            {isAr ? "الرصيد الحالي" : "Current Balance"} ({totals.count})
          </p>
          <p className="mt-1 text-base font-bold text-slate-900">
            {formatCurrency(account.currentBalance, curr, locale)}
          </p>
        </div>
      </div>

      {/* Filters & Quick Actions */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xs border border-slate-200 bg-[#f8fafc] p-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute start-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={
                isAr ? "بحث بالرقم، الوصف، الطرف..." : "Search ref, desc, party..."
              }
              className="w-52 rounded-xs border border-slate-300 bg-white py-1.5 pe-3 ps-8 text-xs text-slate-800 outline-none focus:border-[#2b58c8]"
            />
          </div>

          <select
            value={kindFilter}
            onChange={(e) => setKindFilter(e.target.value)}
            className="rounded-xs border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-700 outline-none focus:border-[#2b58c8]"
          >
            <option value="ALL">{isAr ? "كل المعاملات" : "All Types"}</option>
            <option value="INCOME">{isAr ? "إيرادات" : "Income"}</option>
            <option value="EXPENSE">{isAr ? "مصروفات" : "Expense"}</option>
            <option value="TRANSFER_IN">{isAr ? "تحويل وارد" : "Transfer In"}</option>
            <option value="TRANSFER_OUT">{isAr ? "تحويل صادر" : "Transfer Out"}</option>
            {journalLines.length > 0 && (
              <option value="JOURNAL">{isAr ? "قيود الأستاذ" : "Ledger Journals"}</option>
            )}
          </select>

          <input
            type="date"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
            className="rounded-xs border border-slate-300 bg-white px-2 py-1.5 text-xs text-slate-700"
            title={isAr ? "من تاريخ" : "From date"}
          />
          <input
            type="date"
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
            className="rounded-xs border border-slate-300 bg-white px-2 py-1.5 text-xs text-slate-700"
            title={isAr ? "إلى تاريخ" : "To date"}
          />

          {journalLines.length > 0 && (
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xs border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700">
              <input
                type="checkbox"
                checked={includeJournals}
                onChange={(e) => setIncludeJournals(e.target.checked)}
                className="h-3.5 w-3.5 rounded border-slate-300 text-[#2b58c8]"
              />
              <span>{isAr ? "عرض قيود الأستاذ" : "Show Ledger Journals"}</span>
            </label>
          )}

          {(search || kindFilter !== "ALL" || dateFrom || dateTo) && (
            <button
              type="button"
              onClick={() => {
                setSearch("");
                setKindFilter("ALL");
                setDateFrom("");
                setDateTo("");
              }}
              className="inline-flex items-center gap-1 rounded-xs border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100"
            >
              <RotateCcw className="h-3 w-3" />
              <span>{isAr ? "مسح" : "Clear"}</span>
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onOpenQuickTx("INCOME")}
            className="inline-flex items-center gap-1 rounded-xs border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
          >
            <BanknoteArrowUp className="h-3.5 w-3.5" />
            <span>{isAr ? "+ إيراد" : "+ Income"}</span>
          </button>
          <button
            type="button"
            onClick={() => onOpenQuickTx("EXPENSE")}
            className="inline-flex items-center gap-1 rounded-xs border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100"
          >
            <BanknoteArrowDown className="h-3.5 w-3.5" />
            <span>{isAr ? "+ مصروف" : "+ Expense"}</span>
          </button>
          <button
            type="button"
            onClick={() =>
              downloadCsv(
                `${account.accountCode}-transactions.csv`,
                [
                  "Date",
                  "Ref #",
                  "Type",
                  "Category",
                  "Party",
                  "Method",
                  "Description",
                  "Debit",
                  "Credit",
                  "Balance",
                  "Currency",
                  "Status",
                ],
                combinedRows.map((r) => [
                  r.date.slice(0, 10),
                  r.number,
                  r.kind,
                  r.category,
                  r.party,
                  r.paymentMethod,
                  r.description,
                  r.debit.toFixed(2),
                  r.credit.toFixed(2),
                  r.runningBalance === null ? "" : r.runningBalance.toFixed(2),
                  r.currency,
                  r.status,
                ])
              )
            }
            className="inline-flex items-center gap-1.5 rounded-xs border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Download className="h-3.5 w-3.5" />
            <span>{isAr ? "تصدير CSV" : "Export CSV"}</span>
          </button>
        </div>
      </div>

      {/* Ledger Table */}
      <div className="overflow-x-auto rounded-xs border border-slate-200">
        <table className="w-full min-w-[920px] border-collapse text-sm">
          <thead>
            <tr className="border-b border-slate-200 bg-[#f4f6f9] text-[11px] font-bold uppercase text-slate-600">
              <th className="px-3 py-2.5 text-start">{isAr ? "التاريخ" : "Date"}</th>
              <th className="px-3 py-2.5 text-start">{isAr ? "المرجع" : "Ref #"}</th>
              <th className="px-3 py-2.5 text-start">{isAr ? "النوع" : "Type"}</th>
              <th className="px-3 py-2.5 text-start">{isAr ? "التصنيف" : "Category"}</th>
              <th className="px-3 py-2.5 text-start">{isAr ? "الطرف" : "Party"}</th>
              <th className="px-3 py-2.5 text-start">{isAr ? "الطريقة" : "Method"}</th>
              <th className="px-3 py-2.5 text-start">{isAr ? "الوصف" : "Description"}</th>
              <th className="px-3 py-2.5 text-end">{isAr ? "دائن (+)" : "Credit (+)"}</th>
              <th className="px-3 py-2.5 text-end">{isAr ? "مدين (-)" : "Debit (-)"}</th>
              <th className="px-3 py-2.5 text-end">{isAr ? "الرصيد" : "Balance"}</th>
              <th className="px-3 py-2.5 text-center">{isAr ? "الحالة" : "Status"}</th>
              <th className="px-3 py-2.5 text-end">{isAr ? "عرض" : "View"}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {combinedRows.length === 0 ? (
              <tr>
                <td colSpan={12} className="py-12 text-center text-xs text-slate-500">
                  {isAr
                    ? "لا توجد معاملات مطابقة لمعايير البحث."
                    : "No system transactions match the current filters."}
                </td>
              </tr>
            ) : (
              combinedRows.map((row) => (
                <tr
                  key={row.uid}
                  className="cursor-pointer transition hover:bg-slate-50/90"
                  onClick={() => setSelectedRow(row)}
                >
                  <td className="whitespace-nowrap px-3 py-2.5 font-mono text-xs text-slate-600">
                    {row.date.slice(0, 10)}
                  </td>
                  <td className="whitespace-nowrap px-3 py-2.5 font-mono text-xs font-semibold text-slate-800">
                    {row.number}
                  </td>
                  <td className="whitespace-nowrap px-3 py-2.5">{kindBadge(row.kind)}</td>
                  <td className="px-3 py-2.5 text-xs text-slate-600">{row.category}</td>
                  <td className="px-3 py-2.5 text-xs text-slate-700">{row.party}</td>
                  <td className="whitespace-nowrap px-3 py-2.5 text-xs text-slate-500">
                    {paymentMethodLabel(row.paymentMethod, isAr)}
                  </td>
                  <td className="max-w-[220px] px-3 py-2.5 text-xs text-slate-700">
                    <div className="flex items-center gap-1.5">
                      <span className="truncate">{row.description}</span>
                      {row.attachments.length > 0 && (
                        <span
                          className="inline-flex shrink-0 items-center gap-0.5 rounded-xs bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600"
                          title={isAr ? "مرفقات" : "Attachments"}
                        >
                          <Paperclip className="h-2.5 w-2.5" />
                          {row.attachments.length}
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="whitespace-nowrap px-3 py-2.5 text-end font-mono text-xs font-semibold text-emerald-700">
                    {row.credit > 0
                      ? `+${formatCurrency(row.credit, row.currency, locale)}`
                      : "—"}
                  </td>
                  <td className="whitespace-nowrap px-3 py-2.5 text-end font-mono text-xs font-semibold text-rose-600">
                    {row.debit > 0
                      ? `-${formatCurrency(row.debit, row.currency, locale)}`
                      : "—"}
                  </td>
                  <td className="whitespace-nowrap px-3 py-2.5 text-end font-mono text-xs font-bold text-slate-900">
                    {row.runningBalance !== null
                      ? formatCurrency(row.runningBalance, curr, locale)
                      : "—"}
                  </td>
                  <td className="whitespace-nowrap px-3 py-2.5 text-center">
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-700">
                      {row.status}
                    </span>
                  </td>
                  <td className="whitespace-nowrap px-3 py-2.5 text-end">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedRow(row);
                      }}
                      className="inline-flex items-center gap-1 rounded-xs border border-slate-200 px-2 py-1 text-[11px] font-semibold text-[#2b58c8] hover:bg-blue-50"
                    >
                      <Eye className="h-3 w-3" />
                      <span>{isAr ? "تفاصيل" : "Details"}</span>
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Transaction Detail Modal */}
      {selectedRow && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <div className="max-h-[90vh] w-full max-w-lg space-y-4 overflow-y-auto rounded-lg bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between border-b border-slate-200 pb-3">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-sm font-bold text-slate-900">
                    {selectedRow.number}
                  </span>
                  {kindBadge(selectedRow.kind)}
                </div>
                <p className="mt-1 text-xs text-slate-500">
                  {formatDateTime(selectedRow.date)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedRow(null)}
                className="rounded-xs p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="rounded-xs bg-slate-50 p-3">
                <p className="text-slate-400">{isAr ? "التصنيف" : "Category"}</p>
                <p className="mt-1 font-semibold text-slate-800">{selectedRow.category}</p>
              </div>
              <div className="rounded-xs bg-slate-50 p-3">
                <p className="text-slate-400">{isAr ? "الطرف" : "Party"}</p>
                <p className="mt-1 font-semibold text-slate-800">{selectedRow.party}</p>
              </div>
              <div className="rounded-xs bg-slate-50 p-3">
                <p className="text-slate-400">{isAr ? "طريقة الدفع" : "Payment Method"}</p>
                <p className="mt-1 font-semibold text-slate-800">
                  {paymentMethodLabel(selectedRow.paymentMethod, isAr)}
                </p>
              </div>
              <div className="rounded-xs bg-slate-50 p-3">
                <p className="text-slate-400">{isAr ? "الحالة" : "Status"}</p>
                <p className="mt-1 font-semibold text-slate-800">{selectedRow.status}</p>
              </div>
            </div>

            <div className="space-y-1.5 rounded-xs border border-slate-200 p-3 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-500">{isAr ? "المبلغ الأساسي" : "Base Amount"}</span>
                <span className="font-mono font-medium">
                  {formatCurrency(selectedRow.baseAmount, selectedRow.currency, locale)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">
                  {isAr ? "الضريبة" : "Tax"} ({selectedRow.taxType} · {selectedRow.taxRate}%)
                </span>
                <span className="font-mono font-medium">
                  {formatCurrency(selectedRow.taxAmount, selectedRow.currency, locale)}
                </span>
              </div>
              <div className="flex justify-between border-t border-slate-200 pt-1.5 font-bold text-slate-900">
                <span>{isAr ? "الإجمالي" : "Total"}</span>
                <span className="font-mono">
                  {formatCurrency(selectedRow.total, selectedRow.currency, locale)}
                </span>
              </div>
              {selectedRow.runningBalance !== null && (
                <div className="flex justify-between text-[#2b58c8]">
                  <span>{isAr ? "الرصيد بعد العملية" : "Balance After"}</span>
                  <span className="font-mono font-bold">
                    {formatCurrency(selectedRow.runningBalance, curr, locale)}
                  </span>
                </div>
              )}
            </div>

            <div>
              <p className="mb-1 text-xs font-semibold text-slate-600">
                {isAr ? "الوصف والملاحظات" : "Description & Notes"}
              </p>
              <p className="rounded-xs border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700">
                {selectedRow.description}
                {selectedRow.notes && selectedRow.notes !== selectedRow.description
                  ? `\n${selectedRow.notes}`
                  : ""}
              </p>
            </div>

            <div>
              <p className="mb-1.5 text-xs font-semibold text-slate-600">
                {isAr ? "المرفقات" : "Attachments"}
              </p>
              <AttachmentViewer attachments={selectedRow.attachments} isAr={isAr} />
            </div>

            <div className="flex items-center justify-between border-t border-slate-200 pt-3">
              <Link
                href={selectedRow.sourceHref}
                className="text-xs font-semibold text-[#2b58c8] hover:underline"
              >
                {isAr ? "فتح في القسم المرتبط ←" : "Open in source module →"}
              </Link>
              <button
                type="button"
                onClick={() => setSelectedRow(null)}
                className="rounded-xs border border-slate-300 px-3.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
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

/* ========================================================================== */
/* 2. TRANSFERS TAB                                                           */
/* ========================================================================== */

export function TransfersTab({
  account,
  transfers,
  isAr,
  locale,
  curr,
}: {
  account: TreasuryAccountView;
  transfers: TreasuryTransferItem[];
  isAr: boolean;
  locale: Locale;
  curr: string;
}) {
  const [search, setSearch] = useState("");
  const [directionFilter, setDirectionFilter] = useState<"ALL" | "IN" | "OUT">("ALL");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [selectedTransfer, setSelectedTransfer] =
    useState<TreasuryTransferItem | null>(null);

  const summary = useMemo(() => {
    const incoming = transfers
      .filter((t) => t.direction === "IN")
      .reduce((s, t) => s + Number(t.amount), 0);
    const outgoing = transfers
      .filter((t) => t.direction === "OUT")
      .reduce((s, t) => s + Number(t.amount), 0);
    return {
      incoming,
      outgoing,
      net: incoming - outgoing,
      count: transfers.length,
    };
  }, [transfers]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return transfers.filter((tr) => {
      if (directionFilter !== "ALL" && tr.direction !== directionFilter) return false;
      const dStr = tr.date.slice(0, 10);
      if (dateFrom && dStr < dateFrom) return false;
      if (dateTo && dStr > dateTo) return false;
      if (q) {
        const hay = [tr.number, tr.counterparty, tr.notes, tr.referenceNo ?? ""]
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [transfers, search, directionFilter, dateFrom, dateTo]);

  return (
    <div className="space-y-4">
      {/* KPI Cards */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-xs border border-emerald-200/80 bg-emerald-50/40 p-3.5">
          <p className="text-[11px] font-medium text-emerald-700">
            {isAr ? "التحويلات الواردة" : "Incoming Transfers"}
          </p>
          <p className="mt-1 text-base font-bold text-emerald-700">
            +{formatCurrency(summary.incoming, curr, locale)}
          </p>
        </div>
        <div className="rounded-xs border border-rose-200/80 bg-rose-50/40 p-3.5">
          <p className="text-[11px] font-medium text-rose-700">
            {isAr ? "التحويلات الصادرة" : "Outgoing Transfers"}
          </p>
          <p className="mt-1 text-base font-bold text-rose-700">
            -{formatCurrency(summary.outgoing, curr, locale)}
          </p>
        </div>
        <div className="rounded-xs border border-slate-200 bg-[#f8fafc] p-3.5">
          <p className="text-[11px] font-medium text-slate-500">
            {isAr ? "صافي التحويلات" : "Net Transfer Flow"}
          </p>
          <p
            className={`mt-1 text-base font-bold ${
              summary.net >= 0 ? "text-emerald-700" : "text-rose-700"
            }`}
          >
            {summary.net >= 0 ? "+" : ""}
            {formatCurrency(summary.net, curr, locale)}
          </p>
        </div>
        <div className="rounded-xs border border-blue-200/80 bg-blue-50/40 p-3.5">
          <p className="text-[11px] font-medium text-[#2b58c8]">
            {isAr ? "عدد التحويلات" : "Transfers Count"}
          </p>
          <p className="mt-1 text-base font-bold text-slate-900">{summary.count}</p>
        </div>
      </div>

      {/* Filters & New Transfer CTA */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xs border border-slate-200 bg-[#f8fafc] p-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute start-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={
                isAr ? "بحث برقم التحويل أو الحساب..." : "Search transfer # or account..."
              }
              className="w-52 rounded-xs border border-slate-300 bg-white py-1.5 pe-3 ps-8 text-xs text-slate-800 outline-none focus:border-[#2b58c8]"
            />
          </div>

          <select
            value={directionFilter}
            onChange={(e) =>
              setDirectionFilter(e.target.value as "ALL" | "IN" | "OUT")
            }
            className="rounded-xs border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-700 outline-none focus:border-[#2b58c8]"
          >
            <option value="ALL">{isAr ? "كل الاتجاهات" : "All Directions"}</option>
            <option value="IN">{isAr ? "وارد فقط (IN)" : "Incoming (IN)"}</option>
            <option value="OUT">{isAr ? "صادر فقط (OUT)" : "Outgoing (OUT)"}</option>
          </select>

          <input
            type="date"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
            className="rounded-xs border border-slate-300 bg-white px-2 py-1.5 text-xs text-slate-700"
          />
          <input
            type="date"
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
            className="rounded-xs border border-slate-300 bg-white px-2 py-1.5 text-xs text-slate-700"
          />
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() =>
              downloadCsv(
                `${account.accountCode}-transfers.csv`,
                ["Date", "Transfer #", "Direction", "Counterparty", "Amount", "Currency", "Notes"],
                filtered.map((t) => [
                  formatDateTime(t.date),
                  t.number,
                  t.direction,
                  t.counterparty,
                  t.amount.toFixed(2),
                  t.currency || curr,
                  t.notes || "",
                ])
              )
            }
            className="inline-flex items-center gap-1.5 rounded-xs border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Download className="h-3.5 w-3.5" />
            <span>{isAr ? "تصدير CSV" : "Export CSV"}</span>
          </button>

          <Link
            href={`/finance/accounts/${account.id}/transfer`}
            className="inline-flex items-center gap-1.5 rounded-xs bg-[#2b58c8] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#2349a8]"
          >
            <ArrowLeftRight className="h-3.5 w-3.5" />
            <span>{isAr ? "تحويل جديد" : "New Transfer"}</span>
          </Link>
        </div>
      </div>

      {/* Transfers Table */}
      <div className="overflow-x-auto rounded-xs border border-slate-200">
        <table className="w-full min-w-[780px] border-collapse text-sm">
          <thead>
            <tr className="border-b border-slate-200 bg-[#f4f6f9] text-[11px] font-bold uppercase text-slate-600">
              <th className="px-3 py-2.5 text-start">{isAr ? "التاريخ والوقت" : "Date & Time"}</th>
              <th className="px-3 py-2.5 text-start">{isAr ? "رقم التحويل" : "Transfer #"}</th>
              <th className="px-3 py-2.5 text-start">{isAr ? "الاتجاه" : "Direction"}</th>
              <th className="px-3 py-2.5 text-start">{isAr ? "الحساب المقابل" : "From / To Treasury"}</th>
              <th className="px-3 py-2.5 text-start">{isAr ? "ملاحظات" : "Notes"}</th>
              <th className="px-3 py-2.5 text-center">{isAr ? "المرفقات" : "Files"}</th>
              <th className="px-3 py-2.5 text-end">{isAr ? "المبلغ" : "Amount"}</th>
              <th className="px-3 py-2.5 text-end">{isAr ? "عرض" : "Voucher"}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={8} className="py-12 text-center text-xs text-slate-500">
                  {isAr
                    ? "لا توجد تحويلات بين الحسابات مطابقة."
                    : "No transfers match your current filters."}
                </td>
              </tr>
            ) : (
              filtered.map((tr) => {
                const atts = parseAttachments(tr.attachments);
                return (
                  <tr
                    key={tr.id}
                    className="cursor-pointer transition hover:bg-slate-50"
                    onClick={() => setSelectedTransfer(tr)}
                  >
                    <td className="whitespace-nowrap px-3 py-2.5 font-mono text-xs text-slate-600">
                      {formatDateTime(tr.date)}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5 font-mono text-xs font-semibold text-slate-900">
                      {tr.number}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-xs">
                      {tr.direction === "IN" ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
                          <ArrowDownLeft className="h-3 w-3" />
                          {isAr ? "وارد (IN)" : "IN"}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2 py-0.5 text-[11px] font-semibold text-rose-700">
                          <ArrowUpRight className="h-3 w-3" />
                          {isAr ? "صادر (OUT)" : "OUT"}
                        </span>
                      )}
                    </td>
                    <td
                      className="px-3 py-2.5 text-xs font-medium"
                      onClick={(e) => e.stopPropagation()}
                    >
                      {tr.counterpartyId ? (
                        <Link
                          href={`/finance/accounts/${tr.counterpartyId}`}
                          className="text-[#2b58c8] hover:underline"
                        >
                          {tr.counterparty}
                        </Link>
                      ) : (
                        <span className="text-slate-700">{tr.counterparty}</span>
                      )}
                    </td>
                    <td className="max-w-[220px] truncate px-3 py-2.5 text-xs text-slate-600">
                      {tr.notes || "—"}
                    </td>
                    <td className="px-3 py-2.5 text-center">
                      {atts.length > 0 ? (
                        <span className="inline-flex items-center gap-1 rounded-xs bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700">
                          <Paperclip className="h-3 w-3" />
                          {atts.length}
                        </span>
                      ) : (
                        <span className="text-xs text-slate-300">—</span>
                      )}
                    </td>
                    <td
                      className={`whitespace-nowrap px-3 py-2.5 text-end font-mono text-xs font-bold ${
                        tr.direction === "IN" ? "text-emerald-700" : "text-rose-600"
                      }`}
                    >
                      {tr.direction === "IN" ? "+" : "-"}
                      {formatCurrency(tr.amount, tr.currency || curr, locale)}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-end">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedTransfer(tr);
                        }}
                        className="inline-flex items-center gap-1 rounded-xs border border-slate-200 px-2 py-1 text-[11px] font-semibold text-[#2b58c8] hover:bg-blue-50"
                      >
                        <Eye className="h-3 w-3" />
                        <span>{isAr ? "سند" : "View"}</span>
                      </button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Transfer Voucher Modal */}
      {selectedTransfer && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <div className="max-h-[90vh] w-full max-w-md space-y-4 overflow-y-auto rounded-lg bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between border-b border-slate-200 pb-3">
              <div>
                <h3 className="font-mono text-sm font-bold text-slate-900">
                  {selectedTransfer.number}
                </h3>
                <p className="text-xs text-slate-500">
                  {formatDateTime(selectedTransfer.date)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedTransfer(null)}
                className="rounded-xs p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="rounded-xs bg-slate-50 p-3">
                <p className="text-slate-400">{isAr ? "الاتجاه" : "Direction"}</p>
                <p className="mt-1 font-bold text-slate-800">
                  {selectedTransfer.direction === "IN"
                    ? isAr
                      ? "تحويل وارد (IN)"
                      : "Incoming Transfer (IN)"
                    : isAr
                      ? "تحويل صادر (OUT)"
                      : "Outgoing Transfer (OUT)"}
                </p>
              </div>
              <div className="rounded-xs bg-slate-50 p-3">
                <p className="text-slate-400">{isAr ? "المبلغ" : "Amount"}</p>
                <p
                  className={`mt-1 font-mono font-bold ${
                    selectedTransfer.direction === "IN"
                      ? "text-emerald-700"
                      : "text-rose-600"
                  }`}
                >
                  {selectedTransfer.direction === "IN" ? "+" : "-"}
                  {formatCurrency(
                    selectedTransfer.amount,
                    selectedTransfer.currency || curr,
                    locale
                  )}
                </p>
              </div>
              <div className="col-span-2 rounded-xs bg-slate-50 p-3">
                <p className="text-slate-400">
                  {selectedTransfer.direction === "IN"
                    ? isAr
                      ? "من الخزينة"
                      : "From Treasury"
                    : isAr
                      ? "إلى الخزينة"
                      : "To Treasury"}
                </p>
                <p className="mt-1 font-semibold text-slate-800">
                  {selectedTransfer.counterparty}
                </p>
              </div>
            </div>

            <div>
              <p className="mb-1 text-xs font-semibold text-slate-600">
                {isAr ? "ملاحظات" : "Notes"}
              </p>
              <p className="rounded-xs border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700">
                {selectedTransfer.notes || "—"}
              </p>
            </div>

            <div>
              <p className="mb-1.5 text-xs font-semibold text-slate-600">
                {isAr ? "المرفقات" : "Attachments"}
              </p>
              <AttachmentViewer
                attachments={parseAttachments(selectedTransfer.attachments)}
                isAr={isAr}
              />
            </div>

            <div className="flex justify-end border-t border-slate-200 pt-3">
              <button
                type="button"
                onClick={() => setSelectedTransfer(null)}
                className="rounded-xs border border-slate-300 px-3.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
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

/* ========================================================================== */
/* 3. ACTIVITY LOG TAB                                                        */
/* ========================================================================== */

type ActivityCategory = "ALL" | "ACCOUNT" | "INCOME" | "EXPENSE" | "TRANSFER" | "JOURNAL";

export function ActivityLogTab({
  account,
  incomes,
  expenses,
  journalLines,
  isAr,
  locale,
  curr,
}: {
  account: TreasuryAccountView;
  incomes: TreasuryTxRecord[];
  expenses: TreasuryTxRecord[];
  journalLines: TreasuryJournalLineItem[];
  isAr: boolean;
  locale: Locale;
  curr: string;
}) {
  const [catFilter, setCatFilter] = useState<ActivityCategory>("ALL");
  const [search, setSearch] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");

  const events = useMemo(() => {
    const list: Array<{
      id: string;
      category: Exclude<ActivityCategory, "ALL">;
      date: string;
      title: string;
      ref: string;
      detail: string;
      amountLabel: string | null;
      tone: "emerald" | "rose" | "blue" | "slate";
      attachmentCount: number;
    }> = [
      {
        id: "account-created",
        category: "ACCOUNT",
        date: account.createdAt,
        title: isAr ? "إنشاء الخزينة / الحساب" : "Treasury Account Created",
        ref: account.accountCode,
        detail: `${account.name} · ${isAr ? "الرصيد الافتتاحي" : "Opening Balance"}: ${formatCurrency(
          account.openingBalance,
          curr,
          locale
        )}`,
        amountLabel: null,
        tone: "blue",
        attachmentCount: 0,
      },
    ];

    if (
      account.updatedAt &&
      Math.abs(
        new Date(account.updatedAt).getTime() - new Date(account.createdAt).getTime()
      ) > 2000
    ) {
      list.push({
        id: "account-updated",
        category: "ACCOUNT",
        date: account.updatedAt,
        title: isAr ? "آخر تحديث لإعدادات / رصيد الحساب" : "Account Settings / Balance Updated",
        ref: account.accountCode,
        detail: `${account.isActive ? (isAr ? "نشط" : "Active") : isAr ? "معطّل" : "Inactive"} · ${
          isAr ? "الصلاحيات:" : "Permissions:"
        } ${account.depositPermission}/${account.withdrawPermission}/${account.viewPermission}`,
        amountLabel: null,
        tone: "slate",
        attachmentCount: 0,
      });
    }

    for (const i of incomes) {
      const isTr =
        i.category === "Transfer In" || Boolean(i.incomeNumber?.startsWith("TRF-"));
      list.push({
        id: `inc-${i.id}`,
        category: isTr ? "TRANSFER" : "INCOME",
        date: i.incomeDate ?? i.createdAt,
        title: isTr
          ? isAr
            ? "استلام تحويل وارد"
            : "Incoming Transfer Received"
          : isAr
            ? "تسجيل إيراد جديد"
            : "Income Recorded",
        ref: i.incomeNumber ?? "",
        detail: `${i.description}${i.payer ? ` · ${i.payer}` : ""}${
          i.category ? ` · ${i.category}` : ""
        }`,
        amountLabel: `+${formatCurrency(i.total, i.currency || curr, locale)}`,
        tone: isTr ? "blue" : "emerald",
        attachmentCount: parseAttachments(i.attachments).length,
      });
    }

    for (const e of expenses) {
      const isTr =
        e.category === "Transfer Out" || Boolean(e.expenseNumber?.startsWith("TRF-"));
      list.push({
        id: `exp-${e.id}`,
        category: isTr ? "TRANSFER" : "EXPENSE",
        date: e.expenseDate ?? e.createdAt,
        title: isTr
          ? isAr
            ? "إرسال تحويل صادر"
            : "Outgoing Transfer Sent"
          : isAr
            ? "تسجيل مصروف جديد"
            : "Expense Recorded",
        ref: e.expenseNumber ?? "",
        detail: `${e.description}${e.vendor ? ` · ${e.vendor}` : ""}${
          e.category ? ` · ${e.category}` : ""
        }`,
        amountLabel: `-${formatCurrency(e.total, e.currency || curr, locale)}`,
        tone: "rose",
        attachmentCount: parseAttachments(e.attachments).length,
      });
    }

    for (const jl of journalLines) {
      const net = jl.debit - jl.credit;
      list.push({
        id: `jrn-${jl.id}`,
        category: "JOURNAL",
        date: jl.entryDate,
        title: isAr ? "ترحيل قيد يومية مرتبط" : "Linked Ledger Journal Posted",
        ref: jl.entryNumber,
        detail: `${jl.sourceType} · ${jl.description || jl.entryNumber}`,
        amountLabel:
          net >= 0
            ? `+${formatCurrency(Math.abs(net), jl.currency || curr, locale)}`
            : `-${formatCurrency(Math.abs(net), jl.currency || curr, locale)}`,
        tone: "slate",
        attachmentCount: 0,
      });
    }

    list.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

    const q = search.trim().toLowerCase();
    return list.filter((ev) => {
      if (catFilter !== "ALL" && ev.category !== catFilter) return false;
      const dStr = ev.date.slice(0, 10);
      if (dateFrom && dStr < dateFrom) return false;
      if (dateTo && dStr > dateTo) return false;
      if (q) {
        const hay = `${ev.title} ${ev.ref} ${ev.detail}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [
    account,
    incomes,
    expenses,
    journalLines,
    catFilter,
    search,
    dateFrom,
    dateTo,
    isAr,
    locale,
    curr,
  ]);

  const iconForCategory = (c: Exclude<ActivityCategory, "ALL">) => {
    switch (c) {
      case "ACCOUNT":
        return <Settings2 className="h-3.5 w-3.5" />;
      case "INCOME":
        return <BanknoteArrowUp className="h-3.5 w-3.5" />;
      case "EXPENSE":
        return <BanknoteArrowDown className="h-3.5 w-3.5" />;
      case "TRANSFER":
        return <ArrowLeftRight className="h-3.5 w-3.5" />;
      case "JOURNAL":
        return <BookOpen className="h-3.5 w-3.5" />;
    }
  };

  return (
    <div className="space-y-4">
      {/* Filter Pills + Search */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xs border border-slate-200 bg-[#f8fafc] p-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              ["ALL", isAr ? "الكل" : "All"],
              ["ACCOUNT", isAr ? "الحساب" : "Account"],
              ["INCOME", isAr ? "إيرادات" : "Incomes"],
              ["EXPENSE", isAr ? "مصروفات" : "Expenses"],
              ["TRANSFER", isAr ? "تحويلات" : "Transfers"],
              ...(journalLines.length > 0
                ? ([["JOURNAL", isAr ? "القيود" : "Journals"]] as const)
                : []),
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setCatFilter(key)}
              className={`rounded-xs px-2.5 py-1 text-xs font-semibold transition ${
                catFilter === key
                  ? "bg-[#2b58c8] text-white"
                  : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-100"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute start-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={isAr ? "بحث في السجل..." : "Search activity..."}
              className="w-44 rounded-xs border border-slate-300 bg-white py-1 pe-2.5 ps-8 text-xs"
            />
          </div>
          <input
            type="date"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
            className="rounded-xs border border-slate-300 bg-white px-2 py-1 text-xs text-slate-700"
          />
          <input
            type="date"
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
            className="rounded-xs border border-slate-300 bg-white px-2 py-1 text-xs text-slate-700"
          />
        </div>
      </div>

      {/* Timeline */}
      {events.length === 0 ? (
        <div className="rounded-xs border border-slate-200 py-12 text-center text-xs text-slate-500">
          {isAr ? "لا توجد أحداث مطابقة." : "No activity events match the selected filters."}
        </div>
      ) : (
        <div className="relative space-y-2 border-s-2 border-slate-200 ps-5 ms-2">
          {events.map((ev) => {
            const dotStyle =
              ev.tone === "emerald"
                ? "border-emerald-500 bg-emerald-50 text-emerald-700"
                : ev.tone === "rose"
                  ? "border-rose-500 bg-rose-50 text-rose-700"
                  : ev.tone === "blue"
                    ? "border-[#2b58c8] bg-blue-50 text-[#2b58c8]"
                    : "border-slate-400 bg-slate-100 text-slate-700";

            return (
              <div
                key={ev.id}
                className="relative rounded-xs border border-slate-200 bg-white p-3.5 shadow-2xs"
              >
                <span
                  className={`absolute -start-[29px] top-4 flex h-6 w-6 items-center justify-center rounded-full border ${dotStyle}`}
                >
                  {iconForCategory(ev.category)}
                </span>

                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-bold text-slate-900">
                        {ev.title}
                      </span>
                      <span className="rounded-xs bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-700">
                        {ev.ref}
                      </span>
                      {ev.attachmentCount > 0 && (
                        <span className="inline-flex items-center gap-1 rounded-xs bg-blue-50 px-1.5 py-0.5 text-[10px] font-medium text-[#2b58c8]">
                          <Paperclip className="h-2.5 w-2.5" />
                          {ev.attachmentCount}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-600">{ev.detail}</p>
                  </div>

                  <div className="text-end">
                    {ev.amountLabel && (
                      <p
                        className={`font-mono text-xs font-bold ${
                          ev.tone === "rose"
                            ? "text-rose-600"
                            : ev.tone === "emerald"
                              ? "text-emerald-700"
                              : "text-[#2b58c8]"
                        }`}
                      >
                        {ev.amountLabel}
                      </p>
                    )}
                    <p className="mt-0.5 font-mono text-[11px] text-slate-400">
                      {formatDateTime(ev.date)}
                    </p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

/* ========================================================================== */
/* 4. PERFORMANCE TAB                                                         */
/* ========================================================================== */

type PerfRange = "ALL" | "YEAR" | "6M" | "3M" | "MONTH" | "CUSTOM";

export function PerformanceTab({
  account,
  incomes,
  expenses,
  isAr,
  locale,
  curr,
}: {
  account: TreasuryAccountView;
  incomes: TreasuryTxRecord[];
  expenses: TreasuryTxRecord[];
  isAr: boolean;
  locale: Locale;
  curr: string;
}) {
  const [range, setRange] = useState<PerfRange>("ALL");
  const [customFrom, setCustomFrom] = useState("");
  const [customTo, setCustomTo] = useState("");

  const { fromIso, toIso } = useMemo(() => {
    const now = new Date();
    const to = now.toISOString().slice(0, 10);
    if (range === "ALL") return { fromIso: "", toIso: "" };
    if (range === "CUSTOM") return { fromIso: customFrom, toIso: customTo };
    if (range === "YEAR") {
      return { fromIso: `${now.getFullYear()}-01-01`, toIso: to };
    }
    if (range === "MONTH") {
      const m = String(now.getMonth() + 1).padStart(2, "0");
      return { fromIso: `${now.getFullYear()}-${m}-01`, toIso: to };
    }
    const monthsBack = range === "6M" ? 6 : 3;
    const d = new Date(now);
    d.setMonth(d.getMonth() - monthsBack);
    return { fromIso: d.toISOString().slice(0, 10), toIso: to };
  }, [range, customFrom, customTo]);

  const filteredIncomes = useMemo(
    () =>
      incomes.filter((i) => {
        if (i.status !== "RECEIVED") return false;
        const d = (i.incomeDate ?? i.createdAt).slice(0, 10);
        if (fromIso && d < fromIso) return false;
        if (toIso && d > toIso) return false;
        return true;
      }),
    [incomes, fromIso, toIso]
  );

  const filteredExpenses = useMemo(
    () =>
      expenses.filter((e) => {
        if (e.status !== "PAID") return false;
        const d = (e.expenseDate ?? e.createdAt).slice(0, 10);
        if (fromIso && d < fromIso) return false;
        if (toIso && d > toIso) return false;
        return true;
      }),
    [expenses, fromIso, toIso]
  );

  const kpis = useMemo(() => {
    const totalIn = filteredIncomes.reduce((s, i) => s + Number(i.total), 0);
    const totalOut = filteredExpenses.reduce((s, e) => s + Number(e.total), 0);
    const net = totalIn - totalOut;
    const avgIn = filteredIncomes.length ? totalIn / filteredIncomes.length : 0;
    const avgOut = filteredExpenses.length ? totalOut / filteredExpenses.length : 0;
    const largestIn = filteredIncomes.reduce(
      (max, i) => Math.max(max, Number(i.total)),
      0
    );
    const largestOut = filteredExpenses.reduce(
      (max, e) => Math.max(max, Number(e.total)),
      0
    );
    return {
      totalIn,
      totalOut,
      net,
      avgIn,
      avgOut,
      largestIn,
      largestOut,
      txCount: filteredIncomes.length + filteredExpenses.length,
    };
  }, [filteredIncomes, filteredExpenses]);

  const monthlySeries = useMemo(() => {
    const map = new Map<
      string,
      { month: string; inflow: number; outflow: number; count: number }
    >();
    const touch = (ym: string) => {
      let item = map.get(ym);
      if (!item) {
        item = { month: ym, inflow: 0, outflow: 0, count: 0 };
        map.set(ym, item);
      }
      return item;
    };
    for (const i of filteredIncomes) {
      const ym = (i.incomeDate ?? i.createdAt).slice(0, 7);
      const item = touch(ym);
      item.inflow += Number(i.total);
      item.count += 1;
    }
    for (const e of filteredExpenses) {
      const ym = (e.expenseDate ?? e.createdAt).slice(0, 7);
      const item = touch(ym);
      item.outflow += Number(e.total);
      item.count += 1;
    }
    return Array.from(map.values()).sort((a, b) => a.month.localeCompare(b.month));
  }, [filteredIncomes, filteredExpenses]);

  const maxMonthlyVal = useMemo(
    () =>
      Math.max(
        1,
        ...monthlySeries.map((m) => Math.max(m.inflow, m.outflow))
      ),
    [monthlySeries]
  );

  const inflowByCategory = useMemo(() => {
    const m = new Map<string, { name: string; total: number; count: number }>();
    for (const i of filteredIncomes) {
      const name = i.category || (isAr ? "إيرادات أخرى" : "Uncategorized");
      const entry = m.get(name) ?? { name, total: 0, count: 0 };
      entry.total += Number(i.total);
      entry.count += 1;
      m.set(name, entry);
    }
    return Array.from(m.values()).sort((a, b) => b.total - a.total);
  }, [filteredIncomes, isAr]);

  const outflowByCategory = useMemo(() => {
    const m = new Map<string, { name: string; total: number; count: number }>();
    for (const e of filteredExpenses) {
      const name = e.category || (isAr ? "مصروفات أخرى" : "Uncategorized");
      const entry = m.get(name) ?? { name, total: 0, count: 0 };
      entry.total += Number(e.total);
      entry.count += 1;
      m.set(name, entry);
    }
    return Array.from(m.values()).sort((a, b) => b.total - a.total);
  }, [filteredExpenses, isAr]);

  return (
    <div className="space-y-5">
      {/* Period Selector */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xs border border-slate-200 bg-[#f8fafc] p-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <Calendar className="me-1 h-4 w-4 text-slate-400" />
          {(
            [
              ["ALL", isAr ? "كل الفترات" : "All Time"],
              ["YEAR", isAr ? "هذا العام" : "This Year"],
              ["6M", isAr ? "آخر 6 أشهر" : "Last 6 Months"],
              ["3M", isAr ? "آخر 3 أشهر" : "Last 3 Months"],
              ["MONTH", isAr ? "هذا الشهر" : "This Month"],
              ["CUSTOM", isAr ? "مخصص" : "Custom"],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setRange(key)}
              className={`rounded-xs px-2.5 py-1 text-xs font-semibold transition ${
                range === key
                  ? "bg-[#2b58c8] text-white"
                  : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-100"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {range === "CUSTOM" && (
          <div className="flex items-center gap-2">
            <input
              type="date"
              value={customFrom}
              onChange={(e) => setCustomFrom(e.target.value)}
              className="rounded-xs border border-slate-300 bg-white px-2 py-1 text-xs"
            />
            <span className="text-xs text-slate-400">→</span>
            <input
              type="date"
              value={customTo}
              onChange={(e) => setCustomTo(e.target.value)}
              className="rounded-xs border border-slate-300 bg-white px-2 py-1 text-xs"
            />
          </div>
        )}
      </div>

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xs border border-emerald-200 bg-emerald-50/40 p-4">
          <div className="flex items-center justify-between text-emerald-700">
            <span className="text-xs font-semibold">
              {isAr ? "إجمالي التدفقات الداخلة" : "Total Inflow"}
            </span>
            <TrendingUp className="h-4 w-4" />
          </div>
          <p className="mt-1.5 text-lg font-bold text-emerald-800">
            {formatCurrency(kpis.totalIn, curr, locale)}
          </p>
          <p className="mt-1 text-[11px] text-emerald-700/80">
            {filteredIncomes.length} {isAr ? "عملية · متوسط" : "txs · Avg"}{" "}
            {formatCurrency(kpis.avgIn, curr, locale)}
          </p>
        </div>

        <div className="rounded-xs border border-rose-200 bg-rose-50/40 p-4">
          <div className="flex items-center justify-between text-rose-700">
            <span className="text-xs font-semibold">
              {isAr ? "إجمالي التدفقات الخارجة" : "Total Outflow"}
            </span>
            <TrendingDown className="h-4 w-4" />
          </div>
          <p className="mt-1.5 text-lg font-bold text-rose-800">
            {formatCurrency(kpis.totalOut, curr, locale)}
          </p>
          <p className="mt-1 text-[11px] text-rose-700/80">
            {filteredExpenses.length} {isAr ? "عملية · متوسط" : "txs · Avg"}{" "}
            {formatCurrency(kpis.avgOut, curr, locale)}
          </p>
        </div>

        <div className="rounded-xs border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between text-slate-600">
            <span className="text-xs font-semibold">
              {isAr ? "صافي التدفق النقدي" : "Net Cash Flow"}
            </span>
            <Filter className="h-4 w-4 text-slate-400" />
          </div>
          <p
            className={`mt-1.5 text-lg font-bold ${
              kpis.net >= 0 ? "text-emerald-700" : "text-rose-700"
            }`}
          >
            {kpis.net >= 0 ? "+" : ""}
            {formatCurrency(kpis.net, curr, locale)}
          </p>
          <p className="mt-1 text-[11px] text-slate-500">
            {isAr ? "الرصيد الحالي:" : "Current:"}{" "}
            {formatCurrency(account.currentBalance, curr, locale)}
          </p>
        </div>

        <div className="rounded-xs border border-blue-200 bg-blue-50/40 p-4">
          <div className="flex items-center justify-between text-[#2b58c8]">
            <span className="text-xs font-semibold">
              {isAr ? "أعلى حركة مسجلة" : "Peak Movements"}
            </span>
            <Wallet className="h-4 w-4" />
          </div>
          <p className="mt-1.5 text-sm font-bold text-slate-900">
            {isAr ? "وارد:" : "Max In:"}{" "}
            <span className="text-emerald-700">
              {formatCurrency(kpis.largestIn, curr, locale)}
            </span>
          </p>
          <p className="mt-1 text-xs font-bold text-slate-900">
            {isAr ? "صادر:" : "Max Out:"}{" "}
            <span className="text-rose-600">
              {formatCurrency(kpis.largestOut, curr, locale)}
            </span>
          </p>
        </div>
      </div>

      {/* Monthly Cash Flow Chart */}
      <div className="rounded-xs border border-slate-200 bg-white p-4">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-xs font-bold uppercase text-slate-800">
              {isAr ? "التدفق النقدي الشهري" : "Monthly Cash Flow"}
            </h3>
            <p className="text-[11px] text-slate-500">
              {isAr
                ? "مقارنة التدفقات الداخلة مقابل الخارجة لكل شهر"
                : "Monthly inflows vs. outflows across the selected period"}
            </p>
          </div>
          <div className="flex items-center gap-4 text-[11px] font-semibold">
            <span className="inline-flex items-center gap-1.5 text-emerald-700">
              <span className="h-2.5 w-2.5 rounded-xs bg-[#5cb071]" />
              {isAr ? "وارد" : "Inflow"}
            </span>
            <span className="inline-flex items-center gap-1.5 text-rose-600">
              <span className="h-2.5 w-2.5 rounded-xs bg-rose-500" />
              {isAr ? "صادر" : "Outflow"}
            </span>
          </div>
        </div>

        {monthlySeries.length === 0 ? (
          <div className="py-10 text-center text-xs text-slate-400">
            {isAr
              ? "لا توجد بيانات كافية لعرض الرسم البياني في هذه الفترة."
              : "No monthly transaction data available for the selected range."}
          </div>
        ) : (
          <div className="flex items-end gap-4 overflow-x-auto pb-2 pt-4">
            {monthlySeries.map((m) => {
              const inPct = Math.max(4, Math.round((m.inflow / maxMonthlyVal) * 100));
              const outPct = Math.max(4, Math.round((m.outflow / maxMonthlyVal) * 100));
              return (
                <div
                  key={m.month}
                  className="flex min-w-[84px] flex-col items-center gap-2"
                >
                  <div className="flex h-36 items-end gap-1.5">
                    <div
                      className="w-5 rounded-t-xs bg-[#5cb071] transition-all"
                      style={{ height: `${m.inflow > 0 ? inPct : 2}%` }}
                      title={`${m.month} Inflow: ${m.inflow.toFixed(2)}`}
                    />
                    <div
                      className="w-5 rounded-t-xs bg-rose-500 transition-all"
                      style={{ height: `${m.outflow > 0 ? outPct : 2}%` }}
                      title={`${m.month} Outflow: ${m.outflow.toFixed(2)}`}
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

      {/* Category Breakdowns & Monthly Statement Table */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Inflows by Category */}
        <div className="rounded-xs border border-slate-200 bg-white p-4">
          <h4 className="mb-3 flex items-center gap-2 text-xs font-bold uppercase text-slate-800">
            <FileText className="h-3.5 w-3.5 text-[#5cb071]" />
            <span>{isAr ? "الإيرادات والتحويلات الواردة حسب التصنيف" : "Inflows by Category"}</span>
          </h4>
          {inflowByCategory.length === 0 ? (
            <p className="py-6 text-center text-xs text-slate-400">
              {isAr ? "لا توجد تدفقات داخلة" : "No inflows recorded"}
            </p>
          ) : (
            <div className="space-y-3">
              {inflowByCategory.map((cat) => {
                const pct =
                  kpis.totalIn > 0 ? Math.round((cat.total / kpis.totalIn) * 100) : 0;
                return (
                  <div key={cat.name} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-slate-700">
                        {cat.name} ({cat.count})
                      </span>
                      <span className="font-mono font-bold text-emerald-700">
                        {formatCurrency(cat.total, curr, locale)} ({pct}%)
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full bg-[#5cb071]"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Outflows by Category */}
        <div className="rounded-xs border border-slate-200 bg-white p-4">
          <h4 className="mb-3 flex items-center gap-2 text-xs font-bold uppercase text-slate-800">
            <FileText className="h-3.5 w-3.5 text-rose-500" />
            <span>{isAr ? "المصروفات والتحويلات الصادرة حسب التصنيف" : "Outflows by Category"}</span>
          </h4>
          {outflowByCategory.length === 0 ? (
            <p className="py-6 text-center text-xs text-slate-400">
              {isAr ? "لا توجد تدفقات خارجة" : "No outflows recorded"}
            </p>
          ) : (
            <div className="space-y-3">
              {outflowByCategory.map((cat) => {
                const pct =
                  kpis.totalOut > 0 ? Math.round((cat.total / kpis.totalOut) * 100) : 0;
                return (
                  <div key={cat.name} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-slate-700">
                        {cat.name} ({cat.count})
                      </span>
                      <span className="font-mono font-bold text-rose-600">
                        {formatCurrency(cat.total, curr, locale)} ({pct}%)
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full bg-rose-500"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Monthly Statement Table */}
      <div className="overflow-x-auto rounded-xs border border-slate-200">
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr className="border-b border-slate-200 bg-[#f4f6f9] text-[11px] font-bold uppercase text-slate-600">
              <th className="px-3 py-2.5 text-start">{isAr ? "الشهر" : "Month"}</th>
              <th className="px-3 py-2.5 text-end">{isAr ? "الوارد" : "Inflow"}</th>
              <th className="px-3 py-2.5 text-end">{isAr ? "الصادر" : "Outflow"}</th>
              <th className="px-3 py-2.5 text-end">{isAr ? "الصافي" : "Net Change"}</th>
              <th className="px-3 py-2.5 text-end">{isAr ? "العمليات" : "Transactions"}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {monthlySeries.length === 0 ? (
              <tr>
                <td colSpan={5} className="py-8 text-center text-xs text-slate-400">
                  {isAr ? "لا توجد حركة شهرية" : "No monthly activity"}
                </td>
              </tr>
            ) : (
              monthlySeries.map((m) => {
                const net = m.inflow - m.outflow;
                return (
                  <tr key={m.month} className="hover:bg-slate-50">
                    <td className="px-3 py-2.5 font-mono text-xs font-semibold text-slate-800">
                      {m.month}
                    </td>
                    <td className="px-3 py-2.5 text-end font-mono text-xs font-semibold text-emerald-700">
                      +{formatCurrency(m.inflow, curr, locale)}
                    </td>
                    <td className="px-3 py-2.5 text-end font-mono text-xs font-semibold text-rose-600">
                      -{formatCurrency(m.outflow, curr, locale)}
                    </td>
                    <td
                      className={`px-3 py-2.5 text-end font-mono text-xs font-bold ${
                        net >= 0 ? "text-emerald-700" : "text-rose-600"
                      }`}
                    >
                      {net >= 0 ? "+" : ""}
                      {formatCurrency(net, curr, locale)}
                    </td>
                    <td className="px-3 py-2.5 text-end font-mono text-xs text-slate-600">
                      {m.count}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
