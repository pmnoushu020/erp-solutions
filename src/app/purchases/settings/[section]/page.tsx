"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, Save, Loader2, CheckCircle2, Plus, Trash2 } from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";
import { useWorkspace } from "@/components/WorkspaceProvider";
import { AmountInput } from "@/components/AmountInput";

const META: Record<string, { title: string; titleAr: string; desc: string; descAr: string }> = {
  invoicing: {
    title: "Invoicing Settings",
    titleAr: "إعدادات الفوترة",
    desc: "Manage the invoice creation form, numbering (including Purchase Refunds), pricing, payments, and stock behavior.",
    descAr: "إدارة نموذج الفاتورة، والترقيم (بما في ذلك مرتجعات المشتريات)، والتسعير، والمدفوعات، والمخزون.",
  },
  layouts: {
    title: "Purchase Invoice Layouts",
    titleAr: "تصاميم فواتير المشتريات",
    desc: "Manage and customize printable layouts for different purchase documents.",
    descAr: "إدارة وتخصيص تصاميم الطباعة لمستندات المشتريات المختلفة.",
  },
  "supplier-related-forms": {
    title: "Supplier Related Forms",
    titleAr: "النماذج المرتبطة بالمورد",
    desc: "Manage custom forms displayed on supplier profile pages.",
    descAr: "إدارة النماذج المخصصة المعروضة في صفحة المورد.",
  },
  "purchase-cycle": {
    title: "Purchase Cycle",
    titleAr: "دورة المشتريات",
    desc: "Configure how purchase cycle documents are created, managed, and converted into invoices.",
    descAr: "ضبط كيفية إنشاء وإدارة وتحويل مستندات دورة المشتريات إلى فواتير.",
  },
  "printable-templates": {
    title: "Printable Templates",
    titleAr: "قوالب الطباعة",
    desc: "Manage and customize printable layouts for different purchase cycle documents.",
    descAr: "إدارة وتخصيص قوالب الطباعة لمستندات دورة المشتريات المختلفة.",
  },
};

interface RelatedFormItem {
  id: string;
  name: string;
  nameAr: string;
  description: string;
  isActive: boolean;
}

