"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Save,
  ArrowLeft,
  FolderPlus,
  CheckCircle2,
  BookOpen,
  FileText,
  Plus,
} from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";
import { useWorkspace } from "@/components/WorkspaceProvider";
import { AmountInput } from "@/components/AmountInput";
import { SearchableSelect } from "@/components/SearchableSelect";
import {
  AccountFormModal,
  type ChartAccountRecord,
} from "@/components/accounting/AccountFormModal";
import {
  buildBankAndCashChoices,
  isCashOrBankAccount,
  type TreasuryAccountLite,
} from "@/lib/account-helpers";

interface InvoiceOption {
  id: string;
  invoiceNumber: string;
  supplierId: string;
  total: string | number;
  paidAmount: string | number;
}

export interface EditableSupplierPayment {
  id: string;
  paymentNumber: string;
  supplierId: string;
  purchaseInvoiceId: string | null;
  status: string;
  paymentMethod: string;
  paymentDate: string;
  amount: string | number;
  referenceNo: string | null;
  notes: string | null;
  treasuryAccountId?: string | null;
}

interface SavedPaymentSummary {
  kind: "SUPPLIER" | "LEDGER";
  number: string;
  accountId: string;
  accountLabel: string;
  bankLabel: string;
  amount: number;
  currency: string;
  journalEntryId?: string | null;
}

const METHODS = [
  { value: "BANK_TRANSFER", en: "Bank", ar: "بنك" },
  { value: "CASH", en: "Cash", ar: "نقدي" },
  { value: "CARD", en: "Card", ar: "بطاقة" },
  { value: "CHEQUE", en: "Cheque", ar: "شيك" },
];

