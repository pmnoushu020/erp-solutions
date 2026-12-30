"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  Plus,
  Pencil,
  Trash2,
  X,
  Loader2,
  CheckCircle2,
  AlertCircle,
  Paperclip,
  UserPlus,
  FileText,
} from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";
import { useWorkspace } from "@/components/WorkspaceProvider";
import { formatCurrency } from "@/lib/format";
import { AmountInput } from "@/components/AmountInput";
import { SearchableSelect } from "@/components/SearchableSelect";
import { useQuickNewVoucher } from "@/hooks/useQuickNewVoucher";

interface AccountOption {
  id: string;
  name: string;
  nameAr: string | null;
  type: string;
}

interface SupplierOption {
  id: string;
  supplierCode: string;
  name: string;
  nameAr: string | null;
  vatNumber: string | null;
  phone: string | null;
  email: string | null;
}

interface CostCenterOption {
  id: string;
  code: string;
  name: string;
  nameAr: string | null;
}

interface CategoryOption {
  id: string;
  name: string;
  nameAr?: string;
}

interface TaxCodeOption {
  id: string;
  name: string;
  nameAr: string | null;
  rate: string | number;
  taxCategory: string;
}

interface AttachmentItem {
  name: string;
  size: number;
  type: string;
  dataUrl: string;
}

interface ExpenseRecord {
  id: string;
  expenseNumber: string;
  treasuryAccountId: string | null;
  treasuryAccount: AccountOption | null;
  supplierId: string | null;
  supplier: SupplierOption | null;
  costCenterId: string | null;
  costCenter: CostCenterOption | null;
  category: string | null;
  vendor: string | null;
  description: string;
  amount: string | number;
  taxType: string;
  taxCode: string | null;
  taxRate: string | number;
  taxAmount: string | number;
  total: string | number;
  currency: string;
  expenseDate: string;
  paymentMethod: string;
  status: string;
  referenceNo: string | null;
  notes: string | null;
  attachments: AttachmentItem[] | null;
}

const STATUS_BADGES: Record<string, string> = {
  PAID: "bg-emerald-100 text-emerald-800",
  PENDING: "bg-amber-100 text-amber-800",
  DRAFT: "bg-slate-100 text-slate-700",
  CANCELLED: "bg-rose-100 text-rose-700",
};

const TAX_TYPE_OPTIONS = [
  { value: "EXCLUSIVE", en: "Exclusive (Tax Added)", ar: "غير شامل الضريبة (تُضاف الضريبة)" },
  { value: "INCLUSIVE", en: "Inclusive (Tax Included)", ar: "شامل الضريبة" },
  { value: "ZERO_RATED", en: "Zero Rated (0%)", ar: "خاضع بنسبة صفرية (0%)" },
  { value: "EXEMPT", en: "Tax Exempt", ar: "معفى من الضريبة" },
  { value: "NO_TAX", en: "No Tax", ar: "بدون ضريبة" },
];

const MAX_UPLOAD_BYTES = 2 * 1024 * 1024;

