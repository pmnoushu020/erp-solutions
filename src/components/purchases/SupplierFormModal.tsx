"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  X,
  Loader2,
  Trash2,
  CloudUpload,
  Paperclip,
  ChevronDown,
  ChevronUp,
  ExternalLink,
} from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";
import { useWorkspace } from "@/components/WorkspaceProvider";
import { getCountryFormMeta } from "@/lib/countries";
import { AmountInput } from "@/components/AmountInput";

export interface SupplierAttachment {
  name: string;
  url: string;
  size: number;
  type: string;
}

export interface SupplierRecord {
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

interface SupplierFormModalProps {
  open: boolean;
  initialSupplier?: SupplierRecord | null;
  onClose: () => void;
  onSaved: (supplier: SupplierRecord, mode: "create" | "edit") => void | Promise<void>;
  zIndexClass?: string;
}

export function SupplierFormModal({
  open,
  initialSupplier,
  onClose,
  onSaved,
  zIndexClass = "z-[60]",
}: SupplierFormModalProps) {
  const { t, locale } = useLanguage();
  const { arabicEnabled, countryProfile } = useWorkspace();
  const supMeta = getCountryFormMeta(countryProfile.code);
  const isAr = locale === "ar";
  const editingId = initialSupplier?.id ?? null;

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
  const [notes, setNotes] = useState("");
  const [attachments, setAttachments] = useState<SupplierAttachment[]>([]);
  const [uploadingFile, setUploadingFile] = useState(false);
  const [isDraggingFile, setIsDraggingFile] = useState(false);
  const [attachmentError, setAttachmentError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isActive, setIsActive] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    if (initialSupplier) {
      setType(initialSupplier.type);
      setName(initialSupplier.name);
      setNameAr(initialSupplier.nameAr ?? "");
      setCode(initialSupplier.supplierCode);
      setContactPerson(initialSupplier.contactPerson ?? "");
      setEmail(initialSupplier.email ?? "");
      setPhone(initialSupplier.phone ?? "");
      setVatNumber(initialSupplier.vatNumber ?? "");
      setCrNumber(initialSupplier.crNumber ?? "");
      setCity(initialSupplier.city ?? "");
      setAddress(initialSupplier.address ?? "");
      setPaymentTerms(String(initialSupplier.paymentTerms ?? 30));
      setOpeningBalance(String(Number(initialSupplier.openingBalance ?? 0)));
      setOpeningBalanceDate(
        initialSupplier.openingBalanceDate
          ? initialSupplier.openingBalanceDate.slice(0, 10)
          : ""
      );
      setBankName(initialSupplier.bankName ?? "");
      setAccountName(initialSupplier.accountName ?? "");
      setAccountNumber(initialSupplier.accountNumber ?? "");
      setIban(initialSupplier.iban ?? "");
      setSwiftCode(initialSupplier.swiftCode ?? "");
      setShowAccountDetails(
        Boolean(
          initialSupplier.bankName ||
            initialSupplier.accountName ||
            initialSupplier.accountNumber ||
            initialSupplier.iban ||
            initialSupplier.swiftCode
        )
      );
      setNotes(initialSupplier.notes ?? "");
      setAttachments(
        Array.isArray(initialSupplier.attachments) ? initialSupplier.attachments : []
      );
      setIsActive(initialSupplier.isActive);
    } else {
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
      setNotes("");
      setAttachments([]);
      setIsActive(true);
    }
    setAttachmentError(null);
    setError(null);
  }, [open, initialSupplier]);

  if (!open) return null;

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
          notes: notes.trim() || null,
          attachments,
          isActive,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to save supplier.");
        return;
      }
      await onSaved(data.supplier as SupplierRecord, editingId ? "edit" : "create");
      onClose();
    } catch {
      setError(isAr ? "حدث خطأ في الاتصال بالخادم" : "Network error while saving supplier.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className={`fixed inset-0 ${zIndexClass} flex items-center justify-center bg-slate-950/60 p-4`}>
      <form
        onSubmit={handleSave}
        className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-slate-200 pb-3">
          <div>
            <h3 className="text-lg font-bold text-slate-900">
              {editingId
                ? isAr
                  ? "تعديل مورد"
                  : "Edit Supplier"
                : isAr
                  ? "إضافة مورد"
                  : "Add Supplier"}
            </h3>
            <p className="mt-0.5 text-[11px] font-medium text-emerald-700">
              {isAr
                ? "مرتبط تلقائياً بدليل الحسابات ← 2100 — حسابات الدائنين / الموردين"
                : "Linked with Chart of Accounts → 2100 — Accounts payable / Supplier"}
              {initialSupplier?.accountCode ? ` (${initialSupplier.accountCode})` : ""}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {error && (
          <div className="mt-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
            {error}
          </div>
        )}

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
            <div className={arabicEnabled ? "" : "sm:col-span-2"}>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                {arabicEnabled ? (isAr ? "الاسم (إنجليزي)" : "Name (EN)") : "Supplier Name"} *
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            {arabicEnabled && (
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
            )}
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
                placeholder={supMeta.phonePlaceholder}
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
                {isAr ? `${supMeta.taxIdLabelAr} (اختياري)` : `${supMeta.taxIdLabel} (Optional)`}
              </label>
              <input
                type="text"
                value={vatNumber}
                onChange={(e) => setVatNumber(e.target.value)}
                placeholder={`${supMeta.taxIdPlaceholder} (${isAr ? "اختياري" : "Optional"})`}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                {isAr ? `${supMeta.regLabelAr} (اختياري)` : `${supMeta.regLabel} (Optional)`}
              </label>
              <input
                type="text"
                value={crNumber}
                onChange={(e) => setCrNumber(e.target.value)}
                placeholder={`${supMeta.regPlaceholder} (${isAr ? "اختياري" : "Optional"})`}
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
                placeholder={supMeta.cityPlaceholder}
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
                placeholder={supMeta.streetPlaceholder}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                {isAr ? "الرصيد الافتتاحي" : "Opening Balance"}
              </label>
              <AmountInput
                allowNegative
                value={openingBalance}
                onChange={(e) => setOpeningBalance(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-end font-mono text-sm"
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
            <div className="sm:col-span-2">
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
            onClick={onClose}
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
  );
}
