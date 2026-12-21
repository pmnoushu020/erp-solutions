"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Save,
  ClipboardList,
  CheckCircle2,
  Loader2,
} from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";
import { useWorkspace } from "@/components/WorkspaceProvider";

export default function SalesOrderSettingsPage() {
  const { t, locale } = useLanguage();
  const { workspace, refreshWorkspace } = useWorkspace();
  const isAr = locale === "ar";

  const savedValue = Boolean(workspace.salesOrdersEnabled);
  const [salesOrdersEnabled, setSalesOrdersEnabled] = useState(savedValue);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setSalesOrdersEnabled(Boolean(workspace.salesOrdersEnabled));
  }, [workspace.salesOrdersEnabled]);

  const isDirty = salesOrdersEnabled !== savedValue;

  const handleSave = async () => {
    setSaving(true);
    setSaved(false);
    setError(null);
    try {
      const res = await fetch("/api/workspace", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ salesOrdersEnabled }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to save sales order settings.");
        return;
      }
      await refreshWorkspace();
      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    } catch {
      setError("Network error while saving sales order settings.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="-m-4 flex min-h-[calc(100vh-4rem)] flex-col bg-[#eef2f6] sm:-m-6">
      {/* Top Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-white px-5 py-3 shadow-2xs">
        <div className="flex flex-wrap items-center gap-3">
          <Link
            href="/sales/settings"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <ArrowLeft className="h-3.5 w-3.5 rtl:rotate-180" />
            <span>{t.salesSettings.invoicingForm.backToSalesSettings}</span>
          </Link>
          <h1 className="text-lg font-bold text-slate-900">
            {t.salesSettings.cards.salesOrderSettings.title}
          </h1>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            disabled={!isDirty || saving}
            onClick={() => {
              setSalesOrdersEnabled(savedValue);
              setError(null);
            }}
            className="px-4 py-2 text-sm font-semibold text-slate-700 transition hover:text-slate-900 disabled:opacity-40"
          >
            {isAr ? "تجاهل" : "Discard"}
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={handleSave}
            className="inline-flex items-center gap-2 rounded-xs bg-[#5cb071] px-5 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-[#4ea063] disabled:opacity-60"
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

      {/* Two-Column Body */}
      <div className="flex flex-1 flex-col lg:flex-row">
        <aside className="w-full shrink-0 border-b border-slate-200 bg-white lg:w-64 lg:border-b-0 lg:border-e">
          <div className="flex items-start gap-3 border-e-4 border-[#2b58c8] bg-slate-50/70 px-5 py-4 text-start">
            <ClipboardList className="mt-0.5 h-5 w-5 shrink-0 text-[#2b58c8]" />
            <div>
              <p className="text-sm font-bold text-[#2b58c8]">
                {isAr ? "تهيئة أوامر المبيعات" : "Sales Order Configuration"}
              </p>
              <p className="mt-0.5 text-xs leading-relaxed text-slate-500">
                {t.salesSettings.cards.salesOrderSettings.desc}
              </p>
            </div>
          </div>
        </aside>

        <div className="flex-1 p-5 sm:p-8">
          <div className="mx-auto max-w-4xl space-y-4">
            {error && (
              <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
                {error}
              </div>
            )}

            {saved && (
              <div className="inline-flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm font-medium text-emerald-800">
                <CheckCircle2 className="h-4 w-4" />
                <span>
                  {isAr
                    ? "تم حفظ إعدادات أوامر المبيعات بنجاح."
                    : "Sales order settings saved."}
                </span>
              </div>
            )}

            <div className="rounded-sm border border-slate-200 bg-white p-6 shadow-xs sm:p-10">
              <h2 className="text-2xl font-bold tracking-tight text-slate-900">
                {isAr ? "تهيئة أوامر المبيعات" : "Sales Order Configuration"}
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                {t.salesSettings.cards.salesOrderSettings.desc}
              </p>

              <fieldset className="mt-8 space-y-3" disabled={saving}>
                <legend className="mb-3 text-sm font-bold text-slate-900">
                  {isAr ? "وحدة أوامر المبيعات" : "Sales Orders Module"}
                </legend>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <label
                    className={`flex cursor-pointer items-start gap-3 rounded-xl border-2 p-4 transition ${
                      salesOrdersEnabled
                        ? "border-emerald-600 bg-emerald-50/50"
                        : "border-slate-200 bg-white hover:border-slate-300"
                    }`}
                  >
                    <input
                      type="radio"
                      name="salesOrdersEnabled"
                      value="enabled"
                      checked={salesOrdersEnabled === true}
                      onChange={() => {
                        setSalesOrdersEnabled(true);
                        setSaved(false);
                      }}
                      className="mt-0.5 h-4 w-4 border-slate-300 text-emerald-600 focus:ring-emerald-500"
                    />
                    <div>
                      <p className="text-sm font-bold text-slate-900">
                        {t.salesSettings.invoicingForm.enabled}
                      </p>
                      <p className="mt-0.5 text-xs text-slate-600">
                        {isAr
                          ? "تفعيل إنشاء أوامر المبيعات وإدارتها وتحويلها إلى فواتير."
                          : "Enable creating, managing, and converting sales orders into invoices."}
                      </p>
                    </div>
                  </label>

                  <label
                    className={`flex cursor-pointer items-start gap-3 rounded-xl border-2 p-4 transition ${
                      !salesOrdersEnabled
                        ? "border-slate-900 bg-slate-50"
                        : "border-slate-200 bg-white hover:border-slate-300"
                    }`}
                  >
                    <input
                      type="radio"
                      name="salesOrdersEnabled"
                      value="disabled"
                      checked={salesOrdersEnabled === false}
                      onChange={() => {
                        setSalesOrdersEnabled(false);
                        setSaved(false);
                      }}
                      className="mt-0.5 h-4 w-4 border-slate-300 text-slate-900 focus:ring-slate-700"
                    />
                    <div>
                      <p className="text-sm font-bold text-slate-900">
                        {t.salesSettings.invoicingForm.disabled}
                      </p>
                      <p className="mt-0.5 text-xs text-slate-600">
                        {isAr
                          ? "تعطيل وحدة أوامر المبيعات مؤقتاً."
                          : "Disable the sales orders module."}
                      </p>
                    </div>
                  </label>
                </div>
              </fieldset>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
