"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  CheckCircle2,
  CloudUpload,
  ExternalLink,
  Eye,
  Loader2,
  Paperclip,
  Plus,
  Save,
  Trash2,
  BookOpen,
} from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";
import { useWorkspace } from "@/components/WorkspaceProvider";
import { formatCurrency } from "@/lib/format";
import { SupplierFormModal } from "@/components/purchases/SupplierFormModal";
import { ProductFormModal } from "@/components/inventory/ProductFormModal";
import { AmountInput } from "@/components/AmountInput";
import { SearchableSelect } from "@/components/SearchableSelect";
import { TaxRateSelector } from "@/components/TaxRateSelector";

export interface PurchaseAttachment {
  name: string;
  url: string;
  size: number;
  type: string;
}

export interface PurchaseSupplierOption {
  id: string;
  name: string;
  nameAr: string | null;
  supplierCode: string;
  paymentTerms?: number;
  accountCode?: string | null;
  phone?: string | null;
  vatNumber?: string | null;
  address?: string | null;
  city?: string | null;
}

export interface PurchaseProductOption {
  id: string;
  code: string;
  name: string;
  nameAr: string | null;
  unit: string;
  costPrice: string | number;
  taxRate: string | number;
}

export interface PurchaseWarehouseOption {
  id: string;
  name: string;
  nameAr: string | null;
}

export interface PurchaseInvoiceItemInput {
  id?: string;
  productId: string | null;
  description: string;
  unit: string;
  quantity: string | number;
  unitCost: string | number;
  taxRate: string | number;
}

export interface EditablePurchaseInvoice {
  id: string;
  invoiceNumber: string;
  supplierId: string;
  warehouse: string | null;
  status: string;
  issueDate: string;
  paymentTerms?: number;
  dueDate: string;
  discountType?: string;
  discountValue?: string | number;
  discountAmount: string | number;
  shippingFee?: string | number;
  adjustmentLabel?: string | null;
  adjustmentAmount?: string | number;
  depositAmount?: string | number;
  referenceNo: string | null;
  notes: string | null;
  terms?: string | null;
  attachments?: PurchaseAttachment[] | null;
  items: PurchaseInvoiceItemInput[];
}

interface DraftItem {
  key: string;
  productId: string;
  description: string;
  unit: string;
  quantity: string;
  unitCost: string;
  taxRate: string;
  taxEdited?: boolean;
}

interface SavedInvoiceSummary {
  id: string;
  invoiceNumber: string;
  status: string;
  total: number;
  supplierName: string;
  journalEntryNumber?: string | null;
}

function newDraftItem(defaultTax: number): DraftItem {
  return {
    key: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    productId: "",
    description: "",
    unit: "Pcs",
    quantity: "1",
    unitCost: "0",
    taxRate: String(defaultTax),
    taxEdited: false,
  };
}

function calcDueDate(startDate: string, days: number) {
  const base = new Date(`${startDate}T00:00:00`);
  if (Number.isNaN(base.getTime())) return startDate;
  base.setDate(base.getDate() + Math.max(0, days));
  return base.toISOString().slice(0, 10);
}

