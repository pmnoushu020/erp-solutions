"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Plus, Pencil, Trash2, X, Loader2, CheckCircle2, AlertCircle } from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";
import { useWorkspace } from "@/components/WorkspaceProvider";
import { formatCurrency } from "@/lib/format";
import { AmountInput } from "@/components/AmountInput";
import { SearchableSelect } from "@/components/SearchableSelect";

interface SupplierOption { id: string; name: string; nameAr: string | null; }
interface InvoiceOption { id: string; invoiceNumber: string; supplierId: string; }
interface DebitNoteRecord {
  id: string;
  debitNoteNumber: string;
  supplierId: string;
  supplier: SupplierOption;
  purchaseInvoiceId: string | null;
  purchaseInvoice: { id: string; invoiceNumber: string } | null;
  status: string;
  issueDate: string;
  total: string | number;
  reason: string | null;
}

export default function DebitNotesPage() {
  const { t, locale } = useLanguage();
  const { workspace } = useWorkspace();
  const isAr = locale === "ar";
  const currency = workspace.defaultCurrency || "SAR";

  const [debitNotes, setDebitNotes] = useState<DebitNoteRecord[]>([]);
  const [suppliers, setSuppliers] = useState<SupplierOption[]>([]);
  const [invoices, setInvoices] = useState<InvoiceOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState<string | null>(null);
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [debitNoteNumber, setDebitNoteNumber] = useState("");
  const [supplierId, setSupplierId] = useState("");
  const [purchaseInvoiceId, setPurchaseInvoiceId] = useState("");
  const [status, setStatus] = useState("DRAFT");
  const [issueDate, setIssueDate] = useState(new Date().toISOString().slice(0, 10));
  const [reason, setReason] = useState("");
  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState("0");
  const [saving, setSaving] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/purchases/debit-notes", { cache: "no-store" });
      const data = await res.json();
      setDebitNotes(Array.isArray(data.debitNotes) ? data.debitNotes : []);
      setSuppliers(Array.isArray(data.suppliers) ? data.suppliers : []);
      setInvoices(Array.isArray(data.invoices) ? data.invoices : []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const openAdd = () => {
    setEditingId(null);
    setDebitNoteNumber("");
    setSupplierId(suppliers[0]?.id ?? "");
    setPurchaseInvoiceId("");
    setStatus("DRAFT");
    setIssueDate(new Date().toISOString().slice(0, 10));
    setReason("");
    setDescription("");
    setAmount("0");
    setShowModal(true);
  };

  const openEdit = (d: DebitNoteRecord) => {
    setEditingId(d.id);
    setDebitNoteNumber(d.debitNoteNumber);
    setSupplierId(d.supplierId);
    setPurchaseInvoiceId(d.purchaseInvoiceId ?? "");
    setStatus(d.status);
    setIssueDate(d.issueDate.slice(0, 10));
    setReason(d.reason ?? "");
    setDescription(d.reason ?? "Debit Note Item");
    setAmount(String(Number(d.total)));
    setShowModal(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supplierId) return;
    setSaving(true);
    try {
      const url = editingId ? `/api/purchases/debit-notes/${editingId}` : "/api/purchases/debit-notes";
      await fetch(url, {
        method: editingId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          debitNoteNumber: debitNoteNumber.trim() || null,
          supplierId,
          purchaseInvoiceId: purchaseInvoiceId || null,
          status,
          issueDate,
          reason: reason.trim() || null,
          items: [
            {
              description: description.trim() || reason.trim() || "Debit note adjustment",
              quantity: 1,
              unitCost: Number(amount) || 0,
              taxRate: 0,
            },
          ],
        }),
      });
      setShowModal(false);
      await loadData();
      setNotice(isAr ? "تم حفظ الإشعار المدين." : "Debit note saved.");
      setTimeout(() => setNotice(null), 3000);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm(isAr ? "هل تريد حذف الإشعار المدين؟" : "Delete this debit note?")) return;
    await fetch(`/api/purchases/debit-notes/${id}`, { method: "DELETE" });
    await loadData();
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <span className="text-sm font-medium text-slate-700">{debitNotes.length} {isAr ? "إشعار مدين" : "debit note(s)"}</span>
        <Link
          href="/purchases/debit-notes/new"
          className="inline-flex items-center gap-1.5 rounded-xs bg-[#5cb071] px-4 py-2 text-sm font-semibold text-white hover:bg-[#4ea063]"
        >
          <Plus className="h-4 w-4" strokeWidth={2.5} />
          <span>{isAr ? "إضافة إشعار مدين مشتريات" : "Add Purchase Debit Note"}</span>
        </Link>
      </div>

      {notice && <div className="inline-flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-800"><CheckCircle2 className="h-4 w-4" />{notice}</div>}

      {loading ? (
        <div className="flex items-center justify-center gap-2 rounded-xs border border-slate-200 bg-white p-10 text-sm text-slate-500"><Loader2 className="h-4 w-4 animate-spin" />{t.common.loading}</div>
      ) : debitNotes.length === 0 ? (
        <div className="flex items-center gap-2.5 rounded-xs border border-[#e3b366] bg-[#fdf2df] px-5 py-4 text-sm text-[#75501a]">
          <AlertCircle className="h-5 w-5 shrink-0 text-[#c99028]" />
          <p>{isAr ? "لم يتم العثور على إشعارات مدينة، " : "No debit notes found, "}<Link href="/purchases/debit-notes/new" className="font-semibold underline">{isAr ? "اضغط هنا للإضافة" : "click here to add"}</Link></p>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xs border border-slate-200 bg-white shadow-2xs">
          <table className="w-full min-w-[700px] border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase text-slate-600">
                <th className="px-4 py-3 text-start">{isAr ? "الرقم" : "Debit Note #"}</th>
                <th className="px-4 py-3 text-start">{isAr ? "المورد" : "Supplier"}</th>
                <th className="px-4 py-3 text-start">{isAr ? "الفاتورة" : "Invoice"}</th>
                <th className="px-4 py-3 text-start">{isAr ? "التاريخ" : "Date"}</th>
                <th className="px-4 py-3 text-end">{isAr ? "الإجمالي" : "Total"}</th>
                <th className="px-4 py-3 text-center">{isAr ? "الحالة" : "Status"}</th>
                <th className="px-4 py-3 text-end">{t.common.actions}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {debitNotes.map((d) => (
                <tr key={d.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3 font-mono text-xs font-bold">{d.debitNoteNumber}</td>
                  <td className="px-4 py-3 font-medium">{isAr && d.supplier.nameAr ? d.supplier.nameAr : d.supplier.name}</td>
                  <td className="px-4 py-3 font-mono text-xs text-slate-600">{d.purchaseInvoice?.invoiceNumber ?? "—"}</td>
                  <td className="px-4 py-3 text-xs text-slate-600">{d.issueDate.slice(0, 10)}</td>
                  <td className="px-4 py-3 text-end font-bold">{formatCurrency(d.total, currency, locale)}</td>
                  <td className="px-4 py-3 text-center"><span className="rounded-full bg-sky-100 px-2.5 py-0.5 text-xs font-semibold text-sky-800">{d.status}</span></td>
                  <td className="px-4 py-3">
                    <div className="flex justify-end gap-1.5">
                      <button type="button" onClick={() => openEdit(d)} className="rounded-lg border border-slate-200 p-1.5 text-slate-600"><Pencil className="h-4 w-4" /></button>
                      <button type="button" onClick={() => void handleDelete(d.id)} className="rounded-lg border border-rose-200 bg-rose-50 p-1.5 text-rose-600"><Trash2 className="h-4 w-4" /></button>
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
              <h3 className="text-lg font-bold">{editingId ? (isAr ? "تعديل إشعار مدين مشتريات" : "Edit Purchase Debit Note") : (isAr ? "إضافة إشعار مدين مشتريات" : "Add Purchase Debit Note")}</h3>
              <button type="button" onClick={() => setShowModal(false)} className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"><X className="h-5 w-5" /></button>
            </div>
            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold">{isAr ? "كود / رقم الإشعار المدين (تلقائي)" : "Debit Note Code (auto if blank)"}</label>
                <input
                  type="text"
                  value={debitNoteNumber}
                  onChange={(e) => setDebitNoteNumber(e.target.value)}
                  placeholder="DN-0001"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm"
                />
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
                <label className="mb-1 block text-xs font-semibold">{isAr ? "الفاتورة المرتبطة" : "Purchase Invoice"}</label>
                <SearchableSelect
                  value={purchaseInvoiceId}
                  onChange={(val) => setPurchaseInvoiceId(val)}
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
                <label className="mb-1 block text-xs font-semibold">{isAr ? "الحالة" : "Status"}</label>
                <select value={status} onChange={(e) => setStatus(e.target.value)} className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm">
                  <option value="DRAFT">Draft</option>
                  <option value="ISSUED">Issued</option>
                  <option value="APPLIED">Applied</option>
                  <option value="REFUNDED">Refunded</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">{isAr ? "تاريخ الإشعار المدين" : "Debit Note Date"}</label>
                <input type="date" value={issueDate} onChange={(e) => setIssueDate(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">{isAr ? "المبلغ" : "Amount"} *</label>
                <AmountInput required value={amount} onChange={(e) => setAmount(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-end text-sm" />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold">{isAr ? "الوصف / البند" : "Description"}</label>
                <input type="text" value={description} onChange={(e) => setDescription(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold">{isAr ? "السبب" : "Reason"}</label>
                <textarea rows={2} value={reason} onChange={(e) => setReason(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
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
  );
}
