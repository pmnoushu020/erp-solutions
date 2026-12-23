"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Plus,
  Pencil,
  Trash2,
  X,
  Loader2,
  ChevronRight,
  ChevronDown,
  FolderTree,
  FolderPlus,
} from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";

interface ChartAccountRecord {
  id: string;
  code: string;
  name: string;
  nameAr: string | null;
  accountType: string;
  parentCode: string | null;
  isGroup: boolean;
  isActive: boolean;
  description: string | null;
}

interface TreeRow {
  account: ChartAccountRecord;
  depth: number;
  hasChildren: boolean;
}

const ACCOUNT_CATEGORIES = [
  { value: "ASSET", label: "Assets", labelAr: "الأصول" },
  { value: "LIABILITY", label: "Liabilities", labelAr: "الالتزامات" },
  { value: "EQUITY", label: "Equity", labelAr: "حقوق الملكية" },
  { value: "BRANCH", label: "Branch", labelAr: "الفروع" },
  { value: "INCOME", label: "Income", labelAr: "الإيرادات" },
  { value: "EXPENSE", label: "Expense", labelAr: "المصروفات" },
] as const;

const MAIN_HEAD_ORDER: Record<string, number> = {
  ASSET: 0,
  LIABILITY: 1,
  EQUITY: 2,
  BRANCH: 3,
  INCOME: 4,
  REVENUE: 4,
  EXPENSE: 5,
};

function getCategoryLabel(accountType: string, isAr: boolean): string {
  const normalized = accountType === "REVENUE" ? "INCOME" : accountType;
  const match = ACCOUNT_CATEGORIES.find((c) => c.value === normalized);
  if (!match) return accountType;
  return isAr ? match.labelAr : match.label;
}

function suggestNextChildCode(
  parentCode: string,
  accounts: ChartAccountRecord[]
): string {
  const siblings = accounts.filter((a) => a.parentCode === parentCode);
  const numericSiblingCodes = siblings
    .map((s) => Number.parseInt(s.code, 10))
    .filter((n) => Number.isFinite(n));
  if (numericSiblingCodes.length > 0) {
    const candidate = Math.max(...numericSiblingCodes) + 1;
    const existingCodes = new Set(accounts.map((a) => a.code));
    let next = candidate;
    while (existingCodes.has(String(next))) next += 1;
    return String(next);
  }
  const baseNum = Number.parseInt(parentCode, 10);
  if (Number.isFinite(baseNum)) {
    const existingCodes = new Set(accounts.map((a) => a.code));
    let next = baseNum * 10 + 1;
    while (existingCodes.has(String(next))) next += 1;
    return String(next);
  }
  return "";
}

