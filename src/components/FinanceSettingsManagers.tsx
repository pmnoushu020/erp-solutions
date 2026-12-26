"use client";

import React, { useState } from "react";
import { Plus, Pencil, Trash2, X, Loader2, Save } from "lucide-react";
import { useWorkspace } from "@/components/WorkspaceProvider";

export interface FinanceCategoryItem {
  id: string;
  name: string;
  nameAr: string;
  description: string;
  isActive: boolean;
}

export interface IncomeExpensesSettingsData {
  expensePrefix: string;
  incomePrefix: string;
  accountPrefix: string;
  defaultTaxRate: number;
  defaultAccount: string;
  autoUpdateBalances: boolean;
  requireApprovalOnExpense: boolean;
  requireApprovalOnIncome: boolean;
  requireCategoryOnExpense: boolean;
  requireCategoryOnIncome: boolean;
  allowNegativeTreasuryBalance: boolean;
  autoCreateJournalEntry: boolean;
  defaultExpenseStatus: string;
  defaultIncomeStatus: string;
}

export interface TreasuryOption {
  id: string;
  name: string;
  nameAr: string | null;
  type: string;
  accountCode: string;
}

export interface EmployeeTreasuryRecord {
  id: string;
  employeeName: string;
  email: string;
  defaultTreasuryId: string;
  defaultTreasuryName: string;
  canSwitchTreasury: boolean;
  restrictToDefaultTreasury: boolean;
}

function makeId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
}

