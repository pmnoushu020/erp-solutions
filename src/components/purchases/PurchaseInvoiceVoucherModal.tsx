"use client";

import React from "react";
import Link from "next/link";
import { Printer, Wallet, X } from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";
import { useWorkspace } from "@/components/WorkspaceProvider";
import { formatCurrency } from "@/lib/format";

export interface VoucherSupplierInfo {
  id: string;
  name: string;
  nameAr: string | null;
  supplierCode: string;
  phone?: string | null;
  vatNumber?: string | null;
  address?: string | null;
  city?: string | null;
  accountCode?: string | null;
}

export interface VoucherInvoiceItem {
  id?: string;
  productId: string | null;
  description: string;
  unit: string;
  quantity: string | number;
  unitCost: string | number;
  taxRate: string | number;
  taxAmount?: string | number;
  lineTotal?: string | number;
}

export interface VoucherInvoiceData {
  id: string;
  invoiceNumber: string;
  supplierId: string;
  supplier: VoucherSupplierInfo;
  warehouse: string | null;
  status: string;
  issueDate: string;
  paymentTerms?: number;
  dueDate: string;
  currency: string;
  subtotal: string | number;
  discountAmount: string | number;
  taxAmount: string | number;
  shippingFee?: string | number;
  adjustmentLabel?: string | null;
  adjustmentAmount?: string | number;
  depositAmount?: string | number;
  total: string | number;
  paidAmount: string | number;
  referenceNo: string | null;
  notes: string | null;
  terms?: string | null;
  items: VoucherInvoiceItem[];
  journalEntry?: { id: string; entryNumber: string; status: string } | null;
}

interface PurchaseInvoiceVoucherModalProps {
  invoice: VoucherInvoiceData | null;
  onClose: () => void;
  onQuickPay?: (invoice: VoucherInvoiceData) => void;
}

