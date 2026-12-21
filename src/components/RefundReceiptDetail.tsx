"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Printer, CheckCircle2, Ban, Trash2 } from "lucide-react";
import { useLanguage } from "./LanguageProvider";
import { useWorkspace } from "./WorkspaceProvider";
import { useSync } from "./SyncProvider";
import { offlineDb } from "@/lib/offline-db";
import type { RefundPaymentStatusType } from "./RefundReceiptsList";
import type { ClientTypeValue } from "./ClientForm";
import { formatCurrency, formatDate } from "@/lib/format";

export interface RefundReceiptDetailData {
  id: string;
  refundNumber: string;
  paymentStatus: RefundPaymentStatusType;
  paymentMethod: string;
  refundDate: string;
  currency: string;
  amount: string | number;
  referenceNo: string | null;
  reason: string | null;
  notes: string | null;
  invoice: { id: string; invoiceNumber: string } | null;
  client: {
    id: string;
    clientCode: string;
    type?: ClientTypeValue;
    name: string;
    nameAr: string | null;
    contactPerson?: string | null;
    nationalId?: string | null;
    vatNumber: string | null;
    crNumber: string | null;
    address: string | null;
    city: string | null;
    country: string;
    email: string | null;
    phone: string | null;
  };
}

export function RefundReceiptDetail({
  initialRefund,
  offlineLookupId,
}: {
  initialRefund?: RefundReceiptDetailData;
  offlineLookupId?: string;
}) {
  const router = useRouter();
  const { t, locale } = useLanguage();
  const { workspace } = useWorkspace();
  const { isOnline, dbConnected, enqueueMutation } = useSync();

  const [refund, setRefund] = useState<RefundReceiptDetailData | null>(
    initialRefund ?? null
  );
  const [updating, setUpdating] = useState(false);

  useEffect(() => {
    if (!initialRefund && offlineLookupId) {
      offlineDb
        .getRefundReceipt<RefundReceiptDetailData>(offlineLookupId)
        .then((cached) => {
          if (cached) setRefund(cached);
        });
    }
  }, [initialRefund, offlineLookupId]);

  if (!refund) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
        {t.common.loading}
      </div>
    );
  }

  const updateStatus = async (paymentStatus: RefundPaymentStatusType) => {
    setUpdating(true);
    const applyOffline = async () => {
      const updated = { ...refund, paymentStatus };
      setRefund(updated);
      await offlineDb.putRefundReceipt(updated);
      await enqueueMutation({
        type: "UPDATE_REFUND_RECEIPT",
        endpoint: `/api/refund-receipts/${refund.id}`,
        method: "PATCH",
        targetId: refund.id,
        payload: { paymentStatus },
        label: `${refund.refundNumber} → ${paymentStatus}`,
      });
    };

    try {
      if (!isOnline || !dbConnected || refund.id.startsWith("temp_")) {
        await applyOffline();
        return;
      }

      const res = await fetch(`/api/refund-receipts/${refund.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ paymentStatus }),
      });
      const data = await res.json();
      if (res.ok && data.refundReceipt) {
        setRefund(data.refundReceipt);
        await offlineDb.putRefundReceipt(data.refundReceipt);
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

  const handleDelete = async () => {
    if (!window.confirm(t.refundReceipts.deleteConfirm)) return;
    setUpdating(true);
    const removeOffline = async () => {
      await offlineDb.deleteRefundReceipt(refund.id);
      await enqueueMutation({
        type: "DELETE_REFUND_RECEIPT",
        endpoint: `/api/refund-receipts/${refund.id}`,
        method: "DELETE",
        targetId: refund.id,
        payload: {},
        label: `${t.common.delete}: ${refund.refundNumber}`,
      });
      router.push("/sales/refund-receipts");
      router.refresh();
    };

    try {
      if (!isOnline || !dbConnected || refund.id.startsWith("temp_")) {
        await removeOffline();
        return;
      }
      const res = await fetch(`/api/refund-receipts/${refund.id}`, {
        method: "DELETE",
      });
      if (res.ok) {
        await offlineDb.deleteRefundReceipt(refund.id);
        router.push("/sales/refund-receipts");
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

  const orgName =
    locale === "ar" && workspace.nameAr ? workspace.nameAr : workspace.name;
  const methodLabel =
    t.paymentMethods[refund.paymentMethod as keyof typeof t.paymentMethods] ??
    refund.paymentMethod;

  return (
    <div className="space-y-6">
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => router.push("/sales/refund-receipts")}
          className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          <ArrowLeft className="h-4 w-4 rtl:rotate-180" />
          <span>{t.common.back}</span>
        </button>

        <div className="flex flex-wrap items-center gap-2">
          {refund.paymentStatus !== "COMPLETED" && (
            <button
              type="button"
              disabled={updating}
              onClick={() => updateStatus("COMPLETED")}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
            >
              <CheckCircle2 className="h-4 w-4" />
              <span>{t.refundReceipts.markCompleted}</span>
            </button>
          )}
          {refund.paymentStatus !== "CANCELLED" && (
            <button
              type="button"
              disabled={updating}
              onClick={() => updateStatus("CANCELLED")}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              <Ban className="h-4 w-4" />
              <span>{t.refundReceipts.markCancelled}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Printer className="h-4 w-4" />
            <span>{t.refundReceipts.printDoc}</span>
          </button>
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

      <div className="print-container mx-auto max-w-3xl rounded-2xl border border-slate-200 bg-white p-8 shadow-xs">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-6">
          <div>
            <p className="text-xl font-bold text-slate-900">{orgName}</p>
            <p className="mt-1 text-sm font-semibold uppercase tracking-widest text-emerald-700">
              {t.refundReceipts.docTitle} / {t.refundReceipts.docTitleAr}
            </p>
          </div>
          <div className="text-end">
            <p className="font-mono text-2xl font-bold text-slate-900">
              {refund.refundNumber}
            </p>
            <p className="mt-1 text-sm text-slate-600">
              {t.refundReceipts.refundDate}:{" "}
              <span className="font-semibold text-slate-900">
                {formatDate(refund.refundDate, locale)}
              </span>
            </p>
            {refund.invoice && (
              <p className="mt-1 text-sm text-slate-600">
                {t.creditNotes.linkedInvoice}:{" "}
                <Link
                  href={`/sales/invoicing/invoices/${refund.invoice.id}`}
                  className="font-mono font-semibold text-sky-700 hover:underline"
                >
                  {refund.invoice.invoiceNumber}
                </Link>
              </p>
            )}
          </div>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2">
          <div className="rounded-xl bg-slate-50 p-4">
            <p className="text-sm font-semibold uppercase tracking-wider text-slate-500">
              {t.invoices.client}
            </p>
            <p className="mt-1 text-lg font-bold text-slate-900">
              {locale === "ar" && refund.client.nameAr
                ? refund.client.nameAr
                : refund.client.name}
            </p>
            <p className="mt-1 font-mono text-xs text-slate-600">
              {refund.client.clientCode}
            </p>
          </div>

          <div className="rounded-xl border border-slate-100 p-4 text-end">
            <p className="text-sm font-medium text-slate-600">
              {t.refundReceipts.amount}
            </p>
            <p className="mt-1 text-3xl font-bold text-emerald-700">
              {formatCurrency(refund.amount, refund.currency, locale)}
            </p>
            <p className="mt-1 text-sm text-slate-600">
              {methodLabel} · {t.refundReceipts.statuses[refund.paymentStatus]}
            </p>
          </div>
        </div>

        {(refund.referenceNo || refund.reason || refund.notes) && (
          <div className="mt-6 space-y-2 border-t border-slate-200 pt-5 text-sm text-slate-700">
            {refund.referenceNo && (
              <p>
                <span className="font-semibold">
                  {t.refundReceipts.referenceNo}:{" "}
                </span>
                <span className="font-mono">{refund.referenceNo}</span>
              </p>
            )}
            {refund.reason && (
              <p>
                <span className="font-semibold">
                  {t.refundReceipts.reason}:{" "}
                </span>
                {refund.reason}
              </p>
            )}
            {refund.notes && (
              <p>
                <span className="font-semibold">{t.invoices.notes}: </span>
                {refund.notes}
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
