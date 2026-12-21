"use client";

import React from "react";
import { useLanguage } from "./LanguageProvider";
import type {
  InvoiceLayoutValue,
  WorkspaceData,
} from "./WorkspaceProvider";
import type { ClientTypeValue } from "./ClientForm";
import { formatCurrency, formatDate } from "@/lib/format";
import {
  isFileValue,
  type PrintableCustomFieldEntry,
} from "@/lib/custom-fields";

export const INVOICE_LAYOUTS: readonly InvoiceLayoutValue[] = [
  "CLASSIC",
  "MODERN",
  "MINIMAL",
];

export function normalizeInvoiceLayout(
  value?: string | null
): InvoiceLayoutValue {
  if (value === "MODERN" || value === "MINIMAL" || value === "CLASSIC") {
    return value;
  }
  return "CLASSIC";
}

export interface PrintableDocumentItem {
  id?: string | number;
  description: string;
  descriptionAr?: string | null;
  itemNote?: string | null;
  quantity: string | number;
  unitPrice: string | number;
  discount: string | number;
  taxRate: string | number;
  lineTotal: string | number;
}

export interface PrintableDocumentClient {
  type?: ClientTypeValue;
  name: string;
  nameAr?: string | null;
  contactPerson?: string | null;
  nationalId?: string | null;
  vatNumber?: string | null;
  crNumber?: string | null;
  address?: string | null;
  city?: string | null;
  country?: string | null;
  email?: string | null;
  phone?: string | null;
}

export interface PrintableDocumentData {
  kind: "INVOICE" | "ESTIMATE";
  documentNumber: string;
  issueDate: string;
  secondaryDateLabel: string;
  secondaryDate: string;
  issueDateLabel: string;
  currency: string;
  subtotal: string | number;
  discountAmount: string | number;
  discountLabel: string;
  taxAmount: string | number;
  total: string | number;
  paidAmount?: string | number;
  balanceDue?: string | number;
  notes?: string | null;
  terms?: string | null;
  customFieldsTitle?: string | null;
  customFieldsEntries?: PrintableCustomFieldEntry[];
  client: PrintableDocumentClient;
  items: PrintableDocumentItem[];
}