export function PaymentVoucherForm({
  editingPayment = null,
  onSaved,
  onCancel,
}: {
  editingPayment?: EditableSupplierPayment | null;
  onSaved?: () => void | Promise<void>;
  onCancel?: () => void;
}) {
  const router = useRouter();
  const { t, locale } = useLanguage();
  const { workspace } = useWorkspace();
  const isAr = locale === "ar";
  const currency = workspace.defaultCurrency || "SAR";

  const [invoices, setInvoices] = useState<InvoiceOption[]>([]);
  const [treasuries, setTreasuries] = useState<TreasuryAccountLite[]>([]);
  const [accounts, setAccounts] = useState<ChartAccountRecord[]>([]);
  const [supplierLedgerLinks, setSupplierLedgerLinks] = useState<
    Record<string, string>
  >({});
  const [loadingData, setLoadingData] = useState(true);

  const [selectedAccountId, setSelectedAccountId] = useState("");
  const [purchaseInvoiceId, setPurchaseInvoiceId] = useState("");
  const [selectedDepositKey, setSelectedDepositKey] = useState("");
  const [depositManual, setDepositManual] = useState(false);
  const [paymentDate, setPaymentDate] = useState(
    editingPayment
      ? editingPayment.paymentDate.slice(0, 10)
      : new Date().toISOString().slice(0, 10)
  );
  const [amount, setAmount] = useState(
    editingPayment ? String(Number(editingPayment.amount)) : "0"
  );
  const [paymentMethod, setPaymentMethod] = useState(
    editingPayment?.paymentMethod || "BANK_TRANSFER"
  );
  const [status, setStatus] = useState(editingPayment?.status || "COMPLETED");
  const [referenceNo, setReferenceNo] = useState(
    editingPayment?.referenceNo || ""
  );
  const [notes, setNotes] = useState(editingPayment?.notes || "");

  const [showAddAccount, setShowAddAccount] = useState(false);
  const [savedSummary, setSavedSummary] = useState<SavedPaymentSummary | null>(
    null
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoadingData(true);
    try {
      const [payRes, coaRes] = await Promise.all([
        fetch("/api/purchases/payments", { cache: "no-store" }),
        fetch("/api/accounting/chart-of-accounts", { cache: "no-store" }),
      ]);
      const payData = await payRes.json().catch(() => ({}));
      const coaData = await coaRes.json().catch(() => ({}));

      setInvoices(Array.isArray(payData.invoices) ? payData.invoices : []);
      setTreasuries(
        Array.isArray(payData.treasuryAccounts) ? payData.treasuryAccounts : []
      );
      if (coaRes.ok && Array.isArray(coaData.accounts)) {
        setAccounts(coaData.accounts);
      }
      if (coaRes.ok && coaData.supplierLedgerLinks) {
        setSupplierLedgerLinks(coaData.supplierLedgerLinks);
        if (editingPayment) {
          setSelectedAccountId(
            coaData.supplierLedgerLinks[editingPayment.supplierId] ?? ""
          );
          setPurchaseInvoiceId(editingPayment.purchaseInvoiceId ?? "");
          if (editingPayment.treasuryAccountId) {
            setSelectedDepositKey(`treasury:${editingPayment.treasuryAccountId}`);
            setDepositManual(true);
          }
        }
      }
    } finally {
      setLoadingData(false);
    }
  }, [editingPayment]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  // Reverse map: ChartAccount.id -> Supplier.id
  const accountToSupplierId = useMemo(() => {
    const rev: Record<string, string> = {};
    for (const [sId, accId] of Object.entries(supplierLedgerLinks)) {
      rev[accId] = sId;
    }
    return rev;
  }, [supplierLedgerLinks]);

  const activePostingLedgers = useMemo(
    () => accounts.filter((a) => a.isActive && !a.isGroup),
    [accounts]
  );

  const accountByCode = useMemo(
    () => new Map(accounts.map((a) => [a.code, a])),
    [accounts]
  );

  const treasuryLinkedChartIds = useMemo(
    () =>
      new Set(
        treasuries
          .map((tr) => tr.chartAccountId)
          .filter((id): id is string => Boolean(id))
      ),
    [treasuries]
  );

  const isSupplierAccount = useCallback(
    (acc: ChartAccountRecord) =>
      Boolean(accountToSupplierId[acc.id]) || acc.parentCode === "2100",
    [accountToSupplierId]
  );

  const selectableAccounts = useMemo(
    () =>
      activePostingLedgers.filter(
        (acc) =>
          !isCashOrBankAccount(acc, treasuryLinkedChartIds, accountByCode)
      ),
    [activePostingLedgers, treasuryLinkedChartIds, accountByCode]
  );

  const { bankChoices, cashChoices } = useMemo(
    () => buildBankAndCashChoices(treasuries, activePostingLedgers, isAr),
    [treasuries, activePostingLedgers, isAr]
  );

  const activeDepositChoices = useMemo(() => {
    if (paymentMethod === "CASH") {
      return cashChoices.length > 0 ? cashChoices : bankChoices;
    }
    return bankChoices.length > 0 ? bankChoices : cashChoices;
  }, [paymentMethod, bankChoices, cashChoices]);

  useEffect(() => {
    if (activeDepositChoices.length === 0) return;
    const stillValid = activeDepositChoices.some(
      (c) => c.key === selectedDepositKey
    );
    if (!depositManual || !stillValid) {
      setSelectedDepositKey(activeDepositChoices[0].key);
      setDepositManual(false);
    }
  }, [activeDepositChoices, selectedDepositKey, depositManual]);

  const selectedDeposit = useMemo(
    () =>
      activeDepositChoices.find((c) => c.key === selectedDepositKey) ??
      activeDepositChoices[0] ??
      null,
    [activeDepositChoices, selectedDepositKey]
  );

  const selectedAccount = useMemo(
    () => selectableAccounts.find((a) => a.id === selectedAccountId) ?? null,
    [selectableAccounts, selectedAccountId]
  );

  const linkedSupplierId = accountToSupplierId[selectedAccountId] ?? "";

  const availableInvoices = useMemo(() => {
    if (linkedSupplierId) {
      return invoices.filter((i) => i.supplierId === linkedSupplierId);
    }
    if (!selectedAccountId) {
      return invoices;
    }
    return [];
  }, [invoices, linkedSupplierId, selectedAccountId]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSavedSummary(null);

    if (!selectedAccountId) {
      setError(isAr ? "يرجى اختيار الحساب." : "Please select an account.");
      return;
    }

    const numAmount = Number(amount);
    if (!Number.isFinite(numAmount) || numAmount <= 0) {
      setError(
        isAr
          ? "يجب أن يكون المبلغ أكبر من صفر."
          : "Amount must be greater than zero."
      );
      return;
    }

    const resolvedPaidFromChartId = selectedDeposit?.chartAccountId || "";
    if (!resolvedPaidFromChartId && !linkedSupplierId) {
      setError(
        isAr
          ? "يرجى اختيار البنك أو حساب النقدية."
          : "Please select a Bank / Cash account."
      );
      return;
    }

    setSaving(true);
    try {
      // Path 1: Linked Supplier Payment (or Editing an existing Supplier Payment)
      if (linkedSupplierId || editingPayment) {
        const targetSupplierId =
          linkedSupplierId || editingPayment?.supplierId || "";
        if (!targetSupplierId) {
          setError(
            isAr
              ? "تعذر ربط الحساب بمورد."
              : "Could not resolve linked supplier for this payment."
          );
          return;
        }
        const url = editingPayment
          ? `/api/purchases/payments/${editingPayment.id}`
          : "/api/purchases/payments";
        const res = await fetch(url, {
          method: editingPayment ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            paymentNumber: editingPayment?.paymentNumber ?? null,
            supplierId: targetSupplierId,
            purchaseInvoiceId: purchaseInvoiceId || null,
            treasuryAccountId: selectedDeposit?.treasuryId || null,
            paidFromAccountId: resolvedPaidFromChartId || null,
            currency,
            amount: numAmount,
            paymentMethod,
            status,
            paymentDate,
            referenceNo: referenceNo.trim() || null,
            notes: notes.trim() || null,
          }),
        });
        const json = await res.json();
        if (!res.ok) {
          setError(
            json.error ||
              (isAr ? "فشل حفظ الدفعة" : "Failed to save payment.")
          );
          return;
        }

        if (onSaved) {
          await onSaved();
          return;
        }

        setSavedSummary({
          kind: "SUPPLIER",
          number: json.payment?.paymentNumber ?? "SP",
          accountId: selectedAccountId,
          accountLabel: selectedAccount
            ? `${selectedAccount.code} ${selectedAccount.name}`
            : "",
          bankLabel: selectedDeposit?.label ?? "",
          amount: numAmount,
          currency,
          journalEntryId: json.payment?.journalEntry?.id ?? null,
        });
        setAmount("0");
        setPurchaseInvoiceId("");
        setReferenceNo("");
        setNotes("");
        return;
      }

      // Path 2: General Ledger Payment (Expenses, Liabilities, Drawings/Equity, Assets, etc.)
      if (resolvedPaidFromChartId === selectedAccountId) {
        setError(
          isAr
            ? "لا يمكن أن يكون الحساب المدفوع له وحساب البنك/النقدية نفس الحساب."
            : "Account and Bank / Cash account cannot be the same."
        );
        return;
      }

      const accLabel = selectedAccount
        ? `${selectedAccount.code} ${selectedAccount.name}`
        : "Ledger Account";
      const bankLabel = selectedDeposit?.label ?? "Bank / Cash";
      const desc = notes.trim()
        ? `Payment to ${accLabel} — ${notes.trim()}`
        : `Payment to ${accLabel} from ${bankLabel}`;

      const res = await fetch("/api/accounting/journal-entries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          entryDate: paymentDate,
          currency,
          referenceNo: referenceNo.trim() || null,
          sourceType: "PAYMENT",
          description: desc,
          status: status === "COMPLETED" ? "POSTED" : "DRAFT",
          notes: `Method: ${paymentMethod} (${bankLabel})${notes.trim() ? ` | ${notes.trim()}` : ""}`,
          lines: [
            {
              accountId: selectedAccountId,
              description: `Paid to ${accLabel}`,
              debit: numAmount,
              credit: 0,
            },
            {
              accountId: resolvedPaidFromChartId,
              description: `Paid from ${bankLabel}`,
              debit: 0,
              credit: numAmount,
            },
          ],
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(
          json.error ||
            (isAr ? "فشل حفظ سند الصرف." : "Failed to save payment voucher.")
        );
        return;
      }

      if (onSaved) {
        await onSaved();
        return;
      }

      setSavedSummary({
        kind: "LEDGER",
        number: json.entry?.entryNumber ?? "",
        accountId: selectedAccountId,
        accountLabel: accLabel,
        bankLabel,
        amount: numAmount,
        currency,
        journalEntryId: json.entry?.id ?? null,
      });
      setAmount("0");
      setReferenceNo("");
      setNotes("");
    } catch {
      setError(
        isAr
          ? "حدث خطأ أثناء حفظ سند الصرف."
          : "Network error while saving payment voucher."
      );
    } finally {
      setSaving(false);
    }
  };

  const resetForNext = () => {
    setSavedSummary(null);
    setSelectedAccountId("");
    setPurchaseInvoiceId("");
    setAmount("0");
    setReferenceNo("");
    setNotes("");
    setError(null);
  };

  return (
    <>
      <form onSubmit={handleSubmit} className="space-y-6">
        {!editingPayment && (
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-slate-900">
                {isAr ? "تسجيل سند صرف" : "Record Payment Voucher"}
              </h1>
              <p className="mt-1 text-base text-slate-600">
                {isAr
                  ? "تسجيل مدفوعات لمورد أو أي حساب أستاذ عام."
                  : "Log a payment to any Account or Supplier."}
              </p>
            </div>

            <button
              type="button"
              onClick={() =>
                onCancel ? onCancel() : router.push("/purchases/payments")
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
                      ? `تم تسجيل سند الصرف ${savedSummary.number} بنجاح`
                      : `Payment Voucher ${savedSummary.number} recorded`}
                  </p>
                  <p className="text-xs text-emerald-900">
                    <span className="font-mono font-semibold">
                      {savedSummary.currency} {savedSummary.amount.toFixed(2)}
                    </span>{" "}
                    · Dr{" "}
                    <span className="font-medium">
                      {savedSummary.accountLabel}
                    </span>{" "}
                    → Cr{" "}
                    <span className="font-medium">
                      {savedSummary.bankLabel}
                    </span>
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Link
                  href={`/accounting/ledger?accountId=${savedSummary.accountId}`}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-300 bg-white px-3 py-1.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-100"
                >
                  <BookOpen className="h-3.5 w-3.5" />
                  <span>
                    {isAr ? "عرض كشف الحساب" : "View Account Statement"}
                  </span>
                </Link>
                {savedSummary.journalEntryId && (
                  <Link
                    href={`/accounting/journal-entries/${savedSummary.journalEntryId}/edit`}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <FileText className="h-3.5 w-3.5" />
                    <span>{isAr ? "عرض القيد" : "View Voucher"}</span>
                  </Link>
                )}
                <Link
                  href="/purchases/payments"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <span>{isAr ? "قائمة المدفوعات" : "Payments List"}</span>
                </Link>
                <button
                  type="button"
                  onClick={resetForNext}
                  className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>{isAr ? "سند صرف جديد" : "Another Payment"}</span>
                </button>
              </div>
            </div>
          </div>
        )}

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {/* Account Selection */}
            <div>
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <label className="text-sm font-semibold text-slate-700">
                  {isAr ? "الحساب" : "Account"}{" "}
                  <span className="text-rose-500">*</span>
                </label>
                <button
                  type="button"
                  onClick={() => setShowAddAccount(true)}
                  className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 hover:bg-emerald-100 cursor-pointer"
                >
                  <FolderPlus className="h-3.5 w-3.5" />
                  <span>{isAr ? "+ إضافة حساب" : "+ Add Account"}</span>
                </button>
              </div>

              <SearchableSelect
                value={selectedAccountId}
                onChange={(val) => {
                  setSelectedAccountId(val);
                  setPurchaseInvoiceId("");
                  setSavedSummary(null);
                }}
                disabled={loadingData || Boolean(editingPayment)}
                placeholder={
                  isAr ? "ابحث باسم أو رمز الحساب..." : "Search any account..."
                }
                options={selectableAccounts.map((acc) => {
                  const tag = isSupplierAccount(acc)
                    ? isAr
                      ? "مورد"
                      : "Supplier"
                    : acc.accountType;
                  return {
                    value: acc.id,
                    label: `${acc.code} — ${isAr && acc.nameAr ? acc.nameAr : acc.name} (${tag})`,
                    keywords: `${acc.code} ${acc.name} ${acc.nameAr ?? ""} ${acc.accountType} ${tag}`,
                  };
                })}
                className="py-2 text-base"
              />
            </div>

            {/* Purchase Invoice # (Optional) */}
            <div>
              <label className="mb-2 block text-sm font-semibold text-slate-700">
                {isAr
                  ? "فاتورة المشتريات # (اختياري)"
                  : "Purchase Invoice # (Optional)"}
              </label>
              <SearchableSelect
                value={purchaseInvoiceId}
                onChange={(nextInvId) => {
                  setPurchaseInvoiceId(nextInvId);
                  const inv = invoices.find((i) => i.id === nextInvId);
                  if (inv) {
                    if (!selectedAccountId) {
                      const mappedAccId = supplierLedgerLinks[inv.supplierId];
                      if (mappedAccId) setSelectedAccountId(mappedAccId);
                    }
                    if (!referenceNo.trim()) {
                      setReferenceNo(inv.invoiceNumber);
                    }
                    if (!editingPayment && Number(amount) === 0) {
                      const rem = Math.max(
                        0,
                        Number(inv.total) - Number(inv.paidAmount)
                      );
                      setAmount(
                        (rem > 0 ? rem : Number(inv.total) || 0).toFixed(2)
                      );
                    }
                  }
                }}
                disabled={
                  loadingData ||
                  Boolean(selectedAccountId && !linkedSupplierId)
                }
                placeholder={
                  selectedAccountId && !linkedSupplierId
                    ? isAr
                      ? "اختياري (لفواتير الموردين فقط)"
                      : "Optional (Supplier payments only)"
                    : isAr
                      ? "ربط بفاتورة مشتريات (اختياري)..."
                      : "Apply to Purchase Invoice (Optional)..."
                }
                options={availableInvoices.map((i) => {
                  const due = Math.max(
                    0,
                    Number(i.total) - Number(i.paidAmount)
                  );
                  return {
                    value: i.id,
                    label: `${i.invoiceNumber} — ${currency} ${due.toFixed(2)} due`,
                    keywords: i.invoiceNumber,
                  };
                })}
                className="py-2 text-base"
              />
            </div>

            {/* Date */}
            <div>
              <label className="mb-1.5 block text-sm font-medium text-slate-700">
                {isAr ? "التاريخ" : "Date"}
              </label>
              <input
                type="date"
                value={paymentDate}
                onChange={(e) => setPaymentDate(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            {/* Amount (company default currency badge, no Currency dropdown) */}
            <div>
              <label className="mb-1.5 block text-sm font-medium text-slate-700">
                {isAr ? "المبلغ" : "Amount"}{" "}
                <span className="text-rose-500">*</span>
                <span className="ms-2 rounded bg-slate-100 px-1.5 py-0.5 font-mono text-xs font-semibold text-slate-600">
                  {currency}
                </span>
              </label>
              <AmountInput
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-end font-mono text-sm"
              />
            </div>

            {/* Payment Method (Bank instead of Bank Transfer) */}
            <div>
              <label className="mb-1.5 block text-sm font-medium text-slate-700">
                {isAr ? "طريقة الدفع" : "Payment Method"}
              </label>
              <select
                value={paymentMethod}
                onChange={(e) => {
                  setPaymentMethod(e.target.value);
                  setDepositManual(false);
                }}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                {METHODS.map((m) => (
                  <option key={m.value} value={m.value}>
                    {isAr ? m.ar : m.en}
                  </option>
                ))}
              </select>
            </div>

            {/* Banks / Cash Account Selector */}
            <div>
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <label className="block text-sm font-medium text-slate-700">
                  {paymentMethod === "CASH"
                    ? isAr
                      ? "الصندوق / الخزينة"
                      : "Cash Account"
                    : isAr
                      ? "البنك (اختر البنك)"
                      : "Bank (Select Bank)"}{" "}
                  <span className="text-rose-500">*</span>
                </label>
                <Link
                  href="/finance/accounts"
                  className="text-xs font-medium text-[#2b58c8] hover:underline"
                >
                  {isAr ? "إدارة البنوك" : "Manage Banks"}
                </Link>
              </div>
              <SearchableSelect
                value={selectedDeposit?.key ?? ""}
                onChange={(val) => {
                  setDepositManual(true);
                  setSelectedDepositKey(val);
                }}
                disabled={loadingData || activeDepositChoices.length === 0}
                placeholder={
                  paymentMethod === "CASH"
                    ? isAr
                      ? "اختر حساب النقدية..."
                      : "Select cash account..."
                    : isAr
                      ? "اختر البنك من القائمة..."
                      : "Select bank from list..."
                }
                options={activeDepositChoices.map((c) => ({
                  value: c.key,
                  label: c.label,
                  keywords: c.keywords,
                }))}
                className="py-2 text-sm"
              />
            </div>

            {/* Reference # */}
            <div>
              <label className="mb-1.5 block text-sm font-medium text-slate-700">
                {isAr ? "رقم المرجع" : "Reference #"}
              </label>
              <input
                type="text"
                value={referenceNo}
                onChange={(e) => setReferenceNo(e.target.value)}
                placeholder={
                  isAr
                    ? "رقم الشيك / التحويل / المرجع..."
                    : "Cheque #, Transfer Ref, or Payment Ref..."
                }
                className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm"
              />
            </div>

            {/* Status */}
            <div>
              <label className="mb-1.5 block text-sm font-medium text-slate-700">
                {isAr ? "الحالة" : "Status"}
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                <option value="COMPLETED">
                  {isAr ? "مكتمل" : "Completed"}
                </option>
                <option value="PENDING">
                  {isAr ? "قيد الانتظار" : "Pending"}
                </option>
              </select>
            </div>

            {/* Notes */}
            <div className="sm:col-span-2">
              <label className="mb-1.5 block text-sm font-medium text-slate-700">
                {isAr ? "ملاحظات / البيان" : "Notes"}
              </label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder={
                  isAr
                    ? "تفاصيل إضافية..."
                    : "Optional narration or notes..."
                }
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-5">
            <div className="text-xs text-slate-500">
              {selectedAccount && selectedDeposit && (
                <span>
                  <span className="font-semibold text-slate-700">
                    {isAr ? "القيد:" : "Posting:"}
                  </span>{" "}
                  Dr {selectedAccount.code} {selectedAccount.name} → Cr{" "}
                  {selectedDeposit.label}
                </span>
              )}
            </div>
            <div className="flex items-center gap-2">
              {onCancel && (
                <button
                  type="button"
                  onClick={onCancel}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                >
                  {t.common.cancel}
                </button>
              )}
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60 cursor-pointer"
              >
                <Save className="h-4 w-4" />
                <span>
                  {saving
                    ? t.common.saving
                    : isAr
                      ? "حفظ سند الصرف"
                      : "Save Payment"}
                </span>
              </button>
            </div>
          </div>
        </div>
      </form>

      <AccountFormModal
        open={showAddAccount}
        accounts={accounts}
        preset={{ accountType: "EXPENSE", accountLevel: "SUB" }}
        onClose={() => setShowAddAccount(false)}
        onSaved={async (createdAcc) => {
          await loadData();
          if (!createdAcc.isGroup) {
            setSelectedAccountId(createdAcc.id);
            setPurchaseInvoiceId("");
            setSavedSummary(null);
          }
        }}
      />
    </>
  );
}
