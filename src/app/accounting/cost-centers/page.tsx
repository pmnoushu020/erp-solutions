"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Plus,
  Pencil,
  Trash2,
  X,
  Loader2,
  Search,
  Eye,
  Building2,
  UserCheck,
  Wallet,
  BookOpen,
  Receipt,
  HardDrive,
  ExternalLink,
} from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";
import { useWorkspace } from "@/components/WorkspaceProvider";

type CostCenterType =
  | "DEPARTMENT"
  | "BRANCH"
  | "PROJECT"
  | "WAREHOUSE"
  | "VEHICLE_FLEET"
  | "GENERAL";

type BudgetPeriod = "MONTHLY" | "QUARTERLY" | "ANNUAL";

interface AccountSummary {
  id: string;
  code: string;
  name: string;
  nameAr: string | null;
  accountType: string;
  isGroup?: boolean;
  balance?: number;
}

interface BranchOption {
  id: string;
  branchCode: string;
  branchName: string;
  city: string | null;
}

interface EmployeeOption {
  id: string;
  employeeCode: string;
  fullName: string;
  fullNameAr: string | null;
  jobTitle: string | null;
  department: string | null;
}

interface ParentCostCenterSummary {
  id: string;
  code: string;
  name: string;
  nameAr: string | null;
}

interface CostCenterProfileMeta {
  centerType: CostCenterType;
  allowDirectPosting: boolean;
  branchId: string | null;
  managerEmployeeId: string | null;
  location: string;
  phone: string;
  budgetLimit: number | null;
  budgetPeriod: BudgetPeriod;
  startDate: string;
  endDate: string;
  defaultExpenseAccountId: string | null;
  defaultRevenueAccountId: string | null;
  linkedAccountIds: string[];
  notes: string;
}

interface AccountBreakdownRow {
  accountId: string;
  code: string;
  name: string;
  nameAr: string | null;
  accountType: string;
  isMapped: boolean;
  isDefaultExpense: boolean;
  isDefaultRevenue: boolean;
  linesCount: number;
  debit: number;
  credit: number;
}

interface CostCenterRecord {
  id: string;
  code: string;
  name: string;
  nameAr: string | null;
  parentId: string | null;
  parent: ParentCostCenterSummary | null;
  description: string | null;
  isActive: boolean;
  profile: CostCenterProfileMeta;
  branch: BranchOption | null;
  manager: EmployeeOption | null;
  defaultExpenseAccount: AccountSummary | null;
  defaultRevenueAccount: AccountSummary | null;
  linkedAccounts: AccountSummary[];
  metrics: {
    journalLinesCount: number;
    journalDebit: number;
    journalCredit: number;
    expensesCount: number;
    expensesTotal: number;
    assetsCount: number;
    assetsValue: number;
    linkedAccountsCount: number;
    actualSpend: number;
    budgetUtilizationPct: number | null;
  };
  accountBreakdown: AccountBreakdownRow[];
  connections: {
    journals: Array<{
      id: string;
      entryNumber: string;
      entryDate: string;
      status: string;
      accountCode: string;
      accountName: string;
      accountNameAr: string | null;
      description: string;
      debit: number;
      credit: number;
    }>;
    expenses: Array<{
      id: string;
      expenseNumber: string;
      expenseDate: string;
      category: string;
      description: string;
      total: number;
      status: string;
    }>;
    assets: Array<{
      id: string;
      assetCode: string;
      name: string;
      nameAr: string | null;
      category: string;
      purchaseCost: number;
      netBookValue: number;
      status: string;
    }>;
  };
}

const TYPE_LABELS: Record<CostCenterType, { en: string; ar: string }> = {
  DEPARTMENT: { en: "Department", ar: "قسم" },
  BRANCH: { en: "Branch", ar: "فرع" },
  PROJECT: { en: "Project", ar: "مشروع" },
  WAREHOUSE: { en: "Warehouse", ar: "مستودع" },
  VEHICLE_FLEET: { en: "Vehicle / Fleet", ar: "مركبة / أسطول" },
  GENERAL: { en: "General", ar: "عام" },
};

const BUDGET_PERIOD_LABELS: Record<BudgetPeriod, { en: string; ar: string }> = {
  MONTHLY: { en: "Monthly", ar: "شهري" },
  QUARTERLY: { en: "Quarterly", ar: "ربع سنوي" },
  ANNUAL: { en: "Annual", ar: "سنوي" },
};

function suggestNextCostCenterCode(list: CostCenterRecord[]): string {
  let maxNum = 0;
  for (const item of list) {
    const m = item.code.match(/(\d+)$/);
    if (m) {
      const n = Number(m[1]);
      if (Number.isFinite(n) && n > maxNum) maxNum = n;
    }
  }
  return `CC-${String(maxNum + 1).padStart(2, "0")}`;
}

