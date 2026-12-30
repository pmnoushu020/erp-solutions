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
  FolderPlus,
  BookOpen,
} from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";
import { useWorkspace } from "@/components/WorkspaceProvider";
import { formatCurrency } from "@/lib/format";
import { AmountInput } from "@/components/AmountInput";
import { SearchableSelect } from "@/components/SearchableSelect";
import { useQuickNewVoucher } from "@/hooks/useQuickNewVoucher";
import {
  AccountFormModal,
  type ChartAccountRecord,
} from "@/components/accounting/AccountFormModal";
import {
  buildBankAndCashChoices,
  isCashOrBankAccount,
  type TreasuryAccountLite,
} from "@/lib/account-helpers";
import {
  SupplierPaymentReceiptModal,
  type ReceiptPaymentData,
} from "@/components/purchases/SupplierPaymentReceiptModal";

interface SupplierOption {
  id: string;
  name: string;
  nameAr: string | null;
  supplierCode?: string | null;
  phone?: string | null;
  vatNumber?: string | null;
  address?: string | null;
  city?: string | null;
}

interface InvoiceOption {
  id: string;
  invoiceNumber: string;
  supplierId: string;
  total: string | number;
  paidAmount: string | number;
}

interface TreasuryOption extends TreasuryAccountLite {
  currentBalance: string | number;
}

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

interface LedgerPaymentEntry {
  id: string;
  entryNumber: string;
  entryDate: string;
  referenceNo: string | null;
  description: string | null;
  notes: string | null;
  status: string;
  totalDebit: string | number;
  lines: Array<{
    id: string;
    debit: string | number;
    credit: string | number;
    account: { id: string; code: string; name: string; nameAr: string | null };
  }>;
}

interface UnifiedPaymentRow {
  rowKey: string;
  kind: "SUPPLIER" | "LEDGER";
  number: string;
  payeeName: string;
  accountId: string | null;
  invoiceNumber: string | null;
  methodCode: string;
  methodLabel: string;
  date: string;
  amount: number;
  status: string;
  journalEntryId: string | null;
  journalEntryNumber: string | null;
  rawSupplierPayment?: PaymentRecord;
  rawLedgerEntry?: LedgerPaymentEntry;
}

const METHODS = [
  { value: "BANK_TRANSFER", en: "Bank", ar: "بنك" },
  { value: "CASH", en: "Cash", ar: "نقدي" },
  { value: "CARD", en: "Card", ar: "بطاقة" },
  { value: "CHEQUE", en: "Cheque", ar: "شيك" },
];

function extractMethodFromNotes(notes: string | null): string {
  if (!notes) return "BANK_TRANSFER";
  if (/Method:\s*CASH/i.test(notes)) return "CASH";
  if (/Method:\s*CARD/i.test(notes)) return "CARD";
  if (/Method:\s*CHEQUE/i.test(notes)) return "CHEQUE";
  return "BANK_TRANSFER";
}

function formatMethodLabel(code: string, isAr: boolean): string {
  const m = METHODS.find((item) => item.value === code);
  if (m) return isAr ? m.ar : m.en;
  return code;
}

