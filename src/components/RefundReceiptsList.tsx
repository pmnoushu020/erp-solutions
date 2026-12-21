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

export type RefundPaymentStatusType =
  | "PENDING"
  | "COMPLETED"
  | "FAILED"
  | "CANCELLED";

interface RefundReceiptRow {
  id: string;
  refundNumber: string;
  paymentStatus: RefundPaymentStatusType;
  paymentMethod: string;
  refundDate: string;
  currency: string;
  amount: string | number;
  referenceNo: string | null;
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
    email?: string | null;
    phone?: string | null;
  };
}

const STATUS_BADGE_STYLES: Record<RefundPaymentStatusType, string> = {
  PENDING: "bg-amber-50 text-amber-700 ring-amber-200",
  COMPLETED: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  FAILED: "bg-rose-50 text-rose-700 ring-rose-200",
  CANCELLED: "bg-zinc-100 text-zinc-600 ring-zinc-200",
};

export function RefundReceiptsList() {
  const { t, locale } = useLanguage();
  const { workspace } = useWorkspace();
  const { isOnline, dbConnected, enqueueMutation } = useSync();

  const [refunds, setRefunds] = useState<RefundReceiptRow[]>([]);
  const [search, setSearch] = useState("");
  const [paymentStatus, setPaymentStatus] = useState<"" | RefundPaymentStatusType>("");
  const [clientTypeFilter, setClientTypeFilter] = useState<"" | ClientTypeValue>("");
  const [loading, setLoading] = useState(true);
  const [actionError, setActionError] = useState<string | null>(null);

  const filterOffline = useCallback(
    (items: RefundReceiptRow[]) => {
      const q = search.trim().toLowerCase();
      return items
        .filter((r) => {
          if (paymentStatus && r.paymentStatus !== paymentStatus) return false;
          if (clientTypeFilter && r.client.type !== clientTypeFilter)
            return false;
          if (!q) return true;
          return (
            r.refundNumber.toLowerCase().includes(q) ||
            (r.invoice?.invoiceNumber.toLowerCase().includes(q) ?? false) ||
            (r.referenceNo?.toLowerCase().includes(q) ?? false) ||
            (r.reason?.toLowerCase().includes(q) ?? false) ||
            r.client.name.toLowerCase().includes(q) ||
            (r.client.nameAr?.toLowerCase().includes(q) ?? false) ||
            r.client.clientCode.toLowerCase().includes(q) ||
            (r.client.email?.toLowerCase().includes(q) ?? false) ||
            (r.client.phone?.toLowerCase().includes(q) ?? false)
          );
        })
        .sort((a, b) => b.refundDate.localeCompare(a.refundDate));
    },
    [search, paymentStatus, clientTypeFilter]
  );

  const fetchRefunds = useCallback(async () => {
    setLoading(true);
    try {
      if (!isOnline || !dbConnected) {
        const cached = await offlineDb.getRefundReceipts<RefundReceiptRow>();
        setRefunds(filterOffline(cached));
        return;
      }

      const params = new URLSearchParams();
      if (search.trim()) params.set("search", search.trim());
      if (paymentStatus) params.set("paymentStatus", paymentStatus);
      if (clientTypeFilter) params.set("clientType", clientTypeFilter);

      const res = await fetch(`/api/refund-receipts?${params.toString()}`);
      const data = await res.json();
      if (!res.ok) {
        const cached = await offlineDb.getRefundReceipts<RefundReceiptRow>();
        setRefunds(filterOffline(cached));
        return;
      }
      const list: RefundReceiptRow[] = data.refundReceipts ?? [];
      setRefunds(list);
      if (!search.trim() && !paymentStatus && !clientTypeFilter) {
        await offlineDb.setRefundReceipts(list);
      }
    } catch {
      const cached = await offlineDb.getRefundReceipts<RefundReceiptRow>();
      setRefunds(filterOffline(cached));
    } finally {
      setLoading(false);
    }
  }, [search, paymentStatus, clientTypeFilter, isOnline, dbConnected, filterOffline]);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchRefunds();
    }, 150);
    return () => clearTimeout(timer);
  }, [fetchRefunds]);

  useEffect(() => {
    const onSync = () => fetchRefunds();
    window.addEventListener("erp:synced", onSync);
    return () => window.removeEventListener("erp:synced", onSync);
  }, [fetchRefunds]);

  const kpis = useMemo(() => {
    const primaryCurrency =
      refunds[0]?.currency ?? workspace.defaultCurrency ?? "SAR";
    let totalRefunded = 0;
    let completed = 0;
    let pending = 0;

    for (const r of refunds) {
      if (r.paymentStatus === "CANCELLED" || r.paymentStatus === "FAILED")
        continue;
      const amt = Number(r.amount) || 0;
      totalRefunded += amt;
      if (r.paymentStatus === "COMPLETED") completed += amt;
      else pending += amt;
    }

    return {
      currency: primaryCurrency,
      count: refunds.length,
      totalRefunded,
      completed,
      pending,
    };
  }, [refunds, workspace.defaultCurrency]);

  const handleDelete = async (row: RefundReceiptRow) => {
    setActionError(null);
    if (!window.confirm(t.refundReceipts.deleteConfirm)) return;

    const queueOffline = async () => {
      await offlineDb.deleteRefundReceipt(row.id);
      setRefunds((prev) => prev.filter((item) => item.id !== row.id));
      await enqueueMutation({
        type: "DELETE_REFUND_RECEIPT",
        endpoint: `/api/refund-receipts/${row.id}`,
        method: "DELETE",
        targetId: row.id,
        payload: {},
        label: `${t.common.delete}: ${row.refundNumber}`,
      });
    };

    try {
      if (!isOnline || !dbConnected || row.id.startsWith("temp_")) {
        await queueOffline();
        return;
      }
      const res = await fetch(`/api/refund-receipts/${row.id}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        if (res.status === 503) {
          await queueOffline();
          return;
        }
        const data = await res.json();
        setActionError(data.error || "Failed to delete refund receipt.");
        return;
      }
      await offlineDb.deleteRefundReceipt(row.id);
      fetchRefunds();
    } catch {
      await queueOffline();
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            {t.refundReceipts.title}
          </h1>
          <p className="mt-1 text-base text-slate-600">
            {t.refundReceipts.subtitle}
          </p>
        </div>

        <Link
          href="/sales/refund-receipts/new"
          className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-emerald-700"
        >
          <FilePlus2 className="h-4 w-4" />
          <span>{t.refundReceipts.newRefund}</span>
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
            {t.refundReceipts.kpiCount}
          </p>
          <p className="mt-1.5 text-2xl font-bold text-slate-900">
            {kpis.count}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <p className="text-sm font-medium text-slate-600">
            {t.refundReceipts.kpiTotal}
          </p>
          <p className="mt-1.5 text-2xl font-bold text-slate-900">
            {formatCurrency(kpis.totalRefunded, kpis.currency, locale)}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <p className="text-sm font-medium text-slate-600">
            {t.refundReceipts.kpiCompleted}
          </p>
          <p className="mt-1.5 text-2xl font-bold text-emerald-700">
            {formatCurrency(kpis.completed, kpis.currency, locale)}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <p className="text-sm font-medium text-slate-600">
            {t.refundReceipts.kpiPending}
          </p>
          <p className="mt-1.5 text-2xl font-bold text-amber-600">
            {formatCurrency(kpis.pending, kpis.currency, locale)}
          </p>
        </div>
      </div>

      {/* Search + Payment Status Dropdown + Client Type */}
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xs lg:flex-row lg:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t.refundReceipts.searchPlaceholder}
            className="w-full rounded-lg border border-slate-200 py-2 pe-3 ps-9 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
          />
        </div>

        <div>
          <select
            value={paymentStatus}
            onChange={(e) =>
              setPaymentStatus(e.target.value as "" | RefundPaymentStatusType)
            }
            aria-label={t.refundReceipts.paymentStatusLabel}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-800 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 lg:w-52"
          >
            <option value="">{t.refundReceipts.allPaymentStatuses}</option>
            <option value="PENDING">{t.refundReceipts.statuses.PENDING}</option>
            <option value="COMPLETED">
              {t.refundReceipts.statuses.COMPLETED}
            </option>
            <option value="FAILED">{t.refundReceipts.statuses.FAILED}</option>
            <option value="CANCELLED">
              {t.refundReceipts.statuses.CANCELLED}
            </option>
          </select>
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
      </div>

      {/* Table */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
        {loading ? (
          <div className="p-10 text-center text-sm text-slate-500">
            {t.common.loading}
          </div>
        ) : refunds.length === 0 ? (
          <div className="p-12 text-center">
            <p className="text-base font-semibold text-slate-800">
              {t.refundReceipts.emptyTitle}
            </p>
            <p className="mt-1 text-sm text-slate-600">
              {t.refundReceipts.emptyDesc}
            </p>
            <Link
              href="/sales/refund-receipts/new"
              className="mt-4 inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
            >
              <FilePlus2 className="h-4 w-4" />
              <span>{t.refundReceipts.newRefund}</span>
            </Link>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-start text-base">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80 text-sm font-semibold uppercase tracking-wider text-slate-600">
                  <th className="px-4 py-3 text-start">
                    {t.refundReceipts.refundNumber}
                  </th>
                  <th className="px-4 py-3 text-start">
                    {t.creditNotes.linkedInvoice}
                  </th>
                  <th className="px-4 py-3 text-start">{t.invoices.client}</th>
                  <th className="px-4 py-3 text-start">
                    {t.refundReceipts.refundDate}
                  </th>
                  <th className="px-4 py-3 text-start">
                    {t.refundReceipts.paymentMethod}
                  </th>
                  <th className="px-4 py-3 text-start">
                    {t.refundReceipts.paymentStatusLabel}
                  </th>
                  <th className="px-4 py-3 text-end">
                    {t.refundReceipts.amount}
                  </th>
                  <th className="px-4 py-3 text-end">{t.common.actions}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {refunds.map((row) => {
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
                          href={`/sales/refund-receipts/${row.id}`}
                          className="text-emerald-700 hover:underline"
                        >
                          {row.refundNumber}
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
                        {formatDate(row.refundDate, locale)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-sm text-slate-700">
                        {methodLabel}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5">
                        <span
                          className={`inline-flex items-center rounded-full px-3 py-1 text-sm font-semibold ring-1 ring-inset ${
                            STATUS_BADGE_STYLES[row.paymentStatus] ??
                            STATUS_BADGE_STYLES.PENDING
                          }`}
                        >
                          {t.refundReceipts.statuses[row.paymentStatus]}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-end font-semibold text-slate-900">
                        {formatCurrency(row.amount, row.currency, locale)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-end">
                        <div className="inline-flex items-center gap-1">
                          <Link
                            href={`/sales/refund-receipts/${row.id}`}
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
