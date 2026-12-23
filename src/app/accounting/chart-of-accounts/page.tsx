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
  RefreshCw,
} from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";
import { suggestNextChartAccountCode } from "@/lib/chart-account-utils";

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
  const [parentGroupCode, setParentGroupCode] = useState("");
  const [subFolderCode, setSubFolderCode] = useState("");
  const [codeManuallyEdited, setCodeManuallyEdited] = useState(false);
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

  const editingAccount = useMemo(
    () => (editingId ? accounts.find((a) => a.id === editingId) ?? null : null),
    [accounts, editingId]
  );

  const isEditingRoot = Boolean(
    editingAccount && (!editingAccount.parentCode || !accountByCode.has(editingAccount.parentCode))
  );

  const getParentGroupOptionsForCategory = useCallback(
    (category: string, excludeId?: string | null, blockedCodes?: Set<string>) => {
      const normCat = category === "REVENUE" ? "INCOME" : category;
      const catGroups = accounts
        .filter((a) => {
          const normType = a.accountType === "REVENUE" ? "INCOME" : a.accountType;
          return (
            a.isGroup &&
            normType === normCat &&
            a.id !== excludeId &&
            !(blockedCodes?.has(a.code) ?? false)
          );
        })
        .sort((a, b) => a.code.localeCompare(b.code, undefined, { numeric: true }));

      const roots = catGroups.filter(
        (g) => !g.parentCode || !accountByCode.has(g.parentCode)
      );

      // If editing a direct child of a main head root (like 1100 or 1500), allow the root itself
      const editingParent =
        excludeId && editingAccount?.parentCode
          ? accountByCode.get(editingAccount.parentCode)
          : null;
      if (editingParent && (!editingParent.parentCode || !accountByCode.has(editingParent.parentCode))) {
        return roots.length > 0 ? roots : catGroups;
      }

      if ((normCat === "ASSET" || normCat === "EXPENSE") && roots.length > 0) {
        const rootCodeSet = new Set(roots.map((r) => r.code));
        const primaryTypes = catGroups.filter(
          (g) => g.parentCode && rootCodeSet.has(g.parentCode)
        );
        if (primaryTypes.length > 0) {
          return primaryTypes;
        }
      }

      return roots.length > 0 ? roots : catGroups;
    },
    [accounts, accountByCode, editingAccount]
  );

  const parentGroupOptions = useMemo(
    () => getParentGroupOptionsForCategory(accountType, editingId, editingDescendantCodes),
    [getParentGroupOptionsForCategory, accountType, editingId, editingDescendantCodes]
  );

  const subFolderOptions = useMemo(() => {
    if (!parentGroupCode) return [] as Array<{ account: ChartAccountRecord; depth: number }>;
    const list: Array<{ account: ChartAccountRecord; depth: number }> = [];
    const visited = new Set<string>([parentGroupCode]);
    const walkGroups = (pCode: string, depth: number) => {
      for (const child of childrenByParent.get(pCode) ?? []) {
        if (visited.has(child.code)) continue;
        if (depth > 0 && !child.isGroup) continue;
        if (child.id === editingId || editingDescendantCodes.has(child.code)) continue;
        visited.add(child.code);
        list.push({ account: child, depth });
        walkGroups(child.code, depth + 1);
      }
    };
    walkGroups(parentGroupCode, 0);
    return list;
  }, [parentGroupCode, childrenByParent, editingId, editingDescendantCodes]);

  const effectiveParentCode = subFolderCode || parentGroupCode;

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

  const resolveParentAndSubFolder = useCallback(
    (targetCode: string, category: string, excludeId?: string | null, blockedCodes?: Set<string>) => {
      const options = getParentGroupOptionsForCategory(category, excludeId, blockedCodes);
      const optionCodeSet = new Set(options.map((o) => o.code));

      if (!targetCode) {
        return { parentGrp: options[0]?.code ?? "", subFld: "" };
      }
      if (optionCodeSet.has(targetCode)) {
        return { parentGrp: targetCode, subFld: "" };
      }

      // Walk up ancestors of targetCode to see if one is in options
      const visited = new Set<string>();
      let cursor: string | null | undefined = targetCode;
      while (cursor && !visited.has(cursor)) {
        visited.add(cursor);
        const node = accountByCode.get(cursor);
        if (node?.parentCode && optionCodeSet.has(node.parentCode)) {
          return { parentGrp: node.parentCode, subFld: targetCode };
        }
        cursor = node?.parentCode;
      }

      return { parentGrp: options[0]?.code ?? "", subFld: "" };
    },
    [getParentGroupOptionsForCategory, accountByCode]
  );

  const openAdd = (preset?: {
    parentCode?: string;
    accountType?: string;
    accountLevel?: "MAIN" | "SUB";
  }) => {
    setEditingId(null);
    setModalError(null);
    setCodeManuallyEdited(false);
    const cat = preset?.accountType === "REVENUE" ? "INCOME" : (preset?.accountType ?? "ASSET");
    const { parentGrp, subFld } = resolveParentAndSubFolder(
      preset?.parentCode ?? "",
      cat,
      null
    );
    const targetParent = subFld || parentGrp;
    setCode(suggestNextChartAccountCode(targetParent, cat, accounts));
    setName("");
    setNameAr("");
    setAccountType(cat);
    setAccountLevel(preset?.accountLevel ?? "SUB");
    setParentGroupCode(parentGrp);
    setSubFolderCode(subFld);
    setShowModal(true);
  };

  const openEdit = (a: ChartAccountRecord) => {
    setEditingId(a.id);
    setModalError(null);
    setCodeManuallyEdited(true);
    const cat = a.accountType === "REVENUE" ? "INCOME" : a.accountType;
    setCode(a.code);
    setName(a.name);
    setNameAr(a.nameAr || "");
    setAccountType(cat);
    setAccountLevel(a.isGroup ? "MAIN" : "SUB");
    if (!a.parentCode || !accountByCode.has(a.parentCode)) {
      setParentGroupCode("");
      setSubFolderCode("");
    } else {
      // Compute blocked codes directly for `a` since state hasn't flushed yet
      const blocked = new Set<string>([a.code]);
      const queue = [a.code];
      while (queue.length > 0) {
        const cur = queue.shift()!;
        for (const child of childrenByParent.get(cur) ?? []) {
          if (!blocked.has(child.code)) {
            blocked.add(child.code);
            queue.push(child.code);
          }
        }
      }
      const options = getParentGroupOptionsForCategory(cat, a.id, blocked);
      const optionCodeSet = new Set(options.map((o) => o.code));
      if (optionCodeSet.has(a.parentCode)) {
        setParentGroupCode(a.parentCode);
        setSubFolderCode("");
      } else {
        let matchedParentGrp = "";
        let cursor: string | null | undefined = a.parentCode;
        const visited = new Set<string>();
        while (cursor && !visited.has(cursor)) {
          visited.add(cursor);
          if (optionCodeSet.has(cursor)) {
            matchedParentGrp = cursor;
            break;
          }
          cursor = accountByCode.get(cursor)?.parentCode;
        }
        setParentGroupCode(matchedParentGrp || (options[0]?.code ?? ""));
        setSubFolderCode(matchedParentGrp ? a.parentCode : "");
      }
    }
    setShowModal(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setModalError(null);

    const trimmedName = name.trim();
    if (!trimmedName) {
      setModalError(isAr ? "اسم الحساب مطلوب." : "Ledger name is required.");
      return;
    }

    const dupName = accounts.find(
      (a) =>
        a.id !== editingId &&
        a.name.trim().toLowerCase() === trimmedName.toLowerCase()
    );
    if (dupName) {
      setModalError(
        isAr
          ? `يوجد حساب مسجل باسم "${dupName.name}" (${dupName.code}). يجب أن يكون اسم الحساب فريداً.`
          : `A ledger named "${dupName.name}" (${dupName.code}) already exists. Ledger names must be unique.`
      );
      return;
    }

    const finalParentCode = isEditingRoot ? null : effectiveParentCode || null;
    const trimmedCode = code.trim();
    const resolvedCode =
      trimmedCode ||
      (!editingId
        ? suggestNextChartAccountCode(finalParentCode, accountType, accounts)
        : "");

    if (!resolvedCode) {
      setModalError(isAr ? "رمز الحساب مطلوب." : "Account code is required.");
      return;
    }

    const dupCode = accounts.find(
      (a) =>
        a.id !== editingId &&
        a.code.trim().toLowerCase() === resolvedCode.toLowerCase()
    );
    if (dupCode) {
      setModalError(
        isAr
          ? `الرمز "${dupCode.code}" مستخدم بالفعل. يجب أن يكون الرمز فريداً.`
          : `Account code "${dupCode.code}" already exists. Codes must be unique.`
      );
      return;
    }

    setSaving(true);
    try {
      const url = editingId
        ? `/api/accounting/chart-of-accounts/${editingId}`
        : "/api/accounting/chart-of-accounts";
      const res = await fetch(url, {
        method: editingId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code: resolvedCode,
          autoGenerateCode: !editingId && !trimmedCode,
          name: trimmedName,
          nameAr,
          accountType,
          accountLevel,
          isGroup: accountLevel === "MAIN",
          parentCode: finalParentCode,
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
                    : accountLevel === "MAIN" && effectiveParentCode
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
                      effectiveParentCode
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
                  {isAr ? "رمز الحساب (تلقائي)" : "Code (Auto-Generated)"} *
                </label>
                <div className="flex items-center gap-1.5">
                  <input
                    type="text"
                    required={Boolean(editingId)}
                    value={code}
                    placeholder={isAr ? "توليد تلقائي" : "Auto"}
                    onChange={(e) => {
                      setCode(e.target.value);
                      setCodeManuallyEdited(e.target.value.trim().length > 0);
                    }}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm"
                  />
                  {!editingId && (
                    <button
                      type="button"
                      onClick={() => {
                        setCodeManuallyEdited(false);
                        setCode(
                          suggestNextChartAccountCode(
                            effectiveParentCode,
                            accountType,
                            accounts
                          )
                        );
                      }}
                      title={
                        isAr ? "توليد رمز فريد تلقائياً" : "Auto-generate unique code"
                      }
                      className="shrink-0 rounded-lg border border-slate-300 bg-slate-50 p-2 text-slate-600 hover:bg-slate-100 hover:text-emerald-700"
                    >
                      <RefreshCw className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  {isAr ? "التصنيف" : "Category"}
                </label>
                <select
                  value={accountType}
                  onChange={(e) => {
                    const nextCat = e.target.value;
                    setAccountType(nextCat);
                    const nextOptions = getParentGroupOptionsForCategory(
                      nextCat,
                      editingId,
                      editingDescendantCodes
                    );
                    const nextParentGrp = nextOptions[0]?.code ?? "";
                    setParentGroupCode(nextParentGrp);
                    setSubFolderCode("");
                    if (!editingId && !codeManuallyEdited) {
                      setCode(
                        suggestNextChartAccountCode(nextParentGrp, nextCat, accounts)
                      );
                    }
                  }}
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

            {isEditingRoot ? (
              <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-600">
                {isAr
                  ? "هذا حساب رئيسي أعلى (Main Head)."
                  : "Top-level Main Head (Root)."}
              </div>
            ) : (
              <>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    {isAr ? "المجموعة الأب" : "Parent Group"} *
                  </label>
                  <select
                    required
                    value={parentGroupCode}
                    onChange={(e) => {
                      const nextGrp = e.target.value;
                      setParentGroupCode(nextGrp);
                      setSubFolderCode("");
                      if (!editingId && !codeManuallyEdited) {
                        setCode(
                          suggestNextChartAccountCode(nextGrp, accountType, accounts)
                        );
                      }
                    }}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                  >
                    {parentGroupOptions.length === 0 ? (
                      <option value="">
                        {isAr ? "لا توجد مجموعة أب" : "No parent group available"}
                      </option>
                    ) : (
                      parentGroupOptions.map((m) => (
                        <option key={m.id} value={m.code}>
                          {m.code} — {isAr && m.nameAr ? m.nameAr : m.name}
                        </option>
                      ))
                    )}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    {isAr
                      ? "المجلد / المجموعة الفرعية (اختياري)"
                      : "Sub-Folder (Optional)"}
                  </label>
                  <select
                    value={subFolderCode}
                    onChange={(e) => {
                      const nextSub = e.target.value;
                      setSubFolderCode(nextSub);
                      const target = nextSub || parentGroupCode;
                      if (!editingId && !codeManuallyEdited) {
                        setCode(
                          suggestNextChartAccountCode(target, accountType, accounts)
                        );
                      }
                    }}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                  >
                    <option value="">
                      {isAr
                        ? "بدون — مباشرة داخل المجموعة الأب"
                        : "None — Directly under Parent Group"}
                    </option>
                    {subFolderOptions.map(({ account: sf, depth }) => (
                      <option key={sf.id} value={sf.code}>
                        {depth > 0 ? `${"— ".repeat(depth)}` : ""}
                        {sf.code} — {isAr && sf.nameAr ? sf.nameAr : sf.name}
                      </option>
                    ))}
                  </select>
                </div>
              </>
            )}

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