export function PurchaseInvoiceVoucherModal({
  invoice,
  onClose,
  onQuickPay,
}: PurchaseInvoiceVoucherModalProps) {
  const { locale } = useLanguage();
  const { workspace } = useWorkspace();
  const isAr = locale === "ar";

  if (!invoice) return null;

  const curr = invoice.currency || workspace.defaultCurrency || "SAR";
  const total = Number(invoice.total || 0);
  const paid = Number(invoice.paidAmount || 0);
  const deposit = Number(invoice.depositAmount || 0);
  const remaining = Math.max(0, total - paid);
  const orgName = isAr && workspace.nameAr ? workspace.nameAr : workspace.name;
  const supName =
    isAr && invoice.supplier.nameAr
      ? invoice.supplier.nameAr
      : invoice.supplier.name;

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/60 p-4 print:static print:block print:bg-transparent print:p-0">
      <div className="max-h-[92vh] w-full max-w-4xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl print:max-h-none print:max-w-full print:overflow-visible print:rounded-none print:p-0 print:shadow-none">
        {/* Toolbar */}
        <div className="no-print mb-5 flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
          <div className="flex items-center gap-2">
            <h3 className="text-base font-bold text-slate-900">
              {isAr
                ? "معاينة فاتورة المشتريات / سند الاستلام"
                : "Purchase Invoice / Receipt Voucher"}
            </h3>
            {invoice.journalEntry && (
              <Link
                href="/accounting/journal-entries"
                className="rounded bg-indigo-50 px-2 py-0.5 font-mono text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
              >
                {invoice.journalEntry.entryNumber}
              </Link>
            )}
          </div>
          <div className="flex items-center gap-2">
            {onQuickPay &&
              invoice.status !== "CANCELLED" &&
              remaining > 0.005 && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onQuickPay(invoice);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#5cb071] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#4ea063]"
                >
                  <Wallet className="h-3.5 w-3.5" />
                  <span>{isAr ? "تسجيل دفعة" : "Record Payment"}</span>
                </button>
              )}
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Printer className="h-3.5 w-3.5" />
              <span>{isAr ? "طباعة / PDF" : "Print / Save PDF"}</span>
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
              <div className="mt-1 flex flex-wrap gap-3 text-xs text-slate-500">
                {workspace.vatNumber && (
                  <span>
                    {isAr ? "الرقم الضريبي:" : "VAT #:"}{" "}
                    <span className="font-mono font-semibold text-slate-700">
                      {workspace.vatNumber}
                    </span>
                  </span>
                )}
                {workspace.crNumber && (
                  <span>
                    {isAr ? "السجل التجاري:" : "CR #:"}{" "}
                    <span className="font-mono font-semibold text-slate-700">
                      {workspace.crNumber}
                    </span>
                  </span>
                )}
              </div>
              <p className="mt-3 text-xs font-bold uppercase tracking-widest text-emerald-700">
                {isAr
                  ? "فاتورة مشتريات / سند استلام بضاعة"
                  : "Purchase Invoice / Receipt Voucher"}
              </p>
            </div>

            <div className="text-end">
              <p className="font-mono text-2xl font-bold text-slate-900">
                {invoice.invoiceNumber}
              </p>
              {invoice.referenceNo && (
                <p className="mt-1 text-xs text-slate-600">
                  {isAr ? "فاتورة المورد:" : "Supplier Inv #:"}{" "}
                  <span className="font-mono font-semibold text-slate-900">
                    {invoice.referenceNo}
                  </span>
                </p>
              )}
              <p className="mt-1 text-xs text-slate-600">
                {isAr ? "تاريخ الإصدار:" : "Issue Date:"}{" "}
                <span className="font-semibold text-slate-900">
                  {invoice.issueDate.slice(0, 10)}
                </span>
              </p>
              <p className="mt-0.5 text-xs text-slate-600">
                {isAr ? "تاريخ الاستحقاق:" : "Due Date:"}{" "}
                <span className="font-semibold text-slate-900">
                  {invoice.dueDate.slice(0, 10)}
                </span>
              </p>
              <p className="mt-1 text-xs font-semibold text-slate-700">
                {isAr ? "الحالة:" : "Status:"} {invoice.status}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="rounded-xl bg-slate-50 p-4">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                {isAr ? "بيانات المورد" : "Supplier Details"}
              </p>
              <p className="mt-1 text-base font-bold text-slate-900">{supName}</p>
              <div className="mt-1 space-y-0.5 text-xs text-slate-600">
                <p className="font-mono">
                  {invoice.supplier.supplierCode}
                  {invoice.supplier.accountCode
                    ? ` • AP: ${invoice.supplier.accountCode}`
                    : ""}
                </p>
                {invoice.supplier.vatNumber && (
                  <p>
                    {isAr ? "الرقم الضريبي:" : "VAT #:"}{" "}
                    <span className="font-mono">{invoice.supplier.vatNumber}</span>
                  </p>
                )}
                {invoice.supplier.phone && <p>{invoice.supplier.phone}</p>}
                {(invoice.supplier.city || invoice.supplier.address) && (
                  <p>
                    {[invoice.supplier.city, invoice.supplier.address]
                      .filter(Boolean)
                      .join(" — ")}
                  </p>
                )}
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 p-4 text-xs">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                {isAr ? "تفاصيل الاستلام والدفع" : "Receipt & Terms Info"}
              </p>
              <div className="mt-2 space-y-1.5 text-slate-700">
                <div className="flex justify-between">
                  <span className="text-slate-500">
                    {isAr ? "المستودع المستلم:" : "Warehouse:"}
                  </span>
                  <span className="font-semibold">
                    {invoice.warehouse || "Primary Warehouse"}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">
                    {isAr ? "شروط الدفع:" : "Payment Terms:"}
                  </span>
                  <span className="font-semibold">
                    {invoice.paymentTerms ?? 30} {isAr ? "يوم" : "days"}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">
                    {isAr ? "القيد المحاسبي:" : "Journal Entry:"}
                  </span>
                  <span className="font-mono font-semibold">
                    {invoice.journalEntry?.entryNumber ?? (isAr ? "غير مرحّل" : "Unposted")}
                  </span>
                </div>
              </div>
            </div>
          </div>

          <div className="overflow-x-auto rounded-lg border border-slate-200">
            <table className="w-full border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 font-semibold text-slate-600">
                  <th className="px-3 py-2 text-start">#</th>
                  <th className="px-3 py-2 text-start">
                    {isAr ? "الصنف / الوصف" : "Item / Description"}
                  </th>
                  <th className="px-3 py-2 text-center">
                    {isAr ? "الوحدة" : "Unit"}
                  </th>
                  <th className="px-3 py-2 text-end">
                    {isAr ? "الكمية" : "Qty"}
                  </th>
                  <th className="px-3 py-2 text-end">
                    {isAr ? "سعر الوحدة" : "Unit Cost"}
                  </th>
                  <th className="px-3 py-2 text-end">
                    {isAr ? "الضريبة %" : "VAT %"}
                  </th>
                  <th className="px-3 py-2 text-end">
                    {isAr ? "الإجمالي" : "Line Total"}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {invoice.items.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-3 py-4 text-center text-slate-500">
                      {isAr ? "لا توجد أصناف." : "No items recorded."}
                    </td>
                  </tr>
                ) : (
                  invoice.items.map((it, idx) => {
                    const qty = Number(it.quantity || 0);
                    const cost = Number(it.unitCost || 0);
                    const rate = Number(it.taxRate || 0);
                    const lineTotal =
                      it.lineTotal !== undefined
                        ? Number(it.lineTotal)
                        : qty * cost * (1 + rate / 100);
                    return (
                      <tr key={it.id || idx}>
                        <td className="px-3 py-2 text-slate-500">{idx + 1}</td>
                        <td className="px-3 py-2 font-medium text-slate-900">
                          {it.description}
                        </td>
                        <td className="px-3 py-2 text-center text-slate-600">
                          {it.unit || "Pcs"}
                        </td>
                        <td className="px-3 py-2 text-end font-mono">{qty}</td>
                        <td className="px-3 py-2 text-end font-mono">
                          {formatCurrency(cost, curr, locale)}
                        </td>
                        <td className="px-3 py-2 text-end font-mono">{rate}%</td>
                        <td className="px-3 py-2 text-end font-mono font-semibold text-slate-900">
                          {formatCurrency(lineTotal, curr, locale)}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          <div className="flex flex-col items-end gap-1 text-xs text-slate-700">
            <div className="flex w-full max-w-xs justify-between">
              <span>{isAr ? "المجموع الفرعي:" : "Subtotal:"}</span>
              <span className="font-mono font-semibold">
                {formatCurrency(invoice.subtotal, curr, locale)}
              </span>
            </div>
            {Number(invoice.discountAmount || 0) > 0 && (
              <div className="flex w-full max-w-xs justify-between text-rose-600">
                <span>{isAr ? "الخصم:" : "Discount:"}</span>
                <span className="font-mono font-semibold">
                  -{formatCurrency(invoice.discountAmount, curr, locale)}
                </span>
              </div>
            )}
            <div className="flex w-full max-w-xs justify-between">
              <span>{isAr ? "الضريبة:" : "VAT Amount:"}</span>
              <span className="font-mono font-semibold">
                {formatCurrency(invoice.taxAmount, curr, locale)}
              </span>
            </div>
            {Number(invoice.shippingFee || 0) > 0 && (
              <div className="flex w-full max-w-xs justify-between">
                <span>{isAr ? "الشحن:" : "Shipping:"}</span>
                <span className="font-mono font-semibold">
                  {formatCurrency(invoice.shippingFee ?? 0, curr, locale)}
                </span>
              </div>
            )}
            {Number(invoice.adjustmentAmount || 0) !== 0 && (
              <div className="flex w-full max-w-xs justify-between">
                <span>
                  {invoice.adjustmentLabel || (isAr ? "تسوية:" : "Adjustment:")}
                </span>
                <span className="font-mono font-semibold">
                  {formatCurrency(invoice.adjustmentAmount ?? 0, curr, locale)}
                </span>
              </div>
            )}
            <div className="mt-1 flex w-full max-w-xs justify-between border-t border-slate-200 pt-2 text-sm font-bold text-slate-900">
              <span>{isAr ? "الإجمالي:" : "Grand Total:"}</span>
              <span className="font-mono">{formatCurrency(total, curr, locale)}</span>
            </div>
            {deposit > 0 && (
              <div className="flex w-full max-w-xs justify-between text-slate-600">
                <span>{isAr ? "الدفعة المقدمة:" : "Invoice Deposit:"}</span>
                <span className="font-mono">
                  {formatCurrency(deposit, curr, locale)}
                </span>
              </div>
            )}
            <div className="flex w-full max-w-xs justify-between text-emerald-700">
              <span>{isAr ? "المدفوع للمورد:" : "Paid Amount:"}</span>
              <span className="font-mono font-semibold">
                {formatCurrency(paid, curr, locale)}
              </span>
            </div>
            <div className="flex w-full max-w-xs justify-between border-t border-slate-200 pt-1.5 text-sm font-bold text-blue-700">
              <span>{isAr ? "المتبقي المستحق:" : "Balance Due:"}</span>
              <span className="font-mono">
                {formatCurrency(remaining, curr, locale)}
              </span>
            </div>
          </div>

          {(invoice.notes || invoice.terms) && (
            <div className="grid grid-cols-1 gap-4 border-t border-slate-200 pt-4 text-xs sm:grid-cols-2">
              {invoice.notes && (
                <div>
                  <p className="font-bold text-slate-700">
                    {isAr ? "ملاحظات" : "Notes"}
                  </p>
                  <p className="mt-1 whitespace-pre-wrap text-slate-600">
                    {invoice.notes}
                  </p>
                </div>
              )}
              {invoice.terms && (
                <div>
                  <p className="font-bold text-slate-700">
                    {isAr ? "الشروط والأحكام" : "Terms & Conditions"}
                  </p>
                  <p className="mt-1 whitespace-pre-wrap text-slate-600">
                    {invoice.terms}
                  </p>
                </div>
              )}
            </div>
          )}

          <div className="grid grid-cols-3 gap-4 border-t border-slate-200 pt-8 text-center text-xs text-slate-500">
            <div>
              <div className="mx-auto mb-2 h-8 border-b border-dashed border-slate-300" />
              <span>{isAr ? "أعدّه" : "Prepared By"}</span>
            </div>
            <div>
              <div className="mx-auto mb-2 h-8 border-b border-dashed border-slate-300" />
              <span>{isAr ? "المستلم (المستودع)" : "Received By"}</span>
            </div>
            <div>
              <div className="mx-auto mb-2 h-8 border-b border-dashed border-slate-300" />
              <span>{isAr ? "الاعتماد" : "Approved By"}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
