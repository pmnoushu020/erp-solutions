"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, Play, Pause, Trash2 } from "lucide-react";
import { useLanguage } from "./LanguageProvider";
import { useSync } from "./SyncProvider";
import { offlineDb } from "@/lib/offline-db";
import type {
  RecurringFrequencyType,
  RecurringStatusType,
} from "./RecurringInvoicesList";
import type { ClientTypeValue } from "./ClientForm";
import { formatCurrency, formatDate } from "@/lib/format";

export interface RecurringInvoiceDetailData {
  id: string;
  recurringNumber: string;
  subscriptionName: string;
  frequency: RecurringFrequencyType;
  status: RecurringStatusType;
  startDate: string;
  nextRunDate: string;
  endDate: string | null;
  currency: string;
  subtotal: string | number;
  discountAmount: string | number;
  taxAmount: string | number;
  total: string | number;
  notes: string | null;
  terms: string | null;
  client: {
    id: string;
    clientCode: string;
    type?: ClientTypeValue;
    name: string;
    nameAr: string | null;
  };
  items: Array<{
    id: string;
    description: string;
    descriptionAr: string | null;
    quantity: string | number;
    unitPrice: string | number;
    discount: string | number;
    taxRate: string | number;
    lineTotal: string | number;
  }>;
}

