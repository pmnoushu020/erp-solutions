"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, Loader2, CheckCircle2, Settings } from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";
import {
  SimpleListManager,
  UnitTemplatesManager,
} from "@/components/InventoryCatalogSettings";
import {
  EmployeeWarehousesManager,
  BarcodeSettingsManager,
  InventoryCustomFieldsManager,
  PrintableTemplatesManager,
} from "@/components/InventoryAdvancedSettings";

const SECTION_META: Record<
  string,
  { title: string; titleAr: string; desc: string; descAr: string }
> = {
  categories: {
    title: "Categories",
    titleAr: "التصنيفات",
    desc: "Create and organize categories for better inventory and easier product management.",
    descAr: "إنشاء وتنظيم التصنيفات لتسهيل إدارة المنتجات والمخزون.",
  },
  brands: {
    title: "Brands",
    titleAr: "العلامات التجارية",
    desc: "Set up brands to streamline product categorization.",
    descAr: "إعداد العلامات التجارية لتسهيل تصنيف المنتجات.",
  },
  "unit-templates": {
    title: "Unit Templates",
    titleAr: "قوالب الوحدات",
    desc: "Set up unit templates for consistent inventory tracking.",
    descAr: "إعداد قوالب وحدات القياس لمتابعة المخزون بدقة وتناسق.",
  },
  "employee-warehouses": {
    title: "Employee Default Warehouses",
    titleAr: "المستودعات الافتراضية للموظفين",
    desc: "Set default warehouse access for each employee to streamline inventory operations.",
    descAr: "تحديد المستودع الافتراضي لكل موظف لتسهيل عمليات المخزون.",
  },
  barcode: {
    title: "Barcode Settings",
    titleAr: "إعدادات الباركود",
    desc: "Configure barcode settings to simplify product tracking and inventory control.",
    descAr: "ضبط إعدادات الباركود لتبسيط تتبع المنتجات ومراقبة المخزون.",
  },
  "custom-fields": {
    title: "Custom Fields",
    titleAr: "الحقول المخصصة",
    desc: "Manage custom fields to add, edit, and organize data fields across the inventory.",
    descAr: "إدارة الحقول المخصصة لإضافة وتعديل وتنظيم البيانات في المخزون.",
  },
  "printable-templates": {
    title: "Printable Templates",
    titleAr: "قوالب الطباعة",
    desc: "Customize printable templates that will be automatically generated.",
    descAr: "تخصيص قوالب الطباعة التي يتم إنشاؤها تلقائياً.",
  },
};

export default function InventorySettingsSectionPage() {
  const { locale, t } = useLanguage();
  const isAr = locale === "ar";
  const params = useParams<{ section: string }>();
  const section = params?.section ?? "";
  const meta = SECTION_META[section];

  const [data, setData] = useState<unknown>(null);
  const [warehouses, setWarehouses] = useState<
    Array<{ id: string; name: string; nameAr: string | null; code: string }>
  >([]);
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
      const res = await fetch(`/api/inventory/settings/${section}`, {
        cache: "no-store",
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Failed to load settings.");
        return;
      }
      setData(json.data);
      if (Array.isArray(json.warehouses)) {
        setWarehouses(json.warehouses);
      }
    } catch {
      setError("Network error while loading settings.");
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
      const res = await fetch(`/api/inventory/settings/${section}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ data: nextData }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Failed to save settings.");
        return;
      }
      setData(json.data);
      setNotice(isAr ? "تم الحفظ بنجاح." : "Settings saved successfully.");
      setTimeout(() => setNotice(null), 3000);
    } catch {
      setError("Network error while saving settings.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <div>
        <Link
          href="/inventory/settings"
          className="mb-1.5 inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 hover:underline"
        >
          <ArrowLeft className="h-3.5 w-3.5 rtl:rotate-180" />
          <span>
            {isAr
              ? "العودة إلى إعدادات المخزون والمنتجات"
              : "Back to Inventory & Products Settings"}
          </span>
        </Link>
        <h1 className="text-xl font-bold text-slate-900">
          {meta
            ? isAr
              ? meta.titleAr
              : meta.title
            : isAr
              ? "إعدادات المخزون"
              : "Inventory Settings"}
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
      ) : section === "categories" || section === "brands" ? (
        <SimpleListManager
          kind={section}
          items={Array.isArray(data) ? data : []}
          isAr={isAr}
          saving={saving}
          onSaveAll={handleSave}
        />
      ) : section === "unit-templates" ? (
        <UnitTemplatesManager
          items={Array.isArray(data) ? data : []}
          isAr={isAr}
          saving={saving}
          onSaveAll={handleSave}
        />
      ) : section === "employee-warehouses" ? (
        <EmployeeWarehousesManager
          items={Array.isArray(data) ? data : []}
          warehouses={warehouses}
          isAr={isAr}
          saving={saving}
          onSaveAll={handleSave}
        />
      ) : section === "barcode" && data && typeof data === "object" ? (
        <BarcodeSettingsManager
          initial={data as Parameters<typeof BarcodeSettingsManager>[0]["initial"]}
          isAr={isAr}
          saving={saving}
          onSave={handleSave}
        />
      ) : section === "custom-fields" ? (
        <InventoryCustomFieldsManager
          items={Array.isArray(data) ? data : []}
          isAr={isAr}
          saving={saving}
          onSaveAll={handleSave}
        />
      ) : section === "printable-templates" && data && typeof data === "object" ? (
        <PrintableTemplatesManager
          initial={data as Parameters<typeof PrintableTemplatesManager>[0]["initial"]}
          isAr={isAr}
          saving={saving}
          onSave={handleSave}
        />
      ) : null}
    </div>
  );
}
