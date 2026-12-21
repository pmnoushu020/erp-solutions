"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Search, FilePlus2, Eye, Trash2 } from "lucide-react";
import { useLanguage } from "./LanguageProvider";
import { useWorkspace } from "./WorkspaceProvider";
import { useSync } from "./SyncProvider";
import { offlineDb } from "@/lib/offline-db";
import {
  CreditNoteStatusBadge,
  type CreditNoteStatusType,
} from "./CreditNoteStatusBadge";
import type { ClientTypeValue } from "./ClientForm";
import { formatCurrency, formatDate } from "@/lib/format";

interface CreditNoteRow {
  id: string;
  creditNoteNumber: string;
  status: CreditNoteStatusType;
  issueDate: string;
  currency: string;
  total: string | number;
  reason: string | null;
  invoice: {
    id: string;
    invoiceNumber: string;
  } | null;
  client: {
    id: string;
    clientCode: string;
    type?: ClientTypeValue;
    name: string;
    nameAr: string | null;
    nationalId?: string | null;
    vatNumber?: string | null;
    email?: string | null;
    phone?: string | null;
  };
  _count?: { items: number };
}

const STATUS_FILTERS: Array<"" | CreditNoteStatusType> = [
  "",
  "DRAFT",
  "ISSUED",
  "APPLIED",
  "REFUNDED",
  "CANCELLED",
];

