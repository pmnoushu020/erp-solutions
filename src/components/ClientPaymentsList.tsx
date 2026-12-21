"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Search, FilePlus2, Eye, Trash2 } from "lucide-react";
import { useLanguage } from "./LanguageProvider";
import { useWorkspace } from "./WorkspaceProvider";
import { useSync } from "./SyncProvider";
import { offlineDb } from "@/lib/offline-db";
import type { ClientTypeValue } from "./ClientForm";
import { formatCurrency, formatDate } from "@/lib/format";

export type ClientPaymentStatusType =
  | "PENDING"
  | "COMPLETED"
  | "FAILED"
  | "REVERSED";

interface ClientPaymentRow {
  id: string;
  paymentNumber: string;
  status: ClientPaymentStatusType;
  paymentMethod: string;
  paymentDate: string;
  currency: string;
  amount: string | number;
  referenceNo: string | null;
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
    email?: string | null;
    phone?: string | null;
  };
}

const STATUS_FILTERS: Array<"" | ClientPaymentStatusType> = [
  "",
  "COMPLETED",
  "PENDING",
  "FAILED",
  "REVERSED",
];

const STATUS_BADGE: Record<ClientPaymentStatusType, string> = {
  COMPLETED: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  PENDING: "bg-amber-50 text-amber-700 ring-amber-200",
  FAILED: "bg-rose-50 text-rose-700 ring-rose-200",
  REVERSED: "bg-zinc-100 text-zinc-600 ring-zinc-200",
};

