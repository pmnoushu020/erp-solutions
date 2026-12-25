"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Plus, Pencil, Trash2, X, Loader2, CheckCircle2, AlertCircle, CloudUpload, Paperclip, ExternalLink } from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";
import { useWorkspace } from "@/components/WorkspaceProvider";
import { formatCurrency } from "@/lib/format";

interface InvoiceAttachment { name: string; url: string; size: number; type: string; }
interface SupplierOption { id: string; name: string; nameAr: string | null; supplierCode: string; paymentTerms?: number; accountCode?: string | null; }
interface ProductOption { id: string; code: string; name: string; nameAr: string | null; unit: string; costPrice: string | number; taxRate: string | number; }
interface WarehouseOption { id: string; name: string; nameAr: string | null; }
interface InvoiceItem {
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
interface PurchaseInvoiceRecord {
  id: string;
  invoiceNumber: string;
  supplierId: string;
  supplier: SupplierOption;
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
  attachments?: InvoiceAttachment[] | null;
  items: InvoiceItem[];
}
interface DraftItem { key: string; productId: string; description: string; unit: string; quantity: string; unitCost: string; taxRate: string; }

const STATUS_BADGES: Record<string, string> = {
  DRAFT: "bg-slate-100 text-slate-700",
  RECEIVED: "bg-sky-100 text-sky-800",
  PARTIAL: "bg-amber-100 text-amber-800",
  PAID: "bg-emerald-100 text-emerald-800",
  CANCELLED: "bg-rose-100 text-rose-700",
};

function newItem(defaultTax: number): DraftItem {
  return { key: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, productId: "", description: "", unit: "Pcs", quantity: "1", unitCost: "0", taxRate: String(defaultTax) };
}

export default function PurchaseInvoicesPage() {
  const { t, locale } = useLanguage();
  const { workspace } = useWorkspace();
  const isAr = locale === "ar";
  const currency = workspace.defaultCurrency || "SAR";
  const defaultTax = Number(workspace.defaultTaxRate ?? 15);

  const [invoices, setInvoices] = useState<PurchaseInvoiceRecord[]>([]);
  const [suppliers, setSuppliers] = useState<SupplierOption[]>([]);
  const [products, setProducts] = useState<ProductOption[]>([]);
  const [warehouses, setWarehouses] = useState<WarehouseOption[]>([]);
  const [keyword, setKeyword] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [supplierId, setSupplierId] = useState("");
  const [invoiceNumber, setInvoiceNumber] = useState("");
  const [warehouse, setWarehouse] = useState("");
  const [status, setStatus] = useState("DRAFT");
  const [issueDate, setIssueDate] = useState(new Date().toISOString().slice(0, 10));
  const [paymentTerms, setPaymentTerms] = useState("30");
  const [dueDate, setDueDate] = useState(new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10));
  const [discountType, setDiscountType] = useState<"FIXED" | "PERCENT">("FIXED");
  const [discountValue, setDiscountValue] = useState("0");
  const [shippingFee, setShippingFee] = useState("0");
  const [adjustmentLabel, setAdjustmentLabel] = useState("");
  const [adjustmentAmount, setAdjustmentAmount] = useState("0");
  const [depositAmount, setDepositAmount] = useState("0");
  const [terms, setTerms] = useState("");
  const [attachments, setAttachments] = useState<InvoiceAttachment[]>([]);
  const [uploadingFile, setUploadingFile] = useState(false);
  const [isDraggingFile, setIsDraggingFile] = useState(false);
  const [attachmentError, setAttachmentError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [optionTab, setOptionTab] = useState<"DISCOUNT" | "SHIPPING" | "DEPOSIT" | "ATTACHMENTS" | "NOTES">("DISCOUNT");
  const [referenceNo, setReferenceNo] = useState("");
  const [notes, setNotes] = useState("");
  const [items, setItems] = useState<DraftItem[]>([newItem(defaultTax)]);
  const [saving, setSaving] = useState(false);

  // Inline quick-add supplier state
  const [showQuickSupplier, setShowQuickSupplier] = useState(false);
  const [quickSupName, setQuickSupName] = useState("");
  const [quickSupNameAr, setQuickSupNameAr] = useState("");
  const [quickSupPhone, setQuickSupPhone] = useState("");
  const [quickSupVat, setQuickSupVat] = useState("");
  const [quickSupTerms, setQuickSupTerms] = useState("30");
  const [savingSupplier, setSavingSupplier] = useState(false);
  const [quickSupError, setQuickSupError] = useState<string | null>(null);

  const handleQuickCreateSupplier = async () => {
    const trimmedName = quickSupName.trim();
    if (!trimmedName) {
      setQuickSupError(isAr ? "اسم المورد مطلوب" : "Supplier name is required.");
      return;
    }
    setSavingSupplier(true);
    setQuickSupError(null);
    try {
      const termsNum = Math.max(0, Number(quickSupTerms || 30));
      const res = await fetch("/api/purchases/suppliers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: trimmedName,
          nameAr: quickSupNameAr.trim() || null,
          phone: quickSupPhone.trim() || null,
          vatNumber: quickSupVat.trim() || null,
          paymentTerms: termsNum,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setQuickSupError(json.error || (isAr ? "فشل إضافة المورد" : "Failed to create supplier."));
        return;
      }
      const created: SupplierOption = json.supplier;
      setSuppliers((prev) => [...prev, created]);
      setSupplierId(created.id);
      const effectiveTerms = typeof created.paymentTerms === "number" ? created.paymentTerms : termsNum;
      setPaymentTerms(String(effectiveTerms));
      setDueDate(calcDueDate(issueDate, effectiveTerms));
      setQuickSupName("");
      setQuickSupNameAr("");
      setQuickSupPhone("");
      setQuickSupVat("");
      setQuickSupTerms("30");
      setShowQuickSupplier(false);
    } catch {
      setQuickSupError(isAr ? "حدث خطأ في الاتصال بالخادم" : "Network error creating supplier.");
    } finally {
      setSavingSupplier(false);
    }
  };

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
      setSuppliers(Array.isArray(data.suppliers) ? data.suppliers : []);
      setProducts(Array.isArray(data.products) ? data.products : []);
      setWarehouses(Array.isArray(data.warehouses) ? data.warehouses : []);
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

  const calcDueDate = (startDate: string, days: number) => {
    const base = new Date(`${startDate}T00:00:00`);
    if (Number.isNaN(base.getTime())) return startDate;
    base.setDate(base.getDate() + Math.max(0, days));
    return base.toISOString().slice(0, 10);
  };

  const openAdd = () => {
    setEditingId(null);
    const defaultSup = suppliers[0];
    const terms = defaultSup?.paymentTerms ?? 30;
    const today = new Date().toISOString().slice(0, 10);
    setSupplierId(defaultSup?.id ?? "");
    setInvoiceNumber("");
    setWarehouse(warehouses[0]?.name ?? "Primary Warehouse");
    setStatus("DRAFT");
    setIssueDate(today);
    setPaymentTerms(String(terms));
    setDueDate(calcDueDate(today, terms));
    setDiscountType("FIXED");
    setDiscountValue("0");
    setShippingFee("0");
    setAdjustmentLabel("");
    setAdjustmentAmount("0");
    setDepositAmount("0");
    setTerms("");
    setAttachments([]);
    setAttachmentError(null);
    setOptionTab("DISCOUNT");
    setReferenceNo("");
    setNotes("");
    setItems([newItem(defaultTax)]);
    setError(null);
    setShowModal(true);
  };

  const openEdit = (inv: PurchaseInvoiceRecord) => {
    setEditingId(inv.id);
    setSupplierId(inv.supplierId);
    setInvoiceNumber(inv.invoiceNumber);
    setWarehouse(inv.warehouse ?? "");
    setStatus(inv.status);
    setIssueDate(inv.issueDate.slice(0, 10));
    setPaymentTerms(String(inv.paymentTerms ?? 30));
    setDueDate(inv.dueDate.slice(0, 10));
    setDiscountType(inv.discountType === "PERCENT" ? "PERCENT" : "FIXED");
    setDiscountValue(String(Number(inv.discountValue ?? inv.discountAmount ?? 0)));
    setShippingFee(String(Number(inv.shippingFee ?? 0)));
    setAdjustmentLabel(inv.adjustmentLabel ?? "");
    setAdjustmentAmount(String(Number(inv.adjustmentAmount ?? 0)));
    setDepositAmount(String(Number(inv.depositAmount ?? 0)));
    setTerms(inv.terms ?? "");
    setAttachments(Array.isArray(inv.attachments) ? inv.attachments : []);
    setAttachmentError(null);
    setOptionTab("DISCOUNT");
    setReferenceNo(inv.referenceNo ?? "");
    setNotes(inv.notes ?? "");
    setItems(
      inv.items.length > 0
        ? inv.items.map((it, idx) => ({
            key: it.id || `${inv.id}-${idx}`,
            productId: it.productId ?? "",
            description: it.description,
            unit: it.unit || "Pcs",
            quantity: String(Number(it.quantity)),
            unitCost: String(Number(it.unitCost)),
            taxRate: String(Number(it.taxRate)),
          }))
        : [newItem(defaultTax)]
    );
    setError(null);
    setShowModal(true);
  };

  const handleUploadAttachment = async (file: File | undefined | null) => {
    if (!file) return;
    setAttachmentError(null);
    setUploadingFile(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch("/api/purchases/suppliers/attachment", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) {
        setAttachmentError(data.error || "Failed to upload file.");
        return;
      }
      if (data.attachment) {
        setAttachments((prev) => [...prev, data.attachment as InvoiceAttachment]);
      }
    } catch {
      setAttachmentError("Network error while uploading file.");
    } finally {
      setUploadingFile(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const draftTotals = items.reduce(
    (acc, it) => {
      const base = (Number(it.quantity) || 0) * (Number(it.unitCost) || 0);
      const tax = (base * (Number(it.taxRate) || 0)) / 100;
      return { subtotal: acc.subtotal + base, tax: acc.tax + tax };
    },
    { subtotal: 0, tax: 0 }
  );
  const draftDiscountNum =
    discountType === "PERCENT"
      ? (draftTotals.subtotal * Math.min(100, Math.max(0, Number(discountValue) || 0))) / 100
      : Math.min(draftTotals.subtotal, Math.max(0, Number(discountValue) || 0));
  const draftShippingNum = Math.max(0, Number(shippingFee) || 0);
  const draftAdjustmentNum = Number(adjustmentAmount) || 0;
  const draftDepositNum = Math.max(0, Number(depositAmount) || 0);
  const draftGrandTotal = Math.max(
    0,
    draftTotals.subtotal - draftDiscountNum + draftTotals.tax + draftShippingNum + draftAdjustmentNum
  );
  const draftBalanceDue = Math.max(0, draftGrandTotal - draftDepositNum);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supplierId) {
      setError(isAr ? "يرجى اختيار المورد." : "Please select a supplier.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const url = editingId ? `/api/purchases/invoices/${editingId}` : "/api/purchases/invoices";
      const res = await fetch(url, {
        method: editingId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          invoiceNumber: invoiceNumber.trim() || null,
          supplierId,
          warehouse: warehouse || null,
          status,
          issueDate,
          paymentTerms: Math.max(0, Number(paymentTerms) || 0),
          dueDate,
          discountType,
          discountValue: Number(discountValue) || 0,
          shippingFee: Number(shippingFee) || 0,
          adjustmentLabel: adjustmentLabel.trim() || null,
          adjustmentAmount: Number(adjustmentAmount) || 0,
          depositAmount: Number(depositAmount) || 0,
          referenceNo: referenceNo.trim() || null,
          notes: notes.trim() || null,
          terms: terms.trim() || null,
          attachments,
          items: items
            .filter((it) => it.description.trim() !== "")
            .map((it) => ({
              productId: it.productId || null,
              description: it.description.trim(),
              unit: it.unit || "Pcs",
              quantity: Number(it.quantity) || 1,
              unitCost: Number(it.unitCost) || 0,
              taxRate: Number(it.taxRate) || 0,
            })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to save purchase invoice.");
        return;
      }
      setShowModal(false);
      await loadData();
      setNotice(editingId ? (isAr ? "تم تحديث الفاتورة." : "Purchase invoice updated.") : (isAr ? "تم إنشاء فاتورة المشتريات." : "Purchase invoice created."));
      setTimeout(() => setNotice(null), 3000);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm(isAr ? "هل تريد حذف هذه الفاتورة؟" : "Delete this purchase invoice?")) return;
    const res = await fetch(`/api/purchases/invoices/${id}`, { method: "DELETE" });
    if (res.ok) {
      await loadData();
      setNotice(isAr ? "تم حذف الفاتورة." : "Purchase invoice deleted.");
      setTimeout(() => setNotice(null), 3000);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="text-sm font-medium text-slate-700">
          {filtered.length} {isAr ? "فاتورة" : "invoice(s)"}
        </span>
        <button
          type="button"
          onClick={openAdd}
          className="inline-flex items-center gap-1.5 rounded-xs bg-[#5cb071] px-4 py-2 text-sm font-semibold text-white hover:bg-[#4ea063]"
        >
          <Plus className="h-4 w-4" strokeWidth={2.5} />
          <span>{isAr ? "إضافة فاتورة مشتريات" : "Add Purchase Invoice"}</span>
        </button>
      </div>

      {error && !showModal && <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</div>}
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
          placeholder={isAr ? "ابحث برقم الفاتورة أو اسم المورد..." : "Search by invoice # or supplier..."}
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
            {isAr ? "لم يتم العثور على فواتير مشتريات، " : "No purchase invoices found, "}
            <button type="button" onClick={openAdd} className="font-semibold underline">
              {isAr ? "اضغط هنا للإضافة" : "click here to add"}
            </button>
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xs border border-slate-200 bg-white shadow-2xs">
          <table className="w-full min-w-[820px] border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-600">
                <th className="px-4 py-3 text-start">{isAr ? "رقم الفاتورة" : "Invoice #"}</th>
                <th className="px-4 py-3 text-start">{isAr ? "المورد" : "Supplier"}</th>
                <th className="px-4 py-3 text-start">{isAr ? "التاريخ" : "Issue Date"}</th>
                <th className="px-4 py-3 text-end">{isAr ? "الإجمالي" : "Total"}</th>
                <th className="px-4 py-3 text-end">{isAr ? "المدفوع" : "Paid"}</th>
                <th className="px-4 py-3 text-center">{isAr ? "الحالة" : "Status"}</th>
                <th className="px-4 py-3 text-end">{t.common.actions}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((inv) => (
                <tr key={inv.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3 font-mono text-xs font-bold text-slate-900">{inv.invoiceNumber}</td>
                  <td className="px-4 py-3 font-medium text-slate-800">
                    {isAr && inv.supplier.nameAr ? inv.supplier.nameAr : inv.supplier.name}
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600">
                    <div>{inv.issueDate.slice(0, 10)}</div>
                    <div className="text-[11px] text-slate-400">
                      {isAr ? `الاستحقاق: ${inv.paymentTerms ?? 30} يوم` : `Terms: ${inv.paymentTerms ?? 30}d`}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-end font-bold text-slate-900">{formatCurrency(inv.total, currency, locale)}</td>
                  <td className="px-4 py-3 text-end text-xs text-emerald-700">{formatCurrency(inv.paidAmount, currency, locale)}</td>
                  <td className="px-4 py-3 text-center">
                    <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${STATUS_BADGES[inv.status] ?? "bg-slate-100 text-slate-700"}`}>
                      {inv.status}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center justify-end gap-1.5">
                      <button type="button" onClick={() => openEdit(inv)} className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-50"><Pencil className="h-4 w-4" /></button>
                      <button type="button" onClick={() => void handleDelete(inv.id)} className="rounded-lg border border-rose-200 bg-rose-50 p-1.5 text-rose-600 hover:bg-rose-100"><Trash2 className="h-4 w-4" /></button>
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
          <form onSubmit={handleSave} className="max-h-[92vh] w-full max-w-4xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-lg font-bold text-slate-900">
                {editingId ? (isAr ? "تعديل فاتورة مشتريات" : "Edit Purchase Invoice") : (isAr ? "إضافة فاتورة مشتريات" : "Add Purchase Invoice")}
              </h3>
              <button type="button" onClick={() => setShowModal(false)} className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"><X className="h-5 w-5" /></button>
            </div>
            {error && <div className="mt-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</div>}
            <div className="mt-4 space-y-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <div className="mb-1 flex items-center justify-between">
                    <label className="block text-xs font-semibold text-slate-700">{isAr ? "المورد" : "Supplier"} *</label>
                    <button
                      type="button"
                      onClick={() => {
                        setQuickSupError(null);
                        setShowQuickSupplier((v) => !v);
                      }}
                      className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-semibold text-emerald-700 hover:bg-emerald-50"
                    >
                      <Plus className="h-3 w-3" />
                      {isAr ? "إضافة مورد" : "Add Supplier"}
                    </button>
                  </div>
                  <select
                    required
                    value={supplierId}
                    onChange={(e) => {
                      const nextId = e.target.value;
                      setSupplierId(nextId);
                      const sup = suppliers.find((s) => s.id === nextId);
                      if (sup && typeof sup.paymentTerms === "number") {
                        setPaymentTerms(String(sup.paymentTerms));
                        setDueDate(calcDueDate(issueDate, sup.paymentTerms));
                      }
                    }}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                  >
                    <option value="">{isAr ? "-- اختر المورد --" : "-- Select supplier --"}</option>
                    {suppliers.map((s) => (
                      <option key={s.id} value={s.id}>
                        {isAr && s.nameAr ? s.nameAr : s.name}
                        {s.accountCode ? ` (${s.accountCode})` : ""}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">{isAr ? "رقم الفاتورة (تلقائي)" : "Invoice # (auto)"}</label>
                  <input type="text" value={invoiceNumber} onChange={(e) => setInvoiceNumber(e.target.value)} placeholder="PI-0001" className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm" />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">{isAr ? "الحالة" : "Status"}</label>
                  <select value={status} onChange={(e) => setStatus(e.target.value)} className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm">
                    <option value="DRAFT">Draft</option>
                    <option value="RECEIVED">Received</option>
                    <option value="PARTIAL">Partial</option>
                    <option value="PAID">Paid</option>
                    <option value="CANCELLED">Cancelled</option>
                  </select>
                </div>
                {showQuickSupplier && (
                  <div className="sm:col-span-3 rounded-xl border border-emerald-200 bg-emerald-50/60 p-3">
                    <div className="mb-2 flex items-center justify-between">
                      <div className="text-xs font-bold text-emerald-900">
                        {isAr ? "إضافة مورد جديد (يُربط تلقائياً بدليل الحسابات 2100)" : "Quick Add Supplier (auto-linked to Chart of Accounts 2100)"}
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setShowQuickSupplier(false);
                          setQuickSupError(null);
                        }}
                        className="rounded p-0.5 text-slate-500 hover:bg-white"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                    {quickSupError && (
                      <div className="mb-2 rounded border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs text-rose-700">
                        {quickSupError}
                      </div>
                    )}
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-5">
                      <input
                        type="text"
                        value={quickSupName}
                        onChange={(e) => setQuickSupName(e.target.value)}
                        placeholder={isAr ? "اسم المورد (إنجليزي) *" : "Supplier Name *"}
                        className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                      />
                      <input
                        type="text"
                        value={quickSupNameAr}
                        onChange={(e) => setQuickSupNameAr(e.target.value)}
                        placeholder={isAr ? "الاسم بالعربي" : "Name (AR)"}
                        className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                      />
                      <input
                        type="text"
                        value={quickSupPhone}
                        onChange={(e) => setQuickSupPhone(e.target.value)}
                        placeholder={isAr ? "رقم الهاتف" : "Phone"}
                        className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                      />
                      <input
                        type="text"
                        value={quickSupVat}
                        onChange={(e) => setQuickSupVat(e.target.value)}
                        placeholder={isAr ? "الرقم الضريبي" : "VAT #"}
                        className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs"
                      />
                      <input
                        type="number"
                        min={0}
                        value={quickSupTerms}
                        onChange={(e) => setQuickSupTerms(e.target.value)}
                        placeholder={isAr ? "شروط الدفع (أيام)" : "Terms (days)"}
                        className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                      />
                    </div>
                    <div className="mt-2.5 flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setShowQuickSupplier(false);
                          setQuickSupError(null);
                        }}
                        className="rounded-lg border border-slate-300 bg-white px-3 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        {isAr ? "إلغاء" : "Cancel"}
                      </button>
                      <button
                        type="button"
                        disabled={savingSupplier}
                        onClick={handleQuickCreateSupplier}
                        className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
                      >
                        {savingSupplier && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                        {isAr ? "إنشاء واختيار" : "Create & Select"}
                      </button>
                    </div>
                  </div>
                )}
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">{isAr ? "تاريخ الإصدار" : "Issue Date"}</label>
                  <input
                    type="date"
                    value={issueDate}
                    onChange={(e) => {
                      const nextDate = e.target.value;
                      setIssueDate(nextDate);
                      setDueDate(calcDueDate(nextDate, Number(paymentTerms) || 0));
                    }}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">{isAr ? "شروط الدفع (أيام)" : "Payment Terms (days)"}</label>
                  <input
                    type="number"
                    min={0}
                    value={paymentTerms}
                    onChange={(e) => {
                      const val = e.target.value;
                      setPaymentTerms(val);
                      setDueDate(calcDueDate(issueDate, Number(val) || 0));
                    }}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">{isAr ? "تاريخ الاستحقاق" : "Due Date"}</label>
                  <input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
                </div>
                <div className="sm:col-span-3">
                  <label className="mb-1 block text-xs font-semibold text-slate-700">{isAr ? "المستودع" : "Warehouse"}</label>
                  <select value={warehouse} onChange={(e) => setWarehouse(e.target.value)} className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm">
                    {warehouses.map((w) => <option key={w.id} value={w.name}>{isAr && w.nameAr ? w.nameAr : w.name}</option>)}
                  </select>
                </div>
              </div>

              <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50/50 p-3.5">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-bold uppercase text-slate-700">{isAr ? "الأصناف" : "Items"}</h4>
                  <button type="button" onClick={() => setItems((p) => [...p, newItem(defaultTax)])} className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700">
                    <Plus className="h-3.5 w-3.5" /> {isAr ? "إضافة صنف" : "Add Item"}
                  </button>
                </div>
                {items.map((it) => (
                  <div key={it.key} className="grid grid-cols-1 gap-2 rounded-lg border border-slate-200 bg-white p-2.5 sm:grid-cols-12 sm:items-end">
                    <div className="sm:col-span-5">
                      {products.length > 0 && (
                        <select
                          value={it.productId}
                          onChange={(e) => {
                            const prod = products.find((p) => p.id === e.target.value);
                            setItems((prev) =>
                              prev.map((row) =>
                                row.key !== it.key
                                  ? row
                                  : prod
                                    ? { ...row, productId: prod.id, description: isAr && prod.nameAr ? prod.nameAr : prod.name, unit: prod.unit, unitCost: String(Number(prod.costPrice)), taxRate: String(Number(prod.taxRate)) }
                                    : { ...row, productId: "" }
                              )
                            );
                          }}
                          className="mb-1 w-full rounded border border-slate-200 bg-slate-50 px-2 py-1 text-xs"
                        >
                          <option value="">{isAr ? "-- اختر منتج --" : "-- Select product --"}</option>
                          {products.map((p) => <option key={p.id} value={p.id}>{p.code} — {isAr && p.nameAr ? p.nameAr : p.name}</option>)}
                        </select>
                      )}
                      <input type="text" value={it.description} onChange={(e) => setItems((prev) => prev.map((r) => (r.key === it.key ? { ...r, description: e.target.value } : r)))} placeholder={isAr ? "وصف الصنف" : "Description"} className="w-full rounded border border-slate-300 px-2.5 py-1.5 text-xs" />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-[10px] text-slate-500">{isAr ? "الكمية" : "Qty"}</label>
                      <input type="number" min={0.01} step="0.01" value={it.quantity} onChange={(e) => setItems((prev) => prev.map((r) => (r.key === it.key ? { ...r, quantity: e.target.value } : r)))} className="w-full rounded border border-slate-300 px-2 py-1.5 text-end text-xs" />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-[10px] text-slate-500">{isAr ? "التكلفة" : "Unit Cost"}</label>
                      <input type="number" min={0} step="0.01" value={it.unitCost} onChange={(e) => setItems((prev) => prev.map((r) => (r.key === it.key ? { ...r, unitCost: e.target.value } : r)))} className="w-full rounded border border-slate-300 px-2 py-1.5 text-end text-xs" />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-[10px] text-slate-500">{isAr ? "الضريبة %" : "VAT %"}</label>
                      <input type="number" min={0} max={100} step="0.01" value={it.taxRate} onChange={(e) => setItems((prev) => prev.map((r) => (r.key === it.key ? { ...r, taxRate: e.target.value } : r)))} className="w-full rounded border border-slate-300 px-2 py-1.5 text-end text-xs" />
                    </div>
                    <div className="flex justify-end sm:col-span-1">
                      <button type="button" onClick={() => setItems((prev) => (prev.length > 1 ? prev.filter((r) => r.key !== it.key) : [newItem(defaultTax)]))} className="rounded p-1.5 text-rose-500 hover:bg-rose-50"><Trash2 className="h-4 w-4" /></button>
                    </div>
                  </div>
                ))}
                <div className="space-y-1 border-t border-slate-200 pt-3 text-xs font-medium text-slate-700">
                  <div className="flex justify-end gap-6">
                    <span>{isAr ? "المجموع الفرعي:" : "Subtotal:"}</span>
                    <span className="w-28 text-end font-semibold">{formatCurrency(draftTotals.subtotal, currency, locale)}</span>
                  </div>
                  {draftDiscountNum > 0 && (
                    <div className="flex justify-end gap-6 text-rose-600">
                      <span>{isAr ? "الخصم:" : "Discount:"}</span>
                      <span className="w-28 text-end font-semibold">-{formatCurrency(draftDiscountNum, currency, locale)}</span>
                    </div>
                  )}
                  <div className="flex justify-end gap-6">
                    <span>{isAr ? "الضريبة:" : "VAT:"}</span>
                    <span className="w-28 text-end font-semibold">{formatCurrency(draftTotals.tax, currency, locale)}</span>
                  </div>
                  {draftShippingNum > 0 && (
                    <div className="flex justify-end gap-6">
                      <span>{isAr ? "الشحن:" : "Shipping:"}</span>
                      <span className="w-28 text-end font-semibold">{formatCurrency(draftShippingNum, currency, locale)}</span>
                    </div>
                  )}
                  {draftAdjustmentNum !== 0 && (
                    <div className="flex justify-end gap-6">
                      <span>{adjustmentLabel || (isAr ? "تسوية:" : "Adjustment:")}</span>
                      <span className="w-28 text-end font-semibold">{formatCurrency(draftAdjustmentNum, currency, locale)}</span>
                    </div>
                  )}
                  <div className="flex justify-end gap-6 pt-1 text-sm font-bold text-slate-900">
                    <span>{isAr ? "الإجمالي:" : "Total:"}</span>
                    <span className="w-28 text-end">{formatCurrency(draftGrandTotal, currency, locale)}</span>
                  </div>
                  {draftDepositNum > 0 && (
                    <>
                      <div className="flex justify-end gap-6 text-emerald-700">
                        <span>{isAr ? "الدفعة المقدمة:" : "Deposit:"}</span>
                        <span className="w-28 text-end font-semibold">-{formatCurrency(draftDepositNum, currency, locale)}</span>
                      </div>
                      <div className="flex justify-end gap-6 text-sm font-bold text-blue-700">
                        <span>{isAr ? "الرصيد المستحق:" : "Balance Due:"}</span>
                        <span className="w-28 text-end">{formatCurrency(draftBalanceDue, currency, locale)}</span>
                      </div>
                    </>
                  )}
                </div>
              </div>

              {/* Additional Options Tabs */}
              <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
                <div className="flex flex-wrap border-b border-slate-200 bg-slate-50">
                  {([
                    ["DISCOUNT", isAr ? "الخصم والتسوية" : "Discount & Adjustment"],
                    ["SHIPPING", isAr ? "الشحن" : "Shipping"],
                    ["DEPOSIT", isAr ? "الدفعة المقدمة" : "Deposit"],
                    ["ATTACHMENTS", isAr ? `المرفقات (${attachments.length})` : `Attach Documents (${attachments.length})`],
                    ["NOTES", isAr ? "الملاحظات والشروط" : "Notes & Terms"],
                  ] as const).map(([key, label]) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setOptionTab(key)}
                      className={`px-3.5 py-2.5 text-xs font-semibold transition ${
                        optionTab === key
                          ? "border-b-2 border-emerald-600 bg-white text-emerald-700"
                          : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                <div className="p-4">
                  {optionTab === "DISCOUNT" && (
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
                      <div>
                        <label className="mb-1 block text-xs font-semibold text-slate-700">{isAr ? "نوع الخصم" : "Discount Type"}</label>
                        <select value={discountType} onChange={(e) => setDiscountType(e.target.value as "FIXED" | "PERCENT")} className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm">
                          <option value="FIXED">{isAr ? `مبلغ ثابت (${currency})` : `Fixed (${currency})`}</option>
                          <option value="PERCENT">{isAr ? "نسبة مئوية (%)" : "Percent (%)"}</option>
                        </select>
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-semibold text-slate-700">{isAr ? "قيمة الخصم" : "Discount Value"}</label>
                        <input type="number" min={0} step="0.01" value={discountValue} onChange={(e) => setDiscountValue(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-end text-sm" />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-semibold text-slate-700">{isAr ? "وصف التسوية" : "Adjustment Label"}</label>
                        <input type="text" value={adjustmentLabel} onChange={(e) => setAdjustmentLabel(e.target.value)} placeholder={isAr ? "مثل: رسوم إضافية" : "e.g. Rounding / Fee"} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-semibold text-slate-700">{isAr ? "مبلغ التسوية (+/-)" : "Adjustment (+/-)"}</label>
                        <input type="number" step="0.01" value={adjustmentAmount} onChange={(e) => setAdjustmentAmount(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-end text-sm" />
                      </div>
                    </div>
                  )}

                  {optionTab === "SHIPPING" && (
                    <div className="max-w-xs">
                      <label className="mb-1 block text-xs font-semibold text-slate-700">{isAr ? `رسوم الشحن (${currency})` : `Shipping Fee (${currency})`}</label>
                      <input type="number" min={0} step="0.01" value={shippingFee} onChange={(e) => setShippingFee(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-end text-sm" />
                    </div>
                  )}

                  {optionTab === "DEPOSIT" && (
                    <div className="max-w-xs">
                      <label className="mb-1 block text-xs font-semibold text-slate-700">{isAr ? `الدفعة المقدمة (${currency})` : `Deposit / Advance (${currency})`}</label>
                      <input type="number" min={0} step="0.01" value={depositAmount} onChange={(e) => setDepositAmount(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-end text-sm" />
                    </div>
                  )}

                  {optionTab === "ATTACHMENTS" && (
                    <div>
                      <input ref={fileInputRef} type="file" className="hidden" onChange={(e) => void handleUploadAttachment(e.target.files?.[0])} />
                      <div
                        role="button"
                        tabIndex={0}
                        onClick={() => !uploadingFile && fileInputRef.current?.click()}
                        onDragOver={(e) => { e.preventDefault(); setIsDraggingFile(true); }}
                        onDragLeave={() => setIsDraggingFile(false)}
                        onDrop={(e) => { e.preventDefault(); setIsDraggingFile(false); void handleUploadAttachment(e.dataTransfer.files?.[0]); }}
                        className={`flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed px-4 py-5 text-center transition ${isDraggingFile ? "border-emerald-500 bg-emerald-50/70" : "border-slate-300 bg-slate-50/50 hover:border-emerald-400"}`}
                      >
                        {uploadingFile ? (
                          <div className="flex items-center gap-2 text-xs text-emerald-700"><Loader2 className="h-4 w-4 animate-spin" />{isAr ? "جاري رفع الملف..." : "Uploading..."}</div>
                        ) : (
                          <>
                            <CloudUpload className="mb-1.5 h-5 w-5 text-slate-500" />
                            <p className="text-xs text-slate-700">
                              {isAr ? "أفلت المستند هنا أو " : "Drop file here or "}
                              <span className="font-semibold text-emerald-600 underline">{isAr ? "اختر من جهازك" : "select from your computer"}</span>
                            </p>
                          </>
                        )}
                      </div>
                      {attachmentError && <p className="mt-1 text-xs text-rose-600">{attachmentError}</p>}
                      {attachments.length > 0 && (
                        <div className="mt-2 space-y-1.5">
                          {attachments.map((att, idx) => (
                            <div key={`${att.url}-${idx}`} className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs">
                              <a href={att.url} target="_blank" rel="noreferrer" className="inline-flex min-w-0 items-center gap-1.5 font-medium text-blue-700 hover:underline">
                                <Paperclip className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                                <span className="truncate">{att.name}</span>
                                <ExternalLink className="h-3 w-3 shrink-0" />
                              </a>
                              <button type="button" onClick={() => setAttachments((prev) => prev.filter((_, i) => i !== idx))} className="rounded p-1 text-rose-500 hover:bg-rose-50"><Trash2 className="h-3.5 w-3.5" /></button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {optionTab === "NOTES" && (
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div>
                        <label className="mb-1 block text-xs font-semibold text-slate-700">{isAr ? "ملاحظات" : "Notes"}</label>
                        <textarea rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-semibold text-slate-700">{isAr ? "الشروط والأحكام" : "Terms & Conditions"}</label>
                        <textarea rows={3} value={terms} onChange={(e) => setTerms(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
            <div className="mt-6 flex justify-end gap-2 border-t border-slate-200 pt-4">
              <button type="button" onClick={() => setShowModal(false)} className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700">{t.common.cancel}</button>
              <button type="submit" disabled={saving} className="inline-flex items-center gap-2 rounded-lg bg-[#5cb071] px-5 py-2 text-sm font-semibold text-white disabled:opacity-60">
                {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>{t.common.save}</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
