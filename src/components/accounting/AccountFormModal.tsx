"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { FolderTree, X } from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";
import { useWorkspace } from "@/components/WorkspaceProvider";

export interface ChartAccountRecord {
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

export const ACCOUNT_CATEGORIES = [
  { value: "ASSET", label: "Assets", labelAr: "الأصول" },
  { value: "LIABILITY", label: "Liabilities", labelAr: "الالتزامات" },
  { value: "EQUITY", label: "Equity", labelAr: "حقوق الملكية" },
  { value: "BRANCH", label: "Branch", labelAr: "الفروع" },
  { value: "INCOME", label: "Income", labelAr: "الإيرادات" },
  { value: "EXPENSE", label: "Expense", labelAr: "المصروفات" },
] as const;

export function getCategoryLabel(accountType: string, isAr: boolean): string {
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

export interface AccountFormModalProps {
  open: boolean;
  accounts: ChartAccountRecord[];
  editingAccount?: ChartAccountRecord | null;
  preset?: {
    parentCode?: string;
    accountType?: string;
    accountLevel?: "MAIN" | "SUB";
  };
  onClose: () => void;
  onSaved: (account: ChartAccountRecord) => void | Promise<void>;
}

export function AccountFormModal({
  open,
  accounts,
  editingAccount = null,
  preset,
  onClose,
  onSaved,
}: AccountFormModalProps) {
  const { locale, t } = useLanguage();
  const { arabicEnabled } = useWorkspace();
  const isAr = locale === "ar";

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

  const accountByCode = useMemo(
    () => new Map(accounts.map((a) => [a.code, a])),
    [accounts]
  );

  const childrenByParent = useMemo(() => {
    const map = new Map<string, ChartAccountRecord[]>();
    for (const acc of accounts) {
      const key =
        acc.parentCode && accountByCode.has(acc.parentCode)
          ? acc.parentCode
          : "__ROOT__";
      const list = map.get(key) ?? [];
      list.push(acc);
      map.set(key, list);
    }
    return map;
  }, [accounts, accountByCode]);

  const editingId = editingAccount?.id ?? null;

  const editingDescendantCodes = useMemo(() => {
    if (!editingAccount) return new Set<string>();
    const blocked = new Set<string>([editingAccount.code]);
    const queue = [editingAccount.code];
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
  }, [editingAccount, childrenByParent]);

  const isEditingRoot = Boolean(
    editingAccount &&
      (!editingAccount.parentCode ||
        !accountByCode.has(editingAccount.parentCode))
  );

  const getParentGroupOptionsForCategory = useCallback(
    (
      category: string,
      excludeId?: string | null,
      blockedCodes?: Set<string>,
      editRef?: ChartAccountRecord | null
    ) => {
      const normCat = category === "REVENUE" ? "INCOME" : category;
      const catGroups = accounts
        .filter((a) => {
          const normType =
            a.accountType === "REVENUE" ? "INCOME" : a.accountType;
          return (
            a.isGroup &&
            normType === normCat &&
            a.id !== excludeId &&
            !(blockedCodes?.has(a.code) ?? false)
          );
        })
        .sort((a, b) =>
          a.code.localeCompare(b.code, undefined, { numeric: true })
        );

      const roots = catGroups.filter(
        (g) => !g.parentCode || !accountByCode.has(g.parentCode)
      );

      const editingParent =
        excludeId && editRef?.parentCode
          ? accountByCode.get(editRef.parentCode)
          : null;
      if (
        editingParent &&
        (!editingParent.parentCode ||
          !accountByCode.has(editingParent.parentCode))
      ) {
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
    [accounts, accountByCode]
  );

  const resolveParentAndSubFolder = useCallback(
    (
      targetCode: string,
      category: string,
      excludeId?: string | null,
      blockedCodes?: Set<string>
    ) => {
      const options = getParentGroupOptionsForCategory(
        category,
        excludeId,
        blockedCodes
      );
      const optionCodeSet = new Set(options.map((o) => o.code));

      if (!targetCode) {
        return { parentGrp: options[0]?.code ?? "", subFld: "" };
      }
      if (optionCodeSet.has(targetCode)) {
        return { parentGrp: targetCode, subFld: "" };
      }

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

  useEffect(() => {
    if (!open) return;
    setModalError(null);
    if (editingAccount) {
      setCodeManuallyEdited(true);
      const cat =
        editingAccount.accountType === "REVENUE"
          ? "INCOME"
          : editingAccount.accountType;
      setCode(editingAccount.code);
      setName(editingAccount.name);
      setNameAr(editingAccount.nameAr || "");
      setAccountType(cat);
      setAccountLevel(editingAccount.isGroup ? "MAIN" : "SUB");
      if (
        !editingAccount.parentCode ||
        !accountByCode.has(editingAccount.parentCode)
      ) {
        setParentGroupCode("");
        setSubFolderCode("");
      } else {
        const blocked = new Set<string>([editingAccount.code]);
        const queue = [editingAccount.code];
        while (queue.length > 0) {
          const cur = queue.shift()!;
          for (const child of childrenByParent.get(cur) ?? []) {
            if (!blocked.has(child.code)) {
              blocked.add(child.code);
              queue.push(child.code);
            }
          }
        }
        const options = getParentGroupOptionsForCategory(
          cat,
          editingAccount.id,
          blocked,
          editingAccount
        );
        const optionCodeSet = new Set(options.map((o) => o.code));
        if (optionCodeSet.has(editingAccount.parentCode)) {
          setParentGroupCode(editingAccount.parentCode);
          setSubFolderCode("");
        } else {
          let matchedParentGrp = "";
          let cursor: string | null | undefined = editingAccount.parentCode;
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
          setSubFolderCode(matchedParentGrp ? editingAccount.parentCode : "");
        }
      }
      return;
    }

    setCodeManuallyEdited(false);
    const cat =
      preset?.accountType === "REVENUE"
        ? "INCOME"
        : (preset?.accountType ?? "ASSET");
    const { parentGrp, subFld } = resolveParentAndSubFolder(
      preset?.parentCode ?? "",
      cat,
      null
    );
    const targetParent = subFld || parentGrp;
    setCode(targetParent ? suggestNextChildCode(targetParent, accounts) : "");
    setName("");
    setNameAr("");
    setAccountType(cat);
    setAccountLevel(preset?.accountLevel ?? "SUB");
    setParentGroupCode(parentGrp);
    setSubFolderCode(subFld);
  }, [
    open,
    editingAccount,
    preset,
    accounts,
    accountByCode,
    childrenByParent,
    getParentGroupOptionsForCategory,
    resolveParentAndSubFolder,
  ]);

  const parentGroupOptions = useMemo(
    () =>
      getParentGroupOptionsForCategory(
        accountType,
        editingId,
        editingDescendantCodes,
        editingAccount
      ),
    [
      getParentGroupOptionsForCategory,
      accountType,
      editingId,
      editingDescendantCodes,
      editingAccount,
    ]
  );

  const subFolderOptions = useMemo(() => {
    if (!parentGroupCode) {
      return [] as Array<{ account: ChartAccountRecord; depth: number }>;
    }
    const list: Array<{ account: ChartAccountRecord; depth: number }> = [];
    const visited = new Set<string>([parentGroupCode]);
    const walkGroups = (pCode: string, depth: number) => {
      for (const child of childrenByParent.get(pCode) ?? []) {
        if (visited.has(child.code)) continue;
        if (depth > 0 && !child.isGroup) continue;
        if (
          child.id === editingId ||
          editingDescendantCodes.has(child.code)
        ) {
          continue;
        }
        visited.add(child.code);
        list.push({ account: child, depth });
        walkGroups(child.code, depth + 1);
      }
    };
    walkGroups(parentGroupCode, 0);
    return list;
  }, [parentGroupCode, childrenByParent, editingId, editingDescendantCodes]);

  const effectiveParentCode = subFolderCode || parentGroupCode;

  if (!open) return null;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setModalError(null);
    try {
      const url = editingId
        ? `/api/accounting/chart-of-accounts/${editingId}`
        : "/api/accounting/chart-of-accounts";
      const finalParentCode = isEditingRoot ? null : effectiveParentCode || null;
      const res = await fetch(url, {
        method: editingId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code,
          name,
          nameAr: arabicEnabled ? nameAr : null,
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
      await onSaved(json.account);
      onClose();
    } catch {
      setModalError("Network error while saving account.");
    } finally {
      setSaving(false);
    }
  };

  return (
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
            onClick={onClose}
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
              {isAr ? "رمز الحساب" : "Code"} *
            </label>
            <input
              type="text"
              required
              value={code}
              onChange={(e) => {
                setCode(e.target.value);
                setCodeManuallyEdited(e.target.value.trim().length > 0);
              }}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm"
            />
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
                  editingDescendantCodes,
                  editingAccount
                );
                const nextParentGrp = nextOptions[0]?.code ?? "";
                setParentGroupCode(nextParentGrp);
                setSubFolderCode("");
                if (!editingId && !codeManuallyEdited) {
                  setCode(
                    nextParentGrp
                      ? suggestNextChildCode(nextParentGrp, accounts)
                      : ""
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
                      nextGrp ? suggestNextChildCode(nextGrp, accounts) : ""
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
                      target ? suggestNextChildCode(target, accounts) : ""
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
            {arabicEnabled
              ? isAr
                ? "الاسم (إنجليزي)"
                : "Name (English)"
              : "Account Name"}{" "}
            *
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
        )}

        <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700"
          >
            {t.common.cancel}
          </button>
          <button
            type="submit"
            disabled={saving}
            className="rounded-lg bg-emerald-600 px-5 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60 cursor-pointer"
          >
            {t.common.save}
          </button>
        </div>
      </form>
    </div>
  );
}
