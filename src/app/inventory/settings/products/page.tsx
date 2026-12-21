"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Save,
  X,
  Loader2,
  CheckCircle2,
  SlidersHorizontal,
  ScanSearch,
  ClipboardCheck,
  ArrowLeftRight,
  Database,
} from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";

interface ProductsSettings {
  // Configuration
  enableInventoryTracking: boolean;
  allowNegativeStock: boolean;
  autoGenerateSku: boolean;
  skuPrefix: string;
  skuNextNumber: number;
  enableProductImages: boolean;
  enableMultipleUnits: boolean;
  enableItemGroups: boolean;
  costMethod: "WEIGHTED_AVERAGE" | "FIFO" | "LIFO";

  // Product Tracking
  enableSerialNumbers: boolean;
  enableBatchNumbers: boolean;
  enableExpiryDate: boolean;
  expiryAlertDays: number;
  enableLowStockAlert: boolean;

  // Stocktaking
  showSystemQtyInStocktaking: boolean;
  allowModifyCountedQty: boolean;
  autoApproveStocktaking: boolean;
  requireNotesOnVariance: boolean;
  stocktakingPrefix: string;

  // Stock Requisitions
  requireApprovalOutbound: boolean;
  requireApprovalTransfer: boolean;
  allowManualItemsInRequisition: boolean;
  autoUpdateStockOnComplete: boolean;
  requisitionPrefix: string;
  defaultRequisitionSource: string;

  // Default System Values
  defaultProductType: "PRODUCT" | "SERVICE";
  defaultUnit: string;
  defaultTaxRate: number;
  defaultLowStockThreshold: number;
  defaultWarehouse: string;
  defaultProfitMargin: number;
}

interface WarehouseOption {
  id: string;
  name: string;
  nameAr: string | null;
}

const DEFAULT_SETTINGS: ProductsSettings = {
  enableInventoryTracking: true,
  allowNegativeStock: false,
  autoGenerateSku: true,
  skuPrefix: "PRD-",
  skuNextNumber: 1,
  enableProductImages: true,
  enableMultipleUnits: false,
  enableItemGroups: true,
  costMethod: "WEIGHTED_AVERAGE",
  enableSerialNumbers: false,
  enableBatchNumbers: false,
  enableExpiryDate: false,
  expiryAlertDays: 30,
  enableLowStockAlert: true,
  showSystemQtyInStocktaking: true,
  allowModifyCountedQty: true,
  autoApproveStocktaking: false,
  requireNotesOnVariance: false,
  stocktakingPrefix: "ST-",
  requireApprovalOutbound: false,
  requireApprovalTransfer: false,
  allowManualItemsInRequisition: true,
  autoUpdateStockOnComplete: true,
  requisitionPrefix: "REQ-",
  defaultRequisitionSource: "MANUAL",
  defaultProductType: "PRODUCT",
  defaultUnit: "Pcs",
  defaultTaxRate: 15,
  defaultLowStockThreshold: 5,
  defaultWarehouse: "Primary Warehouse",
  defaultProfitMargin: 20,
};

const UNIT_OPTIONS = [
  "Pcs",
  "Box",
  "Set",
  "Kg",
  "Liter",
  "Meter",
  "Hour",
  "Day",
  "Month",
  "Service",
];

function ToggleRow({
  checked,
  onChange,
  label,
  description,
}: {
  checked: boolean;
  onChange: (val: boolean) => void;
  label: string;
  description?: string;
}) {
  return (
    <label className="flex cursor-pointer items-start justify-between gap-4 rounded-md border border-slate-100 bg-slate-50/50 px-4 py-3 transition hover:bg-slate-50">
      <div>
        <span className="block text-sm font-semibold text-slate-800">
          {label}
        </span>
        {description && (
          <span className="mt-0.5 block text-xs text-slate-500">
            {description}
          </span>
        )}
      </div>
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="mt-0.5 h-4 w-4 shrink-0 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
      />
    </label>
  );
}

