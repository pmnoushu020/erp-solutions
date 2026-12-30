"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Plus,
  Pencil,
  Trash2,
  Loader2,
  ChevronRight,
  ChevronDown,
  FolderPlus,
  BookOpen,
} from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";
import {
  AccountFormModal,
  ACCOUNT_CATEGORIES,
  getCategoryLabel,
  type ChartAccountRecord,
} from "@/components/accounting/AccountFormModal";

interface TreeRow {
  account: ChartAccountRecord;
  depth: number;
  hasChildren: boolean;
}

const MAIN_HEAD_ORDER: Record<string, number> = {
  ASSET: 0,
  LIABILITY: 1,
  EQUITY: 2,
  BRANCH: 3,
  INCOME: 4,
  REVENUE: 4,
  EXPENSE: 5,
};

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
  const [editingAccount, setEditingAccount] =
    useState<ChartAccountRecord | null>(null);
  const [modalPreset, setModalPreset] = useState<
    | {
        parentCode?: string;
        accountType?: string;
        accountLevel?: "MAIN" | "SUB";
      }
    | undefined
  >(undefined);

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
    setEditingAccount(null);
    setModalPreset(preset);
    setShowModal(true);
  };

  const openEdit = (a: ChartAccountRecord) => {
    setEditingAccount(a);
    setModalPreset(undefined);
    setShowModal(true);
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
                      <Link
                        href={`/accounting/ledger?accountId=${acc.id}`}
                        className="hover:text-[#2b58c8] hover:underline"
                      >
                        {acc.code}
                      </Link>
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
                        <Link
                          href={`/accounting/ledger?accountId=${acc.id}`}
                          className="text-slate-900 hover:text-[#2b58c8] hover:underline"
                        >
                          {isAr && acc.nameAr ? acc.nameAr : acc.name}
                        </Link>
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
                        <Link
                          href={`/accounting/ledger?accountId=${acc.id}`}
                          title={
                            isAr
                              ? "عرض كشف الحساب (من - إلى)"
                              : "View Account Statement (From - To)"
                          }
                          className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-2 py-1 text-[11px] font-semibold text-[#2b58c8] hover:bg-blue-100"
                        >
                          <BookOpen className="h-3.5 w-3.5" />
                          <span>{isAr ? "كشف الحساب" : "Statement"}</span>
                        </Link>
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

      <AccountFormModal
        open={showModal}
        accounts={accounts}
        editingAccount={editingAccount}
        preset={modalPreset}
        onClose={() => setShowModal(false)}
        onSaved={() => loadData()}
      />
    </div>
  );
}
