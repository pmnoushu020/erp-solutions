"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Printer,
  CheckCircle2,
  Send,
  Ban,
  Trash2,
  Mail,
  TrendingUp,
  X,
} from "lucide-react";
import { useLanguage } from "./LanguageProvider";
import { useWorkspace, type InvoiceLayoutValue } from "./WorkspaceProvider";
import { useSync } from "./SyncProvider";
import { offlineDb } from "@/lib/offline-db";
import { StatusBadge, type InvoiceStatusType } from "./StatusBadge";
import type { ClientTypeValue } from "./ClientForm";
import { formatCurrency, formatDate } from "@/lib/format";
import {
  InvoiceDocumentLayout,
  InvoiceLayoutSwitcher,
  normalizeInvoiceLayout,
} from "./InvoiceDocumentLayout";
import {
  isCustomFieldEmpty,
  isFileValue,
  type InvoiceCustomFieldConfig,
  type PrintableCustomFieldEntry,
} from "@/lib/custom-fields";

export interface InvoiceDetailData {
  id: string;
  invoiceNumber: string;
  status: InvoiceStatusType;
  issueDate: string;
  dueDate: string;
  currency: string;
  taxRate: string | number;
  discountType: string;
  discountValue: string | number;
  subtotal: string | number;
  discountAmount: string | number;
  taxAmount: string | number;
  total: string | number;
  paidAmount: string | number;
  notes: string | null;
  terms: string | null;
  customFields?: Record<string, unknown> | null;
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
    itemNote?: string | null;
    quantity: string | number;
    unitPrice: string | number;
    costPrice?: string | number;
    discount: string | number;
    taxRate: string | number;
    taxAmount: string | number;
    lineTotal: string | number;
  }>;
}

