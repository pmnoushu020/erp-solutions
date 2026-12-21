"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Search,
  FilePlus2,
  Eye,
  Play,
  Trash2,
} from "lucide-react";
import { useLanguage } from "./LanguageProvider";
import { useWorkspace } from "./WorkspaceProvider";
import { useSync } from "./SyncProvider";
import { offlineDb } from "@/lib/offline-db";
import type { ClientTypeValue } from "./ClientForm";
import { formatCurrency, formatDate } from "@/lib/format";

export type RecurringStatusType =
  | "ACTIVE"
  | "PAUSED"
  | "COMPLETED"
  | "CANCELLED";

export type RecurringFrequencyType =
  | "WEEKLY"
  | "MONTHLY"
  | "QUARTERLY"
  | "YEARLY";

interface RecurringRow {
  id: string;
  recurringNumber: string;
  subscriptionName: string;
  frequency: RecurringFrequencyType;
  status: RecurringStatusType;
  startDate: string;
  nextRunDate: string;
  endDate: string | null;
  currency: string;
  total: string | number;
  client: {
    id: string;
    clientCode: string;
    type?: ClientTypeValue;
    name: string;
    nameAr: string | null;
    email?: string | null;
    phone?: string | null;
  };
}

const STATUS_FILTERS: Array<"" | RecurringStatusType> = [
  "",
  "ACTIVE",
  "PAUSED",
  "COMPLETED",
  "CANCELLED",
];

const STATUS_BADGE: Record<RecurringStatusType, string> = {
  ACTIVE: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  PAUSED: "bg-amber-50 text-amber-700 ring-amber-200",
  COMPLETED: "bg-indigo-50 text-indigo-700 ring-indigo-200",
  CANCELLED: "bg-zinc-100 text-zinc-600 ring-zinc-200",
};