export function PurchaseInvoiceForm({
  editingInvoice = null,
  onSaved,
  onCancel,
}: {
  editingInvoice?: EditablePurchaseInvoice | null;
  onSaved?: () => void | Promise<void>;
  onCancel?: () => void;
}) {
  const router = useRouter();
  const { t, locale } = useLanguage();
  const { workspace, taxLabel, loading: workspaceLoading } = useWorkspace();
  const isAr = locale === "ar";
  const currency = workspace.defaultCurrency || "SAR";
  const defaultTax = Number(workspace.defaultTaxRate ?? 15);

  const [suppliers, setSuppliers] = useState<PurchaseSupplierOption[]>([]);
  const [products, setProducts] = useState<PurchaseProductOption[]>([]);
  const [warehouses, setWarehouses] = useState<PurchaseWarehouseOption[]>([]);
  const [loadingData, setLoadingData] = useState(true);

  const today = new Date().toISOString().slice(0, 10);
  const [supplierId, setSupplierId] = useState(
    editingInvoice?.supplierId ?? ""
  );
  const [invoiceNumber, setInvoiceNumber] = useState(
    editingInvoice?.invoiceNumber ?? ""
  );
  const [status, setStatus] = useState(editingInvoice?.status ?? "RECEIVED");
  const [warehouse, setWarehouse] = useState(editingInvoice?.warehouse ?? "");
  const [issueDate, setIssueDate] = useState(
    editingInvoice ? editingInvoice.issueDate.slice(0, 10) : today
  );
  const [paymentTerms, setPaymentTerms] = useState(
    String(editingInvoice?.paymentTerms ?? 30)
  );
  const [dueDate, setDueDate] = useState(
    editingInvoice
      ? editingInvoice.dueDate.slice(0, 10)
      : calcDueDate(today, 30)
  );
  const [referenceNo, setReferenceNo] = useState(
    editingInvoice?.referenceNo ?? ""
  );

  const [discountType, setDiscountType] = useState<"FIXED" | "PERCENT">(
    editingInvoice?.discountType === "PERCENT" ? "PERCENT" : "FIXED"
  );
  const [discountValue, setDiscountValue] = useState(
    editingInvoice
      ? String(
          Number(
            editingInvoice.discountValue ?? editingInvoice.discountAmount ?? 0
          )
        )
      : "0"
  );
  const [shippingFee, setShippingFee] = useState(
    editingInvoice ? String(Number(editingInvoice.shippingFee ?? 0)) : "0"
  );
  const [adjustmentLabel, setAdjustmentLabel] = useState(
    editingInvoice?.adjustmentLabel ?? ""
  );
  const [adjustmentAmount, setAdjustmentAmount] = useState(
    editingInvoice
      ? String(Number(editingInvoice.adjustmentAmount ?? 0))
      : "0"
  );
  const [depositAmount, setDepositAmount] = useState(
    editingInvoice ? String(Number(editingInvoice.depositAmount ?? 0)) : "0"
  );
  const [notes, setNotes] = useState(editingInvoice?.notes ?? "");
  const [terms, setTerms] = useState(editingInvoice?.terms ?? "");
  const [attachments, setAttachments] = useState<PurchaseAttachment[]>(
    editingInvoice && Array.isArray(editingInvoice.attachments)
      ? editingInvoice.attachments
      : []
  );
  const [uploadingFile, setUploadingFile] = useState(false);
  const [isDraggingFile, setIsDraggingFile] = useState(false);
  const [attachmentError, setAttachmentError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [optionTab, setOptionTab] = useState<
    "NOTES" | "DISCOUNT" | "SHIPPING" | "DEPOSIT" | "ATTACHMENTS"
  >("NOTES");

  const [items, setItems] = useState<DraftItem[]>(
    editingInvoice && editingInvoice.items.length > 0
      ? editingInvoice.items.map((it, idx) => ({
          key: it.id || `${editingInvoice.id}-${idx}`,
          productId: it.productId ?? "",
          description: it.description,
          unit: it.unit || "Pcs",
          quantity: String(Number(it.quantity)),
          unitCost: String(Number(it.unitCost)),
          taxRate: String(Number(it.taxRate)),
          taxEdited: true,
        }))
      : [newDraftItem(defaultTax)]
  );

  useEffect(() => {
    if (!editingInvoice && !workspaceLoading) {
      setItems((prev) =>
        prev.map((r) =>
          r.taxEdited || r.productId ? r : { ...r, taxRate: String(defaultTax) }
        )
      );
    }
  }, [editingInvoice, workspaceLoading, defaultTax]);

  const [showSupplierModal, setShowSupplierModal] = useState(false);
  const [showProductModal, setShowProductModal] = useState(false);
  const [savingTarget, setSavingTarget] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [savedSummary, setSavedSummary] =
    useState<SavedInvoiceSummary | null>(null);

  const loadOptions = useCallback(async () => {
    setLoadingData(true);
    try {
      const res = await fetch("/api/purchases/invoices", { cache: "no-store" });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        const sups: PurchaseSupplierOption[] = Array.isArray(data.suppliers)
          ? data.suppliers
          : [];
        const prods: PurchaseProductOption[] = Array.isArray(data.products)
          ? data.products
          : [];
        const whs: PurchaseWarehouseOption[] = Array.isArray(data.warehouses)
          ? data.warehouses
          : [];
        setSuppliers(sups);
        setProducts(prods);
        setWarehouses(whs);
        if (!editingInvoice) {
          if (!warehouse) {
            setWarehouse(whs[0]?.name ?? "Primary Warehouse");
          }
        }
      }
    } finally {
      setLoadingData(false);
    }
  }, [editingInvoice, warehouse]);

  useEffect(() => {
    void loadOptions();
  }, [loadOptions]);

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
        setAttachments((prev) => [
          ...prev,
          data.attachment as PurchaseAttachment,
        ]);
      }
    } catch {
      setAttachmentError("Network error while uploading file.");
    } finally {
      setUploadingFile(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const totals = items.reduce(
    (acc, it) => {
      const base = (Number(it.quantity) || 0) * (Number(it.unitCost) || 0);
      const tax = (base * (Number(it.taxRate) || 0)) / 100;
      return { subtotal: acc.subtotal + base, tax: acc.tax + tax };
    },
    { subtotal: 0, tax: 0 }
  );
  const discountNum =
    discountType === "PERCENT"
      ? (totals.subtotal *
          Math.min(100, Math.max(0, Number(discountValue) || 0))) /
        100
      : Math.min(totals.subtotal, Math.max(0, Number(discountValue) || 0));
  const shippingNum = Math.max(0, Number(shippingFee) || 0);
  const adjustmentNum = Number(adjustmentAmount) || 0;
  const depositNum = Math.max(0, Number(depositAmount) || 0);
  const grandTotal = Math.max(
    0,
    totals.subtotal - discountNum + totals.tax + shippingNum + adjustmentNum
  );
  const balanceDue = Math.max(0, grandTotal - depositNum);

  const handleSubmit = async (targetStatus: string) => {
    setError(null);
    setSavedSummary(null);

    if (!supplierId) {
      setError(isAr ? "يرجى اختيار المورد." : "Please select a supplier.");
      return;
    }

    const validItems = items.filter((it) => it.description.trim() !== "");
    if (validItems.length === 0) {
      setError(
        isAr
          ? "أضف بنداً واحداً على الأقل بوصف وكمية أكبر من صفر."
          : "Add at least one line item with a description and quantity > 0."
      );
      return;
    }

    setSavingTarget(targetStatus);
    try {
      const url = editingInvoice
        ? `/api/purchases/invoices/${editingInvoice.id}`
        : "/api/purchases/invoices";
      const res = await fetch(url, {
        method: editingInvoice ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          invoiceNumber: invoiceNumber.trim() || null,
          supplierId,
          warehouse: warehouse || null,
          status: targetStatus,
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
          items: validItems.map((it) => ({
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

      if (onSaved) {
        await onSaved();
        return;
      }

      const sup = suppliers.find((s) => s.id === supplierId);
      setSavedSummary({
        id: data.invoice?.id ?? "",
        invoiceNumber: data.invoice?.invoiceNumber ?? "",
        status: data.invoice?.status ?? targetStatus,
        total: Number(data.invoice?.total ?? grandTotal),
        supplierName:
          (isAr && sup?.nameAr ? sup.nameAr : sup?.name) ?? "Supplier",
        journalEntryNumber: data.invoice?.journalEntry?.entryNumber ?? null,
      });

      // Reset for next entry
      setInvoiceNumber("");
      setReferenceNo("");
      setNotes("");
      setTerms("");
      setAttachments([]);
      setDiscountValue("0");
      setShippingFee("0");
      setAdjustmentLabel("");
      setAdjustmentAmount("0");
      setDepositAmount("0");
      setItems([newDraftItem(defaultTax)]);
    } catch {
      setError(
        isAr
          ? "حدث خطأ أثناء حفظ فاتورة المشتريات."
          : "Network error while saving purchase invoice."
      );
    } finally {
      setSavingTarget(null);
    }
  };

  return (
    <div className="space-y-6">
      {!editingInvoice && (
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              {isAr ? "إنشاء فاتورة مشتريات" : "Create Purchase Invoice"}
            </h1>
            <p className="mt-1 text-base text-slate-600">
              {isAr
                ? "تسجيل فاتورة مشتريات وتحديث المخزون وحساب الموردين والقيود اليومية."
                : "Record a purchase invoice with inventory, supplier ledger 2100x, and VAT posting."}
            </p>
          </div>

          <button
            type="button"
            onClick={() =>
              onCancel ? onCancel() : router.push("/purchases/invoices")
            }
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <ArrowLeft className="h-4 w-4 rtl:rotate-180" />
            <span>{t.common.back}</span>
          </button>
        </div>
      )}

      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      {savedSummary && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-emerald-950">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
              <div className="space-y-1 text-sm">
                <p className="font-bold">
                  {isAr
                    ? `تم إنشاء فاتورة المشتريات ${savedSummary.invoiceNumber} (${savedSummary.status})`
                    : `Purchase Invoice ${savedSummary.invoiceNumber} saved (${savedSummary.status})`}
                </p>
                <p className="text-xs text-emerald-900">
                  {savedSummary.supplierName} ·{" "}
                  <span className="font-mono font-semibold">
                    {formatCurrency(savedSummary.total, currency, locale)}
                  </span>
                  {savedSummary.journalEntryNumber && (
                    <span> · Journal: {savedSummary.journalEntryNumber}</span>
                  )}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Link
                href="/purchases/invoices"
                className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-300 bg-white px-3 py-1.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-100"
              >
                <Eye className="h-3.5 w-3.5" />
                <span>
                  {isAr ? "قائمة فواتير المشتريات" : "Purchase Invoices List"}
                </span>
              </Link>
              <Link
                href="/accounting/journal-entries"
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <BookOpen className="h-3.5 w-3.5" />
                <span>{isAr ? "القيود اليومية" : "Journal Entries"}</span>
              </Link>
              <button
                type="button"
                onClick={() => setSavedSummary(null)}
                className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>{isAr ? "فاتورة جديدة" : "New Purchase"}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Card 1: Supplier & Dates */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="lg:col-span-2">
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <label className="text-sm font-semibold text-slate-700">
                {isAr ? "المورد" : "Supplier"}{" "}
                <span className="text-rose-500">*</span>
              </label>
              <button
                type="button"
                onClick={() => setShowSupplierModal(true)}
                className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 hover:bg-emerald-100 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>{isAr ? "إضافة مورد" : "Add Supplier"}</span>
              </button>
            </div>
            <SearchableSelect
              required
              value={supplierId}
              disabled={loadingData}
              onChange={(nextId) => {
                setSupplierId(nextId);
                const sup = suppliers.find((s) => s.id === nextId);
                if (sup && typeof sup.paymentTerms === "number") {
                  setPaymentTerms(String(sup.paymentTerms));
                  setDueDate(calcDueDate(issueDate, sup.paymentTerms));
                }
              }}
              placeholder={
                isAr ? "-- اختر المورد --" : "Select a supplier..."
              }
              options={suppliers.map((s) => ({
                value: s.id,
                label: `${isAr && s.nameAr ? s.nameAr : s.name}${s.accountCode ? ` (${s.accountCode})` : ""}`,
                keywords: `${s.name} ${s.nameAr ?? ""} ${s.supplierCode} ${s.accountCode ?? ""} ${s.phone ?? ""} ${s.vatNumber ?? ""}`,
              }))}
              className="py-2 text-base"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-semibold text-slate-700">
              {isAr ? "تاريخ الإصدار" : "Issue Date"}
            </label>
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
            <label className="mb-1.5 block text-sm font-semibold text-slate-700">
              {isAr ? "تاريخ الاستحقاق" : "Due Date"}
            </label>
            <input
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">
              {isAr ? "رقم الفاتورة (تلقائي)" : "Invoice # (auto)"}
            </label>
            <input
              type="text"
              value={invoiceNumber}
              onChange={(e) => setInvoiceNumber(e.target.value)}
              placeholder="PI-0001"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">
              {isAr ? "رقم فاتورة المورد (مرجع)" : "Supplier Invoice # (Ref)"}
            </label>
            <input
              type="text"
              value={referenceNo}
              onChange={(e) => setReferenceNo(e.target.value)}
              placeholder={isAr ? "رقم فاتورة المورد" : "e.g. SUP-INV-1042"}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">
              {isAr ? "المستودع" : "Warehouse"}
            </label>
            <select
              value={warehouse}
              onChange={(e) => setWarehouse(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              {warehouses.map((w) => (
                <option key={w.id} value={w.name}>
                  {isAr && w.nameAr ? w.nameAr : w.name}
                </option>
              ))}
            </select>
          </div>

          <div className={editingInvoice ? "grid grid-cols-2 gap-2" : ""}>
            <div>
              <label className="mb-1.5 block text-sm font-medium text-slate-700">
                {isAr ? "شروط الدفع (أيام)" : "Terms (days)"}
              </label>
              <AmountInput
                value={paymentTerms}
                onChange={(e) => {
                  const val = e.target.value;
                  setPaymentTerms(val);
                  setDueDate(calcDueDate(issueDate, Number(val) || 0));
                }}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-end text-sm"
              />
            </div>
            {editingInvoice && (
              <div>
                <label className="mb-1.5 block text-sm font-medium text-slate-700">
                  {isAr ? "الحالة" : "Status"}
                </label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  <option value="DRAFT">Draft</option>
                  <option value="RECEIVED">Received</option>
                  <option value="PARTIAL">Partial</option>
                  <option value="PAID">Paid</option>
                  <option value="CANCELLED">Cancelled</option>
                </select>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Card 2: Line Items */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center rounded-lg bg-slate-900 px-3 py-1.5 text-sm font-semibold text-white">
            {isAr ? "بنود المشتريات" : "Line Items"}
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowProductModal(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-100 cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>
                {isAr ? "إضافة منتج / خدمة" : "Add Product / Service"}
              </span>
            </button>
            <button
              type="button"
              onClick={() =>
                setItems((prev) => [...prev, newDraftItem(defaultTax)])
              }
              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-100 cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>{isAr ? "إضافة بند" : "+ Add Line Item"}</span>
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[780px] border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <th className="pb-2.5 pe-3 text-start w-[26%]">
                  {isAr ? "المنتج / الخدمة" : "Product / Service"}
                </th>
                <th className="pb-2.5 pe-3 text-start w-[28%]">
                  {isAr ? "الوصف" : "Description"}
                </th>
                <th className="pb-2.5 px-2 text-end w-[11%]">
                  {isAr ? "الكمية" : "Qty"}
                </th>
                <th className="pb-2.5 px-2 text-end w-[13%]">
                  {isAr ? "التكلفة" : "Unit Cost"}
                </th>
                <th className="pb-2.5 px-2 text-end w-[14%]">
                  {isAr ? "الضريبة %" : `${taxLabel} %`}
                </th>
                <th className="pb-2.5 ps-2 text-end w-[11%]">
                  {isAr ? "الإجمالي" : "Total (Incl. VAT)"}
                </th>
                <th className="pb-2.5 w-8"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {items.map((it) => {
                const lineBase =
                  (Number(it.quantity) || 0) * (Number(it.unitCost) || 0);
                const lineTax = (lineBase * (Number(it.taxRate) || 0)) / 100;
                const lineTotal = lineBase + lineTax;
                return (
                  <tr key={it.key} className="align-top">
                    <td className="py-2.5 pe-3">
                      <SearchableSelect
                        value={it.productId}
                        onChange={(val) => {
                          const prod = products.find((p) => p.id === val);
                          setItems((prev) =>
                            prev.map((row) =>
                              row.key !== it.key
                                ? row
                                : prod
                                  ? {
                                      ...row,
                                      productId: prod.id,
                                      description:
                                        isAr && prod.nameAr
                                          ? prod.nameAr
                                          : prod.name,
                                      unit: prod.unit,
                                      unitCost: String(Number(prod.costPrice)),
                                      taxRate: String(Number(prod.taxRate)),
                                    }
                                  : { ...row, productId: "" }
                            )
                          );
                        }}
                        placeholder={
                          isAr ? "-- اختر منتج --" : "Select product..."
                        }
                        options={products.map((p) => ({
                          value: p.id,
                          label: `${p.code} — ${isAr && p.nameAr ? p.nameAr : p.name}`,
                          keywords: `${p.code} ${p.name} ${p.nameAr ?? ""}`,
                        }))}
                        className="py-1.5 text-xs"
                      />
                    </td>
                    <td className="py-2.5 pe-3">
                      <input
                        type="text"
                        value={it.description}
                        onChange={(e) =>
                          setItems((prev) =>
                            prev.map((r) =>
                              r.key === it.key
                                ? { ...r, description: e.target.value }
                                : r
                            )
                          )
                        }
                        placeholder={
                          isAr
                            ? "وصف المنتج أو الخدمة..."
                            : "Product or service description..."
                        }
                        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                      />
                    </td>
                    <td className="py-2.5 px-2">
                      <AmountInput
                        value={it.quantity}
                        onChange={(e) =>
                          setItems((prev) =>
                            prev.map((r) =>
                              r.key === it.key
                                ? { ...r, quantity: e.target.value }
                                : r
                            )
                          )
                        }
                        className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-end font-mono text-sm"
                      />
                    </td>
                    <td className="py-2.5 px-2">
                      <AmountInput
                        value={it.unitCost}
                        onChange={(e) =>
                          setItems((prev) =>
                            prev.map((r) =>
                              r.key === it.key
                                ? { ...r, unitCost: e.target.value }
                                : r
                            )
                          )
                        }
                        className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-end font-mono text-sm"
                      />
                    </td>
                    <td className="py-2.5 px-2">
                      <TaxRateSelector
                        compact
                        value={it.taxRate}
                        onChange={(val) =>
                          setItems((prev) =>
                            prev.map((r) =>
                              r.key === it.key
                                ? { ...r, taxRate: val, taxEdited: true }
                                : r
                            )
                          )
                        }
                      />
                    </td>
                    <td className="py-2.5 ps-2 text-end font-mono text-sm font-semibold text-slate-900">
                      <div className="pt-2">
                        {formatCurrency(lineTotal, currency, locale)}
                      </div>
                    </td>
                    <td className="py-2.5 ps-2 text-end">
                      <button
                        type="button"
                        onClick={() =>
                          setItems((prev) =>
                            prev.length > 1
                              ? prev.filter((r) => r.key !== it.key)
                              : [newDraftItem(defaultTax)]
                          )
                        }
                        className="mt-1.5 rounded p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Bottom 2-Column Section Matching Sales Invoice */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Purchase Options / Notes / Attachments Card */}
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs lg:col-span-7">
          <div className="flex flex-wrap border-b border-slate-200 bg-slate-50">
            {(
              [
                ["NOTES", isAr ? "الملاحظات والشروط" : "Notes & Terms"],
                ["DISCOUNT", isAr ? "الخصم والتسوية" : "Discount & Adjustment"],
                ["SHIPPING", isAr ? "الشحن" : "Shipping"],
                ["DEPOSIT", isAr ? "الدفعة المقدمة" : "Deposit"],
                [
                  "ATTACHMENTS",
                  isAr
                    ? `المرفقات (${attachments.length})`
                    : `Attach Documents (${attachments.length})`,
                ],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setOptionTab(key)}
                className={`px-4 py-3 text-xs font-semibold transition cursor-pointer ${
                  optionTab === key
                    ? "border-b-2 border-emerald-600 bg-white text-emerald-700"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="p-5">
            {optionTab === "NOTES" && (
              <div className="space-y-4">
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-slate-700">
                    {isAr ? "ملاحظات" : "Supplier / Internal Notes"}
                  </label>
                  <textarea
                    rows={3}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-slate-700">
                    {isAr ? "الشروط والأحكام" : "Terms & Conditions"}
                  </label>
                  <textarea
                    rows={2}
                    value={terms}
                    onChange={(e) => setTerms(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>
            )}

            {optionTab === "DISCOUNT" && (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                    {isAr ? "نوع الخصم" : "Discount Type"}
                  </label>
                  <select
                    value={discountType}
                    onChange={(e) =>
                      setDiscountType(e.target.value as "FIXED" | "PERCENT")
                    }
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                  >
                    <option value="FIXED">
                      {isAr ? `مبلغ ثابت (${currency})` : `Fixed (${currency})`}
                    </option>
                    <option value="PERCENT">
                      {isAr ? "نسبة مئوية (%)" : "Percent (%)"}
                    </option>
                  </select>
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                    {isAr ? "قيمة الخصم" : "Discount Value"}
                  </label>
                  <AmountInput
                    value={discountValue}
                    onChange={(e) => setDiscountValue(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-end text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                    {isAr ? "وصف التسوية" : "Adjustment Label"}
                  </label>
                  <input
                    type="text"
                    value={adjustmentLabel}
                    onChange={(e) => setAdjustmentLabel(e.target.value)}
                    placeholder={isAr ? "مثل: رسوم إضافية" : "e.g. Rounding / Fee"}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                    {isAr ? "مبلغ التسوية (+/-)" : "Adjustment (+/-)"}
                  </label>
                  <AmountInput
                    allowNegative
                    value={adjustmentAmount}
                    onChange={(e) => setAdjustmentAmount(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-end text-sm"
                  />
                </div>
              </div>
            )}

            {optionTab === "SHIPPING" && (
              <div className="max-w-xs">
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                  {isAr
                    ? `رسوم الشحن (${currency})`
                    : `Shipping Fee (${currency})`}
                </label>
                <AmountInput
                  value={shippingFee}
                  onChange={(e) => setShippingFee(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-end text-sm"
                />
              </div>
            )}

            {optionTab === "DEPOSIT" && (
              <div className="max-w-xs">
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                  {isAr
                    ? `الدفعة المقدمة (${currency})`
                    : `Deposit / Advance (${currency})`}
                </label>
                <AmountInput
                  value={depositAmount}
                  onChange={(e) => setDepositAmount(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-end text-sm"
                />
              </div>
            )}

            {optionTab === "ATTACHMENTS" && (
              <div>
                <input
                  ref={fileInputRef}
                  type="file"
                  className="hidden"
                  onChange={(e) =>
                    void handleUploadAttachment(e.target.files?.[0])
                  }
                />
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() =>
                    !uploadingFile && fileInputRef.current?.click()
                  }
                  onDragOver={(e) => {
                    e.preventDefault();
                    setIsDraggingFile(true);
                  }}
                  onDragLeave={() => setIsDraggingFile(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setIsDraggingFile(false);
                    void handleUploadAttachment(e.dataTransfer.files?.[0]);
                  }}
                  className={`flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed px-4 py-6 text-center transition ${
                    isDraggingFile
                      ? "border-emerald-500 bg-emerald-50/70"
                      : "border-slate-300 bg-slate-50/50 hover:border-emerald-400"
                  }`}
                >
                  {uploadingFile ? (
                    <div className="flex items-center gap-2 text-xs text-emerald-700">
                      <Loader2 className="h-4 w-4 animate-spin" />
                      {isAr ? "جاري رفع الملف..." : "Uploading..."}
                    </div>
                  ) : (
                    <>
                      <CloudUpload className="mb-1.5 h-6 w-6 text-slate-500" />
                      <p className="text-xs text-slate-700">
                        {isAr ? "أفلت المستند هنا أو " : "Drop file here or "}
                        <span className="font-semibold text-emerald-600 underline">
                          {isAr
                            ? "اختر من جهازك"
                            : "select from your computer"}
                        </span>
                      </p>
                    </>
                  )}
                </div>
                {attachmentError && (
                  <p className="mt-1.5 text-xs text-rose-600">
                    {attachmentError}
                  </p>
                )}
                {attachments.length > 0 && (
                  <div className="mt-3 space-y-1.5">
                    {attachments.map((att, idx) => (
                      <div
                        key={`${att.url}-${idx}`}
                        className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs"
                      >
                        <a
                          href={att.url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex min-w-0 items-center gap-1.5 font-medium text-blue-700 hover:underline"
                        >
                          <Paperclip className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                          <span className="truncate">{att.name}</span>
                          <ExternalLink className="h-3 w-3 shrink-0" />
                        </a>
                        <button
                          type="button"
                          onClick={() =>
                            setAttachments((prev) =>
                              prev.filter((_, i) => i !== idx)
                            )
                          }
                          className="rounded p-1 text-rose-500 hover:bg-rose-50"
                        >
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

        {/* Right: Summary & Actions Card Matching Sales Invoice */}
        <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6 lg:col-span-5">
          <div className="space-y-2.5 text-sm">
            <div className="flex items-center justify-between text-slate-700">
              <span>{isAr ? "المجموع الفرعي" : "Subtotal (Excl. VAT)"}</span>
              <span className="font-mono font-semibold">
                {formatCurrency(totals.subtotal, currency, locale)}
              </span>
            </div>
            {discountNum > 0 && (
              <div className="flex items-center justify-between text-rose-600">
                <span>{isAr ? "الخصم" : "Discount"}</span>
                <span className="font-mono font-semibold">
                  -{formatCurrency(discountNum, currency, locale)}
                </span>
              </div>
            )}
            <div className="flex items-center justify-between text-slate-700">
              <span>{isAr ? "إجمالي الضريبة" : "VAT Total"}</span>
              <span className="font-mono font-semibold">
                {formatCurrency(totals.tax, currency, locale)}
              </span>
            </div>
            {shippingNum > 0 && (
              <div className="flex items-center justify-between text-slate-700">
                <span>{isAr ? "الشحن" : "Shipping"}</span>
                <span className="font-mono font-semibold">
                  {formatCurrency(shippingNum, currency, locale)}
                </span>
              </div>
            )}
            {adjustmentNum !== 0 && (
              <div className="flex items-center justify-between text-slate-700">
                <span>
                  {adjustmentLabel || (isAr ? "تسوية" : "Adjustment")}
                </span>
                <span className="font-mono font-semibold">
                  {formatCurrency(adjustmentNum, currency, locale)}
                </span>
              </div>
            )}
            <div className="flex items-center justify-between border-t border-slate-200 pt-3 text-base font-bold text-slate-900">
              <span>{isAr ? "الإجمالي الكلي" : "Grand Total"}</span>
              <span className="font-mono text-lg text-emerald-700">
                {formatCurrency(grandTotal, currency, locale)}
              </span>
            </div>
            {depositNum > 0 && (
              <>
                <div className="flex items-center justify-between text-emerald-700">
                  <span>{isAr ? "الدفعة المقدمة" : "Deposit"}</span>
                  <span className="font-mono font-semibold">
                    -{formatCurrency(depositNum, currency, locale)}
                  </span>
                </div>
                <div className="flex items-center justify-between font-bold text-[#2b58c8]">
                  <span>{isAr ? "الرصيد المستحق" : "Balance Due"}</span>
                  <span className="font-mono">
                    {formatCurrency(balanceDue, currency, locale)}
                  </span>
                </div>
              </>
            )}
          </div>

          <div className="mt-6 space-y-2 border-t border-slate-100 pt-4">
            <p className="text-[11px] text-slate-500">
              {isAr
                ? "الاستلام يُرحّل تلقائياً إلى القيود اليومية وحساب الموردين 2100x؛ المسودة لا تُرحّل."
                : "Receiving auto-posts to Journal Entries & Supplier 2100x ledger; Draft remains unposted."}
            </p>
            {editingInvoice ? (
              <div className="flex justify-end gap-2 pt-1">
                {onCancel && (
                  <button
                    type="button"
                    onClick={onCancel}
                    className="rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    {t.common.cancel}
                  </button>
                )}
                <button
                  type="button"
                  disabled={savingTarget !== null}
                  onClick={() => void handleSubmit(status)}
                  className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60 cursor-pointer"
                >
                  {savingTarget && (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  )}
                  <Save className="h-4 w-4" />
                  <span>{t.common.save}</span>
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <button
                  type="button"
                  disabled={savingTarget !== null}
                  onClick={() => void handleSubmit("DRAFT")}
                  className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-60 cursor-pointer"
                >
                  {savingTarget === "DRAFT" && (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  )}
                  <Save className="h-4 w-4" />
                  <span>{isAr ? "حفظ كمسودة" : "Save as Draft"}</span>
                </button>
                <button
                  type="button"
                  disabled={savingTarget !== null}
                  onClick={() => void handleSubmit("RECEIVED")}
                  className="inline-flex items-center justify-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60 cursor-pointer"
                >
                  {savingTarget === "RECEIVED" && (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  )}
                  <CheckCircle2 className="h-4 w-4" />
                  <span>
                    {isAr ? "استلام وترحيل" : "Receive & Post"}
                  </span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Linked Modals: Add Supplier (2100x) & Add Product/Service */}
      <SupplierFormModal
        open={showSupplierModal}
        onClose={() => setShowSupplierModal(false)}
        onSaved={(created) => {
          setSuppliers((prev) => [...prev, created]);
          setSupplierId(created.id);
          const effectiveTerms =
            typeof created.paymentTerms === "number"
              ? created.paymentTerms
              : 30;
          setPaymentTerms(String(effectiveTerms));
          setDueDate(calcDueDate(issueDate, effectiveTerms));
        }}
      />

      <ProductFormModal
        open={showProductModal}
        onClose={() => setShowProductModal(false)}
        onSaved={(created) => {
          const nextOption: PurchaseProductOption = {
            id: created.id,
            code: created.code,
            name: created.name,
            nameAr: created.nameAr,
            unit: created.unit,
            costPrice: created.costPrice,
            taxRate: created.taxRate,
          };
          setProducts((prev) => [...prev, nextOption]);
          const desc = isAr && created.nameAr ? created.nameAr : created.name;
          setItems((prev) => {
            const emptyIdx = prev.findIndex(
              (r) => !r.productId && r.description.trim() === ""
            );
            if (emptyIdx !== -1) {
              return prev.map((r, idx) =>
                idx === emptyIdx
                  ? {
                      ...r,
                      productId: created.id,
                      description: desc,
                      unit: created.unit || "Pcs",
                      unitCost: String(Number(created.costPrice)),
                      taxRate: String(Number(created.taxRate)),
                    }
                  : r
              );
            }
            return [
              ...prev,
              {
                ...newDraftItem(defaultTax),
                productId: created.id,
                description: desc,
                unit: created.unit || "Pcs",
                unitCost: String(Number(created.costPrice)),
                taxRate: String(Number(created.taxRate)),
              },
            ];
          });
        }}
      />
    </div>
  );
}
