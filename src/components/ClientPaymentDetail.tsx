"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Printer, CheckCircle2, RotateCcw, Trash2 } from "lucide-react";
import { useLanguage } from "./LanguageProvider";
import { useWorkspace } from "./WorkspaceProvider";
import { useSync } from "./SyncProvider";
import { offlineDb } from "@/lib/offline-db";
import type { ClientPaymentStatusType } from "./ClientPaymentsList";
import type { ClientTypeValue } from "./ClientForm";
import { formatCurrency, formatDate } from "@/lib/format";

export interface ClientPaymentDetailData {
  id: string;
  paymentNumber: string;
  status: ClientPaymentStatusType;
  paymentMethod: string;
  paymentDate: string;
  currency: string;
  amount: string | number;
  referenceNo: string | null;
  notes: string | null;
  invoice: { id: string; invoiceNumber: string } | null;
  client: {
    id: string;
    clientCode: string;
    type?: ClientTypeValue;
    name: string;
    nameAr: string | null;
  };
}

export function ClientPaymentDetail({
  initialPayment,
  offlineLookupId,
}: {
  initialPayment?: ClientPaymentDetailData;
  offlineLookupId?: string;
}) {
  const router = useRouter();
  const { t, locale } = useLanguage();
  const { workspace } = useWorkspace();
  const { isOnline, dbConnected, enqueueMutation } = useSync();

  const [payment, setPayment] = useState<ClientPaymentDetailData | null>(
    initialPayment ?? null
  );
  const [updating, setUpdating] = useState(false);

  useEffect(() => {
    if (!initialPayment && offlineLookupId) {
      offlineDb
        .getClientPayment<ClientPaymentDetailData>(offlineLookupId)
        .then((cached) => {
          if (cached) setPayment(cached);
        });
    }
  }, [initialPayment, offlineLookupId]);

  if (!payment) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
        {t.common.loading}
      </div>
    );
  }

  const updateStatus = async (status: ClientPaymentStatusType) => {
    setUpdating(true);
    const applyOffline = async () => {
      const updated = { ...payment, status };
      setPayment(updated);
      await offlineDb.putClientPayment(updated);
      await enqueueMutation({
        type: "UPDATE_CLIENT_PAYMENT",
        endpoint: `/api/client-payments/${payment.id}`,
        method: "PATCH",
        targetId: payment.id,
        payload: { status },
        label: `${payment.paymentNumber} → ${status}`,
      });
    };

    try {
      if (!isOnline || !dbConnected || payment.id.startsWith("temp_")) {
        await applyOffline();
        return;
      }
      const res = await fetch(`/api/client-payments/${payment.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      const data = await res.json();
      if (res.ok && data.clientPayment) {
        setPayment(data.clientPayment);
        await offlineDb.putClientPayment(data.clientPayment);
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
    if (!window.confirm(t.clientPayments.deleteConfirm)) return;
    setUpdating(true);
    const removeOffline = async () => {
      await offlineDb.deleteClientPayment(payment.id);
      await enqueueMutation({
        type: "DELETE_CLIENT_PAYMENT",
        endpoint: `/api/client-payments/${payment.id}`,
        method: "DELETE",
        targetId: payment.id,
        payload: {},
        label: `${t.common.delete}: ${payment.paymentNumber}`,
      });
      router.push("/sales/client-payments");
      router.refresh();
    };

    try {
      if (!isOnline || !dbConnected || payment.id.startsWith("temp_")) {
        await removeOffline();
        return;
      }
      const res = await fetch(`/api/client-payments/${payment.id}`, {
        method: "DELETE",
      });
      if (res.ok) {
        await offlineDb.deleteClientPayment(payment.id);
        router.push("/sales/client-payments");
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
    t.paymentMethods[payment.paymentMethod as keyof typeof t.paymentMethods] ??
    payment.paymentMethod;

  return (
    <div className="space-y-6">
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => router.push("/sales/client-payments")}
          className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          <ArrowLeft className="h-4 w-4 rtl:rotate-180" />
          <span>{t.common.back}</span>
        </button>

        <div className="flex flex-wrap items-center gap-2">
          {payment.status !== "COMPLETED" && (
            <button
              type="button"
              disabled={updating}
              onClick={() => updateStatus("COMPLETED")}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
            >
              <CheckCircle2 className="h-4 w-4" />
              <span>{t.clientPayments.markCompleted}</span>
            </button>
          )}
          {payment.status === "COMPLETED" && (
            <button
              type="button"
              disabled={updating}
              onClick={() => updateStatus("REVERSED")}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              <RotateCcw className="h-4 w-4" />
              <span>{t.clientPayments.markReversed}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Printer className="h-4 w-4" />
            <span>{t.clientPayments.printDoc}</span>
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
              {t.clientPayments.docTitle} / {t.clientPayments.docTitleAr}
            </p>
          </div>
          <div className="text-end">
            <p className="font-mono text-2xl font-bold text-slate-900">
              {payment.paymentNumber}
            </p>
            <p className="mt-1 text-sm text-slate-600">
              {t.clientPayments.paymentDate}:{" "}
              <span className="font-semibold text-slate-900">
                {formatDate(payment.paymentDate, locale)}
              </span>
            </p>
            {payment.invoice && (
              <p className="mt-1 text-sm text-slate-600">
                {t.creditNotes.linkedInvoice}:{" "}
                <Link
                  href={`/sales/invoicing/invoices/${payment.invoice.id}`}
                  className="font-mono font-semibold text-sky-700 hover:underline"
                >
                  {payment.invoice.invoiceNumber}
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
              {locale === "ar" && payment.client.nameAr
                ? payment.client.nameAr
                : payment.client.name}
            </p>
            <p className="mt-1 font-mono text-xs text-slate-600">
              {payment.client.clientCode}
            </p>
          </div>

          <div className="rounded-xl border border-slate-100 p-4 text-end">
            <p className="text-sm font-medium text-slate-600">
              {t.clientPayments.amount}
            </p>
            <p className="mt-1 text-3xl font-bold text-emerald-700">
              {formatCurrency(payment.amount, payment.currency, locale)}
            </p>
            <p className="mt-1 text-sm text-slate-600">
              {methodLabel} · {t.clientPayments.statuses[payment.status]}
            </p>
          </div>
        </div>

        {(payment.referenceNo || payment.notes) && (
          <div className="mt-6 space-y-2 border-t border-slate-200 pt-5 text-sm text-slate-700">
            {payment.referenceNo && (
              <p>
                <span className="font-semibold">
                  {t.clientPayments.referenceNo}:{" "}
                </span>
                <span className="font-mono">{payment.referenceNo}</span>
              </p>
            )}
            {payment.notes && (
              <p>
                <span className="font-semibold">{t.invoices.notes}: </span>
                {payment.notes}
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