export default function CostCentersPage() {
  const { locale, t } = useLanguage();
  const { arabicEnabled } = useWorkspace();
  const isAr = locale === "ar";

  const [costCenters, setCostCenters] = useState<CostCenterRecord[]>([]);
  const [currency, setCurrency] = useState("SAR");
  const [chartAccounts, setChartAccounts] = useState<AccountSummary[]>([]);
  const [branches, setBranches] = useState<BranchOption[]>([]);
  const [employees, setEmployees] = useState<EmployeeOption[]>([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState<string>("ALL");
  const [statusFilter, setStatusFilter] = useState<"ALL" | "ACTIVE" | "INACTIVE">("ALL");

  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [nameAr, setNameAr] = useState("");
  const [parentId, setParentId] = useState("");
  const [description, setDescription] = useState("");
  const [status, setStatus] = useState<"ACTIVE" | "INACTIVE">("ACTIVE");

  const [centerType, setCenterType] = useState<CostCenterType>("DEPARTMENT");
  const [allowDirectPosting, setAllowDirectPosting] = useState(true);
  const [branchId, setBranchId] = useState("");
  const [managerEmployeeId, setManagerEmployeeId] = useState("");
  const [location, setLocation] = useState("");
  const [phone, setPhone] = useState("");
  const [budgetLimit, setBudgetLimit] = useState("");
  const [budgetPeriod, setBudgetPeriod] = useState<BudgetPeriod>("MONTHLY");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [defaultExpenseAccountId, setDefaultExpenseAccountId] = useState("");
  const [defaultRevenueAccountId, setDefaultRevenueAccountId] = useState("");
  const [linkedAccountIds, setLinkedAccountIds] = useState<string[]>([]);
  const [accountSearch, setAccountSearch] = useState("");
  const [notes, setNotes] = useState("");

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [detailCenterId, setDetailCenterId] = useState<string | null>(null);
  const [detailTab, setDetailTab] = useState<"accounts" | "journals" | "expenses" | "assets">(
    "accounts"
  );

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/accounting/cost-centers", {
        cache: "no-store",
      });
      const data = await res.json();
      setCostCenters(Array.isArray(data.costCenters) ? data.costCenters : []);
      if (typeof data.currency === "string" && data.currency) {
        setCurrency(data.currency);
      }
      if (data.options) {
        setChartAccounts(
          Array.isArray(data.options.chartAccounts) ? data.options.chartAccounts : []
        );
        setBranches(Array.isArray(data.options.branches) ? data.options.branches : []);
        setEmployees(Array.isArray(data.options.employees) ? data.options.employees : []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const postingAccounts = useMemo(
    () => chartAccounts.filter((a) => !a.isGroup),
    [chartAccounts]
  );

  const expenseAccounts = useMemo(
    () => postingAccounts.filter((a) => a.accountType === "EXPENSE"),
    [postingAccounts]
  );

  const revenueAccounts = useMemo(
    () => postingAccounts.filter((a) => a.accountType === "INCOME"),
    [postingAccounts]
  );

  const filteredAccountChecklist = useMemo(() => {
    const q = accountSearch.trim().toLowerCase();
    if (!q) return postingAccounts;
    return postingAccounts.filter(
      (a) =>
        a.code.toLowerCase().includes(q) ||
        a.name.toLowerCase().includes(q) ||
        (a.nameAr ?? "").toLowerCase().includes(q) ||
        a.accountType.toLowerCase().includes(q)
    );
  }, [postingAccounts, accountSearch]);

  const filteredCostCenters = useMemo(() => {
    const q = search.trim().toLowerCase();
    return costCenters.filter((cc) => {
      if (statusFilter === "ACTIVE" && !cc.isActive) return false;
      if (statusFilter === "INACTIVE" && cc.isActive) return false;
      if (typeFilter !== "ALL" && cc.profile.centerType !== typeFilter) return false;
      if (!q) return true;
      const hay = [
        cc.code,
        cc.name,
        cc.nameAr ?? "",
        cc.description ?? "",
        cc.parent?.name ?? "",
        cc.branch?.branchName ?? "",
        cc.manager?.fullName ?? "",
        cc.profile.location,
        cc.defaultExpenseAccount?.code ?? "",
        cc.defaultExpenseAccount?.name ?? "",
        cc.defaultRevenueAccount?.code ?? "",
        cc.defaultRevenueAccount?.name ?? "",
      ]
        .join(" ")
        .toLowerCase();
      return hay.includes(q);
    });
  }, [costCenters, search, typeFilter, statusFilter]);

  const summary = useMemo(() => {
    const total = costCenters.length;
    const active = costCenters.filter((c) => c.isActive).length;
    const totalBudget = costCenters
      .filter((c) => c.isActive && c.profile.budgetLimit)
      .reduce((s, c) => s + (c.profile.budgetLimit ?? 0), 0);
    const linkedRecords = costCenters.reduce(
      (s, c) =>
        s +
        c.metrics.journalLinesCount +
        c.metrics.expensesCount +
        c.metrics.assetsCount,
      0
    );
    const totalSpend = costCenters.reduce((s, c) => s + c.metrics.actualSpend, 0);
    const totalAssetsVal = costCenters.reduce((s, c) => s + c.metrics.assetsValue, 0);
    return {
      total,
      active,
      inactive: total - active,
      totalBudget,
      linkedRecords,
      totalSpend,
      totalAssetsVal,
    };
  }, [costCenters]);

  const detailCenter = useMemo(
    () => costCenters.find((c) => c.id === detailCenterId) ?? null,
    [costCenters, detailCenterId]
  );

  const openAdd = () => {
    setEditingId(null);
    setCode(suggestNextCostCenterCode(costCenters));
    setName("");
    setNameAr("");
    setParentId("");
    setDescription("");
    setStatus("ACTIVE");
    setCenterType("DEPARTMENT");
    setAllowDirectPosting(true);
    setBranchId("");
    setManagerEmployeeId("");
    setLocation("");
    setPhone("");
    setBudgetLimit("");
    setBudgetPeriod("MONTHLY");
    setStartDate("");
    setEndDate("");
    setDefaultExpenseAccountId("");
    setDefaultRevenueAccountId("");
    setLinkedAccountIds([]);
    setAccountSearch("");
    setNotes("");
    setError(null);
    setShowModal(true);
  };

  const openEdit = (cc: CostCenterRecord) => {
    setEditingId(cc.id);
    setCode(cc.code);
    setName(cc.name);
    setNameAr(cc.nameAr || "");
    setParentId(cc.parentId || "");
    setDescription(cc.description || "");
    setStatus(cc.isActive ? "ACTIVE" : "INACTIVE");
    setCenterType(cc.profile.centerType);
    setAllowDirectPosting(cc.profile.allowDirectPosting);
    setBranchId(cc.profile.branchId || "");
    setManagerEmployeeId(cc.profile.managerEmployeeId || "");
    setLocation(cc.profile.location || "");
    setPhone(cc.profile.phone || "");
    setBudgetLimit(
      cc.profile.budgetLimit !== null && cc.profile.budgetLimit !== undefined
        ? String(cc.profile.budgetLimit)
        : ""
    );
    setBudgetPeriod(cc.profile.budgetPeriod);
    setStartDate(cc.profile.startDate || "");
    setEndDate(cc.profile.endDate || "");
    setDefaultExpenseAccountId(cc.profile.defaultExpenseAccountId || "");
    setDefaultRevenueAccountId(cc.profile.defaultRevenueAccountId || "");
    setLinkedAccountIds(cc.profile.linkedAccountIds || []);
    setAccountSearch("");
    setNotes(cc.profile.notes || "");
    setError(null);
    setShowModal(true);
  };

  const openDetails = (
    cc: CostCenterRecord,
    tab: "accounts" | "journals" | "expenses" | "assets" = "accounts"
  ) => {
    setDetailCenterId(cc.id);
    setDetailTab(tab);
  };

  const toggleLinkedAccount = (accountId: string) => {
    setLinkedAccountIds((prev) =>
      prev.includes(accountId)
        ? prev.filter((id) => id !== accountId)
        : [...prev, accountId]
    );
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const url = editingId
        ? `/api/accounting/cost-centers/${editingId}`
        : "/api/accounting/cost-centers";
      const parsedBudget = budgetLimit.trim() === "" ? null : Number(budgetLimit);
      const res = await fetch(url, {
        method: editingId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code,
          name,
          nameAr,
          parentId: parentId || null,
          description,
          status,
          isActive: status === "ACTIVE",
          profile: {
            centerType,
            allowDirectPosting,
            branchId: branchId || null,
            managerEmployeeId: managerEmployeeId || null,
            location,
            phone,
            budgetLimit:
              parsedBudget !== null && Number.isFinite(parsedBudget)
                ? parsedBudget
                : null,
            budgetPeriod,
            startDate,
            endDate,
            defaultExpenseAccountId: defaultExpenseAccountId || null,
            defaultRevenueAccountId: defaultRevenueAccountId || null,
            linkedAccountIds,
            notes,
          },
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Failed to save cost center.");
        return;
      }
      setShowModal(false);
      await loadData();
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (
      !window.confirm(
        isAr ? "هل تريد حذف مركز التكلفة؟" : "Delete this cost center?"
      )
    ) {
      return;
    }
    await fetch(`/api/accounting/cost-centers/${id}`, { method: "DELETE" });
    if (detailCenterId === id) setDetailCenterId(null);
    await loadData();
  };

  const parentOptions = costCenters.filter((c) => c.id !== editingId);
  const fmtMoney = (n: number) =>
    `${n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${currency}`;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">
            {isAr ? "مراكز التكلفة" : "Cost Centers"}
          </h1>
          <p className="text-xs text-slate-500">
            {isAr
              ? "إدارة الأقسام والفروع والمشاريع وربطها بدليل الحسابات والمصروفات والقيود والأصول."
              : "Manage departments, branches, and projects connected to your Chart of Accounts, expenses, journals, and assets."}
          </p>
        </div>
        <button
          type="button"
          onClick={openAdd}
          className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white shadow-xs hover:bg-emerald-700"
        >
          <Plus className="h-4 w-4" strokeWidth={2.5} />
          <span>{isAr ? "إضافة مركز تكلفة" : "Add Cost Center"}</span>
        </button>
      </div>

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs">
          <p className="text-xs font-medium text-slate-500">
            {isAr ? "إجمالي مراكز التكلفة" : "Cost Centers"}
          </p>
          <p className="mt-1 text-2xl font-bold text-slate-900">{summary.total}</p>
          <p className="mt-0.5 text-[11px] text-slate-500">
            {summary.active} {isAr ? "نشط" : "Active"} · {summary.inactive}{" "}
            {isAr ? "غير نشط" : "Inactive"}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs">
          <p className="text-xs font-medium text-slate-500">
            {isAr ? "إجمالي الميزانيات المخصصة" : "Allocated Budgets"}
          </p>
          <p className="mt-1 text-2xl font-bold text-slate-900">
            {fmtMoney(summary.totalBudget)}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">
            {isAr ? "للمراكز النشطة المحددة بميزانية" : "Across active budgeted centers"}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs">
          <p className="text-xs font-medium text-slate-500">
            {isAr ? "الحركات والأصول المرتبطة" : "Connected Records"}
          </p>
          <p className="mt-1 text-2xl font-bold text-slate-900">
            {summary.linkedRecords}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">
            {isAr
              ? "بنود القيود والمصروفات والأصول الثابتة"
              : "Journal lines, expenses & fixed assets"}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs">
          <p className="text-xs font-medium text-slate-500">
            {isAr ? "المنصرف الفعلي / قيمة الأصول" : "Tracked Spend / Assets"}
          </p>
          <p className="mt-1 text-2xl font-bold text-emerald-700">
            {fmtMoney(summary.totalSpend)}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">
            {isAr ? "الأصول:" : "Assets:"} {fmtMoney(summary.totalAssetsVal)}
          </p>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-white p-3 shadow-2xs">
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute start-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={
              isAr
                ? "بحث بالرمز، الاسم، المدير، الفرع أو الحساب..."
                : "Search code, name, manager, branch, or linked account..."
            }
            className="w-full rounded-lg border border-slate-200 py-1.5 ps-9 pe-3 text-sm focus:border-emerald-500 focus:outline-none"
          />
        </div>
        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
          className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm text-slate-700"
        >
          <option value="ALL">{isAr ? "كل الأنواع" : "All Types"}</option>
          {(Object.keys(TYPE_LABELS) as CostCenterType[]).map((key) => (
            <option key={key} value={key}>
              {isAr ? TYPE_LABELS[key].ar : TYPE_LABELS[key].en}
            </option>
          ))}
        </select>
        <select
          value={statusFilter}
          onChange={(e) =>
            setStatusFilter(e.target.value as "ALL" | "ACTIVE" | "INACTIVE")
          }
          className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm text-slate-700"
        >
          <option value="ALL">{isAr ? "كل الحالات" : "All Status"}</option>
          <option value="ACTIVE">{isAr ? "نشط" : "Active"}</option>
          <option value="INACTIVE">{isAr ? "غير نشط" : "Inactive"}</option>
        </select>
      </div>

      {loading ? (
        <div className="flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white p-12 text-sm text-slate-500">
          <Loader2 className="h-4 w-4 animate-spin" />
          <span>{t.common.loading}</span>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-xs">
          <table className="w-full min-w-[980px] border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-600">
                <th className="px-4 py-3 text-start">{isAr ? "الرمز والنوع" : "Code & Type"}</th>
                <th className="px-4 py-3 text-start">
                  {isAr ? "مركز التكلفة والمسؤول" : "Cost Center & Owner"}
                </th>
                <th className="px-4 py-3 text-start">
                  {isAr ? "الحسابات المرتبطة" : "Connected Accounts"}
                </th>
                <th className="px-4 py-3 text-start">
                  {isAr ? "الميزانية والفعلي" : "Budget vs. Actual"}
                </th>
                <th className="px-4 py-3 text-center">
                  {isAr ? "الارتباطات" : "Linked Counts"}
                </th>
                <th className="px-4 py-3 text-center">{isAr ? "الحالة" : "Status"}</th>
                <th className="px-4 py-3 text-end">{isAr ? "إجراءات" : "Actions"}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredCostCenters.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-12 text-center text-sm text-slate-500">
                    {isAr
                      ? "لا توجد مراكز تكلفة مطابقة."
                      : 'No cost centers found. Click "Add Cost Center" to create one.'}
                  </td>
                </tr>
              ) : (
                filteredCostCenters.map((cc) => {
                  const typeLbl = TYPE_LABELS[cc.profile.centerType];
                  const pct = cc.metrics.budgetUtilizationPct;
                  const barColor =
                    pct === null
                      ? "bg-slate-300"
                      : pct >= 100
                        ? "bg-rose-500"
                        : pct >= 80
                          ? "bg-amber-500"
                          : "bg-emerald-500";
                  return (
                    <tr key={cc.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 align-top">
                        <div className="font-mono text-sm font-bold text-slate-900">
                          {cc.code}
                        </div>
                        <div className="mt-1 flex flex-wrap gap-1">
                          <span className="inline-flex rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-700">
                            {isAr ? typeLbl.ar : typeLbl.en}
                          </span>
                          {!cc.profile.allowDirectPosting && (
                            <span className="inline-flex rounded bg-indigo-50 px-1.5 py-0.5 text-[10px] font-semibold text-indigo-700">
                              {isAr ? "مجموعة رئيسية" : "Group"}
                            </span>
                          )}
                        </div>
                      </td>

                      <td className="px-4 py-3 align-top">
                        <button
                          type="button"
                          onClick={() => openDetails(cc, "accounts")}
                          className="text-start font-semibold text-slate-900 hover:text-emerald-700"
                        >
                          {isAr && cc.nameAr ? cc.nameAr : cc.name}
                        </button>
                        {cc.parent && (
                          <div className="text-[11px] text-slate-500">
                            {isAr ? "تحت:" : "Parent:"} {cc.parent.code} —{" "}
                            {isAr && cc.parent.nameAr ? cc.parent.nameAr : cc.parent.name}
                          </div>
                        )}
                        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-slate-600">
                          {cc.branch && (
                            <span className="inline-flex items-center gap-1">
                              <Building2 className="h-3 w-3 text-slate-400" />
                              {cc.branch.branchCode} {cc.branch.branchName}
                            </span>
                          )}
                          {cc.manager && (
                            <span className="inline-flex items-center gap-1">
                              <UserCheck className="h-3 w-3 text-slate-400" />
                              {isAr && cc.manager.fullNameAr
                                ? cc.manager.fullNameAr
                                : cc.manager.fullName}
                            </span>
                          )}
                          {!cc.branch && !cc.manager && cc.profile.location && (
                            <span>{cc.profile.location}</span>
                          )}
                        </div>
                      </td>

                      <td className="px-4 py-3 align-top text-xs">
                        {cc.defaultExpenseAccount && (
                          <div className="truncate text-slate-700">
                            <span className="font-semibold text-rose-700">EXP:</span>{" "}
                            <span className="font-mono">{cc.defaultExpenseAccount.code}</span>{" "}
                            {isAr && cc.defaultExpenseAccount.nameAr
                              ? cc.defaultExpenseAccount.nameAr
                              : cc.defaultExpenseAccount.name}
                          </div>
                        )}
                        {cc.defaultRevenueAccount && (
                          <div className="mt-0.5 truncate text-slate-700">
                            <span className="font-semibold text-emerald-700">REV:</span>{" "}
                            <span className="font-mono">{cc.defaultRevenueAccount.code}</span>{" "}
                            {isAr && cc.defaultRevenueAccount.nameAr
                              ? cc.defaultRevenueAccount.nameAr
                              : cc.defaultRevenueAccount.name}
                          </div>
                        )}
                        {cc.metrics.linkedAccountsCount > 0 ? (
                          <button
                            type="button"
                            onClick={() => openDetails(cc, "accounts")}
                            className="mt-1 inline-flex items-center gap-1 rounded bg-blue-50 px-2 py-0.5 text-[11px] font-medium text-blue-700 hover:bg-blue-100"
                          >
                            {cc.metrics.linkedAccountsCount}{" "}
                            {isAr ? "حساب مرتبط" : "linked account(s)"}
                          </button>
                        ) : (
                          !cc.defaultExpenseAccount &&
                          !cc.defaultRevenueAccount && (
                            <span className="text-slate-400">—</span>
                          )
                        )}
                      </td>

                      <td className="px-4 py-3 align-top text-xs">
                        <div className="font-semibold text-slate-800">
                          {isAr ? "المنصرف:" : "Actual:"} {fmtMoney(cc.metrics.actualSpend)}
                        </div>
                        {cc.profile.budgetLimit !== null ? (
                          <div className="mt-1 w-40">
                            <div className="flex justify-between text-[11px] text-slate-500">
                              <span>
                                {isAr ? "الميزانية:" : "Budget:"}{" "}
                                {cc.profile.budgetLimit.toLocaleString()}
                              </span>
                              <span>{pct ?? 0}%</span>
                            </div>
                            <div className="mt-0.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                              <div
                                className={`h-full rounded-full ${barColor}`}
                                style={{ width: `${Math.min(100, pct ?? 0)}%` }}
                              />
                            </div>
                          </div>
                        ) : (
                          <span className="text-[11px] text-slate-400">
                            {isAr ? "بدون حد ميزانية" : "No budget limit"}
                          </span>
                        )}
                      </td>

                      <td className="px-4 py-3 align-top text-center">
                        <div className="flex flex-wrap justify-center gap-1">
                          <button
                            type="button"
                            onClick={() => openDetails(cc, "journals")}
                            className="rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[11px] font-medium text-slate-700 hover:bg-slate-100"
                            title={isAr ? "بنود القيود" : "Journal Lines"}
                          >
                            JRN: {cc.metrics.journalLinesCount}
                          </button>
                          <button
                            type="button"
                            onClick={() => openDetails(cc, "expenses")}
                            className="rounded border border-amber-200 bg-amber-50 px-1.5 py-0.5 text-[11px] font-medium text-amber-800 hover:bg-amber-100"
                            title={isAr ? "المصروفات" : "Expenses"}
                          >
                            EXP: {cc.metrics.expensesCount}
                          </button>
                          <button
                            type="button"
                            onClick={() => openDetails(cc, "assets")}
                            className="rounded border border-emerald-200 bg-emerald-50 px-1.5 py-0.5 text-[11px] font-medium text-emerald-800 hover:bg-emerald-100"
                            title={isAr ? "الأصول الثابتة" : "Fixed Assets"}
                          >
                            AST: {cc.metrics.assetsCount}
                          </button>
                        </div>
                      </td>

                      <td className="px-4 py-3 align-top text-center">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                            cc.isActive
                              ? "bg-emerald-50 text-emerald-700"
                              : "bg-slate-100 text-slate-500"
                          }`}
                        >
                          {cc.isActive
                            ? isAr
                              ? "نشط"
                              : "Active"
                            : isAr
                              ? "غير نشط"
                              : "Inactive"}
                        </span>
                      </td>

                      <td className="px-4 py-3 align-top">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => openDetails(cc, "accounts")}
                            className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-50"
                            title={isAr ? "عرض التفاصيل والحسابات" : "View Accounts & Links"}
                          >
                            <Eye className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => openEdit(cc)}
                            className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-50"
                            title={isAr ? "تعديل" : "Edit"}
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDelete(cc.id)}
                            className="rounded-lg border border-rose-200 bg-rose-50 p-1.5 text-rose-600 hover:bg-rose-100"
                            title={isAr ? "حذف" : "Delete"}
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* Detailed Add / Edit Cost Center Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <form
            onSubmit={handleSave}
            className="flex max-h-[92vh] w-full max-w-3xl flex-col rounded-xl border border-slate-200 bg-white shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  {editingId
                    ? isAr
                      ? "تعديل مركز التكلفة"
                      : "Edit Cost Center"
                    : isAr
                      ? "إضافة مركز تكلفة"
                      : "Add Cost Center"}
                </h3>
                <p className="text-xs text-slate-500">
                  {isAr
                    ? "حدد البيانات الأساسية، المسؤول، الميزانية، والحسابات المرتبطة في شجرة الحسابات."
                    : "Configure identity, owner, budget controls, and connected Chart of Accounts."}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 space-y-5 overflow-y-auto p-5">
              {error && (
                <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                  {error}
                </div>
              )}

              {/* Section 1: Identity & Hierarchy */}
              <div className="space-y-3">
                <h4 className="border-b border-slate-100 pb-1.5 text-xs font-bold uppercase tracking-wider text-slate-500">
                  {isAr ? "1. الهوية والتصنيف والهرمية" : "1. Identity & Hierarchy"}
                </h4>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700">
                      {isAr ? "الرمز" : "Code"} *
                    </label>
                    <input
                      type="text"
                      required
                      value={code}
                      onChange={(e) => setCode(e.target.value)}
                      placeholder="CC-01"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700">
                      {isAr ? "النوع" : "Cost Center Type"}
                    </label>
                    <select
                      value={centerType}
                      onChange={(e) => setCenterType(e.target.value as CostCenterType)}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                    >
                      {(Object.keys(TYPE_LABELS) as CostCenterType[]).map((key) => (
                        <option key={key} value={key}>
                          {isAr ? TYPE_LABELS[key].ar : TYPE_LABELS[key].en}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700">
                      {isAr ? "مستوى الترحيل" : "Posting Level"}
                    </label>
                    <select
                      value={allowDirectPosting ? "POSTING" : "GROUP"}
                      onChange={(e) => setAllowDirectPosting(e.target.value === "POSTING")}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                    >
                      <option value="POSTING">
                        {isAr ? "مركز ترحيل (تشغيلي)" : "Posting Center"}
                      </option>
                      <option value="GROUP">
                        {isAr ? "مجموعة رئيسية (تجميعي)" : "Group Header Only"}
                      </option>
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700">
                      {isAr ? "الحالة" : "Status"}
                    </label>
                    <select
                      value={status}
                      onChange={(e) =>
                        setStatus(e.target.value as "ACTIVE" | "INACTIVE")
                      }
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                    >
                      <option value="ACTIVE">{isAr ? "نشط" : "Active"}</option>
                      <option value="INACTIVE">{isAr ? "غير نشط" : "Inactive"}</option>
                    </select>
                  </div>
                </div>

                <div className={`grid grid-cols-1 gap-3 ${arabicEnabled ? "sm:grid-cols-2" : ""}`}>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700">
                      {arabicEnabled ? (isAr ? "الاسم (إنجليزي)" : "Name (English)") : "Cost Center Name"} *
                    </label>
                    <input
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="e.g. Mumbai Head Office"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  {arabicEnabled && (
                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-700">
                        {isAr ? "الاسم (عربي)" : "Name (Arabic)"}
                      </label>
                      <input
                        type="text"
                        dir="rtl"
                        value={nameAr}
                        onChange={(e) => setNameAr(e.target.value)}
                        placeholder="مثال: فرع الرياض الرئيسي"
                        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                      />
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700">
                      {isAr ? "مركز التكلفة الرئيسي (الأب)" : "Parent Cost Center"}
                    </label>
                    <select
                      value={parentId}
                      onChange={(e) => setParentId(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                    >
                      <option value="">
                        {isAr ? "بدون (مركز تكلفة رئيسي)" : "None (Top Level)"}
                      </option>
                      {parentOptions.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.code} — {isAr && p.nameAr ? p.nameAr : p.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700">
                      {isAr ? "الوصف" : "Description"}
                    </label>
                    <input
                      type="text"
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder={
                        isAr ? "وصف مختصر للغرض أو النطاق" : "Short scope or purpose"
                      }
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                </div>
              </div>

              {/* Section 2: Ownership & Branch */}
              <div className="space-y-3">
                <h4 className="border-b border-slate-100 pb-1.5 text-xs font-bold uppercase tracking-wider text-slate-500">
                  {isAr ? "2. الفرع والمسؤولية والموقع" : "2. Branch, Ownership & Location"}
                </h4>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700">
                      {isAr ? "الفرع المرتبط" : "Linked Branch"}
                    </label>
                    <select
                      value={branchId}
                      onChange={(e) => setBranchId(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                    >
                      <option value="">
                        {isAr ? "— غير مرتبط بفرع محدد —" : "— Not Linked to a Branch —"}
                      </option>
                      {branches.map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.branchCode} — {b.branchName}
                          {b.city ? ` (${b.city})` : ""}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700">
                      {isAr ? "مدير / مسؤول مركز التكلفة" : "Responsible Manager"}
                    </label>
                    <select
                      value={managerEmployeeId}
                      onChange={(e) => setManagerEmployeeId(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                    >
                      <option value="">
                        {isAr ? "— اختر موظفاً —" : "— Select Employee —"}
                      </option>
                      {employees.map((emp) => (
                        <option key={emp.id} value={emp.id}>
                          {emp.employeeCode} —{" "}
                          {isAr && emp.fullNameAr ? emp.fullNameAr : emp.fullName}
                          {emp.jobTitle ? ` (${emp.jobTitle})` : ""}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700">
                      {isAr ? "الموقع / المدينة" : "Location / Site"}
                    </label>
                    <input
                      type="text"
                      value={location}
                      onChange={(e) => setLocation(e.target.value)}
                      placeholder={isAr ? "مثال: المنطقة الصناعية - الرياض" : "e.g. Olaya District, Riyadh"}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700">
                      {isAr ? "هاتف التواصل" : "Contact Phone"}
                    </label>
                    <input
                      type="text"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+966 5x xxx xxxx"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                </div>
              </div>

              {/* Section 3: Budget & Timeline */}
              <div className="space-y-3">
                <h4 className="border-b border-slate-100 pb-1.5 text-xs font-bold uppercase tracking-wider text-slate-500">
                  {isAr ? "3. الميزانية التقديرية والمدة" : "3. Budget Control & Dates"}
                </h4>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700">
                      {isAr ? "فترة الميزانية" : "Budget Period"}
                    </label>
                    <select
                      value={budgetPeriod}
                      onChange={(e) => setBudgetPeriod(e.target.value as BudgetPeriod)}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                    >
                      {(Object.keys(BUDGET_PERIOD_LABELS) as BudgetPeriod[]).map((k) => (
                        <option key={k} value={k}>
                          {isAr ? BUDGET_PERIOD_LABELS[k].ar : BUDGET_PERIOD_LABELS[k].en}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700">
                      {isAr ? `الحد الأقصى (${currency})` : `Budget Limit (${currency})`}
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={budgetLimit}
                      onChange={(e) => setBudgetLimit(e.target.value)}
                      placeholder="0.00"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700">
                      {isAr ? "تاريخ البدء" : "Start Date"}
                    </label>
                    <input
                      type="date"
                      value={startDate}
                      onChange={(e) => setStartDate(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700">
                      {isAr ? "تاريخ الانتهاء" : "End Date"}
                    </label>
                    <input
                      type="date"
                      value={endDate}
                      onChange={(e) => setEndDate(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                </div>
              </div>

              {/* Section 4: Connected Accounts (Chart of Accounts) */}
              <div className="space-y-3">
                <h4 className="border-b border-slate-100 pb-1.5 text-xs font-bold uppercase tracking-wider text-slate-500">
                  {isAr
                    ? "4. الربط مع شجرة الحسابات"
                    : "4. Connect to Related Accounts (Chart of Accounts)"}
                </h4>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700">
                      {isAr ? "حساب المصروفات الافتراضي" : "Default Expense Account"}
                    </label>
                    <select
                      value={defaultExpenseAccountId}
                      onChange={(e) => setDefaultExpenseAccountId(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                    >
                      <option value="">{isAr ? "— غير محدد —" : "— None —"}</option>
                      {(expenseAccounts.length > 0 ? expenseAccounts : postingAccounts).map(
                        (a) => (
                          <option key={a.id} value={a.id}>
                            {a.code} — {isAr && a.nameAr ? a.nameAr : a.name}
                          </option>
                        )
                      )}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700">
                      {isAr ? "حساب الإيرادات الافتراضي" : "Default Revenue Account"}
                    </label>
                    <select
                      value={defaultRevenueAccountId}
                      onChange={(e) => setDefaultRevenueAccountId(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                    >
                      <option value="">{isAr ? "— غير محدد —" : "— None —"}</option>
                      {(revenueAccounts.length > 0 ? revenueAccounts : postingAccounts).map(
                        (a) => (
                          <option key={a.id} value={a.id}>
                            {a.code} — {isAr && a.nameAr ? a.nameAr : a.name}
                          </option>
                        )
                      )}
                    </select>
                  </div>
                </div>

                <div>
                  <div className="mb-1.5 flex items-center justify-between gap-2">
                    <label className="text-xs font-medium text-slate-700">
                      {isAr
                        ? `حسابات دفتر الأستاذ الإضافية المرتبطة (${linkedAccountIds.length} محدد)`
                        : `Additional Linked Ledger Accounts (${linkedAccountIds.length} selected)`}
                    </label>
                    <input
                      type="text"
                      value={accountSearch}
                      onChange={(e) => setAccountSearch(e.target.value)}
                      placeholder={isAr ? "تصفية الحسابات..." : "Filter accounts..."}
                      className="w-48 rounded border border-slate-200 px-2.5 py-1 text-xs"
                    />
                  </div>
                  <div className="max-h-40 overflow-y-auto rounded-lg border border-slate-200 bg-slate-50/50 p-2">
                    <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                      {filteredAccountChecklist.map((acc) => {
                        const checked = linkedAccountIds.includes(acc.id);
                        return (
                          <label
                            key={acc.id}
                            className={`flex cursor-pointer items-center justify-between gap-2 rounded-md border px-2.5 py-1.5 text-xs transition ${
                              checked
                                ? "border-emerald-300 bg-emerald-50/80 text-slate-900"
                                : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                            }`}
                          >
                            <span className="flex min-w-0 items-center gap-2">
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => toggleLinkedAccount(acc.id)}
                                className="h-3.5 w-3.5 rounded border-slate-300 text-emerald-600"
                              />
                              <span className="font-mono font-semibold text-slate-800">
                                {acc.code}
                              </span>
                              <span className="truncate">
                                {isAr && acc.nameAr ? acc.nameAr : acc.name}
                              </span>
                            </span>
                            <span className="shrink-0 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600">
                              {acc.accountType}
                            </span>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    {isAr ? "ملاحظات داخلية" : "Internal Notes"}
                  </label>
                  <textarea
                    rows={2}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2 border-t border-slate-100 px-5 py-3.5">
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700"
              >
                {t.common.cancel}
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-5 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
              >
                {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>{t.common.save}</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Cost Center Connected Accounts & Records Detail Modal */}
      {detailCenter && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <div className="flex max-h-[90vh] w-full max-w-4xl flex-col rounded-xl border border-slate-200 bg-white shadow-2xl">
            <div className="flex items-start justify-between border-b border-slate-100 px-5 py-4">
              <div>
                <div className="flex items-center gap-2">
                  <span className="rounded bg-slate-900 px-2 py-0.5 font-mono text-xs font-bold text-white">
                    {detailCenter.code}
                  </span>
                  <h3 className="text-base font-bold text-slate-900">
                    {isAr && detailCenter.nameAr ? detailCenter.nameAr : detailCenter.name}
                  </h3>
                  <span className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                    {isAr
                      ? TYPE_LABELS[detailCenter.profile.centerType].ar
                      : TYPE_LABELS[detailCenter.profile.centerType].en}
                  </span>
                </div>
                <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-600">
                  {detailCenter.branch && (
                    <span>
                      {isAr ? "الفرع:" : "Branch:"} {detailCenter.branch.branchCode}{" "}
                      {detailCenter.branch.branchName}
                    </span>
                  )}
                  {detailCenter.manager && (
                    <span>
                      {isAr ? "المسؤول:" : "Manager:"}{" "}
                      {isAr && detailCenter.manager.fullNameAr
                        ? detailCenter.manager.fullNameAr
                        : detailCenter.manager.fullName}
                    </span>
                  )}
                  {detailCenter.profile.location && (
                    <span>
                      {isAr ? "الموقع:" : "Location:"} {detailCenter.profile.location}
                    </span>
                  )}
                  {detailCenter.profile.startDate && (
                    <span>
                      {isAr ? "الفترة:" : "Dates:"} {detailCenter.profile.startDate}
                      {detailCenter.profile.endDate ? ` → ${detailCenter.profile.endDate}` : ""}
                    </span>
                  )}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const target = detailCenter;
                    setDetailCenterId(null);
                    openEdit(target);
                  }}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <Pencil className="h-3.5 w-3.5" />
                  <span>{isAr ? "تعديل" : "Edit"}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setDetailCenterId(null)}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Metric Strip inside Detail */}
            <div className="grid grid-cols-2 gap-3 border-b border-slate-100 bg-slate-50/70 px-5 py-3 sm:grid-cols-4">
              <div>
                <p className="text-[11px] text-slate-500">
                  {isAr ? "مدين / دائن القيود" : "Journal Debit / Credit"}
                </p>
                <p className="text-xs font-bold text-slate-900">
                  {fmtMoney(detailCenter.metrics.journalDebit)} /{" "}
                  {fmtMoney(detailCenter.metrics.journalCredit)}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-slate-500">
                  {isAr ? "إجمالي المصروفات" : "Finance Expenses"}
                </p>
                <p className="text-xs font-bold text-amber-700">
                  {fmtMoney(detailCenter.metrics.expensesTotal)} (
                  {detailCenter.metrics.expensesCount})
                </p>
              </div>
              <div>
                <p className="text-[11px] text-slate-500">
                  {isAr ? "قيمة الأصول الثابتة" : "Assigned Fixed Assets"}
                </p>
                <p className="text-xs font-bold text-emerald-700">
                  {fmtMoney(detailCenter.metrics.assetsValue)} (
                  {detailCenter.metrics.assetsCount})
                </p>
              </div>
              <div>
                <p className="text-[11px] text-slate-500">
                  {isAr ? "حالة الميزانية" : "Budget Status"}
                </p>
                <p className="text-xs font-bold text-slate-900">
                  {detailCenter.profile.budgetLimit !== null
                    ? `${fmtMoney(detailCenter.metrics.actualSpend)} / ${fmtMoney(detailCenter.profile.budgetLimit)} (${detailCenter.metrics.budgetUtilizationPct ?? 0}%)`
                    : isAr
                      ? "بدون ميزانية"
                      : "No Budget Limit"}
                </p>
              </div>
            </div>

            {/* Tabs */}
            <div className="flex flex-wrap gap-1 border-b border-slate-200 px-5 pt-2.5">
              <button
                type="button"
                onClick={() => setDetailTab("accounts")}
                className={`inline-flex items-center gap-1.5 border-b-2 px-3 py-2 text-xs font-semibold ${
                  detailTab === "accounts"
                    ? "border-emerald-600 text-emerald-700"
                    : "border-transparent text-slate-600 hover:text-slate-900"
                }`}
              >
                <BookOpen className="h-3.5 w-3.5" />
                <span>
                  {isAr ? "الحسابات المرتبطة" : "Connected Accounts"} (
                  {detailCenter.accountBreakdown.length})
                </span>
              </button>
              <button
                type="button"
                onClick={() => setDetailTab("journals")}
                className={`inline-flex items-center gap-1.5 border-b-2 px-3 py-2 text-xs font-semibold ${
                  detailTab === "journals"
                    ? "border-emerald-600 text-emerald-700"
                    : "border-transparent text-slate-600 hover:text-slate-900"
                }`}
              >
                <Wallet className="h-3.5 w-3.5" />
                <span>
                  {isAr ? "القيود اليومية" : "Journal Lines"} (
                  {detailCenter.metrics.journalLinesCount})
                </span>
              </button>
              <button
                type="button"
                onClick={() => setDetailTab("expenses")}
                className={`inline-flex items-center gap-1.5 border-b-2 px-3 py-2 text-xs font-semibold ${
                  detailTab === "expenses"
                    ? "border-emerald-600 text-emerald-700"
                    : "border-transparent text-slate-600 hover:text-slate-900"
                }`}
              >
                <Receipt className="h-3.5 w-3.5" />
                <span>
                  {isAr ? "المصروفات" : "Expenses"} (
                  {detailCenter.metrics.expensesCount})
                </span>
              </button>
              <button
                type="button"
                onClick={() => setDetailTab("assets")}
                className={`inline-flex items-center gap-1.5 border-b-2 px-3 py-2 text-xs font-semibold ${
                  detailTab === "assets"
                    ? "border-emerald-600 text-emerald-700"
                    : "border-transparent text-slate-600 hover:text-slate-900"
                }`}
              >
                <HardDrive className="h-3.5 w-3.5" />
                <span>
                  {isAr ? "الأصول الثابتة" : "Fixed Assets"} (
                  {detailCenter.metrics.assetsCount})
                </span>
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5">
              {detailTab === "accounts" && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <p className="text-xs text-slate-500">
                      {isAr
                        ? "جميع حسابات شجرة الحسابات المربوطة بهذا المركز أو المستخدمة في قيوده."
                        : "Chart of Accounts explicitly mapped to this cost center or posted in its journal lines."}
                    </p>
                    <Link
                      href="/accounting/chart-of-accounts"
                      className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:underline"
                    >
                      <span>{isAr ? "شجرة الحسابات" : "Chart of Accounts"}</span>
                      <ExternalLink className="h-3 w-3" />
                    </Link>
                  </div>
                  {detailCenter.accountBreakdown.length === 0 ? (
                    <div className="rounded-lg border border-dashed border-slate-200 p-8 text-center text-xs text-slate-500">
                      {isAr
                        ? "لا توجد حسابات مرتبطة بعد. قم بتعديل مركز التكلفة لربط الحسابات الافتراضية أو الإضافية."
                        : "No accounts linked yet. Edit this cost center to map default or additional Chart of Accounts."}
                    </div>
                  ) : (
                    <div className="overflow-x-auto rounded-lg border border-slate-200">
                      <table className="w-full border-collapse text-xs">
                        <thead>
                          <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                            <th className="px-3 py-2 text-start">{isAr ? "الرمز" : "Code"}</th>
                            <th className="px-3 py-2 text-start">{isAr ? "الحساب" : "Account"}</th>
                            <th className="px-3 py-2 text-start">{isAr ? "النوع" : "Type"}</th>
                            <th className="px-3 py-2 text-start">{isAr ? "الربط" : "Link"}</th>
                            <th className="px-3 py-2 text-center">{isAr ? "البنود" : "Lines"}</th>
                            <th className="px-3 py-2 text-end">{isAr ? "مدين" : "Debit"}</th>
                            <th className="px-3 py-2 text-end">{isAr ? "دائن" : "Credit"}</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {detailCenter.accountBreakdown.map((row) => (
                            <tr key={row.accountId}>
                              <td className="px-3 py-2 font-mono font-semibold text-slate-900">
                                {row.code}
                              </td>
                              <td className="px-3 py-2 font-medium text-slate-800">
                                {isAr && row.nameAr ? row.nameAr : row.name}
                              </td>
                              <td className="px-3 py-2 text-slate-600">{row.accountType}</td>
                              <td className="px-3 py-2">
                                <div className="flex flex-wrap gap-1">
                                  {row.isDefaultExpense && (
                                    <span className="rounded bg-rose-50 px-1.5 py-0.5 text-[10px] font-semibold text-rose-700">
                                      Default Exp
                                    </span>
                                  )}
                                  {row.isDefaultRevenue && (
                                    <span className="rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700">
                                      Default Rev
                                    </span>
                                  )}
                                  {row.isMapped &&
                                    !row.isDefaultExpense &&
                                    !row.isDefaultRevenue && (
                                      <span className="rounded bg-blue-50 px-1.5 py-0.5 text-[10px] font-semibold text-blue-700">
                                        Mapped
                                      </span>
                                    )}
                                  {row.linesCount > 0 && (
                                    <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-700">
                                      Posted
                                    </span>
                                  )}
                                </div>
                              </td>
                              <td className="px-3 py-2 text-center">{row.linesCount}</td>
                              <td className="px-3 py-2 text-end font-mono">
                                {row.debit.toFixed(2)}
                              </td>
                              <td className="px-3 py-2 text-end font-mono">
                                {row.credit.toFixed(2)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}

              {detailTab === "journals" && (
                <div className="space-y-3">
                  <div className="flex justify-end">
                    <Link
                      href="/accounting/journal-entries/new"
                      className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:underline"
                    >
                      <span>{isAr ? "+ قيد يومية جديد" : "+ New Journal Entry"}</span>
                      <ExternalLink className="h-3 w-3" />
                    </Link>
                  </div>
                  {detailCenter.connections.journals.length === 0 ? (
                    <div className="rounded-lg border border-dashed border-slate-200 p-8 text-center text-xs text-slate-500">
                      {isAr ? "لا توجد بنود قيود مسجلة لهذا المركز." : "No journal lines linked to this cost center yet."}
                    </div>
                  ) : (
                    <div className="overflow-x-auto rounded-lg border border-slate-200">
                      <table className="w-full border-collapse text-xs">
                        <thead>
                          <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                            <th className="px-3 py-2 text-start">#</th>
                            <th className="px-3 py-2 text-start">{isAr ? "التاريخ" : "Date"}</th>
                            <th className="px-3 py-2 text-start">{isAr ? "الحساب" : "Account"}</th>
                            <th className="px-3 py-2 text-start">{isAr ? "الوصف" : "Description"}</th>
                            <th className="px-3 py-2 text-end">{isAr ? "مدين" : "Debit"}</th>
                            <th className="px-3 py-2 text-end">{isAr ? "دائن" : "Credit"}</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {detailCenter.connections.journals.map((j) => (
                            <tr key={j.id}>
                              <td className="px-3 py-2 font-mono font-semibold">{j.entryNumber}</td>
                              <td className="px-3 py-2 text-slate-600">{j.entryDate}</td>
                              <td className="px-3 py-2">
                                <span className="font-mono">{j.accountCode}</span>{" "}
                                {isAr && j.accountNameAr ? j.accountNameAr : j.accountName}
                              </td>
                              <td className="px-3 py-2 text-slate-600">{j.description || "—"}</td>
                              <td className="px-3 py-2 text-end font-mono">{j.debit.toFixed(2)}</td>
                              <td className="px-3 py-2 text-end font-mono">{j.credit.toFixed(2)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}

              {detailTab === "expenses" && (
                <div className="space-y-3">
                  <div className="flex justify-end">
                    <Link
                      href="/finance/expenses"
                      className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:underline"
                    >
                      <span>{isAr ? "إدارة المصروفات" : "Open Finance Expenses"}</span>
                      <ExternalLink className="h-3 w-3" />
                    </Link>
                  </div>
                  {detailCenter.connections.expenses.length === 0 ? (
                    <div className="rounded-lg border border-dashed border-slate-200 p-8 text-center text-xs text-slate-500">
                      {isAr ? "لا توجد مصروفات مرتبطة بهذا المركز." : "No expenses linked to this cost center yet."}
                    </div>
                  ) : (
                    <div className="overflow-x-auto rounded-lg border border-slate-200">
                      <table className="w-full border-collapse text-xs">
                        <thead>
                          <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                            <th className="px-3 py-2 text-start">#</th>
                            <th className="px-3 py-2 text-start">{isAr ? "التاريخ" : "Date"}</th>
                            <th className="px-3 py-2 text-start">{isAr ? "الفئة" : "Category"}</th>
                            <th className="px-3 py-2 text-start">{isAr ? "الوصف" : "Description"}</th>
                            <th className="px-3 py-2 text-end">{isAr ? "الإجمالي" : "Total"}</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {detailCenter.connections.expenses.map((ex) => (
                            <tr key={ex.id}>
                              <td className="px-3 py-2 font-mono font-semibold">{ex.expenseNumber}</td>
                              <td className="px-3 py-2 text-slate-600">{ex.expenseDate}</td>
                              <td className="px-3 py-2">{ex.category || "—"}</td>
                              <td className="px-3 py-2 text-slate-600">{ex.description}</td>
                              <td className="px-3 py-2 text-end font-mono font-semibold">
                                {fmtMoney(ex.total)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}

              {detailTab === "assets" && (
                <div className="space-y-3">
                  <div className="flex justify-end">
                    <Link
                      href="/accounting/assets"
                      className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:underline"
                    >
                      <span>{isAr ? "الأصول الثابتة" : "Open Fixed Assets"}</span>
                      <ExternalLink className="h-3 w-3" />
                    </Link>
                  </div>
                  {detailCenter.connections.assets.length === 0 ? (
                    <div className="rounded-lg border border-dashed border-slate-200 p-8 text-center text-xs text-slate-500">
                      {isAr ? "لا توجد أصول ثابتة مرتبطة بهذا المركز." : "No fixed assets linked to this cost center yet."}
                    </div>
                  ) : (
                    <div className="overflow-x-auto rounded-lg border border-slate-200">
                      <table className="w-full border-collapse text-xs">
                        <thead>
                          <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                            <th className="px-3 py-2 text-start">{isAr ? "الرمز" : "Asset Code"}</th>
                            <th className="px-3 py-2 text-start">{isAr ? "الأصل" : "Asset"}</th>
                            <th className="px-3 py-2 text-start">{isAr ? "الفئة" : "Category"}</th>
                            <th className="px-3 py-2 text-end">{isAr ? "التكلفة" : "Purchase Cost"}</th>
                            <th className="px-3 py-2 text-end">{isAr ? "القيمة الدفترية" : "Net Book Value"}</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {detailCenter.connections.assets.map((ast) => (
                            <tr key={ast.id}>
                              <td className="px-3 py-2 font-mono font-semibold">{ast.assetCode}</td>
                              <td className="px-3 py-2 font-medium">
                                {isAr && ast.nameAr ? ast.nameAr : ast.name}
                              </td>
                              <td className="px-3 py-2 text-slate-600">{ast.category || "—"}</td>
                              <td className="px-3 py-2 text-end font-mono">
                                {fmtMoney(ast.purchaseCost)}
                              </td>
                              <td className="px-3 py-2 text-end font-mono font-semibold">
                                {fmtMoney(ast.netBookValue)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}

              {detailCenter.profile.notes && (
                <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs text-slate-600">
                  <span className="font-semibold text-slate-800">
                    {isAr ? "ملاحظات:" : "Notes:"}
                  </span>{" "}
                  {detailCenter.profile.notes}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
