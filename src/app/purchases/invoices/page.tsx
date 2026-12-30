"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Plus,
  Pencil,
  Trash2,
  X,
  Loader2,
  CheckCircle2,
  AlertCircle,
  Eye,
  Wallet,
} from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";
import { useWorkspace } from "@/components/WorkspaceProvider";
import { formatCurrency } from "@/lib/format";
import { AmountInput } from "@/components/AmountInput";
import {
  PurchaseInvoiceForm,
  type EditablePurchaseInvoice,
  type PurchaseAttachment,
  type PurchaseInvoiceItemInput,
  type PurchaseSupplierOption,
} from "@/components/purchases/PurchaseInvoiceForm";
import {
  PurchaseInvoiceVoucherModal,
  type VoucherInvoiceData,
} from "@/components/purchases/PurchaseInvoiceVoucherModal";

interface TreasuryOption {
  id: string;
  accountCode: string;
  name: string;
  nameAr: string | null;
  type: string;
}

interface PurchaseInvoiceRecord {
  id: string;
  invoiceNumber: string;
  supplierId: string;
  supplier: PurchaseSupplierOption;
  warehouse: string | null;
  status: string;
  issueDate: string;
  paymentTerms?: number;
  dueDate: string;
  currency: string;
  taxRate: string | number;
  subtotal: string | number;
  discountType?: string;
  discountValue?: string | number;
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
  attachments?: PurchaseAttachment[] | null;
  items: PurchaseInvoiceItemInput[];
  journalEntry?: { id: string; entryNumber: string; status: string } | null;
}

const STATUS_BADGES: Record<string, string> = {
  DRAFT: "bg-slate-100 text-slate-700",
  RECEIVED: "bg-sky-100 text-sky-800",
  PARTIAL: "bg-amber-100 text-amber-800",
  PAID: "bg-emerald-100 text-emerald-800",
  CANCELLED: "bg-rose-100 text-rose-700",
};

