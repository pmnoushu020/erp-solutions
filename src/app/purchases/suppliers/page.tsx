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
  CloudUpload,
  Paperclip,
  ChevronDown,
  ChevronUp,
  ExternalLink,
} from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";

interface SupplierAttachment {
  name: string;
  url: string;
  size: number;
  type: string;
}

interface SupplierRecord {
  id: string;
  supplierCode: string;
  type: "BUSINESS" | "INDIVIDUAL";
  name: string;
  nameAr: string | null;
  contactPerson: string | null;
  email: string | null;
  phone: string | null;
  vatNumber: string | null;
  crNumber: string | null;
  address: string | null;
  city: string | null;
  paymentTerms: number;
  openingBalance: string | number;
  openingBalanceDate: string | null;
  bankName: string | null;
  accountName: string | null;
  accountNumber: string | null;
  iban: string | null;
  swiftCode: string | null;
  attachments: SupplierAttachment[] | null;
  notes: string | null;
  isActive: boolean;
  accountCode?: string | null;
  _count?: {
    purchaseInvoices: number;
    supplierPayments: number;
  };
}

export default function ManageSuppliersPage() {
  const { t, locale } = useLanguage();
  const isAr = locale === "ar";

  const [suppliers, setSuppliers] = useState<SupplierRecord[]>([]);
  const [keyword, setKeyword] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [type, setType] = useState<"BUSINESS" | "INDIVIDUAL">("BUSINESS");
  const [name, setName] = useState("");
  const [nameAr, setNameAr] = useState("");
  const [code, setCode] = useState("");
  const [contactPerson, setContactPerson] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [vatNumber, setVatNumber] = useState("");
  const [crNumber, setCrNumber] = useState("");
  const [city, setCity] = useState("");
  const [address, setAddress] = useState("");
  const [paymentTerms, setPaymentTerms] = useState("30");
  const [openingBalance, setOpeningBalance] = useState("0");
  const [openingBalanceDate, setOpeningBalanceDate] = useState("");
  const [showAccountDetails, setShowAccountDetails] = useState(false);
  const [bankName, setBankName] = useState("");
  const [accountName, setAccountName] = useState("");
  const [accountNumber, setAccountNumber] = useState("");
  const [iban, setIban] = useState("");
  const [swiftCode, setSwiftCode] = useState("");
  const [attachments, setAttachments] = useState<SupplierAttachment[]>([]);
  const [uploadingFile, setUploadingFile] = useState(false);
  const [isDraggingFile, setIsDraggingFile] = useState(false);
  const [attachmentError, setAttachmentError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isActive, setIsActive] = useState(true);
  const [saving, setSaving] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/purchases/suppliers", { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to load suppliers.");
        return;
      }
      setSuppliers(Array.isArray(data.suppliers) ? data.suppliers : []);
    } catch {
      setError("Network error while loading suppliers.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const filtered = useMemo(() => {
    const q = keyword.trim().toLowerCase();
    if (!q) return suppliers;
    return suppliers.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        (s.nameAr?.toLowerCase().includes(q) ?? false) ||
        s.supplierCode.toLowerCase().includes(q) ||
        (s.phone?.toLowerCase().includes(q) ?? false) ||
        (s.email?.toLowerCase().includes(q) ?? false)
    );
  }, [suppliers, keyword]);

  const openAdd = () => {
    setEditingId(null);
    setType("BUSINESS");
    setName("");
    setNameAr("");
    setCode("");
    setContactPerson("");
    setEmail("");
    setPhone("");
    setVatNumber("");
    setCrNumber("");
    setCity("");
    setAddress("");
    setPaymentTerms("30");
    setOpeningBalance("0");
    setOpeningBalanceDate("");
    setShowAccountDetails(false);
    setBankName("");
    setAccountName("");
    setAccountNumber("");
    setIban("");
    setSwiftCode("");
    setAttachments([]);
    setAttachmentError(null);
    setIsActive(true);
    setError(null);
    setShowModal(true);
  };

  const openEdit = (s: SupplierRecord) => {
    setEditingId(s.id);
    setType(s.type);
    setName(s.name);
    setNameAr(s.nameAr ?? "");
    setCode(s.supplierCode);
    setContactPerson(s.contactPerson ?? "");
    setEmail(s.email ?? "");
    setPhone(s.phone ?? "");
    setVatNumber(s.vatNumber ?? "");
    setCrNumber(s.crNumber ?? "");
    setCity(s.city ?? "");
    setAddress(s.address ?? "");
    setPaymentTerms(String(s.paymentTerms ?? 30));
    setOpeningBalance(String(Number(s.openingBalance ?? 0)));
    setOpeningBalanceDate(s.openingBalanceDate ? s.openingBalanceDate.slice(0, 10) : "");
    setBankName(s.bankName ?? "");
    setAccountName(s.accountName ?? "");
    setAccountNumber(s.accountNumber ?? "");
    setIban(s.iban ?? "");
    setSwiftCode(s.swiftCode ?? "");
    setShowAccountDetails(
      Boolean(s.bankName || s.accountName || s.accountNumber || s.iban || s.swiftCode)
    );
    setAttachments(Array.isArray(s.attachments) ? s.attachments : []);
    setAttachmentError(null);
    setIsActive(s.isActive);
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
        setAttachments((prev) => [...prev, data.attachment as SupplierAttachment]);
      }
    } catch {
      setAttachmentError("Network error while uploading file.");
    } finally {
      setUploadingFile(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    setError(null);
    try {
      const url = editingId
        ? `/api/purchases/suppliers/${editingId}`
        : "/api/purchases/suppliers";
      const res = await fetch(url, {
        method: editingId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type,
          name: name.trim(),
          nameAr: nameAr.trim() || null,
          supplierCode: code.trim() || null,
          contactPerson: contactPerson.trim() || null,
          email: email.trim() || null,
          phone: phone.trim() || null,
          vatNumber: vatNumber.trim() || null,
          crNumber: crNumber.trim() || null,
          city: city.trim() || null,
          address: address.trim() || null,
          paymentTerms: Number(paymentTerms) || 30,
          openingBalance: Number(openingBalance) || 0,
          openingBalanceDate: openingBalanceDate || null,
          bankName: bankName.trim() || null,
          accountName: accountName.trim() || null,
          accountNumber: accountNumber.trim() || null,
          iban: iban.trim() || null,
          swiftCode: swiftCode.trim() || null,
          attachments,
          isActive,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to save supplier.");
        return;
      }
      setShowModal(false);
      await loadData();
      setNotice(
        editingId
          ? isAr
            ? "تم تحديث بيانات المورد."
            : "Supplier updated."
          : isAr
            ? "تمت إضافة المورد بنجاح."
            : "Supplier added."
      );
      setTimeout(() => setNotice(null), 3000);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm(isAr ? "هل تريد حذف هذا المورد؟" : "Delete this supplier?")) return;
    const res = await fetch(`/api/purchases/suppliers/${id}`, { method: "DELETE" });
    if (res.ok) {
      await loadData();
      setNotice(isAr ? "تم حذف المورد." : "Supplier deleted.");
      setTimeout(() => setNotice(null), 3000);
    } else {
      const data = await res.json();
      setError(data.error || "Cannot delete supplier with linked transactions.");
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="text-sm font-medium text-slate-700">
          {filtered.length} {isAr ? "مورد" : "supplier(s)"}
        </span>
        <button
          type="button"
          onClick={openAdd}
          className="inline-flex items-center gap-1.5 rounded-xs bg-[#5cb071] px-4 py-2 text-sm font-semibold text-white hover:bg-[#4ea063]"
        >
          <Plus className="h-4 w-4" strokeWidth={2.5} />
          <span>{isAr ? "إضافة مورد" : "Add Supplier"}</span>
        </button>
      </div>

      {error && !showModal && (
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

      <div className="overflow-hidden rounded-xs border border-slate-200 bg-white shadow-2xs">
        <div className="border-b border-slate-100 bg-slate-50/70 px-5 py-3">
          <h2 className="text-sm font-bold text-slate-900">
            {isAr ? "بحث" : "Search"}
          </h2>
        </div>
        <div className="p-5">
          <input
            type="text"
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            placeholder={
              isAr
                ? "ابحث بالاسم أو الكود أو الهاتف أو البريد..."
                : "Search by name, code, phone, or email..."
            }
            className="w-full max-w-md rounded-xs border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
          />
        </div>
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
            {isAr ? "لم يتم العثور على موردين، " : "No suppliers found, "}
            <button type="button" onClick={openAdd} className="font-semibold underline">
              {isAr ? "اضغط هنا للإضافة" : "click here to add"}
            </button>
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xs border border-slate-200 bg-white shadow-2xs">
          <table className="w-full min-w-[760px] border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-600">
                <th className="px-4 py-3 text-start">{isAr ? "الكود" : "Code"}</th>
                <th className="px-4 py-3 text-start">{isAr ? "المورد" : "Supplier"}</th>
                <th className="px-4 py-3 text-start">{isAr ? "التواصل" : "Contact"}</th>
                <th className="px-4 py-3 text-start">{isAr ? "الرقم الضريبي" : "VAT #"}</th>
                <th className="px-4 py-3 text-center">{isAr ? "الفواتير" : "Invoices"}</th>
                <th className="px-4 py-3 text-center">{isAr ? "الحالة" : "Status"}</th>
                <th className="px-4 py-3 text-end">{t.common.actions}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((s) => (
                <tr key={s.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3 font-mono text-xs font-bold text-slate-800">
                    <div>{s.supplierCode}</div>
                    {s.accountCode && (
                      <Link
                        href="/accounting/chart-of-accounts"
                        title={isAr ? "مرتبط بدليل الحسابات" : "Linked in Chart of Accounts"}
                        className="mt-1 inline-block rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700 hover:bg-emerald-100"
                      >
                        {isAr ? `حساب: ${s.accountCode}` : `AP: ${s.accountCode}`}
                      </Link>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-bold text-slate-900">
                      {isAr && s.nameAr ? s.nameAr : s.name}
                    </div>
                    {s.city && <div className="text-xs text-slate-500">{s.city}</div>}
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600">
                    <div>{s.phone || "—"}</div>
                    {s.email && <div className="text-slate-400">{s.email}</div>}
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-slate-600">
                    {s.vatNumber || "—"}
                  </td>
                  <td className="px-4 py-3 text-center text-xs font-semibold">
                    {s._count?.purchaseInvoices ?? 0}
                  </td>
                  <td className="px-4 py-3 text-center">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                        s.isActive
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-slate-100 text-slate-600"
                      }`}
                    >
                      {s.isActive ? t.common.active : t.common.inactive}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => openEdit(s)}
                        className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-50"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDelete(s.id)}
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

      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <form
            onSubmit={handleSave}
            className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-lg font-bold text-slate-900">
                {editingId
                  ? isAr
                    ? "تعديل مورد"
                    : "Edit Supplier"
                  : isAr
                    ? "إضافة مورد"
                    : "Add Supplier"}
              </h3>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="mt-4 space-y-3">
              <div className="flex gap-2">
                {(["BUSINESS", "INDIVIDUAL"] as const).map((tp) => (
                  <button
                    key={tp}
                    type="button"
                    onClick={() => setType(tp)}
                    className={`flex-1 rounded-lg border-2 py-2 text-sm font-bold ${
                      type === tp
                        ? "border-emerald-600 bg-emerald-50 text-emerald-800"
                        : "border-slate-200 text-slate-600"
                    }`}
                  >
                    {tp === "BUSINESS"
                      ? isAr
                        ? "شركة / مؤسسة"
                        : "Business"
                      : isAr
                        ? "فرد"
                        : "Individual"}
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    {isAr ? "الاسم (إنجليزي)" : "Name (EN)"} *
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    {isAr ? "الاسم (عربي)" : "Name (AR)"}
                  </label>
                  <input
                    type="text"
                    dir="rtl"
                    value={nameAr}
                    onChange={(e) => setNameAr(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    {isAr ? "الكود (تلقائي)" : "Code (auto)"}
                  </label>
                  <input
                    type="text"
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                    placeholder="SUP-0001"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    {isAr ? "الشخص المسؤول" : "Contact Person"}
                  </label>
                  <input
                    type="text"
                    value={contactPerson}
                    onChange={(e) => setContactPerson(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    {isAr ? "الهاتف" : "Phone"}
                  </label>
                  <input
                    type="text"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    {isAr ? "البريد الإلكتروني" : "Email"}
                  </label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    {isAr ? "الرقم الضريبي (اختياري)" : "VAT Number (Optional)"}
                  </label>
                  <input
                    type="text"
                    value={vatNumber}
                    onChange={(e) => setVatNumber(e.target.value)}
                    placeholder={isAr ? "اختياري" : "Optional"}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    {isAr ? "السجل التجاري (اختياري)" : "CR Number (Optional)"}
                  </label>
                  <input
                    type="text"
                    value={crNumber}
                    onChange={(e) => setCrNumber(e.target.value)}
                    placeholder={isAr ? "اختياري" : "Optional"}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    {isAr ? "شروط الدفع (أيام)" : "Payment Terms (days)"}
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={paymentTerms}
                    onChange={(e) => setPaymentTerms(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    {isAr ? "المدينة" : "City"}
                  </label>
                  <input
                    type="text"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    {isAr ? "العنوان" : "Address"}
                  </label>
                  <input
                    type="text"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    {isAr ? "الرصيد الافتتاحي" : "Opening Balance"}
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    value={openingBalance}
                    onChange={(e) => setOpeningBalance(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-end text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    {isAr ? "تاريخ الرصيد الافتتاحي" : "Opening Balance Date"}
                  </label>
                  <input
                    type="date"
                    value={openingBalanceDate}
                    onChange={(e) => setOpeningBalanceDate(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              {/* Account Details toggle + fields */}
              <div className="rounded-xl border border-slate-200 bg-slate-50/50">
                <button
                  type="button"
                  onClick={() => setShowAccountDetails((prev) => !prev)}
                  className="flex w-full items-center justify-between px-4 py-2.5 text-xs font-bold uppercase tracking-wide text-slate-700 hover:bg-slate-100/70"
                >
                  <span>
                    {isAr ? "تفاصيل الحساب البنكي (اختياري)" : "Account Details (Add Option)"}
                  </span>
                  {showAccountDetails ? (
                    <ChevronUp className="h-4 w-4 text-slate-500" />
                  ) : (
                    <ChevronDown className="h-4 w-4 text-slate-500" />
                  )}
                </button>
                {showAccountDetails && (
                  <div className="grid grid-cols-1 gap-3 border-t border-slate-200 p-4 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        {isAr ? "اسم البنك" : "Bank Name"}
                      </label>
                      <input
                        type="text"
                        value={bankName}
                        onChange={(e) => setBankName(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        {isAr ? "اسم صاحب الحساب" : "Account Holder Name"}
                      </label>
                      <input
                        type="text"
                        value={accountName}
                        onChange={(e) => setAccountName(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        {isAr ? "رقم الحساب" : "Account Number"}
                      </label>
                      <input
                        type="text"
                        value={accountNumber}
                        onChange={(e) => setAccountNumber(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        IBAN
                      </label>
                      <input
                        type="text"
                        value={iban}
                        onChange={(e) => setIban(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        SWIFT Code
                      </label>
                      <input
                        type="text"
                        value={swiftCode}
                        onChange={(e) => setSwiftCode(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm"
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* Attachments */}
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                  {isAr ? "المرفقات" : "Attachments"}
                </label>
                <input
                  ref={fileInputRef}
                  type="file"
                  className="hidden"
                  onChange={(e) => void handleUploadAttachment(e.target.files?.[0])}
                />
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => !uploadingFile && fileInputRef.current?.click()}
                  onKeyDown={(e) => {
                    if ((e.key === "Enter" || e.key === " ") && !uploadingFile) {
                      e.preventDefault();
                      fileInputRef.current?.click();
                    }
                  }}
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
                  className={`flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed px-4 py-5 text-center transition ${
                    isDraggingFile
                      ? "border-emerald-500 bg-emerald-50/70"
                      : "border-slate-300 bg-slate-50/50 hover:border-emerald-400 hover:bg-emerald-50/30"
                  }`}
                >
                  {uploadingFile ? (
                    <div className="flex items-center gap-2 text-xs font-medium text-emerald-700">
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>{isAr ? "جاري رفع الملف..." : "Uploading file..."}</span>
                    </div>
                  ) : (
                    <>
                      <CloudUpload className="mb-1.5 h-5 w-5 text-slate-500" />
                      <p className="text-xs text-slate-700">
                        {isAr ? "أفلت الملف هنا أو " : "Drop file here or "}
                        <span className="font-semibold text-emerald-600 underline">
                          {isAr ? "اختر من جهازك" : "select from your computer"}
                        </span>
                      </p>
                      <p className="mt-0.5 text-[11px] text-slate-400">
                        PDF, Images, DOC, XLS, CSV (max 10 MB)
                      </p>
                    </>
                  )}
                </div>
                {attachmentError && (
                  <p className="mt-1 text-xs font-medium text-rose-600">{attachmentError}</p>
                )}
                {attachments.length > 0 && (
                  <div className="mt-2 space-y-1.5">
                    {attachments.map((att, idx) => (
                      <div
                        key={`${att.url}-${idx}`}
                        className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs"
                      >
                        <div className="flex min-w-0 items-center gap-2">
                          <Paperclip className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                          <a
                            href={att.url}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex min-w-0 items-center gap-1 truncate font-medium text-blue-700 hover:underline"
                          >
                            <span className="truncate">{att.name}</span>
                            <ExternalLink className="h-3 w-3 shrink-0" />
                          </a>
                          <span className="shrink-0 text-[11px] text-slate-400">
                            ({(att.size / 1024).toFixed(0)} KB)
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setAttachments((prev) => prev.filter((_, i) => i !== idx))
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

              <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-slate-700">
                <input
                  type="checkbox"
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-emerald-600"
                />
                <span>{t.common.active}</span>
              </label>
            </div>
            <div className="mt-6 flex justify-end gap-2 border-t border-slate-200 pt-4">
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                {t.common.cancel}
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 rounded-lg bg-[#5cb071] px-5 py-2 text-sm font-semibold text-white hover:bg-[#4ea063] disabled:opacity-60"
              >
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
