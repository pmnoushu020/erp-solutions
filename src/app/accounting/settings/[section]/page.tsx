"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, Loader2, CheckCircle2, Settings } from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";
import {
  ClosedPeriodsManager,
  FinancialPeriodsManager,
  PhysicalLocationsManager,
  StoragesManager,
} from "@/components/AccountingSettingsManagers";
import {
  AccountsRoutingView,
  type ChartAccountOption,
} from "@/components/AccountsRoutingView";
import type {
  AccountRoutingRule,
  FinancialPeriodItem,
  PhysicalLocationItem,
  StorageItem,
} from "@/lib/accounting";

const SECTION_META: Record<
  string,
  { title: string; titleAr: string; desc: string; descAr: string }
> = {
  "financial-periods": {
    title: "Financial Periods",
    titleAr: "الفترات المالية",
    desc: "Define the start and end dates for each accounting period.",
    descAr: "تحديد تواريخ البداية والنهاية لكل فترة محاسبية.",
  },
  "closed-periods": {
    title: "Closed Periods",
    titleAr: "الفترات المغلقة",
    desc: "Lock finalized periods to prevent further edits or new transactions.",
    descAr: "إقفال الفترات المعتمدة لمنع أي تعديلات أو معاملات جديدة.",
  },
  "accounts-routing": {
    title: "Accounts Routing",
    titleAr: "توجيه الحسابات",
    desc: "Control how transactions are linked and routed to their corresponding accounts.",
    descAr: "التحكم في ربط وتوجيه المعاملات إلى حساباتها المقابلة.",
  },
  "physical-locations": {
    title: "Physical Locations",
    titleAr: "المواقع الفعلية",
    desc: "Manage physical locations where assets are stored.",
    descAr: "إدارة المواقع الفعلية التي تُحفظ فيها الأصول.",
  },
  storages: {
    title: "Storages",
    titleAr: "المخازن / المستودعات",
    desc: "Manage Storages where assets are stored.",
    descAr: "إدارة المخازن وأماكن حفظ الأصول.",
  },
};

export default function AccountingSettingsSectionPage() {
  const { locale, t } = useLanguage();
  const isAr = locale === "ar";
  const params = useParams<{ section: string }>();
  const section = params?.section ?? "";
  const meta = SECTION_META[section];

  const [data, setData] = useState<unknown>(null);
  const [accounts, setAccounts] = useState<ChartAccountOption[]>([]);
  const [locations, setLocations] = useState<PhysicalLocationItem[]>([]);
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
      const res = await fetch(`/api/accounting/settings/${section}`, {
        cache: "no-store",
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Failed to load accounting settings.");
        return;
      }
      setData(json.data);
      if (Array.isArray(json.accounts)) setAccounts(json.accounts);
      if (Array.isArray(json.locations)) setLocations(json.locations);
    } catch {
      setError("Network error while loading accounting settings.");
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
      const res = await fetch(`/api/accounting/settings/${section}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ data: nextData }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Failed to save accounting settings.");
        return;
      }
      setData(json.data);
      setNotice(isAr ? "تم الحفظ بنجاح." : "Settings saved successfully.");
      setTimeout(() => setNotice(null), 3000);
    } catch {
      setError("Network error while saving accounting settings.");
    } finally {
      setSaving(false);
    }
  };

  if (section === "accounts-routing" && !loading && Array.isArray(data)) {
    return (
      <AccountsRoutingView
        initialRules={data as AccountRoutingRule[]}
        accounts={accounts}
        isAr={isAr}
        saving={saving}
        notice={notice}
        error={error}
        onSave={handleSave}
      />
    );
  }

  return (
    <div className="space-y-4 pb-10">
      <div>
        <Link
          href="/accounting/settings"
          className="mb-1.5 inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 hover:underline"
        >
          <ArrowLeft className="h-3.5 w-3.5 rtl:rotate-180" />
          <span>
            {isAr ? "العودة إلى إعدادات المحاسبة" : "Back to Accounting Settings"}
          </span>
        </Link>
        <h1 className="text-xl font-bold text-slate-900">
          {meta
            ? isAr
              ? meta.titleAr
              : meta.title
            : isAr
              ? "إعدادات المحاسبة"
              : "Accounting Settings"}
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
      ) : section === "financial-periods" ? (
        <FinancialPeriodsManager
          items={Array.isArray(data) ? (data as FinancialPeriodItem[]) : []}
          isAr={isAr}
          saving={saving}
          onSaveAll={handleSave}
        />
      ) : section === "closed-periods" ? (
        <ClosedPeriodsManager
          items={Array.isArray(data) ? (data as FinancialPeriodItem[]) : []}
          isAr={isAr}
          saving={saving}
          onSaveAll={handleSave}
        />
      ) : section === "physical-locations" ? (
        <PhysicalLocationsManager
          items={Array.isArray(data) ? (data as PhysicalLocationItem[]) : []}
          isAr={isAr}
          saving={saving}
          onSaveAll={handleSave}
        />
      ) : section === "storages" ? (
        <StoragesManager
          items={Array.isArray(data) ? (data as StorageItem[]) : []}
          locations={locations}
          isAr={isAr}
          saving={saving}
          onSaveAll={handleSave}
        />
      ) : null}
    </div>
  );
}