export default function ChartOfAccountsPage() {
  const { locale, t } = useLanguage();
  const isAr = locale === "ar";

  const [accounts, setAccounts] = useState<ChartAccountRecord[]>([]);
  const [categoryFilter, setCategoryFilter] = useState("ALL");
  const [levelFilter, setLevelFilter] = useState<"ALL" | "MAIN" | "SUB">("ALL");
  const [keyword, setKeyword] = useState("");
  const [collapsedCodes, setCollapsedCodes] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [pageError, setPageError] = useState<string | null>(null);

  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [nameAr, setNameAr] = useState("");
  const [accountType, setAccountType] = useState("ASSET");
  const [accountLevel, setAccountLevel] = useState<"MAIN" | "SUB">("SUB");
  const [parentCode, setParentCode] = useState("");
  const [modalError, setModalError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setPageError(null);
    try {
      const res = await fetch("/api/accounting/chart-of-accounts", {
        cache: "no-store",
      });
      const data = await res.json();
      setAccounts(Array.isArray(data.accounts) ? data.accounts : []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const accountByCode = useMemo(
    () => new Map(accounts.map((a) => [a.code, a])),
    [accounts]
  );

  const childrenByParent = useMemo(() => {
    const map = new Map<string, ChartAccountRecord[]>();
    for (const acc of accounts) {
      const key = acc.parentCode && accountByCode.has(acc.parentCode) ? acc.parentCode : "__ROOT__";
      const list = map.get(key) ?? [];
      list.push(acc);
      map.set(key, list);
    }
    for (const [key, list] of map.entries()) {
      list.sort((a, b) => {
        if (key === "__ROOT__") {
          const orderDiff =
            (MAIN_HEAD_ORDER[a.accountType] ?? 99) -
            (MAIN_HEAD_ORDER[b.accountType] ?? 99);
          if (orderDiff !== 0) return orderDiff;
        }
        return a.code.localeCompare(b.code, undefined, { numeric: true });
      });
    }
    return map;
  }, [accounts, accountByCode]);

  const editingDescendantCodes = useMemo(() => {
    if (!editingId) return new Set<string>();
    const editingAcc = accounts.find((a) => a.id === editingId);
    if (!editingAcc) return new Set<string>();
    const blocked = new Set<string>([editingAcc.code]);
    const queue = [editingAcc.code];
    while (queue.length > 0) {
      const cur = queue.shift()!;
      for (const child of childrenByParent.get(cur) ?? []) {
        if (!blocked.has(child.code)) {
          blocked.add(child.code);
          queue.push(child.code);
        }
      }
    }
    return blocked;
  }, [editingId, accounts, childrenByParent]);

  const mainAccountOptions = useMemo(
    () =>
      accounts.filter(
        (a) => a.isGroup && a.id !== editingId && !editingDescendantCodes.has(a.code)
      ),
    [accounts, editingId, editingDescendantCodes]
  );

  const isFilteredView =
    categoryFilter !== "ALL" || levelFilter !== "ALL" || keyword.trim().length > 0;

  const treeRows = useMemo<TreeRow[]>(() => {
    const result: TreeRow[] = [];
    const visited = new Set<string>();
    const q = keyword.trim().toLowerCase();

    const matches = (a: ChartAccountRecord) => {
      const normalizedType = a.accountType === "REVENUE" ? "INCOME" : a.accountType;
      if (categoryFilter !== "ALL" && normalizedType !== categoryFilter) return false;
      if (levelFilter === "MAIN" && !a.isGroup) return false;
      if (levelFilter === "SUB" && a.isGroup) return false;
      if (!q) return true;
      return (
        a.code.toLowerCase().includes(q) ||
        a.name.toLowerCase().includes(q) ||
        (a.nameAr?.toLowerCase().includes(q) ?? false)
      );
    };

    const walk = (parentKey: string, depth: number) => {
      const children = childrenByParent.get(parentKey) ?? [];
      for (const acc of children) {
        if (visited.has(acc.code)) continue;
        visited.add(acc.code);
        const childList = childrenByParent.get(acc.code) ?? [];
        const hasChildren = childList.length > 0;

        if (!isFilteredView || matches(acc)) {
          result.push({ account: acc, depth: isFilteredView ? 0 : depth, hasChildren });
        }

        if (isFilteredView || !collapsedCodes.has(acc.code)) {
          walk(acc.code, depth + 1);
        }
      }
    };

    walk("__ROOT__", 0);
    return result;
  }, [childrenByParent, categoryFilter, levelFilter, keyword, isFilteredView, collapsedCodes]);

  const toggleCollapse = (accCode: string) => {
    setCollapsedCodes((prev) => {
      const next = new Set(prev);
      if (next.has(accCode)) next.delete(accCode);
      else next.add(accCode);
      return next;
    });
  };

  const openAdd = (preset?: {
    parentCode?: string;
    accountType?: string;
    accountLevel?: "MAIN" | "SUB";
  }) => {
    setEditingId(null);
    setModalError(null);
    const pCode = preset?.parentCode ?? "";
    setCode(pCode ? suggestNextChildCode(pCode, accounts) : "");
    setName("");
    setNameAr("");
    setAccountType(preset?.accountType ?? "ASSET");
    setAccountLevel(preset?.accountLevel ?? "SUB");
    setParentCode(pCode);
    setShowModal(true);
  };

  const openEdit = (a: ChartAccountRecord) => {
    setEditingId(a.id);
    setModalError(null);
    setCode(a.code);
    setName(a.name);
    setNameAr(a.nameAr || "");
    setAccountType(a.accountType === "REVENUE" ? "INCOME" : a.accountType);
    setAccountLevel(a.isGroup ? "MAIN" : "SUB");
    setParentCode(a.parentCode || "");
    setShowModal(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setModalError(null);
    try {
      const url = editingId
        ? `/api/accounting/chart-of-accounts/${editingId}`
        : "/api/accounting/chart-of-accounts";
      const res = await fetch(url, {
        method: editingId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code,
          name,
          nameAr,
          accountType,
          accountLevel,
          isGroup: accountLevel === "MAIN",
          parentCode: parentCode || null,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setModalError(json.error || "Failed to save account.");
        return;
      }
      setShowModal(false);
      await loadData();
    } catch {
      setModalError("Network error while saving account.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm(isAr ? "هل تريد حذف الحساب؟" : "Delete this account?")) {
      return;
    }
    setPageError(null);
    const res = await fetch(`/api/accounting/chart-of-accounts/${id}`, {
      method: "DELETE",
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      setPageError(json.error || "Failed to delete account.");
      return;
    }
    await loadData();
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">
            {isAr ? "دليل الحسابات" : "Chart of Accounts"}
          </h1>
          <p className="text-xs text-slate-500">
            {isAr
              ? "يدعم المجموعات المتداخلة (مثل الأصول المتداولة، الأصول غير المتداولة، والممتلكات والآلات والمعدات مع مجموعات فرعية)."
              : "Supports nested groups & sub-groups (Current Asset, Non Current Asset, and Property, Plant & Equipment sub-groups)."}
          </p>
        </div>
        <button
          type="button"
          onClick={() => openAdd()}
          className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white shadow-xs hover:bg-emerald-700"
        >
          <Plus className="h-4 w-4" strokeWidth={2.5} />
          <span>{isAr ? "إضافة حساب" : "Add Account"}</span>
        </button>
      </div>

      {pageError && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm text-rose-700">
          {pageError}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="flex flex-wrap items-center gap-3">
          <input
            type="text"
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            placeholder={isAr ? "ابحث بالرمز أو الاسم..." : "Search by code or name..."}
            className="w-full max-w-xs rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setCategoryFilter("ALL")}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                categoryFilter === "ALL"
                  ? "bg-emerald-600 text-white"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              {isAr ? "الكل" : "All"}
            </button>
            {ACCOUNT_CATEGORIES.map((tp) => (
              <button
                key={tp.value}
                type="button"
                onClick={() => setCategoryFilter(tp.value)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  categoryFilter === tp.value
                    ? "bg-emerald-600 text-white"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
              >
                {isAr ? tp.labelAr : tp.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          {(
            [
              ["ALL", isAr ? "الكل" : "All"],
              ["MAIN", isAr ? "مجموعة / رئيسي" : "Group / Sub-Group"],
              ["SUB", isAr ? "حساب فرعي" : "Sub Account"],
            ] as const
          ).map(([val, label]) => (
            <button
              key={val}
              type="button"
              onClick={() => setLevelFilter(val)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                levelFilter === val
                  ? "bg-slate-900 text-white"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white p-12 text-sm text-slate-500">
          <Loader2 className="h-4 w-4 animate-spin" />
          <span>{t.common.loading}</span>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-xs">
          <table className="w-full min-w-[820px] border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-600">
                <th className="px-4 py-3 text-start">{isAr ? "الرمز" : "Code"}</th>
                <th className="px-4 py-3 text-start">{isAr ? "اسم الحساب" : "Account Name"}</th>
                <th className="px-4 py-3 text-start">{isAr ? "نوع الحساب" : "Level"}</th>
                <th className="px-4 py-3 text-start">{isAr ? "التصنيف" : "Category"}</th>
                <th className="px-4 py-3 text-start">{isAr ? "المجموعة الأب" : "Parent Group"}</th>
                <th className="px-4 py-3 text-end">{isAr ? "إجراءات" : "Actions"}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {treeRows.map(({ account: acc, depth, hasChildren }) => {
                const parent = acc.parentCode
                  ? accountByCode.get(acc.parentCode)
                  : null;
                const isCollapsed = collapsedCodes.has(acc.code);
                const isSubGroup = acc.isGroup && Boolean(acc.parentCode);
                return (
                  <tr
                    key={acc.id}
                    className={
                      acc.isGroup
                        ? depth === 0
                          ? "bg-slate-100/80 font-bold"
                          : "bg-slate-50/90 font-semibold"
                        : "hover:bg-slate-50/60"
                    }
                  >
                    <td className="px-4 py-3 font-mono text-slate-900">
                      {acc.code}
                    </td>
                    <td className="px-4 py-3">
                      <div
                        className="flex items-center gap-1.5"
                        style={{ paddingInlineStart: `${depth * 20}px` }}
                      >
                        {acc.isGroup && hasChildren && !isFilteredView ? (
                          <button
                            type="button"
                            onClick={() => toggleCollapse(acc.code)}
                            className="rounded p-0.5 text-slate-500 hover:bg-slate-200/70 hover:text-slate-800"
                            title={isCollapsed ? "Expand" : "Collapse"}
                          >
                            {isCollapsed ? (
                              <ChevronRight className="h-4 w-4 rtl:rotate-180" />
                            ) : (
                              <ChevronDown className="h-4 w-4" />
                            )}
                          </button>
                        ) : depth > 0 ? (
                          <span className="text-slate-400">↳</span>
                        ) : null}
                        <span className="text-slate-900">
                          {isAr && acc.nameAr ? acc.nameAr : acc.name}
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                          acc.isGroup
                            ? isSubGroup
                              ? "bg-blue-50 text-blue-700"
                              : "bg-indigo-50 text-indigo-700"
                            : "bg-emerald-50 text-emerald-700"
                        }`}
                      >
                        {acc.isGroup
                          ? isSubGroup
                            ? isAr
                              ? "مجموعة فرعية"
                              : "Sub-Group"
                            : isAr
                              ? "مجموعة رئيسية"
                              : "Main Group"
                          : isAr
                            ? "حساب فرعي"
                            : "Sub Account"}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs font-semibold text-slate-600">
                      {getCategoryLabel(acc.accountType, isAr)}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      {parent
                        ? `${parent.code} — ${
                            isAr && parent.nameAr ? parent.nameAr : parent.name
                          }`
                        : acc.parentCode || "—"}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1.5">
                        {acc.isGroup && (
                          <>
                            <button
                              type="button"
                              onClick={() =>
                                openAdd({
                                  parentCode: acc.code,
                                  accountType: acc.accountType,
                                  accountLevel: "MAIN",
                                })
                              }
                              title={
                                isAr
                                  ? "إضافة مجموعة فرعية داخل هذا الحساب"
                                  : "Add Sub-Group inside this group"
                              }
                              className="inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50 px-2 py-1 text-[11px] font-semibold text-indigo-700 hover:bg-indigo-100"
                            >
                              <FolderPlus className="h-3.5 w-3.5" />
                              <span>{isAr ? "+ مجموعة فرعية" : "+ Sub-Group"}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                openAdd({
                                  parentCode: acc.code,
                                  accountType: acc.accountType,
                                  accountLevel: "SUB",
                                })
                              }
                              title={
                                isAr
                                  ? "إضافة حساب فرعي داخل هذه المجموعة"
                                  : "Add Sub-Account inside this group"
                              }
                              className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2 py-1 text-[11px] font-semibold text-emerald-700 hover:bg-emerald-100"
                            >
                              <Plus className="h-3.5 w-3.5" />
                              <span>{isAr ? "+ حساب" : "+ Account"}</span>
                            </button>
                          </>
                        )}
                        <button
                          type="button"
                          onClick={() => openEdit(acc)}
                          className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-50"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDelete(acc.id)}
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
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <form
            onSubmit={handleSave}
            className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-5 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <FolderTree className="h-4 w-4 text-emerald-600" />
                <h3 className="text-base font-bold text-slate-900">
                  {editingId
                    ? isAr
                      ? "تعديل الحساب"
                      : "Edit Account"
                    : accountLevel === "MAIN" && parentCode
                      ? isAr
                        ? "إضافة مجموعة فرعية"
                        : "Add Sub-Group"
                      : isAr
                        ? "إضافة حساب"
                        : "Add Account"}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {modalError && (
              <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                {modalError}
              </div>
            )}

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700">
                {isAr ? "نوع المستوى" : "Account Level"} *
              </label>
              <div className="grid grid-cols-2 gap-2">
                {(
                  [
                    [
                      "MAIN",
                      parentCode
                        ? isAr
                          ? "مجموعة فرعية (قابلة للتفرع)"
                          : "Sub-Group (Can hold sub-items)"
                        : isAr
                          ? "مجموعة رئيسية"
                          : "Main Group",
                    ],
                    [
                      "SUB",
                      isAr ? "حساب فرعي (للقيد والأصول)" : "Sub Account (Posting)",
                    ],
                  ] as const
                ).map(([val, label]) => {
                  const active = accountLevel === val;
                  return (
                    <button
                      key={val}
                      type="button"
                      onClick={() => setAccountLevel(val)}
                      className={`rounded-lg border px-3 py-2 text-xs font-semibold transition ${
                        active
                          ? "border-emerald-600 bg-emerald-50 text-emerald-800"
                          : "border-slate-200 bg-white text-slate-700 hover:border-slate-300"
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  {isAr ? "رمز الحساب" : "Code"} *
                </label>
                <input
                  type="text"
                  required
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  {isAr ? "التصنيف" : "Category"}
                </label>
                <select
                  value={accountType}
                  onChange={(e) => setAccountType(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  {ACCOUNT_CATEGORIES.map((tp) => (
                    <option key={tp.value} value={tp.value}>
                      {isAr ? tp.labelAr : tp.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                {isAr ? "المجموعة الأب (الرئيسية أو الفرعية)" : "Parent Group"}
              </label>
              <select
                value={parentCode}
                onChange={(e) => {
                  const nextParent = e.target.value;
                  setParentCode(nextParent);
                  if (!editingId && nextParent && !code.trim()) {
                    setCode(suggestNextChildCode(nextParent, accounts));
                  }
                }}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                <option value="">
                  {isAr ? "بدون (مستوى أعلى)" : "None (Top Level)"}
                </option>
                {mainAccountOptions.map((m) => (
                  <option key={m.id} value={m.code}>
                    {m.code} — {isAr && m.nameAr ? m.nameAr : m.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                {isAr ? "الاسم (إنجليزي)" : "Name (English)"} *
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
              <label className="mb-1 block text-xs font-medium text-slate-700">
                {isAr ? "الاسم (عربي)" : "Name (Arabic)"}
              </label>
              <input
                type="text"
                dir="rtl"
                value={nameAr}
                onChange={(e) => setNameAr(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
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
                className="rounded-lg bg-emerald-600 px-5 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
              >
                {t.common.save}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