export function RecurringInvoicesList() {
  const router = useRouter();
  const { t, locale } = useLanguage();
  const { workspace } = useWorkspace();
  const { isOnline, dbConnected, enqueueMutation } = useSync();

  const [items, setItems] = useState<RecurringRow[]>([]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"" | RecurringStatusType>(
    ""
  );
  const [clientTypeFilter, setClientTypeFilter] = useState<"" | ClientTypeValue>(
    ""
  );
  const [loading, setLoading] = useState(true);
  const [actionError, setActionError] = useState<string | null>(null);
  const [generatingId, setGeneratingId] = useState<string | null>(null);

  const filterOffline = useCallback(
    (rows: RecurringRow[]) => {
      const q = search.trim().toLowerCase();
      return rows
        .filter((r) => {
          if (statusFilter && r.status !== statusFilter) return false;
          if (clientTypeFilter && r.client.type !== clientTypeFilter)
            return false;
          if (!q) return true;
          return (
            r.recurringNumber.toLowerCase().includes(q) ||
            r.subscriptionName.toLowerCase().includes(q) ||
            r.client.name.toLowerCase().includes(q) ||
            (r.client.nameAr?.toLowerCase().includes(q) ?? false) ||
            r.client.clientCode.toLowerCase().includes(q) ||
            (r.client.email?.toLowerCase().includes(q) ?? false) ||
            (r.client.phone?.toLowerCase().includes(q) ?? false)
          );
        })
        .sort((a, b) => a.nextRunDate.localeCompare(b.nextRunDate));
    },
    [search, statusFilter, clientTypeFilter]
  );

  const fetchItems = useCallback(async () => {
    setLoading(true);
    try {
      if (!isOnline || !dbConnected) {
        const cached = await offlineDb.getRecurringInvoices<RecurringRow>();
        setItems(filterOffline(cached));
        return;
      }

      const params = new URLSearchParams();
      if (search.trim()) params.set("search", search.trim());
      if (statusFilter) params.set("status", statusFilter);
      if (clientTypeFilter) params.set("clientType", clientTypeFilter);

      const res = await fetch(`/api/recurring-invoices?${params.toString()}`);
      const data = await res.json();
      if (!res.ok) {
        const cached = await offlineDb.getRecurringInvoices<RecurringRow>();
        setItems(filterOffline(cached));
        return;
      }
      const list: RecurringRow[] = data.recurringInvoices ?? [];
      setItems(list);
      if (!search.trim() && !statusFilter && !clientTypeFilter) {
        await offlineDb.setRecurringInvoices(list);
      }
    } catch {
      const cached = await offlineDb.getRecurringInvoices<RecurringRow>();
      setItems(filterOffline(cached));
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, clientTypeFilter, isOnline, dbConnected, filterOffline]);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchItems();
    }, 150);
    return () => clearTimeout(timer);
  }, [fetchItems]);

  useEffect(() => {
    const onSync = () => fetchItems();
    window.addEventListener("erp:synced", onSync);
    return () => window.removeEventListener("erp:synced", onSync);
  }, [fetchItems]);

  const kpis = useMemo(() => {
    const primaryCurrency =
      items[0]?.currency ?? workspace.defaultCurrency ?? "SAR";
    let activeValue = 0;
    let pausedCount = 0;
    let activeCount = 0;

    for (const r of items) {
      if (r.status === "ACTIVE") {
        activeValue += Number(r.total) || 0;
        activeCount++;
      } else if (r.status === "PAUSED") {
        pausedCount++;
      }
    }

    return {
      currency: primaryCurrency,
      count: items.length,
      activeValue,
      pausedCount,
      activeCount,
    };
  }, [items, workspace.defaultCurrency]);

  const handleGenerateNow = async (row: RecurringRow) => {
    setActionError(null);
    if (!isOnline || !dbConnected || row.id.startsWith("temp_")) {
      setActionError("Please connect online and sync before generating an invoice.");
      return;
    }
    setGeneratingId(row.id);
    try {
      const res = await fetch(`/api/recurring-invoices/${row.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "generate_invoice" }),
      });
      const data = await res.json();
      if (!res.ok) {
        setActionError(data.error || "Failed to generate invoice.");
        return;
      }
      if (data.invoice?.id) {
        router.push(`/sales/invoicing/invoices/${data.invoice.id}`);
      } else {
        fetchItems();
      }
    } catch {
      setActionError("Network error while generating invoice.");
    } finally {
      setGeneratingId(null);
    }
  };

  const handleDelete = async (row: RecurringRow) => {
    setActionError(null);
    if (!window.confirm(t.recurringInvoices.deleteConfirm)) return;

    const queueOffline = async () => {
      await offlineDb.deleteRecurringInvoice(row.id);
      setItems((prev) => prev.filter((item) => item.id !== row.id));
      await enqueueMutation({
        type: "DELETE_RECURRING_INVOICE",
        endpoint: `/api/recurring-invoices/${row.id}`,
        method: "DELETE",
        targetId: row.id,
        payload: {},
        label: `${t.common.delete}: ${row.subscriptionName}`,
      });
    };

    try {
      if (!isOnline || !dbConnected || row.id.startsWith("temp_")) {
        await queueOffline();
        return;
      }
      const res = await fetch(`/api/recurring-invoices/${row.id}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        if (res.status === 503) {
          await queueOffline();
          return;
        }
        const data = await res.json();
        setActionError(data.error || "Failed to delete recurring schedule.");
        return;
      }
      await offlineDb.deleteRecurringInvoice(row.id);
      fetchItems();
    } catch {
      await queueOffline();
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            {t.recurringInvoices.title}
          </h1>
          <p className="mt-1 text-base text-slate-600">
            {t.recurringInvoices.subtitle}
          </p>
        </div>

        <Link
          href="/sales/recurring-invoices/new"
          className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-emerald-700"
        >
          <FilePlus2 className="h-4 w-4" />
          <span>{t.recurringInvoices.newRecurring}</span>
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
            {t.recurringInvoices.kpiCount}
          </p>
          <p className="mt-1.5 text-2xl font-bold text-slate-900">
            {kpis.count}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <p className="text-sm font-medium text-slate-600">
            {t.recurringInvoices.kpiActive}
          </p>
          <p className="mt-1.5 text-2xl font-bold text-emerald-700">
            {formatCurrency(kpis.activeValue, kpis.currency, locale)}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <p className="text-sm font-medium text-slate-600">
            {t.recurringInvoices.kpiNextDue}
          </p>
          <p className="mt-1.5 text-2xl font-bold text-slate-900">
            {kpis.activeCount}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <p className="text-sm font-medium text-slate-600">
            {t.recurringInvoices.kpiPaused}
          </p>
          <p className="mt-1.5 text-2xl font-bold text-amber-600">
            {kpis.pausedCount}
          </p>
        </div>
      </div>

      {/* Search by Client / Subscription Name */}
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xs lg:flex-row lg:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t.recurringInvoices.searchPlaceholder}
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
            const label =
              st === "" ? t.common.all : t.recurringInvoices.statuses[st];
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
        ) : items.length === 0 ? (
          <div className="p-12 text-center">
            <p className="text-base font-semibold text-slate-800">
              {t.recurringInvoices.emptyTitle}
            </p>
            <p className="mt-1 text-sm text-slate-600">
              {t.recurringInvoices.emptyDesc}
            </p>
            <Link
              href="/sales/recurring-invoices/new"
              className="mt-4 inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
            >
              <FilePlus2 className="h-4 w-4" />
              <span>{t.recurringInvoices.newRecurring}</span>
            </Link>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-start text-base">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80 text-sm font-semibold uppercase tracking-wider text-slate-600">
                  <th className="px-4 py-3 text-start">
                    {t.recurringInvoices.recurringNumber}
                  </th>
                  <th className="px-4 py-3 text-start">
                    {t.recurringInvoices.subscriptionName}
                  </th>
                  <th className="px-4 py-3 text-start">{t.invoices.client}</th>
                  <th className="px-4 py-3 text-start">
                    {t.recurringInvoices.frequency}
                  </th>
                  <th className="px-4 py-3 text-start">
                    {t.recurringInvoices.nextRunDate}
                  </th>
                  <th className="px-4 py-3 text-start">{t.invoices.status}</th>
                  <th className="px-4 py-3 text-end">
                    {t.invoices.grandTotal}
                  </th>
                  <th className="px-4 py-3 text-end">{t.common.actions}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((row) => {
                  const clientName =
                    locale === "ar" && row.client.nameAr
                      ? row.client.nameAr
                      : row.client.name;
                  return (
                    <tr
                      key={row.id}
                      className="transition-colors hover:bg-slate-50/80"
                    >
                      <td className="whitespace-nowrap px-4 py-3.5 font-mono text-sm font-bold text-slate-900">
                        <Link
                          href={`/sales/recurring-invoices/${row.id}`}
                          className="text-emerald-700 hover:underline"
                        >
                          {row.recurringNumber}
                        </Link>
                      </td>
                      <td className="px-4 py-3.5 font-semibold text-slate-900">
                        {row.subscriptionName}
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="font-medium text-slate-900">
                          {clientName}
                        </div>
                        <div className="mt-1 flex items-center gap-2 text-sm text-slate-600">
                          <span className="font-mono text-xs">
                            {row.client.clientCode}
                          </span>
                          {row.client.type && (
                            <span
                              className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                                row.client.type === "INDIVIDUAL"
                                  ? "bg-sky-50 text-sky-700"
                                  : "bg-indigo-50 text-indigo-700"
                              }`}
                            >
                              {row.client.type === "INDIVIDUAL"
                                ? t.clients.individual
                                : t.clients.business}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-sm font-medium text-slate-700">
                        {t.recurringInvoices.frequencies[row.frequency]}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-slate-700">
                        {formatDate(row.nextRunDate, locale)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5">
                        <span
                          className={`inline-flex items-center rounded-full px-3 py-1 text-sm font-semibold ring-1 ring-inset ${
                            STATUS_BADGE[row.status] ?? STATUS_BADGE.ACTIVE
                          }`}
                        >
                          {t.recurringInvoices.statuses[row.status]}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-end font-semibold text-slate-900">
                        {formatCurrency(row.total, row.currency, locale)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-end">
                        <div className="inline-flex items-center gap-1">
                          <Link
                            href={`/sales/recurring-invoices/${row.id}`}
                            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                            title={t.common.view}
                          >
                            <Eye className="h-4 w-4" />
                          </Link>
                          {row.status === "ACTIVE" && (
                            <button
                              type="button"
                              disabled={generatingId === row.id}
                              onClick={() => handleGenerateNow(row)}
                              className="rounded-lg p-1.5 text-slate-500 hover:bg-emerald-50 hover:text-emerald-700 disabled:opacity-50"
                              title={t.recurringInvoices.generateNow}
                            >
                              <Play className="h-4 w-4" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => handleDelete(row)}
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