export function CreditNotesList() {
  const { t, locale } = useLanguage();
  const { workspace } = useWorkspace();
  const { isOnline, dbConnected, enqueueMutation } = useSync();

  const [creditNotes, setCreditNotes] = useState<CreditNoteRow[]>([]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"" | CreditNoteStatusType>(
    ""
  );
  const [clientTypeFilter, setClientTypeFilter] = useState<"" | ClientTypeValue>(
    ""
  );
  const [loading, setLoading] = useState(true);
  const [actionError, setActionError] = useState<string | null>(null);

  const filterOfflineCreditNotes = useCallback(
    (items: CreditNoteRow[]) => {
      const q = search.trim().toLowerCase();
      return items
        .filter((cn) => {
          if (statusFilter && cn.status !== statusFilter) return false;
          if (clientTypeFilter && cn.client.type !== clientTypeFilter)
            return false;
          if (!q) return true;
          return (
            cn.creditNoteNumber.toLowerCase().includes(q) ||
            (cn.invoice?.invoiceNumber.toLowerCase().includes(q) ?? false) ||
            (cn.reason?.toLowerCase().includes(q) ?? false) ||
            cn.client.name.toLowerCase().includes(q) ||
            (cn.client.nameAr?.toLowerCase().includes(q) ?? false) ||
            cn.client.clientCode.toLowerCase().includes(q) ||
            (cn.client.email?.toLowerCase().includes(q) ?? false) ||
            (cn.client.phone?.toLowerCase().includes(q) ?? false) ||
            (cn.client.nationalId?.toLowerCase().includes(q) ?? false) ||
            (cn.client.vatNumber?.toLowerCase().includes(q) ?? false)
          );
        })
        .sort((a, b) => b.issueDate.localeCompare(a.issueDate));
    },
    [search, statusFilter, clientTypeFilter]
  );

  const fetchCreditNotes = useCallback(async () => {
    setLoading(true);
    try {
      if (!isOnline || !dbConnected) {
        const cached = await offlineDb.getCreditNotes<CreditNoteRow>();
        setCreditNotes(filterOfflineCreditNotes(cached));
        return;
      }

      const params = new URLSearchParams();
      if (search.trim()) params.set("search", search.trim());
      if (statusFilter) params.set("status", statusFilter);
      if (clientTypeFilter) params.set("clientType", clientTypeFilter);

      const res = await fetch(`/api/credit-notes?${params.toString()}`);
      const data = await res.json();
      if (!res.ok) {
        const cached = await offlineDb.getCreditNotes<CreditNoteRow>();
        setCreditNotes(filterOfflineCreditNotes(cached));
        return;
      }
      const list: CreditNoteRow[] = data.creditNotes ?? [];
      setCreditNotes(list);
      if (!search.trim() && !statusFilter && !clientTypeFilter) {
        await offlineDb.setCreditNotes(list);
      }
    } catch {
      const cached = await offlineDb.getCreditNotes<CreditNoteRow>();
      setCreditNotes(filterOfflineCreditNotes(cached));
    } finally {
      setLoading(false);
    }
  }, [
    search,
    statusFilter,
    clientTypeFilter,
    isOnline,
    dbConnected,
    filterOfflineCreditNotes,
  ]);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchCreditNotes();
    }, 150);
    return () => clearTimeout(timer);
  }, [fetchCreditNotes]);

  useEffect(() => {
    const onSync = () => fetchCreditNotes();
    window.addEventListener("erp:synced", onSync);
    return () => window.removeEventListener("erp:synced", onSync);
  }, [fetchCreditNotes]);

  const kpis = useMemo(() => {
    const primaryCurrency =
      creditNotes[0]?.currency ?? workspace.defaultCurrency ?? "SAR";
    let totalCredited = 0;
    let appliedValue = 0;
    let pendingValue = 0;

    for (const cn of creditNotes) {
      if (cn.status === "CANCELLED") continue;
      const tot = Number(cn.total) || 0;
      totalCredited += tot;
      if (cn.status === "APPLIED" || cn.status === "REFUNDED") {
        appliedValue += tot;
      } else {
        pendingValue += tot;
      }
    }

    return {
      currency: primaryCurrency,
      count: creditNotes.length,
      totalCredited,
      appliedValue,
      pendingValue,
    };
  }, [creditNotes, workspace.defaultCurrency]);

  const handleDelete = async (cn: CreditNoteRow) => {
    setActionError(null);
    if (!window.confirm(t.creditNotes.deleteConfirm)) return;

    const queueOffline = async () => {
      await offlineDb.deleteCreditNote(cn.id);
      setCreditNotes((prev) => prev.filter((row) => row.id !== cn.id));
      await enqueueMutation({
        type: "DELETE_CREDIT_NOTE",
        endpoint: `/api/credit-notes/${cn.id}`,
        method: "DELETE",
        targetId: cn.id,
        payload: {},
        label: `${t.common.delete}: ${cn.creditNoteNumber}`,
      });
    };

    try {
      if (!isOnline || !dbConnected || cn.id.startsWith("temp_")) {
        await queueOffline();
        return;
      }
      const res = await fetch(`/api/credit-notes/${cn.id}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        if (res.status === 503) {
          await queueOffline();
          return;
        }
        const data = await res.json();
        setActionError(data.error || "Failed to delete credit note.");
        return;
      }
      await offlineDb.deleteCreditNote(cn.id);
      fetchCreditNotes();
    } catch {
      await queueOffline();
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            {t.creditNotes.title}
          </h1>
          <p className="mt-1 text-base text-slate-600">
            {t.creditNotes.subtitle}
          </p>
        </div>

        <Link
          href="/sales/credit-notes/new"
          className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-emerald-700"
        >
          <FilePlus2 className="h-4 w-4" />
          <span>{t.creditNotes.newCreditNote}</span>
        </Link>
      </div>

      {actionError && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {actionError}
        </div>
      )}

      {/* KPIs */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <p className="text-sm font-medium text-slate-600">
            {t.creditNotes.kpiCount}
          </p>
          <p className="mt-1.5 text-2xl font-bold text-slate-900">
            {kpis.count}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <p className="text-sm font-medium text-slate-600">
            {t.creditNotes.kpiTotal}
          </p>
          <p className="mt-1.5 text-2xl font-bold text-slate-900">
            {formatCurrency(kpis.totalCredited, kpis.currency, locale)}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <p className="text-sm font-medium text-slate-600">
            {t.creditNotes.kpiApplied}
          </p>
          <p className="mt-1.5 text-2xl font-bold text-emerald-700">
            {formatCurrency(kpis.appliedValue, kpis.currency, locale)}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <p className="text-sm font-medium text-slate-600">
            {t.creditNotes.kpiPending}
          </p>
          <p className="mt-1.5 text-2xl font-bold text-amber-600">
            {formatCurrency(kpis.pendingValue, kpis.currency, locale)}
          </p>
        </div>
      </div>

      {/* Search by Client Name, Invoice #, Credit Note # & Filters */}
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xs lg:flex-row lg:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t.creditNotes.searchPlaceholder}
            className="w-full rounded-lg border border-slate-200 py-2 pe-3 ps-9 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {(["", "INDIVIDUAL", "BUSINESS"] as const).map((tp) => {
            const label =
              tp === ""
                ? t.clients.typeAll
                : tp === "INDIVIDUAL"
                  ? t.clients.individual
                  : t.clients.business;
            return (
              <button
                key={tp || "ALL_TYPES"}
                type="button"
                onClick={() => setClientTypeFilter(tp)}
                className={`rounded-lg px-3 py-1.5 text-sm font-semibold transition ${
                  clientTypeFilter === tp
                    ? "bg-emerald-600 text-white"
                    : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {STATUS_FILTERS.map((st) => {
            const label = st === "" ? t.common.all : t.creditNoteStatuses[st];
            return (
              <button
                key={st || "ALL"}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`rounded-lg px-3 py-1.5 text-sm font-semibold transition ${
                  statusFilter === st
                    ? "bg-slate-900 text-white"
                    : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Table */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
        {loading ? (
          <div className="p-10 text-center text-sm text-slate-500">
            {t.common.loading}
          </div>
        ) : creditNotes.length === 0 ? (
          <div className="p-12 text-center">
            <p className="text-base font-semibold text-slate-800">
              {t.creditNotes.emptyTitle}
            </p>
            <p className="mt-1 text-sm text-slate-600">
              {t.creditNotes.emptyDesc}
            </p>
            <Link
              href="/sales/credit-notes/new"
              className="mt-4 inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
            >
              <FilePlus2 className="h-4 w-4" />
              <span>{t.creditNotes.newCreditNote}</span>
            </Link>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-start text-base">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80 text-sm font-semibold uppercase tracking-wider text-slate-600">
                  <th className="px-4 py-3 text-start">
                    {t.creditNotes.creditNoteNumber}
                  </th>
                  <th className="px-4 py-3 text-start">
                    {t.creditNotes.linkedInvoice}
                  </th>
                  <th className="px-4 py-3 text-start">{t.invoices.client}</th>
                  <th className="px-4 py-3 text-start">
                    {t.creditNotes.issueDate}
                  </th>
                  <th className="px-4 py-3 text-start">
                    {t.creditNotes.reason}
                  </th>
                  <th className="px-4 py-3 text-start">{t.invoices.status}</th>
                  <th className="px-4 py-3 text-end">
                    {t.invoices.grandTotal}
                  </th>
                  <th className="px-4 py-3 text-end">{t.common.actions}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {creditNotes.map((cn) => {
                  const clientName =
                    locale === "ar" && cn.client.nameAr
                      ? cn.client.nameAr
                      : cn.client.name;
                  return (
                    <tr
                      key={cn.id}
                      className="transition-colors hover:bg-slate-50/80"
                    >
                      <td className="whitespace-nowrap px-4 py-3.5 font-mono text-sm font-bold text-slate-900">
                        <Link
                          href={`/sales/credit-notes/${cn.id}`}
                          className="text-emerald-700 hover:underline"
                        >
                          {cn.creditNoteNumber}
                        </Link>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 font-mono text-sm text-slate-700">
                        {cn.invoice ? (
                          <Link
                            href={`/sales/invoicing/invoices/${cn.invoice.id}`}
                            className="font-semibold text-sky-700 hover:underline"
                          >
                            {cn.invoice.invoiceNumber}
                          </Link>
                        ) : (
                          "—"
                        )}
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="font-medium text-slate-900">
                          {clientName}
                        </div>
                        <div className="mt-1 flex items-center gap-2 text-sm text-slate-600">
                          <span className="font-mono text-xs">
                            {cn.client.clientCode}
                          </span>
                          {cn.client.type && (
                            <span
                              className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                                cn.client.type === "INDIVIDUAL"
                                  ? "bg-sky-50 text-sky-700"
                                  : "bg-indigo-50 text-indigo-700"
                              }`}
                            >
                              {cn.client.type === "INDIVIDUAL"
                                ? t.clients.individual
                                : t.clients.business}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-slate-700">
                        {formatDate(cn.issueDate, locale)}
                      </td>
                      <td className="max-w-xs truncate px-4 py-3.5 text-sm text-slate-600">
                        {cn.reason || "—"}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5">
                        <CreditNoteStatusBadge status={cn.status} />
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-end font-semibold text-slate-900">
                        {formatCurrency(cn.total, cn.currency, locale)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-end">
                        <div className="inline-flex items-center gap-1">
                          <Link
                            href={`/sales/credit-notes/${cn.id}`}
                            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                            title={t.common.view}
                          >
                            <Eye className="h-4 w-4" />
                          </Link>
                          <button
                            type="button"
                            onClick={() => handleDelete(cn)}
                            className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600"
                            title={t.common.delete}
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