export default function SuppliersPaymentsPage() {
  const { t, locale } = useLanguage();
  const { workspace } = useWorkspace();
  const isAr = locale === "ar";
  const currency = workspace.defaultCurrency || "SAR";

  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [ledgerPayments, setLedgerPayments] = useState<LedgerPaymentEntry[]>([]);
  const [suppliers, setSuppliers] = useState<SupplierOption[]>([]);
  const [invoices, setInvoices] = useState<InvoiceOption[]>([]);
  const [treasuries, setTreasuries] = useState<TreasuryOption[]>([]);
  const [accounts, setAccounts] = useState<ChartAccountRecord[]>([]);
  const [supplierLedgerLinks, setSupplierLedgerLinks] = useState<
    Record<string, string>
  >({});

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [showStats, setShowStats] = useState(false);
  const [showAdvanced, setShowAdvanced] = useState(false);

  // Filters draft & applied
  const [draftInvoiceNo, setDraftInvoiceNo] = useState("");
  const [draftPaymentNo, setDraftPaymentNo] = useState("");
  const [draftAccountId, setDraftAccountId] = useState("");
  const [draftMethod, setDraftMethod] = useState("");
  const [draftStatus, setDraftStatus] = useState("");
  const [draftDateFrom, setDraftDateFrom] = useState("");
  const [draftDateTo, setDraftDateTo] = useState("");

  const [applied, setApplied] = useState({
    invoiceNo: "",
    paymentNo: "",
    accountId: "",
    method: "",
    status: "",
    dateFrom: "",
    dateTo: "",
  });

  // Add/Edit Modal state
  const [showModal, setShowModal] = useState(false);
  const [showAddAccount, setShowAddAccount] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [paymentNumber, setPaymentNumber] = useState("");
  const [selectedAccountId, setSelectedAccountId] = useState("");
  const [purchaseInvoiceId, setPurchaseInvoiceId] = useState("");
  const [selectedDepositKey, setSelectedDepositKey] = useState("");
  const [depositManual, setDepositManual] = useState(false);
  const [amount, setAmount] = useState("0");
  const [paymentMethod, setPaymentMethod] = useState("BANK_TRANSFER");
  const [status, setStatus] = useState("COMPLETED");
  const [paymentDate, setPaymentDate] = useState(
    new Date().toISOString().slice(0, 10)
  );
  const [referenceNo, setReferenceNo] = useState("");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [viewingPayment, setViewingPayment] =
    useState<ReceiptPaymentData | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [payRes, coaRes] = await Promise.all([
        fetch("/api/purchases/payments", { cache: "no-store" }),
        fetch("/api/accounting/chart-of-accounts", { cache: "no-store" }),
      ]);
      const data = await payRes.json().catch(() => ({}));
      const coaData = await coaRes.json().catch(() => ({}));
      setPayments(Array.isArray(data.payments) ? data.payments : []);
      setLedgerPayments(
        Array.isArray(data.ledgerPayments) ? data.ledgerPayments : []
      );
      setSuppliers(Array.isArray(data.suppliers) ? data.suppliers : []);
      setInvoices(Array.isArray(data.invoices) ? data.invoices : []);
      setTreasuries(
        Array.isArray(data.treasuryAccounts) ? data.treasuryAccounts : []
      );
      if (coaRes.ok && Array.isArray(coaData.accounts)) {
        setAccounts(coaData.accounts);
      }
      if (coaRes.ok && coaData.supplierLedgerLinks) {
        setSupplierLedgerLinks(coaData.supplierLedgerLinks);
      }
    } finally {
      setLoading(false);
    }
  }, []);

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

  const unifiedRows = useMemo<UnifiedPaymentRow[]>(() => {
    const supplierRows: UnifiedPaymentRow[] = payments.map((p) => ({
      rowKey: `sp:${p.id}`,
      kind: "SUPPLIER",
      number: p.paymentNumber,
      payeeName: isAr && p.supplier.nameAr ? p.supplier.nameAr : p.supplier.name,
      accountId: supplierLedgerLinks[p.supplierId] ?? null,
      invoiceNumber: p.purchaseInvoice?.invoiceNumber ?? null,
      methodCode: p.paymentMethod,
      methodLabel: formatMethodLabel(p.paymentMethod, isAr),
      date: p.paymentDate.slice(0, 10),
      amount: Number(p.amount),
      status: p.status,
      journalEntryId: p.journalEntry?.id ?? null,
      journalEntryNumber: p.journalEntry?.entryNumber ?? null,
      rawSupplierPayment: p,
    }));

    const ledgerRows: UnifiedPaymentRow[] = ledgerPayments.map((je) => {
      const debitLine = je.lines.find((l) => Number(l.debit) > 0) ?? je.lines[0];
      const acc = debitLine?.account;
      const mCode = extractMethodFromNotes(je.notes);
      return {
        rowKey: `je:${je.id}`,
        kind: "LEDGER",
        number: je.entryNumber,
        payeeName: acc
          ? `${acc.code} — ${isAr && acc.nameAr ? acc.nameAr : acc.name}`
          : je.description || je.entryNumber,
        accountId: acc?.id ?? null,
        invoiceNumber: je.referenceNo ?? null,
        methodCode: mCode,
        methodLabel: formatMethodLabel(mCode, isAr),
        date: je.entryDate.slice(0, 10),
        amount: Number(je.totalDebit),
        status: je.status === "POSTED" ? "COMPLETED" : je.status,
        journalEntryId: je.id,
        journalEntryNumber: je.entryNumber,
        rawLedgerEntry: je,
      };
    });

    return [...supplierRows, ...ledgerRows].sort((a, b) =>
      b.date.localeCompare(a.date)
    );
  }, [payments, ledgerPayments, supplierLedgerLinks, isAr]);

  const filtered = useMemo(() => {
    const invQ = applied.invoiceNo.trim().toLowerCase();
    const payQ = applied.paymentNo.trim().toLowerCase();
    return unifiedRows.filter((row) => {
      if (invQ && !(row.invoiceNumber?.toLowerCase().includes(invQ) ?? false)) {
        return false;
      }
      if (payQ && !row.number.toLowerCase().includes(payQ)) return false;
      if (applied.accountId && row.accountId !== applied.accountId) return false;
      if (applied.method && row.methodCode !== applied.method) return false;
      if (applied.status && row.status !== applied.status) return false;
      if (applied.dateFrom && row.date < applied.dateFrom) return false;
      if (applied.dateTo && row.date > applied.dateTo) return false;
      return true;
    });
  }, [unifiedRows, applied]);

  const handleSearch = () =>
    setApplied({
      invoiceNo: draftInvoiceNo,
      paymentNo: draftPaymentNo,
      accountId: draftAccountId,
      method: draftMethod,
      status: draftStatus,
      dateFrom: draftDateFrom,
      dateTo: draftDateTo,
    });

  const handleReset = () => {
    setDraftInvoiceNo("");
    setDraftPaymentNo("");
    setDraftAccountId("");
    setDraftMethod("");
    setDraftStatus("");
    setDraftDateFrom("");
    setDraftDateTo("");
    setApplied({
      invoiceNo: "",
      paymentNo: "",
      accountId: "",
      method: "",
      status: "",
      dateFrom: "",
      dateTo: "",
    });
  };

  const openAdd = () => {
    setEditingId(null);
    setPaymentNumber("");
    setSelectedAccountId("");
    setPurchaseInvoiceId("");
    setDepositManual(false);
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
    setSelectedAccountId(supplierLedgerLinks[p.supplierId] ?? "");
    setPurchaseInvoiceId(p.purchaseInvoiceId ?? "");
    setPaymentMethod(p.paymentMethod);
    if (p.treasuryAccountId) {
      setSelectedDepositKey(`treasury:${p.treasuryAccountId}`);
      setDepositManual(true);
    } else {
      setDepositManual(false);
    }
    setAmount(String(Number(p.amount)));
    setStatus(p.status);
    setPaymentDate(p.paymentDate.slice(0, 10));
    setReferenceNo(p.referenceNo ?? "");
    setNotes(p.notes ?? "");
    setError(null);
    setShowModal(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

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
      // Path 1: Supplier Payment (creates/updates SupplierPayment + Purchase Invoice allocation + Journal Entry)
      if (linkedSupplierId || editingId) {
        const targetSupplierId =
          linkedSupplierId ||
          payments.find((p) => p.id === editingId)?.supplierId ||
          "";
        if (!targetSupplierId) {
          setError(
            isAr
              ? "تعذر ربط الحساب بمورد للتعديل."
              : "Could not resolve linked supplier for this payment."
          );
          return;
        }
        const url = editingId
          ? `/api/purchases/payments/${editingId}`
          : "/api/purchases/payments";
        const res = await fetch(url, {
          method: editingId ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            paymentNumber: paymentNumber.trim() || null,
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
        setShowModal(false);
        await loadData();
        setNotice(isAr ? "تم حفظ سند الصرف." : "Payment saved.");
        setTimeout(() => setNotice(null), 3000);
        return;
      }

      // Path 2: General Ledger Payment (Expenses, Liabilities, Equity/Drawings, Assets, etc.)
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
      setShowModal(false);
      await loadData();
      setNotice(
        isAr
          ? `تم تسجيل سند الصرف ${json.entry?.entryNumber ?? ""}.`
          : `Payment voucher ${json.entry?.entryNumber ?? ""} saved.`
      );
      setTimeout(() => setNotice(null), 3500);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (row: UnifiedPaymentRow) => {
    if (!window.confirm(isAr ? "هل تريد حذف هذه الدفعة؟" : "Delete this payment?")) {
      return;
    }
    if (row.kind === "SUPPLIER" && row.rawSupplierPayment) {
      await fetch(`/api/purchases/payments/${row.rawSupplierPayment.id}`, {
        method: "DELETE",
      });
    } else if (row.kind === "LEDGER" && row.rawLedgerEntry) {
      await fetch(`/api/accounting/journal-entries/${row.rawLedgerEntry.id}`, {
        method: "DELETE",
      });
    }
    await loadData();
  };

  const totalPaid = filtered.reduce((sum, p) => sum + Number(p.amount), 0);

  return (
    <div>
      <div className={viewingPayment ? "no-print space-y-4" : "space-y-4"}>
        {/* Top Bar */}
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
              className="inline-flex items-center gap-1.5 rounded-xs bg-[#5cb071] px-4 py-2 text-sm font-semibold text-white hover:bg-[#4ea063] cursor-pointer"
            >
              <Plus className="h-4 w-4" strokeWidth={2.5} />
              <span>{isAr ? "إضافة دفعة" : "Add Payment"}</span>
            </button>
          </div>
        </div>

        {showStats && (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded-xs border border-slate-200 bg-white px-4 py-3 shadow-2xs">
              <p className="text-xs font-semibold uppercase text-slate-500">
                {isAr ? "عدد الدفعات" : "Payments Count"}
              </p>
              <p className="mt-1 text-xl font-bold text-slate-900">
                {filtered.length}
              </p>
            </div>
            <div className="rounded-xs border border-slate-200 bg-white px-4 py-3 shadow-2xs">
              <p className="text-xs font-semibold uppercase text-slate-500">
                {isAr ? "إجمالي المدفوع" : "Total Paid"}
              </p>
              <p className="mt-1 text-xl font-bold text-emerald-700">
                {formatCurrency(totalPaid, currency, locale)}
              </p>
            </div>
            <div className="rounded-xs border border-slate-200 bg-white px-4 py-3 shadow-2xs">
              <p className="text-xs font-semibold uppercase text-slate-500">
                {isAr ? "المكتملة" : "Completed"}
              </p>
              <p className="mt-1 text-xl font-bold text-sky-700">
                {filtered.filter((p) => p.status === "COMPLETED").length}
              </p>
            </div>
          </div>
        )}

        {notice && (
          <div className="inline-flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-800">
            <CheckCircle2 className="h-4 w-4" />
            {notice}
          </div>
        )}

        {/* Search Card */}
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
                  {isAr ? "رقم فاتورة المشتريات / المرجع" : "Purchase Invoice / Ref"}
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
                  {isAr ? "الحساب" : "Account"}
                </label>
                <SearchableSelect
                  value={draftAccountId}
                  onChange={(val) => setDraftAccountId(val)}
                  placeholder={isAr ? "أي حساب" : "Any Account"}
                  options={selectableAccounts.map((acc) => ({
                    value: acc.id,
                    label: `${acc.code} — ${isAr && acc.nameAr ? acc.nameAr : acc.name}`,
                    keywords: `${acc.code} ${acc.name} ${acc.nameAr ?? ""}`,
                  }))}
                />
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

        {/* Results Header */}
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
                  <th className="px-4 py-3 text-start">
                    {isAr ? "رقم الدفعة" : "Payment #"}
                  </th>
                  <th className="px-4 py-3 text-start">
                    {isAr ? "الحساب / المورد" : "Account / Payee"}
                  </th>
                  <th className="px-4 py-3 text-start">
                    {isAr ? "الفاتورة / المرجع" : "Invoice / Ref"}
                  </th>
                  <th className="px-4 py-3 text-start">
                    {isAr ? "الطريقة" : "Method"}
                  </th>
                  <th className="px-4 py-3 text-start">
                    {isAr ? "التاريخ" : "Date"}
                  </th>
                  <th className="px-4 py-3 text-end">
                    {isAr ? "المبلغ" : "Amount"}
                  </th>
                  <th className="px-4 py-3 text-center">
                    {isAr ? "الحالة" : "Status"}
                  </th>
                  <th className="px-4 py-3 text-end">{t.common.actions}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((row) => (
                  <tr key={row.rowKey} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-mono text-xs font-bold">
                      <div>{row.number}</div>
                      {row.journalEntryId &&
                        row.journalEntryNumber &&
                        row.journalEntryNumber !== row.number && (
                          <Link
                            href={`/accounting/journal-entries/${row.journalEntryId}/edit`}
                            title={
                              isAr
                                ? "عرض القيد المحاسبي"
                                : "View Journal Entry in Accounting"
                            }
                            className="mt-1 inline-block rounded bg-indigo-50 px-1.5 py-0.5 text-[10px] font-semibold text-indigo-700 hover:bg-indigo-100"
                          >
                            {row.journalEntryNumber}
                          </Link>
                        )}
                    </td>
                    <td className="px-4 py-3 font-medium">
                      <div className="flex items-center gap-2">
                        <span>{row.payeeName}</span>
                        {row.accountId && (
                          <Link
                            href={`/accounting/ledger?accountId=${row.accountId}`}
                            title={
                              isAr ? "عرض كشف الحساب" : "View Account Statement"
                            }
                            className="text-[#2b58c8] hover:text-blue-800"
                          >
                            <BookOpen className="h-3.5 w-3.5" />
                          </Link>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-600">
                      {row.invoiceNumber ?? "—"}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      {row.methodLabel}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      {row.date}
                    </td>
                    <td className="px-4 py-3 text-end font-bold text-emerald-700">
                      {formatCurrency(row.amount, currency, locale)}
                    </td>
                    <td className="px-4 py-3 text-center">
                      <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
                        {row.status}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-1.5">
                        {row.kind === "SUPPLIER" && row.rawSupplierPayment && (
                          <>
                            <button
                              type="button"
                              onClick={() =>
                                setViewingPayment(row.rawSupplierPayment!)
                              }
                              title={
                                isAr
                                  ? "طباعة إيصال الصرف"
                                  : "View / Print Payment Receipt"
                              }
                              className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50"
                            >
                              <Printer className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => openEdit(row.rawSupplierPayment!)}
                              className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50"
                            >
                              <Pencil className="h-4 w-4" />
                            </button>
                          </>
                        )}
                        {row.kind === "LEDGER" && row.journalEntryId && (
                          <Link
                            href={`/accounting/journal-entries/${row.journalEntryId}/edit`}
                            title={isAr ? "تعديل السند" : "View / Edit Voucher"}
                            className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50"
                          >
                            <Pencil className="h-4 w-4" />
                          </Link>
                        )}
                        <button
                          type="button"
                          onClick={() => void handleDelete(row)}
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

        {/* Add / Edit Payment Modal */}
        {showModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
            <form
              onSubmit={handleSave}
              className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl"
            >
              <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                <div>
                  <h3 className="text-lg font-bold text-slate-900">
                    {editingId
                      ? isAr
                        ? "تعديل دفعة"
                        : "Edit Payment"
                      : isAr
                        ? "إضافة سند صرف"
                        : "Record Payment Voucher"}
                  </h3>
                  <p className="text-xs text-slate-500">
                    {isAr
                      ? "تسجيل دفعة لمورد أو أي حساب أستاذ عام."
                      : "Log a payment to any Account or Supplier."}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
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

              <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                {/* Account * (no Cash/Bank Contra accounts, no small filter tabs) */}
                <div>
                  <div className="mb-1.5 flex items-center justify-between gap-2">
                    <label className="text-xs font-semibold text-slate-700">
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
                    required
                    value={selectedAccountId}
                    onChange={(val) => {
                      setSelectedAccountId(val);
                      setPurchaseInvoiceId("");
                    }}
                    disabled={Boolean(editingId)}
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
                  />
                </div>

                {/* Purchase Invoice # (Optional) */}
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700">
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
                          const mappedAccId =
                            supplierLedgerLinks[inv.supplierId];
                          if (mappedAccId) setSelectedAccountId(mappedAccId);
                        }
                        if (!referenceNo.trim()) {
                          setReferenceNo(inv.invoiceNumber);
                        }
                        if (!editingId && Number(amount) === 0) {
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
                    disabled={Boolean(selectedAccountId && !linkedSupplierId)}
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
                  />
                </div>

                {/* Date */}
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                    {isAr ? "التاريخ" : "Date"}
                  </label>
                  <input
                    type="date"
                    value={paymentDate}
                    onChange={(e) => setPaymentDate(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>

                {/* Amount * (company default currency badge, no Currency dropdown) */}
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700">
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
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700">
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

                {/* Paid From Bank / Cash Account */}
                <div>
                  <div className="mb-1.5 flex items-center justify-between gap-2">
                    <label className="block text-xs font-semibold text-slate-700">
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
                    disabled={activeDepositChoices.length === 0}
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
                  />
                </div>

                {/* Reference # */}
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700">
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
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700">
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
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                    {isAr ? "ملاحظات" : "Notes"}
                  </label>
                  <input
                    type="text"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder={
                      isAr
                        ? "تفاصيل إضافية للسند..."
                        : "Optional narration or notes..."
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4">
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
                <div className="flex gap-2">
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
                    className="inline-flex items-center gap-2 rounded-lg bg-[#5cb071] px-5 py-2 text-sm font-semibold text-white hover:bg-[#4ea063] disabled:opacity-60 cursor-pointer"
                  >
                    {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                    <span>{isAr ? "حفظ الدفعة" : "Save Payment"}</span>
                  </button>
                </div>
              </div>
            </form>
          </div>
        )}

        {/* Shared Native Add Account Modal */}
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
            }
          }}
        />
      </div>

      <SupplierPaymentReceiptModal
        payment={viewingPayment}
        treasuries={treasuries}
        onClose={() => setViewingPayment(null)}
      />
    </div>
  );
}