export default function ProductsSettingsPage() {
  const { t, locale } = useLanguage();
  const isAr = locale === "ar";

  const [settings, setSettings] = useState<ProductsSettings>(DEFAULT_SETTINGS);
  const [warehouses, setWarehouses] = useState<WarehouseOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/inventory/settings/products", {
        cache: "no-store",
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to load products settings.");
        return;
      }
      if (data.settings) setSettings({ ...DEFAULT_SETTINGS, ...data.settings });
      if (Array.isArray(data.warehouses)) setWarehouses(data.warehouses);
    } catch {
      setError("Network error while loading products settings.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const update = <K extends keyof ProductsSettings>(
    key: K,
    value: ProductsSettings[K]
  ) => {
    setSettings((prev) => ({ ...prev, [key]: value }));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch("/api/inventory/settings/products", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ settings }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to save products settings.");
        return;
      }
      if (data.settings) setSettings({ ...DEFAULT_SETTINGS, ...data.settings });
      setNotice(
        isAr
          ? "تم حفظ إعدادات المنتجات بنجاح."
          : "Products settings saved successfully."
      );
      setTimeout(() => setNotice(null), 3500);
    } catch {
      setError("Network error while saving products settings.");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center gap-2 rounded-md border border-slate-200 bg-white p-12 text-sm text-slate-500">
        <Loader2 className="h-4 w-4 animate-spin" />
        <span>{t.common.loading}</span>
      </div>
    );
  }

  return (
    <form onSubmit={handleSave} className="space-y-5 pb-10">
      {/* Top action bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link
            href="/inventory/settings"
            className="mb-1 inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 hover:underline"
          >
            <ArrowLeft className="h-3.5 w-3.5 rtl:rotate-180" />
            <span>
              {isAr
                ? "العودة إلى إعدادات المخزون والمنتجات"
                : "Back to Inventory & Products Settings"}
            </span>
          </Link>
          <h1 className="text-xl font-bold text-slate-900">
            {isAr ? "إعدادات المنتجات" : "Products Settings"}
          </h1>
        </div>

        <div className="flex items-center gap-2">
          <Link
            href="/inventory/settings"
            className="inline-flex items-center gap-1.5 rounded-xs border border-slate-200 bg-[#e9edf3] px-4 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-200"
          >
            <X className="h-4 w-4" />
            <span>{t.common.cancel}</span>
          </Link>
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
            <span>{saving ? t.common.saving : t.common.save}</span>
          </button>
        </div>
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

      {/* 1. Configuration */}
      <section className="overflow-hidden rounded-xs border border-slate-200 bg-white shadow-2xs">
        <div className="flex items-center gap-2 border-b border-slate-100 bg-slate-50/70 px-5 py-3">
          <SlidersHorizontal className="h-4 w-4 text-slate-700" />
          <h2 className="text-sm font-bold text-slate-900">
            {isAr ? "الإعدادات العامة (Configuration)" : "Configuration"}
          </h2>
        </div>
        <div className="space-y-4 p-5">
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <ToggleRow
              checked={settings.enableInventoryTracking}
              onChange={(v) => update("enableInventoryTracking", v)}
              label={
                isAr ? "تفعيل تتبع المخزون" : "Enable Inventory Tracking"
              }
              description={
                isAr
                  ? "تتبع كميات المنتجات وحركاتها تلقائياً في المستودعات."
                  : "Automatically track product stock quantities across warehouses."
              }
            />
            <ToggleRow
              checked={settings.allowNegativeStock}
              onChange={(v) => update("allowNegativeStock", v)}
              label={
                isAr ? "السماح بالمخزون السالب" : "Allow Negative Stock"
              }
              description={
                isAr
                  ? "السماح ببيع أو صرف الأصناف حتى لو كانت الكمية صفر."
                  : "Allow selling or issuing items when stock quantity reaches zero."
              }
            />
            <ToggleRow
              checked={settings.autoGenerateSku}
              onChange={(v) => update("autoGenerateSku", v)}
              label={isAr ? "توليد الكود تلقائياً" : "Auto-generate SKU / Code"}
              description={
                isAr
                  ? "إنشاء كود تسلسلي تلقائي لكل منتج أو خدمة جديدة."
                  : "Automatically assign a sequential code to new products."
              }
            />
            <ToggleRow
              checked={settings.enableProductImages}
              onChange={(v) => update("enableProductImages", v)}
              label={isAr ? "تفعيل صور المنتجات" : "Enable Product Photos"}
              description={
                isAr
                  ? "إظهار خيار رفع الصور والصور المصغرة في قائمة المنتجات."
                  : "Allow uploading photos and displaying thumbnails for products."
              }
            />
            <ToggleRow
              checked={settings.enableMultipleUnits}
              onChange={(v) => update("enableMultipleUnits", v)}
              label={isAr ? "تفعيل وحدات متعددة" : "Enable Multiple Units"}
              description={
                isAr
                  ? "السماح بتعريف أكثر من وحدة قياس للمنتج الواحد (مثل قطعة/كرتون)."
                  : "Allow defining multiple measurement units per product (e.g. Box/Pcs)."
              }
            />
            <ToggleRow
              checked={settings.enableItemGroups}
              onChange={(v) => update("enableItemGroups", v)}
              label={isAr ? "تفعيل مجموعات الأصناف" : "Enable Item Groups"}
              description={
                isAr
                  ? "تنظيم المنتجات المتشابهة ضمن مجموعات لتسهيل الإدارة."
                  : "Organize similar products into reusable item groups."
              }
            />
          </div>

          <div className="grid grid-cols-1 gap-4 border-t border-slate-100 pt-4 sm:grid-cols-3">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700">
                {isAr ? "بادئة الكود (SKU Prefix)" : "SKU Prefix"}
              </label>
              <input
                type="text"
                value={settings.skuPrefix}
                onChange={(e) => update("skuPrefix", e.target.value)}
                className="w-full rounded-xs border border-slate-200 px-3 py-2 font-mono text-sm focus:border-blue-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700">
                {isAr ? "الرقم التسلسلي التالي" : "SKU Next Number"}
              </label>
              <input
                type="number"
                min={1}
                value={settings.skuNextNumber}
                onChange={(e) =>
                  update("skuNextNumber", Number(e.target.value) || 1)
                }
                className="w-full rounded-xs border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700">
                {isAr ? "طريقة حساب التكلفة" : "Cost Calculation Method"}
              </label>
              <select
                value={settings.costMethod}
                onChange={(e) =>
                  update(
                    "costMethod",
                    e.target.value as ProductsSettings["costMethod"]
                  )
                }
                className="w-full rounded-xs border border-slate-200 bg-white px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
              >
                <option value="WEIGHTED_AVERAGE">
                  {isAr ? "المتوسط المرجح" : "Weighted Average"}
                </option>
                <option value="FIFO">
                  {isAr ? "الوارد أولاً صادر أولاً (FIFO)" : "FIFO"}
                </option>
                <option value="LIFO">
                  {isAr ? "الوارد أخيراً صادر أولاً (LIFO)" : "LIFO"}
                </option>
              </select>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Product Tracking */}
      <section className="overflow-hidden rounded-xs border border-slate-200 bg-white shadow-2xs">
        <div className="flex items-center gap-2 border-b border-slate-100 bg-slate-50/70 px-5 py-3">
          <ScanSearch className="h-4 w-4 text-slate-700" />
          <h2 className="text-sm font-bold text-slate-900">
            {isAr ? "تتبع المنتجات" : "Product Tracking"}
          </h2>
        </div>
        <div className="space-y-4 p-5">
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <ToggleRow
              checked={settings.enableSerialNumbers}
              onChange={(v) => update("enableSerialNumbers", v)}
              label={
                isAr ? "تفعيل الأرقام التسلسلية" : "Enable Serial Numbers"
              }
              description={
                isAr
                  ? "تتبع كل قطعة برقم تسلسلي فريد."
                  : "Track individual product units by unique serial number."
              }
            />
            <ToggleRow
              checked={settings.enableBatchNumbers}
              onChange={(v) => update("enableBatchNumbers", v)}
              label={
                isAr ? "تفعيل أرقام التشغيلات" : "Enable Batch / Lot Numbers"
              }
              description={
                isAr
                  ? "تتبع المخزون حسب رقم التشغيلة أو الدفعة."
                  : "Track stock quantities by manufacturing batch or lot."
              }
            />
            <ToggleRow
              checked={settings.enableExpiryDate}
              onChange={(v) => update("enableExpiryDate", v)}
              label={
                isAr ? "تفعيل تاريخ الصلاحية" : "Enable Expiry Date Tracking"
              }
              description={
                isAr
                  ? "تتبع تواريخ الانتهاء وإرسال تنبيهات قبل الانتهاء."
                  : "Track expiration dates and warn before items expire."
              }
            />
            <ToggleRow
              checked={settings.enableLowStockAlert}
              onChange={(v) => update("enableLowStockAlert", v)}
              label={
                isAr ? "تنبيه انخفاض المخزون" : "Enable Low Stock Alerts"
              }
              description={
                isAr
                  ? "إظهار تنبيه عند وصول الكمية إلى الحد الأدنى."
                  : "Highlight items when stock drops to the low stock threshold."
              }
            />
          </div>

          {settings.enableExpiryDate && (
            <div className="max-w-xs border-t border-slate-100 pt-4">
              <label className="mb-1.5 block text-xs font-medium text-slate-700">
                {isAr
                  ? "التنبيه قبل انتهاء الصلاحية (أيام)"
                  : "Expiry Alert (days before)"}
              </label>
              <input
                type="number"
                min={1}
                value={settings.expiryAlertDays}
                onChange={(e) =>
                  update("expiryAlertDays", Number(e.target.value) || 30)
                }
                className="w-full rounded-xs border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
              />
            </div>
          )}
        </div>
      </section>

      {/* 3. Stocktaking */}
      <section className="overflow-hidden rounded-xs border border-slate-200 bg-white shadow-2xs">
        <div className="flex items-center gap-2 border-b border-slate-100 bg-slate-50/70 px-5 py-3">
          <ClipboardCheck className="h-4 w-4 text-slate-700" />
          <h2 className="text-sm font-bold text-slate-900">
            {isAr ? "الجرد المخزني (Stocktaking)" : "Stocktaking"}
          </h2>
        </div>
        <div className="space-y-4 p-5">
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <ToggleRow
              checked={settings.showSystemQtyInStocktaking}
              onChange={(v) => update("showSystemQtyInStocktaking", v)}
              label={
                isAr
                  ? "إظهار كمية النظام أثناء الجرد"
                  : "Show System Quantity During Stocktaking"
              }
              description={
                isAr
                  ? "عرض الرصيد الدفتري بجانب خانة الجرد الفعلي."
                  : "Display recorded system stock next to the counted quantity field."
              }
            />
            <ToggleRow
              checked={settings.allowModifyCountedQty}
              onChange={(v) => update("allowModifyCountedQty", v)}
              label={
                isAr
                  ? "السماح بتعديل كمية الجرد"
                  : "Allow Modifying Counted Quantities"
              }
              description={
                isAr
                  ? "إمكانية تعديل الكميات المعدودة قبل اعتماد التسوية."
                  : "Allow editing counted quantities before settling the stocktaking."
              }
            />
            <ToggleRow
              checked={settings.autoApproveStocktaking}
              onChange={(v) => update("autoApproveStocktaking", v)}
              label={
                isAr
                  ? "اعتماد تسويات الجرد تلقائياً"
                  : "Auto-approve Stocktaking Adjustments"
              }
              description={
                isAr
                  ? "تسوية المخزون مباشرة عند حفظ الجرد دون موافقة إضافية."
                  : "Automatically settle stock variances upon saving."
              }
            />
            <ToggleRow
              checked={settings.requireNotesOnVariance}
              onChange={(v) => update("requireNotesOnVariance", v)}
              label={
                isAr
                  ? "إلزامية الملاحظات عند وجود فروقات"
                  : "Require Notes on Variance"
              }
              description={
                isAr
                  ? "مطالبة المستخدم بذكر سبب الفرق عند عدم تطابق الجرد."
                  : "Require a reason when counted quantity differs from system stock."
              }
            />
          </div>

          <div className="max-w-xs border-t border-slate-100 pt-4">
            <label className="mb-1.5 block text-xs font-medium text-slate-700">
              {isAr ? "بادئة رقم الجرد" : "Stocktaking Number Prefix"}
            </label>
            <input
              type="text"
              value={settings.stocktakingPrefix}
              onChange={(e) => update("stocktakingPrefix", e.target.value)}
              className="w-full rounded-xs border border-slate-200 px-3 py-2 font-mono text-sm focus:border-blue-500 focus:outline-none"
            />
          </div>
        </div>
      </section>

      {/* 4. Stock Requisitions */}
      <section className="overflow-hidden rounded-xs border border-slate-200 bg-white shadow-2xs">
        <div className="flex items-center gap-2 border-b border-slate-100 bg-slate-50/70 px-5 py-3">
          <ArrowLeftRight className="h-4 w-4 text-slate-700" />
          <h2 className="text-sm font-bold text-slate-900">
            {isAr ? "طلبات الصرف المخزنية" : "Stock Requisitions"}
          </h2>
        </div>
        <div className="space-y-4 p-5">
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <ToggleRow
              checked={settings.requireApprovalOutbound}
              onChange={(v) => update("requireApprovalOutbound", v)}
              label={
                isAr
                  ? "طلب اعتماد لأذون الصرف"
                  : "Require Approval for Outbound Requisitions"
              }
            />
            <ToggleRow
              checked={settings.requireApprovalTransfer}
              onChange={(v) => update("requireApprovalTransfer", v)}
              label={
                isAr
                  ? "طلب اعتماد لتحويلات المخزون"
                  : "Require Approval for Transfer Requisitions"
              }
            />
            <ToggleRow
              checked={settings.allowManualItemsInRequisition}
              onChange={(v) => update("allowManualItemsInRequisition", v)}
              label={
                isAr
                  ? "السماح بأصناف يدوية في الطلب"
                  : "Allow Manual Items in Requisitions"
              }
            />
            <ToggleRow
              checked={settings.autoUpdateStockOnComplete}
              onChange={(v) => update("autoUpdateStockOnComplete", v)}
              label={
                isAr
                  ? "تحديث المخزون تلقائياً عند الإكمال"
                  : "Auto-update Stock on Completion"
              }
            />
          </div>

          <div className="grid grid-cols-1 gap-4 border-t border-slate-100 pt-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700">
                {isAr ? "بادئة رقم الطلب" : "Requisition Number Prefix"}
              </label>
              <input
                type="text"
                value={settings.requisitionPrefix}
                onChange={(e) => update("requisitionPrefix", e.target.value)}
                className="w-full rounded-xs border border-slate-200 px-3 py-2 font-mono text-sm focus:border-blue-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700">
                {isAr ? "مصدر الطلب الافتراضي" : "Default Requisition Source"}
              </label>
              <select
                value={settings.defaultRequisitionSource}
                onChange={(e) =>
                  update("defaultRequisitionSource", e.target.value)
                }
                className="w-full rounded-xs border border-slate-200 bg-white px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
              >
                <option value="MANUAL">{isAr ? "يدوي" : "Manual"}</option>
                <option value="PURCHASE_ORDER">
                  {isAr ? "أمر شراء" : "Purchase Order"}
                </option>
                <option value="SALES_INVOICE">
                  {isAr ? "فاتورة مبيعات" : "Sales Invoice"}
                </option>
                <option value="STOCK_TRANSFER">
                  {isAr ? "تحويل مخزني" : "Stock Transfer"}
                </option>
                <option value="ADJUSTMENT">
                  {isAr ? "تسوية مخزون" : "Adjustment"}
                </option>
                <option value="RETURN">{isAr ? "مرتجع" : "Return"}</option>
              </select>
            </div>
          </div>
        </div>
      </section>

      {/* 5. Default System Values */}
      <section className="overflow-hidden rounded-xs border border-slate-200 bg-white shadow-2xs">
        <div className="flex items-center gap-2 border-b border-slate-100 bg-slate-50/70 px-5 py-3">
          <Database className="h-4 w-4 text-slate-700" />
          <h2 className="text-sm font-bold text-slate-900">
            {isAr ? "القيم الافتراضية للنظام" : "Default System Values"}
          </h2>
        </div>
        <div className="grid grid-cols-1 gap-4 p-5 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700">
              {isAr ? "نوع المنتج الافتراضي" : "Default Product Type"}
            </label>
            <select
              value={settings.defaultProductType}
              onChange={(e) =>
                update(
                  "defaultProductType",
                  e.target.value as ProductsSettings["defaultProductType"]
                )
              }
              className="w-full rounded-xs border border-slate-200 bg-white px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
            >
              <option value="PRODUCT">{isAr ? "منتج" : "Product"}</option>
              <option value="SERVICE">{isAr ? "خدمة" : "Service"}</option>
            </select>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700">
              {isAr ? "الوحدة الافتراضية" : "Default Unit"}
            </label>
            <select
              value={settings.defaultUnit}
              onChange={(e) => update("defaultUnit", e.target.value)}
              className="w-full rounded-xs border border-slate-200 bg-white px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
            >
              {UNIT_OPTIONS.map((u) => (
                <option key={u} value={u}>
                  {u}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700">
              {isAr ? "المستودع الافتراضي" : "Default Warehouse"}
            </label>
            <select
              value={settings.defaultWarehouse}
              onChange={(e) => update("defaultWarehouse", e.target.value)}
              className="w-full rounded-xs border border-slate-200 bg-white px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
            >
              {warehouses.length > 0 ? (
                warehouses.map((w) => (
                  <option key={w.id} value={w.name}>
                    {isAr && w.nameAr ? w.nameAr : w.name}
                  </option>
                ))
              ) : (
                <option value="Primary Warehouse">Primary Warehouse</option>
              )}
            </select>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700">
              {isAr ? "نسبة الضريبة الافتراضية (%)" : "Default Tax Rate (%)"}
            </label>
            <input
              type="number"
              min={0}
              max={100}
              step="0.01"
              value={settings.defaultTaxRate}
              onChange={(e) =>
                update("defaultTaxRate", Number(e.target.value) || 0)
              }
              className="w-full rounded-xs border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700">
              {isAr
                ? "حد تنبيه انخفاض المخزون الافتراضي"
                : "Default Low Stock Threshold"}
            </label>
            <input
              type="number"
              min={0}
              value={settings.defaultLowStockThreshold}
              onChange={(e) =>
                update("defaultLowStockThreshold", Number(e.target.value) || 0)
              }
              className="w-full rounded-xs border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700">
              {isAr ? "هامش الربح الافتراضي (%)" : "Default Profit Margin (%)"}
            </label>
            <input
              type="number"
              min={0}
              step="0.01"
              value={settings.defaultProfitMargin}
              onChange={(e) =>
                update("defaultProfitMargin", Number(e.target.value) || 0)
              }
              className="w-full rounded-xs border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
            />
          </div>
        </div>
      </section>
    </form>
  );
}
