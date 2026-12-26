"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Save,
  Loader2,
  CheckCircle2,
  RotateCcw,
  Printer,
  QrCode,
  Building2,
  Settings,
} from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";
import { useWorkspace } from "@/components/WorkspaceProvider";
import {
  getPrintableTemplateDefinition,
  isPrintableTemplateKey,
  mergeTemplateConfig,
  type PrintableTemplateConfig,
  type PrintableTemplateKey,
} from "@/lib/printable-templates";

interface PreviewSectionProps {
  templateKey: PrintableTemplateKey;
  config: PrintableTemplateConfig;
  currency: string;
  isAr: boolean;
}

function SampleDocumentBody({
  templateKey,
  config,
  currency,
  isAr,
}: PreviewSectionProps) {
  const accent = config.accentColor || "#059669";

  if (templateKey === "product-label") {
    return (
      <div className="mx-auto max-w-xs rounded-md border-2 border-dashed border-slate-300 bg-white p-4 text-center">
        <p className="text-xs font-bold text-slate-900">
          {isAr ? "طابعة باركود حرارية XPrinter" : "Thermal Barcode Printer XP-365B"}
        </p>
        <p className="mt-0.5 text-[11px] text-slate-500">SKU: PRD-00412</p>
        <div className="my-2.5 flex items-center justify-center gap-0.5">
          {[3, 1, 2, 1, 3, 2, 1, 1, 2, 3, 1, 2, 1, 3, 2, 1, 2, 1, 3].map(
            (w, idx) => (
              <span
                key={idx}
                className="inline-block h-10 bg-slate-900"
                style={{ width: `${w * 1.5}px` }}
              />
            )
          )}
        </div>
        <p className="font-mono text-[10px] tracking-[0.25em] text-slate-700">
          6281004120094
        </p>
        {config.showLineDetails && (
          <p className="mt-2 text-sm font-extrabold" style={{ color: accent }}>
            345.00 {currency}
          </p>
        )}
      </div>
    );
  }

  if (templateKey === "journals") {
    const rows = [
      { code: "1101", acct: isAr ? "الخزينة الرئيسية" : "Main Treasury", dr: "5,750.00", cr: "0.00" },
      { code: "4101", acct: isAr ? "إيرادات المبيعات" : "Sales Revenue", dr: "0.00", cr: "5,000.00" },
      { code: "2201", acct: isAr ? "ضريبة القيمة المضافة" : "Output VAT (15%)", dr: "0.00", cr: "750.00" },
    ];
    return (
      <div className="space-y-3">
        <div className="grid grid-cols-2 gap-2 rounded-xs bg-slate-50 p-2.5 text-xs">
          <div>
            <span className="text-slate-500">{isAr ? "رقم القيد:" : "Journal #:"}</span>{" "}
            <span className="font-mono font-semibold">JRN-2026-0118</span>
          </div>
          <div>
            <span className="text-slate-500">{isAr ? "المرجع:" : "Reference:"}</span>{" "}
            <span className="font-semibold">INV-2026-0042</span>
          </div>
        </div>
        {config.showLineDetails && (
          <table className="w-full border-collapse text-xs">
            <thead>
              <tr className="border-b-2 text-slate-700" style={{ borderColor: accent }}>
                <th className="py-1.5 text-start">{isAr ? "الحساب" : "Account"}</th>
                <th className="py-1.5 text-end">{isAr ? "مدين" : "Debit"}</th>
                <th className="py-1.5 text-end">{isAr ? "دائن" : "Credit"}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((r) => (
                <tr key={r.code}>
                  <td className="py-1.5">
                    <span className="font-mono text-slate-500">{r.code}</span> · {r.acct}
                  </td>
                  <td className="py-1.5 text-end font-mono">{r.dr}</td>
                  <td className="py-1.5 text-end font-mono">{r.cr}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="border-t border-slate-300 font-bold">
                <td className="py-1.5">{isAr ? "الإجمالي" : "Total"}</td>
                <td className="py-1.5 text-end font-mono">5,750.00 {currency}</td>
                <td className="py-1.5 text-end font-mono">5,750.00 {currency}</td>
              </tr>
            </tfoot>
          </table>
        )}
      </div>
    );
  }

  if (templateKey === "stocktakings" || templateKey === "requisitions") {
    const isStock = templateKey === "stocktakings";
    return (
      <div className="space-y-3">
        <div className="grid grid-cols-2 gap-2 rounded-xs bg-slate-50 p-2.5 text-xs">
          <div>
            <span className="text-slate-500">{isAr ? "الرقم:" : "Doc #:"}</span>{" "}
            <span className="font-mono font-semibold">
              {isStock ? "STK-2026-0014" : "REQ-2026-0089"}
            </span>
          </div>
          <div>
            <span className="text-slate-500">{isAr ? "المستودع:" : "Warehouse:"}</span>{" "}
            <span className="font-semibold">
              {isAr ? "المستودع الرئيسي" : "Primary Warehouse"}
            </span>
          </div>
        </div>
        {config.showLineDetails && (
          <table className="w-full border-collapse text-xs">
            <thead>
              <tr className="border-b-2 text-slate-700" style={{ borderColor: accent }}>
                <th className="py-1.5 text-start">{isAr ? "الصنف" : "Item"}</th>
                <th className="py-1.5 text-end">
                  {isStock ? (isAr ? "بالنظام" : "System") : isAr ? "الكمية" : "Qty"}
                </th>
                <th className="py-1.5 text-end">
                  {isStock ? (isAr ? "الفعلي" : "Counted") : isAr ? "الوحدة" : "Unit"}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              <tr>
                <td className="py-1.5">{isAr ? "جهاز نقاط بيع" : "POS Terminal Pro"}</td>
                <td className="py-1.5 text-end font-mono">24</td>
                <td className="py-1.5 text-end font-mono">{isStock ? "24" : "PCS"}</td>
              </tr>
              <tr>
                <td className="py-1.5">{isAr ? "ورق حراري 80مم" : "Thermal Roll 80mm"}</td>
                <td className="py-1.5 text-end font-mono">150</td>
                <td className="py-1.5 text-end font-mono">{isStock ? "148" : "BOX"}</td>
              </tr>
            </tbody>
          </table>
        )}
      </div>
    );
  }

  if (templateKey === "clients") {
    return (
      <div className="space-y-3 text-xs">
        <div className="grid grid-cols-2 gap-3 rounded-xs border border-slate-200 p-3">
          <div>
            <p className="text-[11px] text-slate-500">{isAr ? "العميل" : "Client"}</p>
            <p className="font-bold text-slate-900">
              {isAr ? "شركة النور للتجارة" : "Al-Noor Trading Co."}
            </p>
            <p className="text-slate-600">CLI-000108 · VAT: 300123456700003</p>
          </div>
          <div className="text-end">
            <p className="text-[11px] text-slate-500">{isAr ? "الرصيد المستحق" : "Current Balance"}</p>
            <p className="text-base font-extrabold" style={{ color: accent }}>
              14,250.00 {currency}
            </p>
          </div>
        </div>
        {config.showLineDetails && (
          <table className="w-full border-collapse text-xs">
            <thead>
              <tr className="border-b-2 text-slate-700" style={{ borderColor: accent }}>
                <th className="py-1.5 text-start">{isAr ? "المستند" : "Document"}</th>
                <th className="py-1.5 text-end">{isAr ? "مدين" : "Debit"}</th>
                <th className="py-1.5 text-end">{isAr ? "دائن" : "Credit"}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              <tr>
                <td className="py-1.5">INV-2026-0042</td>
                <td className="py-1.5 text-end font-mono">19,250.00</td>
                <td className="py-1.5 text-end font-mono">0.00</td>
              </tr>
              <tr>
                <td className="py-1.5">PAY-2026-0019</td>
                <td className="py-1.5 text-end font-mono">0.00</td>
                <td className="py-1.5 text-end font-mono">5,000.00</td>
              </tr>
            </tbody>
          </table>
        )}
      </div>
    );
  }

  const partyLabel =
    templateKey === "purchase-invoices" ||
    templateKey === "supplier-payments" ||
    templateKey === "expenses"
      ? isAr
        ? "المورد / المستفيد"
        : "Supplier / Payee"
      : isAr
        ? "العميل / الطرف"
        : "Client / Party";

  const docNumMap: Record<string, string> = {
    "invoices-estimates": "INV-2026-0042",
    "purchase-invoices": "PI-2026-0031",
    expenses: "EXP-2026-0094",
    incomes: "INC-2026-0052",
    "client-payments": "CP-2026-0077",
    "supplier-payments": "SP-2026-0038",
  };

  const isVoucher =
    templateKey === "expenses" ||
    templateKey === "incomes" ||
    templateKey === "client-payments" ||
    templateKey === "supplier-payments";

  return (
    <div className="space-y-3 text-xs">
      <div className="grid grid-cols-2 gap-2 rounded-xs bg-slate-50 p-2.5">
        <div>
          <p className="text-[11px] text-slate-500">{isAr ? "رقم المستند" : "Document #"}</p>
          <p className="font-mono font-bold text-slate-900">
            {docNumMap[templateKey] ?? "DOC-2026-0001"}
          </p>
        </div>
        <div className="text-end">
          <p className="text-[11px] text-slate-500">{partyLabel}</p>
          <p className="font-semibold text-slate-900">
            {isAr ? "مؤسسة الأفق التجارية" : "Al-Ufuq Commercial Est."}
          </p>
        </div>
      </div>

      {config.showLineDetails &&
        (isVoucher ? (
          <div className="rounded-xs border border-slate-200 p-3 space-y-1.5">
            <div className="flex justify-between">
              <span className="text-slate-500">{isAr ? "الحساب / الخزينة" : "Account / Treasury"}</span>
              <span className="font-semibold">{isAr ? "الخزينة الرئيسية" : "Main Treasury"}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">{isAr ? "طريقة الدفع" : "Payment Method"}</span>
              <span className="font-semibold">{isAr ? "تحويل بنكي" : "Bank Transfer"}</span>
            </div>
            <div className="flex justify-between border-t border-slate-100 pt-1.5 font-bold text-sm">
              <span>{isAr ? "المبلغ الإجمالي" : "Total Amount"}</span>
              <span style={{ color: accent }}>2,875.00 {currency}</span>
            </div>
          </div>
        ) : (
          <>
            <table className="w-full border-collapse">
              <thead>
                <tr className="border-b-2 text-slate-700" style={{ borderColor: accent }}>
                  <th className="py-1.5 text-start">{isAr ? "البند" : "Item"}</th>
                  <th className="py-1.5 text-end">{isAr ? "الكمية" : "Qty"}</th>
                  <th className="py-1.5 text-end">{isAr ? "الإجمالي" : "Total"}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                <tr>
                  <td className="py-1.5">
                    {isAr ? "توريد وتركيب أجهزة" : "Hardware Supply & Setup"}
                  </td>
                  <td className="py-1.5 text-end font-mono">2</td>
                  <td className="py-1.5 text-end font-mono">4,000.00</td>
                </tr>
                <tr>
                  <td className="py-1.5">
                    {isAr ? "اشتراك الصيانة السنوي" : "Annual Support Plan"}
                  </td>
                  <td className="py-1.5 text-end font-mono">1</td>
                  <td className="py-1.5 text-end font-mono">1,500.00</td>
                </tr>
              </tbody>
            </table>
            <div className="ms-auto w-56 space-y-1 border-t border-slate-200 pt-2">
              <div className="flex justify-between text-slate-600">
                <span>{isAr ? "قبل الضريبة" : "Subtotal"}</span>
                <span className="font-mono">5,500.00 {currency}</span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>{isAr ? "ضريبة 15%" : "VAT (15%)"}</span>
                <span className="font-mono">825.00 {currency}</span>
              </div>
              <div className="flex justify-between border-t border-slate-200 pt-1 text-sm font-bold">
                <span>{isAr ? "الإجمالي" : "Grand Total"}</span>
                <span style={{ color: accent }}>6,325.00 {currency}</span>
              </div>
            </div>
          </>
        ))}
    </div>
  );
}

export function PrintableTemplateEditor({
  templateKey,
  backHref,
}: {
  templateKey: string;
  backHref: string;
}) {
  const { locale, t } = useLanguage();
  const { workspace, arabicEnabled } = useWorkspace();
  const isAr = locale === "ar";
  const currency = workspace.defaultCurrency || "SAR";

  const isValid = isPrintableTemplateKey(templateKey);
  const definition = isValid ? getPrintableTemplateDefinition(templateKey) : null;

  const [config, setConfig] = useState<PrintableTemplateConfig | null>(
    isValid ? mergeTemplateConfig(templateKey) : null
  );
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadTemplate = useCallback(async () => {
    if (!isValid) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/finance/printable-templates/${templateKey}`, {
        cache: "no-store",
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Failed to load template.");
        return;
      }
      setConfig(mergeTemplateConfig(templateKey, json.config));
    } catch {
      setError("Network error while loading printable template.");
    } finally {
      setLoading(false);
    }
  }, [isValid, templateKey]);

  useEffect(() => {
    void loadTemplate();
  }, [loadTemplate]);

  const handleSave = async (reset = false) => {
    if (!isValid || !config) return;
    setSaving(true);
    setError(null);
    try {
      const res = await fetch(`/api/finance/printable-templates/${templateKey}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(reset ? { reset: true } : { config }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Failed to save template.");
        return;
      }
      setConfig(mergeTemplateConfig(templateKey, json.config));
      setNotice(
        reset
          ? isAr
            ? "تمت استعادة الإعدادات الافتراضية."
            : "Template reset to defaults."
          : isAr
            ? "تم حفظ قالب الطباعة بنجاح."
            : "Printable template saved successfully."
      );
      setTimeout(() => setNotice(null), 3000);
    } catch {
      setError("Network error while saving printable template.");
    } finally {
      setSaving(false);
    }
  };

  if (!isValid || !definition) {
    return (
      <div className="rounded-md border border-slate-200 bg-white p-10 text-center shadow-2xs">
        <Settings className="mx-auto h-8 w-8 text-slate-400" />
        <p className="mt-3 text-sm text-slate-600">
          {isAr ? "قالب الطباعة غير موجود." : "Printable template not found."}
        </p>
        <Link
          href={backHref}
          className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-700 hover:underline"
        >
          <ArrowLeft className="h-4 w-4 rtl:rotate-180" />
          <span>{isAr ? "العودة" : "Go Back"}</span>
        </Link>
      </div>
    );
  }

  const updateField = <K extends keyof PrintableTemplateConfig>(
    key: K,
    value: PrintableTemplateConfig[K]
  ) => {
    setConfig((prev) => (prev ? { ...prev, [key]: value } : prev));
  };

  const paperWidthClass =
    config?.paperSize === "THERMAL_80"
      ? "max-w-[320px]"
      : config?.paperSize === "LABEL_50X30"
        ? "max-w-[340px]"
        : config?.paperSize === "A5"
          ? "max-w-md"
          : config?.orientation === "LANDSCAPE"
            ? "max-w-3xl"
            : "max-w-xl";

  const fontClass =
    config?.fontSize === "SMALL"
      ? "text-xs"
      : config?.fontSize === "LARGE"
        ? "text-base"
        : "text-sm";

  const orgName =
    isAr && workspace.nameAr ? workspace.nameAr : workspace.name;

  return (
    <div className="space-y-5 pb-10">
      {/* Header Bar */}
      <div className="no-print flex flex-wrap items-start justify-between gap-3">
        <div>
          <Link
            href={backHref}
            className="mb-1.5 inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 hover:underline"
          >
            <ArrowLeft className="h-3.5 w-3.5 rtl:rotate-180" />
            <span>
              {backHref === "/finance/settings"
                ? isAr
                  ? "العودة إلى إعدادات المالية"
                  : "Back to Finance Settings"
                : isAr
                  ? "العودة إلى قوالب الطباعة"
                  : "Back to Printable Templates"}
            </span>
          </Link>
          <h1 className="text-xl font-bold text-slate-900">
            {isAr ? definition.titleAr : definition.title}
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            {isAr ? definition.descAr : definition.desc}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={saving || loading}
            onClick={() => void handleSave(true)}
            className="inline-flex items-center gap-1.5 rounded-xs border border-slate-200 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
          >
            <RotateCcw className="h-4 w-4" />
            <span>{isAr ? "استعادة الافتراضي" : "Reset Default"}</span>
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-xs border border-slate-200 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
          >
            <Printer className="h-4 w-4" />
            <span>{isAr ? "تجربة الطباعة" : "Print Preview"}</span>
          </button>
          <button
            type="button"
            disabled={saving || loading}
            onClick={() => void handleSave(false)}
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
        <div className="no-print rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}
      {notice && (
        <div className="no-print inline-flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm font-medium text-emerald-800">
          <CheckCircle2 className="h-4 w-4" />
          <span>{notice}</span>
        </div>
      )}

      {loading || !config ? (
        <div className="flex items-center justify-center gap-2 rounded-xs border border-slate-200 bg-white p-12 text-sm text-slate-500">
          <Loader2 className="h-4 w-4 animate-spin" />
          <span>{t.common.loading}</span>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Left Configuration Column */}
          <div className="no-print space-y-4 lg:col-span-5">
            <div className="rounded-xs border border-slate-200 bg-white p-5 shadow-2xs space-y-4">
              <h2 className="text-sm font-bold text-slate-900">
                {isAr ? "التصميم وإعدادات الورق" : "Layout & Paper Setup"}
              </h2>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    {isAr ? "نمط التصميم" : "Template Layout"}
                  </label>
                  <select
                    value={config.layout}
                    onChange={(e) =>
                      updateField(
                        "layout",
                        e.target.value as PrintableTemplateConfig["layout"]
                      )
                    }
                    className="w-full rounded-xs border border-slate-200 bg-white px-3 py-2 text-sm"
                  >
                    <option value="CLASSIC">{isAr ? "كلاسيكي" : "Classic"}</option>
                    <option value="MODERN">{isAr ? "حديث" : "Modern"}</option>
                    <option value="MINIMAL">{isAr ? "بسيط" : "Minimal"}</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    {isAr ? "حجم الورق" : "Paper Size"}
                  </label>
                  <select
                    value={config.paperSize}
                    onChange={(e) =>
                      updateField(
                        "paperSize",
                        e.target.value as PrintableTemplateConfig["paperSize"]
                      )
                    }
                    className="w-full rounded-xs border border-slate-200 bg-white px-3 py-2 text-sm"
                  >
                    <option value="A4">A4</option>
                    <option value="A5">A5</option>
                    <option value="LETTER">Letter</option>
                    <option value="THERMAL_80">Thermal 80mm</option>
                    <option value="LABEL_50X30">Label 50×30mm</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    {isAr ? "الاتجاه" : "Orientation"}
                  </label>
                  <select
                    value={config.orientation}
                    onChange={(e) =>
                      updateField(
                        "orientation",
                        e.target.value as PrintableTemplateConfig["orientation"]
                      )
                    }
                    className="w-full rounded-xs border border-slate-200 bg-white px-3 py-2 text-sm"
                  >
                    <option value="PORTRAIT">{isAr ? "عمودي" : "Portrait"}</option>
                    <option value="LANDSCAPE">{isAr ? "أفقي" : "Landscape"}</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    {isAr ? "حجم الخط" : "Font Size"}
                  </label>
                  <select
                    value={config.fontSize}
                    onChange={(e) =>
                      updateField(
                        "fontSize",
                        e.target.value as PrintableTemplateConfig["fontSize"]
                      )
                    }
                    className="w-full rounded-xs border border-slate-200 bg-white px-3 py-2 text-sm"
                  >
                    <option value="SMALL">{isAr ? "صغير" : "Small"}</option>
                    <option value="MEDIUM">{isAr ? "متوسط" : "Medium"}</option>
                    <option value="LARGE">{isAr ? "كبير" : "Large"}</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    {isAr ? "اللون المميز" : "Accent Color"}
                  </label>
                  <input
                    type="color"
                    value={config.accentColor}
                    onChange={(e) => updateField("accentColor", e.target.value)}
                    className="h-[38px] w-full rounded-xs border border-slate-200 bg-white p-1"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700">
                      {isAr ? "الهوامش (مم)" : "Margins (mm)"}
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={40}
                      value={config.marginsMm}
                      onChange={(e) =>
                        updateField("marginsMm", Number(e.target.value) || 0)
                      }
                      className="w-full rounded-xs border border-slate-200 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700">
                      {isAr ? "النسخ" : "Copies"}
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={20}
                      value={config.copies}
                      onChange={(e) =>
                        updateField("copies", Math.max(1, Number(e.target.value) || 1))
                      }
                      className="w-full rounded-xs border border-slate-200 px-3 py-2 text-sm"
                    />
                  </div>
                </div>
              </div>
            </div>

            <div className="rounded-xs border border-slate-200 bg-white p-5 shadow-2xs space-y-3">
              <h2 className="text-sm font-bold text-slate-900">
                {isAr ? "العناوين والتذييل" : "Header & Footer Text"}
              </h2>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className={arabicEnabled ? "" : "sm:col-span-2"}>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    {arabicEnabled ? (isAr ? "العنوان (إنجليزي)" : "Header Title (EN)") : "Header Title"}
                  </label>
                  <input
                    type="text"
                    value={config.headerTitle}
                    onChange={(e) => updateField("headerTitle", e.target.value)}
                    className="w-full rounded-xs border border-slate-200 px-3 py-2 text-sm"
                  />
                </div>
                {arabicEnabled && (
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700">
                      {isAr ? "العنوان (عربي)" : "Header Title (AR)"}
                    </label>
                    <input
                      type="text"
                      dir="rtl"
                      value={config.headerTitleAr}
                      onChange={(e) => updateField("headerTitleAr", e.target.value)}
                      className="w-full rounded-xs border border-slate-200 px-3 py-2 text-sm"
                    />
                  </div>
                )}
                <div className={arabicEnabled ? "" : "sm:col-span-2"}>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    {arabicEnabled ? (isAr ? "العنوان الفرعي (EN)" : "Subtitle (EN)") : "Subtitle"}
                  </label>
                  <input
                    type="text"
                    value={config.subTitle}
                    onChange={(e) => updateField("subTitle", e.target.value)}
                    className="w-full rounded-xs border border-slate-200 px-3 py-2 text-sm"
                  />
                </div>
                {arabicEnabled && (
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700">
                      {isAr ? "العنوان الفرعي (AR)" : "Subtitle (AR)"}
                    </label>
                    <input
                      type="text"
                      dir="rtl"
                      value={config.subTitleAr}
                      onChange={(e) => updateField("subTitleAr", e.target.value)}
                      className="w-full rounded-xs border border-slate-200 px-3 py-2 text-sm"
                    />
                  </div>
                )}
                <div className={arabicEnabled ? "" : "sm:col-span-2"}>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    {arabicEnabled ? (isAr ? "تذييل الصفحة (EN)" : "Footer Note (EN)") : "Footer Note"}
                  </label>
                  <input
                    type="text"
                    value={config.footerNote}
                    onChange={(e) => updateField("footerNote", e.target.value)}
                    className="w-full rounded-xs border border-slate-200 px-3 py-2 text-sm"
                  />
                </div>
                {arabicEnabled && (
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700">
                      {isAr ? "تذييل الصفحة (AR)" : "Footer Note (AR)"}
                    </label>
                    <input
                      type="text"
                      dir="rtl"
                      value={config.footerNoteAr}
                      onChange={(e) => updateField("footerNoteAr", e.target.value)}
                      className="w-full rounded-xs border border-slate-200 px-3 py-2 text-sm"
                    />
                  </div>
                )}
              </div>
            </div>

            <div className="rounded-xs border border-slate-200 bg-white p-5 shadow-2xs space-y-3">
              <h2 className="text-sm font-bold text-slate-900">
                {isAr ? "العناصر الظاهرة في الطباعة" : "Print Display Options"}
              </h2>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {([
                  ["showLogo", isAr ? "إظهار شعار الشركة" : "Show Company Logo"],
                  ["showQrCode", isAr ? "إظهار رمز QR" : "Show QR Code"],
                  ["showVatNumber", isAr ? "إظهار الرقم الضريبي" : "Show VAT Number"],
                  ["showCrNumber", isAr ? "إظهار السجل التجاري" : "Show CR Number"],
                  ["showCompanyAddress", isAr ? "إظهار عنوان المنشأة" : "Show Company Address"],
                  ["showTimestamps", isAr ? "إظهار التاريخ والوقت" : "Show Date & Timestamp"],
                  ["showLineDetails", isAr ? "إظهار تفاصيل البنود" : "Show Line Details"],
                  ["showNotes", isAr ? "إظهار الملاحظات" : "Show Notes"],
                  ["showSignatures", isAr ? "إظهار خانة التوقيعات" : "Show Signatures"],
                ] as const).map(([key, label]) => (
                  <label
                    key={key}
                    className="flex cursor-pointer items-center justify-between rounded-md border border-slate-100 bg-slate-50/70 px-3.5 py-2.5 text-xs font-medium text-slate-800"
                  >
                    <span>{label}</span>
                    <input
                      type="checkbox"
                      checked={Boolean(config[key])}
                      onChange={(e) => updateField(key, e.target.checked)}
                      className="h-4 w-4 rounded border-slate-300 text-emerald-600"
                    />
                  </label>
                ))}
              </div>
            </div>
          </div>

          {/* Right Live Preview Column */}
          <div className="lg:col-span-7">
            <div className="rounded-xs border border-slate-200 bg-slate-100 p-4 sm:p-6">
              <div className="no-print mb-3 flex items-center justify-between text-xs text-slate-500">
                <span className="font-semibold uppercase tracking-wider">
                  {isAr ? "معاينة القالب المباشرة" : "Live Template Preview"}
                </span>
                <span>
                  {config.layout} · {config.paperSize} · {config.orientation}
                </span>
              </div>

              <div
                className={`mx-auto w-full rounded-sm border border-slate-200 bg-white shadow-md ${paperWidthClass} ${fontClass}`}
                style={{ padding: `${Math.max(12, config.marginsMm * 2)}px` }}
              >
                {/* Preview Header */}
                <div
                  className={`mb-5 flex flex-wrap items-start justify-between gap-4 pb-4 ${
                    config.layout === "MODERN"
                      ? "rounded-xs p-4 text-white"
                      : "border-b-2"
                  }`}
                  style={
                    config.layout === "MODERN"
                      ? { backgroundColor: config.accentColor }
                      : { borderColor: config.layout === "MINIMAL" ? "#e2e8f0" : config.accentColor }
                  }
                >
                  <div className="flex items-start gap-3">
                    {config.showLogo && (
                      <div
                        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-md ${
                          config.layout === "MODERN"
                            ? "bg-white/20 text-white"
                            : "text-white"
                        }`}
                        style={
                          config.layout === "MODERN"
                            ? undefined
                            : { backgroundColor: config.accentColor }
                        }
                      >
                        <Building2 className="h-5 w-5" />
                      </div>
                    )}
                    <div>
                      <p className="font-bold">{orgName}</p>
                      {config.showCompanyAddress && (
                        <p
                          className={`text-xs ${
                            config.layout === "MODERN" ? "text-white/85" : "text-slate-500"
                          }`}
                        >
                          {workspace.address || (isAr ? "الرياض، المملكة العربية السعودية" : "Riyadh, Saudi Arabia")}
                        </p>
                      )}
                      {(config.showVatNumber || config.showCrNumber) && (
                        <p
                          className={`text-[11px] ${
                            config.layout === "MODERN" ? "text-white/85" : "text-slate-500"
                          }`}
                        >
                          {config.showVatNumber && `VAT: ${workspace.vatNumber || "300000000000003"}`}
                          {config.showVatNumber && config.showCrNumber && " · "}
                          {config.showCrNumber && `CR: ${workspace.crNumber || "1010000000"}`}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="text-end">
                    <h3
                      className="text-base font-extrabold"
                      style={
                        config.layout === "MODERN"
                          ? undefined
                          : { color: config.accentColor }
                      }
                    >
                      {isAr ? config.headerTitleAr : config.headerTitle}
                    </h3>
                    <p
                      className={`text-xs ${
                        config.layout === "MODERN" ? "text-white/85" : "text-slate-500"
                      }`}
                    >
                      {isAr ? config.subTitleAr : config.subTitle}
                    </p>
                    {config.showTimestamps && (
                      <p
                        className={`mt-1 text-[11px] ${
                          config.layout === "MODERN" ? "text-white/80" : "text-slate-400"
                        }`}
                      >
                        2026-12-20 07:30
                      </p>
                    )}
                  </div>
                </div>

                {/* Preview Body */}
                <SampleDocumentBody
                  templateKey={templateKey}
                  config={config}
                  currency={currency}
                  isAr={isAr}
                />

                {/* Preview Notes / QR / Signatures */}
                {(config.showNotes || config.showQrCode || config.showSignatures) && (
                  <div className="mt-5 flex flex-wrap items-end justify-between gap-4 border-t border-slate-200 pt-4">
                    <div className="space-y-3 flex-1 min-w-[180px]">
                      {config.showNotes && (
                        <p className="text-xs text-slate-600">
                          <span className="font-semibold text-slate-800">
                            {isAr ? "ملاحظة: " : "Note: "}
                          </span>
                          {isAr ? config.footerNoteAr : config.footerNote}
                        </p>
                      )}
                      {config.showSignatures && (
                        <div className="grid grid-cols-2 gap-4 pt-3 text-[11px] text-slate-500">
                          <div className="border-t border-dashed border-slate-300 pt-1">
                            {isAr ? "أعده" : "Prepared By"}
                          </div>
                          <div className="border-t border-dashed border-slate-300 pt-1">
                            {isAr ? "اعتماد" : "Approved By"}
                          </div>
                        </div>
                      )}
                    </div>

                    {config.showQrCode && (
                      <div className="flex flex-col items-center rounded-xs border border-slate-200 p-2 text-slate-700">
                        <QrCode className="h-12 w-12" />
                        <span className="mt-1 text-[9px] font-mono text-slate-400">
                          QR VERIFIED
                        </span>
                      </div>
                    )}
                  </div>
                )}

                {!config.showNotes && (
                  <p className="mt-4 border-t border-slate-100 pt-2 text-center text-[11px] text-slate-400">
                    {isAr ? config.footerNoteAr : config.footerNote}
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
