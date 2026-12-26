"use client";

import React from "react";
import Link from "next/link";
import { Printer, X } from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";
import { useWorkspace } from "@/components/WorkspaceProvider";
import { formatCurrency } from "@/lib/format";

export interface ReceiptPaymentData {
  id: string;
  paymentNumber: string;
  supplierId: string;
  supplier: {
    id: string;
    name: string;
    nameAr: string | null;
    supplierCode?: string | null;
    phone?: string | null;
    vatNumber?: string | null;
    address?: string | null;
    city?: string | null;
  };
  purchaseInvoiceId: string | null;
  purchaseInvoice: { id: string; invoiceNumber: string; total: string | number } | null;
  status: string;
  paymentMethod: string;
  paymentDate: string;
  currency?: string;
  amount: string | number;
  referenceNo: string | null;
  notes: string | null;
  treasuryAccountId?: string | null;
  journalEntry?: { id: string; entryNumber: string; status: string } | null;
}

interface TreasuryLite {
  id: string;
  accountCode: string;
  name: string;
  nameAr: string | null;
}

interface SupplierPaymentReceiptModalProps {
  payment: ReceiptPaymentData | null;
  treasuries?: TreasuryLite[];
  onClose: () => void;
}

export function SupplierPaymentReceiptModal({
  payment,
  treasuries = [],
  onClose,
}: SupplierPaymentReceiptModalProps) {
  const { locale } = useLanguage();
  const { workspace } = useWorkspace();
  const isAr = locale === "ar";

  if (!payment) return null;

  const curr = payment.currency || workspace.defaultCurrency || "SAR";
  const orgName = isAr && workspace.nameAr ? workspace.nameAr : workspace.name;
  const supName =
    isAr && payment.supplier.nameAr
      ? payment.supplier.nameAr
      : payment.supplier.name;
  const matchedTreasury = payment.treasuryAccountId
    ? treasuries.find((t) => t.id === payment.treasuryAccountId) ?? null
    : null;
  const treasuryLabel = matchedTreasury
    ? `${matchedTreasury.accountCode} — ${
        isAr && matchedTreasury.nameAr ? matchedTreasury.nameAr : matchedTreasury.name
      }`
    : isAr
      ? "تلقائي حسب طريقة الدفع"
      : "Auto (by Payment Method)";

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/60 p-4 print:static print:block print:bg-transparent print:p-0">
      <div className="max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl print:max-h-none print:max-w-full print:overflow-visible print:rounded-none print:p-0 print:shadow-none">
        {/* Toolbar */}
        <div className="no-print mb-5 flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
          <div className="flex items-center gap-2">
            <h3 className="text-base font-bold text-slate-900">
              {isAr
                ? "إيصال صرف للمورد / سند دفع"
                : "Supplier Payment Receipt Voucher"}
            </h3>
            {payment.journalEntry && (
              <Link
                href="/accounting/journal-entries"
                className="rounded bg-indigo-50 px-2 py-0.5 font-mono text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
              >
                {payment.journalEntry.entryNumber}
              </Link>
            )}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Printer className="h-3.5 w-3.5" />
              <span>{isAr ? "طباعة الإيصال / PDF" : "Print Receipt / PDF"}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Printable Document */}
        <div className="print-container space-y-6 rounded-xl border border-slate-200 bg-white p-6 sm:p-8">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-5">
            <div>
              <p className="text-xl font-bold text-slate-900">{orgName}</p>
              {workspace.address && (
                <p className="mt-1 text-xs text-slate-600">{workspace.address}</p>
              )}
              {workspace.vatNumber && (
                <p className="mt-1 text-xs text-slate-500">
                  {isAr ? "الرقم الضريبي:" : "VAT #:"}{" "}
                  <span className="font-mono font-semibold text-slate-700">
                    {workspace.vatNumber}
                  </span>
                </p>
              )}
              <p className="mt-3 text-xs font-bold uppercase tracking-widest text-emerald-700">
                {isAr
                  ? "سند صرف للمورد / Payment Receipt"
                  : "Supplier Payment Receipt / Voucher"}
              </p>
            </div>

            <div className="text-end">
              <p className="font-mono text-2xl font-bold text-slate-900">
                {payment.paymentNumber}
              </p>
              <p className="mt-1 text-xs text-slate-600">
                {isAr ? "التاريخ:" : "Payment Date:"}{" "}
                <span className="font-semibold text-slate-900">
                  {payment.paymentDate.slice(0, 10)}
                </span>
              </p>
              {payment.purchaseInvoice && (
                <p className="mt-1 text-xs text-slate-600">
                  {isAr ? "الفاتورة المرتبطة:" : "Linked Invoice:"}{" "}
                  <span className="font-mono font-semibold text-slate-900">
                    {payment.purchaseInvoice.invoiceNumber}
                  </span>
                </p>
              )}
              <p className="mt-1 text-xs font-semibold text-slate-700">
                {isAr ? "الحالة:" : "Status:"} {payment.status}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="rounded-xl bg-slate-50 p-4">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                {isAr ? "صرف إلى المورد" : "Paid To (Supplier)"}
              </p>
              <p className="mt-1 text-lg font-bold text-slate-900">{supName}</p>
              <div className="mt-1 space-y-0.5 text-xs text-slate-600">
                {payment.supplier.supplierCode && (
                  <p className="font-mono">{payment.supplier.supplierCode}</p>
                )}
                {payment.supplier.vatNumber && (
                  <p>
                    {isAr ? "الرقم الضريبي:" : "VAT #:"}{" "}
                    <span className="font-mono">{payment.supplier.vatNumber}</span>
                  </p>
                )}
                {payment.supplier.phone && <p>{payment.supplier.phone}</p>}
                {(payment.supplier.city || payment.supplier.address) && (
                  <p>
                    {[payment.supplier.city, payment.supplier.address]
                      .filter(Boolean)
                      .join(" — ")}
                  </p>
                )}
              </div>
            </div>

            <div className="flex flex-col justify-center rounded-xl border border-emerald-200 bg-emerald-50/50 p-4 text-end">
              <p className="text-xs font-semibold text-slate-600">
                {isAr ? "المبلغ المدفوع" : "Amount Paid"}
              </p>
              <p className="mt-1 font-mono text-3xl font-bold text-emerald-700">
                {formatCurrency(payment.amount, curr, locale)}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                {isAr ? "طريقة الدفع:" : "Method:"}{" "}
                <span className="font-semibold text-slate-700">
                  {payment.paymentMethod}
                </span>
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 p-4 text-xs sm:grid-cols-2">
            <div>
              <span className="text-slate-500">
                {isAr ? "الحساب الدافع (الخزينة / البنك):" : "Paid From Treasury / Bank:"}
              </span>
              <p className="mt-0.5 font-semibold text-slate-900">{treasuryLabel}</p>
            </div>
            <div>
              <span className="text-slate-500">
                {isAr ? "القيد المحاسبي:" : "Journal Entry:"}
              </span>
              <p className="mt-0.5 font-mono font-semibold text-slate-900">
                {payment.journalEntry?.entryNumber ?? "—"}
              </p>
            </div>
            <div>
              <span className="text-slate-500">
                {isAr ? "رقم المرجع:" : "Reference No.:"}
              </span>
              <p className="mt-0.5 font-mono font-semibold text-slate-900">
                {payment.referenceNo || "—"}
              </p>
            </div>
            <div>
              <span className="text-slate-500">
                {isAr ? "قيمة الفاتورة المرتبطة:" : "Invoice Total:"}
              </span>
              <p className="mt-0.5 font-mono font-semibold text-slate-900">
                {payment.purchaseInvoice
                  ? formatCurrency(payment.purchaseInvoice.total, curr, locale)
                  : "—"}
              </p>
            </div>
            {payment.notes && (
              <div className="sm:col-span-2">
                <span className="text-slate-500">{isAr ? "ملاحظات:" : "Notes:"}</span>
                <p className="mt-0.5 whitespace-pre-wrap text-slate-700">
                  {payment.notes}
                </p>
              </div>
            )}
          </div>

          <div className="grid grid-cols-3 gap-4 border-t border-slate-200 pt-8 text-center text-xs text-slate-500">
            <div>
              <div className="mx-auto mb-2 h-8 border-b border-dashed border-slate-300" />
              <span>{isAr ? "المحاسب / المُعد" : "Prepared By"}</span>
            </div>
            <div>
              <div className="mx-auto mb-2 h-8 border-b border-dashed border-slate-300" />
              <span>{isAr ? "الاعتماد" : "Approved By"}</span>
            </div>
            <div>
              <div className="mx-auto mb-2 h-8 border-b border-dashed border-slate-300" />
              <span>{isAr ? "توقيع المستلم / المورد" : "Supplier / Receiver Signature"}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
