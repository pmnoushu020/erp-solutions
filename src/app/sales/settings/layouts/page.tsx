"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeft, CheckCircle2, Save, Check, Eye } from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";
import {
  useWorkspace,
  type InvoiceLayoutValue,
} from "@/components/WorkspaceProvider";
import {
  INVOICE_LAYOUTS,
  InvoiceDocumentLayout,
  InvoiceLayoutThumbnail,
  normalizeInvoiceLayout,
  type PrintableDocumentData,
} from "@/components/InvoiceDocumentLayout";

export default function InvoiceLayoutsSettingsPage() {
  const { t } = useLanguage();
  const { workspace, refreshWorkspace } = useWorkspace();
  const lp = t.salesSettings.layoutsPage;
  const f = t.salesSettings.invoicingForm;

  const savedDefault = normalizeInvoiceLayout(workspace.invoiceLayout);
  const [selectedLayout, setSelectedLayout] =
    useState<InvoiceLayoutValue>(savedDefault);
  const [sampleKind, setSampleKind] = useState<"INVOICE" | "ESTIMATE">(
    "INVOICE"
  );
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setSelectedLayout(normalizeInvoiceLayout(workspace.invoiceLayout));
  }, [workspace.invoiceLayout]);

  const sampleDoc: PrintableDocumentData = useMemo(() => {
    const currency = workspace.defaultCurrency || "SAR";
    const prefix = workspace.invoicePrefix?.trim() || "INV";
    const isEstimate = sampleKind === "ESTIMATE";
    return {
      kind: sampleKind,
      documentNumber: isEstimate ? "EST-2026-0042" : `${prefix}-2026-0042`,
      issueDate: "2026-12-18T00:00:00.000Z",
      issueDateLabel: isEstimate
        ? t.estimates.estimateDate
        : t.invoices.issueDate,
      secondaryDate: "2027-01-17T00:00:00.000Z",
      secondaryDateLabel: isEstimate
        ? t.estimates.expiryDate
        : t.invoices.dueDate,
      currency,
      subtotal: 12500,
      discountAmount: 500,
      discountLabel: isEstimate
        ? t.estimates.estimateDiscount
        : t.invoices.invoiceDiscount,
      taxAmount: 1800,
      total: 13800,
      paidAmount: isEstimate ? undefined : 3800,
      balanceDue: isEstimate ? undefined : 10000,
      notes:
        workspace.defaultInvoiceNotes ||
        "Thank you for your business. Please include the document number with your bank transfer.",
      terms:
        workspace.defaultInvoiceTerms ||
        `Payment due within ${workspace.defaultPaymentTerms ?? 30} days of issue date.`,
      client: {
        type: "BUSINESS",
        name: "Al-Noor Trading Co.",
        nameAr: "شركة النور للتجارة",
        contactPerson: "Tariq Al-Mansoor",
        vatNumber: "300123456700003",
        crNumber: "1010456789",
        address: "King Fahd Rd, Olaya",
        city: "Riyadh",
        country: "SA",
        email: "billing@alnoor-trading.example",
        phone: "+966 11 555 0142",
      },
      items: [
        {
          id: "sample-1",
          description: "ERP Cloud Implementation & Onboarding",
          descriptionAr: "تطبيق وتهيئة نظام ERP السحابي",
          quantity: 1,
          unitPrice: 8000,
          discount: 0,
          taxRate: 15,
          lineTotal: 9200,
        },
        {
          id: "sample-2",
          description: "Staff Training Workshop (Full Day)",
          descriptionAr: "ورشة تدريب فريق العمل (يوم كامل)",
          quantity: 2,
          unitPrice: 1500,
          discount: 0,
          taxRate: 15,
          lineTotal: 3450,
        },
        {
          id: "sample-3",
          description: "Annual Priority Support Add-on",
          descriptionAr: "باقة الدعم الفني ذو الأولوية السنوية",
          quantity: 1,
          unitPrice: 1500,
          discount: 0,
          taxRate: 15,
          lineTotal: 1725,
        },
      ],
    };
  }, [sampleKind, t, workspace]);

  const handleSave = async () => {
    setSaving(true);
    setSaved(false);
    setError(null);
    try {
      const res = await fetch("/api/workspace", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ invoiceLayout: selectedLayout }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to save default layout.");
        return;
      }
      await refreshWorkspace();
      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    } catch {
      setError("Network error while saving default layout.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            {lp.title}
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-slate-600 sm:text-base">
            {lp.subtitle}
          </p>
        </div>

        <Link
          href="/sales/settings"
          className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          <ArrowLeft className="h-4 w-4 rtl:rotate-180" />
          <span>{f.backToSalesSettings}</span>
        </Link>
      </div>

      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      {saved && (
        <div className="inline-flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm font-medium text-emerald-800">
          <CheckCircle2 className="h-4 w-4" />
          <span>{lp.savedMsg}</span>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {INVOICE_LAYOUTS.map((layoutKey) => {
          const isSelected = selectedLayout === layoutKey;
          const isSavedDefault = savedDefault === layoutKey;
          const meta = lp.options[layoutKey];

          return (
            <button
              key={layoutKey}
              type="button"
              onClick={() => setSelectedLayout(layoutKey)}
              className={`group flex flex-col rounded-xl border-2 p-4 text-start transition ${
                isSelected
                  ? "border-emerald-600 bg-emerald-50/40 shadow-sm"
                  : "border-slate-200 bg-white hover:border-slate-300 hover:shadow-xs"
              }`}
            >
              <div className="mb-3 w-full">
                <InvoiceLayoutThumbnail layout={layoutKey} />
              </div>

              <div className="flex w-full items-center justify-between gap-2">
                <span className="text-base font-bold text-slate-900">
                  {meta.name}
                </span>
                <div className="flex items-center gap-1.5">
                  {isSavedDefault && (
                    <span className="rounded-full bg-slate-900 px-2.5 py-0.5 text-xs font-semibold text-white">
                      {lp.defaultBadge}
                    </span>
                  )}
                  {isSelected && (
                    <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-emerald-600 text-white">
                      <Check className="h-3.5 w-3.5" />
                    </span>
                  )}
                </div>
              </div>

              <p className="mt-1.5 text-xs leading-relaxed text-slate-600 sm:text-sm">
                {meta.desc}
              </p>
            </button>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-5 py-3.5 shadow-xs">
        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-800">
            <Eye className="h-4 w-4 text-emerald-700" />
            <span>{lp.previewHeading}</span>
          </div>
          <div className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-0.5 text-xs font-semibold">
            <button
              type="button"
              onClick={() => setSampleKind("INVOICE")}
              className={`rounded-md px-3 py-1 transition ${
                sampleKind === "INVOICE"
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              {lp.previewInvoice}
            </button>
            <button
              type="button"
              onClick={() => setSampleKind("ESTIMATE")}
              className={`rounded-md px-3 py-1 transition ${
                sampleKind === "ESTIMATE"
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              {lp.previewEstimate}
            </button>
          </div>
        </div>

        <button
          type="button"
          onClick={handleSave}
          disabled={saving || selectedLayout === savedDefault}
          className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
        >
          <Save className="h-4 w-4" />
          <span>{saving ? t.common.saving : lp.saveDefault}</span>
        </button>
      </div>

      <InvoiceDocumentLayout
        layout={selectedLayout}
        doc={sampleDoc}
        workspace={workspace}
      />
    </div>
  );
}
