"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, Loader2, CheckCircle2, Settings } from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";
import {
  EmployeeTreasuriesManager,
  FinanceCategoriesManager,
  IncomeExpensesSettingsManager,
  type EmployeeTreasuryRecord,
  type FinanceCategoryItem,
  type IncomeExpensesSettingsData,
  type TreasuryOption,
} from "@/components/FinanceSettingsManagers";

const SECTION_META: Record<
  string,
  { title: string; titleAr: string; desc: string; descAr: string }
> = {
  "expenses-categories": {
    title: "Expenses Categories",
    titleAr: "تصنيفات المصروفات",
    desc: "Create unlimited categories to group expenses for easier filtration and reporting.",
    descAr: "إنشاء تصنيفات غير محدودة لتجميع المصروفات وتسهيل التصفية والتقارير.",
  },
  "incomes-categories": {
    title: "Incomes Categories",
    titleAr: "تصنيفات الإيرادات",
    desc: "Create unlimited categories to group Incomes for easier filtration and reporting.",
    descAr: "إنشاء تصنيفات غير محدودة لتجميع الإيرادات وتسهيل التصفية والتقارير.",
  },
  "income-expenses": {
    title: "Income & Expenses Settings",
    titleAr: "إعدادات الإيرادات والمصروفات",
    desc: "Define the account entry behavior for expense and income transactions.",
    descAr: "تحديد سلوك القيد والحسابات لمعاملات المصروفات والإيرادات.",
  },
  "employees-default-treasuries": {
    title: "Employees Default Treasuries",
    titleAr: "الخزائن الافتراضية للموظفين",
    desc: "Set the default treasury for each employee for financial transactions and reporting.",
    descAr: "تحديد الخزينة الافتراضية لكل موظف للمعاملات المالية والتقارير.",
  },
};

export default function FinanceSettingsSectionPage() {
  const { locale, t } = useLanguage();
  const isAr = locale === "ar";
  const params = useParams<{ section: string }>();
  const section = params?.section ?? "";
  const meta = SECTION_META[section];

  const [data, setData] = useState<unknown>(null);
  const [accounts, setAccounts] = useState<TreasuryOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    if (!meta) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/finance/settings/${section}`, {
        cache: "no-store",
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Failed to load finance settings.");
        return;
      }
      setData(json.data);
      if (Array.isArray(json.accounts)) {
        setAccounts(json.accounts);
      }
    } catch {
      setError("Network error while loading finance settings.");
    } finally {
      setLoading(false);
    }
  }, [section, meta]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleSave = async (nextData: unknown) => {
    setSaving(true);
    setError(null);
    try {
      const res = await fetch(`/api/finance/settings/${section}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ data: nextData }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Failed to save finance settings.");
        return;
      }
      setData(json.data);
      setNotice(isAr ? "تم الحفظ بنجاح." : "Settings saved successfully.");
      setTimeout(() => setNotice(null), 3000);
    } catch {
      setError("Network error while saving finance settings.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4 pb-10">
      <div>
        <Link
          href="/finance/settings"
          className="mb-1.5 inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 hover:underline"
        >
          <ArrowLeft className="h-3.5 w-3.5 rtl:rotate-180" />
          <span>{isAr ? "العودة إلى إعدادات المالية" : "Back to Finance Settings"}</span>
        </Link>
        <h1 className="text-xl font-bold text-slate-900">
          {meta
            ? isAr
              ? meta.titleAr
              : meta.title
            : isAr
              ? "إعدادات المالية"
              : "Finance Settings"}
        </h1>
        {meta && (
          <p className="mt-1 text-sm text-slate-600">
            {isAr ? meta.descAr : meta.desc}
          </p>
        )}
      </div>

      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      {notice && (
        <div className="inline-flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm font-medium text-emerald-800">
          <CheckCircle2 className="h-4 w-4" />
          <span>{notice}</span>
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center gap-2 rounded-xs border border-slate-200 bg-white p-12 text-sm text-slate-500">
          <Loader2 className="h-4 w-4 animate-spin" />
          <span>{t.common.loading}</span>
        </div>
      ) : !meta ? (
        <div className="rounded-md border border-slate-200 bg-white p-10 text-center shadow-2xs">
          <Settings className="mx-auto h-8 w-8 text-slate-400" />
          <p className="mt-3 text-sm text-slate-600">
            {isAr ? "القسم غير موجود." : "Settings section not found."}
          </p>
        </div>
      ) : section === "expenses-categories" || section === "incomes-categories" ? (
        <FinanceCategoriesManager
          kind={section === "expenses-categories" ? "expenses" : "incomes"}
          items={Array.isArray(data) ? (data as FinanceCategoryItem[]) : []}
          isAr={isAr}
          saving={saving}
          onSaveAll={handleSave}
        />
      ) : section === "income-expenses" && data && typeof data === "object" ? (
        <IncomeExpensesSettingsManager
          initial={data as IncomeExpensesSettingsData}
          accounts={accounts}
          isAr={isAr}
          saving={saving}
          onSave={handleSave}
        />
      ) : section === "employees-default-treasuries" ? (
        <EmployeeTreasuriesManager
          items={Array.isArray(data) ? (data as EmployeeTreasuryRecord[]) : []}
          accounts={accounts}
          isAr={isAr}
          saving={saving}
          onSaveAll={handleSave}
        />
      ) : null}
    </div>
  );
}