export function InvoiceLayoutSwitcher({
  value,
  onChange,
  compact = false,
}: {
  value: InvoiceLayoutValue;
  onChange: (layout: InvoiceLayoutValue) => void;
  compact?: boolean;
}) {
  const { t } = useLanguage();
  const lp = t.salesSettings.layoutsPage;

  return (
    <div
      className="no-print inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-100 p-1"
      role="group"
      aria-label={lp.layoutLabel}
    >
      {!compact && (
        <span className="px-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
          {lp.layoutLabel}
        </span>
      )}
      {INVOICE_LAYOUTS.map((layout) => {
        const active = value === layout;
        return (
          <button
            key={layout}
            type="button"
            onClick={() => onChange(layout)}
            className={`rounded-md px-2.5 py-1 text-xs font-semibold transition ${
              active
                ? "bg-white text-emerald-700 shadow-xs ring-1 ring-slate-200"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            {lp.options[layout].name}
          </button>
        );
      })}
    </div>
  );
}

export function InvoiceLayoutThumbnail({
  layout,
}: {
  layout: InvoiceLayoutValue;
}) {
  if (layout === "MODERN") {
    return (
      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white shadow-2xs">
        <div className="h-1.5 bg-emerald-500" />
        <div className="flex items-center justify-between bg-slate-900 px-3 py-2.5">
          <div className="space-y-1">
            <div className="h-2 w-16 rounded-xs bg-white/90" />
            <div className="h-1.5 w-11 rounded-xs bg-emerald-400" />
          </div>
          <div className="space-y-1 text-end">
            <div className="ms-auto h-2 w-12 rounded-xs bg-white/80" />
            <div className="ms-auto h-1.5 w-9 rounded-xs bg-slate-400" />
          </div>
        </div>
        <div className="space-y-2 p-3">
          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1 rounded-sm bg-slate-50 p-1.5">
              <div className="h-1.5 w-8 rounded-xs bg-slate-400" />
              <div className="h-1.5 w-14 rounded-xs bg-slate-700" />
            </div>
            <div className="space-y-1 rounded-sm bg-emerald-50 p-1.5">
              <div className="ms-auto h-1.5 w-8 rounded-xs bg-emerald-600/70" />
              <div className="ms-auto h-2 w-12 rounded-xs bg-emerald-700" />
            </div>
          </div>
          <div className="space-y-1 pt-0.5">
            <div className="h-2 w-full rounded-xs bg-slate-800" />
            <div className="h-1.5 w-full rounded-xs bg-slate-100" />
            <div className="h-1.5 w-full rounded-xs bg-white" />
            <div className="h-1.5 w-full rounded-xs bg-slate-100" />
          </div>
          <div className="ms-auto h-4 w-20 rounded-sm bg-slate-900" />
        </div>
      </div>
    );
  }

  if (layout === "MINIMAL") {
    return (
      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white p-3 shadow-2xs">
        <div className="flex items-start justify-between border-b border-slate-900 pb-2">
          <div className="space-y-1">
            <div className="h-2 w-16 rounded-xs bg-slate-900" />
            <div className="h-1 w-12 rounded-xs bg-slate-400" />
          </div>
          <div className="h-2 w-10 rounded-xs bg-slate-700" />
        </div>
        <div className="mt-2 grid grid-cols-3 gap-1.5 border-b border-slate-200 pb-2">
          <div className="h-1.5 w-9 rounded-xs bg-slate-400" />
          <div className="h-1.5 w-9 rounded-xs bg-slate-400" />
          <div className="ms-auto h-1.5 w-10 rounded-xs bg-slate-900" />
        </div>
        <div className="mt-2 space-y-1.5">
          <div className="flex justify-between border-b border-slate-300 pb-1">
            <div className="h-1 w-16 rounded-xs bg-slate-500" />
            <div className="h-1 w-6 rounded-xs bg-slate-500" />
          </div>
          <div className="flex justify-between border-b border-slate-100 pb-1">
            <div className="h-1 w-20 rounded-xs bg-slate-300" />
            <div className="h-1 w-7 rounded-xs bg-slate-400" />
          </div>
          <div className="flex justify-between border-b border-slate-100 pb-1">
            <div className="h-1 w-14 rounded-xs bg-slate-300" />
            <div className="h-1 w-7 rounded-xs bg-slate-400" />
          </div>
        </div>
        <div className="mt-2.5 flex justify-end">
          <div className="h-2 w-14 border-t border-slate-900 pt-1">
            <div className="h-1.5 w-full rounded-xs bg-slate-900" />
          </div>
        </div>
      </div>
    );
  }

  // CLASSIC
  return (
    <div className="overflow-hidden rounded-lg border border-slate-200 bg-white p-3 shadow-2xs">
      <div className="flex items-start justify-between border-b border-slate-200 pb-2">
        <div className="space-y-1">
          <div className="h-2 w-16 rounded-xs bg-slate-900" />
          <div className="h-1.5 w-12 rounded-xs bg-emerald-600/80" />
          <div className="h-1 w-10 rounded-xs bg-slate-300" />
        </div>
        <div className="space-y-1 text-end">
          <div className="ms-auto h-2 w-12 rounded-xs bg-slate-800" />
          <div className="ms-auto h-1 w-10 rounded-xs bg-slate-300" />
        </div>
      </div>
      <div className="mt-2 grid grid-cols-2 gap-2">
        <div className="space-y-1 rounded-sm bg-slate-50 p-1.5">
          <div className="h-1 w-7 rounded-xs bg-slate-400" />
          <div className="h-1.5 w-14 rounded-xs bg-slate-800" />
          <div className="h-1 w-10 rounded-xs bg-slate-300" />
        </div>
        <div className="flex flex-col items-end justify-center rounded-sm border border-slate-100 p-1.5">
          <div className="h-1 w-8 rounded-xs bg-slate-400" />
          <div className="mt-1 h-2 w-12 rounded-xs bg-emerald-600" />
        </div>
      </div>
      <div className="mt-2 space-y-1">
        <div className="h-1.5 w-full border-b border-slate-300 bg-slate-50" />
        <div className="h-1.5 w-full border-b border-slate-100" />
        <div className="h-1.5 w-full border-b border-slate-100" />
      </div>
      <div className="mt-2 ms-auto h-2 w-14 rounded-xs bg-slate-800" />
    </div>
  );
}

export function InvoiceDocumentLayout({
  layout,
  doc,
  workspace,
  isPreviewModal = false,
}: {
  layout: InvoiceLayoutValue;
  doc: PrintableDocumentData;
  workspace: WorkspaceData;
  isPreviewModal?: boolean;
}) {
  const { t, locale } = useLanguage();

  const orgName =
    locale === "ar" && workspace.nameAr ? workspace.nameAr : workspace.name;
  const isIndividual = doc.client.type === "INDIVIDUAL";

  const docTitle =
    doc.kind === "ESTIMATE"
      ? `${t.estimates.estimateDoc} / ${t.estimates.estimateDocAr}`
      : isIndividual
        ? `${t.invoices.simplifiedTaxInvoice} / ${t.invoices.simplifiedTaxInvoiceAr}`
        : `${t.invoices.taxInvoice} / ${t.invoices.taxInvoiceAr}`;

  const clientPrimaryName =
    locale === "ar" && doc.client.nameAr ? doc.client.nameAr : doc.client.name;
  const clientSecondaryName =
    doc.client.nameAr && doc.client.name
      ? locale === "ar"
        ? doc.client.name
        : doc.client.nameAr
      : null;

  const clientAddressLine = [
    doc.client.address,
    doc.client.city,
    doc.client.country,
  ]
    .filter(Boolean)
    .join(", ");

  const hasPaidRow = doc.kind === "INVOICE" && doc.paidAmount !== undefined;
  const highlightAmount =
    doc.kind === "INVOICE" && doc.balanceDue !== undefined
      ? doc.balanceDue
      : doc.total;
  const highlightLabel =
    doc.kind === "INVOICE" && doc.balanceDue !== undefined
      ? t.invoices.balanceDue
      : t.invoices.grandTotal;

  const containerClass = isPreviewModal
    ? "w-full overflow-hidden rounded-xl border border-slate-200 bg-white"
    : "print-container mx-auto max-w-4xl overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs";

  const renderClientDetails = () => (
    <div className="mt-2 space-y-0.5 text-sm text-slate-700">
      {isIndividual ? (
        doc.client.nationalId && (
          <p className="font-mono text-xs sm:text-sm">
            {t.clients.nationalId}: {doc.client.nationalId}
          </p>
        )
      ) : (
        <>
          {doc.client.contactPerson && (
            <p>
              {t.clients.contactPerson}: {doc.client.contactPerson}
            </p>
          )}
          {doc.client.vatNumber && (
            <p className="font-mono text-xs sm:text-sm">
              {t.clients.vatNumber}: {doc.client.vatNumber}
            </p>
          )}
          {doc.client.crNumber && (
            <p className="font-mono text-xs sm:text-sm">
              {t.clients.crNumber}: {doc.client.crNumber}
            </p>
          )}
        </>
      )}
      {clientAddressLine && <p>{clientAddressLine}</p>}
      {doc.client.email && <p>{doc.client.email}</p>}
      {doc.client.phone && <p>{doc.client.phone}</p>}
    </div>
  );

  const renderCustomFields = (compact = false) => {
    const entries = doc.customFieldsEntries ?? [];
    if (entries.length === 0) return null;
    const isAr = locale === "ar";
    return (
      <div
        className={`border-t border-slate-200 ${
          compact ? "mt-5 pt-4" : "mt-7 pt-5"
        }`}
      >
        {doc.customFieldsTitle && (
          <p className="mb-2.5 text-xs font-bold uppercase tracking-wider text-slate-500">
            {doc.customFieldsTitle}
          </p>
        )}
        <div
          className={`grid grid-cols-1 gap-x-6 gap-y-2 sm:grid-cols-2 ${
            compact ? "text-xs" : "text-xs sm:text-sm"
          }`}
        >
          {entries.map((entry) => {
            let content: React.ReactNode;
            if (entry.type === "CHECKBOX") {
              content = entry.value ? (isAr ? "نعم" : "Yes") : isAr ? "لا" : "No";
            } else if (entry.type === "RATING") {
              const stars = Number(entry.value) || 0;
              content = `${"★".repeat(Math.min(5, Math.max(0, stars)))}${"☆".repeat(Math.max(0, 5 - stars))} (${stars}/5)`;
            } else if (entry.type === "CURRENCY") {
              content = formatCurrency(
                Number(entry.value) || 0,
                doc.currency,
                locale
              );
            } else if (Array.isArray(entry.value)) {
              content = entry.value.join(", ");
            } else if (isFileValue(entry.value)) {
              content =
                entry.type === "IMAGE" ? (
                  <img
                    src={entry.value.dataUrl}
                    alt={entry.value.name}
                    className="mt-1 h-16 max-w-36 rounded border border-slate-200 object-contain"
                  />
                ) : (
                  <a
                    href={entry.value.dataUrl}
                    download={entry.value.name}
                    className="font-medium text-emerald-700 underline hover:text-emerald-800"
                  >
                    {entry.value.name}
                  </a>
                );
            } else if (entry.type === "URL") {
              const url = String(entry.value);
              content = (
                <a
                  href={url}
                  target="_blank"
                  rel="noreferrer"
                  className="text-emerald-700 underline hover:text-emerald-800"
                >
                  {url}
                </a>
              );
            } else {
              content = String(entry.value);
            }

            return (
              <div
                key={entry.key}
                className="flex flex-wrap items-baseline gap-1.5"
              >
                <span className="font-semibold text-slate-600">
                  {entry.label}:
                </span>
                <span className="whitespace-pre-line text-slate-900">
                  {content}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  const renderNotesAndTerms = (compact = false) => {
    if (!doc.notes && !doc.terms) return null;
    return (
      <div
        className={`grid grid-cols-1 gap-4 border-t border-slate-200 text-slate-600 sm:grid-cols-2 ${
          compact ? "mt-6 pt-4 text-xs" : "mt-8 pt-6 text-xs sm:text-sm"
        }`}
      >
        {doc.notes && (
          <div>
            <p className="font-semibold text-slate-800">{t.invoices.notes}</p>
            <p className="mt-1 whitespace-pre-line">{doc.notes}</p>
          </div>
        )}
        {doc.terms && (
          <div>
            <p className="font-semibold text-slate-800">{t.invoices.terms}</p>
            <p className="mt-1 whitespace-pre-line">{doc.terms}</p>
          </div>
        )}
      </div>
    );
  };

  /* ------------------------------------------------------------------ */
  /* LAYOUT 2: MODERN                                                    */
  /* ------------------------------------------------------------------ */
  if (layout === "MODERN") {
    return (
      <div className={containerClass}>
        <div className="h-2 w-full bg-emerald-500" />
        <div className="flex flex-wrap items-start justify-between gap-6 bg-slate-900 px-6 py-7 text-white sm:px-10 sm:py-8">
          <div>
            <p className="text-2xl font-bold tracking-tight text-white">
              {orgName}
            </p>
            <p className="mt-1 text-xs font-semibold uppercase tracking-widest text-emerald-400">
              {docTitle}
            </p>
            {(workspace.vatNumber || workspace.crNumber || workspace.address) && (
              <div className="mt-3 space-y-0.5 text-xs text-slate-300">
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
            <span className="inline-block rounded-lg bg-white/10 px-3 py-1 font-mono text-xl font-bold tracking-tight text-white ring-1 ring-white/15">
              {doc.documentNumber}
            </span>
            <div className="mt-3 space-y-1 text-xs text-slate-300">
              <p>
                {doc.issueDateLabel}:{" "}
                <span className="font-semibold text-white">
                  {formatDate(doc.issueDate, locale)}
                </span>
              </p>
              <p>
                {doc.secondaryDateLabel}:{" "}
                <span className="font-semibold text-white">
                  {formatDate(doc.secondaryDate, locale)}
                </span>
              </p>
            </div>
          </div>
        </div>

        <div className="p-6 sm:p-10">
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-12">
            <div className="rounded-xl bg-slate-50 p-4 sm:col-span-7">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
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
                {clientPrimaryName}
              </p>
              {clientSecondaryName && (
                <p className="text-sm text-slate-600">{clientSecondaryName}</p>
              )}
              {renderClientDetails()}
            </div>

            <div className="flex flex-col justify-between rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 text-end sm:col-span-5">
              <p className="text-xs font-bold uppercase tracking-wider text-emerald-800">
                {highlightLabel}
              </p>
              <p className="my-2 text-3xl font-extrabold tracking-tight text-emerald-700">
                {formatCurrency(highlightAmount, doc.currency, locale)}
              </p>
              <p className="text-xs font-medium text-emerald-900/70">
                {t.invoices.currency}: {doc.currency}
              </p>
            </div>
          </div>

          <div className="mt-7 overflow-x-auto rounded-xl border border-slate-200">
            <table className="w-full border-collapse text-sm">
              <thead>
                <tr className="bg-slate-900 text-xs font-semibold uppercase tracking-wider text-white">
                  <th className="px-3 py-3 text-start">#</th>
                  <th className="px-3 py-3 text-start">{t.invoices.lineItems}</th>
                  <th className="px-3 py-3 text-end">{t.invoices.qty}</th>
                  <th className="px-3 py-3 text-end">{t.invoices.unitPrice}</th>
                  <th className="px-3 py-3 text-end">{t.invoices.discount}</th>
                  <th className="px-3 py-3 text-end">{t.invoices.vatPct}</th>
                  <th className="px-3 py-3 text-end">{t.invoices.lineTotal}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {doc.items.map((item, index) => (
                  <tr
                    key={item.id ?? index}
                    className={index % 2 === 1 ? "bg-slate-50/80" : "bg-white"}
                  >
                    <td className="px-3 py-3 text-slate-400">{index + 1}</td>
                    <td className="px-3 py-3">
                      <div className="font-semibold text-slate-900">
                        {locale === "ar" && item.descriptionAr
                          ? item.descriptionAr
                          : item.description}
                      </div>
                      {item.descriptionAr && (
                        <div className="text-xs text-slate-500">
                          {locale === "ar"
                            ? item.description
                            : item.descriptionAr}
                        </div>
                      )}
                      {item.itemNote && (
                        <div className="mt-0.5 text-xs italic text-slate-500">
                          {item.itemNote}
                        </div>
                      )}
                    </td>
                    <td className="px-3 py-3 text-end text-slate-700">
                      {Number(item.quantity)}
                    </td>
                    <td className="whitespace-nowrap px-3 py-3 text-end text-slate-700">
                      {formatCurrency(item.unitPrice, doc.currency, locale)}
                    </td>
                    <td className="whitespace-nowrap px-3 py-3 text-end text-slate-700">
                      {formatCurrency(item.discount, doc.currency, locale)}
                    </td>
                    <td className="px-3 py-3 text-end text-slate-700">
                      {Number(item.taxRate)}%
                    </td>
                    <td className="whitespace-nowrap px-3 py-3 text-end font-semibold text-slate-900">
                      {formatCurrency(item.lineTotal, doc.currency, locale)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="mt-7 flex flex-col-reverse gap-6 sm:flex-row sm:items-end sm:justify-between">
            <div className="flex-1 text-xs text-slate-600">
              {doc.notes && (
                <div className="mb-3">
                  <p className="font-semibold text-slate-800">
                    {t.invoices.notes}
                  </p>
                  <p className="mt-1 whitespace-pre-line">{doc.notes}</p>
                </div>
              )}
              {doc.terms && (
                <div>
                  <p className="font-semibold text-slate-800">
                    {t.invoices.terms}
                  </p>
                  <p className="mt-1 whitespace-pre-line">{doc.terms}</p>
                </div>
              )}
            </div>

            <div className="w-full shrink-0 overflow-hidden rounded-xl border border-slate-200 sm:w-80">
              <div className="space-y-2 bg-slate-50 px-4 py-3 text-sm">
                <div className="flex justify-between text-slate-600">
                  <span>{t.invoices.subtotal}</span>
                  <span className="font-medium text-slate-900">
                    {formatCurrency(doc.subtotal, doc.currency, locale)}
                  </span>
                </div>
                {Number(doc.discountAmount) > 0 && (
                  <div className="flex justify-between text-rose-600">
                    <span>{doc.discountLabel}</span>
                    <span>
                      -
                      {formatCurrency(doc.discountAmount, doc.currency, locale)}
                    </span>
                  </div>
                )}
                <div className="flex justify-between text-slate-600">
                  <span>{t.invoices.vatTotal}</span>
                  <span className="font-medium text-slate-900">
                    {formatCurrency(doc.taxAmount, doc.currency, locale)}
                  </span>
                </div>
                {hasPaidRow && (
                  <div className="flex justify-between text-xs text-slate-500">
                    <span>{t.invoices.paidAmount}</span>
                    <span>
                      {formatCurrency(doc.paidAmount!, doc.currency, locale)}
                    </span>
                  </div>
                )}
              </div>
              <div className="flex items-center justify-between bg-slate-900 px-4 py-3 text-base font-bold text-white">
                <span>{t.invoices.grandTotal}</span>
                <span className="text-emerald-400">
                  {formatCurrency(doc.total, doc.currency, locale)}
                </span>
              </div>
            </div>
          </div>
          {renderCustomFields(false)}
        </div>
      </div>
    );
  }

  /* ------------------------------------------------------------------ */
  /* LAYOUT 3: MINIMAL (compact, ink-saving editorial)                   */
  /* ------------------------------------------------------------------ */
  if (layout === "MINIMAL") {
    return (
      <div className={`${containerClass} p-6 sm:p-9`}>
        <div className="flex flex-wrap items-end justify-between gap-4 border-b-2 border-slate-900 pb-4">
          <div>
            <p className="text-lg font-bold tracking-tight text-slate-900">
              {orgName}
            </p>
            {(workspace.vatNumber || workspace.crNumber || workspace.address) && (
              <p className="mt-0.5 text-xs text-slate-600">
                {[
                  workspace.vatNumber ? `VAT ${workspace.vatNumber}` : null,
                  workspace.crNumber ? `CR ${workspace.crNumber}` : null,
                  workspace.address,
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
            )}
          </div>
          <div className="text-end">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">
              {docTitle}
            </p>
            <p className="mt-0.5 font-mono text-xl font-bold text-slate-900">
              {doc.documentNumber}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4 border-b border-slate-200 py-4 text-xs sm:grid-cols-4">
          <div>
            <p className="uppercase tracking-wider text-slate-400">
              {doc.issueDateLabel}
            </p>
            <p className="mt-1 font-semibold text-slate-900">
              {formatDate(doc.issueDate, locale)}
            </p>
          </div>
          <div>
            <p className="uppercase tracking-wider text-slate-400">
              {doc.secondaryDateLabel}
            </p>
            <p className="mt-1 font-semibold text-slate-900">
              {formatDate(doc.secondaryDate, locale)}
            </p>
          </div>
          <div>
            <p className="uppercase tracking-wider text-slate-400">
              {t.invoices.currency}
            </p>
            <p className="mt-1 font-semibold text-slate-900">{doc.currency}</p>
          </div>
          <div className="sm:text-end">
            <p className="uppercase tracking-wider text-slate-400">
              {highlightLabel}
            </p>
            <p className="mt-1 text-base font-bold text-slate-900">
              {formatCurrency(highlightAmount, doc.currency, locale)}
            </p>
          </div>
        </div>

        <div className="py-4">
          <div className="flex items-baseline gap-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              {t.invoices.billTo}
            </span>
            <span className="text-xs text-slate-500">
              ({isIndividual ? t.clients.individual : t.clients.business})
            </span>
          </div>
          <p className="mt-1 text-base font-bold text-slate-900">
            {clientPrimaryName}
            {clientSecondaryName && (
              <span className="ms-2 text-sm font-normal text-slate-500">
                {clientSecondaryName}
              </span>
            )}
          </p>
          <p className="mt-0.5 text-xs text-slate-600">
            {[
              isIndividual && doc.client.nationalId
                ? `${t.clients.nationalId}: ${doc.client.nationalId}`
                : null,
              !isIndividual && doc.client.vatNumber
                ? `${t.clients.vatNumber}: ${doc.client.vatNumber}`
                : null,
              !isIndividual && doc.client.crNumber
                ? `${t.clients.crNumber}: ${doc.client.crNumber}`
                : null,
              clientAddressLine || null,
              doc.client.email || null,
              doc.client.phone || null,
            ]
              .filter(Boolean)
              .join(" · ")}
          </p>
        </div>

        <div className="mt-2 overflow-x-auto">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="border-y border-slate-900 text-xs font-semibold uppercase tracking-wider text-slate-700">
                <th className="py-2 text-start">#</th>
                <th className="py-2 text-start">{t.invoices.lineItems}</th>
                <th className="py-2 text-end">{t.invoices.qty}</th>
                <th className="py-2 text-end">{t.invoices.unitPrice}</th>
                <th className="py-2 text-end">{t.invoices.discount}</th>
                <th className="py-2 text-end">{t.invoices.vatPct}</th>
                <th className="py-2 text-end">{t.invoices.lineTotal}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {doc.items.map((item, index) => (
                <tr key={item.id ?? index}>
                  <td className="py-2 text-xs text-slate-400">{index + 1}</td>
                  <td className="py-2">
                    <span className="font-medium text-slate-900">
                      {locale === "ar" && item.descriptionAr
                        ? item.descriptionAr
                        : item.description}
                    </span>
                    {item.descriptionAr && (
                      <span className="ms-2 text-xs text-slate-500">
                        {locale === "ar"
                          ? item.description
                          : item.descriptionAr}
                      </span>
                    )}
                    {item.itemNote && (
                      <div className="mt-0.5 text-xs italic text-slate-500">
                        {item.itemNote}
                      </div>
                    )}
                  </td>
                  <td className="py-2 text-end tabular-nums text-slate-700">
                    {Number(item.quantity)}
                  </td>
                  <td className="whitespace-nowrap py-2 text-end tabular-nums text-slate-700">
                    {formatCurrency(item.unitPrice, doc.currency, locale)}
                  </td>
                  <td className="whitespace-nowrap py-2 text-end tabular-nums text-slate-700">
                    {formatCurrency(item.discount, doc.currency, locale)}
                  </td>
                  <td className="py-2 text-end tabular-nums text-slate-700">
                    {Number(item.taxRate)}%
                  </td>
                  <td className="whitespace-nowrap py-2 text-end font-semibold tabular-nums text-slate-900">
                    {formatCurrency(item.lineTotal, doc.currency, locale)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="mt-5 flex justify-end">
          <div className="w-full max-w-xs space-y-1.5 text-xs sm:text-sm">
            <div className="flex justify-between text-slate-600">
              <span>{t.invoices.subtotal}</span>
              <span className="tabular-nums text-slate-900">
                {formatCurrency(doc.subtotal, doc.currency, locale)}
              </span>
            </div>
            {Number(doc.discountAmount) > 0 && (
              <div className="flex justify-between text-rose-600">
                <span>{doc.discountLabel}</span>
                <span className="tabular-nums">
                  -{formatCurrency(doc.discountAmount, doc.currency, locale)}
                </span>
              </div>
            )}
            <div className="flex justify-between text-slate-600">
              <span>{t.invoices.vatTotal}</span>
              <span className="tabular-nums text-slate-900">
                {formatCurrency(doc.taxAmount, doc.currency, locale)}
              </span>
            </div>
            <div className="flex justify-between border-y-2 border-slate-900 py-2 text-sm font-bold text-slate-900 sm:text-base">
              <span>{t.invoices.grandTotal}</span>
              <span className="tabular-nums">
                {formatCurrency(doc.total, doc.currency, locale)}
              </span>
            </div>
            {hasPaidRow && (
              <div className="flex justify-between pt-0.5 text-xs text-slate-500">
                <span>{t.invoices.paidAmount}</span>
                <span className="tabular-nums">
                  {formatCurrency(doc.paidAmount!, doc.currency, locale)}
                </span>
              </div>
            )}
          </div>
        </div>

        {renderCustomFields(true)}
        {renderNotesAndTerms(true)}
      </div>
    );
  }

  /* ------------------------------------------------------------------ */
  /* LAYOUT 1: CLASSIC (default corporate sheet)                         */
  /* ------------------------------------------------------------------ */
  return (
    <div className={`${containerClass} p-6 sm:p-10`}>
      <div className="flex flex-wrap items-start justify-between gap-6 border-b border-slate-200 pb-6">
        <div>
          <p className="text-xl font-bold text-slate-900">{orgName}</p>
          <p className="mt-1 text-sm font-semibold uppercase tracking-widest text-emerald-700">
            {docTitle}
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
            {doc.documentNumber}
          </p>
          <div className="mt-2 space-y-1 text-sm text-slate-600">
            <p>
              {doc.issueDateLabel}:{" "}
              <span className="font-semibold text-slate-800">
                {formatDate(doc.issueDate, locale)}
              </span>
            </p>
            <p>
              {doc.secondaryDateLabel}:{" "}
              <span className="font-semibold text-slate-800">
                {formatDate(doc.secondaryDate, locale)}
              </span>
            </p>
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
            {clientPrimaryName}
          </p>
          {clientSecondaryName && (
            <p className="text-sm text-slate-600">{clientSecondaryName}</p>
          )}
          {renderClientDetails()}
        </div>

        <div className="flex flex-col justify-center rounded-xl border border-slate-100 p-4 text-end">
          <p className="text-sm font-medium text-slate-600">
            {highlightLabel}
          </p>
          <p className="mt-1 text-3xl font-bold text-emerald-700">
            {formatCurrency(highlightAmount, doc.currency, locale)}
          </p>
          <p className="mt-1 text-sm text-slate-500">
            {t.invoices.currency}: {doc.currency}
          </p>
        </div>
      </div>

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
            {doc.items.map((item, index) => (
              <tr key={item.id ?? index}>
                <td className="py-3 text-slate-400">{index + 1}</td>
                <td className="py-3">
                  <div className="font-medium text-slate-900">
                    {locale === "ar" && item.descriptionAr
                      ? item.descriptionAr
                      : item.description}
                  </div>
                  {item.descriptionAr && (
                    <div className="text-xs text-slate-500">
                      {locale === "ar" ? item.description : item.descriptionAr}
                    </div>
                  )}
                  {item.itemNote && (
                    <div className="mt-0.5 text-xs italic text-slate-500">
                      {item.itemNote}
                    </div>
                  )}
                </td>
                <td className="py-3 text-end text-slate-700">
                  {Number(item.quantity)}
                </td>
                <td className="whitespace-nowrap py-3 text-end text-slate-700">
                  {formatCurrency(item.unitPrice, doc.currency, locale)}
                </td>
                <td className="whitespace-nowrap py-3 text-end text-slate-700">
                  {formatCurrency(item.discount, doc.currency, locale)}
                </td>
                <td className="py-3 text-end text-slate-700">
                  {Number(item.taxRate)}%
                </td>
                <td className="whitespace-nowrap py-3 text-end font-semibold text-slate-900">
                  {formatCurrency(item.lineTotal, doc.currency, locale)}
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
              {formatCurrency(doc.subtotal, doc.currency, locale)}
            </span>
          </div>
          {Number(doc.discountAmount) > 0 && (
            <div className="flex justify-between text-rose-600">
              <span>{doc.discountLabel}</span>
              <span>
                -{formatCurrency(doc.discountAmount, doc.currency, locale)}
              </span>
            </div>
          )}
          <div className="flex justify-between text-slate-600">
            <span>{t.invoices.vatTotal}</span>
            <span className="font-medium text-slate-900">
              {formatCurrency(doc.taxAmount, doc.currency, locale)}
            </span>
          </div>
          <div className="flex justify-between border-t border-slate-200 pt-2.5 text-base font-bold text-slate-900">
            <span>{t.invoices.grandTotal}</span>
            <span>{formatCurrency(doc.total, doc.currency, locale)}</span>
          </div>
          {hasPaidRow && (
            <div className="flex justify-between text-xs text-slate-500">
              <span>{t.invoices.paidAmount}</span>
              <span>
                {formatCurrency(doc.paidAmount!, doc.currency, locale)}
              </span>
            </div>
          )}
        </div>
      </div>

      {renderCustomFields(false)}
      {renderNotesAndTerms(false)}
    </div>
  );
}
