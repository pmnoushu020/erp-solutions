"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Landmark,
  Wallet,
  TrendingUp,
  Search,
  ChevronLeft,
  ChevronRight,
  ChevronsUpDown,
  MoreHorizontal,
  ArrowUpDown,
  X,
  Loader2,
  CheckCircle2,
  Pencil,
  Trash2,
  Star,
} from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";
import { useWorkspace } from "@/components/WorkspaceProvider";
import { formatCurrency } from "@/lib/format";
import { AmountInput } from "@/components/AmountInput";

interface ChartAccountOption {
  id: string;
  code: string;
  name: string;
  nameAr: string | null;
  accountType: string;
}

interface AccountRecord {
  id: string;
  accountCode: string;
  type: "TREASURY" | "BANK_ACCOUNT";
  name: string;
  nameAr: string | null;
  bankName: string | null;
  accountNumber: string | null;
  iban: string | null;
  swiftCode: string | null;
  currency: string;
  openingBalance: string | number;
  currentBalance: string | number;
  isDefault: boolean;
  isActive: boolean;
  viewPermission: "EVERYONE" | "SPECIFIC_USERS" | "ONLY_ME";
  viewUsers: string[];
  chartAccountId: string | null;
  notes: string | null;
}

const PAGE_SIZE = 10;