export default function PurchaseSettingsSectionPage() {
  const { locale, t } = useLanguage();
  const { arabicEnabled } = useWorkspace();
  const isAr = locale === "ar";
  const params = useParams<{ section: string }>();
  const section = params?.section ?? "";
  const meta = META[section];

  const [data, setData] = useState<Record<string, unknown>>({});
  const [listData, setListData] = useState<RelatedFormItem[]>([]);
  const [warehouses, setWarehouses] = useState<Array<{ id: string; name: string; nameAr: string | null }>>([]);
  const [newFormName, setNewFormName] = useState("");
  const [newFormDesc, setNewFormDesc] = useState("");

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
      const res = await fetch(`/api/purchases/settings/${section}`, { cache: "no-store" });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Failed to load settings.");
        return;
      }
      if (section === "supplier-related-forms") {
        setListData(Array.isArray(json.data) ? json.data : []);
      } else {
        setData(json.data && typeof json.data === "object" ? json.data : {});
      }
      if (Array.isArray(json.warehouses)) setWarehouses(json.warehouses);
    } catch {
      setError("Network error while loading settings.");
    } finally {
      setLoading(false);
    }
  }, [section, meta]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const savePayload = async (payload: unknown) => {
    setSaving(true);
    setError(null);
    try {
      const res = await fetch(`/api/purchases/settings/${section}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ data: payload }),
      });
      if (!res.ok) {
        const json = await res.json();
        setError(json.error || "Failed to save settings.");
        return;
      }
      setNotice(isAr ? "تم حفظ الإعدادات بنجاح." : "Settings saved successfully.");
      setTimeout(() => setNotice(null), 3000);
    } finally {
      setSaving(false);
    }
  };

  const setField = (key: string, value: unknown) =>
    setData((prev) => ({ ...prev, [key]: value }));

  return (
    <div className="space-y-5 pb-10">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link
            href="/purchases/settings"
            className="mb-1.5 inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 hover:underline"
          >
            <ArrowLeft className="h-3.5 w-3.5 rtl:rotate-180" />
            <span>{isAr ? "العودة إلى إعدادات المشتريات" : "Back to Purchase Settings"}</span>
          </Link>
          <h1 className="text-xl font-bold text-slate-900">
            {meta ? (isAr ? meta.titleAr : meta.title) : "Purchase Settings"}
          </h1>
          {meta && <p className="mt-1 text-sm text-slate-600">{isAr ? meta.descAr : meta.desc}</p>}
        </div>

        {meta && section !== "supplier-related-forms" && (
          <button
            type="button"
            disabled={saving || loading}
            onClick={() => void savePayload(data)}
            className="inline-flex items-center gap-1.5 rounded-xs bg-[#5cb071] px-5 py-2 text-sm font-semibold text-white hover:bg-[#4ea063] disabled:opacity-60"
          >
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            <span>{saving ? t.common.saving : t.common.save}</span>
          </button>
        )}
      </div>

      {error && <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</div>}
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
      ) : section === "invoicing" ? (
        <div className="space-y-4">
          <div className="rounded-xs border border-slate-200 bg-white p-5 shadow-2xs">
            <h2 className="mb-4 text-sm font-bold text-slate-900">
              {isAr ? "بادئات الترقيم والأرقام التسلسلية" : "Numbering Prefixes & Next Numbers"}
            </h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">{isAr ? "بادئة فاتورة المشتريات" : "Invoice Prefix"}</label>
                <input type="text" value={String(data.invoicePrefix ?? "PI-")} onChange={(e) => setField("invoicePrefix", e.target.value)} className="w-full rounded-xs border border-slate-200 px-3 py-2 font-mono text-sm" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">{isAr ? "الرقم التالي للفاتورة" : "Invoice Next #"}</label>
                <input type="number" min={1} value={Number(data.invoiceNextNumber ?? 1)} onChange={(e) => setField("invoiceNextNumber", Number(e.target.value) || 1)} className="w-full rounded-xs border border-slate-200 px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">{isAr ? "بادئة مرتجع المشتريات" : "Purchase Refund Prefix"}</label>
                <input type="text" value={String(data.refundPrefix ?? "PR-")} onChange={(e) => setField("refundPrefix", e.target.value)} className="w-full rounded-xs border border-slate-200 px-3 py-2 font-mono text-sm" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">{isAr ? "الرقم التالي للمرتجع" : "Purchase Refund Next #"}</label>
                <input type="number" min={1} value={Number(data.refundNextNumber ?? 1)} onChange={(e) => setField("refundNextNumber", Number(e.target.value) || 1)} className="w-full rounded-xs border border-slate-200 px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">{isAr ? "بادئة الإشعار المدين" : "Debit Note Prefix"}</label>
                <input type="text" value={String(data.debitNotePrefix ?? "DN-")} onChange={(e) => setField("debitNotePrefix", e.target.value)} className="w-full rounded-xs border border-slate-200 px-3 py-2 font-mono text-sm" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">{isAr ? "الرقم التالي للإشعار" : "Debit Note Next #"}</label>
                <input type="number" min={1} value={Number(data.debitNoteNextNumber ?? 1)} onChange={(e) => setField("debitNoteNextNumber", Number(e.target.value) || 1)} className="w-full rounded-xs border border-slate-200 px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">{isAr ? "بادئة سند الدفع" : "Payment Prefix"}</label>
                <input type="text" value={String(data.paymentPrefix ?? "SP-")} onChange={(e) => setField("paymentPrefix", e.target.value)} className="w-full rounded-xs border border-slate-200 px-3 py-2 font-mono text-sm" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">{isAr ? "الرقم التالي للسند" : "Payment Next #"}</label>
                <input type="number" min={1} value={Number(data.paymentNextNumber ?? 1)} onChange={(e) => setField("paymentNextNumber", Number(e.target.value) || 1)} className="w-full rounded-xs border border-slate-200 px-3 py-2 text-sm" />
              </div>
            </div>
          </div>

          <div className="rounded-xs border border-slate-200 bg-white p-5 shadow-2xs">
            <h2 className="mb-4 text-sm font-bold text-slate-900">
              {isAr ? "التسعير والمدفوعات وسلوك المخزون" : "Pricing, Payments & Stock Behavior"}
            </h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">{isAr ? "نسبة الضريبة الافتراضية %" : "Default Tax Rate (%)"}</label>
                <AmountInput value={Number(data.defaultTaxRate ?? 15)} onChange={(e) => setField("defaultTaxRate", Number(e.target.value) || 0)} className="w-full rounded-xs border border-slate-200 px-3 py-2 text-end text-sm" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">{isAr ? "شروط الدفع الافتراضية (أيام)" : "Default Payment Terms (days)"}</label>
                <input type="number" min={0} value={Number(data.defaultPaymentTerms ?? 30)} onChange={(e) => setField("defaultPaymentTerms", Number(e.target.value) || 0)} className="w-full rounded-xs border border-slate-200 px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">{isAr ? "المستودع الافتراضي" : "Default Warehouse"}</label>
                <select value={String(data.defaultWarehouse ?? "Primary Warehouse")} onChange={(e) => setField("defaultWarehouse", e.target.value)} className="w-full rounded-xs border border-slate-200 bg-white px-3 py-2 text-sm">
                  {warehouses.length > 0 ? warehouses.map((w) => <option key={w.id} value={w.name}>{isAr && w.nameAr ? w.nameAr : w.name}</option>) : <option value="Primary Warehouse">Primary Warehouse</option>}
                </select>
              </div>
            </div>
            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
              {([
                ["autoReceiveStock", isAr ? "إضافة المخزون تلقائياً عند استلام الفاتورة" : "Auto-receive stock on invoice"],
                ["allowPartialPayments", isAr ? "السماح بالدفعات الجزئية" : "Allow partial supplier payments"],
                ["allowManualRefundNumber", isAr ? "السماح بإدخال رقم مرتجع المشتريات يدوياً" : "Allow manual purchase refund number"],
                ["requireApprovalOnInvoice", isAr ? "طلب اعتماد لفواتير المشتريات" : "Require approval for purchase invoices"],
                ["requireApprovalOnDebitNote", isAr ? "طلب اعتماد للإشعارات المدينة" : "Require approval for debit notes"],
                ["showSupplierVatOnPrint", isAr ? "إظهار الرقم الضريبي للمورد في الطباعة" : "Show supplier VAT number on print"],
              ] as const).map(([key, label]) => (
                <label key={key} className="flex cursor-pointer items-center justify-between rounded-md border border-slate-100 bg-slate-50/60 px-4 py-3 text-sm font-medium text-slate-800">
                  <span>{label}</span>
                  <input type="checkbox" checked={Boolean(data[key])} onChange={(e) => setField(key, e.target.checked)} className="h-4 w-4 rounded border-slate-300 text-emerald-600" />
                </label>
              ))}
            </div>
          </div>
        </div>
      ) : section === "layouts" ? (
        <div className="rounded-xs border border-slate-200 bg-white p-5 shadow-2xs space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">{isAr ? "التصميم الافتراضي" : "Default Layout"}</label>
              <select value={String(data.defaultLayout ?? "CLASSIC")} onChange={(e) => setField("defaultLayout", e.target.value)} className="w-full rounded-xs border border-slate-200 bg-white px-3 py-2 text-sm">
                <option value="CLASSIC">Classic</option>
                <option value="MODERN">Modern</option>
                <option value="MINIMAL">Minimal</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">{isAr ? "العنوان (إنجليزي)" : "Header Title (EN)"}</label>
              <input type="text" value={String(data.headerTitle ?? "Purchase Invoice")} onChange={(e) => setField("headerTitle", e.target.value)} className="w-full rounded-xs border border-slate-200 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">{isAr ? "اللون المميز" : "Accent Color"}</label>
              <input type="color" value={String(data.accentColor ?? "#10b981")} onChange={(e) => setField("accentColor", e.target.value)} className="h-[38px] w-full rounded-xs border border-slate-200 bg-white p-1" />
            </div>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {([
              ["showLogo", isAr ? "إظهار الشعار" : "Show Logo"],
              ["showQrCode", isAr ? "إظهار رمز QR" : "Show QR Code"],
              ["showSupplierVat", isAr ? "إظهار الرقم الضريبي للمورد" : "Show Supplier VAT #"],
              ["showPaymentTerms", isAr ? "إظهار شروط الدفع" : "Show Payment Terms"],
            ] as const).map(([key, label]) => (
              <label key={key} className="flex cursor-pointer items-center justify-between rounded-md border border-slate-100 bg-slate-50/60 px-4 py-3 text-sm font-medium text-slate-800">
                <span>{label}</span>
                <input type="checkbox" checked={Boolean(data[key])} onChange={(e) => setField(key, e.target.checked)} className="h-4 w-4 rounded border-slate-300 text-emerald-600" />
              </label>
            ))}
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">{isAr ? "تذييل الصفحة" : "Footer Note"}</label>
            <input type="text" value={String(data.footerNote ?? "")} onChange={(e) => setField("footerNote", e.target.value)} className="w-full rounded-xs border border-slate-200 px-3 py-2 text-sm" />
          </div>
        </div>
      ) : section === "supplier-related-forms" ? (
        <div className="space-y-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!newFormName.trim()) return;
              const next: RelatedFormItem[] = [
                ...listData,
                { id: `srf-${Date.now()}`, name: newFormName.trim(), nameAr: "", description: newFormDesc.trim(), isActive: true },
              ];
              setListData(next);
              setNewFormName("");
              setNewFormDesc("");
              void savePayload(next);
            }}
            className="flex flex-wrap gap-2 rounded-xs border border-slate-200 bg-white p-4 shadow-2xs"
          >
            <input type="text" required value={newFormName} onChange={(e) => setNewFormName(e.target.value)} placeholder={isAr ? "اسم النموذج..." : "Form name..."} className="min-w-[180px] flex-1 rounded-xs border border-slate-200 px-3 py-2 text-sm" />
            <input type="text" value={newFormDesc} onChange={(e) => setNewFormDesc(e.target.value)} placeholder={isAr ? "وصف مختصر..." : "Short description..."} className="min-w-[200px] flex-1 rounded-xs border border-slate-200 px-3 py-2 text-sm" />
            <button type="submit" disabled={saving} className="inline-flex items-center gap-1.5 rounded-xs bg-[#5cb071] px-4 py-2 text-sm font-semibold text-white hover:bg-[#4ea063]">
              <Plus className="h-4 w-4" />
              <span>{isAr ? "إضافة نموذج" : "Add Form"}</span>
            </button>
          </form>
          <div className="divide-y divide-slate-100 rounded-xs border border-slate-200 bg-white shadow-2xs">
            {listData.map((item) => (
              <div key={item.id} className="flex items-center justify-between gap-3 px-5 py-3.5">
                <div>
                  <p className="text-sm font-bold text-slate-900">{isAr && item.nameAr ? item.nameAr : item.name}</p>
                  {item.description && <p className="text-xs text-slate-500">{item.description}</p>}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const next = listData.filter((x) => x.id !== item.id);
                    setListData(next);
                    void savePayload(next);
                  }}
                  className="rounded-lg border border-rose-200 bg-rose-50 p-1.5 text-rose-600 hover:bg-rose-100"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      ) : section === "purchase-cycle" ? (
        <div className="rounded-xs border border-slate-200 bg-white p-5 shadow-2xs space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {([
              ["enablePurchaseOrders", isAr ? "تفعيل أوامر الشراء (PO)" : "Enable Purchase Orders (PO)"],
              ["enableRfqs", isAr ? "تفعيل طلبات عروض الأسعار (RFQ)" : "Enable RFQs"],
              ["enablePurchaseRequests", isAr ? "تفعيل طلبات الشراء الداخلية" : "Enable Purchase Requests"],
              ["autoConvertPoToInvoice", isAr ? "تحويل أمر الشراء تلقائياً إلى فاتورة" : "Auto-convert PO to Purchase Invoice"],
              ["requireApprovalBeforePo", isAr ? "طلب اعتماد قبل إصدار أمر الشراء" : "Require approval before issuing PO"],
            ] as const).map(([key, label]) => (
              <label key={key} className="flex cursor-pointer items-center justify-between rounded-md border border-slate-100 bg-slate-50/60 px-4 py-3 text-sm font-medium text-slate-800">
                <span>{label}</span>
                <input type="checkbox" checked={Boolean(data[key])} onChange={(e) => setField(key, e.target.checked)} className="h-4 w-4 rounded border-slate-300 text-emerald-600" />
              </label>
            ))}
          </div>
          <div className="grid grid-cols-1 gap-4 border-t border-slate-100 pt-4 sm:grid-cols-4">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">{isAr ? "بادئة PO" : "PO Prefix"}</label>
              <input type="text" value={String(data.poPrefix ?? "PO-")} onChange={(e) => setField("poPrefix", e.target.value)} className="w-full rounded-xs border border-slate-200 px-3 py-2 font-mono text-sm" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">{isAr ? "بادئة RFQ" : "RFQ Prefix"}</label>
              <input type="text" value={String(data.rfqPrefix ?? "RFQ-")} onChange={(e) => setField("rfqPrefix", e.target.value)} className="w-full rounded-xs border border-slate-200 px-3 py-2 font-mono text-sm" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">{isAr ? "بادئة طلب الشراء" : "PR Prefix"}</label>
              <input type="text" value={String(data.prPrefix ?? "PRQ-")} onChange={(e) => setField("prPrefix", e.target.value)} className="w-full rounded-xs border border-slate-200 px-3 py-2 font-mono text-sm" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">{isAr ? "مدة الصلاحية (أيام)" : "Validity (days)"}</label>
              <input type="number" min={1} value={Number(data.defaultValidityDays ?? 14)} onChange={(e) => setField("defaultValidityDays", Number(e.target.value) || 14)} className="w-full rounded-xs border border-slate-200 px-3 py-2 text-sm" />
            </div>
          </div>
        </div>
      ) : section === "printable-templates" ? (
        <div className="space-y-4">
          {([
            ["purchaseInvoice", isAr ? "قالب فاتورة المشتريات" : "Purchase Invoice Template"],
            ["purchaseRefund", isAr ? "قالب مرتجع المشتريات" : "Purchase Refund Template"],
            ["debitNote", isAr ? "قالب الإشعار المدين" : "Debit Note Template"],
          ] as const).map(([key, heading]) => {
            const tpl = (data[key] ?? {}) as Record<string, unknown>;
            const updateTpl = (field: string, value: unknown) =>
              setData((prev) => ({
                ...prev,
                [key]: { ...((prev[key] ?? {}) as Record<string, unknown>), [field]: value },
              }));
            return (
              <div key={key} className="rounded-xs border border-slate-200 bg-white p-5 shadow-2xs space-y-3">
                <h3 className="text-sm font-bold text-slate-900">{heading}</h3>
                <div className={`grid grid-cols-1 gap-3 ${arabicEnabled ? "sm:grid-cols-3" : "sm:grid-cols-2"}`}>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700">
                      {arabicEnabled ? (isAr ? "العنوان (إنجليزي)" : "Title (EN)") : "Document Title"}
                    </label>
                    <input type="text" value={String(tpl.title ?? "")} onChange={(e) => updateTpl("title", e.target.value)} className="w-full rounded-xs border border-slate-200 px-3 py-2 text-sm" />
                  </div>
                  {arabicEnabled && (
                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-700">{isAr ? "العنوان (عربي)" : "Title (AR)"}</label>
                      <input type="text" dir="rtl" value={String(tpl.titleAr ?? "")} onChange={(e) => updateTpl("titleAr", e.target.value)} className="w-full rounded-xs border border-slate-200 px-3 py-2 text-sm" />
                    </div>
                  )}
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700">{isAr ? "حجم الورق" : "Paper Size"}</label>
                    <select value={String(tpl.paperSize ?? "A4")} onChange={(e) => updateTpl("paperSize", e.target.value)} className="w-full rounded-xs border border-slate-200 bg-white px-3 py-2 text-sm">
                      <option value="A4">A4</option>
                      <option value="A5">A5</option>
                      <option value="THERMAL_80">Thermal 80mm</option>
                    </select>
                  </div>
                </div>
                <div className="flex flex-wrap gap-5 text-sm text-slate-700">
                  <label className="inline-flex cursor-pointer items-center gap-2">
                    <input type="checkbox" checked={Boolean(tpl.showLogo)} onChange={(e) => updateTpl("showLogo", e.target.checked)} className="h-4 w-4 rounded border-slate-300 text-emerald-600" />
                    <span>{isAr ? "إظهار الشعار" : "Show Logo"}</span>
                  </label>
                  <label className="inline-flex cursor-pointer items-center gap-2">
                    <input type="checkbox" checked={Boolean(tpl.showSignatures)} onChange={(e) => updateTpl("showSignatures", e.target.checked)} className="h-4 w-4 rounded border-slate-300 text-emerald-600" />
                    <span>{isAr ? "خانة التوقيعات" : "Show Signatures"}</span>
                  </label>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">{isAr ? "تذييل الصفحة" : "Footer Note"}</label>
                  <input type="text" value={String(tpl.footerNote ?? "")} onChange={(e) => updateTpl("footerNote", e.target.value)} className="w-full rounded-xs border border-slate-200 px-3 py-2 text-sm" />
                </div>
              </div>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
