"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Search, FilePlus2, Eye, CheckCircle2, Trash2 } from "lucide-react";
import { useLanguage } from "./LanguageProvider";
import { useWorkspace } from "./WorkspaceProvider";
import { useSync } from "./SyncProvider";
import { offlineDb } from "@/lib/offline-db";
import { StatusBadge, type InvoiceStatusType } from "./StatusBadge";
import type { ClientTypeValue } from "./ClientForm";
import { formatCurrency, formatDate } from "@/lib/format";

interface InvoiceRow {
  id: string;
  invoiceNumber: string;
  status: InvoiceStatusType;
  issueDate: string;
  dueDate: string;
  currency: string;
  total: string | number;
  paidAmount: string | number;
  client: {
    id: string;
    clientCode: string;
    type?: ClientTypeValue;
    name: string;
    nameAr: string | null;
  };
  _count?: { items: number };
}

const STATUS_FILTERS: Array<"" | InvoiceStatusType> = [
  "",
  "DRAFT",
  "SENT",
  "PAID",
  "PARTIAL",
  "OVERDUE",
  "CANCELLED",
];

export function InvoicesList() {
  const { t, locale } = useLanguage();
  const { workspace } = useWorkspace();
  const { isOnline, dbConnected, enqueueMutation } = useSync();

  const [invoices, setInvoices] = useState<InvoiceRow[]>([]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"" | InvoiceStatusType>("");
  const [clientTypeFilter, setClientTypeFilter] = useState<"" | ClientTypeValue>("");
  const [loading, setLoading] = useState(true);
  const [actionError, setActionError] = useState<string | null>(null);

  const filterOfflineInvoices = useCallback(
    (items: InvoiceRow[]) => {
      const q = search.trim().toLowerCase();
      return items
        .filter((inv) => {
          if (statusFilter && inv.status !== statusFilter) return false;
          if (clientTypeFilter && inv.client.type !== clientTypeFilter)
            return false;
          if (!q) return true;
          return (
            inv.invoiceNumber.toLowerCase().includes(q) ||
            inv.client.name.toLowerCase().includes(q) ||
            (inv.client.nameAr?.toLowerCase().includes(q) ?? false) ||
            inv.client.clientCode.toLowerCase().includes(q)
          );
        })
        .sort((a, b) => b.issueDate.localeCompare(a.issueDate));
    },
    [search, statusFilter, clientTypeFilter]
  );

  const fetchInvoices = useCallback(async () => {
    setLoading(true);
    try {
      if (!isOnline || !dbConnected) {
        const cached = await offlineDb.getInvoices<InvoiceRow>();
        setInvoices(filterOfflineInvoices(cached));
        return;
      }

      const params = new URLSearchParams();
      if (search.trim()) params.set("search", search.trim());
      if (statusFilter) params.set("status", statusFilter);
      if (clientTypeFilter) params.set("clientType", clientTypeFilter);

      const res = await fetch(`/api/invoices?${params.toString()}`);
      const data = await res.json();
      if (!res.ok) {
        const cached = await offlineDb.getInvoices<InvoiceRow>();
        setInvoices(filterOfflineInvoices(cached));
        return;
      }
      const list: InvoiceRow[] = data.invoices ?? [];
      setInvoices(list);
      if (!search.trim() && !statusFilter && !clientTypeFilter) {
        await offlineDb.setInvoices(list);
      }
    } catch {
      const cached = await offlineDb.getInvoices<InvoiceRow>();
      setInvoices(filterOfflineInvoices(cached));
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, clientTypeFilter, isOnline, dbConnected, filterOfflineInvoices]);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchInvoices();
    }, 150);
    return () => clearTimeout(timer);
  }, [fetchInvoices]);

  useEffect(() => {
    const onSync = () => fetchInvoices();
    window.addEventListener("erp:synced", onSync);
    return () => window.removeEventListener("erp:synced", onSync);
  }, [fetchInvoices]);

  const kpis = useMemo(() => {
    const primaryCurrency =
      invoices[0]?.currency ?? workspace.defaultCurrency ?? "SAR";
    let totalInvoiced = 0;
    let totalPaid = 0;
    let totalPending = 0;

    for (const inv of invoices) {
      if (inv.status === "CANCELLED") continue;
      const tot = Number(inv.total) || 0;
      const paid = Number(inv.paidAmount) || 0;
      totalInvoiced += tot;
      totalPaid += paid;
      totalPending += Math.max(0, tot - paid);
    }

    return {
      currency: primaryCurrency,
      count: invoices.length,
      totalInvoiced,
      totalPaid,
      totalPending,
    };
  }, [invoices, workspace.defaultCurrency]);

  const handleMarkPaid = async (inv: InvoiceRow) => {
    setActionError(null);

    const queueOffline = async () => {
      const updated = { ...inv, status: "PAID" as const, paidAmount: inv.total };
      await offlineDb.putInvoice(updated);
      setInvoices((prev) =>
        prev.map((row) => (row.id === inv.id ? updated : row))
      );
      await enqueueMutation({
        type: "UPDATE_INVOICE",
        endpoint: `/api/invoices/${inv.id}`,
        method: "PATCH",
        targetId: inv.id,
        payload: { status: "PAID" },
        label: `${t.invoices.markPaid}: ${inv.invoiceNumber}`,
      });
    };

    try {
      if (!isOnline || !dbConnected || inv.id.startsWith("temp_")) {
        await queueOffline();
        return;
      }

      const res = await fetch(`/api/invoices/${inv.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "PAID" }),
      });
      if (!res.ok) {
        if (res.status === 503) {
          await queueOffline();
          return;
        }
        const data = await res.json();
        setActionError(data.error || "Failed to update invoice.");
        return;
      }
      fetchInvoices();
    } catch {
      await queueOffline();
    }
  };

  const handleDelete = async (inv: InvoiceRow) => {
    setActionError(null);
    if (!window.confirm(t.invoices.deleteConfirm)) return;

    const queueOffline = async () => {
      await offlineDb.deleteInvoice(inv.id);
      setInvoices((prev) => prev.filter((row) => row.id !== inv.id));
      await enqueueMutation({
        type: "DELETE_INVOICE",
        endpoint: `/api/invoices/${inv.id}`,
        method: "DELETE",
        targetId: inv.id,
        payload: {},
        label: `${t.common.delete}: ${inv.invoiceNumber}`,
      });
    };

    try {
      if (!isOnline || !dbConnected || inv.id.startsWith("temp_")) {
        await queueOffline();
        return;
      }

      const res = await fetch(`/api/invoices/${inv.id}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        if (res.status === 503) {
          await queueOffline();
          return;
        }
        const data = await res.json();
        setActionError(data.error || "Failed to delete invoice.");
        return;
      }
      await offlineDb.deleteInvoice(inv.id);
      fetchInvoices();
    } catch {
      await queueOffline();
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            {t.invoices.title}
          </h1>
          <p className="mt-1 text-sm text-slate-500">{t.invoices.subtitle}</p>
        </div>

        <Link
          href="/sales/invoicing/invoices/new"
          className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-emerald-700"
        >
          <FilePlus2 className="h-4 w-4" />
          <span>{t.nav.createInvoice}</span>
        </Link>
      </div>

      {actionError && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {actionError}
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <p className="text-sm font-medium text-slate-600">
            {t.invoices.kpiCount}
          </p>
          <p className="mt-1.5 text-2xl font-bold text-slate-900">
            {kpis.count}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <p className="text-sm font-medium text-slate-600">
            {t.invoices.kpiTotal}
          </p>
          <p className="mt-1.5 text-2xl font-bold text-slate-900">
            {formatCurrency(kpis.totalInvoiced, kpis.currency, locale)}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <p className="text-sm font-medium text-slate-600">
            {t.invoices.kpiPaid}
          </p>
          <p className="mt-1.5 text-2xl font-bold text-emerald-700">
            {formatCurrency(kpis.totalPaid, kpis.currency, locale)}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <p className="text-sm font-medium text-slate-600">
            {t.invoices.kpiPending}
          </p>
          <p className="mt-1.5 text-2xl font-bold text-amber-600">
            {formatCurrency(kpis.totalPending, kpis.currency, locale)}
          </p>
        </div>
      </div>

      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xs lg:flex-row lg:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t.invoices.searchPlaceholder}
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
            const label = st === "" ? t.common.all : t.statuses[st];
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

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
        {loading ? (
          <div className="p-10 text-center text-sm text-slate-500">
            {t.common.loading}
          </div>
        ) : invoices.length === 0 ? (
          <div className="p-12 text-center">
            <p className="text-base font-semibold text-slate-800">
              {t.invoices.emptyTitle}
            </p>
            <p className="mt-1 text-sm text-slate-500">
              {t.invoices.emptyDesc}
            </p>
            <Link
              href="/sales/invoicing/invoices/new"
              className="mt-4 inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
            >
              <FilePlus2 className="h-4 w-4" />
              <span>{t.nav.createInvoice}</span>
            </Link>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-start text-base">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80 text-sm font-semibold uppercase tracking-wider text-slate-600">
                  <th className="px-4 py-3 text-start">
                    {t.invoices.invoiceNumber}
                  </th>
                  <th className="px-4 py-3 text-start">{t.invoices.client}</th>
                  <th className="px-4 py-3 text-start">
                    {t.invoices.issueDate}
                  </th>
                  <th className="px-4 py-3 text-start">{t.invoices.dueDate}</th>
                  <th className="px-4 py-3 text-start">{t.invoices.status}</th>
                  <th className="px-4 py-3 text-end">
                    {t.invoices.grandTotal}
                  </th>
                  <th className="px-4 py-3 text-end">{t.common.actions}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {invoices.map((inv) => {
                  const clientName =
                    locale === "ar" && inv.client.nameAr
                      ? inv.client.nameAr
                      : inv.client.name;
                  return (
                    <tr
                      key={inv.id}
                      className="transition-colors hover:bg-slate-50/80"
                    >
                      <td className="whitespace-nowrap px-4 py-3.5 font-mono text-sm font-bold text-slate-900">
                        <Link
                          href={`/sales/invoicing/invoices/${inv.id}`}
                          className="text-emerald-700 hover:underline"
                        >
                          {inv.invoiceNumber}
                        </Link>
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="font-medium text-slate-900">
                          {clientName}
                        </div>
                        <div className="mt-1 flex items-center gap-2 text-sm text-slate-600">
                          <span className="font-mono text-xs">
                            {inv.client.clientCode}
                          </span>
                          {inv.client.type && (
                            <span
                              className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                                inv.client.type === "INDIVIDUAL"
                                  ? "bg-sky-50 text-sky-700"
                                  : "bg-indigo-50 text-indigo-700"
                              }`}
                            >
                              {inv.client.type === "INDIVIDUAL"
                                ? t.clients.individual
                                : t.clients.business}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-slate-600">
                        {formatDate(inv.issueDate, locale)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-slate-600">
                        {formatDate(inv.dueDate, locale)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5">
                        <StatusBadge status={inv.status} />
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-end font-semibold text-slate-900">
                        {formatCurrency(inv.total, inv.currency, locale)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-end">
                        <div className="inline-flex items-center gap-1">
                          <Link
                            href={`/sales/invoicing/invoices/${inv.id}`}
                            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                            title={t.common.view}
                          >
                            <Eye className="h-4 w-4" />
                          </Link>
                          {inv.status !== "PAID" &&
                            inv.status !== "CANCELLED" && (
                              <button
                                type="button"
                                onClick={() => handleMarkPaid(inv)}
                                className="rounded-lg p-1.5 text-slate-500 hover:bg-emerald-50 hover:text-emerald-700"
                                title={t.invoices.markPaid}
                              >
                                <CheckCircle2 className="h-4 w-4" />
                              </button>
                            )}
                          <button
                            type="button"
                            onClick={() => handleDelete(inv)}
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
