"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Save,
  Settings,
  ReceiptText,
  CheckCircle2,
  X,
  Loader2,
} from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";

interface EstimateSettingsSnapshot {
  estimatesEnabled: boolean;
  estimatePrefix: string;
  estimateNextNumber: number;
  estimateNumberPadding: number;
  estimateApplyOffers: boolean;
  estimateAllowManualItems: boolean;
}

const DEFAULT_SNAPSHOT: EstimateSettingsSnapshot = {
  estimatesEnabled: true,
  estimatePrefix: "",
  estimateNextNumber: 1,
  estimateNumberPadding: 6,
  estimateApplyOffers: false,
  estimateAllowManualItems: true,
};

function formatEstimateNumber(
  prefix: string,
  nextNum: number,
  padding: number
): string {
  const safeNext = Math.max(1, Math.floor(Number(nextNum) || 1));
  const safePad = Math.max(1, Math.min(12, Math.floor(Number(padding) || 6)));
  return `${prefix}${String(safeNext).padStart(safePad, "0")}`;
}

export default function EstimatesSettingsPage() {
  const { t, locale } = useLanguage();
  const isAr = locale === "ar";

  const [saved, setSaved] = useState<EstimateSettingsSnapshot>(DEFAULT_SNAPSHOT);
  const [form, setForm] = useState<EstimateSettingsSnapshot>(DEFAULT_SNAPSHOT);

  const [showAutoNumberModal, setShowAutoNumberModal] = useState(false);
  const [draftPrefix, setDraftPrefix] = useState("");
  const [draftNextNumber, setDraftNextNumber] = useState("1");
  const [draftPadding, setDraftPadding] = useState("6");

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadSettings = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/sales-settings/estimates", {
        cache: "no-store",
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to load estimates settings.");
        return;
      }
      const next: EstimateSettingsSnapshot = {
        estimatesEnabled: Boolean(data.estimatesEnabled),
        estimatePrefix: typeof data.estimatePrefix === "string" ? data.estimatePrefix : "",
        estimateNextNumber: Number(data.estimateNextNumber) || 1,
        estimateNumberPadding: Number(data.estimateNumberPadding) || 6,
        estimateApplyOffers: Boolean(data.estimateApplyOffers),
        estimateAllowManualItems: data.estimateAllowManualItems !== false,
      };
      setSaved(next);
      setForm(next);
    } catch {
      setError("Network error while loading estimates settings.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSettings();
  }, [loadSettings]);

  const isDirty = useMemo(
    () => JSON.stringify(saved) !== JSON.stringify(form),
    [saved, form]
  );

  const formattedNextNumber = useMemo(
    () =>
      formatEstimateNumber(
        form.estimatePrefix,
        form.estimateNextNumber,
        form.estimateNumberPadding
      ),
    [form.estimatePrefix, form.estimateNextNumber, form.estimateNumberPadding]
  );

  const draftPreview = useMemo(
    () =>
      formatEstimateNumber(
        draftPrefix,
        Number(draftNextNumber) || 1,
        Number(draftPadding) || 6
      ),
    [draftPrefix, draftNextNumber, draftPadding]
  );

  const handleDiscard = () => {
    setForm(saved);
    setError(null);
  };

  const handleSave = async () => {
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/sales-settings/estimates", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to save estimates settings.");
        return;
      }
      const next: EstimateSettingsSnapshot = {
        estimatesEnabled: Boolean(data.estimatesEnabled),
        estimatePrefix: typeof data.estimatePrefix === "string" ? data.estimatePrefix : "",
        estimateNextNumber: Number(data.estimateNextNumber) || 1,
        estimateNumberPadding: Number(data.estimateNumberPadding) || 6,
        estimateApplyOffers: Boolean(data.estimateApplyOffers),
        estimateAllowManualItems: data.estimateAllowManualItems !== false,
      };
      setSaved(next);
      setForm(next);
      setNotice(
        isAr
          ? "تم حفظ إعدادات عروض الأسعار بنجاح."
          : "Estimates settings saved."
      );
      setTimeout(() => setNotice(null), 3000);
    } catch {
      setError("Network error while saving estimates settings.");
    } finally {
      setSaving(false);
    }
  };

  const openAutoNumberModal = () => {
    setDraftPrefix(form.estimatePrefix);
    setDraftNextNumber(String(form.estimateNextNumber));
    setDraftPadding(String(form.estimateNumberPadding));
    setShowAutoNumberModal(true);
  };

  const applyAutoNumberModal = (e: React.FormEvent) => {
    e.preventDefault();
    setForm((prev) => ({
      ...prev,
      estimatePrefix: draftPrefix,
      estimateNextNumber: Math.max(1, Math.floor(Number(draftNextNumber) || 1)),
      estimateNumberPadding: Math.max(
        1,
        Math.min(12, Math.floor(Number(draftPadding) || 6))
      ),
    }));
    setShowAutoNumberModal(false);
  };

  const renderSwitch = (
    checked: boolean,
    onToggle: () => void,
    activeLabel: string,
    inactiveLabel: string
  ) => (
    <div className="flex items-center gap-3 rounded-xs border border-slate-200 bg-white px-4 py-3">
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={onToggle}
        className={`relative inline-flex h-6 w-12 shrink-0 cursor-pointer rounded-full transition-colors ${
          checked ? "bg-[#8eb858]" : "bg-slate-300"
        }`}
      >
        <span
          className={`pointer-events-none mt-0.5 inline-block h-5 w-5 transform rounded-full bg-white shadow-xs transition ${
            checked
              ? "translate-x-6 rtl:-translate-x-6"
              : "translate-x-0.5 rtl:-translate-x-0.5"
          }`}
        />
      </button>
      <span className="text-sm font-medium text-slate-800">
        {checked ? activeLabel : inactiveLabel}
      </span>
    </div>
  );

  return (
    <div className="-m-4 flex min-h-[calc(100vh-4rem)] flex-col bg-[#eef2f6] sm:-m-6">
      {/* Top Header Bar matching screenshot */}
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
            {isAr ? "إعدادات عروض الأسعار" : "Estimates Settings"}
          </h1>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            disabled={!isDirty || saving}
            onClick={handleDiscard}
            className="px-4 py-2 text-sm font-semibold text-slate-700 transition hover:text-slate-900 disabled:opacity-40"
          >
            {isAr ? "تجاهل" : "Discard"}
          </button>
          <button
            type="button"
            disabled={saving || loading}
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

      {/* Main Two-Column Body matching screenshot */}
      <div className="flex flex-1 flex-col lg:flex-row">
        {/* Left Navigation Sidebar */}
        <aside className="w-full shrink-0 border-b border-slate-200 bg-white lg:w-64 lg:border-b-0 lg:border-e">
          <div className="flex items-start gap-3 border-e-4 border-[#2b58c8] bg-slate-50/70 px-5 py-4 text-start">
            <ReceiptText className="mt-0.5 h-5 w-5 shrink-0 text-[#2b58c8]" />
            <div>
              <p className="text-sm font-bold text-[#2b58c8]">
                {isAr ? "تهيئة عروض الأسعار" : "Estimate Configuration"}
              </p>
              <p className="mt-0.5 text-xs leading-relaxed text-slate-500">
                {isAr
                  ? "تهيئة كيفية إنشاء عروض الأسعار وإدارتها وتحويلها إلى فواتير."
                  : "Configure how estimates are created, managed, and converted into invoices."}
              </p>
            </div>
          </div>
        </aside>

        {/* Right Content Card */}
        <div className="flex-1 p-5 sm:p-8">
          <div className="mx-auto max-w-4xl space-y-4">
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

            <div className="rounded-sm border border-slate-200 bg-white p-6 shadow-xs sm:p-10">
              <h2 className="text-2xl font-bold tracking-tight text-slate-900">
                {isAr ? "تهيئة عروض الأسعار" : "Estimate Configuration"}
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                {isAr
                  ? "تهيئة كيفية إنشاء عروض الأسعار وإدارتها وتحويلها إلى فواتير."
                  : "Configure how estimates are created, managed, and converted into invoices."}
              </p>

              {loading ? (
                <div className="flex items-center gap-2 py-12 text-sm text-slate-500">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>{t.common.loading}</span>
                </div>
              ) : (
                <div className="mt-8 space-y-8">
                  {/* Estimates Module */}
                  <div>
                    <p className="mb-2.5 text-sm font-bold text-slate-900">
                      {isAr ? "وحدة عروض الأسعار" : "Estimates Module"}
                    </p>
                    {renderSwitch(
                      form.estimatesEnabled,
                      () =>
                        setForm((prev) => ({
                          ...prev,
                          estimatesEnabled: !prev.estimatesEnabled,
                        })),
                      t.salesSettings.invoicingForm.enabled,
                      t.salesSettings.invoicingForm.disabled
                    )}
                    <p className="mt-2.5 text-xs leading-relaxed text-slate-500">
                      {isAr
                        ? "فعّل وحدة عروض الأسعار للسماح للمستخدمين بإنشاء ومشاركة وإدارة وتحويل عروض الأسعار إلى فواتير."
                        : "Enable the Estimates Module to allow users to create, share, manage, and convert estimates into invoices."}
                    </p>
                  </div>

                  {/* Next Auto-Generated Estimate Number */}
                  <div>
                    <p className="mb-2.5 text-sm font-bold text-slate-900">
                      {isAr
                        ? "رقم عرض السعر التلقائي القادم"
                        : "Next Auto-Generated Estimate Number"}
                    </p>
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-stretch">
                      <input
                        type="text"
                        readOnly
                        value={formattedNextNumber}
                        className="flex-1 rounded-xs border border-slate-200 bg-[#e9edf3] px-4 py-3 font-mono text-sm text-slate-800"
                      />
                      <button
                        type="button"
                        onClick={openAutoNumberModal}
                        className="inline-flex items-center justify-center gap-2 rounded-xs bg-[#e9edf5] px-5 py-3 text-sm font-bold text-slate-900 transition hover:bg-[#dce3f0]"
                      >
                        <Settings className="h-4 w-4" />
                        <span>
                          {isAr
                            ? "إعدادات الترقيم التلقائي"
                            : "Auto Number Settings"}
                        </span>
                      </button>
                    </div>
                    <p className="mt-2.5 text-xs leading-relaxed text-slate-500">
                      {isAr
                        ? "الرقم الذي سيخصصه النظام لعرض السعر القادم."
                        : "The number the system will assign to the item."}
                    </p>
                  </div>

                  {/* Apply Offers to Estimates */}
                  <div>
                    <p className="mb-2.5 text-sm font-bold text-slate-900">
                      {isAr
                        ? "تطبيق العروض على عروض الأسعار"
                        : "Apply Offers to Estimates"}
                    </p>
                    {renderSwitch(
                      form.estimateApplyOffers,
                      () =>
                        setForm((prev) => ({
                          ...prev,
                          estimateApplyOffers: !prev.estimateApplyOffers,
                        })),
                      t.salesSettings.invoicingForm.enabled,
                      t.salesSettings.invoicingForm.disabled
                    )}
                    <p className="mt-2.5 text-xs leading-relaxed text-slate-500">
                      {isAr
                        ? "تطبيق عروض المبيعات المتاحة تلقائياً على عروض الأسعار حتى يرى العملاء التوفير مبكراً. ملاحظة: قد تستمر العروض في التطبيق عند التحويل لفاتورة حتى بعد انتهاء العرض."
                        : "Automatically apply available sales offers to estimates so clients can see potential savings early. Note: Offers may still apply if the estimate is converted to an invoice after the offer expires."}
                    </p>
                  </div>

                  {/* Manual Item Edits and Custom Entry in Estimate */}
                  <div>
                    <p className="mb-2.5 text-sm font-bold text-slate-900">
                      {isAr
                        ? "التعديل اليدوي وإدخال أصناف مخصصة في عرض السعر"
                        : "Manual Item Edits and Custom Entry in Estimate"}
                    </p>
                    {renderSwitch(
                      form.estimateAllowManualItems,
                      () =>
                        setForm((prev) => ({
                          ...prev,
                          estimateAllowManualItems:
                            !prev.estimateAllowManualItems,
                        })),
                      isAr ? "مسموح" : "Allowed",
                      t.salesSettings.invoicingForm.disabled
                    )}
                    <p className="mt-2.5 text-xs leading-relaxed text-slate-500">
                      {isAr
                        ? "السماح بتعديل أسعار وأوصاف الأصناف يدوياً أو إضافة بنود مخصصة مباشرة داخل عرض السعر."
                        : "Allow users to manually edit item prices/descriptions or enter custom line items directly inside an estimate."}
                    </p>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Auto Number Settings Modal */}
      {showAutoNumberModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <form
            onSubmit={applyAutoNumberModal}
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-lg font-bold text-slate-900">
                {isAr
                  ? "إعدادات الترقيم التلقائي لعروض الأسعار"
                  : "Auto Number Settings"}
              </h3>
              <button
                type="button"
                onClick={() => setShowAutoNumberModal(false)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 space-y-4">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  {isAr ? "البادئة (اختياري)" : "Prefix (Optional)"}
                </label>
                <input
                  type="text"
                  value={draftPrefix}
                  onChange={(e) => setDraftPrefix(e.target.value)}
                  placeholder={isAr ? "مثال: EST-" : "e.g. EST- (or leave blank)"}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    {isAr ? "الرقم التالي" : "Next Number"}
                  </label>
                  <input
                    type="number"
                    min={1}
                    step={1}
                    value={draftNextNumber}
                    onChange={(e) => setDraftNextNumber(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    {isAr ? "عدد الخانات" : "Digits (Padding)"}
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={12}
                    step={1}
                    value={draftPadding}
                    onChange={(e) => setDraftPadding(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-center">
                <p className="text-xs font-medium text-slate-500">
                  {isAr ? "معاينة الرقم القادم" : "Next Estimate Number Preview"}
                </p>
                <p className="mt-1 font-mono text-xl font-bold text-slate-900">
                  {draftPreview}
                </p>
              </div>
            </div>

            <div className="mt-6 flex justify-end gap-2.5 border-t border-slate-200 pt-4">
              <button
                type="button"
                onClick={() => setShowAutoNumberModal(false)}
                className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                {t.common.cancel}
              </button>
              <button
                type="submit"
                className="rounded-lg bg-[#5cb071] px-5 py-2 text-sm font-semibold text-white hover:bg-[#4ea063]"
              >
                {isAr ? "تطبيق" : "Apply"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