export default function PurchaseInvoicesPage() {
  const { t, locale } = useLanguage();
  const { workspace } = useWorkspace();
  const isAr = locale === "ar";
  const currency = workspace.defaultCurrency || "SAR";

  const [invoices, setInvoices] = useState<PurchaseInvoiceRecord[]>([]);
  const [treasuries, setTreasuries] = useState<TreasuryOption[]>([]);
  const [keyword, setKeyword] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [editingInvoice, setEditingInvoice] =
    useState<EditablePurchaseInvoice | null>(null);

  // Printable Voucher Preview + 1-Click Quick Pay state
  const [viewingInvoice, setViewingInvoice] =
    useState<VoucherInvoiceData | null>(null);
  const [payingInvoice, setPayingInvoice] =
    useState<PurchaseInvoiceRecord | null>(null);
  const [payAmount, setPayAmount] = useState("0");
  const [payMethod, setPayMethod] = useState("BANK_TRANSFER");
  const [payTreasuryId, setPayTreasuryId] = useState("");
  const [payDate, setPayDate] = useState(
    new Date().toISOString().slice(0, 10)
  );
  const [payRef, setPayRef] = useState("");
  const [payNotes, setPayNotes] = useState("");
  const [savingPay, setSavingPay] = useState(false);
  const [payError, setPayError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/purchases/invoices", { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to load purchase invoices.");
        return;
      }
      setInvoices(Array.isArray(data.invoices) ? data.invoices : []);
      setTreasuries(
        Array.isArray(data.treasuryAccounts) ? data.treasuryAccounts : []
      );
    } catch {
      setError("Network error while loading purchase invoices.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const filtered = useMemo(() => {
    const q = keyword.trim().toLowerCase();
    if (!q) return invoices;
    return invoices.filter(
      (i) =>
        i.invoiceNumber.toLowerCase().includes(q) ||
        i.supplier.name.toLowerCase().includes(q) ||
        (i.referenceNo?.toLowerCase().includes(q) ?? false)
    );
  }, [invoices, keyword]);

  const openQuickPay = (inv: PurchaseInvoiceRecord) => {
    const remaining = Math.max(0, Number(inv.total) - Number(inv.paidAmount));
    setPayingInvoice(inv);
    setPayAmount(remaining.toFixed(2));
    setPayMethod("BANK_TRANSFER");
    setPayTreasuryId(treasuries[0]?.id ?? "");
    setPayDate(new Date().toISOString().slice(0, 10));
    setPayRef("");
    setPayNotes("");
    setPayError(null);
  };

  const handleQuickPaySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payingInvoice) return;
    setSavingPay(true);
    setPayError(null);
    try {
      const res = await fetch("/api/purchases/payments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          supplierId: payingInvoice.supplierId,
          purchaseInvoiceId: payingInvoice.id,
          treasuryAccountId: payTreasuryId || null,
          amount: Number(payAmount) || 0,
          paymentMethod: payMethod,
          status: "COMPLETED",
          paymentDate: payDate,
          referenceNo: payRef.trim() || null,
          notes: payNotes.trim() || null,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setPayError(
          json.error ||
            (isAr ? "فشل تسجيل الدفعة" : "Failed to record payment.")
        );
        return;
      }
      setPayingInvoice(null);
      await loadData();
      setNotice(
        isAr
          ? `تم تسجيل الدفعة ${json.payment?.paymentNumber ?? ""} بنجاح.`
          : `Payment ${json.payment?.paymentNumber ?? ""} recorded.`
      );
      setTimeout(() => setNotice(null), 3500);
    } catch {
      setPayError(
        isAr ? "حدث خطأ في الاتصال" : "Network error recording payment."
      );
    } finally {
      setSavingPay(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (
      !window.confirm(
        isAr ? "هل تريد حذف هذه الفاتورة؟" : "Delete this purchase invoice?"
      )
    ) {
      return;
    }
    const res = await fetch(`/api/purchases/invoices/${id}`, {
      method: "DELETE",
    });
    if (res.ok) {
      await loadData();
      setNotice(
        isAr ? "تم حذف الفاتورة." : "Purchase invoice deleted."
      );
      setTimeout(() => setNotice(null), 3000);
    }
  };

  return (
    <div>
      <div className={viewingInvoice ? "no-print space-y-4" : "space-y-4"}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="text-sm font-medium text-slate-700">
            {filtered.length} {isAr ? "فاتورة" : "invoice(s)"}
          </span>
          <Link
            href="/purchases/invoices/new"
            className="inline-flex items-center gap-1.5 rounded-xs bg-[#5cb071] px-4 py-2 text-sm font-semibold text-white hover:bg-[#4ea063]"
          >
            <Plus className="h-4 w-4" strokeWidth={2.5} />
            <span>
              {isAr ? "إضافة فاتورة مشتريات" : "Add Purchase Invoice"}
            </span>
          </Link>
        </div>

        {error && (
          <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
            {error}
          </div>
        )}
        {notice && (
          <div className="inline-flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm font-medium text-emerald-800">
            <CheckCircle2 className="h-4 w-4" />
            <span>{notice}</span>
          </div>
        )}

        <div className="rounded-xs border border-slate-200 bg-white p-4 shadow-2xs">
          <input
            type="text"
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            placeholder={
              isAr
                ? "ابحث برقم الفاتورة أو فاتورة المورد أو اسم المورد..."
                : "Search by invoice #, supplier invoice #, or supplier..."
            }
            className="w-full max-w-md rounded-xs border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
          />
        </div>

        {loading ? (
          <div className="flex items-center justify-center gap-2 rounded-xs border border-slate-200 bg-white p-10 text-sm text-slate-500">
            <Loader2 className="h-4 w-4 animate-spin" />
            <span>{t.common.loading}</span>
          </div>
        ) : filtered.length === 0 ? (
          <div className="flex items-center gap-2.5 rounded-xs border border-[#e3b366] bg-[#fdf2df] px-5 py-4 text-sm text-[#75501a]">
            <AlertCircle className="h-5 w-5 shrink-0 text-[#c99028]" />
            <p>
              {isAr
                ? "لم يتم العثور على فواتير مشتريات، "
                : "No purchase invoices found, "}
              <Link
                href="/purchases/invoices/new"
                className="font-semibold underline"
              >
                {isAr ? "اضغط هنا للإضافة" : "click here to add"}
              </Link>
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto rounded-xs border border-slate-200 bg-white shadow-2xs">
            <table className="w-full min-w-[820px] border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-600">
                  <th className="px-4 py-3 text-start">
                    {isAr ? "رقم الفاتورة" : "Invoice #"}
                  </th>
                  <th className="px-4 py-3 text-start">
                    {isAr ? "رقم فاتورة المورد" : "Supplier Inv #"}
                  </th>
                  <th className="px-4 py-3 text-start">
                    {isAr ? "المورد" : "Supplier"}
                  </th>
                  <th className="px-4 py-3 text-start">
                    {isAr ? "التاريخ" : "Issue Date"}
                  </th>
                  <th className="px-4 py-3 text-end">
                    {isAr ? "الإجمالي" : "Total"}
                  </th>
                  <th className="px-4 py-3 text-end">
                    {isAr ? "المدفوع" : "Paid"}
                  </th>
                  <th className="px-4 py-3 text-center">
                    {isAr ? "الحالة" : "Status"}
                  </th>
                  <th className="px-4 py-3 text-end">{t.common.actions}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((inv) => (
                  <tr key={inv.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-mono text-xs font-bold text-slate-900">
                      {inv.invoiceNumber}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-600">
                      {inv.referenceNo || "—"}
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-800">
                      {isAr && inv.supplier.nameAr
                        ? inv.supplier.nameAr
                        : inv.supplier.name}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      <div>{inv.issueDate.slice(0, 10)}</div>
                      <div className="text-[11px] text-slate-400">
                        {isAr
                          ? `الاستحقاق: ${inv.paymentTerms ?? 30} يوم`
                          : `Terms: ${inv.paymentTerms ?? 30}d`}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-end font-bold text-slate-900">
                      {formatCurrency(inv.total, currency, locale)}
                    </td>
                    <td className="px-4 py-3 text-end text-xs text-emerald-700">
                      {formatCurrency(inv.paidAmount, currency, locale)}
                    </td>
                    <td className="px-4 py-3 text-center">
                      <div>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                            STATUS_BADGES[inv.status] ??
                            "bg-slate-100 text-slate-700"
                          }`}
                        >
                          {inv.status}
                        </span>
                      </div>
                      {inv.journalEntry ? (
                        <Link
                          href="/accounting/journal-entries"
                          title={
                            isAr
                              ? "عرض القيد المحاسبي"
                              : "View Journal Entry in Accounting"
                          }
                          className="mt-1 inline-block rounded bg-indigo-50 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-indigo-700 hover:bg-indigo-100"
                        >
                          {inv.journalEntry.entryNumber}
                        </Link>
                      ) : inv.status === "DRAFT" ? (
                        <div className="mt-1 text-[10px] text-slate-400">
                          {isAr ? "مسودة غير مرحلة" : "Not posted (Draft)"}
                        </div>
                      ) : null}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => setViewingInvoice(inv)}
                          title={
                            isAr
                              ? "معاينة / طباعة الفاتورة والإيصال"
                              : "View / Print Voucher & Receipt"
                          }
                          className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-50"
                        >
                          <Eye className="h-4 w-4" />
                        </button>
                        {inv.status !== "CANCELLED" &&
                          Number(inv.total) - Number(inv.paidAmount) > 0.005 && (
                            <button
                              type="button"
                              onClick={() => openQuickPay(inv)}
                              title={
                                isAr ? "دفع سريع للمورد" : "Quick Pay Supplier"
                              }
                              className="rounded-lg border border-emerald-200 bg-emerald-50 p-1.5 text-emerald-700 hover:bg-emerald-100"
                            >
                              <Wallet className="h-4 w-4" />
                            </button>
                          )}
                        <button
                          type="button"
                          onClick={() => setEditingInvoice(inv)}
                          className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-50"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDelete(inv.id)}
                          className="rounded-lg border border-rose-200 bg-rose-50 p-1.5 text-rose-600 hover:bg-rose-100"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Inline Edit Dialog reuses PurchaseInvoiceForm cleanly */}
        {editingInvoice && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
            <div className="max-h-[92vh] w-full max-w-5xl overflow-y-auto rounded-2xl bg-slate-50 p-5 shadow-2xl">
              <div className="mb-3 flex items-center justify-between">
                <h3 className="text-lg font-bold text-slate-900">
                  {isAr
                    ? `تعديل فاتورة المشتريات ${editingInvoice.invoiceNumber}`
                    : `Edit Purchase Invoice ${editingInvoice.invoiceNumber}`}
                </h3>
                <button
                  type="button"
                  onClick={() => setEditingInvoice(null)}
                  className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-200"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              <PurchaseInvoiceForm
                editingInvoice={editingInvoice}
                onCancel={() => setEditingInvoice(null)}
                onSaved={async () => {
                  setEditingInvoice(null);
                  await loadData();
                  setNotice(
                    isAr
                      ? "تم تحديث فاتورة المشتريات."
                      : "Purchase invoice updated."
                  );
                  setTimeout(() => setNotice(null), 3000);
                }}
              />
            </div>
          </div>
        )}
      </div>

      <PurchaseInvoiceVoucherModal
        invoice={viewingInvoice}
        onClose={() => setViewingInvoice(null)}
        onQuickPay={(vInv) => {
          const matched = invoices.find((i) => i.id === vInv.id);
          if (matched) openQuickPay(matched);
        }}
      />

      {payingInvoice && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/60 p-4">
          <form
            onSubmit={handleQuickPaySubmit}
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  {isAr ? "تسجيل دفعة مورد" : "Quick Pay Supplier"}
                </h3>
                <p className="mt-0.5 text-xs text-slate-500">
                  {payingInvoice.invoiceNumber} —{" "}
                  {isAr && payingInvoice.supplier.nameAr
                    ? payingInvoice.supplier.nameAr
                    : payingInvoice.supplier.name}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPayingInvoice(null)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            {payError && (
              <div className="mt-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                {payError}
              </div>
            )}
            <div className="mt-4 space-y-3">
              <div className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2 text-xs">
                <span className="text-slate-600">
                  {isAr ? "المتبقي المستحق:" : "Balance Due:"}
                </span>
                <span className="font-mono font-bold text-slate-900">
                  {formatCurrency(
                    Math.max(
                      0,
                      Number(payingInvoice.total) -
                        Number(payingInvoice.paidAmount)
                    ),
                    currency,
                    locale
                  )}
                </span>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  {isAr ? "المبلغ" : "Amount"} *
                </label>
                <AmountInput
                  required
                  value={payAmount}
                  onChange={(e) => setPayAmount(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-end text-sm"
                />
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    {isAr ? "طريقة الدفع" : "Method"}
                  </label>
                  <select
                    value={payMethod}
                    onChange={(e) => setPayMethod(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                  >
                    <option value="BANK_TRANSFER">
                      {isAr ? "بنك" : "Bank"}
                    </option>
                    <option value="CASH">{isAr ? "نقدي" : "Cash"}</option>
                    <option value="CARD">{isAr ? "بطاقة" : "Card"}</option>
                    <option value="CHEQUE">{isAr ? "شيك" : "Cheque"}</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    {isAr ? "تاريخ الدفع" : "Date"}
                  </label>
                  <input
                    type="date"
                    value={payDate}
                    onChange={(e) => setPayDate(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  {isAr
                    ? "الدفع من (الخزينة / البنك)"
                    : "Paid From (Treasury / Bank)"}
                </label>
                <select
                  value={payTreasuryId}
                  onChange={(e) => setPayTreasuryId(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  <option value="">
                    {isAr
                      ? "-- تلقائي حسب الطريقة --"
                      : "-- Auto (by Method) --"}
                  </option>
                  {treasuries.map((tr) => (
                    <option key={tr.id} value={tr.id}>
                      {tr.accountCode} —{" "}
                      {isAr && tr.nameAr ? tr.nameAr : tr.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  {isAr ? "رقم المرجع" : "Reference No."}
                </label>
                <input
                  type="text"
                  value={payRef}
                  onChange={(e) => setPayRef(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  {isAr ? "ملاحظات" : "Notes"}
                </label>
                <input
                  type="text"
                  value={payNotes}
                  onChange={(e) => setPayNotes(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>
            <div className="mt-5 flex justify-end gap-2 border-t border-slate-200 pt-4">
              <button
                type="button"
                onClick={() => setPayingInvoice(null)}
                className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700"
              >
                {t.common.cancel}
              </button>
              <button
                type="submit"
                disabled={savingPay}
                className="inline-flex items-center gap-2 rounded-lg bg-[#5cb071] px-5 py-2 text-sm font-semibold text-white hover:bg-[#4ea063] disabled:opacity-60"
              >
                {savingPay && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>{isAr ? "حفظ الدفعة" : "Record Payment"}</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