export function ClientPaymentsList() {
  const { t, locale } = useLanguage();
  const { workspace } = useWorkspace();
  const { isOnline, dbConnected, enqueueMutation } = useSync();

  const [payments, setPayments] = useState<ClientPaymentRow[]>([]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"" | ClientPaymentStatusType>(
    ""
  );
  const [clientTypeFilter, setClientTypeFilter] = useState<"" | ClientTypeValue>(
    ""
  );
  const [loading, setLoading] = useState(true);
  const [actionError, setActionError] = useState<string | null>(null);

  const filterOffline = useCallback(
    (items: ClientPaymentRow[]) => {
      const q = search.trim().toLowerCase();
      return items
        .filter((p) => {
          if (statusFilter && p.status !== statusFilter) return false;
          if (clientTypeFilter && p.client.type !== clientTypeFilter)
            return false;
          if (!q) return true;
          return (
            p.paymentNumber.toLowerCase().includes(q) ||
            (p.invoice?.invoiceNumber.toLowerCase().includes(q) ?? false) ||
            (p.referenceNo?.toLowerCase().includes(q) ?? false) ||
            p.client.name.toLowerCase().includes(q) ||
            (p.client.nameAr?.toLowerCase().includes(q) ?? false) ||
            p.client.clientCode.toLowerCase().includes(q) ||
            (p.client.email?.toLowerCase().includes(q) ?? false) ||
            (p.client.phone?.toLowerCase().includes(q) ?? false)
          );
        })
        .sort((a, b) => b.paymentDate.localeCompare(a.paymentDate));
    },
    [search, statusFilter, clientTypeFilter]
  );

  const fetchPayments = useCallback(async () => {
    setLoading(true);
    try {
      if (!isOnline || !dbConnected) {
        const cached = await offlineDb.getClientPayments<ClientPaymentRow>();
        setPayments(filterOffline(cached));
        return;
      }

      const params = new URLSearchParams();
      if (search.trim()) params.set("search", search.trim());
      if (statusFilter) params.set("status", statusFilter);
      if (clientTypeFilter) params.set("clientType", clientTypeFilter);

      const res = await fetch(`/api/client-payments?${params.toString()}`);
      const data = await res.json();
      if (!res.ok) {
        const cached = await offlineDb.getClientPayments<ClientPaymentRow>();
        setPayments(filterOffline(cached));
        return;
      }
      const list: ClientPaymentRow[] = data.clientPayments ?? [];
      setPayments(list);
      if (!search.trim() && !statusFilter && !clientTypeFilter) {
        await offlineDb.setClientPayments(list);
      }
    } catch {
      const cached = await offlineDb.getClientPayments<ClientPaymentRow>();
      setPayments(filterOffline(cached));
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, clientTypeFilter, isOnline, dbConnected, filterOffline]);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchPayments();
    }, 150);
    return () => clearTimeout(timer);
  }, [fetchPayments]);

  useEffect(() => {
    const onSync = () => fetchPayments();
    window.addEventListener("erp:synced", onSync);
    return () => window.removeEventListener("erp:synced", onSync);
  }, [fetchPayments]);

  const kpis = useMemo(() => {
    const primaryCurrency =
      payments[0]?.currency ?? workspace.defaultCurrency ?? "SAR";
    let totalCollected = 0;
    let completed = 0;
    let pending = 0;

    for (const p of payments) {
      if (p.status === "FAILED" || p.status === "REVERSED") continue;
      const amt = Number(p.amount) || 0;
      totalCollected += amt;
      if (p.status === "COMPLETED") completed += amt;
      else pending += amt;
    }

    return {
      currency: primaryCurrency,
      count: payments.length,
      totalCollected,
      completed,
      pending,
    };
  }, [payments, workspace.defaultCurrency]);

  const handleDelete = async (row: ClientPaymentRow) => {
    setActionError(null);
    if (!window.confirm(t.clientPayments.deleteConfirm)) return;

    const queueOffline = async () => {
      await offlineDb.deleteClientPayment(row.id);
      setPayments((prev) => prev.filter((item) => item.id !== row.id));
      await enqueueMutation({
        type: "DELETE_CLIENT_PAYMENT",
        endpoint: `/api/client-payments/${row.id}`,
        method: "DELETE",
        targetId: row.id,
        payload: {},
        label: `${t.common.delete}: ${row.paymentNumber}`,
      });
    };

    try {
      if (!isOnline || !dbConnected || row.id.startsWith("temp_")) {
        await queueOffline();
        return;
      }
      const res = await fetch(`/api/client-payments/${row.id}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        if (res.status === 503) {
          await queueOffline();
          return;
        }
        const data = await res.json();
        setActionError(data.error || "Failed to delete payment.");
        return;
      }
      await offlineDb.deleteClientPayment(row.id);
      fetchPayments();
    } catch {
      await queueOffline();
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            {t.clientPayments.title}
          </h1>
          <p className="mt-1 text-base text-slate-600">
            {t.clientPayments.subtitle}
          </p>
        </div>

        <Link
          href="/sales/client-payments/new"
          className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-emerald-700"
        >
          <FilePlus2 className="h-4 w-4" />
          <span>{t.clientPayments.newPayment}</span>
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
            {t.clientPayments.kpiCount}
          </p>
          <p className="mt-1.5 text-2xl font-bold text-slate-900">
            {kpis.count}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <p className="text-sm font-medium text-slate-600">
            {t.clientPayments.kpiTotal}
          </p>
          <p className="mt-1.5 text-2xl font-bold text-slate-900">
            {formatCurrency(kpis.totalCollected, kpis.currency, locale)}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <p className="text-sm font-medium text-slate-600">
            {t.clientPayments.kpiCompleted}
          </p>
          <p className="mt-1.5 text-2xl font-bold text-emerald-700">
            {formatCurrency(kpis.completed, kpis.currency, locale)}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <p className="text-sm font-medium text-slate-600">
            {t.clientPayments.kpiPending}
          </p>
          <p className="mt-1.5 text-2xl font-bold text-amber-600">
            {formatCurrency(kpis.pending, kpis.currency, locale)}
          </p>
        </div>
      </div>

      {/* Search by Invoice Number, Client, or Payment No. */}
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xs lg:flex-row lg:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t.clientPayments.searchPlaceholder}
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
              st === "" ? t.common.all : t.clientPayments.statuses[st];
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
        ) : payments.length === 0 ? (
          <div className="p-12 text-center">
            <p className="text-base font-semibold text-slate-800">
              {t.clientPayments.emptyTitle}
            </p>
            <p className="mt-1 text-sm text-slate-600">
              {t.clientPayments.emptyDesc}
            </p>
            <Link
              href="/sales/client-payments/new"
              className="mt-4 inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
            >
              <FilePlus2 className="h-4 w-4" />
              <span>{t.clientPayments.newPayment}</span>
            </Link>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-start text-base">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80 text-sm font-semibold uppercase tracking-wider text-slate-600">
                  <th className="px-4 py-3 text-start">
                    {t.clientPayments.paymentNumber}
                  </th>
                  <th className="px-4 py-3 text-start">
                    {t.creditNotes.linkedInvoice}
                  </th>
                  <th className="px-4 py-3 text-start">{t.invoices.client}</th>
                  <th className="px-4 py-3 text-start">
                    {t.clientPayments.paymentDate}
                  </th>
                  <th className="px-4 py-3 text-start">
                    {t.clientPayments.paymentMethod}
                  </th>
                  <th className="px-4 py-3 text-start">{t.invoices.status}</th>
                  <th className="px-4 py-3 text-end">
                    {t.clientPayments.amount}
                  </th>
                  <th className="px-4 py-3 text-end">{t.common.actions}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {payments.map((row) => {
                  const clientName =
                    locale === "ar" && row.client.nameAr
                      ? row.client.nameAr
                      : row.client.name;
                  const methodLabel =
                    t.paymentMethods[
                      row.paymentMethod as keyof typeof t.paymentMethods
                    ] ?? row.paymentMethod;
                  return (
                    <tr
                      key={row.id}
                      className="transition-colors hover:bg-slate-50/80"
                    >
                      <td className="whitespace-nowrap px-4 py-3.5 font-mono text-sm font-bold text-slate-900">
                        <Link
                          href={`/sales/client-payments/${row.id}`}
                          className="text-emerald-700 hover:underline"
                        >
                          {row.paymentNumber}
                        </Link>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 font-mono text-sm text-slate-700">
                        {row.invoice ? (
                          <Link
                            href={`/sales/invoicing/invoices/${row.invoice.id}`}
                            className="font-semibold text-sky-700 hover:underline"
                          >
                            {row.invoice.invoiceNumber}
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
                      <td className="whitespace-nowrap px-4 py-3.5 text-slate-700">
                        {formatDate(row.paymentDate, locale)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-sm text-slate-700">
                        {methodLabel}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5">
                        <span
                          className={`inline-flex items-center rounded-full px-3 py-1 text-sm font-semibold ring-1 ring-inset ${
                            STATUS_BADGE[row.status] ?? STATUS_BADGE.COMPLETED
                          }`}
                        >
                          {t.clientPayments.statuses[row.status]}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-end font-semibold text-slate-900">
                        {formatCurrency(row.amount, row.currency, locale)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-end">
                        <div className="inline-flex items-center gap-1">
                          <Link
                            href={`/sales/client-payments/${row.id}`}
                            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                            title={t.common.view}
                          >
                            <Eye className="h-4 w-4" />
                          </Link>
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
