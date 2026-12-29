"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Plus, Pencil, Trash2, CheckCircle2, Loader2, Eye, X } from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";
import { useWorkspace } from "@/components/WorkspaceProvider";
import { formatCurrency } from "@/lib/format";

interface JournalLine {
  id: string;
  description: string | null;
  debit: string | number;
  credit: string | number;
  account: { id: string; code: string; name: string; nameAr: string | null };
  costCenter: { id: string; code: string; name: string; nameAr: string | null } | null;
}

interface JournalEntryRecord {
  id: string;
  entryNumber: string;
  entryDate: string;
  currency: string;
  exchangeRate: string | number;
  referenceNo: string | null;
  sourceType: string;
  description: string | null;
  status: string;
  totalDebit: string | number;
  totalCredit: string | number;
  notes: string | null;
  lines: JournalLine[];
}

const STATUS_BADGES: Record<string, string> = {
  POSTED: "bg-emerald-100 text-emerald-800",
  DRAFT: "bg-amber-100 text-amber-800",
  REVERSED: "bg-rose-100 text-rose-700",
};

export default function JournalEntriesPage() {
  const { locale, t } = useLanguage();
  const { workspace } = useWorkspace();
  const isAr = locale === "ar";
  const currency = workspace.defaultCurrency || "SAR";

  const [entries, setEntries] = useState<JournalEntryRecord[]>([]);
  const [keyword, setKeyword] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<JournalEntryRecord | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/accounting/journal-entries", {
        cache: "no-store",
      });
      const data = await res.json();
      setEntries(Array.isArray(data.entries) ? data.entries : []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const filtered = useMemo(() => {
    const q = keyword.trim().toLowerCase();
    return entries.filter((entry) => {
      if (statusFilter !== "ALL" && entry.status !== statusFilter) return false;
      if (!q) return true;
      return (
        entry.entryNumber.toLowerCase().includes(q) ||
        (entry.description?.toLowerCase().includes(q) ?? false) ||
        (entry.referenceNo?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [entries, keyword, statusFilter]);

  const totalDebit = filtered.reduce((sum, e) => sum + Number(e.totalDebit), 0);

  const handleDelete = async (id: string) => {
    if (
      !window.confirm(
        isAr ? "هل تريد حذف هذا القيد؟" : "Delete this journal entry?"
      )
    ) {
      return;
    }
    await fetch(`/api/accounting/journal-entries/${id}`, { method: "DELETE" });
    await loadData();
  };

  const handlePost = async (id: string) => {
    await fetch(`/api/accounting/journal-entries/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: "POSTED" }),
    });
    await loadData();
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">
            {isAr ? "القيود اليومية" : "Journal Entries"}
          </h1>
          <p className="text-xs text-slate-500">
            {filtered.length} {isAr ? "قيد" : "entry(s)"} •{" "}
            {isAr ? "إجمالي الحركة:" : "Total Volume:"}{" "}
            <span className="font-semibold text-emerald-700">
              {formatCurrency(totalDebit, currency, locale)}
            </span>
          </p>
        </div>

        <Link
          href="/accounting/journal-entries/new"
          className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white shadow-xs hover:bg-emerald-700"
        >
          <Plus className="h-4 w-4" strokeWidth={2.5} />
          <span>{isAr ? "إضافة قيد" : "Add Entry"}</span>
        </Link>
      </div>

      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
        <input
          type="text"
          value={keyword}
          onChange={(e) => setKeyword(e.target.value)}
          placeholder={
            isAr
              ? "ابحث برقم القيد أو الوصف أو المرجع..."
              : "Search by entry #, description, or reference..."
          }
          className="w-full max-w-md rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
        />
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
        >
          <option value="ALL">{isAr ? "جميع الحالات" : "All Statuses"}</option>
          <option value="POSTED">{isAr ? "مرحل" : "Posted"}</option>
          <option value="DRAFT">{isAr ? "مسودة" : "Draft"}</option>
        </select>
      </div>

      {loading ? (
        <div className="flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white p-12 text-sm text-slate-500">
          <Loader2 className="h-4 w-4 animate-spin" />
          <span>{t.common.loading}</span>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-xs">
          <table className="w-full min-w-[760px] border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-600">
                <th className="px-4 py-3 text-start">{isAr ? "رقم القيد" : "Entry #"}</th>
                <th className="px-4 py-3 text-start">{isAr ? "التاريخ" : "Date"}</th>
                <th className="px-4 py-3 text-start">{isAr ? "البيان" : "Description"}</th>
                <th className="px-4 py-3 text-end">{isAr ? "مدين" : "Debit"}</th>
                <th className="px-4 py-3 text-end">{isAr ? "دائن" : "Credit"}</th>
                <th className="px-4 py-3 text-center">{isAr ? "الحالة" : "Status"}</th>
                <th className="px-4 py-3 text-end">{isAr ? "إجراءات" : "Actions"}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-12 text-center text-sm text-slate-500">
                    {isAr
                      ? "لا توجد قيود يومية بعد. اضغط إضافة قيد لإنشاء أول قيد."
                      : 'No journal entries yet. Click "Add Entry" to create one.'}
                  </td>
                </tr>
              ) : (
                filtered.map((entry) => (
                  <tr key={entry.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-mono font-semibold text-slate-900">
                      {entry.entryNumber}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      {entry.entryDate.slice(0, 10)}
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-900">
                        {entry.description || "—"}
                      </div>
                      {entry.referenceNo && (
                        <div className="text-xs text-slate-500">
                          Ref: {entry.referenceNo}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 text-end font-mono font-semibold text-slate-900">
                      {formatCurrency(Number(entry.totalDebit), entry.currency, locale)}
                    </td>
                    <td className="px-4 py-3 text-end font-mono font-semibold text-slate-900">
                      {formatCurrency(Number(entry.totalCredit), entry.currency, locale)}
                    </td>
                    <td className="px-4 py-3 text-center">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                          STATUS_BADGES[entry.status] ?? "bg-slate-100 text-slate-700"
                        }`}
                      >
                        {entry.status}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => setSelected(entry)}
                          className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-50"
                          title={isAr ? "عرض" : "View"}
                        >
                          <Eye className="h-4 w-4" />
                        </button>
                        <Link
                          href={`/accounting/journal-entries/${entry.id}/edit`}
                          className="rounded-lg border border-blue-200 bg-blue-50 p-1.5 text-blue-700 hover:bg-blue-100"
                          title={isAr ? "تعديل القيد" : "Edit Entry"}
                        >
                          <Pencil className="h-4 w-4" />
                        </Link>
                        {entry.status === "DRAFT" && (
                          <button
                            type="button"
                            onClick={() => void handlePost(entry.id)}
                            className="rounded-lg border border-emerald-200 bg-emerald-50 p-1.5 text-emerald-700 hover:bg-emerald-100"
                            title={isAr ? "ترحيل" : "Post"}
                          >
                            <CheckCircle2 className="h-4 w-4" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => void handleDelete(entry.id)}
                          className="rounded-lg border border-rose-200 bg-rose-50 p-1.5 text-rose-600 hover:bg-rose-100"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {selected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <div className="w-full max-w-2xl rounded-xl border border-slate-200 bg-white p-5 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="font-mono text-base font-bold text-slate-900">
                  {selected.entryNumber}
                </h3>
                <p className="text-xs text-slate-500">
                  {selected.entryDate.slice(0, 10)} · {selected.currency} (Rate:{" "}
                  {Number(selected.exchangeRate)})
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Link
                  href={`/accounting/journal-entries/${selected.id}/edit`}
                  className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-100"
                >
                  <Pencil className="h-3.5 w-3.5" />
                  <span>{isAr ? "تعديل" : "Edit"}</span>
                </Link>
                <button
                  type="button"
                  onClick={() => setSelected(null)}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {selected.description && (
              <p className="text-sm text-slate-700">{selected.description}</p>
            )}

            <table className="w-full border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                  <th className="px-3 py-2 text-start">{isAr ? "الحساب" : "Account"}</th>
                  <th className="px-3 py-2 text-start">{isAr ? "مركز التكلفة" : "Cost Center"}</th>
                  <th className="px-3 py-2 text-end">{isAr ? "مدين" : "Debit"}</th>
                  <th className="px-3 py-2 text-end">{isAr ? "دائن" : "Credit"}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {selected.lines.map((line) => (
                  <tr key={line.id}>
                    <td className="px-3 py-2">
                      <span className="font-mono text-slate-500">{line.account.code}</span> ·{" "}
                      {isAr && line.account.nameAr
                        ? line.account.nameAr
                        : line.account.name}
                    </td>
                    <td className="px-3 py-2 text-slate-500">
                      {line.costCenter
                        ? isAr && line.costCenter.nameAr
                          ? line.costCenter.nameAr
                          : line.costCenter.name
                        : "—"}
                    </td>
                    <td className="px-3 py-2 text-end font-mono">
                      {Number(line.debit).toFixed(2)}
                    </td>
                    <td className="px-3 py-2 text-end font-mono">
                      {Number(line.credit).toFixed(2)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