export function FinanceCategoriesManager({
  kind,
  items,
  isAr,
  saving,
  onSaveAll,
}: {
  kind: "expenses" | "incomes";
  items: FinanceCategoryItem[];
  isAr: boolean;
  saving: boolean;
  onSaveAll: (next: FinanceCategoryItem[]) => Promise<void>;
}) {
  const { arabicEnabled } = useWorkspace();
  const [search, setSearch] = useState("");
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [nameAr, setNameAr] = useState("");
  const [description, setDescription] = useState("");
  const [isActive, setIsActive] = useState(true);

  const singularEn = kind === "expenses" ? "Expense Category" : "Income Category";
  const singularAr = kind === "expenses" ? "تصنيف مصروفات" : "تصنيف إيرادات";

  const filtered = items.filter((item) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      item.name.toLowerCase().includes(q) ||
      (item.nameAr?.toLowerCase().includes(q) ?? false) ||
      (item.description?.toLowerCase().includes(q) ?? false)
    );
  });

  const openAdd = () => {
    setEditingId(null);
    setName("");
    setNameAr("");
    setDescription("");
    setIsActive(true);
    setShowModal(true);
  };

  const openEdit = (item: FinanceCategoryItem) => {
    setEditingId(item.id);
    setName(item.name);
    setNameAr(item.nameAr || "");
    setDescription(item.description || "");
    setIsActive(item.isActive !== false);
    setShowModal(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const record: FinanceCategoryItem = {
      id: editingId ?? makeId(`${kind}-cat`),
      name: name.trim(),
      nameAr: nameAr.trim(),
      description: description.trim(),
      isActive,
    };
    const next = editingId
      ? items.map((x) => (x.id === editingId ? record : x))
      : [record, ...items];
    await onSaveAll(next);
    setShowModal(false);
  };

  const handleDelete = async (id: string) => {
    if (
      !window.confirm(
        isAr
          ? `هل تريد حذف ${singularAr}؟`
          : `Delete this ${singularEn.toLowerCase()}?`
      )
    ) {
      return;
    }
    await onSaveAll(items.filter((x) => x.id !== id));
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={isAr ? "ابحث في التصنيفات..." : "Filter categories..."}
          className="w-full max-w-xs rounded-xs border border-slate-200 bg-white px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
        />
        <button
          type="button"
          onClick={openAdd}
          className="inline-flex items-center gap-1.5 rounded-xs bg-[#5cb071] px-4 py-2 text-sm font-semibold text-white hover:bg-[#4ea063]"
        >
          <Plus className="h-4 w-4" strokeWidth={2.5} />
          <span>{isAr ? `إضافة ${singularAr}` : `Add ${singularEn}`}</span>
        </button>
      </div>

      <div className="overflow-x-auto rounded-xs border border-slate-200 bg-white shadow-2xs">
        <table className="w-full min-w-[600px] border-collapse text-sm">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-600">
              <th className="px-4 py-3 text-start">{isAr ? "الاسم" : "Name"}</th>
              <th className="px-4 py-3 text-start">{isAr ? "الوصف" : "Description"}</th>
              <th className="px-4 py-3 text-center">{isAr ? "الحالة" : "Status"}</th>
              <th className="px-4 py-3 text-end">{isAr ? "إجراءات" : "Actions"}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={4} className="px-4 py-10 text-center text-sm text-slate-500">
                  {isAr ? "لا توجد تصنيفات مطابقة." : "No categories found."}
                </td>
              </tr>
            ) : (
              filtered.map((item) => (
                <tr key={item.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3">
                    <div className="font-semibold text-slate-900">
                      {isAr && item.nameAr ? item.nameAr : item.name}
                    </div>
                    {item.nameAr && (
                      <div className="text-xs text-slate-500">
                        {isAr ? item.name : item.nameAr}
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600">
                    {item.description || "—"}
                  </td>
                  <td className="px-4 py-3 text-center">
                    <span
                      className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                        item.isActive !== false
                          ? "bg-emerald-50 text-emerald-700"
                          : "bg-slate-100 text-slate-500"
                      }`}
                    >
                      {item.isActive !== false
                        ? isAr
                          ? "نشط"
                          : "Active"
                        : isAr
                          ? "معطّل"
                          : "Inactive"}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => openEdit(item)}
                        className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-50"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDelete(item.id)}
                        className="rounded-lg border border-rose-200 bg-rose-50 p-1.5 text-rose-600 hover:bg-rose-100"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <form
            onSubmit={handleSubmit}
            className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-5 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-bold text-slate-900">
                {editingId
                  ? isAr
                    ? `تعديل ${singularAr}`
                    : `Edit ${singularEn}`
                  : isAr
                    ? `إضافة ${singularAr}`
                    : `Add ${singularEn}`}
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
              <label className="mb-1 block text-xs font-medium text-slate-700">
                {arabicEnabled ? (isAr ? "الاسم (إنجليزي)" : "Name (English)") : "Category Name"} *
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
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                {isAr ? "الوصف" : "Description"}
              </label>
              <textarea
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-700">
              <input
                type="checkbox"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-emerald-600"
              />
              <span>{isAr ? "نشط" : "Active"}</span>
            </label>
            <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                {isAr ? "إلغاء" : "Cancel"}
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 rounded-lg bg-[#5cb071] px-5 py-2 text-sm font-semibold text-white hover:bg-[#4ea063] disabled:opacity-60"
              >
                {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>{isAr ? "حفظ" : "Save"}</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

export function IncomeExpensesSettingsManager({
  initial,
  accounts,
  isAr,
  saving,
  onSave,
}: {
  initial: IncomeExpensesSettingsData;
  accounts: TreasuryOption[];
  isAr: boolean;
  saving: boolean;
  onSave: (next: IncomeExpensesSettingsData) => Promise<void>;
}) {
  const [form, setForm] = useState<IncomeExpensesSettingsData>(initial);

  const setField = <K extends keyof IncomeExpensesSettingsData>(
    key: K,
    value: IncomeExpensesSettingsData[K]
  ) => setForm((prev) => ({ ...prev, [key]: value }));

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void onSave(form);
      }}
      className="space-y-4"
    >
      <div className="rounded-xs border border-slate-200 bg-white p-5 shadow-2xs space-y-4">
        <h2 className="text-sm font-bold text-slate-900">
          {isAr ? "البادئات والحسابات الافتراضية" : "Prefixes, Defaults & Entry Status"}
        </h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              {isAr ? "بادئة المصروف" : "Expense Prefix"}
            </label>
            <input
              type="text"
              value={form.expensePrefix}
              onChange={(e) => setField("expensePrefix", e.target.value)}
              className="w-full rounded-xs border border-slate-200 px-3 py-2 font-mono text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              {isAr ? "بادئة الإيراد" : "Income Prefix"}
            </label>
            <input
              type="text"
              value={form.incomePrefix}
              onChange={(e) => setField("incomePrefix", e.target.value)}
              className="w-full rounded-xs border border-slate-200 px-3 py-2 font-mono text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              {isAr ? "الضريبة الافتراضية %" : "Default VAT (%)"}
            </label>
            <input
              type="number"
              min={0}
              max={100}
              step="0.01"
              value={form.defaultTaxRate}
              onChange={(e) =>
                setField("defaultTaxRate", Number(e.target.value) || 0)
              }
              className="w-full rounded-xs border border-slate-200 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              {isAr ? "الخزينة / الحساب الافتراضي" : "Default Treasury / Account"}
            </label>
            <select
              value={form.defaultAccount}
              onChange={(e) => setField("defaultAccount", e.target.value)}
              className="w-full rounded-xs border border-slate-200 bg-white px-3 py-2 text-sm"
            >
              {accounts.length > 0 ? (
                accounts.map((a) => (
                  <option key={a.id} value={a.name}>
                    {isAr && a.nameAr ? a.nameAr : a.name}
                  </option>
                ))
              ) : (
                <option value="Main Treasury">Main Treasury</option>
              )}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              {isAr ? "الحالة الافتراضية للمصروف" : "Default Expense Status"}
            </label>
            <select
              value={form.defaultExpenseStatus}
              onChange={(e) => setField("defaultExpenseStatus", e.target.value)}
              className="w-full rounded-xs border border-slate-200 bg-white px-3 py-2 text-sm"
            >
              <option value="PAID">{isAr ? "مدفوع" : "Paid"}</option>
              <option value="PENDING">{isAr ? "معلّق" : "Pending"}</option>
              <option value="DRAFT">{isAr ? "مسودة" : "Draft"}</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              {isAr ? "الحالة الافتراضية للإيراد" : "Default Income Status"}
            </label>
            <select
              value={form.defaultIncomeStatus}
              onChange={(e) => setField("defaultIncomeStatus", e.target.value)}
              className="w-full rounded-xs border border-slate-200 bg-white px-3 py-2 text-sm"
            >
              <option value="RECEIVED">{isAr ? "مستلم" : "Received"}</option>
              <option value="PENDING">{isAr ? "معلّق" : "Pending"}</option>
              <option value="DRAFT">{isAr ? "مسودة" : "Draft"}</option>
            </select>
          </div>
        </div>
      </div>

      <div className="rounded-xs border border-slate-200 bg-white p-5 shadow-2xs space-y-4">
        <h2 className="text-sm font-bold text-slate-900">
          {isAr ? "سلوك القيد والحسابات" : "Account Entry & Transaction Behavior"}
        </h2>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {([
            [
              "autoUpdateBalances",
              isAr
                ? "تحديث أرصدة الخزائن والحسابات تلقائياً عند الترحيل"
                : "Auto-update treasury & bank balances on entry",
            ],
            [
              "autoCreateJournalEntry",
              isAr
                ? "إنشاء قيد محاسبي تلقائي لكل مصروف أو إيراد"
                : "Auto-create accounting journal entry for transactions",
            ],
            [
              "requireApprovalOnExpense",
              isAr
                ? "طلب اعتماد قبل ترحيل المصروفات"
                : "Require approval before posting expenses",
            ],
            [
              "requireApprovalOnIncome",
              isAr
                ? "طلب اعتماد قبل ترحيل الإيرادات"
                : "Require approval before posting incomes",
            ],
            [
              "requireCategoryOnExpense",
              isAr
                ? "إلزام تحديد تصنيف عند تسجيل المصروف"
                : "Require category selection on expense entries",
            ],
            [
              "requireCategoryOnIncome",
              isAr
                ? "إلزام تحديد تصنيف عند تسجيل الإيراد"
                : "Require category selection on income entries",
            ],
            [
              "allowNegativeTreasuryBalance",
              isAr
                ? "السماح بالسحب إذا كان رصيد الخزينة سالباً"
                : "Allow transactions when treasury balance goes negative",
            ],
          ] as const).map(([key, label]) => (
            <label
              key={key}
              className="flex cursor-pointer items-center justify-between rounded-md border border-slate-100 bg-slate-50/70 px-4 py-3 text-sm font-medium text-slate-800"
            >
              <span>{label}</span>
              <input
                type="checkbox"
                checked={Boolean(form[key])}
                onChange={(e) => setField(key, e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-emerald-600"
              />
            </label>
          ))}
        </div>
      </div>

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-1.5 rounded-xs bg-[#5cb071] px-5 py-2 text-sm font-semibold text-white hover:bg-[#4ea063] disabled:opacity-60"
        >
          {saving ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Save className="h-4 w-4" />
          )}
          <span>{isAr ? "حفظ الإعدادات" : "Save Settings"}</span>
        </button>
      </div>
    </form>
  );
}

export function EmployeeTreasuriesManager({
  items,
  accounts,
  isAr,
  saving,
  onSaveAll,
}: {
  items: EmployeeTreasuryRecord[];
  accounts: TreasuryOption[];
  isAr: boolean;
  saving: boolean;
  onSaveAll: (next: EmployeeTreasuryRecord[]) => Promise<void>;
}) {
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [employeeName, setEmployeeName] = useState("");
  const [email, setEmail] = useState("");
  const [defaultTreasuryId, setDefaultTreasuryId] = useState(
    accounts[0]?.id ?? ""
  );
  const [canSwitchTreasury, setCanSwitchTreasury] = useState(true);
  const [restrictToDefaultTreasury, setRestrictToDefaultTreasury] =
    useState(false);

  const openAdd = () => {
    setEditingId(null);
    setEmployeeName("");
    setEmail("");
    setDefaultTreasuryId(accounts[0]?.id ?? "");
    setCanSwitchTreasury(true);
    setRestrictToDefaultTreasury(false);
    setShowModal(true);
  };

  const openEdit = (rec: EmployeeTreasuryRecord) => {
    setEditingId(rec.id);
    setEmployeeName(rec.employeeName);
    setEmail(rec.email || "");
    setDefaultTreasuryId(rec.defaultTreasuryId || accounts[0]?.id || "");
    setCanSwitchTreasury(rec.canSwitchTreasury);
    setRestrictToDefaultTreasury(rec.restrictToDefaultTreasury);
    setShowModal(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!employeeName.trim()) return;
    const selectedAccount = accounts.find((a) => a.id === defaultTreasuryId);
    const record: EmployeeTreasuryRecord = {
      id: editingId ?? makeId("emp-trs"),
      employeeName: employeeName.trim(),
      email: email.trim(),
      defaultTreasuryId: selectedAccount?.id ?? defaultTreasuryId,
      defaultTreasuryName: selectedAccount?.name ?? "Main Treasury",
      canSwitchTreasury,
      restrictToDefaultTreasury,
    };
    const next = editingId
      ? items.map((x) => (x.id === editingId ? record : x))
      : [record, ...items];
    await onSaveAll(next);
    setShowModal(false);
  };

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <button
          type="button"
          onClick={openAdd}
          className="inline-flex items-center gap-1.5 rounded-xs bg-[#5cb071] px-4 py-2 text-sm font-semibold text-white hover:bg-[#4ea063]"
        >
          <Plus className="h-4 w-4" strokeWidth={2.5} />
          <span>{isAr ? "تعيين خزينة موظف" : "Assign Employee Treasury"}</span>
        </button>
      </div>

      <div className="overflow-x-auto rounded-xs border border-slate-200 bg-white shadow-2xs">
        <table className="w-full min-w-[680px] border-collapse text-sm">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-600">
              <th className="px-4 py-3 text-start">
                {isAr ? "الموظف / المستخدم" : "Employee / User"}
              </th>
              <th className="px-4 py-3 text-start">
                {isAr ? "الخزينة الافتراضية" : "Default Treasury"}
              </th>
              <th className="px-4 py-3 text-center">
                {isAr ? "تبديل الخزينة" : "Can Switch"}
              </th>
              <th className="px-4 py-3 text-center">
                {isAr ? "تقييد بالخزينة الافتراضية" : "Restricted"}
              </th>
              <th className="px-4 py-3 text-end">{isAr ? "إجراءات" : "Actions"}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {items.length === 0 ? (
              <tr>
                <td
                  colSpan={5}
                  className="px-4 py-10 text-center text-sm text-slate-500"
                >
                  {isAr
                    ? "لم يتم تعيين خزائن افتراضية للموظفين بعد."
                    : 'No employee default treasuries assigned yet. Click "Assign Employee Treasury" to add one.'}
                </td>
              </tr>
            ) : (
              items.map((rec) => (
                <tr key={rec.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3">
                    <div className="font-semibold text-slate-900">
                      {rec.employeeName}
                    </div>
                    {rec.email && (
                      <div className="text-xs text-slate-500">{rec.email}</div>
                    )}
                  </td>
                  <td className="px-4 py-3 text-xs font-medium text-slate-800">
                    {rec.defaultTreasuryName}
                  </td>
                  <td className="px-4 py-3 text-center text-xs font-semibold">
                    {rec.canSwitchTreasury
                      ? isAr
                        ? "نعم"
                        : "Yes"
                      : isAr
                        ? "لا"
                        : "No"}
                  </td>
                  <td className="px-4 py-3 text-center text-xs font-semibold">
                    {rec.restrictToDefaultTreasury
                      ? isAr
                        ? "نعم"
                        : "Yes"
                      : isAr
                        ? "لا"
                        : "No"}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => openEdit(rec)}
                        className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-50"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          void onSaveAll(items.filter((x) => x.id !== rec.id))
                        }
                        className="rounded-lg border border-rose-200 bg-rose-50 p-1.5 text-rose-600 hover:bg-rose-100"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <form
            onSubmit={handleSubmit}
            className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-5 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-bold text-slate-900">
                {editingId
                  ? isAr
                    ? "تعديل خزينة الموظف"
                    : "Edit Employee Treasury"
                  : isAr
                    ? "تعيين خزينة موظف"
                    : "Assign Employee Treasury"}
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
              <label className="mb-1 block text-xs font-medium text-slate-700">
                {isAr ? "اسم الموظف" : "Employee Name"} *
              </label>
              <input
                type="text"
                required
                value={employeeName}
                onChange={(e) => setEmployeeName(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                {isAr ? "البريد الإلكتروني" : "Email"}
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                {isAr ? "الخزينة الافتراضية" : "Default Treasury"}
              </label>
              <select
                value={defaultTreasuryId}
                onChange={(e) => setDefaultTreasuryId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                {accounts.length > 0 ? (
                  accounts.map((a) => (
                    <option key={a.id} value={a.id}>
                      {isAr && a.nameAr ? a.nameAr : a.name} ({a.accountCode})
                    </option>
                  ))
                ) : (
                  <option value="">Main Treasury</option>
                )}
              </select>
            </div>
            <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-700">
              <input
                type="checkbox"
                checked={canSwitchTreasury}
                onChange={(e) => setCanSwitchTreasury(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-emerald-600"
              />
              <span>
                {isAr
                  ? "السماح للموظف باختيار خزينة أخرى في المعاملات"
                  : "Allow switching treasury during transactions"}
              </span>
            </label>
            <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-700">
              <input
                type="checkbox"
                checked={restrictToDefaultTreasury}
                onChange={(e) => setRestrictToDefaultTreasury(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-emerald-600"
              />
              <span>
                {isAr
                  ? "تقييد عرض التقارير والأرصدة على الخزينة الافتراضية"
                  : "Restrict reporting & balance view to default treasury"}
              </span>
            </label>
            <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                {isAr ? "إلغاء" : "Cancel"}
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 rounded-lg bg-[#5cb071] px-5 py-2 text-sm font-semibold text-white hover:bg-[#4ea063] disabled:opacity-60"
              >
                {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>{isAr ? "حفظ" : "Save"}</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
