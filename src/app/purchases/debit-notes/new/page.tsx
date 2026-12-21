"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Eye,
  FileText,
  Save,
  Plus,
  MinusCircle,
  CloudUpload,
  Paperclip,
  Trash2,
  ExternalLink,
  Loader2,
  Tag,
} from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";
import { useWorkspace } from "@/components/WorkspaceProvider";
import { formatCurrency } from "@/lib/format";

interface SupplierOption { id: string; name: string; nameAr: string | null; }
interface InvoiceOption { id: string; invoiceNumber: string; supplierId: string; }
interface ProductOption { id: string; code: string; name: string; nameAr: string | null; unit: string; costPrice: string | number; taxRate: string | number; }
interface AttachmentItem { name: string; url: string; size: number; type: string; }

interface DebitLineItem {
  key: string;
  productId: string;
  description: string;
  unit: string;
  unitPrice: string;
  quantity: string;
  discount: string;
  taxRate: string;
}

function createLine(): DebitLineItem {
  return {
    key: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    productId: "",
    description: "",
    unit: "Pcs",
    unitPrice: "",
    quantity: "1",
    discount: "",
    taxRate: "0",
  };
}

export default function NewPurchaseDebitNotePage() {
  const router = useRouter();
  const { locale } = useLanguage();
  const { workspace } = useWorkspace();
  const isAr = locale === "ar";
  const currency = workspace.defaultCurrency || "SAR";

  const [suppliers, setSuppliers] = useState<SupplierOption[]>([]);
  const [invoices, setInvoices] = useState<InvoiceOption[]>([]);
  const [products, setProducts] = useState<ProductOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [layout, setLayout] = useState("DEFAULT");
  const [supplierId, setSupplierId] = useState("");
  const [purchaseInvoiceId, setPurchaseInvoiceId] = useState("");
  const [debitNoteNumber, setDebitNoteNumber] = useState("");
  const [debitNoteDate, setDebitNoteDate] = useState(new Date().toISOString().slice(0, 10));
  const [notes, setNotes] = useState("");

  const [lines, setLines] = useState<DebitLineItem[]>([createLine()]);

  const [tab, setTab] = useState<"DISCOUNT" | "DEPOSIT" | "SHIPPING" | "ATTACHMENTS">("DISCOUNT");
  const [discountType, setDiscountType] = useState<"PERCENT" | "FIXED">("PERCENT");
  const [discountValue, setDiscountValue] = useState("");
  const [adjustmentAmount, setAdjustmentAmount] = useState("");
  const [depositAmount, setDepositAmount] = useState("");
  const [shippingFee, setShippingFee] = useState("");
  const [attachments, setAttachments] = useState<AttachmentItem[]>([]);
  const [uploading, setUploading] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/purchases/debit-notes", { cache: "no-store" });
      const data = await res.json();
      setSuppliers(Array.isArray(data.suppliers) ? data.suppliers : []);
      setInvoices(Array.isArray(data.invoices) ? data.invoices : []);
      setProducts(Array.isArray(data.products) ? data.products : []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const updateLine = (key: string, patch: Partial<DebitLineItem>) =>
    setLines((prev) => prev.map((l) => (l.key === key ? { ...l, ...patch } : l)));

  const lineSubtotal = (l: DebitLineItem) => {
    const base = (Number(l.unitPrice) || 0) * (Number(l.quantity) || 0);
    const disc = (base * Math.min(100, Math.max(0, Number(l.discount) || 0))) / 100;
    const afterDisc = Math.max(0, base - disc);
    const tax = (afterDisc * (Number(l.taxRate) || 0)) / 100;
    return afterDisc + tax;
  };

  const itemsTotal = lines.reduce((sum, l) => sum + lineSubtotal(l), 0);
  const globalDiscount =
    discountType === "PERCENT"
      ? (itemsTotal * Math.min(100, Math.max(0, Number(discountValue) || 0))) / 100
      : Math.min(itemsTotal, Math.max(0, Number(discountValue) || 0));
  const shippingNum = Math.max(0, Number(shippingFee) || 0);
  const adjNum = Number(adjustmentAmount) || 0;
  const depositNum = Math.max(0, Number(depositAmount) || 0);
  const grandTotal = Math.max(0, itemsTotal - globalDiscount + shippingNum + adjNum);

  const handleUpload = async (file: File | undefined | null) => {
    if (!file) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/purchases/suppliers/attachment", { method: "POST", body: fd });
      const data = await res.json();
      if (res.ok && data.attachment) {
        setAttachments((prev) => [...prev, data.attachment as AttachmentItem]);
      }
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const handleSave = async (status: "ISSUED" | "DRAFT") => {
    if (!supplierId) {
      setError(isAr ? "يرجى اختيار المورد." : "Please select a supplier.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/purchases/debit-notes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          debitNoteNumber: debitNoteNumber.trim() || null,
          supplierId,
          purchaseInvoiceId: purchaseInvoiceId || null,
          status,
          issueDate: debitNoteDate,
          reason: notes.trim() || null,
          notes: notes.trim() || null,
          items: lines
            .filter((l) => l.description.trim())
            .map((l) => ({
              productId: l.productId || null,
              description: l.description.trim(),
              unit: l.unit || "Pcs",
              quantity: Number(l.quantity) || 1,
              unitCost: Number(l.unitPrice) || 0,
              taxRate: Number(l.taxRate) || 0,
            })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to save purchase debit note.");
        return;
      }
      router.push("/purchases/debit-notes");
    } catch {
      setError("Network error while saving purchase debit note.");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white p-14 text-sm text-slate-500">
        <Loader2 className="h-4 w-4 animate-spin" />
        <span>{isAr ? "جاري التحميل..." : "Loading..."}</span>
      </div>
    );
  }

  return (
    <div className="space-y-4 pb-10">
      {/* Top Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">
            {isAr ? "إشعار مدين مشتريات جديد" : "New Purchase Debit Note"}
          </h1>
          <p className="text-xs text-slate-500">
            {isAr
              ? "إصدار إشعار مدين للمورد مع تفاصيل البنود والخصومات والمرفقات."
              : "Issue a supplier debit note with line items, discounts, and attachments."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Eye className="h-4 w-4" />
            <span>{isAr ? "معاينة" : "Preview"}</span>
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSave("DRAFT")}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
          >
            <FileText className="h-4 w-4" />
            <span>{isAr ? "حفظ كمسودة" : "Save as Draft"}</span>
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSave("ISSUED")}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white shadow-xs hover:bg-emerald-700 disabled:opacity-60"
          >
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            <span>{isAr ? "حفظ" : "Save"}</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm text-rose-700">
          {error}
        </div>
      )}

      {/* Details Card */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
          <div className="lg:col-span-2">
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">
              {isAr ? "المورد" : "Supplier"} <span className="text-rose-500">*</span>
            </label>
            <div className="flex items-center gap-2">
              <select
                value={supplierId}
                onChange={(e) => setSupplierId(e.target.value)}
                className="min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-emerald-500 focus:outline-none"
              >
                <option value="">{isAr ? "-- اختر المورد --" : "Select Supplier"}</option>
                {suppliers.map((s) => (
                  <option key={s.id} value={s.id}>
                    {isAr && s.nameAr ? s.nameAr : s.name}
                  </option>
                ))}
              </select>
              <Link
                href="/purchases/suppliers"
                className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>{isAr ? "جديد" : "New"}</span>
              </Link>
            </div>
            <p className="mt-1 text-[11px] font-medium text-slate-500">
              {isAr ? "العملة:" : "Currency:"} <span className="font-semibold text-slate-700">{currency}</span>
            </p>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">
              {isAr ? "كود الإشعار المدين (تلقائي)" : "Debit Note Code"}
            </label>
            <input
              type="text"
              value={debitNoteNumber}
              onChange={(e) => setDebitNoteNumber(e.target.value)}
              placeholder="DN-0001"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm focus:border-emerald-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">
              {isAr ? "تاريخ الإشعار المدين" : "Debit Note Date"}
            </label>
            <input
              type="date"
              value={debitNoteDate}
              onChange={(e) => setDebitNoteDate(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">
              {isAr ? "الفاتورة المرتبطة" : "Purchase Invoice"}
            </label>
            <select
              value={purchaseInvoiceId}
              onChange={(e) => setPurchaseInvoiceId(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-emerald-500 focus:outline-none"
            >
              <option value="">{isAr ? "بدون ربط" : "None"}</option>
              {invoices
                .filter((i) => !supplierId || i.supplierId === supplierId)
                .map((i) => (
                  <option key={i.id} value={i.id}>
                    {i.invoiceNumber}
                  </option>
                ))}
            </select>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">
              {isAr ? "التصميم" : "Debit Note Layout"}
            </label>
            <select
              value={layout}
              onChange={(e) => setLayout(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-emerald-500 focus:outline-none"
            >
              <option value="DEFAULT">{isAr ? "التصميم الافتراضي" : "Default Purchase Invoice Layout"}</option>
              <option value="MODERN">{isAr ? "تصميم حديث" : "Modern Layout"}</option>
            </select>
          </div>

          <div className="md:col-span-2">
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">
              {isAr ? "ملاحظة / وسم" : "Notes / Tag"}
            </label>
            <div className="relative">
              <Tag className="pointer-events-none absolute start-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder={isAr ? "أضف ملاحظة أو وسم..." : "Add a note or tag..."}
                className="w-full rounded-lg border border-slate-300 py-2 pe-3 ps-8 text-sm text-slate-700 focus:border-emerald-500 focus:outline-none"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Line Items Card */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
        <div className="border-b border-slate-100 bg-slate-50/70 px-5 py-3">
          <h2 className="text-sm font-bold text-slate-900">
            {isAr ? "بنود الإشعار المدين" : "Line Items"}
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[780px] border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/50 text-xs font-semibold uppercase tracking-wide text-slate-600">
                <th className="w-44 px-3 py-2.5 text-start">{isAr ? "الصنف" : "Item"}</th>
                <th className="px-3 py-2.5 text-start">{isAr ? "الوصف" : "Description"}</th>
                <th className="w-28 px-3 py-2.5 text-end">{isAr ? "سعر الوحدة" : "Unit Price"}</th>
                <th className="w-24 px-3 py-2.5 text-end">{isAr ? "الكمية" : "Quantity"}</th>
                <th className="w-24 px-3 py-2.5 text-end">{isAr ? "الخصم %" : "Disc. %"}</th>
                <th className="w-32 px-3 py-2.5 text-start">{isAr ? "الضريبة 1" : "Tax 1"}</th>
                <th className="w-28 px-3 py-2.5 text-end">{isAr ? "الإجمالي الفرعي" : "Subtotal"}</th>
                <th className="w-10 px-2 py-2.5" />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {lines.map((line) => (
                <tr key={line.key} className="hover:bg-slate-50/50">
                  <td className="p-2">
                    <select
                      value={line.productId}
                      onChange={(e) => {
                        const p = products.find((x) => x.id === e.target.value);
                        if (!p) {
                          updateLine(line.key, { productId: "" });
                        } else {
                          updateLine(line.key, {
                            productId: p.id,
                            description: isAr && p.nameAr ? p.nameAr : p.name,
                            unit: p.unit || "Pcs",
                            unitPrice: String(Number(p.costPrice)),
                            taxRate: String(Number(p.taxRate)),
                          });
                        }
                      }}
                      className="w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs focus:border-emerald-500 focus:outline-none"
                    >
                      <option value="">{isAr ? "اختر الصنف" : "Select Item"}</option>
                      {products.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.code} — {isAr && p.nameAr ? p.nameAr : p.name}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="p-2">
                    <input
                      type="text"
                      value={line.description}
                      onChange={(e) => updateLine(line.key, { description: e.target.value })}
                      placeholder={isAr ? "الوصف" : "Description"}
                      className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs focus:border-emerald-500 focus:outline-none"
                    />
                  </td>
                  <td className="p-2">
                    <input
                      type="number"
                      min={0}
                      step="0.01"
                      value={line.unitPrice}
                      onChange={(e) => updateLine(line.key, { unitPrice: e.target.value })}
                      placeholder="0.00"
                      className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-end text-xs focus:border-emerald-500 focus:outline-none"
                    />
                  </td>
                  <td className="p-2">
                    <input
                      type="number"
                      min={0}
                      step="0.01"
                      value={line.quantity}
                      onChange={(e) => updateLine(line.key, { quantity: e.target.value })}
                      placeholder="1"
                      className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-end text-xs focus:border-emerald-500 focus:outline-none"
                    />
                  </td>
                  <td className="p-2">
                    <input
                      type="number"
                      min={0}
                      max={100}
                      step="0.01"
                      value={line.discount}
                      onChange={(e) => updateLine(line.key, { discount: e.target.value })}
                      placeholder="0"
                      className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-end text-xs focus:border-emerald-500 focus:outline-none"
                    />
                  </td>
                  <td className="p-2">
                    <select
                      value={line.taxRate}
                      onChange={(e) => updateLine(line.key, { taxRate: e.target.value })}
                      className="w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs focus:border-emerald-500 focus:outline-none"
                    >
                      <option value="0">{isAr ? "بدون ضريبة" : "No Tax"}</option>
                      <option value="15">{isAr ? "ضريبة 15%" : "VAT 15%"}</option>
                      <option value="5">{isAr ? "ضريبة 5%" : "VAT 5%"}</option>
                    </select>
                  </td>
                  <td className="px-3 py-2 text-end text-xs font-semibold text-slate-900">
                    {formatCurrency(lineSubtotal(line), currency, locale)}
                  </td>
                  <td className="px-2 py-2 text-center">
                    <button
                      type="button"
                      onClick={() =>
                        setLines((prev) =>
                          prev.length > 1 ? prev.filter((x) => x.key !== line.key) : [createLine()]
                        )
                      }
                      className="rounded p-1 text-rose-500 hover:bg-rose-50 hover:text-rose-700"
                    >
                      <MinusCircle className="h-4 w-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="flex flex-wrap items-start justify-between gap-4 border-t border-slate-200 bg-slate-50/50 p-4">
          <button
            type="button"
            onClick={() => setLines((prev) => [...prev, createLine()])}
            className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>{isAr ? "إضافة بند" : "Add Line"}</span>
          </button>

          <div className="min-w-[260px] divide-y divide-slate-100 rounded-lg border border-slate-200 bg-white text-xs">
            <div className="flex items-center justify-between px-4 py-2.5">
              <span className="font-medium text-slate-600">{isAr ? "إجمالي الأصناف" : "Items Total"}</span>
              <span className="font-semibold text-slate-900">{formatCurrency(itemsTotal, currency, locale)}</span>
            </div>
            {globalDiscount > 0 && (
              <div className="flex items-center justify-between px-4 py-2 text-rose-600">
                <span>{isAr ? "الخصم" : "Discount"}</span>
                <span>-{formatCurrency(globalDiscount, currency, locale)}</span>
              </div>
            )}
            {shippingNum > 0 && (
              <div className="flex items-center justify-between px-4 py-2 text-slate-700">
                <span>{isAr ? "الشحن" : "Shipping"}</span>
                <span>{formatCurrency(shippingNum, currency, locale)}</span>
              </div>
            )}
            {adjNum !== 0 && (
              <div className="flex items-center justify-between px-4 py-2 text-slate-700">
                <span>{isAr ? "التسوية" : "Adjustment"}</span>
                <span>{formatCurrency(adjNum, currency, locale)}</span>
              </div>
            )}
            {depositNum > 0 && (
              <div className="flex items-center justify-between px-4 py-2 text-emerald-700">
                <span>{isAr ? "الدفعة المقدمة" : "Deposit"}</span>
                <span>-{formatCurrency(depositNum, currency, locale)}</span>
              </div>
            )}
            <div className="flex items-center justify-between bg-slate-50 px-4 py-3 text-sm">
              <span className="font-bold text-slate-900">{isAr ? "الإجمالي" : "Total"}</span>
              <span className="font-bold text-emerald-700">{formatCurrency(Math.max(0, grandTotal - depositNum), currency, locale)}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Tabs Card */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
        <div className="flex flex-wrap border-b border-slate-200 bg-slate-50">
          {([
            ["DISCOUNT", isAr ? "الخصم والتسوية" : "Discount & Adjustment"],
            ["DEPOSIT", isAr ? "الدفعة المقدمة" : "Deposit"],
            ["SHIPPING", isAr ? "الشحن" : "Shipping"],
            ["ATTACHMENTS", isAr ? `إرفاق مستندات (${attachments.length})` : `Attach Documents (${attachments.length})`],
          ] as const).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={`px-4 py-3 text-xs font-semibold transition ${
                tab === key
                  ? "border-b-2 border-emerald-600 bg-white text-emerald-700"
                  : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="p-5">
          {tab === "DISCOUNT" && (
            <div className="flex flex-wrap items-end gap-4">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-600">{isAr ? "الخصم" : "Discount"}</label>
                <div className="flex">
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    value={discountValue}
                    onChange={(e) => setDiscountValue(e.target.value)}
                    className="w-24 rounded-s-lg border border-slate-300 px-3 py-2 text-xs focus:outline-none"
                  />
                  <select
                    value={discountType}
                    onChange={(e) => setDiscountType(e.target.value as "PERCENT" | "FIXED")}
                    className="rounded-e-lg border border-s-0 border-slate-300 bg-white px-3 py-2 text-xs focus:outline-none"
                  >
                    <option value="PERCENT">{isAr ? "نسبة مئوية (%)" : "Percentage (%)"}</option>
                    <option value="FIXED">{isAr ? `مبلغ ثابت (${currency})` : `Fixed (${currency})`}</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-600">{isAr ? "التسوية (+/-)" : "Adjustment (+/-)"}</label>
                <input
                  type="number"
                  step="0.01"
                  value={adjustmentAmount}
                  onChange={(e) => setAdjustmentAmount(e.target.value)}
                  className="w-32 rounded-lg border border-slate-300 px-3 py-2 text-xs focus:outline-none"
                />
              </div>
            </div>
          )}

          {tab === "DEPOSIT" && (
            <div className="max-w-xs">
              <label className="mb-1.5 block text-xs font-medium text-slate-600">{isAr ? `الدفعة المقدمة (${currency})` : `Deposit (${currency})`}</label>
              <input
                type="number"
                min={0}
                step="0.01"
                value={depositAmount}
                onChange={(e) => setDepositAmount(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:outline-none"
              />
            </div>
          )}

          {tab === "SHIPPING" && (
            <div className="max-w-xs">
              <label className="mb-1.5 block text-xs font-medium text-slate-600">{isAr ? `رسوم الشحن (${currency})` : `Shipping Fee (${currency})`}</label>
              <input
                type="number"
                min={0}
                step="0.01"
                value={shippingFee}
                onChange={(e) => setShippingFee(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:outline-none"
              />
            </div>
          )}

          {tab === "ATTACHMENTS" && (
            <div>
              <input ref={fileRef} type="file" className="hidden" onChange={(e) => void handleUpload(e.target.files?.[0])} />
              <div
                role="button"
                tabIndex={0}
                onClick={() => !uploading && fileRef.current?.click()}
                onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={(e) => { e.preventDefault(); setIsDragging(false); void handleUpload(e.dataTransfer.files?.[0]); }}
                className={`flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed px-4 py-6 text-center transition ${isDragging ? "border-emerald-500 bg-emerald-50/70" : "border-slate-300 bg-slate-50/50 hover:border-emerald-400"}`}
              >
                {uploading ? (
                  <div className="flex items-center gap-2 text-xs text-emerald-700"><Loader2 className="h-4 w-4 animate-spin" />{isAr ? "جاري الرفع..." : "Uploading..."}</div>
                ) : (
                  <>
                    <CloudUpload className="mb-1.5 h-5 w-5 text-slate-500" />
                    <p className="text-xs text-slate-700">
                      {isAr ? "أفلت الملف هنا أو " : "Drop file here or "}
                      <span className="font-semibold text-emerald-600 underline">{isAr ? "اختر من جهازك" : "select from your computer"}</span>
                    </p>
                  </>
                )}
              </div>
              {attachments.length > 0 && (
                <div className="mt-2 space-y-1.5">
                  {attachments.map((att, idx) => (
                    <div key={`${att.url}-${idx}`} className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs">
                      <a href={att.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 font-medium text-blue-700 hover:underline">
                        <Paperclip className="h-3.5 w-3.5 text-slate-400" />
                        <span>{att.name}</span>
                        <ExternalLink className="h-3 w-3" />
                      </a>
                      <button type="button" onClick={() => setAttachments((prev) => prev.filter((_, i) => i !== idx))} className="text-rose-500 hover:text-rose-700">
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