export function RecurringInvoiceDetail({
  initialRecurring,
  offlineLookupId,
}: {
  initialRecurring?: RecurringInvoiceDetailData;
  offlineLookupId?: string;
}) {
  const router = useRouter();
  const { t, locale } = useLanguage();
  const { isOnline, dbConnected, enqueueMutation } = useSync();

  const [record, setRecord] = useState<RecurringInvoiceDetailData | null>(
    initialRecurring ?? null
  );
  const [updating, setUpdating] = useState(false);

  useEffect(() => {
    if (!initialRecurring && offlineLookupId) {
      offlineDb
        .getRecurringInvoice<RecurringInvoiceDetailData>(offlineLookupId)
        .then((cached) => {
          if (cached) setRecord(cached);
        });
    }
  }, [initialRecurring, offlineLookupId]);

  if (!record) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
        {t.common.loading}
      </div>
    );
  }

  const updateStatus = async (status: RecurringStatusType) => {
    setUpdating(true);
    const applyOffline = async () => {
      const updated = { ...record, status };
      setRecord(updated);
      await offlineDb.putRecurringInvoice(updated);
      await enqueueMutation({
        type: "UPDATE_RECURRING_INVOICE",
        endpoint: `/api/recurring-invoices/${record.id}`,
        method: "PATCH",
        targetId: record.id,
        payload: { status },
        label: `${record.subscriptionName} → ${status}`,
      });
    };

    try {
      if (!isOnline || !dbConnected || record.id.startsWith("temp_")) {
        await applyOffline();
        return;
      }

      const res = await fetch(`/api/recurring-invoices/${record.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      const data = await res.json();
      if (res.ok && data.recurringInvoice) {
        setRecord(data.recurringInvoice);
        await offlineDb.putRecurringInvoice(data.recurringInvoice);
        router.refresh();
      } else if (res.status === 503) {
        await applyOffline();
      }
    } catch {
      await applyOffline();
    } finally {
      setUpdating(false);
    }
  };

  const handleGenerateNow = async () => {
    if (!isOnline || !dbConnected || record.id.startsWith("temp_")) return;
    setUpdating(true);
    try {
      const res = await fetch(`/api/recurring-invoices/${record.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "generate_invoice" }),
      });
      const data = await res.json();
      if (res.ok && data.invoice?.id) {
        router.push(`/sales/invoicing/invoices/${data.invoice.id}`);
        router.refresh();
      }
    } finally {
      setUpdating(false);
    }
  };

  const handleDelete = async () => {
    if (!window.confirm(t.recurringInvoices.deleteConfirm)) return;
    setUpdating(true);
    const removeOffline = async () => {
      await offlineDb.deleteRecurringInvoice(record.id);
      await enqueueMutation({
        type: "DELETE_RECURRING_INVOICE",
        endpoint: `/api/recurring-invoices/${record.id}`,
        method: "DELETE",
        targetId: record.id,
        payload: {},
        label: `${t.common.delete}: ${record.subscriptionName}`,
      });
      router.push("/sales/recurring-invoices");
      router.refresh();
    };

    try {
      if (!isOnline || !dbConnected || record.id.startsWith("temp_")) {
        await removeOffline();
        return;
      }
      const res = await fetch(`/api/recurring-invoices/${record.id}`, {
        method: "DELETE",
      });
      if (res.ok) {
        await offlineDb.deleteRecurringInvoice(record.id);
        router.push("/sales/recurring-invoices");
        router.refresh();
      } else if (res.status === 503) {
        await removeOffline();
      }
    } catch {
      await removeOffline();
    } finally {
      setUpdating(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => router.push("/sales/recurring-invoices")}
          className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          <ArrowLeft className="h-4 w-4 rtl:rotate-180" />
          <span>{t.common.back}</span>
        </button>

        <div className="flex flex-wrap items-center gap-2">
          {record.status === "ACTIVE" && (
            <>
              <button
                type="button"
                disabled={
                  updating ||
                  !isOnline ||
                  !dbConnected ||
                  record.id.startsWith("temp_")
                }
                onClick={handleGenerateNow}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
              >
                <Play className="h-4 w-4" />
                <span>{t.recurringInvoices.generateNow}</span>
              </button>
              <button
                type="button"
                disabled={updating}
                onClick={() => updateStatus("PAUSED")}
                className="inline-flex items-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2 text-sm font-semibold text-amber-800 hover:bg-amber-100"
              >
                <Pause className="h-4 w-4" />
                <span>{t.recurringInvoices.pause}</span>
              </button>
            </>
          )}
          {record.status === "PAUSED" && (
            <button
              type="button"
              disabled={updating}
              onClick={() => updateStatus("ACTIVE")}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
            >
              <Play className="h-4 w-4" />
              <span>{t.recurringInvoices.resume}</span>
            </button>
          )}
          <button
            type="button"
            disabled={updating}
            onClick={handleDelete}
            className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm font-medium text-rose-700 hover:bg-rose-100"
          >
            <Trash2 className="h-4 w-4" />
            <span>{t.common.delete}</span>
          </button>
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-6">
          <div>
            <p className="font-mono text-sm font-semibold text-emerald-700">
              {record.recurringNumber} ·{" "}
              {t.recurringInvoices.statuses[record.status]}
            </p>
            <h1 className="mt-1 text-2xl font-bold text-slate-900">
              {record.subscriptionName}
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              {locale === "ar" && record.client.nameAr
                ? record.client.nameAr
                : record.client.name}{" "}
              ({record.client.clientCode})
            </p>
          </div>
          <div className="text-end text-sm text-slate-600">
            <p>
              {t.recurringInvoices.frequency}:{" "}
              <span className="font-semibold text-slate-900">
                {t.recurringInvoices.frequencies[record.frequency]}
              </span>
            </p>
            <p className="mt-1">
              {t.recurringInvoices.nextRunDate}:{" "}
              <span className="font-semibold text-slate-900">
                {formatDate(record.nextRunDate, locale)}
              </span>
            </p>
          </div>
        </div>

        <div className="mt-6 overflow-x-auto">
          <table className="w-full border-collapse text-base">
            <thead>
              <tr className="border-b-2 border-slate-200 text-sm font-semibold uppercase tracking-wider text-slate-600">
                <th className="py-3 text-start">#</th>
                <th className="py-3 text-start">{t.invoices.lineItems}</th>
                <th className="py-3 text-end">{t.invoices.qty}</th>
                <th className="py-3 text-end">{t.invoices.unitPrice}</th>
                <th className="py-3 text-end">{t.invoices.vatPct}</th>
                <th className="py-3 text-end">{t.invoices.lineTotal}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {record.items.map((item, idx) => (
                <tr key={item.id}>
                  <td className="py-3 text-slate-400">{idx + 1}</td>
                  <td className="py-3 font-medium text-slate-900">
                    {locale === "ar" && item.descriptionAr
                      ? item.descriptionAr
                      : item.description}
                  </td>
                  <td className="py-3 text-end">{Number(item.quantity)}</td>
                  <td className="py-3 text-end">
                    {formatCurrency(item.unitPrice, record.currency, locale)}
                  </td>
                  <td className="py-3 text-end">{Number(item.taxRate)}%</td>
                  <td className="py-3 text-end font-semibold">
                    {formatCurrency(item.lineTotal, record.currency, locale)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="mt-6 flex justify-end border-t border-slate-200 pt-4">
          <div className="w-full max-w-xs space-y-2 text-sm">
            <div className="flex justify-between text-slate-600">
              <span>{t.invoices.subtotal}</span>
              <span>
                {formatCurrency(record.subtotal, record.currency, locale)}
              </span>
            </div>
            <div className="flex justify-between text-slate-600">
              <span>{t.invoices.vatTotal}</span>
              <span>
                {formatCurrency(record.taxAmount, record.currency, locale)}
              </span>
            </div>
            <div className="flex justify-between text-base font-bold text-slate-900">
              <span>{t.invoices.grandTotal}</span>
              <span className="text-emerald-700">
                {formatCurrency(record.total, record.currency, locale)}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
