"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Printer,
  CheckCircle2,
  Send,
  XCircle,
  FileCheck2,
  Trash2,
} from "lucide-react";
import { useLanguage } from "./LanguageProvider";
import { useWorkspace, type InvoiceLayoutValue } from "./WorkspaceProvider";
import { useSync } from "./SyncProvider";
import { offlineDb } from "@/lib/offline-db";
import {
  EstimateStatusBadge,
  type EstimateStatusType,
} from "./EstimateStatusBadge";
import type { ClientTypeValue } from "./ClientForm";
import {
  InvoiceDocumentLayout,
  InvoiceLayoutSwitcher,
  normalizeInvoiceLayout,
} from "./InvoiceDocumentLayout";

export interface EstimateDetailData {
  id: string;
  estimateNumber: string;
  status: EstimateStatusType;
  issueDate: string;
  expiryDate: string;
  currency: string;
  taxRate: string | number;
  discountType: string;
  discountValue: string | number;
  subtotal: string | number;
  discountAmount: string | number;
  taxAmount: string | number;
  total: string | number;
  notes: string | null;
  terms: string | null;
  convertedInvoiceId: string | null;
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
    postalCode: string | null;
    email: string | null;
    phone: string | null;
  };
  items: Array<{
    id: string;
    description: string;
    descriptionAr: string | null;
    quantity: string | number;
    unitPrice: string | number;
    discount: string | number;
    taxRate: string | number;
    taxAmount: string | number;
    lineTotal: string | number;
  }>;
}

export function EstimateDetail({
  initialEstimate,
  offlineLookupId,
}: {
  initialEstimate?: EstimateDetailData;
  offlineLookupId?: string;
}) {
  const router = useRouter();
  const { t, locale } = useLanguage();
  const { workspace } = useWorkspace();
  const { isOnline, dbConnected, enqueueMutation } = useSync();

  const [estimate, setEstimate] = useState<EstimateDetailData | null>(
    initialEstimate ?? null
  );
  const [updating, setUpdating] = useState(false);
  const [layoutOverride, setLayoutOverride] =
    useState<InvoiceLayoutValue | null>(null);
  const activeLayout =
    layoutOverride ?? normalizeInvoiceLayout(workspace.invoiceLayout);

  useEffect(() => {
    if (!initialEstimate && offlineLookupId) {
      offlineDb.getEstimate<EstimateDetailData>(offlineLookupId).then((cached) => {
        if (cached) setEstimate(cached);
      });
    }
  }, [initialEstimate, offlineLookupId]);

  if (!estimate) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
        {t.common.loading}
      </div>
    );
  }

  const updateStatus = async (status: EstimateStatusType) => {
    setUpdating(true);
    const applyOffline = async () => {
      const updated = { ...estimate, status };
      setEstimate(updated);
      await offlineDb.putEstimate(updated);
      await enqueueMutation({
        type: "UPDATE_ESTIMATE",
        endpoint: `/api/estimates/${estimate.id}`,
        method: "PATCH",
        targetId: estimate.id,
        payload: { status },
        label: `${estimate.estimateNumber} → ${status}`,
      });
    };

    try {
      if (!isOnline || !dbConnected || estimate.id.startsWith("temp_")) {
        await applyOffline();
        return;
      }

      const res = await fetch(`/api/estimates/${estimate.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      const data = await res.json();
      if (res.ok && data.estimate) {
        setEstimate(data.estimate);
        await offlineDb.putEstimate(data.estimate);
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

  const handleConvert = async () => {
    if (!isOnline || !dbConnected || estimate.id.startsWith("temp_")) return;
    setUpdating(true);
    try {
      const res = await fetch(`/api/estimates/${estimate.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "convert_to_invoice" }),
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
    if (!window.confirm(t.estimates.deleteConfirm)) return;
    setUpdating(true);
    const removeOffline = async () => {
      await offlineDb.deleteEstimate(estimate.id);
      await enqueueMutation({
        type: "DELETE_ESTIMATE",
        endpoint: `/api/estimates/${estimate.id}`,
        method: "DELETE",
        targetId: estimate.id,
        payload: {},
        label: `${t.common.delete}: ${estimate.estimateNumber}`,
      });
      router.push("/sales/estimates");
      router.refresh();
    };

    try {
      if (!isOnline || !dbConnected || estimate.id.startsWith("temp_")) {
        await removeOffline();
        return;
      }
      const res = await fetch(`/api/estimates/${estimate.id}`, {
        method: "DELETE",
      });
      if (res.ok) {
        await offlineDb.deleteEstimate(estimate.id);
        router.push("/sales/estimates");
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
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => router.push("/sales/estimates")}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <ArrowLeft className="h-4 w-4 rtl:rotate-180" />
            <span>{t.common.back}</span>
          </button>
          <EstimateStatusBadge status={estimate.status} />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {estimate.status === "DRAFT" && (
            <button
              type="button"
              disabled={updating}
              onClick={() => updateStatus("SENT")}
              className="inline-flex items-center gap-1.5 rounded-lg border border-sky-200 bg-sky-50 px-3.5 py-2 text-sm font-semibold text-sky-700 hover:bg-sky-100"
            >
              <Send className="h-4 w-4" />
              <span>{t.estimates.markSent}</span>
            </button>
          )}
          {(estimate.status === "DRAFT" || estimate.status === "SENT") && (
            <>
              <button
                type="button"
                disabled={updating}
                onClick={() => updateStatus("ACCEPTED")}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
              >
                <CheckCircle2 className="h-4 w-4" />
                <span>{t.estimates.markAccepted}</span>
              </button>
              <button
                type="button"
                disabled={updating}
                onClick={() => updateStatus("REJECTED")}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                <XCircle className="h-4 w-4" />
                <span>{t.estimates.markRejected}</span>
              </button>
            </>
          )}
          {estimate.convertedInvoiceId ? (
            <Link
              href={`/sales/invoicing/invoices/${estimate.convertedInvoiceId}`}
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
            >
              <FileCheck2 className="h-4 w-4" />
              <span>{t.estimates.viewConvertedInvoice}</span>
            </Link>
          ) : (
            estimate.status !== "REJECTED" && (
              <button
                type="button"
                disabled={
                  updating ||
                  !isOnline ||
                  !dbConnected ||
                  estimate.id.startsWith("temp_")
                }
                onClick={handleConvert}
                className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
              >
                <FileCheck2 className="h-4 w-4" />
                <span>{t.estimates.convertToInvoice}</span>
              </button>
            )
          )}
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Printer className="h-4 w-4" />
            <span>{t.estimates.printEstimate}</span>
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

      {/* Layout Switcher */}
      <div className="no-print mx-auto flex max-w-4xl justify-end">
        <InvoiceLayoutSwitcher
          value={activeLayout}
          onChange={setLayoutOverride}
        />
      </div>

      {/* Printable Estimate Sheet */}
      <InvoiceDocumentLayout
        layout={activeLayout}
        workspace={workspace}
        doc={{
          kind: "ESTIMATE",
          documentNumber: estimate.estimateNumber,
          issueDate: estimate.issueDate,
          issueDateLabel: t.estimates.estimateDate,
          secondaryDate: estimate.expiryDate,
          secondaryDateLabel: t.estimates.expiryDate,
          currency: estimate.currency,
          subtotal: estimate.subtotal,
          discountAmount: estimate.discountAmount,
          discountLabel: t.estimates.estimateDiscount,
          taxAmount: estimate.taxAmount,
          total: estimate.total,
          notes: estimate.notes,
          terms: estimate.terms,
          client: estimate.client,
          items: estimate.items,
        }}
      />
    </div>
  );
}
