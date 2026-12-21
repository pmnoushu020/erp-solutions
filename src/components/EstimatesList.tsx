"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Search,
  FilePlus2,
  Eye,
  FileCheck2,
  Trash2,
} from "lucide-react";
import { useLanguage } from "./LanguageProvider";
import { useWorkspace } from "./WorkspaceProvider";
import { useSync } from "./SyncProvider";
import { offlineDb } from "@/lib/offline-db";
import {
  EstimateStatusBadge,
  type EstimateStatusType,
} from "./EstimateStatusBadge";
import type { ClientTypeValue } from "./ClientForm";
import { formatCurrency, formatDate } from "@/lib/format";

interface EstimateRow {
  id: string;
  estimateNumber: string;
  status: EstimateStatusType;
  issueDate: string;
  expiryDate: string;
  currency: string;
  total: string | number;
  convertedInvoiceId?: string | null;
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

const STATUS_FILTERS: Array<"" | EstimateStatusType> = [
  "",
  "DRAFT",
  "SENT",
  "ACCEPTED",
  "CONVERTED",
  "REJECTED",
  "EXPIRED",
];

export function EstimatesList() {
  const router = useRouter();
  const { t, locale } = useLanguage();
  const { workspace } = useWorkspace();
  const { isOnline, dbConnected, enqueueMutation } = useSync();

  const [estimates, setEstimates] = useState<EstimateRow[]>([]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"" | EstimateStatusType>("");
  const [clientTypeFilter, setClientTypeFilter] = useState<"" | ClientTypeValue>("");
  const [loading, setLoading] = useState(true);
  const [actionError, setActionError] = useState<string | null>(null);
  const [convertingId, setConvertingId] = useState<string | null>(null);

  const filterOfflineEstimates = useCallback(
    (items: EstimateRow[]) => {
      const q = search.trim().toLowerCase();
      return items
        .filter((est) => {
          if (statusFilter && est.status !== statusFilter) return false;
          if (clientTypeFilter && est.client.type !== clientTypeFilter)
            return false;
          if (!q) return true;
          return (
            est.estimateNumber.toLowerCase().includes(q) ||
            est.client.name.toLowerCase().includes(q) ||
            (est.client.nameAr?.toLowerCase().includes(q) ?? false) ||
            est.client.clientCode.toLowerCase().includes(q) ||
            (est.client.email?.toLowerCase().includes(q) ?? false) ||
            (est.client.phone?.toLowerCase().includes(q) ?? false) ||
            (est.client.nationalId?.toLowerCase().includes(q) ?? false) ||
            (est.client.vatNumber?.toLowerCase().includes(q) ?? false)
          );
        })
        .sort((a, b) => b.issueDate.localeCompare(a.issueDate));
    },
    [search, statusFilter, clientTypeFilter]
  );

  const fetchEstimates = useCallback(async () => {
    setLoading(true);
    try {
      if (!isOnline || !dbConnected) {
        const cached = await offlineDb.getEstimates<EstimateRow>();
        setEstimates(filterOfflineEstimates(cached));
        return;
      }

      const params = new URLSearchParams();
      if (search.trim()) params.set("search", search.trim());
      if (statusFilter) params.set("status", statusFilter);
      if (clientTypeFilter) params.set("clientType", clientTypeFilter);

      const res = await fetch(`/api/estimates?${params.toString()}`);
      const data = await res.json();
      if (!res.ok) {
        const cached = await offlineDb.getEstimates<EstimateRow>();
        setEstimates(filterOfflineEstimates(cached));
        return;
      }
      const list: EstimateRow[] = data.estimates ?? [];
      setEstimates(list);
      if (!search.trim() && !statusFilter && !clientTypeFilter) {
        await offlineDb.setEstimates(list);
      }
    } catch {
      const cached = await offlineDb.getEstimates<EstimateRow>();
      setEstimates(filterOfflineEstimates(cached));
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, clientTypeFilter, isOnline, dbConnected, filterOfflineEstimates]);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchEstimates();
    }, 150);
    return () => clearTimeout(timer);
  }, [fetchEstimates]);

  useEffect(() => {
    const onSync = () => fetchEstimates();
    window.addEventListener("erp:synced", onSync);
    return () => window.removeEventListener("erp:synced", onSync);
  }, [fetchEstimates]);

  const kpis = useMemo(() => {
    const primaryCurrency =
      estimates[0]?.currency ?? workspace.defaultCurrency ?? "SAR";
    let totalValue = 0;
    let acceptedValue = 0;
    let pendingValue = 0;

    for (const est of estimates) {
      if (est.status === "REJECTED" || est.status === "EXPIRED") continue;
      const tot = Number(est.total) || 0;
      totalValue += tot;
      if (est.status === "ACCEPTED" || est.status === "CONVERTED") {
        acceptedValue += tot;
      } else {
        pendingValue += tot;
      }
    }

    return {
      currency: primaryCurrency,
      count: estimates.length,
      totalValue,
      acceptedValue,
      pendingValue,
    };
  }, [estimates, workspace.defaultCurrency]);

  const handleConvert = async (est: EstimateRow) => {
    setActionError(null);
    if (!isOnline || !dbConnected || est.id.startsWith("temp_")) {
      setActionError("Please connect online and sync before converting an estimate to an invoice.");
      return;
    }
    setConvertingId(est.id);
    try {
      const res = await fetch(`/api/estimates/${est.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "convert_to_invoice" }),
      });
      const data = await res.json();
      if (!res.ok) {
        setActionError(data.error || "Failed to convert estimate.");
        return;
      }
      if (data.invoice?.id) {
        router.push(`/sales/invoicing/invoices/${data.invoice.id}`);
      } else {
        fetchEstimates();
      }
    } catch {
      setActionError("Network error while converting estimate.");
    } finally {
      setConvertingId(null);
    }
  };

  const handleDelete = async (est: EstimateRow) => {
    setActionError(null);
    if (!window.confirm(t.estimates.deleteConfirm)) return;

    const queueOffline = async () => {
      await offlineDb.deleteEstimate(est.id);
      setEstimates((prev) => prev.filter((row) => row.id !== est.id));
      await enqueueMutation({
        type: "DELETE_ESTIMATE",
        endpoint: `/api/estimates/${est.id}`,
        method: "DELETE",
        targetId: est.id,
        payload: {},
        label: `${t.common.delete}: ${est.estimateNumber}`,
      });
    };

    try {
      if (!isOnline || !dbConnected || est.id.startsWith("temp_")) {
        await queueOffline();
        return;
      }
      const res = await fetch(`/api/estimates/${est.id}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        if (res.status === 503) {
          await queueOffline();
          return;
        }
        const data = await res.json();
        setActionError(data.error || "Failed to delete estimate.");
        return;
      }
      await offlineDb.deleteEstimate(est.id);
      fetchEstimates();
    } catch {
      await queueOffline();
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            {t.estimates.title}
          </h1>
          <p className="mt-1 text-base text-slate-600">{t.estimates.subtitle}</p>
        </div>

        <Link
          href="/sales/estimates/new"
          className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-emerald-700"
        >
          <FilePlus2 className="h-4 w-4" />
          <span>{t.estimates.newEstimate}</span>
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
            {t.estimates.kpiCount}
          </p>
          <p className="mt-1.5 text-2xl font-bold text-slate-900">
            {kpis.count}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <p className="text-sm font-medium text-slate-600">
            {t.estimates.kpiTotal}
          </p>
          <p className="mt-1.5 text-2xl font-bold text-slate-900">
            {formatCurrency(kpis.totalValue, kpis.currency, locale)}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <p className="text-sm font-medium text-slate-600">
            {t.estimates.kpiAccepted}
          </p>
          <p className="mt-1.5 text-2xl font-bold text-emerald-700">
            {formatCurrency(kpis.acceptedValue, kpis.currency, locale)}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <p className="text-sm font-medium text-slate-600">
            {t.estimates.kpiPending}
          </p>
          <p className="mt-1.5 text-2xl font-bold text-amber-600">
            {formatCurrency(kpis.pendingValue, kpis.currency, locale)}
          </p>
        </div>
      </div>

      {/* Search & Filters */}
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xs lg:flex-row lg:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t.estimates.searchPlaceholder}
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
            const label = st === "" ? t.common.all : t.estimateStatuses[st];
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

      {/* Estimates Table */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
        {loading ? (
          <div className="p-10 text-center text-sm text-slate-500">
            {t.common.loading}
          </div>
        ) : estimates.length === 0 ? (
          <div className="p-12 text-center">
            <p className="text-base font-semibold text-slate-800">
              {t.estimates.emptyTitle}
            </p>
            <p className="mt-1 text-sm text-slate-600">
              {t.estimates.emptyDesc}
            </p>
            <Link
              href="/sales/estimates/new"
              className="mt-4 inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
            >
              <FilePlus2 className="h-4 w-4" />
              <span>{t.estimates.newEstimate}</span>
            </Link>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-start text-base">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80 text-sm font-semibold uppercase tracking-wider text-slate-600">
                  <th className="px-4 py-3 text-start">
                    {t.estimates.estimateNumber}
                  </th>
                  <th className="px-4 py-3 text-start">{t.invoices.client}</th>
                  <th className="px-4 py-3 text-start">
                    {t.estimates.estimateDate}
                  </th>
                  <th className="px-4 py-3 text-start">
                    {t.estimates.expiryDate}
                  </th>
                  <th className="px-4 py-3 text-start">{t.invoices.status}</th>
                  <th className="px-4 py-3 text-end">
                    {t.invoices.grandTotal}
                  </th>
                  <th className="px-4 py-3 text-end">{t.common.actions}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {estimates.map((est) => {
                  const clientName =
                    locale === "ar" && est.client.nameAr
                      ? est.client.nameAr
                      : est.client.name;
                  return (
                    <tr
                      key={est.id}
                      className="transition-colors hover:bg-slate-50/80"
                    >
                      <td className="whitespace-nowrap px-4 py-3.5 font-mono text-sm font-bold text-slate-900">
                        <Link
                          href={`/sales/estimates/${est.id}`}
                          className="text-emerald-700 hover:underline"
                        >
                          {est.estimateNumber}
                        </Link>
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="font-medium text-slate-900">
                          {clientName}
                        </div>
                        <div className="mt-1 flex items-center gap-2 text-sm text-slate-600">
                          <span className="font-mono text-xs">
                            {est.client.clientCode}
                          </span>
                          {est.client.type && (
                            <span
                              className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                                est.client.type === "INDIVIDUAL"
                                  ? "bg-sky-50 text-sky-700"
                                  : "bg-indigo-50 text-indigo-700"
                              }`}
                            >
                              {est.client.type === "INDIVIDUAL"
                                ? t.clients.individual
                                : t.clients.business}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-slate-700">
                        {formatDate(est.issueDate, locale)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-slate-700">
                        {formatDate(est.expiryDate, locale)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5">
                        <EstimateStatusBadge status={est.status} />
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-end font-semibold text-slate-900">
                        {formatCurrency(est.total, est.currency, locale)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-end">
                        <div className="inline-flex items-center gap-1">
                          <Link
                            href={`/sales/estimates/${est.id}`}
                            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                            title={t.common.view}
                          >
                            <Eye className="h-4 w-4" />
                          </Link>
                          {est.status !== "CONVERTED" && (
                            <button
                              type="button"
                              disabled={convertingId === est.id}
                              onClick={() => handleConvert(est)}
                              className="rounded-lg p-1.5 text-slate-500 hover:bg-indigo-50 hover:text-indigo-700 disabled:opacity-50"
                              title={t.estimates.convertToInvoice}
                            >
                              <FileCheck2 className="h-4 w-4" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => handleDelete(est)}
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