export default function TreasuriesAccountsPage() {
  const { t, locale } = useLanguage();
  const { workspace, activeCurrencies, arabicEnabled } = useWorkspace();
  const isAr = locale === "ar";
  const defaultCurrency = workspace.defaultCurrency || "SAR";

  const [accounts, setAccounts] = useState<AccountRecord[]>([]);
  const [chartAccounts, setChartAccounts] = useState<ChartAccountOption[]>([]);
  const [sharedUsers, setSharedUsers] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Filter & view state matching screenshot
  const [showFilters, setShowFilters] = useState(true);
  const [showChart, setShowChart] = useState(false);
  const [draftName, setDraftName] = useState("");
  const [draftType, setDraftType] = useState("ALL");
  const [draftStatus, setDraftStatus] = useState("ALL");
  const [draftCurrency, setDraftCurrency] = useState("ALL");

  const [appliedFilters, setAppliedFilters] = useState({
    name: "",
    type: "ALL",
    status: "ALL",
    currency: "ALL",
  });
  const [sortBy, setSortBy] = useState<"DEFAULT" | "NAME_ASC" | "AMOUNT_DESC">(
    "DEFAULT"
  );
  const [page, setPage] = useState(1);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);

  // Modal state
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [type, setType] = useState<"TREASURY" | "BANK_ACCOUNT">("TREASURY");
  const [name, setName] = useState("");
  const [nameAr, setNameAr] = useState("");
  const [accountCode, setAccountCode] = useState("");
  const [currency, setCurrency] = useState(defaultCurrency);
  const [bankName, setBankName] = useState("");
  const [accountNumber, setAccountNumber] = useState("");
  const [iban, setIban] = useState("");
  const [swiftCode, setSwiftCode] = useState("");
  const [openingBalance, setOpeningBalance] = useState("0");
  const [chartAccountId, setChartAccountId] = useState("");
  const [notes, setNotes] = useState("");
  const [isDefault, setIsDefault] = useState(false);
  const [isActive, setIsActive] = useState(true);
  const [viewPermission, setViewPermission] = useState<
    "EVERYONE" | "SPECIFIC_USERS" | "ONLY_ME"
  >("EVERYONE");
  const [viewUsers, setViewUsers] = useState<string[]>([]);
  const [userInput, setUserInput] = useState("");
  const [saving, setSaving] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [accRes, uRes] = await Promise.all([
        fetch("/api/finance/accounts", { cache: "no-store" }),
        fetch("/api/users/options", { cache: "no-store" }),
      ]);
      const data = await accRes.json();
      setAccounts(Array.isArray(data.accounts) ? data.accounts : []);
      setChartAccounts(
        Array.isArray(data.chartAccounts) ? data.chartAccounts : []
      );
      if (uRes.ok) {
        const uJson = await uRes.json();
        if (Array.isArray(uJson.users)) setSharedUsers(uJson.users);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const chartMap = useMemo(
    () => new Map(chartAccounts.map((c) => [c.id, c])),
    [chartAccounts]
  );

  const filteredAndSorted = useMemo(() => {
    const q = appliedFilters.name.trim().toLowerCase();
    const list = accounts.filter((a) => {
      if (appliedFilters.type !== "ALL" && a.type !== appliedFilters.type) {
        return false;
      }
      if (appliedFilters.status === "PRIMARY" && !a.isDefault) return false;
      if (appliedFilters.status === "ACTIVE" && !a.isActive) return false;
      if (appliedFilters.status === "INACTIVE" && a.isActive) return false;
      if (
        appliedFilters.currency !== "ALL" &&
        (a.currency || defaultCurrency) !== appliedFilters.currency
      ) {
        return false;
      }
      if (!q) return true;
      return (
        a.name.toLowerCase().includes(q) ||
        (a.nameAr?.toLowerCase().includes(q) ?? false) ||
        a.accountCode.toLowerCase().includes(q) ||
        (a.bankName?.toLowerCase().includes(q) ?? false) ||
        (a.notes?.toLowerCase().includes(q) ?? false)
      );
    });

    if (sortBy === "NAME_ASC") {
      return [...list].sort((a, b) => a.name.localeCompare(b.name));
    }
    if (sortBy === "AMOUNT_DESC") {
      return [...list].sort(
        (a, b) => Number(b.currentBalance) - Number(a.currentBalance)
      );
    }
    return list;
  }, [accounts, appliedFilters, sortBy, defaultCurrency]);

  const totalCount = filteredAndSorted.length;
  const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const startIdx = totalCount === 0 ? 0 : (safePage - 1) * PAGE_SIZE + 1;
  const endIdx = Math.min(totalCount, safePage * PAGE_SIZE);
  const pagedAccounts = filteredAndSorted.slice(
    (safePage - 1) * PAGE_SIZE,
    safePage * PAGE_SIZE
  );

  const summary = useMemo(() => {
    const treasuryTotal = accounts
      .filter((a) => a.type === "TREASURY")
      .reduce((s, a) => s + Number(a.currentBalance), 0);
    const bankTotal = accounts
      .filter((a) => a.type === "BANK_ACCOUNT")
      .reduce((s, a) => s + Number(a.currentBalance), 0);
    return {
      treasuryTotal,
      bankTotal,
      combined: treasuryTotal + bankTotal,
    };
  }, [accounts]);

  const applySearch = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setAppliedFilters({
      name: draftName,
      type: draftType,
      status: draftStatus,
      currency: draftCurrency,
    });
    setPage(1);
  };

  const clearFilters = () => {
    setDraftName("");
    setDraftType("ALL");
    setDraftStatus("ALL");
    setDraftCurrency("ALL");
    setAppliedFilters({
      name: "",
      type: "ALL",
      status: "ALL",
      currency: "ALL",
    });
    setPage(1);
  };

  const openAdd = (presetType: "TREASURY" | "BANK_ACCOUNT") => {
    setEditingId(null);
    setType(presetType);
    setName("");
    setNameAr("");
    setAccountCode("");
    setCurrency(defaultCurrency);
    setBankName("");
    setAccountNumber("");
    setIban("");
    setSwiftCode("");
    setOpeningBalance("0");
    const defaultChart =
      presetType === "BANK_ACCOUNT"
        ? chartAccounts.find((c) => c.code === "1102")?.id ?? ""
        : chartAccounts.find((c) => c.code === "1101")?.id ?? "";
    setChartAccountId(defaultChart);
    setNotes("");
    setIsDefault(false);
    setIsActive(true);
    setViewPermission("EVERYONE");
    setViewUsers([]);
    setUserInput("");
    setError(null);
    setShowModal(true);
  };

  const openEdit = (a: AccountRecord) => {
    setOpenMenuId(null);
    setEditingId(a.id);
    setType(a.type);
    setName(a.name);
    setNameAr(a.nameAr ?? "");
    setAccountCode(a.accountCode);
    setCurrency(a.currency || defaultCurrency);
    setBankName(a.bankName ?? "");
    setAccountNumber(a.accountNumber ?? "");
    setIban(a.iban ?? "");
    setSwiftCode(a.swiftCode ?? "");
    setOpeningBalance(String(Number(a.openingBalance)));
    setChartAccountId(a.chartAccountId ?? "");
    setNotes(a.notes ?? "");
    setIsDefault(a.isDefault);
    setIsActive(a.isActive);
    setViewPermission(a.viewPermission || "EVERYONE");
    setViewUsers(Array.isArray(a.viewUsers) ? a.viewUsers : []);
    setUserInput("");
    setError(null);
    setShowModal(true);
  };

  const handleSetPrimary = async (a: AccountRecord) => {
    setOpenMenuId(null);
    const res = await fetch(`/api/finance/accounts/${a.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isDefault: true }),
    });
    if (res.ok) {
      await loadData();
      setNotice(
        isAr
          ? `تم تعيين "${a.name}" كحساب رئيسي.`
          : `"${a.name}" set as Primary.`
      );
      setTimeout(() => setNotice(null), 3000);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    setError(null);
    try {
      const url = editingId
        ? `/api/finance/accounts/${editingId}`
        : "/api/finance/accounts";
      const res = await fetch(url, {
        method: editingId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type,
          name: name.trim(),
          nameAr: nameAr.trim() || null,
          accountCode: accountCode.trim() || null,
          currency,
          bankName: bankName.trim() || null,
          accountNumber: accountNumber.trim() || null,
          iban: iban.trim() || null,
          swiftCode: swiftCode.trim() || null,
          openingBalance: Number(openingBalance) || 0,
          chartAccountId: chartAccountId || null,
          notes: notes.trim() || null,
          isDefault,
          isActive,
          viewPermission,
          viewUsers: viewPermission === "SPECIFIC_USERS" ? viewUsers : [],
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to save account.");
        return;
      }
      setShowModal(false);
      await loadData();
      setNotice(
        editingId
          ? isAr
            ? "تم تحديث الحساب."
            : "Account updated."
          : isAr
            ? "تمت إضافة الحساب."
            : "Account created."
      );
      setTimeout(() => setNotice(null), 3000);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (a: AccountRecord) => {
    setOpenMenuId(null);
    if (a.isDefault) return;
    if (
      !window.confirm(
        isAr ? "هل تريد حذف هذا الحساب؟" : `Delete "${a.name}"?`
      )
    )
      return;
    const res = await fetch(`/api/finance/accounts/${a.id}`, {
      method: "DELETE",
    });
    if (res.ok) await loadData();
  };

  return (
    <div className="-m-4 min-h-[calc(100vh-4rem)] bg-[#eef2f6] sm:-m-6">
      {/* Top Action & Pagination Bar matching screenshot */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-white px-5 py-3 shadow-2xs">
        <div className="flex items-center gap-2 text-xs font-medium text-slate-600">
          <span>
            {startIdx} - {endIdx} {isAr ? "من" : "of"} {totalCount}
          </span>
          <div className="inline-flex items-center rounded-xs border border-slate-200 bg-white">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="px-2 py-1.5 text-slate-600 hover:bg-slate-50 disabled:opacity-40"
              aria-label="Previous page"
            >
              <ChevronLeft className="h-3.5 w-3.5 rtl:rotate-180" />
            </button>
            <span className="border-x border-slate-200 px-3 py-1.5 text-xs text-slate-600">
              {isAr ? `صفحة ${safePage} من ${totalPages}` : `Page ${safePage} of ${totalPages}`}
            </span>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="px-2 py-1.5 text-slate-600 hover:bg-slate-50 disabled:opacity-40"
              aria-label="Next page"
            >
              <ChevronRight className="h-3.5 w-3.5 rtl:rotate-180" />
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowChart((v) => !v)}
            title={isAr ? "ملخص الأرصدة" : "Balance Summary"}
            className={`inline-flex h-9 w-9 items-center justify-center rounded-xs border transition ${
              showChart
                ? "border-blue-500 bg-blue-50 text-blue-700"
                : "border-slate-200 bg-slate-100 text-slate-700 hover:bg-slate-200"
            }`}
          >
            <TrendingUp className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={() => openAdd("BANK_ACCOUNT")}
            className="inline-flex items-center gap-1.5 rounded-xs bg-[#5cb071] px-4 py-2 text-xs font-semibold text-white shadow-2xs transition hover:bg-[#4ea063]"
          >
            <Landmark className="h-3.5 w-3.5" />
            <span>{isAr ? "إضافة حساب بنكي" : "Add Bank Account"}</span>
          </button>

          <button
            type="button"
            onClick={() => openAdd("TREASURY")}
            className="inline-flex items-center gap-1.5 rounded-xs bg-[#2b58c8] px-4 py-2 text-xs font-semibold text-white shadow-2xs transition hover:bg-[#2349a8]"
          >
            <Wallet className="h-3.5 w-3.5" />
            <span>{isAr ? "إضافة خزينة" : "Add Treasury"}</span>
          </button>
        </div>
      </div>

      <div className="space-y-4 p-4 sm:p-5">
        {notice && (
          <div className="inline-flex items-center gap-2 rounded-xs border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm font-medium text-emerald-800">
            <CheckCircle2 className="h-4 w-4" />
            <span>{notice}</span>
          </div>
        )}

        {/* Optional Balance Summary Toggle Card */}
        {showChart && (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded-xs border border-slate-200 bg-white p-4 shadow-2xs">
              <p className="text-xs font-medium text-slate-500">
                {isAr ? "أرصدة الخزائن" : "Treasuries Balance"}
              </p>
              <p className="mt-1 text-lg font-bold text-[#2b58c8]">
                {formatCurrency(summary.treasuryTotal, defaultCurrency, locale)}
              </p>
            </div>
            <div className="rounded-xs border border-slate-200 bg-white p-4 shadow-2xs">
              <p className="text-xs font-medium text-slate-500">
                {isAr ? "أرصدة الحسابات البنكية" : "Bank Accounts Balance"}
              </p>
              <p className="mt-1 text-lg font-bold text-[#5cb071]">
                {formatCurrency(summary.bankTotal, defaultCurrency, locale)}
              </p>
            </div>
            <div className="rounded-xs border border-slate-200 bg-white p-4 shadow-2xs">
              <p className="text-xs font-medium text-slate-500">
                {isAr ? "الإجمالي الكلي" : "Combined Balance"}
              </p>
              <p className="mt-1 text-lg font-bold text-slate-900">
                {formatCurrency(summary.combined, defaultCurrency, locale)}
              </p>
            </div>
          </div>
        )}

        {/* Search & Filters Card matching screenshot */}
        <section className="rounded-xs border border-slate-200 bg-white shadow-2xs">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3">
            <h2 className="text-xs font-bold text-slate-800">
              {isAr ? "البحث والتصفية" : "Search & Filters"}
            </h2>
            <button
              type="button"
              onClick={() => setShowFilters((v) => !v)}
              className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-900"
            >
              <ChevronsUpDown className="h-3.5 w-3.5" />
              <span>{showFilters ? (isAr ? "إخفاء" : "Hide") : isAr ? "إظهار" : "Show"}</span>
            </button>
          </div>

          {showFilters && (
            <form onSubmit={applySearch} className="space-y-3 p-4">
              <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                <div className="relative flex items-center rounded-xs border border-slate-200 bg-white px-3">
                  <Search className="h-4 w-4 shrink-0 text-slate-500" />
                  <input
                    type="text"
                    value={draftName}
                    onChange={(e) => setDraftName(e.target.value)}
                    placeholder={isAr ? "الاسم أو الكود..." : "Name"}
                    className="w-full px-2.5 py-2 text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none"
                  />
                </div>

                <select
                  value={draftType}
                  onChange={(e) => setDraftType(e.target.value)}
                  className="w-full rounded-xs border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 focus:border-blue-500 focus:outline-none"
                >
                  <option value="ALL">{isAr ? "النوع (الكل)" : "Type"}</option>
                  <option value="TREASURY">{isAr ? "خزينة" : "Treasury"}</option>
                  <option value="BANK_ACCOUNT">{isAr ? "حساب بنكي" : "Bank Account"}</option>
                </select>

                <select
                  value={draftStatus}
                  onChange={(e) => setDraftStatus(e.target.value)}
                  className="w-full rounded-xs border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 focus:border-blue-500 focus:outline-none"
                >
                  <option value="ALL">{isAr ? "الحالة (الكل)" : "Status"}</option>
                  <option value="PRIMARY">{isAr ? "رئيسي" : "Primary"}</option>
                  <option value="ACTIVE">{isAr ? "نشط" : "Active"}</option>
                  <option value="INACTIVE">{isAr ? "غير نشط" : "Inactive"}</option>
                </select>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <select
                  value={draftCurrency}
                  onChange={(e) => setDraftCurrency(e.target.value)}
                  className="w-full rounded-xs border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 focus:border-blue-500 focus:outline-none md:w-[calc(33.333%-0.5rem)]"
                >
                  <option value="ALL">{isAr ? "العملة (الكل)" : "Currency"}</option>
                  {activeCurrencies.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.code}
                    </option>
                  ))}
                </select>

                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={clearFilters}
                    className="text-xs font-semibold text-slate-700 hover:text-slate-950"
                  >
                    {isAr ? "مسح الكل" : "Clear All"}
                  </button>
                  <button
                    type="submit"
                    className="rounded-xs bg-[#e9edf5] px-5 py-2 text-xs font-bold text-slate-800 transition hover:bg-[#dce3f0]"
                  >
                    {isAr ? "بحث" : "Search"}
                  </button>
                </div>
              </div>
            </form>
          )}
        </section>

        {/* Accounts List Table Card matching screenshot */}
        <section className="rounded-xs border border-slate-200 bg-white shadow-2xs">
          <div className="grid grid-cols-12 items-center border-b border-slate-200 bg-slate-50/70 px-5 py-3 text-xs font-semibold text-slate-500">
            <div className="col-span-4">{isAr ? "الاسم" : "Name"}</div>
            <div className="col-span-3">{isAr ? "الوصف" : "Description"}</div>
            <div className="col-span-2 text-start">{isAr ? "المبلغ" : "Amount"}</div>
            <div className="col-span-2">{isAr ? "الحالة" : "Status"}</div>
            <div className="col-span-1 flex justify-end">
              <button
                type="button"
                onClick={() =>
                  setSortBy((prev) =>
                    prev === "DEFAULT"
                      ? "NAME_ASC"
                      : prev === "NAME_ASC"
                        ? "AMOUNT_DESC"
                        : "DEFAULT"
                  )
                }
                className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 hover:text-slate-900"
              >
                <span>{isAr ? "ترتيب" : "Sort"}</span>
                <ArrowUpDown className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {loading ? (
            <div className="flex items-center justify-center gap-2 p-12 text-sm text-slate-500">
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>{t.common.loading}</span>
            </div>
          ) : pagedAccounts.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500">
              {isAr
                ? "لا توجد خزائن أو حسابات مطابقة."
                : "No treasuries or bank accounts match your filters."}
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {pagedAccounts.map((a) => {
                const linkedChart = a.chartAccountId
                  ? chartMap.get(a.chartAccountId)
                  : null;
                const descParts = [
                  a.notes,
                  a.type === "BANK_ACCOUNT"
                    ? [a.bankName, a.iban].filter(Boolean).join(" · ")
                    : null,
                  linkedChart
                    ? `${linkedChart.code} - ${
                        isAr && linkedChart.nameAr
                          ? linkedChart.nameAr
                          : linkedChart.name
                      }`
                    : null,
                ].filter(Boolean);

                return (
                  <div
                    key={a.id}
                    className="grid grid-cols-12 items-center gap-2 px-5 py-3.5 transition hover:bg-slate-50/70"
                  >
                    {/* Name + Icon */}
                    <div className="col-span-4 flex items-center gap-3 min-w-0">
                      <Link
                        href={`/finance/accounts/${a.id}`}
                        className="group flex items-center gap-3 min-w-0"
                      >
                        <div
                          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-md ${
                            a.type === "BANK_ACCOUNT"
                              ? "bg-emerald-50 text-[#5cb071]"
                              : "bg-blue-50 text-[#2b58c8]"
                          }`}
                        >
                          {a.type === "BANK_ACCOUNT" ? (
                            <Landmark className="h-5 w-5" />
                          ) : (
                            <Wallet className="h-5 w-5" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-bold text-slate-900 group-hover:text-[#2b58c8] group-hover:underline">
                            {isAr && a.nameAr ? a.nameAr : a.name}
                          </p>
                          <p className="text-xs text-slate-500">
                            {a.type === "BANK_ACCOUNT"
                              ? isAr
                                ? "حساب بنكي"
                                : "Bank Account"
                              : isAr
                                ? "خزينة"
                                : "Treasury"}
                          </p>
                        </div>
                      </Link>
                    </div>

                    {/* Description */}
                    <div className="col-span-3 truncate text-xs text-slate-600">
                      {descParts.join(" • ") || ""}
                    </div>

                    {/* Amount */}
                    <div className="col-span-2 text-sm font-bold text-slate-900">
                      {formatCurrency(
                        a.currentBalance,
                        a.currency || defaultCurrency,
                        locale
                      )}
                    </div>

                    {/* Status */}
                    <div className="col-span-2">
                      {a.isDefault ? (
                        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700">
                          <span className="h-2 w-2 rounded-full bg-[#2b58c8]" />
                          <span>{isAr ? "رئيسي" : "Primary"}</span>
                        </span>
                      ) : a.isActive ? (
                        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700">
                          <span className="h-2 w-2 rounded-full bg-emerald-500" />
                          <span>{isAr ? "نشط" : "Active"}</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500">
                          <span className="h-2 w-2 rounded-full bg-slate-400" />
                          <span>{isAr ? "غير نشط" : "Inactive"}</span>
                        </span>
                      )}
                    </div>

                    {/* Ellipsis Action Menu */}
                    <div className="col-span-1 relative flex justify-end">
                      <button
                        type="button"
                        onClick={() =>
                          setOpenMenuId((cur) => (cur === a.id ? null : a.id))
                        }
                        className="inline-flex h-8 w-8 items-center justify-center rounded-xs bg-[#e9edf5] text-slate-700 hover:bg-[#dce3f0]"
                        aria-label="Account actions"
                      >
                        <MoreHorizontal className="h-4 w-4" />
                      </button>

                      {openMenuId === a.id && (
                        <div className="absolute end-0 top-9 z-30 w-44 rounded-md border border-slate-200 bg-white py-1 shadow-lg">
                          <Link
                            href={`/finance/accounts/${a.id}`}
                            className="block px-3 py-2 text-xs font-semibold text-[#2b58c8] hover:bg-blue-50"
                          >
                            {isAr ? "عرض التفاصيل" : "View Details"}
                          </Link>
                          <Link
                            href={`/finance/accounts/${a.id}/transfer`}
                            className="block px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                          >
                            {isAr ? "تحويل" : "Transfer"}
                          </Link>
                          <button
                            type="button"
                            onClick={() => openEdit(a)}
                            className="flex w-full items-center gap-2 px-3 py-2 text-start text-xs font-medium text-slate-700 hover:bg-slate-50"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                            <span>{isAr ? "تعديل" : "Edit"}</span>
                          </button>
                          {!a.isDefault && (
                            <button
                              type="button"
                              onClick={() => void handleSetPrimary(a)}
                              className="flex w-full items-center gap-2 px-3 py-2 text-start text-xs font-medium text-blue-700 hover:bg-blue-50"
                            >
                              <Star className="h-3.5 w-3.5" />
                              <span>{isAr ? "تعيين كرئيسي" : "Set as Primary"}</span>
                            </button>
                          )}
                          <Link
                            href="/finance/expenses"
                            className="block px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                          >
                            {isAr ? "عرض المصروفات" : "View Expenses"}
                          </Link>
                          <Link
                            href="/finance/incomes"
                            className="block px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                          >
                            {isAr ? "عرض الإيرادات" : "View Incomes"}
                          </Link>
                          {!a.isDefault && (
                            <button
                              type="button"
                              onClick={() => void handleDelete(a)}
                              className="flex w-full items-center gap-2 border-t border-slate-100 px-3 py-2 text-start text-xs font-medium text-rose-600 hover:bg-rose-50"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              <span>{isAr ? "حذف" : "Delete"}</span>
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* Add / Edit Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <form
            onSubmit={handleSave}
            className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-lg font-bold text-slate-900">
                {editingId
                  ? isAr
                    ? "تعديل الحساب"
                    : "Edit Account"
                  : type === "BANK_ACCOUNT"
                    ? isAr
                      ? "إضافة حساب بنكي"
                      : "Add Bank Account"
                    : isAr
                      ? "إضافة خزينة"
                      : "Add Treasury"}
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

            <div className="mt-4 space-y-3">
              <div className="flex gap-2">
                {(["TREASURY", "BANK_ACCOUNT"] as const).map((tp) => (
                  <button
                    key={tp}
                    type="button"
                    onClick={() => setType(tp)}
                    className={`flex-1 rounded-lg border-2 py-2 text-sm font-bold ${
                      type === tp
                        ? tp === "BANK_ACCOUNT"
                          ? "border-[#5cb071] bg-emerald-50 text-emerald-800"
                          : "border-[#2b58c8] bg-blue-50 text-blue-800"
                        : "border-slate-200 text-slate-600"
                    }`}
                  >
                    {tp === "TREASURY"
                      ? isAr
                        ? "خزينة نقدية"
                        : "Treasury"
                      : isAr
                        ? "حساب بنكي"
                        : "Bank Account"}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className={arabicEnabled ? "" : "sm:col-span-2"}>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    {arabicEnabled ? (isAr ? "الاسم (إنجليزي)" : "Name (EN)") : "Account Name"} *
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
                    value={accountCode}
                    onChange={(e) => setAccountCode(e.target.value)}
                    placeholder="ACC-0001"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    {isAr ? "العملة" : "Currency"}
                  </label>
                  <select
                    value={currency}
                    onChange={(e) => setCurrency(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                  >
                    {activeCurrencies.map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.code}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    {isAr ? "الرصيد الافتتاحي" : "Opening Balance"}
                  </label>
                  <AmountInput
                    allowNegative
                    value={openingBalance}
                    onChange={(e) => setOpeningBalance(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-end text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    {isAr ? "الحساب المحاسبي المرتبط" : "Linked Chart Account"}
                  </label>
                  <select
                    value={chartAccountId}
                    onChange={(e) => setChartAccountId(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                  >
                    <option value="">{isAr ? "بدون ربط" : "None"}</option>
                    {chartAccounts.map((ca) => (
                      <option key={ca.id} value={ca.id}>
                        {ca.code} - {isAr && ca.nameAr ? ca.nameAr : ca.name}
                      </option>
                    ))}
                  </select>
                </div>

                {type === "BANK_ACCOUNT" && (
                  <>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        {isAr ? "اسم البنك" : "Bank Name"}
                      </label>
                      <input
                        type="text"
                        value={bankName}
                        onChange={(e) => setBankName(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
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
                        className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm"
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
                        className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm"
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
                        className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm"
                      />
                    </div>
                  </>
                )}

                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    {isAr ? "الوصف / ملاحظات" : "Description / Notes"}
                  </label>
                  <input
                    type="text"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder={
                      isAr
                        ? "وصف مختصر للحساب..."
                        : "Short description..."
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="space-y-2 rounded-lg border border-slate-200 bg-slate-50/70 p-3">
                <label className="block text-xs font-semibold text-slate-700">
                  {isAr ? "صلاحية العرض" : "View Permission"}
                </label>
                <select
                  value={viewPermission}
                  onChange={(e) =>
                    setViewPermission(e.target.value as typeof viewPermission)
                  }
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  <option value="EVERYONE">{isAr ? "الجميع" : "Everyone"}</option>
                  <option value="ONLY_ME">{isAr ? "أنا فقط" : "Only Me"}</option>
                  <option value="SPECIFIC_USERS">
                    {isAr ? "مستخدمون محددون" : "Specific Users"}
                  </option>
                </select>
                {viewPermission === "SPECIFIC_USERS" && (
                  <div className="space-y-2 pt-1">
                    {sharedUsers.length > 0 && (
                      <select
                        value=""
                        onChange={(e) => {
                          const v = e.target.value;
                          if (v && !viewUsers.includes(v))
                            setViewUsers((p) => [...p, v]);
                        }}
                        className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                      >
                        <option value="">
                          {isAr
                            ? "-- اختر من المستخدمين --"
                            : "-- Choose from users --"}
                        </option>
                        {sharedUsers
                          .filter((u) => !viewUsers.includes(u))
                          .map((u) => (
                            <option key={u} value={u}>
                              {u}
                            </option>
                          ))}
                      </select>
                    )}
                    <input
                      type="text"
                      value={userInput}
                      onChange={(e) => setUserInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          const v = userInput.trim();
                          if (v && !viewUsers.includes(v))
                            setViewUsers((p) => [...p, v]);
                          setUserInput("");
                        }
                      }}
                      placeholder={
                        isAr
                          ? "اكتب اسم المستخدم واضغط Enter..."
                          : "Type user name & press Enter..."
                      }
                      className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                    />
                    {viewUsers.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {viewUsers.map((u) => (
                          <span
                            key={u}
                            className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-800"
                          >
                            {u}
                            <button
                              type="button"
                              onClick={() =>
                                setViewUsers((p) => p.filter((x) => x !== u))
                              }
                            >
                              <X className="h-3 w-3" />
                            </button>
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>

              <div className="flex flex-wrap gap-6 pt-1">
                <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-slate-700">
                  <input
                    type="checkbox"
                    checked={isDefault}
                    onChange={(e) => setIsDefault(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-emerald-600"
                  />
                  <span>{isAr ? "تعيين كرئيسي (افتراضي)" : "Primary (Default)"}</span>
                </label>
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
                className="inline-flex items-center gap-2 rounded-lg bg-[#2b58c8] px-5 py-2 text-sm font-semibold text-white hover:bg-[#2349a8] disabled:opacity-60"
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
