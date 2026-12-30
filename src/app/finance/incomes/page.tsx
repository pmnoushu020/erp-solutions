"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Plus, Pencil, Trash2, X, Loader2, CheckCircle2, AlertCircle } from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";
import { useWorkspace } from "@/components/WorkspaceProvider";
import { formatCurrency } from "@/lib/format";
import { AmountInput } from "@/components/AmountInput";
import { SearchableSelect } from "@/components/SearchableSelect";
import { useQuickNewVoucher } from "@/hooks/useQuickNewVoucher";

interface AccountOption { id: string; name: string; nameAr: string | null; type: string; }
interface IncomeRecord {
  id: string;
  incomeNumber: string;
  treasuryAccountId: string | null;
  treasuryAccount: AccountOption | null;
  category: string | null;
  payer: string | null;
  description: string;
  amount: string | number;
  taxRate: string | number;
  taxAmount: string | number;
  total: string | number;
  incomeDate: string;
  paymentMethod: string;
  status: string;
  referenceNo: string | null;
  notes: string | null;
}

const STATUS_BADGES: Record<string, string> = {
  RECEIVED: "bg-emerald-100 text-emerald-800",
  PENDING: "bg-amber-100 text-amber-800",
  DRAFT: "bg-slate-100 text-slate-700",
  CANCELLED: "bg-rose-100 text-rose-700",
};

