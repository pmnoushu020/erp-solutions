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
  LineChart,
  PieChart,
  SlidersHorizontal,
  Printer,
} from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";
import { useWorkspace } from "@/components/WorkspaceProvider";
import { formatCurrency } from "@/lib/format";
import { AmountInput } from "@/components/AmountInput";
import { SearchableSelect } from "@/components/SearchableSelect";
import { useQuickNewVoucher } from "@/hooks/useQuickNewVoucher";
import {
  SupplierPaymentReceiptModal,
  type ReceiptPaymentData,
} from "@/components/purchases/SupplierPaymentReceiptModal";

interface SupplierOption { id: string; name: string; nameAr: string | null; supplierCode?: string | null; phone?: string | null; vatNumber?: string | null; address?: string | null; city?: string | null; }
interface InvoiceOption { id: string; invoiceNumber: string; supplierId: string; total: string | number; paidAmount: string | number; }
interface TreasuryOption { id: string; accountCode: string; name: string; nameAr: string | null; type: string; currentBalance: string | number; }
interface PaymentRecord {
  id: string;
  paymentNumber: string;
  supplierId: string;
  supplier: SupplierOption;
  purchaseInvoiceId: string | null;
  purchaseInvoice: { id: string; invoiceNumber: string; total: string | number } | null;
  status: string;
  paymentMethod: string;
  paymentDate: string;
  amount: string | number;
  referenceNo: string | null;
  notes: string | null;
  treasuryAccountId?: string | null;
  journalEntry?: { id: string; entryNumber: string; status: string } | null;
}

const METHODS = [
  { value: "BANK_TRANSFER", en: "Bank Transfer", ar: "تحويل بنكي" },
  { value: "CASH", en: "Cash", ar: "نقدي" },
  { value: "CARD", en: "Card", ar: "بطاقة" },
  { value: "CHEQUE", en: "Cheque", ar: "شيك" },
];

