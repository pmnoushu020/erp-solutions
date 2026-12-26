"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  Wallet,
  Landmark,
  Flag,
  PieChart,
  ChevronUp,
  ChevronDown,
  Pencil,
  Ban,
  CheckCircle2,
  ArrowLeftRight,
  BanknoteArrowUp,
  BanknoteArrowDown,
  Trash2,
  Loader2,
  X,
  ArrowLeft,
} from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";
import { useWorkspace } from "@/components/WorkspaceProvider";
import { formatCurrency } from "@/lib/format";
import {
  ActivityLogTab,
  PerformanceTab,
  SystemTransactionsTab,
  TransfersTab,
  type TreasuryAccountView,
  type TreasuryJournalLineItem,
  type TreasuryTransferItem,
  type TreasuryTxRecord,
} from "@/components/TreasuryDetailTabs";

interface ChartAccountOption {
  id: string;
  code: string;
  name: string;
  nameAr: string | null;
}

interface SupplierOption {
  id: string;
  name: string;
  nameAr: string | null;
}

type AccountRecord = TreasuryAccountView;
type TxRecord = TreasuryTxRecord;
type TransferItem = TreasuryTransferItem;

type DetailTab = "details" | "transactions" | "transfers" | "activity" | "performance";

const PERMISSION_LABELS: Record<string, { en: string; ar: string }> = {
  EVERYONE: { en: "Everyone", ar: "الجميع" },
  ONLY_ME: { en: "Only Me", ar: "أنا فقط" },
  SPECIFIC_USERS: { en: "Specific Users", ar: "مستخدمون محددون" },
};

