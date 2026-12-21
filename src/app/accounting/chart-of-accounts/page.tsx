"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Plus, Pencil, Trash2, X, Loader2 } from "lucide-react";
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

const ACCOUNT_CATEGORIES = ["ASSET", "LIABILITY", "EQUITY", "REVENUE", "EXPENSE"];

export default function ChartOfAccountsPage() {
  const { locale, t } = useLanguage();
  const isAr = locale === "ar";

  const [accounts, setAccounts] = useState<ChartAccountRecord[]>([]);
  const [categoryFilter, setCategoryFilter] = useState("ALL");
  const [levelFilter, setLevelFilter] = useState<"ALL" | "MAIN" | "SUB">("ALL");
  const [keyword, setKeyword] = useState("");
  const [loading, setLoading] = useState(true);

  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [nameAr, setNameAr] = useState("");
  const [accountType, setAccountType] = useState("ASSET");
  const [accountLevel, setAccountLevel] = useState<"MAIN" | "SUB">("SUB");
  const [parentCode, setParentCode] = useState("");
  const [saving, setSaving] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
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

  const mainAccountOptions = useMemo(
    () =>
      accounts.filter(
        (a) => a.isGroup && a.id !== editingId
      ),
    [accounts, editingId]
  );

  const filtered = useMemo(() => {
    const q = keyword.trim().toLowerCase();
    return accounts.filter((a) => {
      if (categoryFilter !== "ALL" && a.accountType !== categoryFilter) return false;
      if (levelFilter === "MAIN" && !a.isGroup) return false;
      if (levelFilter === "SUB" && a.isGroup) return false;
      if (!q) return true;
      return (
        a.code.toLowerCase().includes(q) ||
        a.name.toLowerCase().includes(q) ||
        (a.nameAr?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [accounts, categoryFilter, levelFilter, keyword]);

  const openAdd = () => {
    setEditingId(null);
    setCode("");
    setName("");
    setNameAr("");
    setAccountType("ASSET");
    setAccountLevel("SUB");
    setParentCode("");
    setShowModal(true);
  };

  const openEdit = (a: ChartAccountRecord) => {
    setEditingId(a.id);
    setCode(a.code);
    setName(a.name);
    setNameAr(a.nameAr || "");
    setAccountType(a.accountType);
    setAccountLevel(a.isGroup ? "MAIN" : "SUB");
    setParentCode(a.parentCode || "");
    setShowModal(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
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
      if (res.ok) {
        setShowModal(false);
        await loadData();
      }
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm(isAr ? "هل تريد حذف الحساب؟" : "Delete this account?")) {
      return;
    }
    await fetch(`/api/accounting/chart-of-accounts/${id}`, {
      method: "DELETE",
    });
    await loadData();
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-bold text-slate-900">
          {isAr ? "دليل الحسابات" : "Chart of Accounts"}
        </h1>
        <button
          type="button"
          onClick={openAdd}
          className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white shadow-xs hover:bg-emerald-700"
        >
          <Plus className="h-4 w-4" strokeWidth={2.5} />
          <span>{isAr ? "إضافة حساب" : "Add Account"}</span>
        </button>
      </div>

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
            {["ALL", ...ACCOUNT_CATEGORIES].map((tp) => (
              <button
                key={tp}
                type="button"
                onClick={() => setCategoryFilter(tp)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  categoryFilter === tp
                    ? "bg-emerald-600 text-white"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
              >
                {tp}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          {(
            [
              ["ALL", isAr ? "الكل" : "All"],
              ["MAIN", isAr ? "حساب رئيسي" : "Main Account"],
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
          <table className="w-full min-w-[740px] border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-600">
                <th className="px-4 py-3 text-start">{isAr ? "الرمز" : "Code"}</th>
                <th className="px-4 py-3 text-start">{isAr ? "اسم الحساب" : "Account Name"}</th>
                <th className="px-4 py-3 text-start">{isAr ? "نوع الحساب" : "Account Type"}</th>
                <th className="px-4 py-3 text-start">{isAr ? "التصنيف" : "Category"}</th>
                <th className="px-4 py-3 text-start">{isAr ? "الحساب الرئيسي" : "Main Account"}</th>
                <th className="px-4 py-3 text-end">{isAr ? "إجراءات" : "Actions"}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((acc) => {
                const parent = acc.parentCode
                  ? accountByCode.get(acc.parentCode)
                  : null;
                return (
                  <tr
                    key={acc.id}
                    className={
                      acc.isGroup
                        ? "bg-slate-50/90 font-semibold"
                        : "hover:bg-slate-50/60"
                    }
                  >
                    <td className="px-4 py-3 font-mono text-slate-900">
                      {acc.code}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`text-slate-900 ${
                          !acc.isGroup && acc.parentCode ? "ps-4" : ""
                        }`}
                      >
                        {!acc.isGroup && acc.parentCode ? "↳ " : ""}
                        {isAr && acc.nameAr ? acc.nameAr : acc.name}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                          acc.isGroup
                            ? "bg-indigo-50 text-indigo-700"
                            : "bg-emerald-50 text-emerald-700"
                        }`}
                      >
                        {acc.isGroup
                          ? isAr
                            ? "حساب رئيسي"
                            : "Main Account"
                          : isAr
                            ? "حساب فرعي"
                            : "Sub Account"}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs font-semibold text-slate-600">
                      {acc.accountType}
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
              <h3 className="text-base font-bold text-slate-900">
                {editingId
                  ? isAr
                    ? "تعديل الحساب"
                    : "Edit Account"
                  : isAr
                    ? "إضافة حساب"
                    : "Add Account"}
              </h3>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700">
                {isAr ? "نوع الحساب" : "Account Type"} *
              </label>
              <div className="grid grid-cols-2 gap-2">
                {(
                  [
                    ["MAIN", isAr ? "حساب رئيسي" : "Main Account"],
                    ["SUB", isAr ? "حساب فرعي" : "Sub Account"],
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
                    <option key={tp} value={tp}>
                      {tp}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                {isAr ? "الحساب الرئيسي (الأب)" : "Main Account (Parent)"}
              </label>
              <select
                value={parentCode}
                onChange={(e) => setParentCode(e.target.value)}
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