export default function ExpensesPage() {
  const { t, locale } = useLanguage();
  const { workspace, activeCurrencies, arabicEnabled, taxLabel, activeTaxSlabs } = useWorkspace();
  const isAr = locale === "ar";
  const defaultCurrency = workspace.defaultCurrency || "SAR";
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [expenses, setExpenses] = useState<ExpenseRecord[]>([]);
  const [accounts, setAccounts] = useState<AccountOption[]>([]);
  const [suppliers, setSuppliers] = useState<SupplierOption[]>([]);
  const [costCenters, setCostCenters] = useState<CostCenterOption[]>([]);
  const [taxCodes, setTaxCodes] = useState<TaxCodeOption[]>([]);
  const [categories, setCategories] = useState<CategoryOption[]>([]);
  const [defaultTaxRate, setDefaultTaxRate] = useState<number>(15);
  const [nextExpenseNumber, setNextExpenseNumber] = useState<string>("EXP-0001");

  const [keyword, setKeyword] = useState("");
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [expenseNumber, setExpenseNumber] = useState("");
  const [treasuryAccountId, setTreasuryAccountId] = useState("");
  const [supplierId, setSupplierId] = useState("");
  const [costCenterId, setCostCenterId] = useState("");
  const [category, setCategory] = useState("");
  const [vendor, setVendor] = useState("");
  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState("0");
  const [currency, setCurrency] = useState(defaultCurrency);
  const [taxType, setTaxType] = useState("EXCLUSIVE");
  const [taxCode, setTaxCode] = useState("VAT_15");
  const [taxRate, setTaxRate] = useState("15");
  const [expenseDate, setExpenseDate] = useState(new Date().toISOString().slice(0, 10));
  const [paymentMethod, setPaymentMethod] = useState("BANK_TRANSFER");
  const [status, setStatus] = useState("PAID");
  const [referenceNo, setReferenceNo] = useState("");
  const [notes, setNotes] = useState("");
  const [attachments, setAttachments] = useState<AttachmentItem[]>([]);
  const [saving, setSaving] = useState(false);

  // Quick Add New Vendor / Supplier inline panel
  const [showQuickSupplier, setShowQuickSupplier] = useState(false);
  const [newSupName, setNewSupName] = useState("");
  const [newSupNameAr, setNewSupNameAr] = useState("");
  const [newSupType, setNewSupType] = useState<"BUSINESS" | "INDIVIDUAL">("BUSINESS");
  const [newSupPhone, setNewSupPhone] = useState("");
  const [newSupEmail, setNewSupEmail] = useState("");
  const [newSupVat, setNewSupVat] = useState("");
  const [newSupCr, setNewSupCr] = useState("");
  const [savingSupplier, setSavingSupplier] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/finance/expenses", { cache: "no-store" });
      const data = await res.json();
      setExpenses(Array.isArray(data.expenses) ? data.expenses : []);
      setAccounts(Array.isArray(data.accounts) ? data.accounts : []);
      setSuppliers(Array.isArray(data.suppliers) ? data.suppliers : []);
      setCostCenters(Array.isArray(data.costCenters) ? data.costCenters : []);
      setTaxCodes(Array.isArray(data.taxCodes) ? data.taxCodes : []);
      setCategories(Array.isArray(data.categories) ? data.categories : []);
      if (data.nextExpenseNumber) setNextExpenseNumber(data.nextExpenseNumber);
      if (data.settings?.defaultTaxRate !== undefined) {
        setDefaultTaxRate(Number(data.settings.defaultTaxRate));
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const filtered = useMemo(() => {
    const q = keyword.trim().toLowerCase();
    if (!q) return expenses;
    return expenses.filter(
      (e) =>
        e.expenseNumber.toLowerCase().includes(q) ||
        e.description.toLowerCase().includes(q) ||
        (e.vendor?.toLowerCase().includes(q) ?? false) ||
        (e.supplier?.name.toLowerCase().includes(q) ?? false) ||
        (e.category?.toLowerCase().includes(q) ?? false)
    );
  }, [expenses, keyword]);

  const totalAmount = filtered.reduce((sum, e) => sum + Number(e.total), 0);

  const liveCalc = useMemo(() => {
    const amt = Math.max(0, Number(amount) || 0);
    const rate = Math.max(0, Math.min(100, Number(taxRate) || 0));
    if (taxType === "NO_TAX" || taxType === "EXEMPT" || taxType === "ZERO_RATED") {
      return { net: amt, tax: 0, total: amt };
    }
    if (taxType === "INCLUSIVE") {
      const net = rate > 0 ? amt / (1 + rate / 100) : amt;
      return { net, tax: amt - net, total: amt };
    }
    const tax = (amt * rate) / 100;
    return { net: amt, tax, total: amt + tax };
  }, [amount, taxRate, taxType]);

  const openAdd = () => {
    setEditingId(null);
    setExpenseNumber(nextExpenseNumber);
    setTreasuryAccountId(accounts[0]?.id ?? "");
    setSupplierId("");
    setCostCenterId("");
    setCategory(categories[0]?.name ?? "");
    setVendor("");
    setDescription("");
    setAmount("0");
    setCurrency(defaultCurrency);
    setTaxType("EXCLUSIVE");
    const matchedSlab = taxCodes.find((tc) => Math.abs(Number(tc.rate) - defaultTaxRate) < 0.001);
    setTaxCode(matchedSlab ? matchedSlab.id : `RATE_${defaultTaxRate}`);
    setTaxRate(String(defaultTaxRate));
    setExpenseDate(new Date().toISOString().slice(0, 10));
    setPaymentMethod("BANK_TRANSFER");
    setStatus("PAID");
    setReferenceNo("");
    setNotes("");
    setAttachments([]);
    setShowQuickSupplier(false);
    setError(null);
    setShowModal(true);
  };

  useQuickNewVoucher(!loading, "/finance/expenses", openAdd);

  const openEdit = (e: ExpenseRecord) => {
    setEditingId(e.id);
    setExpenseNumber(e.expenseNumber);
    setTreasuryAccountId(e.treasuryAccountId ?? "");
    setSupplierId(e.supplierId ?? "");
    setCostCenterId(e.costCenterId ?? "");
    setCategory(e.category ?? "");
    setVendor(e.vendor ?? "");
    setDescription(e.description);
    setAmount(String(Number(e.amount)));
    setCurrency(e.currency || defaultCurrency);
    setTaxType(e.taxType || "EXCLUSIVE");
    setTaxCode(e.taxCode || (Number(e.taxRate) === 15 ? "VAT_15" : "CUSTOM"));
    setTaxRate(String(Number(e.taxRate)));
    setExpenseDate(e.expenseDate.slice(0, 10));
    setPaymentMethod(e.paymentMethod);
    setStatus(e.status);
    setReferenceNo(e.referenceNo ?? "");
    setNotes(e.notes ?? "");
    setAttachments(Array.isArray(e.attachments) ? e.attachments : []);
    setShowQuickSupplier(false);
    setError(null);
    setShowModal(true);
  };

  const handleTaxPresetChange = (preset: string) => {
    setTaxCode(preset);
    if (preset === "ZERO") {
      setTaxRate("0");
      return;
    }
    if (preset === "CUSTOM") {
      return;
    }
    if (preset.startsWith("RATE_")) {
      const rateVal = preset.slice(5);
      setTaxRate(rateVal);
      if (Number(rateVal) > 0 && (taxType === "NO_TAX" || taxType === "EXEMPT" || taxType === "ZERO_RATED")) {
        setTaxType("EXCLUSIVE");
      }
      return;
    }
    const found = taxCodes.find((tc) => tc.id === preset);
    if (found) {
      const rateNum = Number(found.rate);
      setTaxRate(String(rateNum));
      if (rateNum > 0 && (taxType === "NO_TAX" || taxType === "EXEMPT" || taxType === "ZERO_RATED")) {
        setTaxType("EXCLUSIVE");
      }
    }
  };

  const handleTaxTypeChange = (nextType: string) => {
    setTaxType(nextType);
    if (nextType === "NO_TAX" || nextType === "EXEMPT" || nextType === "ZERO_RATED") {
      setTaxRate("0");
    } else if (Number(taxRate) === 0 && taxCode !== "ZERO") {
      setTaxRate(String(defaultTaxRate));
    }
  };

  const handleFilesSelected = (files: FileList | null) => {
    if (!files) return;
    Array.from(files).forEach((file) => {
      if (file.size > MAX_UPLOAD_BYTES) {
        setError(
          isAr
            ? `الملف "${file.name}" يتجاوز الحد الأقصى 2 ميجابايت.`
            : `File "${file.name}" exceeds the 2 MB limit.`
        );
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        setAttachments((prev) => [
          ...prev,
          {
            name: file.name,
            size: file.size,
            type: file.type,
            dataUrl: typeof reader.result === "string" ? reader.result : "",
          },
        ]);
      };
      reader.readAsDataURL(file);
    });
  };

  const handleQuickCreateSupplier = async () => {
    if (!newSupName.trim()) {
      setError(isAr ? "اسم المورد مطلوب." : "Supplier name is required.");
      return;
    }
    setSavingSupplier(true);
    setError(null);
    try {
      const res = await fetch("/api/purchases/suppliers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newSupName.trim(),
          nameAr: newSupNameAr.trim() || null,
          type: newSupType,
          phone: newSupPhone.trim() || null,
          email: newSupEmail.trim() || null,
          vatNumber: newSupVat.trim() || null,
          crNumber: newSupCr.trim() || null,
          currency,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Failed to register supplier.");
        return;
      }
      const created: SupplierOption = json.supplier;
      setSuppliers((prev) =>
        [...prev, created].sort((a, b) => a.name.localeCompare(b.name))
      );
      setSupplierId(created.id);
      setVendor(created.name);
      setShowQuickSupplier(false);
      setNewSupName("");
      setNewSupNameAr("");
      setNewSupPhone("");
      setNewSupEmail("");
      setNewSupVat("");
      setNewSupCr("");
    } finally {
      setSavingSupplier(false);
    }
  };

  const handleSave = async (ev: React.FormEvent) => {
    ev.preventDefault();
    if (!description.trim()) {
      setError(isAr ? "الوصف مطلوب." : "Description is required.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const url = editingId
        ? `/api/finance/expenses/${editingId}`
        : "/api/finance/expenses";
      const res = await fetch(url, {
        method: editingId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          expenseNumber: expenseNumber.trim() || null,
          treasuryAccountId: treasuryAccountId || null,
          supplierId: supplierId || null,
          costCenterId: costCenterId || null,
          category: category.trim() || null,
          vendor: vendor.trim() || null,
          description: description.trim(),
          amount: Number(amount) || 0,
          currency,
          taxType,
          taxCode: taxCode || null,
          taxRate: Number(taxRate) || 0,
          expenseDate,
          paymentMethod,
          status,
          referenceNo: referenceNo.trim() || null,
          notes: notes.trim() || null,
          attachments,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to save expense.");
        return;
      }
      setShowModal(false);
      await loadData();
      setNotice(
        editingId
          ? isAr
            ? "تم تحديث المصروف."
            : "Expense updated."
          : isAr
            ? "تم تسجيل المصروف."
            : "Expense recorded."
      );
      setTimeout(() => setNotice(null), 3000);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (
      !window.confirm(isAr ? "هل تريد حذف هذا المصروف؟" : "Delete this expense?")
    )
      return;
    await fetch(`/api/finance/expenses/${id}`, { method: "DELETE" });
    await loadData();
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">
            {isAr ? "المصروفات" : "Expenses"}
          </h1>
          <p className="text-xs text-slate-500">
            {filtered.length} {isAr ? "سجل" : "record(s)"} •{" "}
            {isAr ? "الإجمالي:" : "Total:"}{" "}
            <span className="font-semibold text-rose-600">
              {formatCurrency(totalAmount, defaultCurrency, locale)}
            </span>
          </p>
        </div>
        <button
          type="button"
          onClick={openAdd}
          className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white shadow-xs hover:bg-emerald-700"
        >
          <Plus className="h-4 w-4" strokeWidth={2.5} />
          <span>{isAr ? "إضافة مصروف" : "Add Expense"}</span>
        </button>
      </div>

      {notice && (
        <div className="inline-flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm font-medium text-emerald-800">
          <CheckCircle2 className="h-4 w-4" />
          {notice}
        </div>
      )}

      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
        <input
          type="text"
          value={keyword}
          onChange={(e) => setKeyword(e.target.value)}
          placeholder={
            isAr
              ? "ابحث بالرقم أو الوصف أو المورد أو التصنيف..."
              : "Search by #, description, vendor, or category..."
          }
          className="w-full max-w-md rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
        />
      </div>

      {loading ? (
        <div className="flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white p-12 text-sm text-slate-500">
          <Loader2 className="h-4 w-4 animate-spin" />
          {t.common.loading}
        </div>
      ) : filtered.length === 0 ? (
        <div className="flex items-center gap-2.5 rounded-xl border border-amber-300 bg-amber-50 px-5 py-4 text-sm text-amber-900">
          <AlertCircle className="h-5 w-5 shrink-0 text-amber-600" />
          <p>
            {isAr ? "لا توجد مصروفات مسجلة، " : "No expenses found, "}
            <button type="button" onClick={openAdd} className="font-semibold underline">
              {isAr ? "اضغط هنا للإضافة" : "click here to add"}
            </button>
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-xs">
          <table className="w-full min-w-[880px] border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-600">
                <th className="px-4 py-3 text-start">{isAr ? "الرقم" : "Code"}</th>
                <th className="px-4 py-3 text-start">{isAr ? "الوصف" : "Description"}</th>
                <th className="px-4 py-3 text-start">{isAr ? "المورد / التصنيف" : "Vendor & Category"}</th>
                <th className="px-4 py-3 text-start">{isAr ? "الحساب / الخزينة" : "Account"}</th>
                <th className="px-4 py-3 text-start">{isAr ? "التاريخ" : "Date"}</th>
                <th className="px-4 py-3 text-end">{isAr ? "الضريبة" : "Tax"}</th>
                <th className="px-4 py-3 text-end">{isAr ? "الإجمالي" : "Total"}</th>
                <th className="px-4 py-3 text-center">{isAr ? "الحالة" : "Status"}</th>
                <th className="px-4 py-3 text-end">{t.common.actions}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((ex) => {
                const curr = ex.currency || defaultCurrency;
                const attCount = Array.isArray(ex.attachments) ? ex.attachments.length : 0;
                return (
                  <tr key={ex.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-mono text-xs font-bold text-slate-900">
                      {ex.expenseNumber}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1.5 font-semibold text-slate-900">
                        <span>{ex.description}</span>
                        {attCount > 0 && (
                          <span
                            title={`${attCount} attachment(s)`}
                            className="inline-flex items-center gap-0.5 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600"
                          >
                            <Paperclip className="h-3 w-3" />
                            {attCount}
                          </span>
                        )}
                      </div>
                      {ex.costCenter && (
                        <div className="text-[11px] text-slate-500">
                          {ex.costCenter.code} — {isAr && ex.costCenter.nameAr ? ex.costCenter.nameAr : ex.costCenter.name}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      <div className="font-medium text-slate-800">
                        {ex.supplier
                          ? `${ex.supplier.supplierCode} · ${
                              isAr && ex.supplier.nameAr ? ex.supplier.nameAr : ex.supplier.name
                            }`
                          : ex.vendor || "—"}
                      </div>
                      <div className="text-[11px] text-slate-500">{ex.category || "—"}</div>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-700">
                      {ex.treasuryAccount
                        ? isAr && ex.treasuryAccount.nameAr
                          ? ex.treasuryAccount.nameAr
                          : ex.treasuryAccount.name
                        : "—"}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      {ex.expenseDate.slice(0, 10)}
                    </td>
                    <td className="px-4 py-3 text-end text-xs text-slate-600">
                      <div>{formatCurrency(ex.taxAmount, curr, locale)}</div>
                      <div className="text-[10px] text-slate-400">
                        {ex.taxType} · {Number(ex.taxRate)}%
                      </div>
                    </td>
                    <td className="px-4 py-3 text-end font-bold text-rose-600">
                      {formatCurrency(ex.total, curr, locale)}
                    </td>
                    <td className="px-4 py-3 text-center">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                          STATUS_BADGES[ex.status] ?? "bg-slate-100 text-slate-700"
                        }`}
                      >
                        {ex.status}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEdit(ex)}
                          className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDelete(ex.id)}
                          className="rounded-lg border border-rose-200 bg-rose-50 p-1.5 text-rose-600 hover:bg-rose-100"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <form
            onSubmit={handleSave}
            className="max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-lg font-bold text-slate-900">
                {editingId
                  ? isAr
                    ? "تعديل مصروف"
                    : "Edit Expense"
                  : isAr
                    ? "إضافة مصروف"
                    : "Add Expense"}
              </h3>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {error && (
              <div className="mt-3 rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-700">
                {error}
              </div>
            )}

            <div className="mt-4 space-y-4">
              {/* Row 1: Code, Date, Category, Status */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    {isAr ? "رقم المصروف" : "Expense Code"}
                  </label>
                  <input
                    type="text"
                    value={expenseNumber}
                    onChange={(e) => setExpenseNumber(e.target.value)}
                    placeholder="EXP-0001"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    {isAr ? "التاريخ" : "Date"}
                  </label>
                  <input
                    type="date"
                    value={expenseDate}
                    onChange={(e) => setExpenseDate(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <div className="mb-1 flex items-center justify-between">
                    <label className="block text-xs font-semibold text-slate-700">
                      {isAr ? "التصنيف" : "Category"}
                    </label>
                    <Link
                      href="/finance/settings/expenses-categories"
                      className="text-[10px] font-semibold text-blue-600 hover:underline"
                    >
                      {isAr ? "إدارة" : "Manage"}
                    </Link>
                  </div>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                  >
                    <option value="">{isAr ? "اختر التصنيف..." : "Select category..."}</option>
                    {categories.map((c) => (
                      <option key={c.id} value={c.name}>
                        {isAr && c.nameAr ? c.nameAr : c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    {isAr ? "الحالة" : "Status"}
                  </label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                  >
                    <option value="PAID">{isAr ? "مدفوع" : "Paid"}</option>
                    <option value="PENDING">{isAr ? "معلّق" : "Pending"}</option>
                    <option value="DRAFT">{isAr ? "مسودة" : "Draft"}</option>
                  </select>
                </div>
              </div>

              {/* Row 2: Description beside Attachment */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
                <div className="sm:col-span-7">
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    {isAr ? "الوصف" : "Description"} *
                  </label>
                  <textarea
                    rows={3}
                    required
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder={
                      isAr
                        ? "أدخل وصف المصروف..."
                        : "Describe the expense..."
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
                  />
                </div>

                <div className="sm:col-span-5">
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    {isAr ? "المرفقات (بجانب الوصف)" : "Attachments"}
                  </label>
                  <div
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => {
                      e.preventDefault();
                      handleFilesSelected(e.dataTransfer.files);
                    }}
                    onClick={() => fileInputRef.current?.click()}
                    className="flex min-h-[76px] cursor-pointer flex-col items-center justify-center rounded-lg border border-dashed border-slate-300 bg-slate-50 px-3 py-2.5 text-center transition hover:border-emerald-500 hover:bg-emerald-50/40"
                  >
                    <Paperclip className="h-4 w-4 text-emerald-600" />
                    <span className="mt-1 text-xs font-medium text-slate-700">
                      {isAr ? "إرفاق إيصال أو مستند" : "Attach receipt or file"}
                    </span>
                    <span className="text-[10px] text-slate-400">
                      {isAr ? "الحد الأقصى 2 ميجابايت" : "Click or drop (max 2 MB)"}
                    </span>
                    <input
                      ref={fileInputRef}
                      type="file"
                      multiple
                      className="hidden"
                      onChange={(e) => handleFilesSelected(e.target.files)}
                    />
                  </div>
                  {attachments.length > 0 && (
                    <div className="mt-1.5 space-y-1">
                      {attachments.map((att, idx) => (
                        <div
                          key={`${att.name}-${idx}`}
                          className="flex items-center justify-between rounded border border-slate-200 bg-white px-2 py-1 text-[11px]"
                        >
                          <span className="flex items-center gap-1.5 truncate text-slate-700">
                            <FileText className="h-3 w-3 shrink-0 text-slate-400" />
                            <span className="truncate">{att.name}</span>
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              setAttachments((prev) =>
                                prev.filter((_, i) => i !== idx)
                              )
                            }
                            className="text-rose-500 hover:text-rose-700"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Row 3: Vendor / Supplier (Connected to Purchases -> Suppliers + Quick Add) */}
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-slate-800">
                      {isAr ? "المورد / الجهة المستفيدة" : "Vendor / Supplier"}
                    </span>
                    <Link
                      href="/purchases/suppliers"
                      className="text-[11px] font-semibold text-blue-600 hover:underline"
                    >
                      {isAr ? "إدارة الموردين ←" : "Manage Suppliers →"}
                    </Link>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowQuickSupplier((v) => !v)}
                    className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
                  >
                    <UserPlus className="h-3.5 w-3.5" />
                    <span>
                      {isAr ? "إضافة مورد جديد" : "Add New Vendor / Supplier"}
                    </span>
                  </button>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-[11px] font-medium text-slate-600">
                      {isAr ? "اختر مورد مسجّل" : "Registered Supplier"}
                    </label>
                    <SearchableSelect
                      value={supplierId}
                      onChange={(id) => {
                        setSupplierId(id);
                        const found = suppliers.find((s) => s.id === id);
                        if (found) setVendor(found.name);
                      }}
                      placeholder={
                        isAr ? "غير مسجّل / إدخال يدوي" : "Unregistered / Custom Vendor"
                      }
                      options={suppliers.map((s) => ({
                        value: s.id,
                        label: `${s.supplierCode} — ${isAr && s.nameAr ? s.nameAr : s.name}`,
                        keywords: `${s.supplierCode} ${s.name} ${s.nameAr ?? ""}`,
                      }))}
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-medium text-slate-600">
                      {isAr ? "اسم المورد / الجهة (نص حر)" : "Vendor / Payee Name"}
                    </label>
                    <input
                      type="text"
                      value={vendor}
                      onChange={(e) => setVendor(e.target.value)}
                      placeholder={
                        isAr ? "اكتب اسم الجهة..." : "Enter vendor name..."
                      }
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                    />
                  </div>
                </div>

                {showQuickSupplier && (
                  <div className="rounded-lg border border-emerald-200 bg-white p-3.5 space-y-3">
                    <div className="flex items-center justify-between">
                      <p className="text-xs font-bold text-emerald-800">
                        {isAr
                          ? "تسجيل مورد جديد (يُضاف إلى المشتريات ← الموردون)"
                          : "Register New Supplier (saved to Purchases → Suppliers)"}
                      </p>
                      <button
                        type="button"
                        onClick={() => setShowQuickSupplier(false)}
                        className="text-slate-400 hover:text-slate-600"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                    <div className={`grid grid-cols-1 gap-2.5 ${arabicEnabled ? "sm:grid-cols-3" : "sm:grid-cols-2"}`}>
                      <input
                        type="text"
                        value={newSupName}
                        onChange={(e) => setNewSupName(e.target.value)}
                        placeholder={
                          arabicEnabled
                            ? isAr
                              ? "اسم المورد (EN) *"
                              : "Supplier Name (EN) *"
                            : "Supplier Name *"
                        }
                        className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                      />
                      {arabicEnabled && (
                        <input
                          type="text"
                          dir="rtl"
                          value={newSupNameAr}
                          onChange={(e) => setNewSupNameAr(e.target.value)}
                          placeholder={isAr ? "اسم المورد (عربي)" : "Name (AR)"}
                          className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                        />
                      )}
                      <select
                        value={newSupType}
                        onChange={(e) =>
                          setNewSupType(
                            e.target.value as "BUSINESS" | "INDIVIDUAL"
                          )
                        }
                        className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs"
                      >
                        <option value="BUSINESS">{isAr ? "شركة / منشأة" : "Business"}</option>
                        <option value="INDIVIDUAL">{isAr ? "فرد" : "Individual"}</option>
                      </select>
                      <input
                        type="text"
                        value={newSupPhone}
                        onChange={(e) => setNewSupPhone(e.target.value)}
                        placeholder={isAr ? "رقم الهاتف" : "Phone"}
                        className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                      />
                      <input
                        type="email"
                        value={newSupEmail}
                        onChange={(e) => setNewSupEmail(e.target.value)}
                        placeholder={isAr ? "البريد الإلكتروني" : "Email"}
                        className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                      />
                      <input
                        type="text"
                        value={newSupVat}
                        onChange={(e) => setNewSupVat(e.target.value)}
                        placeholder={isAr ? "الرقم الضريبي (اختياري)" : "VAT Number (Optional)"}
                        className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                      />
                      <input
                        type="text"
                        value={newSupCr}
                        onChange={(e) => setNewSupCr(e.target.value)}
                        placeholder={isAr ? "السجل التجاري (اختياري)" : "CR Number (Optional)"}
                        className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                      />
                    </div>
                    <div className="flex justify-end">
                      <button
                        type="button"
                        disabled={savingSupplier}
                        onClick={() => void handleQuickCreateSupplier()}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
                      >
                        {savingSupplier && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                        <span>{isAr ? "حفظ واختيار المورد" : "Save & Select Supplier"}</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Row 4: Amount, Currency, Tax Type, Tax / Rate + Live Breakdown */}
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-3">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      {isAr ? "المبلغ" : "Amount"} *
                    </label>
                    <div className="flex">
                      <AmountInput
                        required
                        value={amount}
                        onChange={(e) => setAmount(e.target.value)}
                        className="w-full rounded-s-lg border border-slate-300 bg-white px-3 py-2 text-end text-sm"
                      />
                      <select
                        value={currency}
                        onChange={(e) => setCurrency(e.target.value)}
                        className="rounded-e-lg border border-s-0 border-slate-300 bg-slate-100 px-2 text-xs font-semibold text-slate-700"
                      >
                        {activeCurrencies.map((c) => (
                          <option key={c.code} value={c.code}>
                            {c.code}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      {isAr ? "نوع الضريبة" : "Tax Type"}
                    </label>
                    <select
                      value={taxType}
                      onChange={(e) => handleTaxTypeChange(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                    >
                      {TAX_TYPE_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {isAr ? opt.ar : opt.en}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      {isAr ? "الضريبة" : "Tax"}
                    </label>
                    <select
                      value={taxCode}
                      onChange={(e) => handleTaxPresetChange(e.target.value)}
                      disabled={
                        taxType === "NO_TAX" ||
                        taxType === "EXEMPT" ||
                        taxType === "ZERO_RATED"
                      }
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm disabled:bg-slate-100"
                    >
                      {taxCodes.length > 0
                        ? taxCodes.map((tc) => (
                            <option key={tc.id} value={tc.id}>
                              {isAr && tc.nameAr ? tc.nameAr : tc.name} ({Number(tc.rate)}%)
                            </option>
                          ))
                        : activeTaxSlabs.map((slab) => (
                            <option key={`slab-${slab.id}-${slab.rate}`} value={`RATE_${slab.rate}`}>
                              {isAr && slab.nameAr ? slab.nameAr : slab.name} ({slab.rate}%)
                            </option>
                          ))}
                      {!taxCodes.some((tc) => Math.abs(Number(tc.rate) - defaultTaxRate) < 0.001) &&
                        (taxCodes.length > 0 ||
                          !activeTaxSlabs.some((s) => Math.abs(Number(s.rate) - defaultTaxRate) < 0.001)) && (
                          <option value={`RATE_${defaultTaxRate}`}>
                            {taxLabel} {defaultTaxRate}% ({isAr ? "افتراضي" : "Default"})
                          </option>
                        )}
                      {!taxCodes.some((tc) => Number(tc.rate) === 0) &&
                        (taxCodes.length > 0 || !activeTaxSlabs.some((s) => Number(s.rate) === 0)) && (
                          <option value="ZERO">{isAr ? "صفري (0%)" : "Zero (0%)"}</option>
                        )}
                      <option value="CUSTOM">{isAr ? "نسبة مخصصة" : "Custom Rate %"}</option>
                    </select>
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      {isAr ? "نسبة الضريبة %" : "Tax Rate (%)"}
                    </label>
                    <AmountInput
                      disabled={
                        taxType === "NO_TAX" ||
                        taxType === "EXEMPT" ||
                        taxType === "ZERO_RATED"
                      }
                      value={taxRate}
                      onChange={(e) => {
                        setTaxCode("CUSTOM");
                        setTaxRate(e.target.value);
                      }}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-end text-sm disabled:bg-slate-100"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-end gap-5 border-t border-slate-200 pt-2 text-xs">
                  <span className="text-slate-600">
                    {isAr ? "الصافي:" : "Net:"}{" "}
                    <strong className="font-mono text-slate-900">
                      {formatCurrency(liveCalc.net, currency, locale)}
                    </strong>
                  </span>
                  <span className="text-slate-600">
                    {isAr ? "الضريبة:" : "Tax:"}{" "}
                    <strong className="font-mono text-slate-900">
                      {formatCurrency(liveCalc.tax, currency, locale)}
                    </strong>
                  </span>
                  <span className="text-slate-700">
                    {isAr ? "الإجمالي:" : "Total:"}{" "}
                    <strong className="font-mono text-sm text-rose-600">
                      {formatCurrency(liveCalc.total, currency, locale)}
                    </strong>
                  </span>
                </div>
              </div>

              {/* Row 5: Treasury Account, Cost Center, Payment Method, Reference No */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
                <div>
                  <div className="mb-1 flex items-center justify-between">
                    <label className="block text-xs font-semibold text-slate-700">
                      {isAr ? "الخزينة / الحساب" : "Treasury Account"}
                    </label>
                    <Link
                      href="/finance/accounts"
                      className="text-[10px] font-semibold text-blue-600 hover:underline"
                    >
                      {isAr ? "الحسابات" : "Accounts"}
                    </Link>
                  </div>
                  <SearchableSelect
                    value={treasuryAccountId}
                    onChange={(val) => setTreasuryAccountId(val)}
                    placeholder={isAr ? "بدون ربط" : "None"}
                    options={accounts.map((a) => ({
                      value: a.id,
                      label: isAr && a.nameAr ? a.nameAr : a.name,
                      keywords: `${a.name} ${a.nameAr ?? ""}`,
                    }))}
                  />
                </div>

                <div>
                  <div className="mb-1 flex items-center justify-between">
                    <label className="block text-xs font-semibold text-slate-700">
                      {isAr ? "مركز التكلفة" : "Cost Center"}
                    </label>
                    <Link
                      href="/accounting/cost-centers"
                      className="text-[10px] font-semibold text-blue-600 hover:underline"
                    >
                      {isAr ? "المراكز" : "Centers"}
                    </Link>
                  </div>
                  <SearchableSelect
                    value={costCenterId}
                    onChange={(val) => setCostCenterId(val)}
                    placeholder={isAr ? "بدون" : "None"}
                    options={costCenters.map((cc) => ({
                      value: cc.id,
                      label: `${cc.code} — ${isAr && cc.nameAr ? cc.nameAr : cc.name}`,
                      keywords: `${cc.code} ${cc.name} ${cc.nameAr ?? ""}`,
                    }))}
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    {isAr ? "طريقة الدفع" : "Payment Method"}
                  </label>
                  <select
                    value={paymentMethod}
                    onChange={(e) => setPaymentMethod(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                  >
                    <option value="BANK_TRANSFER">{isAr ? "تحويل بنكي" : "Bank Transfer"}</option>
                    <option value="CASH">{isAr ? "نقداً" : "Cash"}</option>
                    <option value="CARD">{isAr ? "بطاقة" : "Card"}</option>
                    <option value="CHEQUE">{isAr ? "شيك" : "Cheque"}</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    {isAr ? "رقم المرجع" : "Reference No."}
                  </label>
                  <input
                    type="text"
                    value={referenceNo}
                    onChange={(e) => setReferenceNo(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  {isAr ? "ملاحظات" : "Notes"}
                </label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div className="mt-6 flex justify-end gap-2 border-t border-slate-200 pt-4">
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-semibold"
              >
                {t.common.cancel}
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-5 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
              >
                {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                {t.common.save}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
