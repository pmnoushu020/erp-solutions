"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Save, CheckCircle2, Eye, TrendingUp, Printer } from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";
import {
  useWorkspace,
  type InvoicingMethodValue,
} from "@/components/WorkspaceProvider";

export default function InvoicingSettingsPage() {
  const { t, locale } = useLanguage();
  const { workspace, activeCurrencies, refreshWorkspace } = useWorkspace();
  const f = t.salesSettings.invoicingForm;

  const [invoicePrefix, setInvoicePrefix] = useState(
    workspace.invoicePrefix ?? "INV"
  );
  const [defaultTaxRate, setDefaultTaxRate] = useState(
    String(workspace.defaultTaxRate ?? 15)
  );
  const [defaultPaymentTerms, setDefaultPaymentTerms] = useState(
    String(workspace.defaultPaymentTerms ?? 30)
  );
  const [defaultCurrency, setDefaultCurrency] = useState(
    workspace.defaultCurrency ?? "SAR"
  );
  const [defaultInvoiceNotes, setDefaultInvoiceNotes] = useState(
    workspace.defaultInvoiceNotes ?? ""
  );
  const [defaultInvoiceTerms, setDefaultInvoiceTerms] = useState(
    workspace.defaultInvoiceTerms ?? ""
  );
  const [invoicePreviewBeforeSave, setInvoicePreviewBeforeSave] = useState(
    workspace.invoicePreviewBeforeSave ?? true
  );
  const [showInvoiceProfitTab, setShowInvoiceProfitTab] = useState(
    workspace.showInvoiceProfitTab ?? false
  );
  const [invoicingMethod, setInvoicingMethod] = useState<InvoicingMethodValue>(
    workspace.invoicingMethod ?? "BOTH"
  );

  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setInvoicePrefix(workspace.invoicePrefix ?? "INV");
    setDefaultTaxRate(String(workspace.defaultTaxRate ?? 15));
    setDefaultPaymentTerms(String(workspace.defaultPaymentTerms ?? 30));
    setDefaultCurrency(workspace.defaultCurrency ?? "SAR");
    setDefaultInvoiceNotes(workspace.defaultInvoiceNotes ?? "");
    setDefaultInvoiceTerms(workspace.defaultInvoiceTerms ?? "");
    setInvoicePreviewBeforeSave(workspace.invoicePreviewBeforeSave ?? true);
    setShowInvoiceProfitTab(workspace.showInvoiceProfitTab ?? false);
    setInvoicingMethod(workspace.invoicingMethod ?? "BOTH");
  }, [workspace]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSaved(false);
    setError(null);
    try {
      const res = await fetch("/api/workspace", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          invoicePrefix: invoicePrefix.trim() || "INV",
          defaultTaxRate: Number(defaultTaxRate) || 0,
          defaultPaymentTerms: Number(defaultPaymentTerms) || 30,
          defaultCurrency,
          defaultInvoiceNotes: defaultInvoiceNotes.trim() || null,
          defaultInvoiceTerms: defaultInvoiceTerms.trim() || null,
          invoicePreviewBeforeSave,
          showInvoiceProfitTab,
          invoicingMethod,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to save invoicing settings.");
        return;
      }
      await refreshWorkspace();
      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    } catch {
      setError("Network error while saving invoicing settings.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            {t.salesSettings.cards.invoicingSettings.title}
          </h1>
          <p className="mt-1 text-base text-slate-600">
            {t.salesSettings.cards.invoicingSettings.desc}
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
          <span>{f.savedMsg}</span>
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className="space-y-6 rounded-xl border border-slate-200 bg-white p-6 shadow-xs"
      >
        {/* Feature Toggles & Invoicing Method */}
        <div className="space-y-4 border-b border-slate-100 pb-6">
          {/* Enable/Disable: Invoice Preview Before Saving */}
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
            <div className="flex items-start gap-3">
              <Eye className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700" />
              <div>
                <p className="text-base font-semibold text-slate-900">
                  {f.previewBeforeSave}
                </p>
                <p className="text-sm text-slate-600">
                  {f.previewBeforeSaveDesc}
                </p>
              </div>
            </div>
            <div className="inline-flex rounded-lg border border-slate-200 bg-white p-1 text-sm font-semibold shadow-xs">
              <button
                type="button"
                onClick={() => setInvoicePreviewBeforeSave(true)}
                className={`rounded-md px-3.5 py-1.5 transition ${
                  invoicePreviewBeforeSave
                    ? "bg-emerald-600 text-white"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {f.enabled}
              </button>
              <button
                type="button"
                onClick={() => setInvoicePreviewBeforeSave(false)}
                className={`rounded-md px-3.5 py-1.5 transition ${
                  !invoicePreviewBeforeSave
                    ? "bg-slate-900 text-white"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {f.disabled}
              </button>
            </div>
          </div>

          {/* Enable/Disable: Show Invoice Profit Tab (Hidden from Clients) */}
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
            <div className="flex items-start gap-3">
              <TrendingUp className="mt-0.5 h-5 w-5 shrink-0 text-indigo-700" />
              <div>
                <p className="text-base font-semibold text-slate-900">
                  {f.showProfitTab}
                </p>
                <p className="text-sm text-slate-600">{f.showProfitTabDesc}</p>
              </div>
            </div>
            <div className="inline-flex rounded-lg border border-slate-200 bg-white p-1 text-sm font-semibold shadow-xs">
              <button
                type="button"
                onClick={() => setShowInvoiceProfitTab(true)}
                className={`rounded-md px-3.5 py-1.5 transition ${
                  showInvoiceProfitTab
                    ? "bg-emerald-600 text-white"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {f.enabled}
              </button>
              <button
                type="button"
                onClick={() => setShowInvoiceProfitTab(false)}
                className={`rounded-md px-3.5 py-1.5 transition ${
                  !showInvoiceProfitTab
                    ? "bg-slate-900 text-white"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {f.disabled}
              </button>
            </div>
          </div>

          {/* Dropdown: Invoicing Method */}
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
            <div className="flex items-start gap-3">
              <Printer className="mt-0.5 h-5 w-5 shrink-0 text-slate-700" />
              <div>
                <label
                  htmlFor="invoicing-method"
                  className="text-base font-semibold text-slate-900"
                >
                  {f.invoicingMethod}
                </label>
              </div>
            </div>
            <select
              id="invoicing-method"
              value={invoicingMethod}
              onChange={(e) =>
                setInvoicingMethod(e.target.value as InvoicingMethodValue)
              }
              className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-semibold text-slate-900 sm:w-72"
            >
              <option value="BOTH">{f.methodBoth}</option>
              <option value="PRINT">{f.methodPrint}</option>
              <option value="EMAIL_PDF">{f.methodEmailPdf}</option>
            </select>
          </div>
        </div>

        {/* Standard Defaults */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">
              {f.invoicePrefix}
            </label>
            <input
              type="text"
              value={invoicePrefix}
              onChange={(e) => setInvoicePrefix(e.target.value)}
              placeholder="INV"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">
              {f.defaultCurrency}
            </label>
            <select
              value={defaultCurrency}
              onChange={(e) => setDefaultCurrency(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              {activeCurrencies.map((c) => (
                <option key={c.code} value={c.code}>
                  {locale === "ar" && c.nameAr
                    ? `${c.nameAr} (${c.code})`
                    : `${c.name} (${c.code})`}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">
              {f.defaultVat}
            </label>
            <input
              type="number"
              min={0}
              max={100}
              step="0.01"
              value={defaultTaxRate}
              onChange={(e) => setDefaultTaxRate(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">
              {f.defaultPaymentTerms}
            </label>
            <input
              type="number"
              min={0}
              max={365}
              value={defaultPaymentTerms}
              onChange={(e) => setDefaultPaymentTerms(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
        </div>

        <div>
          <label className="mb-1.5 block text-sm font-medium text-slate-700">
            {f.defaultNotes}
          </label>
          <textarea
            rows={3}
            value={defaultInvoiceNotes}
            onChange={(e) => setDefaultInvoiceNotes(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
        </div>

        <div>
          <label className="mb-1.5 block text-sm font-medium text-slate-700">
            {f.defaultTerms}
          </label>
          <textarea
            rows={3}
            value={defaultInvoiceTerms}
            onChange={(e) => setDefaultInvoiceTerms(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
        </div>

        <div className="flex justify-end border-t border-slate-100 pt-4">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
          >
            <Save className="h-4 w-4" />
            <span>{saving ? t.common.saving : f.saveButton}</span>
          </button>
        </div>
      </form>
    </div>
  );
}