export function InvoiceDetail({
  initialInvoice,
  offlineLookupId,
}: {
  initialInvoice?: InvoiceDetailData;
  offlineLookupId?: string;
}) {
  const router = useRouter();
  const { t, locale } = useLanguage();
  const { workspace } = useWorkspace();
  const { isOnline, dbConnected, enqueueMutation } = useSync();

  const [invoice, setInvoice] = useState<InvoiceDetailData | null>(
    initialInvoice ?? null
  );
  const [updating, setUpdating] = useState(false);
  const [activeTab, setActiveTab] = useState<"invoice" | "profit">("invoice");
  const [showEmailModal, setShowEmailModal] = useState(false);
  const [layoutOverride, setLayoutOverride] =
    useState<InvoiceLayoutValue | null>(null);
  const activeLayout =
    layoutOverride ?? normalizeInvoiceLayout(workspace.invoiceLayout);
  const [customFieldsTitle, setCustomFieldsTitle] = useState(
    "Invoice More Information"
  );
  const [customFieldsTitleAr, setCustomFieldsTitleAr] = useState<string | null>(
    "معلومات إضافية للفاتورة"
  );
  const [customFieldDefs, setCustomFieldDefs] = useState<
    InvoiceCustomFieldConfig[]
  >([]);

  useEffect(() => {
    let active = true;
    fetch("/api/sales-settings/custom-fields", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data) return;
        if (data.title) setCustomFieldsTitle(data.title);
        if (data.titleAr !== undefined) setCustomFieldsTitleAr(data.titleAr);
        if (Array.isArray(data.fields)) setCustomFieldDefs(data.fields);
      })
      .catch(() => {
        // Ignore offline error
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!initialInvoice && offlineLookupId) {
      offlineDb.getInvoice<InvoiceDetailData>(offlineLookupId).then((cached) => {
        if (cached) setInvoice(cached);
      });
    }
  }, [initialInvoice, offlineLookupId]);

  if (!invoice) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
        {t.common.loading}
      </div>
    );
  }

  const updateStatus = async (status: InvoiceStatusType) => {
    setUpdating(true);
    const applyOffline = async () => {
      const nextPaid =
        status === "PAID"
          ? invoice.total
          : status === "DRAFT" || status === "CANCELLED"
            ? 0
            : invoice.paidAmount;
      const updated = { ...invoice, status, paidAmount: nextPaid };
      setInvoice(updated);
      await offlineDb.putInvoice(updated);
      await enqueueMutation({
        type: "UPDATE_INVOICE",
        endpoint: `/api/invoices/${invoice.id}`,
        method: "PATCH",
        targetId: invoice.id,
        payload: { status },
        label: `${invoice.invoiceNumber} → ${status}`,
      });
    };

    try {
      if (!isOnline || !dbConnected || invoice.id.startsWith("temp_")) {
        await applyOffline();
        return;
      }

      const res = await fetch(`/api/invoices/${invoice.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      const data = await res.json();
      if (res.ok && data.invoice) {
        setInvoice(data.invoice);
        await offlineDb.putInvoice(data.invoice);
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
    if (!window.confirm(t.invoices.deleteConfirm)) return;
    setUpdating(true);
    const removeOffline = async () => {
      await offlineDb.deleteInvoice(invoice.id);
      await enqueueMutation({
        type: "DELETE_INVOICE",
        endpoint: `/api/invoices/${invoice.id}`,
        method: "DELETE",
        targetId: invoice.id,
        payload: {},
        label: `${t.common.delete}: ${invoice.invoiceNumber}`,
      });
      router.push("/sales/invoicing/invoices");
      router.refresh();
    };

    try {
      if (!isOnline || !dbConnected || invoice.id.startsWith("temp_")) {
        await removeOffline();
        return;
      }
      const res = await fetch(`/api/invoices/${invoice.id}`, {
        method: "DELETE",
      });
      if (res.ok) {
        await offlineDb.deleteInvoice(invoice.id);
        router.push("/sales/invoicing/invoices");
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

  const balanceDue = Math.max(
    0,
    Number(invoice.total) - Number(invoice.paidAmount)
  );
  const orgName =
    locale === "ar" && workspace.nameAr ? workspace.nameAr : workspace.name;

  const cfValues =
    invoice.customFields &&
    typeof invoice.customFields === "object" &&
    !Array.isArray(invoice.customFields)
      ? invoice.customFields
      : {};

  const printableCustomFields: PrintableCustomFieldEntry[] = customFieldDefs
    .filter((f) => f.showOnPrint && !isCustomFieldEmpty(cfValues[f.fieldKey]))
    .map((f) => ({
      key: f.fieldKey,
      label: locale === "ar" && f.labelAr ? f.labelAr : f.label,
      type: f.fieldType,
      value: cfValues[f.fieldKey],
    }));

  const internalCustomFields: PrintableCustomFieldEntry[] = customFieldDefs
    .filter((f) => !f.showOnPrint && !isCustomFieldEmpty(cfValues[f.fieldKey]))
    .map((f) => ({
      key: f.fieldKey,
      label: locale === "ar" && f.labelAr ? f.labelAr : f.label,
      type: f.fieldType,
      value: cfValues[f.fieldKey],
    }));

  const resolvedCustomFieldsTitle =
    locale === "ar" && customFieldsTitleAr
      ? customFieldsTitleAr
      : customFieldsTitle;

  return (
    <div className="space-y-6">
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => router.push("/sales/invoicing/invoices")}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <ArrowLeft className="h-4 w-4 rtl:rotate-180" />
            <span>{t.common.back}</span>
          </button>
          <StatusBadge status={invoice.status} />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {invoice.status === "DRAFT" && (
            <button
              type="button"
              disabled={updating}
              onClick={() => updateStatus("SENT")}
              className="inline-flex items-center gap-1.5 rounded-lg border border-sky-200 bg-sky-50 px-3.5 py-2 text-sm font-semibold text-sky-700 hover:bg-sky-100"
            >
              <Send className="h-4 w-4" />
              <span>{t.invoices.markSent}</span>
            </button>
          )}
          {invoice.status !== "PAID" && invoice.status !== "CANCELLED" && (
            <button
              type="button"
              disabled={updating}
              onClick={() => updateStatus("PAID")}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
            >
              <CheckCircle2 className="h-4 w-4" />
              <span>{t.invoices.markPaid}</span>
            </button>
          )}
          {invoice.status !== "CANCELLED" && invoice.status !== "PAID" && (
            <button
              type="button"
              disabled={updating}
              onClick={() => updateStatus("CANCELLED")}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              <Ban className="h-4 w-4" />
              <span>{t.invoices.cancelInvoice}</span>
            </button>
          )}
          {(workspace.invoicingMethod === "PRINT" ||
            workspace.invoicingMethod === "BOTH" ||
            !workspace.invoicingMethod) && (
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Printer className="h-4 w-4" />
              <span>{t.common.print}</span>
            </button>
          )}
          {(workspace.invoicingMethod === "EMAIL_PDF" ||
            workspace.invoicingMethod === "BOTH") && (
            <button
              type="button"
              onClick={() => setShowEmailModal(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-3.5 py-2 text-sm font-semibold text-indigo-700 hover:bg-indigo-100"
            >
              <Mail className="h-4 w-4" />
              <span>{t.invoices.sendEmailPdf}</span>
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

      <div className="no-print mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-2">
        {workspace.showInvoiceProfitTab ? (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveTab("invoice")}
              className={`rounded-lg px-4 py-2 text-sm font-semibold transition ${
                activeTab === "invoice"
                  ? "bg-slate-900 text-white"
                  : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
              }`}
            >
              {t.invoices.invoiceViewTab}
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("profit")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-sm font-semibold transition ${
                activeTab === "profit"
                  ? "bg-indigo-600 text-white"
                  : "border border-indigo-200 bg-indigo-50 text-indigo-700 hover:bg-indigo-100"
              }`}
            >
              <TrendingUp className="h-4 w-4" />
              <span>{t.invoices.profitTab}</span>
            </button>
          </div>
        ) : (
          <div />
        )}
        {activeTab === "invoice" && (
          <InvoiceLayoutSwitcher
            value={activeLayout}
            onChange={setLayoutOverride}
          />
        )}
      </div>

      {activeTab === "profit" && workspace.showInvoiceProfitTab && (
        <div className="no-print mx-auto max-w-4xl rounded-2xl border border-indigo-200 bg-white p-6 shadow-xs sm:p-8">
          <h2 className="text-lg font-bold text-slate-900">
            {t.invoices.profitTab}
          </h2>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full border-collapse text-sm">
              <thead>
                <tr className="border-b-2 border-slate-200 text-xs font-semibold uppercase text-slate-600">
                  <th className="py-2.5 text-start">{t.invoices.lineItems}</th>
                  <th className="py-2.5 text-end">{t.invoices.qty}</th>
                  <th className="py-2.5 text-end">{t.invoices.unitPrice}</th>
                  <th className="py-2.5 text-end">{t.invoices.unitCost}</th>
                  <th className="py-2.5 text-end">{t.invoices.lineCost}</th>
                  <th className="py-2.5 text-end">{t.invoices.lineProfit}</th>
                  <th className="py-2.5 text-end">{t.invoices.marginPct}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {invoice.items.map((item) => {
                  const qty = Number(item.quantity) || 0;
                  const price = Number(item.unitPrice) || 0;
                  const cost = Number(item.costPrice ?? 0) || 0;
                  const disc = Number(item.discount) || 0;
                  const lineRev = Math.max(0, qty * price - disc);
                  const lineCost = qty * cost;
                  const profit = lineRev - lineCost;
                  const margin = lineRev > 0 ? (profit / lineRev) * 100 : 0;
                  return (
                    <tr key={item.id}>
                      <td className="py-2.5 font-medium text-slate-900">
                        {locale === "ar" && item.descriptionAr
                          ? item.descriptionAr
                          : item.description}
                      </td>
                      <td className="py-2.5 text-end">{qty}</td>
                      <td className="py-2.5 text-end">
                        {formatCurrency(price, invoice.currency, locale)}
                      </td>
                      <td className="py-2.5 text-end">
                        {formatCurrency(cost, invoice.currency, locale)}
                      </td>
                      <td className="py-2.5 text-end">
                        {formatCurrency(lineCost, invoice.currency, locale)}
                      </td>
                      <td
                        className={`py-2.5 text-end font-semibold ${
                          profit >= 0 ? "text-emerald-700" : "text-rose-600"
                        }`}
                      >
                        {formatCurrency(profit, invoice.currency, locale)}
                      </td>
                      <td className="py-2.5 text-end font-semibold">
                        {margin.toFixed(1)}%
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {(() => {
            const netRev = Math.max(
              0,
              Number(invoice.subtotal) - Number(invoice.discountAmount)
            );
            const totCost = invoice.items.reduce(
              (acc, item) =>
                acc +
                (Number(item.quantity) || 0) *
                  (Number(item.costPrice ?? 0) || 0),
              0
            );
            const netProf = netRev - totCost;
            const totMargin = netRev > 0 ? (netProf / netRev) * 100 : 0;
            return (
              <div className="mt-6 grid grid-cols-1 gap-3 rounded-xl bg-indigo-50/70 p-4 sm:grid-cols-4">
                <div>
                  <p className="text-sm text-slate-600">
                    {t.invoices.totalRevenue}
                  </p>
                  <p className="mt-1 text-lg font-bold text-slate-900">
                    {formatCurrency(netRev, invoice.currency, locale)}
                  </p>
                </div>
                <div>
                  <p className="text-sm text-slate-600">
                    {t.invoices.totalCost}
                  </p>
                  <p className="mt-1 text-lg font-bold text-slate-900">
                    {formatCurrency(totCost, invoice.currency, locale)}
                  </p>
                </div>
                <div>
                  <p className="text-sm text-slate-600">
                    {t.invoices.netProfit}
                  </p>
                  <p
                    className={`mt-1 text-lg font-bold ${
                      netProf >= 0 ? "text-emerald-700" : "text-rose-600"
                    }`}
                  >
                    {formatCurrency(netProf, invoice.currency, locale)}
                  </p>
                </div>
                <div>
                  <p className="text-sm text-slate-600">
                    {t.invoices.marginPct}
                  </p>
                  <p className="mt-1 text-lg font-bold text-indigo-700">
                    {totMargin.toFixed(1)}%
                  </p>
                </div>
              </div>
            );
          })()}
        </div>
      )}

      {showEmailModal && (
        <div className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-lg font-bold text-slate-900">
                {t.invoices.sendEmailPdf}
              </h3>
              <button
                type="button"
                onClick={() => setShowEmailModal(false)}
                className="rounded-lg p-1 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <p className="mt-3 text-sm text-slate-600">
              {t.invoices.emailPdfDesc}
            </p>
            <div className="mt-4 rounded-lg bg-slate-50 p-3 text-sm">
              <p>
                <span className="font-semibold">{t.clients.email}: </span>
                {invoice.client.email || "—"}
              </p>
              <p className="mt-1">
                <span className="font-semibold">
                  {t.invoices.invoiceNumber}:{" "}
                </span>
                <span className="font-mono">{invoice.invoiceNumber}</span>
              </p>
            </div>
            <div className="mt-5 flex flex-col gap-2.5 sm:flex-row">
              <button
                type="button"
                onClick={() => {
                  setShowEmailModal(false);
                  setActiveTab("invoice");
                  setTimeout(() => window.print(), 100);
                }}
                className="flex flex-1 items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50"
              >
                <Printer className="h-4 w-4" />
                <span>{t.invoices.downloadPdf}</span>
              </button>
              <a
                href={`mailto:${encodeURIComponent(
                  invoice.client.email ?? ""
                )}?subject=${encodeURIComponent(
                  `${invoice.invoiceNumber} — ${orgName}`
                )}&body=${encodeURIComponent(
                  `Dear ${invoice.client.name},\n\nPlease find attached Invoice ${invoice.invoiceNumber} for ${formatCurrency(invoice.total, invoice.currency, locale)}.\nDue Date: ${formatDate(invoice.dueDate, locale)}\n\nBest regards,\n${orgName}`
                )}`}
                className="flex flex-1 items-center justify-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
              >
                <Mail className="h-4 w-4" />
                <span>{t.invoices.openEmailApp}</span>
              </a>
            </div>
          </div>
        </div>
      )}

      {activeTab === "invoice" && (
        <InvoiceDocumentLayout
          layout={activeLayout}
          workspace={workspace}
          doc={{
            kind: "INVOICE",
            documentNumber: invoice.invoiceNumber,
            issueDate: invoice.issueDate,
            issueDateLabel: t.invoices.issueDate,
            secondaryDate: invoice.dueDate,
            secondaryDateLabel: t.invoices.dueDate,
            currency: invoice.currency,
            subtotal: invoice.subtotal,
            discountAmount: invoice.discountAmount,
            discountLabel: t.invoices.invoiceDiscount,
            taxAmount: invoice.taxAmount,
            total: invoice.total,
            paidAmount: invoice.paidAmount,
            balanceDue,
            notes: invoice.notes,
            terms: invoice.terms,
            customFieldsTitle: resolvedCustomFieldsTitle,
            customFieldsEntries: printableCustomFields,
            client: invoice.client,
            items: invoice.items,
          }}
        />
      )}

      {activeTab === "invoice" && internalCustomFields.length > 0 && (
        <div className="no-print mx-auto max-w-4xl rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <p className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-500">
            {resolvedCustomFieldsTitle} ({locale === "ar" ? "داخلي" : "Internal"})
          </p>
          <div className="grid grid-cols-1 gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
            {internalCustomFields.map((entry) => (
              <div key={entry.key} className="flex flex-wrap gap-1.5">
                <span className="font-semibold text-slate-600">
                  {entry.label}:
                </span>
                <span className="text-slate-900">
                  {entry.type === "CHECKBOX"
                    ? entry.value
                      ? locale === "ar"
                        ? "نعم"
                        : "Yes"
                      : locale === "ar"
                        ? "لا"
                        : "No"
                    : Array.isArray(entry.value)
                      ? entry.value.join(", ")
                      : isFileValue(entry.value)
                        ? entry.value.name
                        : String(entry.value)}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