export default function SuppliersPaymentsPage() {
  const { t, locale } = useLanguage();
  const { workspace } = useWorkspace();
  const isAr = locale === "ar";
  const currency = workspace.defaultCurrency || "SAR";

  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [suppliers, setSuppliers] = useState<SupplierOption[]>([]);
  const [invoices, setInvoices] = useState<InvoiceOption[]>([]);
  const [treasuries, setTreasuries] = useState<TreasuryOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [showStats, setShowStats] = useState(false);
  const [showAdvanced, setShowAdvanced] = useState(false);

  // Filters draft & applied
  const [draftInvoiceNo, setDraftInvoiceNo] = useState("");
  const [draftPaymentNo, setDraftPaymentNo] = useState("");
  const [draftSupplierId, setDraftSupplierId] = useState("");
  const [draftMethod, setDraftMethod] = useState("");
  const [draftStatus, setDraftStatus] = useState("");
  const [draftDateFrom, setDraftDateFrom] = useState("");
  const [draftDateTo, setDraftDateTo] = useState("");

  const [applied, setApplied] = useState({
    invoiceNo: "",
    paymentNo: "",
    supplierId: "",
    method: "",
    status: "",
    dateFrom: "",
    dateTo: "",
  });

  // Add/Edit Modal
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [paymentNumber, setPaymentNumber] = useState("");
  const [supplierId, setSupplierId] = useState("");
  const [purchaseInvoiceId, setPurchaseInvoiceId] = useState("");
  const [treasuryAccountId, setTreasuryAccountId] = useState("");
  const [amount, setAmount] = useState("0");
  const [paymentMethod, setPaymentMethod] = useState("BANK_TRANSFER");
  const [status, setStatus] = useState("COMPLETED");
  const [paymentDate, setPaymentDate] = useState(new Date().toISOString().slice(0, 10));
  const [referenceNo, setReferenceNo] = useState("");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [viewingPayment, setViewingPayment] = useState<ReceiptPaymentData | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/purchases/payments", { cache: "no-store" });
      const data = await res.json();
      setPayments(Array.isArray(data.payments) ? data.payments : []);
      setSuppliers(Array.isArray(data.suppliers) ? data.suppliers : []);
      setInvoices(Array.isArray(data.invoices) ? data.invoices : []);
      setTreasuries(Array.isArray(data.treasuryAccounts) ? data.treasuryAccounts : []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const filtered = useMemo(() => {
    const invQ = applied.invoiceNo.trim().toLowerCase();
    const payQ = applied.paymentNo.trim().toLowerCase();
    return payments.filter((p) => {
      if (invQ && !(p.purchaseInvoice?.invoiceNumber.toLowerCase().includes(invQ) ?? false)) return false;
      if (payQ && !p.paymentNumber.toLowerCase().includes(payQ)) return false;
      if (applied.supplierId && p.supplierId !== applied.supplierId) return false;
      if (applied.method && p.paymentMethod !== applied.method) return false;
      if (applied.status && p.status !== applied.status) return false;
      const d = p.paymentDate.slice(0, 10);
      if (applied.dateFrom && d < applied.dateFrom) return false;
      if (applied.dateTo && d > applied.dateTo) return false;
      return true;
    });
  }, [payments, applied]);

  const handleSearch = () =>
    setApplied({
      invoiceNo: draftInvoiceNo,
      paymentNo: draftPaymentNo,
      supplierId: draftSupplierId,
      method: draftMethod,
      status: draftStatus,
      dateFrom: draftDateFrom,
      dateTo: draftDateTo,
    });

  const handleReset = () => {
    setDraftInvoiceNo("");
    setDraftPaymentNo("");
    setDraftSupplierId("");
    setDraftMethod("");
    setDraftStatus("");
    setDraftDateFrom("");
    setDraftDateTo("");
    setApplied({ invoiceNo: "", paymentNo: "", supplierId: "", method: "", status: "", dateFrom: "", dateTo: "" });
  };

  const openAdd = () => {
    setEditingId(null);
    setPaymentNumber("");
    setSupplierId(suppliers[0]?.id ?? "");
    setPurchaseInvoiceId("");
    setTreasuryAccountId(treasuries[0]?.id ?? "");
    setAmount("0");
    setPaymentMethod("BANK_TRANSFER");
    setStatus("COMPLETED");
    setPaymentDate(new Date().toISOString().slice(0, 10));
    setReferenceNo("");
    setNotes("");
    setError(null);
    setShowModal(true);
  };

  useQuickNewVoucher(!loading, "/purchases/payments", openAdd);

  const openEdit = (p: PaymentRecord) => {
    setEditingId(p.id);
    setPaymentNumber(p.paymentNumber);
    setSupplierId(p.supplierId);
    setPurchaseInvoiceId(p.purchaseInvoiceId ?? "");
    setTreasuryAccountId(p.treasuryAccountId ?? "");
    setAmount(String(Number(p.amount)));
    setPaymentMethod(p.paymentMethod);
    setStatus(p.status);
    setPaymentDate(p.paymentDate.slice(0, 10));
    setReferenceNo(p.referenceNo ?? "");
    setNotes(p.notes ?? "");
    setError(null);
    setShowModal(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supplierId) return;
    setSaving(true);
    setError(null);
    try {
      const url = editingId ? `/api/purchases/payments/${editingId}` : "/api/purchases/payments";
      const res = await fetch(url, {
        method: editingId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          paymentNumber: paymentNumber.trim() || null,
          supplierId,
          purchaseInvoiceId: purchaseInvoiceId || null,
          treasuryAccountId: treasuryAccountId || null,
          amount: Number(amount) || 0,
          paymentMethod,
          status,
          paymentDate,
          referenceNo: referenceNo.trim() || null,
          notes: notes.trim() || null,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || (isAr ? "فشل حفظ الدفعة" : "Failed to save payment."));
        return;
      }
      setShowModal(false);
      await loadData();
      setNotice(isAr ? "تم حفظ دفعة المورد." : "Supplier payment saved.");
      setTimeout(() => setNotice(null), 3000);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm(isAr ? "هل تريد حذف هذه الدفعة؟" : "Delete this payment?")) return;
    await fetch(`/api/purchases/payments/${id}`, { method: "DELETE" });
    await loadData();
  };

  const totalPaid = filtered.reduce((sum, p) => sum + Number(p.amount), 0);

  return (
    <div>
      <div className={viewingPayment ? "no-print space-y-4" : "space-y-4"}>
        {/* Top Bar matching screenshot */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-lg font-bold text-slate-900">
          {isAr ? "المدفوعات" : "Payments"}
        </h1>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowStats((prev) => !prev)}
            className={`rounded-xs border px-3 py-2 transition ${
              showStats
                ? "border-slate-400 bg-slate-200 text-slate-900"
                : "border-slate-200 bg-[#e9edf3] text-slate-700 hover:bg-slate-200"
            }`}
            title={isAr ? "إحصائيات" : "Summary stats"}
          >
            <LineChart className="h-4 w-4" />
          </button>

          <Link
            href="/purchases/reports"
            className="inline-flex items-center gap-2 rounded-xs border border-slate-200 bg-[#e9edf3] px-4 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-200"
          >
            <PieChart className="h-4 w-4" />
            <span>{isAr ? "التقارير" : "Reports"}</span>
          </Link>

          <button
            type="button"
            onClick={openAdd}
            className="inline-flex items-center gap-1.5 rounded-xs bg-[#5cb071] px-4 py-2 text-sm font-semibold text-white hover:bg-[#4ea063]"
          >
            <Plus className="h-4 w-4" strokeWidth={2.5} />
            <span>{isAr ? "إضافة دفعة" : "Add Payment"}</span>
          </button>
        </div>
      </div>

      {showStats && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="rounded-xs border border-slate-200 bg-white px-4 py-3 shadow-2xs">
            <p className="text-xs font-semibold uppercase text-slate-500">{isAr ? "عدد الدفعات" : "Payments Count"}</p>
            <p className="mt-1 text-xl font-bold text-slate-900">{filtered.length}</p>
          </div>
          <div className="rounded-xs border border-slate-200 bg-white px-4 py-3 shadow-2xs">
            <p className="text-xs font-semibold uppercase text-slate-500">{isAr ? "إجمالي المدفوع" : "Total Paid"}</p>
            <p className="mt-1 text-xl font-bold text-emerald-700">{formatCurrency(totalPaid, currency, locale)}</p>
          </div>
          <div className="rounded-xs border border-slate-200 bg-white px-4 py-3 shadow-2xs">
            <p className="text-xs font-semibold uppercase text-slate-500">{isAr ? "المكتملة" : "Completed"}</p>
            <p className="mt-1 text-xl font-bold text-sky-700">{filtered.filter((p) => p.status === "COMPLETED").length}</p>
          </div>
        </div>
      )}

      {notice && (
        <div className="inline-flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-800">
          <CheckCircle2 className="h-4 w-4" />
          {notice}
        </div>
      )}

      {/* Search Card matching screenshot */}
      <div className="overflow-hidden rounded-xs border border-slate-200 bg-white shadow-2xs">
        <div className="border-b border-slate-100 bg-slate-50/70 px-5 py-3">
          <h2 className="text-sm font-bold text-slate-900">
            {isAr ? "بحث" : "Search"}
          </h2>
        </div>
        <div className="space-y-4 p-5">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700">
                {isAr ? "رقم فاتورة المشتريات" : "Purchase Invoice No"}
              </label>
              <input
                type="text"
                value={draftInvoiceNo}
                onChange={(e) => setDraftInvoiceNo(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleSearch()}
                className="w-full rounded-xs border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700">
                {isAr ? "رقم الدفعة" : "Payment No."}
              </label>
              <input
                type="text"
                value={draftPaymentNo}
                onChange={(e) => setDraftPaymentNo(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleSearch()}
                className="w-full rounded-xs border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700">
                {isAr ? "المورد" : "Supplier"}
              </label>
              <select
                value={draftSupplierId}
                onChange={(e) => setDraftSupplierId(e.target.value)}
                className="w-full rounded-xs border border-slate-200 bg-white px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
              >
                <option value="">{isAr ? "أي مورد" : "Any Supplier"}</option>
                {suppliers.map((s) => (
                  <option key={s.id} value={s.id}>
                    {isAr && s.nameAr ? s.nameAr : s.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700">
                {isAr ? "طريقة الدفع" : "Payment Method"}
              </label>
              <select
                value={draftMethod}
                onChange={(e) => setDraftMethod(e.target.value)}
                className="w-full rounded-xs border border-slate-200 bg-white px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
              >
                <option value="">
                  {isAr ? "[أي طريقة دفع]" : "[Any Payment Method]"}
                </option>
                {METHODS.map((m) => (
                  <option key={m.value} value={m.value}>
                    {isAr ? m.ar : m.en}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {showAdvanced && (
            <div className="grid grid-cols-1 gap-4 border-t border-slate-100 pt-4 sm:grid-cols-3">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700">
                  {isAr ? "الحالة" : "Status"}
                </label>
                <select
                  value={draftStatus}
                  onChange={(e) => setDraftStatus(e.target.value)}
                  className="w-full rounded-xs border border-slate-200 bg-white px-3 py-2 text-sm"
                >
                  <option value="">{t.common.all}</option>
                  <option value="COMPLETED">Completed</option>
                  <option value="PENDING">Pending</option>
                  <option value="FAILED">Failed</option>
                  <option value="REVERSED">Reversed</option>
                </select>
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700">
                  {isAr ? "من تاريخ" : "Date From"}
                </label>
                <input
                  type="date"
                  value={draftDateFrom}
                  onChange={(e) => setDraftDateFrom(e.target.value)}
                  className="w-full rounded-xs border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700">
                  {isAr ? "إلى تاريخ" : "Date To"}
                </label>
                <input
                  type="date"
                  value={draftDateTo}
                  onChange={(e) => setDraftDateTo(e.target.value)}
                  className="w-full rounded-xs border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <button
              type="button"
              onClick={() => setShowAdvanced((prev) => !prev)}
              className={`inline-flex items-center gap-2 rounded-xs border px-3.5 py-2 text-xs font-bold transition ${
                showAdvanced
                  ? "border-blue-400 bg-blue-50 text-blue-700"
                  : "border-slate-200 bg-white text-slate-800 hover:bg-slate-50"
              }`}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              <span>{isAr ? "بحث متقدم" : "Advanced Search"}</span>
            </button>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleReset}
                className="rounded-xs border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                {isAr ? "إعادة تعيين" : "Reset"}
              </button>
              <button
                type="button"
                onClick={handleSearch}
                className="rounded-xs bg-[#e9edf5] px-5 py-2 text-sm font-bold text-slate-900 hover:bg-[#dce3f0]"
              >
                {isAr ? "بحث" : "Search"}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Results Header matching screenshot */}
      <div className="rounded-xs border border-slate-200 bg-white px-5 py-3 shadow-2xs">
        <span className="text-sm font-medium text-slate-500">
          {isAr ? "النتائج" : "Results"}
        </span>
      </div>

      {loading ? (
        <div className="flex items-center justify-center gap-2 rounded-xs border border-slate-200 bg-white p-10 text-sm text-slate-500">
          <Loader2 className="h-4 w-4 animate-spin" />
          {t.common.loading}
        </div>
      ) : filtered.length === 0 ? (
        <div className="flex items-center gap-2.5 rounded-xs border border-[#e3b366] bg-[#fdf2df] px-5 py-4 text-sm text-[#75501a]">
          <AlertCircle className="h-5 w-5 shrink-0 text-[#c99028]" />
          <p>
            {isAr ? "لا توجد نتائج لبحثك، " : "No result for your filter, "}
            <button
              type="button"
              onClick={handleReset}
              className="font-semibold underline hover:text-[#52360e]"
            >
              {isAr ? "اضغط هنا" : "click here"}
            </button>
            {isAr ? " لمسح الفلاتر" : " to clear Filters"}
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xs border border-slate-200 bg-white shadow-2xs">
          <table className="w-full min-w-[740px] border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase text-slate-600">
                <th className="px-4 py-3 text-start">{isAr ? "رقم الدفعة" : "Payment #"}</th>
                <th className="px-4 py-3 text-start">{isAr ? "المورد" : "Supplier"}</th>
                <th className="px-4 py-3 text-start">{isAr ? "الفاتورة" : "Invoice"}</th>
                <th className="px-4 py-3 text-start">{isAr ? "الطريقة" : "Method"}</th>
                <th className="px-4 py-3 text-start">{isAr ? "التاريخ" : "Date"}</th>
                <th className="px-4 py-3 text-end">{isAr ? "المبلغ" : "Amount"}</th>
                <th className="px-4 py-3 text-center">{isAr ? "الحالة" : "Status"}</th>
                <th className="px-4 py-3 text-end">{t.common.actions}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((p) => (
                <tr key={p.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3 font-mono text-xs font-bold">
                    <div>{p.paymentNumber}</div>
                    {p.journalEntry && (
                      <Link
                        href="/accounting/journal-entries"
                        title={isAr ? "عرض القيد المحاسبي" : "View Journal Entry in Accounting"}
                        className="mt-1 inline-block rounded bg-indigo-50 px-1.5 py-0.5 text-[10px] font-semibold text-indigo-700 hover:bg-indigo-100"
                      >
                        {p.journalEntry.entryNumber}
                      </Link>
                    )}
                  </td>
                  <td className="px-4 py-3 font-medium">{isAr && p.supplier.nameAr ? p.supplier.nameAr : p.supplier.name}</td>
                  <td className="px-4 py-3 font-mono text-xs text-slate-600">{p.purchaseInvoice?.invoiceNumber ?? "—"}</td>
                  <td className="px-4 py-3 text-xs text-slate-600">{p.paymentMethod}</td>
                  <td className="px-4 py-3 text-xs text-slate-600">{p.paymentDate.slice(0, 10)}</td>
                  <td className="px-4 py-3 text-end font-bold text-emerald-700">{formatCurrency(p.amount, currency, locale)}</td>
                  <td className="px-4 py-3 text-center">
                    <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">{p.status}</span>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => setViewingPayment(p)}
                        title={isAr ? "طباعة إيصال الصرف" : "View / Print Payment Receipt"}
                        className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50"
                      >
                        <Printer className="h-4 w-4" />
                      </button>
                      <button type="button" onClick={() => openEdit(p)} className="rounded-lg border border-slate-200 p-1.5 text-slate-600"><Pencil className="h-4 w-4" /></button>
                      <button type="button" onClick={() => void handleDelete(p.id)} className="rounded-lg border border-rose-200 bg-rose-50 p-1.5 text-rose-600"><Trash2 className="h-4 w-4" /></button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <form onSubmit={handleSave} className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-lg font-bold">{editingId ? (isAr ? "تعديل دفعة مورد" : "Edit Supplier Payment") : (isAr ? "إضافة دفعة مورد" : "Add Supplier Payment")}</h3>
              <button type="button" onClick={() => setShowModal(false)} className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"><X className="h-5 w-5" /></button>
            </div>
            {error && <div className="mt-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</div>}
            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold">{isAr ? "رقم الدفعة (تلقائي)" : "Payment No. (auto)"}</label>
                <input type="text" value={paymentNumber} onChange={(e) => setPaymentNumber(e.target.value)} placeholder="SP-0001" className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">{isAr ? "المورد" : "Supplier"} *</label>
                <SearchableSelect
                  required
                  value={supplierId}
                  onChange={(val) => setSupplierId(val)}
                  placeholder={isAr ? "-- اختر المورد --" : "-- Select supplier --"}
                  options={suppliers.map((s) => ({
                    value: s.id,
                    label: isAr && s.nameAr ? s.nameAr : s.name,
                    keywords: `${s.name} ${s.nameAr ?? ""}`,
                  }))}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">{isAr ? "فاتورة المشتريات" : "Purchase Invoice"}</label>
                <SearchableSelect
                  value={purchaseInvoiceId}
                  onChange={(nextInvId) => {
                    setPurchaseInvoiceId(nextInvId);
                    if (!editingId && nextInvId && Number(amount) === 0) {
                      const inv = invoices.find((i) => i.id === nextInvId);
                      if (inv) {
                        const rem = Math.max(0, Number(inv.total) - Number(inv.paidAmount));
                        setAmount(rem.toFixed(2));
                      }
                    }
                  }}
                  placeholder={isAr ? "بدون ربط" : "None"}
                  options={invoices
                    .filter((i) => !supplierId || i.supplierId === supplierId)
                    .map((i) => ({
                      value: i.id,
                      label: i.invoiceNumber,
                      keywords: i.invoiceNumber,
                    }))}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">{isAr ? "المبلغ" : "Amount"} *</label>
                <AmountInput required value={amount} onChange={(e) => setAmount(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-end text-sm" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">{isAr ? "طريقة الدفع" : "Payment Method"}</label>
                <select value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)} className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm">
                  {METHODS.map((m) => <option key={m.value} value={m.value}>{isAr ? m.ar : m.en}</option>)}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">{isAr ? "الدفع من (الخزينة / البنك)" : "Paid From (Treasury / Bank)"}</label>
                <select value={treasuryAccountId} onChange={(e) => setTreasuryAccountId(e.target.value)} className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm">
                  <option value="">{isAr ? "-- تلقائي حسب الطريقة --" : "-- Auto (by Method) --"}</option>
                  {treasuries.map((tr) => (
                    <option key={tr.id} value={tr.id}>
                      {tr.accountCode} — {isAr && tr.nameAr ? tr.nameAr : tr.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">{isAr ? "التاريخ" : "Date"}</label>
                <input type="date" value={paymentDate} onChange={(e) => setPaymentDate(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">{isAr ? "رقم المرجع" : "Reference No."}</label>
                <input type="text" value={referenceNo} onChange={(e) => setReferenceNo(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold">{isAr ? "ملاحظات" : "Notes"}</label>
                <textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
              </div>
            </div>
            <div className="mt-6 flex justify-end gap-2 border-t border-slate-200 pt-4">
              <button type="button" onClick={() => setShowModal(false)} className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-semibold">{t.common.cancel}</button>
              <button type="submit" disabled={saving} className="inline-flex items-center gap-2 rounded-lg bg-[#5cb071] px-5 py-2 text-sm font-semibold text-white">{saving && <Loader2 className="h-4 w-4 animate-spin" />}{t.common.save}</button>
            </div>
          </form>
        </div>
      )}
      </div>

      <SupplierPaymentReceiptModal
        payment={viewingPayment}
        treasuries={treasuries}
        onClose={() => setViewingPayment(null)}
      />
    </div>
  );
}
