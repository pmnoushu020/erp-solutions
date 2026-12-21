"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Printer,
  CheckCircle2,
  Send,
  RotateCcw,
  Ban,
  Trash2,
} from "lucide-react";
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

export interface CreditNoteDetailData {
  id: string;
  creditNoteNumber: string;
  status: CreditNoteStatusType;
  issueDate: string;
  currency: string;
  taxRate: string | number;
  discountType: string;
  discountValue: string | number;
  subtotal: string | number;
  discountAmount: string | number;
  taxAmount: string | number;
  total: string | number;
  reason: string | null;
  notes: string | null;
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

export function CreditNoteDetail({
  initialCreditNote,
  offlineLookupId,
}: {
  initialCreditNote?: CreditNoteDetailData;
  offlineLookupId?: string;
}) {
  const router = useRouter();
  const { t, locale } = useLanguage();
  const { workspace } = useWorkspace();
  const { isOnline, dbConnected, enqueueMutation } = useSync();

  const [creditNote, setCreditNote] = useState<CreditNoteDetailData | null>(
    initialCreditNote ?? null
  );
  const [updating, setUpdating] = useState(false);

  useEffect(() => {
    if (!initialCreditNote && offlineLookupId) {
      offlineDb
        .getCreditNote<CreditNoteDetailData>(offlineLookupId)
        .then((cached) => {
          if (cached) setCreditNote(cached);
        });
    }
  }, [initialCreditNote, offlineLookupId]);

  if (!creditNote) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
        {t.common.loading}
      </div>
    );
  }

  const updateStatus = async (status: CreditNoteStatusType) => {
    setUpdating(true);
    const applyOffline = async () => {
      const updated = { ...creditNote, status };
      setCreditNote(updated);
      await offlineDb.putCreditNote(updated);
      await enqueueMutation({
        type: "UPDATE_CREDIT_NOTE",
        endpoint: `/api/credit-notes/${creditNote.id}`,
        method: "PATCH",
        targetId: creditNote.id,
        payload: { status },
        label: `${creditNote.creditNoteNumber} → ${status}`,
      });
    };

    try {
      if (!isOnline || !dbConnected || creditNote.id.startsWith("temp_")) {
        await applyOffline();
        return;
      }

      const res = await fetch(`/api/credit-notes/${creditNote.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      const data = await res.json();
      if (res.ok && data.creditNote) {
        setCreditNote(data.creditNote);
        await offlineDb.putCreditNote(data.creditNote);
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
    if (!window.confirm(t.creditNotes.deleteConfirm)) return;
    setUpdating(true);
    const removeOffline = async () => {
      await offlineDb.deleteCreditNote(creditNote.id);
      await enqueueMutation({
        type: "DELETE_CREDIT_NOTE",
        endpoint: `/api/credit-notes/${creditNote.id}`,
        method: "DELETE",
        targetId: creditNote.id,
        payload: {},
        label: `${t.common.delete}: ${creditNote.creditNoteNumber}`,
      });
      router.push("/sales/credit-notes");
      router.refresh();
    };

    try {
      if (!isOnline || !dbConnected || creditNote.id.startsWith("temp_")) {
        await removeOffline();
        return;
      }
      const res = await fetch(`/api/credit-notes/${creditNote.id}`, {
        method: "DELETE",
      });
      if (res.ok) {
        await offlineDb.deleteCreditNote(creditNote.id);
        router.push("/sales/credit-notes");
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
  const isIndividual = creditNote.client.type === "INDIVIDUAL";

  return (
    <div className="space-y-6">
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => router.push("/sales/credit-notes")}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <ArrowLeft className="h-4 w-4 rtl:rotate-180" />
            <span>{t.common.back}</span>
          </button>
          <CreditNoteStatusBadge status={creditNote.status} />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {creditNote.status === "DRAFT" && (
            <button
              type="button"
              disabled={updating}
              onClick={() => updateStatus("ISSUED")}
              className="inline-flex items-center gap-1.5 rounded-lg border border-sky-200 bg-sky-50 px-3.5 py-2 text-sm font-semibold text-sky-700 hover:bg-sky-100"
            >
              <Send className="h-4 w-4" />
              <span>{t.creditNotes.markIssued}</span>
            </button>
          )}
          {(creditNote.status === "DRAFT" || creditNote.status === "ISSUED") && (
            <>
              <button
                type="button"
                disabled={updating}
                onClick={() => updateStatus("APPLIED")}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
              >
                <CheckCircle2 className="h-4 w-4" />
                <span>{t.creditNotes.markApplied}</span>
              </button>
              <button
                type="button"
                disabled={updating}
                onClick={() => updateStatus("REFUNDED")}
                className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
              >
                <RotateCcw className="h-4 w-4" />
                <span>{t.creditNotes.markRefunded}</span>
              </button>
            </>
          )}
          {creditNote.status !== "CANCELLED" &&
            creditNote.status !== "APPLIED" &&
            creditNote.status !== "REFUNDED" && (
              <button
                type="button"
                disabled={updating}
                onClick={() => updateStatus("CANCELLED")}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                <Ban className="h-4 w-4" />
                <span>{t.creditNotes.cancelCreditNote}</span>
              </button>
            )}
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Printer className="h-4 w-4" />
            <span>{t.creditNotes.printCreditNote}</span>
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

      {/* Printable Credit Note Sheet */}
      <div className="print-container mx-auto max-w-4xl rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-10">
        <div className="flex flex-wrap items-start justify-between gap-6 border-b border-slate-200 pb-6">
          <div>
            <p className="text-xl font-bold text-slate-900">{orgName}</p>
            <p className="mt-1 text-sm font-semibold uppercase tracking-widest text-emerald-700">
              {t.creditNotes.creditNoteDoc} / {t.creditNotes.creditNoteDocAr}
            </p>
            {(workspace.vatNumber || workspace.crNumber || workspace.address) && (
              <div className="mt-2 space-y-0.5 text-sm text-slate-600">
                {workspace.vatNumber && (
                  <p className="font-mono">VAT: {workspace.vatNumber}</p>
                )}
                {workspace.crNumber && (
                  <p className="font-mono">CR: {workspace.crNumber}</p>
                )}
                {workspace.address && <p>{workspace.address}</p>}
              </div>
            )}
          </div>
          <div className="text-end">
            <p className="font-mono text-2xl font-bold text-slate-900">
              {creditNote.creditNoteNumber}
            </p>
            <div className="mt-2 space-y-1 text-sm text-slate-600">
              <p>
                {t.creditNotes.issueDate}:{" "}
                <span className="font-semibold text-slate-800">
                  {formatDate(creditNote.issueDate, locale)}
                </span>
              </p>
              {creditNote.invoice && (
                <p>
                  {t.creditNotes.linkedInvoice}:{" "}
                  <Link
                    href={`/sales/invoicing/invoices/${creditNote.invoice.id}`}
                    className="font-mono font-semibold text-sky-700 hover:underline"
                  >
                    {creditNote.invoice.invoiceNumber}
                  </Link>
                </p>
              )}
            </div>
          </div>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2">
          <div className="rounded-xl bg-slate-50 p-4">
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm font-semibold uppercase tracking-wider text-slate-500">
                {t.invoices.billTo}
              </p>
              <span
                className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                  isIndividual
                    ? "bg-sky-100 text-sky-800"
                    : "bg-indigo-100 text-indigo-800"
                }`}
              >
                {isIndividual ? t.clients.individual : t.clients.business}
              </span>
            </div>
            <p className="mt-1.5 text-lg font-bold text-slate-900">
              {locale === "ar" && creditNote.client.nameAr
                ? creditNote.client.nameAr
                : creditNote.client.name}
            </p>
            {creditNote.client.nameAr && creditNote.client.name && (
              <p className="text-sm text-slate-600">
                {locale === "ar"
                  ? creditNote.client.name
                  : creditNote.client.nameAr}
              </p>
            )}
            <div className="mt-2 space-y-1 text-sm text-slate-700">
              {isIndividual ? (
                creditNote.client.nationalId && (
                  <p className="font-mono">
                    {t.clients.nationalId}: {creditNote.client.nationalId}
                  </p>
                )
              ) : (
                <>
                  {creditNote.client.contactPerson && (
                    <p>
                      {t.clients.contactPerson}:{" "}
                      {creditNote.client.contactPerson}
                    </p>
                  )}
                  {creditNote.client.vatNumber && (
                    <p className="font-mono">
                      {t.clients.vatNumber}: {creditNote.client.vatNumber}
                    </p>
                  )}
                  {creditNote.client.crNumber && (
                    <p className="font-mono">
                      {t.clients.crNumber}: {creditNote.client.crNumber}
                    </p>
                  )}
                </>
              )}
              {(creditNote.client.address || creditNote.client.city) && (
                <p>
                  {[
                    creditNote.client.address,
                    creditNote.client.city,
                    creditNote.client.country,
                  ]
                    .filter(Boolean)
                    .join(", ")}
                </p>
              )}
              {creditNote.client.email && <p>{creditNote.client.email}</p>}
              {creditNote.client.phone && <p>{creditNote.client.phone}</p>}
            </div>
          </div>

          <div className="flex flex-col justify-center rounded-xl border border-slate-100 p-4 text-end">
            <p className="text-sm font-medium text-slate-600">
              {t.invoices.grandTotal}
            </p>
            <p className="mt-1 text-3xl font-bold text-emerald-700">
              {formatCurrency(creditNote.total, creditNote.currency, locale)}
            </p>
            <p className="mt-1 text-sm text-slate-500">
              {t.invoices.currency}: {creditNote.currency}
            </p>
          </div>
        </div>

        {creditNote.reason && (
          <div className="mt-6 rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-700">
            <span className="font-semibold text-slate-900">
              {t.creditNotes.reason}:{" "}
            </span>
            {creditNote.reason}
          </div>
        )}

        <div className="mt-8 overflow-x-auto">
          <table className="w-full border-collapse text-base">
            <thead>
              <tr className="border-b-2 border-slate-200 text-sm font-semibold uppercase tracking-wider text-slate-600">
                <th className="py-3 text-start">#</th>
                <th className="py-3 text-start">{t.invoices.lineItems}</th>
                <th className="py-3 text-end">{t.invoices.qty}</th>
                <th className="py-3 text-end">{t.invoices.unitPrice}</th>
                <th className="py-3 text-end">{t.invoices.discount}</th>
                <th className="py-3 text-end">{t.invoices.vatPct}</th>
                <th className="py-3 text-end">{t.invoices.lineTotal}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {creditNote.items.map((item, index) => (
                <tr key={item.id}>
                  <td className="py-3 text-slate-400">{index + 1}</td>
                  <td className="py-3">
                    <div className="font-medium text-slate-900">
                      {locale === "ar" && item.descriptionAr
                        ? item.descriptionAr
                        : item.description}
                    </div>
                    {item.descriptionAr && (
                      <div className="text-sm text-slate-600">
                        {locale === "ar"
                          ? item.description
                          : item.descriptionAr}
                      </div>
                    )}
                  </td>
                  <td className="py-3 text-end text-slate-700">
                    {Number(item.quantity)}
                  </td>
                  <td className="py-3 text-end text-slate-700">
                    {formatCurrency(item.unitPrice, creditNote.currency, locale)}
                  </td>
                  <td className="py-3 text-end text-slate-700">
                    {formatCurrency(item.discount, creditNote.currency, locale)}
                  </td>
                  <td className="py-3 text-end text-slate-700">
                    {Number(item.taxRate)}%
                  </td>
                  <td className="py-3 text-end font-semibold text-slate-900">
                    {formatCurrency(item.lineTotal, creditNote.currency, locale)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="mt-8 flex justify-end">
          <div className="w-full max-w-xs space-y-2.5 text-sm">
            <div className="flex justify-between text-slate-600">
              <span>{t.invoices.subtotal}</span>
              <span className="font-medium text-slate-900">
                {formatCurrency(
                  creditNote.subtotal,
                  creditNote.currency,
                  locale
                )}
              </span>
            </div>
            {Number(creditNote.discountAmount) > 0 && (
              <div className="flex justify-between text-rose-600">
                <span>{t.creditNotes.creditNoteDiscount}</span>
                <span>
                  -
                  {formatCurrency(
                    creditNote.discountAmount,
                    creditNote.currency,
                    locale
                  )}
                </span>
              </div>
            )}
            <div className="flex justify-between text-slate-600">
              <span>{t.invoices.vatTotal}</span>
              <span className="font-medium text-slate-900">
                {formatCurrency(
                  creditNote.taxAmount,
                  creditNote.currency,
                  locale
                )}
              </span>
            </div>
            <div className="flex justify-between border-t border-slate-200 pt-2.5 text-base font-bold text-slate-900">
              <span>{t.invoices.grandTotal}</span>
              <span>
                {formatCurrency(creditNote.total, creditNote.currency, locale)}
              </span>
            </div>
          </div>
        </div>

        {creditNote.notes && (
          <div className="mt-8 border-t border-slate-200 pt-6 text-sm text-slate-600">
            <p className="font-semibold text-slate-800">{t.invoices.notes}</p>
            <p className="mt-1 whitespace-pre-line">{creditNote.notes}</p>
          </div>
        )}
      </div>
    </div>
  );
}