export default function IncomesPage() {
  const { t, locale } = useLanguage();
  const { workspace } = useWorkspace();
  const isAr = locale === "ar";
  const currency = workspace.defaultCurrency || "SAR";

  const [incomes, setIncomes] = useState<IncomeRecord[]>([]);
  const [accounts, setAccounts] = useState<AccountOption[]>([]);
  const [keyword, setKeyword] = useState("");
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [incomeNumber, setIncomeNumber] = useState("");
  const [treasuryAccountId, setTreasuryAccountId] = useState("");
  const [category, setCategory] = useState("");
  const [payer, setPayer] = useState("");
  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState("0");
  const [taxRate, setTaxRate] = useState("15");
  const [incomeDate, setIncomeDate] = useState(new Date().toISOString().slice(0, 10));
  const [paymentMethod, setPaymentMethod] = useState("BANK_TRANSFER");
  const [status, setStatus] = useState("RECEIVED");
  const [referenceNo, setReferenceNo] = useState("");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/finance/incomes", { cache: "no-store" });
      const data = await res.json();
      setIncomes(Array.isArray(data.incomes) ? data.incomes : []);
      setAccounts(Array.isArray(data.accounts) ? data.accounts : []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const filtered = useMemo(() => {
    const q = keyword.trim().toLowerCase();
    if (!q) return incomes;
    return incomes.filter(
      (i) =>
        i.incomeNumber.toLowerCase().includes(q) ||
        i.description.toLowerCase().includes(q) ||
        (i.payer?.toLowerCase().includes(q) ?? false) ||
        (i.category?.toLowerCase().includes(q) ?? false)
    );
  }, [incomes, keyword]);

  const totalAmount = filtered.reduce((sum, i) => sum + Number(i.total), 0);

  const openAdd = () => {
    setEditingId(null);
    setIncomeNumber("");
    setTreasuryAccountId(accounts[0]?.id ?? "");
    setCategory("");
    setPayer("");
    setDescription("");
    setAmount("0");
    setTaxRate(String(Number(workspace.defaultTaxRate ?? 15)));
    setIncomeDate(new Date().toISOString().slice(0, 10));
    setPaymentMethod("BANK_TRANSFER");
    setStatus("RECEIVED");
    setReferenceNo("");
    setNotes("");
    setError(null);
    setShowModal(true);
  };

  useQuickNewVoucher(!loading, "/finance/incomes", openAdd);

  const openEdit = (i: IncomeRecord) => {
    setEditingId(i.id);
    setIncomeNumber(i.incomeNumber);
    setTreasuryAccountId(i.treasuryAccountId ?? "");
    setCategory(i.category ?? "");
    setPayer(i.payer ?? "");
    setDescription(i.description);
    setAmount(String(Number(i.amount)));
    setTaxRate(String(Number(i.taxRate)));
    setIncomeDate(i.incomeDate.slice(0, 10));
    setPaymentMethod(i.paymentMethod);
    setStatus(i.status);
    setReferenceNo(i.referenceNo ?? "");
    setNotes(i.notes ?? "");
    setError(null);
    setShowModal(true);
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
      const url = editingId ? `/api/finance/incomes/${editingId}` : "/api/finance/incomes";
      const res = await fetch(url, {
        method: editingId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          incomeNumber: incomeNumber.trim() || null,
          treasuryAccountId: treasuryAccountId || null,
          category: category.trim() || null,
          payer: payer.trim() || null,
          description: description.trim(),
          amount: Number(amount) || 0,
          taxRate: Number(taxRate) || 0,
          incomeDate,
          paymentMethod,
          status,
          referenceNo: referenceNo.trim() || null,
          notes: notes.trim() || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to save income.");
        return;
      }
      setShowModal(false);
      await loadData();
      setNotice(editingId ? (isAr ? "تم تحديث الإيراد." : "Income updated.") : (isAr ? "تم تسجيل الإيراد." : "Income recorded."));
      setTimeout(() => setNotice(null), 3000);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm(isAr ? "هل تريد حذف هذا الإيراد؟" : "Delete this income?")) return;
    await fetch(`/api/finance/incomes/${id}`, { method: "DELETE" });
    await loadData();
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">{isAr ? "الإيرادات" : "Incomes"}</h1>
          <p className="text-xs text-slate-500">
            {filtered.length} {isAr ? "سجل" : "record(s)"} • {isAr ? "الإجمالي:" : "Total:"}{" "}
            <span className="font-semibold text-emerald-700">{formatCurrency(totalAmount, currency, locale)}</span>
          </p>
        </div>
        <button
          type="button"
          onClick={openAdd}
          className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white shadow-xs hover:bg-emerald-700"
        >
          <Plus className="h-4 w-4" strokeWidth={2.5} />
          <span>{isAr ? "إضافة إيراد" : "Add Income"}</span>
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
          placeholder={isAr ? "ابحث بالرقم أو الوصف أو الدافع أو التصنيف..." : "Search by #, description, payer, or category..."}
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
            {isAr ? "لا توجد إيرادات مسجلة، " : "No incomes found, "}
            <button type="button" onClick={openAdd} className="font-semibold underline">
              {isAr ? "اضغط هنا للإضافة" : "click here to add"}
            </button>
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-xs">
          <table className="w-full min-w-[780px] border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-600">
                <th className="px-4 py-3 text-start">{isAr ? "الرقم" : "Code"}</th>
                <th className="px-4 py-3 text-start">{isAr ? "الوصف" : "Description"}</th>
                <th className="px-4 py-3 text-start">{isAr ? "الحساب / الخزينة" : "Account"}</th>
                <th className="px-4 py-3 text-start">{isAr ? "التاريخ" : "Date"}</th>
                <th className="px-4 py-3 text-end">{isAr ? "الإجمالي" : "Total"}</th>
                <th className="px-4 py-3 text-center">{isAr ? "الحالة" : "Status"}</th>
                <th className="px-4 py-3 text-end">{t.common.actions}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((inc) => (
                <tr key={inc.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3 font-mono text-xs font-bold text-slate-900">{inc.incomeNumber}</td>
                  <td className="px-4 py-3">
                    <div className="font-semibold text-slate-900">{inc.description}</div>
                    <div className="text-xs text-slate-500">{[inc.category, inc.payer].filter(Boolean).join(" • ") || "—"}</div>
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-700">
                    {inc.treasuryAccount ? (isAr && inc.treasuryAccount.nameAr ? inc.treasuryAccount.nameAr : inc.treasuryAccount.name) : "—"}
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600">{inc.incomeDate.slice(0, 10)}</td>
                  <td className="px-4 py-3 text-end font-bold text-emerald-700">{formatCurrency(inc.total, currency, locale)}</td>
                  <td className="px-4 py-3 text-center">
                    <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${STATUS_BADGES[inc.status] ?? "bg-slate-100 text-slate-700"}`}>
                      {inc.status}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex justify-end gap-1.5">
                      <button type="button" onClick={() => openEdit(inc)} className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50"><Pencil className="h-4 w-4" /></button>
                      <button type="button" onClick={() => void handleDelete(inc.id)} className="rounded-lg border border-rose-200 bg-rose-50 p-1.5 text-rose-600 hover:bg-rose-100"><Trash2 className="h-4 w-4" /></button>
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
          <form onSubmit={handleSave} className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-lg font-bold text-slate-900">{editingId ? (isAr ? "تعديل إيراد" : "Edit Income") : (isAr ? "إضافة إيراد" : "Add Income")}</h3>
              <button type="button" onClick={() => setShowModal(false)} className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"><X className="h-5 w-5" /></button>
            </div>
            {error && <div className="mt-3 rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-700">{error}</div>}
            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">{isAr ? "رقم الإيراد (تلقائي)" : "Income Code (auto)"}</label>
                <input type="text" value={incomeNumber} onChange={(e) => setIncomeNumber(e.target.value)} placeholder="INC-0001" className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">{isAr ? "التاريخ" : "Date"}</label>
                <input type="date" value={incomeDate} onChange={(e) => setIncomeDate(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold text-slate-700">{isAr ? "الوصف" : "Description"} *</label>
                <input type="text" required value={description} onChange={(e) => setDescription(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">{isAr ? "التصنيف" : "Category"}</label>
                <input type="text" value={category} onChange={(e) => setCategory(e.target.value)} placeholder="Service Revenue..." className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">{isAr ? "الدافع / العميل" : "Payer / Client"}</label>
                <input type="text" value={payer} onChange={(e) => setPayer(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">{isAr ? "المبلغ" : "Amount"} *</label>
                <AmountInput required value={amount} onChange={(e) => setAmount(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-end text-sm" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">{isAr ? "الضريبة %" : "VAT %"}</label>
                <AmountInput value={taxRate} onChange={(e) => setTaxRate(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-end text-sm" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">{isAr ? "الخزينة / الحساب البنكي" : "Treasury / Bank Account"}</label>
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
                <label className="mb-1 block text-xs font-semibold text-slate-700">{isAr ? "الحالة" : "Status"}</label>
                <select value={status} onChange={(e) => setStatus(e.target.value)} className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm">
                  <option value="RECEIVED">Received</option>
                  <option value="PENDING">Pending</option>
                  <option value="DRAFT">Draft</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">{isAr ? "طريقة الاستلام" : "Payment Method"}</label>
                <select value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)} className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm">
                  <option value="BANK_TRANSFER">Bank Transfer</option>
                  <option value="CASH">Cash</option>
                  <option value="CARD">Card</option>
                  <option value="CHEQUE">Cheque</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">{isAr ? "رقم المرجع" : "Reference No."}</label>
                <input type="text" value={referenceNo} onChange={(e) => setReferenceNo(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold text-slate-700">{isAr ? "ملاحظات" : "Notes"}</label>
                <textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
              </div>
            </div>
            <div className="mt-6 flex justify-end gap-2 border-t border-slate-200 pt-4">
              <button type="button" onClick={() => setShowModal(false)} className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-semibold">{t.common.cancel}</button>
              <button type="submit" disabled={saving} className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-5 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60">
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