export default function AccountDetailPage() {
  const params = useParams<{ id: string }>();
  const id = params?.id ?? "";
  const router = useRouter();
  const { locale, t } = useLanguage();
  const { workspace, activeCurrencies, arabicEnabled } = useWorkspace();
  const isAr = locale === "ar";
  const defaultCurrency = workspace.defaultCurrency || "SAR";

  const [account, setAccount] = useState<AccountRecord | null>(null);
  const [chartAccount, setChartAccount] = useState<ChartAccountOption | null>(null);
  const [chartAccounts, setChartAccounts] = useState<ChartAccountOption[]>([]);
  const [suppliers, setSuppliers] = useState<SupplierOption[]>([]);
  const [siblingIds, setSiblingIds] = useState<string[]>([]);
  const [incomes, setIncomes] = useState<TxRecord[]>([]);
  const [expenses, setExpenses] = useState<TxRecord[]>([]);
  const [transfers, setTransfers] = useState<TransferItem[]>([]);
  const [journalLines, setJournalLines] = useState<TreasuryJournalLineItem[]>([]);

  const [activeTab, setActiveTab] = useState<DetailTab>("details");
  const [showPerfBanner, setShowPerfBanner] = useState(false);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Modals
  const [showEditModal, setShowEditModal] = useState(false);
  const [showQuickTxModal, setShowQuickTxModal] = useState<"INCOME" | "EXPENSE" | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Edit form
  const [editName, setEditName] = useState("");
  const [editNameAr, setEditNameAr] = useState("");
  const [editCurrency, setEditCurrency] = useState(defaultCurrency);
  const [editOpening, setEditOpening] = useState("0");
  const [editNotes, setEditNotes] = useState("");
  const [editChartId, setEditChartId] = useState("");
  const [editOverdraft, setEditOverdraft] = useState(true);
  const [editDepositPerm, setEditDepositPerm] = useState("EVERYONE");
  const [editWithdrawPerm, setEditWithdrawPerm] = useState("EVERYONE");
  const [editViewPerm, setEditViewPerm] = useState("EVERYONE");
  const [editDefault, setEditDefault] = useState(false);

  // Quick Income / Expense form
  const [txDesc, setTxDesc] = useState("");
  const [txCategory, setTxCategory] = useState("");
  const [txSupplierId, setTxSupplierId] = useState("");
  const [txParty, setTxParty] = useState("");
  const [txAmount, setTxAmount] = useState("0");
  const [txTaxType, setTxTaxType] = useState<"EXCLUSIVE" | "INCLUSIVE" | "NO_TAX">("EXCLUSIVE");
  const [txTaxRate, setTxTaxRate] = useState("15");
  const [txPaymentMethod, setTxPaymentMethod] = useState("BANK_TRANSFER");
  const [txNotes, setTxNotes] = useState("");
  const [txDate, setTxDate] = useState(new Date().toISOString().slice(0, 10));

  const openQuickTx = (kind: "INCOME" | "EXPENSE") => {
    setTxDesc("");
    setTxCategory("");
    setTxSupplierId("");
    setTxParty("");
    setTxAmount("0");
    setTxTaxType("EXCLUSIVE");
    setTxTaxRate("15");
    setTxPaymentMethod(account?.type === "TREASURY" ? "CASH" : "BANK_TRANSFER");
    setTxNotes("");
    setTxDate(new Date().toISOString().slice(0, 10));
    setError(null);
    setShowQuickTxModal(kind);
  };

  const loadDetail = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/finance/accounts/${id}`, { cache: "no-store" });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Failed to load account.");
        return;
      }
      setAccount(json.account);
      setChartAccount(json.chartAccount ?? null);
      setChartAccounts(Array.isArray(json.chartAccounts) ? json.chartAccounts : []);
      setSuppliers(Array.isArray(json.suppliers) ? json.suppliers : []);
      setSiblingIds(Array.isArray(json.siblingIds) ? json.siblingIds : []);
      setIncomes(Array.isArray(json.incomes) ? json.incomes : []);
      setExpenses(Array.isArray(json.expenses) ? json.expenses : []);
      setTransfers(Array.isArray(json.transfers) ? json.transfers : []);
      setJournalLines(Array.isArray(json.journalLines) ? json.journalLines : []);
    } catch {
      setError("Network error while loading account.");
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void loadDetail();
  }, [loadDetail]);

  const perfTotals = useMemo(() => {
    const totalIn = incomes
      .filter((i) => i.status === "RECEIVED")
      .reduce((s, i) => s + Number(i.total), 0);
    const totalOut = expenses
      .filter((e) => e.status === "PAID")
      .reduce((s, e) => s + Number(e.total), 0);
    return { totalIn, totalOut, net: totalIn - totalOut };
  }, [incomes, expenses]);

  const openEditModal = () => {
    if (!account) return;
    setEditName(account.name);
    setEditNameAr(account.nameAr ?? "");
    setEditCurrency(account.currency || defaultCurrency);
    setEditOpening(String(Number(account.openingBalance)));
    setEditNotes(account.notes ?? "");
    setEditChartId(account.chartAccountId ?? "");
    setEditOverdraft(account.allowOverdraft !== false);
    setEditDepositPerm(account.depositPermission || "EVERYONE");
    setEditWithdrawPerm(account.withdrawPermission || "EVERYONE");
    setEditViewPerm(account.viewPermission || "EVERYONE");
    setEditDefault(account.isDefault);
    setShowEditModal(true);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!account) return;
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch(`/api/finance/accounts/${account.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: editName.trim(),
          nameAr: editNameAr.trim() || null,
          currency: editCurrency,
          openingBalance: Number(editOpening) || 0,
          notes: editNotes.trim() || null,
          chartAccountId: editChartId || null,
          allowOverdraft: editOverdraft,
          depositPermission: editDepositPerm,
          withdrawPermission: editWithdrawPerm,
          viewPermission: editViewPerm,
          isDefault: editDefault,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Failed to update account.");
        return;
      }
      setShowEditModal(false);
      await loadDetail();
      setNotice(isAr ? "تم تحديث الحساب." : "Account updated.");
      setTimeout(() => setNotice(null), 3000);
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleActive = async () => {
    if (!account) return;
    setSubmitting(true);
    try {
      const res = await fetch(`/api/finance/accounts/${account.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: !account.isActive }),
      });
      if (res.ok) {
        await loadDetail();
        setNotice(
          !account.isActive
            ? isAr
              ? "تم تفعيل الحساب."
              : "Account activated."
            : isAr
              ? "تم تعطيل الحساب."
              : "Account deactivated."
        );
        setTimeout(() => setNotice(null), 3000);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleQuickTxSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!account || !showQuickTxModal) return;
    setSubmitting(true);
    setError(null);
    try {
      const isIncome = showQuickTxModal === "INCOME";
      const endpoint = isIncome ? "/api/finance/incomes" : "/api/finance/expenses";
      const selectedSup = suppliers.find((s) => s.id === txSupplierId);
      const payload = isIncome
        ? {
            treasuryAccountId: account.id,
            description: txDesc.trim(),
            category: txCategory.trim() || null,
            payer: txParty.trim() || null,
            amount: Number(txAmount) || 0,
            taxRate: Number(txTaxRate) || 0,
            currency: account.currency,
            incomeDate: txDate,
            paymentMethod: txPaymentMethod,
            notes: txNotes.trim() || null,
            status: "RECEIVED",
          }
        : {
            treasuryAccountId: account.id,
            description: txDesc.trim(),
            category: txCategory.trim() || null,
            supplierId: txSupplierId || null,
            vendor: (selectedSup?.name || txParty.trim()) || null,
            amount: Number(txAmount) || 0,
            taxType: txTaxType,
            taxRate: txTaxType === "NO_TAX" ? 0 : Number(txTaxRate) || 0,
            currency: account.currency,
            expenseDate: txDate,
            paymentMethod: txPaymentMethod,
            notes: txNotes.trim() || null,
            status: "PAID",
          };
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Failed to record transaction.");
        return;
      }
      setShowQuickTxModal(null);
      await loadDetail();
      setNotice(
        isIncome
          ? isAr
            ? "تم تسجيل الإيراد."
            : "Income recorded."
          : isAr
            ? "تم تسجيل المصروف."
            : "Expense recorded."
      );
      setTimeout(() => setNotice(null), 3000);
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!account) return;
    if (account.isDefault) {
      setError(
        isAr
          ? "لا يمكن حذف الخزينة الرئيسية الافتراضية."
          : "Cannot delete the Primary default account."
      );
      return;
    }
    if (
      !window.confirm(
        isAr ? `هل تريد حذف "${account.name}"؟` : `Delete "${account.name}"?`
      )
    ) {
      return;
    }
    const res = await fetch(`/api/finance/accounts/${account.id}`, {
      method: "DELETE",
    });
    if (res.ok) {
      router.push("/finance/accounts");
    } else {
      const json = await res.json();
      setError(json.error || "Failed to delete account.");
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center gap-2 rounded-xs border border-slate-200 bg-white p-12 text-sm text-slate-500">
        <Loader2 className="h-4 w-4 animate-spin" />
        <span>{t.common.loading}</span>
      </div>
    );
  }

  if (!account) {
    return (
      <div className="rounded-xs border border-slate-200 bg-white p-10 text-center">
        <p className="text-sm text-slate-600">
          {error || (isAr ? "الحساب غير موجود." : "Account not found.")}
        </p>
        <Link
          href="/finance/accounts"
          className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-blue-600 hover:underline"
        >
          <ArrowLeft className="h-4 w-4 rtl:rotate-180" />
          <span>{isAr ? "العودة إلى الخزائن والحسابات" : "Back to Treasuries & Bank Accounts"}</span>
        </Link>
      </div>
    );
  }

  const curr = account.currency || defaultCurrency;
  const currentIdx = siblingIds.indexOf(account.id);
  const prevId = currentIdx > 0 ? siblingIds[currentIdx - 1] : null;
  const nextId =
    currentIdx >= 0 && currentIdx < siblingIds.length - 1
      ? siblingIds[currentIdx + 1]
      : null;

  const ledgerDisplay = chartAccount
    ? `${isAr && chartAccount.nameAr ? chartAccount.nameAr : chartAccount.name} #${chartAccount.code}`
    : `${isAr && account.nameAr ? account.nameAr : account.name} #${account.accountCode}`;

  const permLabel = (code: string) => {
    const item = PERMISSION_LABELS[code] ?? PERMISSION_LABELS.EVERYONE;
    return isAr ? item.ar : item.en;
  };

  return (
    <div className="-m-4 min-h-[calc(100vh-4rem)] bg-[#eef2f6] sm:-m-6">
      {/* Top Account Header Bar matching screenshot */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 bg-white px-5 py-3 shadow-2xs">
        <div className="flex flex-wrap items-center gap-5">
          <div className="flex items-start gap-3">
            <Link
              href="/finance/accounts"
              className="mt-1 rounded-xs p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              title={isAr ? "العودة" : "Back"}
            >
              <ArrowLeft className="h-4 w-4 rtl:rotate-180" />
            </Link>
            <div
              className={`mt-0.5 flex h-9 w-9 items-center justify-center rounded-md ${
                account.type === "BANK_ACCOUNT"
                  ? "bg-emerald-50 text-[#5cb071]"
                  : "bg-blue-50 text-[#2b58c8]"
              }`}
            >
              {account.type === "BANK_ACCOUNT" ? (
                <Landmark className="h-5 w-5" />
              ) : (
                <Wallet className="h-5 w-5" />
              )}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base font-bold text-slate-900">
                  {isAr && account.nameAr ? account.nameAr : account.name}
                </h1>
                {account.isDefault && (
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#2b58c8]">
                    <Flag className="h-3.5 w-3.5 fill-current" />
                    <span>{isAr ? "رئيسي" : "Primary"}</span>
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-500">
                {isAr ? "حساب الأستاذ:" : "Ledger Account:"}{" "}
                <Link
                  href="/accounting/chart-of-accounts"
                  className="text-slate-600 underline hover:text-blue-600"
                >
                  {ledgerDisplay}
                </Link>
              </p>
            </div>
          </div>

          <div className="hidden h-8 w-px bg-slate-200 sm:block" />

          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700">
            <span
              className={`h-2 w-2 rounded-full ${
                account.isActive ? "bg-emerald-500" : "bg-slate-400"
              }`}
            />
            <span>
              {account.isActive
                ? isAr
                  ? "نشط"
                  : "Active"
                : isAr
                  ? "معطّل"
                  : "Inactive"}
            </span>
          </span>
        </div>

        <div className="flex items-center gap-3">
          <div className="border-s-2 border-rose-600 ps-3 text-end">
            <p className="text-base font-bold leading-tight text-slate-900">
              {Number(account.currentBalance).toFixed(2)}
            </p>
            <p className="text-xs font-medium text-slate-500">{curr}</p>
          </div>

          <button
            type="button"
            onClick={() => setShowPerfBanner((v) => !v)}
            className={`inline-flex h-9 w-9 items-center justify-center rounded-xs border transition ${
              showPerfBanner
                ? "border-blue-500 bg-blue-50 text-blue-700"
                : "border-slate-200 bg-slate-100 text-slate-700 hover:bg-slate-200"
            }`}
            title={isAr ? "ملخص الأداء" : "Performance Summary"}
          >
            <PieChart className="h-4 w-4" />
          </button>

          <div className="inline-flex items-center overflow-hidden rounded-xs border border-slate-200 bg-slate-100">
            <button
              type="button"
              disabled={!prevId}
              onClick={() => prevId && router.push(`/finance/accounts/${prevId}`)}
              className="p-2 text-slate-600 hover:bg-slate-200 disabled:opacity-40"
              title={isAr ? "الحساب السابق" : "Previous account"}
            >
              <ChevronUp className="h-4 w-4" />
            </button>
            <button
              type="button"
              disabled={!nextId}
              onClick={() => nextId && router.push(`/finance/accounts/${nextId}`)}
              className="border-s border-slate-200 p-2 text-slate-600 hover:bg-slate-200 disabled:opacity-40"
              title={isAr ? "الحساب التالي" : "Next account"}
            >
              <ChevronDown className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      <div className="space-y-4 p-4 sm:p-6">
        {error && (
          <div className="rounded-xs border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm text-rose-700">
            {error}
          </div>
        )}
        {notice && (
          <div className="inline-flex items-center gap-2 rounded-xs border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm font-medium text-emerald-800">
            <CheckCircle2 className="h-4 w-4" />
            <span>{notice}</span>
          </div>
        )}

        {showPerfBanner && (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded-xs border border-slate-200 bg-white p-4 shadow-2xs">
              <p className="text-xs text-slate-500">{isAr ? "إجمالي الإيداعات / الإيرادات" : "Total Deposits / Incomes"}</p>
              <p className="mt-1 text-base font-bold text-emerald-700">
                {formatCurrency(perfTotals.totalIn, curr, locale)}
              </p>
            </div>
            <div className="rounded-xs border border-slate-200 bg-white p-4 shadow-2xs">
              <p className="text-xs text-slate-500">{isAr ? "إجمالي السحوبات / المصروفات" : "Total Withdrawals / Expenses"}</p>
              <p className="mt-1 text-base font-bold text-rose-600">
                {formatCurrency(perfTotals.totalOut, curr, locale)}
              </p>
            </div>
            <div className="rounded-xs border border-slate-200 bg-white p-4 shadow-2xs">
              <p className="text-xs text-slate-500">{isAr ? "الرصيد الافتتاحي" : "Opening Balance"}</p>
              <p className="mt-1 text-base font-bold text-slate-900">
                {formatCurrency(account.openingBalance, curr, locale)}
              </p>
            </div>
          </div>
        )}

        {/* Action Toolbar matching screenshot */}
        <div className="inline-flex flex-wrap divide-x divide-slate-200 overflow-hidden rounded-xs border border-slate-200 bg-white shadow-2xs rtl:divide-x-reverse">
          <button
            type="button"
            onClick={openEditModal}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Pencil className="h-3.5 w-3.5 text-slate-500" />
            <span>{isAr ? "تعديل" : "Edit"}</span>
          </button>

          <button
            type="button"
            disabled={submitting}
            onClick={() => void handleToggleActive()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Ban className="h-3.5 w-3.5 text-slate-500" />
            <span>
              {account.isActive
                ? isAr
                  ? "تعطيل"
                  : "Deactivate"
                : isAr
                  ? "تفعيل"
                  : "Activate"}
            </span>
          </button>

          <Link
            href={`/finance/accounts/${account.id}/transfer`}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <ArrowLeftRight className="h-3.5 w-3.5 text-slate-500" />
            <span>{isAr ? "تحويل" : "Transfer"}</span>
          </Link>

          <button
            type="button"
            onClick={() => openQuickTx("INCOME")}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <BanknoteArrowUp className="h-3.5 w-3.5 text-slate-500" />
            <span>{isAr ? "إنشاء إيراد" : "Create Income"}</span>
          </button>

          <button
            type="button"
            onClick={() => openQuickTx("EXPENSE")}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <BanknoteArrowDown className="h-3.5 w-3.5 text-slate-500" />
            <span>{isAr ? "إنشاء مصروف" : "Create Expense"}</span>
          </button>

          <button
            type="button"
            onClick={() => void handleDelete()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-rose-50 hover:text-rose-700"
          >
            <Trash2 className="h-3.5 w-3.5 text-slate-500" />
            <span>{isAr ? "حذف" : "Delete"}</span>
          </button>
        </div>

        {/* Tabbed Card matching screenshot */}
        <section className="rounded-xs border border-slate-200 bg-white shadow-2xs">
          {/* Tab Strip */}
          <div className="flex flex-wrap gap-6 border-b border-slate-200 px-6">
            {(
              [
                ["details", isAr ? "التفاصيل" : "Details", null],
                [
                  "transactions",
                  isAr ? "معاملات النظام" : "System Transactions",
                  incomes.length + expenses.length,
                ],
                ["transfers", isAr ? "التحويلات" : "Transfers", transfers.length],
                [
                  "activity",
                  isAr ? "سجل النشاط" : "Activity Log",
                  1 + incomes.length + expenses.length + journalLines.length,
                ],
                ["performance", isAr ? "الأداء" : "Performance", null],
              ] as const
            ).map(([key, label, count]) => {
              const active = activeTab === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setActiveTab(key)}
                  className={`inline-flex items-center gap-1.5 border-b-2 py-3.5 text-xs font-semibold transition ${
                    active
                      ? "border-[#2b58c8] text-[#2b58c8]"
                      : "border-transparent text-slate-500 hover:text-slate-800"
                  }`}
                >
                  <span>{label}</span>
                  {count !== null && count > 0 && (
                    <span
                      className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                        active
                          ? "bg-blue-50 text-[#2b58c8]"
                          : "bg-slate-100 text-slate-600"
                      }`}
                    >
                      {count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Tab Content */}
          <div className="p-5 sm:p-6">
            {activeTab === "details" ? (
              <div className="space-y-6">
                {/* Account Information */}
                <div className="space-y-4">
                  <div className="bg-[#f4f6f9] px-4 py-2.5 text-xs font-bold text-slate-800">
                    {isAr ? "معلومات الحساب" : "Account Information"}
                  </div>

                  <div className="grid grid-cols-1 gap-6 px-2 md:grid-cols-2">
                    <div className="space-y-4">
                      <div>
                        <p className="text-xs text-slate-400">
                          {isAr ? "الاسم" : "Name"}
                        </p>
                        <p className="mt-1 text-sm font-medium text-slate-900">
                          {isAr && account.nameAr ? account.nameAr : account.name}
                        </p>
                      </div>

                      <div>
                        <p className="text-xs text-slate-400">
                          {isAr ? "الوصف" : "Description"}
                        </p>
                        <p className="mt-1 text-sm text-slate-800">
                          {account.notes || "-"}
                        </p>
                      </div>

                      <div>
                        <p className="text-xs text-slate-400">
                          {isAr ? "النوع" : "Type"}
                        </p>
                        <div className="mt-1.5 inline-flex items-center gap-2 text-sm font-medium text-slate-900">
                          <span
                            className={`flex h-6 w-6 items-center justify-center rounded-xs ${
                              account.type === "BANK_ACCOUNT"
                                ? "bg-emerald-50 text-[#5cb071]"
                                : "bg-blue-50 text-[#2b58c8]"
                            }`}
                          >
                            {account.type === "BANK_ACCOUNT" ? (
                              <Landmark className="h-3.5 w-3.5" />
                            ) : (
                              <Wallet className="h-3.5 w-3.5" />
                            )}
                          </span>
                          <span>
                            {account.type === "BANK_ACCOUNT"
                              ? isAr
                                ? "حساب بنكي"
                                : "Bank Account"
                              : isAr
                                ? "خزينة"
                                : "Treasury"}
                          </span>
                        </div>
                      </div>

                      <div>
                        <p className="text-xs text-slate-400">
                          {isAr ? "السحب على المكشوف" : "Overdraft"}
                        </p>
                        <p className="mt-1 text-sm font-medium text-slate-900">
                          {account.allowOverdraft
                            ? isAr
                              ? "مسموح"
                              : "Allowed"
                            : isAr
                              ? "غير مسموح"
                              : "Not Allowed"}
                        </p>
                      </div>
                    </div>

                    <div className="space-y-4">
                      <div>
                        <p className="text-xs text-slate-400">
                          {isAr ? "المبلغ" : "Amount"}
                        </p>
                        <p className="mt-1 inline-block border-b-2 border-[#5cb071] pb-1 pe-8 text-lg font-bold text-slate-900">
                          {Number(account.currentBalance).toFixed(2)}
                        </p>
                      </div>

                      <div>
                        <p className="text-xs text-slate-400">
                          {isAr ? "الحالة" : "Status"}
                        </p>
                        <div className="mt-1.5 flex flex-wrap items-center gap-4 text-xs font-medium text-slate-800">
                          <span className="inline-flex items-center gap-1.5">
                            <span
                              className={`h-2 w-2 rounded-full ${
                                account.isActive ? "bg-emerald-500" : "bg-slate-400"
                              }`}
                            />
                            <span>
                              {account.isActive
                                ? isAr
                                  ? "نشط"
                                  : "Active"
                                : isAr
                                  ? "معطّل"
                                  : "Inactive"}
                            </span>
                          </span>

                          {account.isDefault && (
                            <span className="inline-flex items-center gap-1 text-[#2b58c8]">
                              <Flag className="h-3.5 w-3.5 fill-current" />
                              <span>{isAr ? "رئيسي" : "Primary"}</span>
                            </span>
                          )}
                        </div>
                      </div>

                      {account.type === "BANK_ACCOUNT" && (
                        <div className="space-y-1 pt-1 text-xs text-slate-600">
                          {account.bankName && (
                            <p>
                              <span className="text-slate-400">{isAr ? "البنك:" : "Bank:"}</span>{" "}
                              <strong className="text-slate-800">{account.bankName}</strong>
                            </p>
                          )}
                          {account.accountNumber && (
                            <p>
                              <span className="text-slate-400">{isAr ? "رقم الحساب:" : "Account #:"}</span>{" "}
                              <span className="font-mono text-slate-800">{account.accountNumber}</span>
                            </p>
                          )}
                          {account.iban && (
                            <p>
                              <span className="text-slate-400">IBAN:</span>{" "}
                              <span className="font-mono text-slate-800">{account.iban}</span>
                            </p>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* Permissions */}
                <div className="space-y-4">
                  <div className="bg-[#f4f6f9] px-4 py-2.5 text-xs font-bold text-slate-800">
                    {isAr ? "الصلاحيات" : "Permissions"}
                  </div>

                  <div className="grid grid-cols-1 gap-6 px-2 md:grid-cols-3">
                    <div>
                      <p className="text-xs text-slate-400">
                        {isAr ? "الإيداع" : "Deposit"}
                      </p>
                      <p className="mt-1 text-sm font-medium text-slate-900">
                        {permLabel(account.depositPermission)}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-slate-400">
                        {isAr ? "السحب" : "Withdraw"}
                      </p>
                      <p className="mt-1 text-sm font-medium text-slate-900">
                        {permLabel(account.withdrawPermission)}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-slate-400">
                        {isAr ? "العرض" : "View"}
                      </p>
                      <p className="mt-1 text-sm font-medium text-slate-900">
                        {permLabel(account.viewPermission)}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            ) : activeTab === "transactions" ? (
              <SystemTransactionsTab
                account={account}
                incomes={incomes}
                expenses={expenses}
                journalLines={journalLines}
                isAr={isAr}
                locale={locale}
                curr={curr}
                onOpenQuickTx={openQuickTx}
              />
            ) : activeTab === "transfers" ? (
              <TransfersTab
                account={account}
                transfers={transfers}
                isAr={isAr}
                locale={locale}
                curr={curr}
              />
            ) : activeTab === "activity" ? (
              <ActivityLogTab
                account={account}
                incomes={incomes}
                expenses={expenses}
                journalLines={journalLines}
                isAr={isAr}
                locale={locale}
                curr={curr}
              />
            ) : (
              <PerformanceTab
                account={account}
                incomes={incomes}
                expenses={expenses}
                isAr={isAr}
                locale={locale}
                curr={curr}
              />
            )}
          </div>
        </section>
      </div>

      {/* Edit Modal */}
      {showEditModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <form onSubmit={handleSaveEdit} className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-lg font-bold text-slate-900">{isAr ? "تعديل الحساب" : "Edit Account"}</h3>
              <button type="button" onClick={() => setShowEditModal(false)} className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"><X className="h-5 w-5" /></button>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className={arabicEnabled ? "" : "sm:col-span-2"}>
                <label className="mb-1 block text-xs font-semibold text-slate-700">{arabicEnabled ? (isAr ? "الاسم (EN)" : "Name (EN)") : "Account Name"} *</label>
                <input type="text" required value={editName} onChange={(e) => setEditName(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
              </div>
              {arabicEnabled && (
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">{isAr ? "الاسم (AR)" : "Name (AR)"}</label>
                  <input type="text" dir="rtl" value={editNameAr} onChange={(e) => setEditNameAr(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
                </div>
              )}
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">{isAr ? "العملة" : "Currency"}</label>
                <select value={editCurrency} onChange={(e) => setEditCurrency(e.target.value)} className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm">
                  {activeCurrencies.map((c) => <option key={c.code} value={c.code}>{c.code}</option>)}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">{isAr ? "الرصيد الافتتاحي" : "Opening Balance"}</label>
                <input type="number" step="0.01" value={editOpening} onChange={(e) => setEditOpening(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-end text-sm" />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold text-slate-700">{isAr ? "حساب الأستاذ المرتبط" : "Ledger Chart Account"}</label>
                <select value={editChartId} onChange={(e) => setEditChartId(e.target.value)} className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm">
                  <option value="">{isAr ? "بدون ربط" : "None"}</option>
                  {chartAccounts.map((ca) => (
                    <option key={ca.id} value={ca.id}>{ca.code} - {isAr && ca.nameAr ? ca.nameAr : ca.name}</option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold text-slate-700">{isAr ? "الوصف" : "Description"}</label>
                <input type="text" value={editNotes} onChange={(e) => setEditNotes(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">{isAr ? "صلاحية الإيداع" : "Deposit Permission"}</label>
                <select value={editDepositPerm} onChange={(e) => setEditDepositPerm(e.target.value)} className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm">
                  <option value="EVERYONE">Everyone</option>
                  <option value="ONLY_ME">Only Me</option>
                  <option value="SPECIFIC_USERS">Specific Users</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">{isAr ? "صلاحية السحب" : "Withdraw Permission"}</label>
                <select value={editWithdrawPerm} onChange={(e) => setEditWithdrawPerm(e.target.value)} className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm">
                  <option value="EVERYONE">Everyone</option>
                  <option value="ONLY_ME">Only Me</option>
                  <option value="SPECIFIC_USERS">Specific Users</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">{isAr ? "صلاحية العرض" : "View Permission"}</label>
                <select value={editViewPerm} onChange={(e) => setEditViewPerm(e.target.value)} className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm">
                  <option value="EVERYONE">Everyone</option>
                  <option value="ONLY_ME">Only Me</option>
                  <option value="SPECIFIC_USERS">Specific Users</option>
                </select>
              </div>
              <div className="flex flex-col justify-end gap-2">
                <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-slate-700">
                  <input type="checkbox" checked={editOverdraft} onChange={(e) => setEditOverdraft(e.target.checked)} className="h-4 w-4 rounded border-slate-300 text-emerald-600" />
                  <span>{isAr ? "السماح بالسحب على المكشوف" : "Allow Overdraft"}</span>
                </label>
                <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-slate-700">
                  <input type="checkbox" checked={editDefault} onChange={(e) => setEditDefault(e.target.checked)} className="h-4 w-4 rounded border-slate-300 text-emerald-600" />
                  <span>{isAr ? "رئيسي (افتراضي)" : "Primary"}</span>
                </label>
              </div>
            </div>
            <div className="flex justify-end gap-2 border-t border-slate-200 pt-4">
              <button type="button" onClick={() => setShowEditModal(false)} className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-semibold">{t.common.cancel}</button>
              <button type="submit" disabled={submitting} className="rounded-lg bg-[#2b58c8] px-5 py-2 text-sm font-semibold text-white hover:bg-[#2349a8] disabled:opacity-60">{t.common.save}</button>
            </div>
          </form>
        </div>
      )}

      {/* Quick Create Income / Expense Modal */}
      {showQuickTxModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <form onSubmit={handleQuickTxSubmit} className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-lg font-bold text-slate-900">
                {showQuickTxModal === "INCOME"
                  ? isAr ? `إنشاء إيراد — ${account.name}` : `Create Income — ${account.name}`
                  : isAr ? `إنشاء مصروف — ${account.name}` : `Create Expense — ${account.name}`}
              </h3>
              <button type="button" onClick={() => setShowQuickTxModal(null)} className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"><X className="h-5 w-5" /></button>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">{isAr ? "الوصف" : "Description"} *</label>
              <input type="text" required value={txDesc} onChange={(e) => setTxDesc(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">{isAr ? "التصنيف" : "Category"}</label>
                <input type="text" value={txCategory} onChange={(e) => setTxCategory(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
              </div>
              {showQuickTxModal === "EXPENSE" ? (
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">{isAr ? "المورد المسجل" : "Vendor / Supplier"}</label>
                  <select
                    value={txSupplierId}
                    onChange={(e) => setTxSupplierId(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                  >
                    <option value="">{isAr ? "— مورد غير مسجل —" : "— Custom / Unregistered —"}</option>
                    {suppliers.map((s) => (
                      <option key={s.id} value={s.id}>
                        {isAr && s.nameAr ? s.nameAr : s.name}
                      </option>
                    ))}
                  </select>
                </div>
              ) : (
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">{isAr ? "الدافع" : "Payer"}</label>
                  <input type="text" value={txParty} onChange={(e) => setTxParty(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
                </div>
              )}
              {showQuickTxModal === "EXPENSE" && !txSupplierId && (
                <div className="col-span-2">
                  <label className="mb-1 block text-xs font-semibold text-slate-700">{isAr ? "اسم المورد (اختياري)" : "Vendor Name (Optional)"}</label>
                  <input type="text" value={txParty} onChange={(e) => setTxParty(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
                </div>
              )}
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">{isAr ? "المبلغ" : "Amount"} *</label>
                <input type="number" step="0.01" min="0.01" required value={txAmount} onChange={(e) => setTxAmount(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-end text-sm" />
              </div>
              {showQuickTxModal === "EXPENSE" ? (
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">{isAr ? "نوع الضريبة" : "Tax Type"}</label>
                  <select value={txTaxType} onChange={(e) => setTxTaxType(e.target.value as "EXCLUSIVE" | "INCLUSIVE" | "NO_TAX")} className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm">
                    <option value="EXCLUSIVE">{isAr ? "غير شامل الضريبة" : "Tax Exclusive"}</option>
                    <option value="INCLUSIVE">{isAr ? "شامل الضريبة" : "Tax Inclusive"}</option>
                    <option value="NO_TAX">{isAr ? "بدون ضريبة" : "No Tax"}</option>
                  </select>
                </div>
              ) : (
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">{isAr ? "الضريبة %" : "VAT %"}</label>
                  <input type="number" step="0.01" min="0" max="100" value={txTaxRate} onChange={(e) => setTxTaxRate(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-end text-sm" />
                </div>
              )}
              {showQuickTxModal === "EXPENSE" && txTaxType !== "NO_TAX" && (
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">{isAr ? "نسبة الضريبة %" : "Tax Rate %"}</label>
                  <input type="number" step="0.01" min="0" max="100" value={txTaxRate} onChange={(e) => setTxTaxRate(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-end text-sm" />
                </div>
              )}
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">{isAr ? "طريقة الدفع" : "Payment Method"}</label>
                <select value={txPaymentMethod} onChange={(e) => setTxPaymentMethod(e.target.value)} className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm">
                  <option value="CASH">{isAr ? "نقدي" : "Cash"}</option>
                  <option value="BANK_TRANSFER">{isAr ? "تحويل بنكي" : "Bank Transfer"}</option>
                  <option value="CARD">{isAr ? "بطاقة" : "Card"}</option>
                  <option value="CHEQUE">{isAr ? "شيك" : "Cheque"}</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">{isAr ? "التاريخ" : "Date"}</label>
                <input type="date" value={txDate} onChange={(e) => setTxDate(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">{isAr ? "ملاحظات" : "Notes"}</label>
              <textarea rows={2} value={txNotes} onChange={(e) => setTxNotes(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div className="flex items-center justify-between border-t border-slate-200 pt-4">
              <Link
                href={showQuickTxModal === "INCOME" ? "/finance/incomes" : "/finance/expenses"}
                className="text-xs font-semibold text-[#2b58c8] hover:underline"
              >
                {showQuickTxModal === "INCOME"
                  ? isAr ? "فتح صفحة الإيرادات الكاملة" : "Open full Incomes page"
                  : isAr ? "فتح صفحة المصروفات الكاملة" : "Open full Expenses page"}
              </Link>
              <div className="flex gap-2">
                <button type="button" onClick={() => setShowQuickTxModal(null)} className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-semibold">{t.common.cancel}</button>
                <button type="submit" disabled={submitting} className="rounded-lg bg-[#5cb071] px-5 py-2 text-sm font-semibold text-white hover:bg-[#4ea063] disabled:opacity-60">{t.common.save}</button>
              </div>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
