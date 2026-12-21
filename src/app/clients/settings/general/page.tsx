"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Save,
  Settings,
  CheckCircle2,
  Loader2,
  X,
} from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";
import { useWorkspace } from "@/components/WorkspaceProvider";

type ClientTypeConfig = "BOTH" | "BUSINESS" | "INDIVIDUAL";

interface ClientSettingsSnapshot {
  clientCodePrefix: string;
  clientNextNumber: number;
  clientNumberPadding: number;
  defaultClientType: ClientTypeConfig;
  defaultPaymentTerms: number;
  defaultCurrency: string;
  defaultClientCountry: string;
  clientOpeningBalance: boolean;
  clientCreditLimit: boolean;
  clientCreditPeriodLimit: boolean;
  requireClientEmail: boolean;
  requireClientPhone: boolean;
  requireBusinessVat: boolean;
}

const DEFAULT_SETTINGS: ClientSettingsSnapshot = {
  clientCodePrefix: "CLI-",
  clientNextNumber: 1,
  clientNumberPadding: 6,
  defaultClientType: "BOTH",
  defaultPaymentTerms: 30,
  defaultCurrency: "SAR",
  defaultClientCountry: "SA",
  clientOpeningBalance: false,
  clientCreditLimit: false,
  clientCreditPeriodLimit: false,
  requireClientEmail: false,
  requireClientPhone: false,
  requireBusinessVat: false,
};

function formatClientNumber(
  prefix: string,
  nextNum: number,
  padding: number
): string {
  const safeNext = Math.max(1, Math.floor(Number(nextNum) || 1));
  const safePad = Math.max(1, Math.min(12, Math.floor(Number(padding) || 6)));
  return `${prefix}${String(safeNext).padStart(safePad, "0")}`;
}

export default function GeneralClientSettingsPage() {
  const { t, locale } = useLanguage();
  const { activeCurrencies, refreshWorkspace } = useWorkspace();
  const isAr = locale === "ar";

  const [saved, setSaved] = useState<ClientSettingsSnapshot>(DEFAULT_SETTINGS);
  const [form, setForm] = useState<ClientSettingsSnapshot>(DEFAULT_SETTINGS);

  const [showAutoNumberModal, setShowAutoNumberModal] = useState(false);
  const [draftPrefix, setDraftPrefix] = useState("CLI-");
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
      const res = await fetch("/api/client-settings", { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to load client settings.");
        return;
      }
      const next: ClientSettingsSnapshot = {
        clientCodePrefix:
          typeof data.clientCodePrefix === "string"
            ? data.clientCodePrefix
            : "CLI-",
        clientNextNumber: Number(data.clientNextNumber) || 1,
        clientNumberPadding: Number(data.clientNumberPadding) || 6,
        defaultClientType:
          data.defaultClientType === "INDIVIDUAL" ||
            data.defaultClientType === "BUSINESS"
            ? data.defaultClientType
            : "BOTH",
        defaultPaymentTerms: Number(data.defaultPaymentTerms ?? 30),
        defaultCurrency: data.defaultCurrency || "SAR",
        defaultClientCountry: data.defaultClientCountry || "SA",
        clientOpeningBalance: Boolean(data.clientOpeningBalance),
        clientCreditLimit: Boolean(data.clientCreditLimit),
        clientCreditPeriodLimit: Boolean(data.clientCreditPeriodLimit),
        requireClientEmail: Boolean(data.requireClientEmail),
        requireClientPhone: Boolean(data.requireClientPhone),
        requireBusinessVat: Boolean(data.requireBusinessVat),
      };
      setSaved(next);
      setForm(next);
    } catch {
      setError("Network error while loading client settings.");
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

  const formattedNextClientNumber = useMemo(
    () =>
      formatClientNumber(
        form.clientCodePrefix,
        form.clientNextNumber,
        form.clientNumberPadding
      ),
    [form.clientCodePrefix, form.clientNextNumber, form.clientNumberPadding]
  );

  const draftPreview = useMemo(
    () =>
      formatClientNumber(
        draftPrefix,
        Number(draftNextNumber) || 1,
        Number(draftPadding) || 6
      ),
    [draftPrefix, draftNextNumber, draftPadding]
  );

  const handleSave = async () => {
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/client-settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to save client settings.");
        return;
      }
      const next: ClientSettingsSnapshot = {
        clientCodePrefix:
          typeof data.clientCodePrefix === "string"
            ? data.clientCodePrefix
            : "CLI-",
        clientNextNumber: Number(data.clientNextNumber) || 1,
        clientNumberPadding: Number(data.clientNumberPadding) || 6,
        defaultClientType:
          data.defaultClientType === "INDIVIDUAL" ||
            data.defaultClientType === "BUSINESS"
            ? data.defaultClientType
            : "BOTH",
        defaultPaymentTerms: Number(data.defaultPaymentTerms ?? 30),
        defaultCurrency: data.defaultCurrency || "SAR",
        defaultClientCountry: data.defaultClientCountry || "SA",
        clientOpeningBalance: Boolean(data.clientOpeningBalance),
        clientCreditLimit: Boolean(data.clientCreditLimit),
        clientCreditPeriodLimit: Boolean(data.clientCreditPeriodLimit),
        requireClientEmail: Boolean(data.requireClientEmail),
        requireClientPhone: Boolean(data.requireClientPhone),
        requireBusinessVat: Boolean(data.requireBusinessVat),
      };
      setSaved(next);
      setForm(next);
      await refreshWorkspace();
      setNotice(
        isAr ? "تم حفظ إعدادات العملاء بنجاح." : "Client settings saved."
      );
      setTimeout(() => setNotice(null), 3000);
    } catch {
      setError("Network error while saving client settings.");
    } finally {
      setSaving(false);
    }
  };

  const openAutoNumberModal = () => {
    setDraftPrefix(form.clientCodePrefix);
    setDraftNextNumber(String(form.clientNextNumber));
    setDraftPadding(String(form.clientNumberPadding));
    setShowAutoNumberModal(true);
  };

  const applyAutoNumberModal = (e: React.FormEvent) => {
    e.preventDefault();
    setForm((prev) => ({
      ...prev,
      clientCodePrefix: draftPrefix,
      clientNextNumber: Math.max(1, Math.floor(Number(draftNextNumber) || 1)),
      clientNumberPadding: Math.max(
        1,
        Math.min(12, Math.floor(Number(draftPadding) || 6))
      ),
    }));
    setShowAutoNumberModal(false);
  };

  const renderToggleSwitch = (checked: boolean, onToggle: () => void) => (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={onToggle}
      className={`relative inline-flex h-6 w-12 shrink-0 cursor-pointer rounded-full transition-colors ${checked ? "bg-[#8eb858]" : "bg-[#9ea7b8]"
        }`}
    >
      <span
        className={`pointer-events-none mt-0.5 inline-block h-5 w-5 transform rounded-full bg-white shadow-xs transition ${checked
          ? "translate-x-6 rtl:-translate-x-6"
          : "translate-x-0.5 rtl:-translate-x-0.5"
          }`}
      />
    </button>
  );

  return (
    <div className="-m-4 flex min-h-[calc(100vh-4rem)] flex-col bg-[#eef2f6] sm:-m-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-white px-5 py-3 shadow-2xs">
        <div className="flex flex-wrap items-center gap-3">
          <Link
            href="/clients/settings"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <ArrowLeft className="h-3.5 w-3.5 rtl:rotate-180" />
            <span>
              {isAr ? "العودة لإعدادات العملاء" : "Back to Client Settings"}
            </span>
          </Link>
          <h1 className="text-lg font-bold text-slate-900">
            {isAr ? "إعدادات العملاء" : "Clients Settings"}
          </h1>
        </div>
        <div className="flex items-center gap-3">
          <button
            type="button"
            disabled={!isDirty || saving}
            onClick={() => {
              setForm(saved);
              setError(null);
            }}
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

      <div className="flex flex-1 flex-col lg:flex-row">
        <aside className="w-full shrink-0 border-b border-slate-200 bg-white lg:w-64 lg:border-b-0 lg:border-e">
          <div className="flex items-start gap-3 border-e-4 border-[#2b58c8] bg-slate-50/70 px-5 py-4 text-start">
            <Settings className="mt-0.5 h-5 w-5 shrink-0 text-[#2b58c8]" />
            <div>
              <p className="text-sm font-bold text-[#2b58c8]">
                {isAr ? "تهيئة ملف العميل" : "Client Configuration"}
              </p>
              <p className="mt-0.5 text-xs leading-relaxed text-slate-500">
                {isAr
                  ? "ضبط أنواع العملاء، الترقيم التلقائي، والتفاصيل المالية."
                  : "Set up client types, configure auto numbering, and financial details."}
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

            {notice && (
              <div className="inline-flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm font-medium text-emerald-800">
                <CheckCircle2 className="h-4 w-4" />
                <span>{notice}</span>
              </div>
            )}

            <div className="rounded-sm border border-slate-200 bg-white p-6 shadow-xs sm:p-10">
              <h2 className="text-2xl font-bold tracking-tight text-slate-900">
                {isAr ? "تهيئة ملف العميل" : "Client Profile Configuration"}
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                {isAr
                  ? "إعداد أنواع العملاء، الترقيم التلقائي، والحقول المالية."
                  : "Set up client types, configure auto numbering, and manage financial fields."}
              </p>

              {loading ? (
                <div className="flex items-center gap-2 py-12 text-sm text-slate-500">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>{t.common.loading}</span>
                </div>
              ) : (
                <div className="mt-8 space-y-8">
                  {/* Client Type: Both Individual and Business / Business / Individual */}
                  <fieldset>
                    <legend className="mb-2.5 text-sm font-bold text-slate-900">
                      {isAr ? "نوع العميل المسموح" : "Client Type"}
                    </legend>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                      {(
                        [
                          {
                            value: "BOTH" as const,
                            label: isAr
                              ? "الأفراد والشركات معاً"
                              : "Both Individual and Business",
                            desc: isAr
                              ? "عند إضافة عميل، يسمح بتحديد النوع المطلوب (فرد أو شركة)."
                              : "When adding the client, it allows specifying the required type, either individual or business.",
                          },
                          {
                            value: "BUSINESS" as const,
                            label: t.clients.business,
                            desc: isAr
                              ? "ملفات الشركات والمنشآت فقط."
                              : "Company and organization profiles only.",
                          },
                          {
                            value: "INDIVIDUAL" as const,
                            label: t.clients.individual,
                            desc: isAr
                              ? "ملفات العملاء الأفراد فقط."
                              : "Individual customer profiles only.",
                          },
                        ] as const
                      ).map((opt) => {
                        const checked = form.defaultClientType === opt.value;
                        return (
                          <label
                            key={opt.value}
                            className={`flex cursor-pointer items-start gap-3 rounded-lg border-2 p-4 transition ${checked
                              ? "border-emerald-600 bg-emerald-50/40"
                              : "border-slate-200 bg-white hover:border-slate-300"
                              }`}
                          >
                            <input
                              type="radio"
                              name="defaultClientType"
                              checked={checked}
                              onChange={() =>
                                setForm((prev) => ({
                                  ...prev,
                                  defaultClientType: opt.value,
                                }))
                              }
                              className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600"
                            />
                            <div>
                              <p className="text-sm font-bold text-slate-900">
                                {opt.label}
                              </p>
                              <p className="mt-1 text-xs leading-relaxed text-slate-500">
                                {opt.desc}
                              </p>
                            </div>
                          </label>
                        );
                      })}
                    </div>
                  </fieldset>

                  {/* Next Auto-Generated Client Number */}
                  <div>
                    <p className="mb-2.5 text-sm font-bold text-slate-900">
                      {isAr
                        ? "رقم العميل التلقائي القادم"
                        : "Next Auto-Generated Client Number"}
                    </p>
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-stretch">
                      <input
                        type="text"
                        readOnly
                        value={formattedNextClientNumber}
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
                    <p className="mt-2 text-xs text-slate-500">
                      {isAr
                        ? "الرقم الذي سيخصصه النظام للعميل الجديد."
                        : "The number the system will assign to the client."}
                    </p>
                  </div>

                  {/* Financial Details Section matching screenshot word-for-word */}
                  <div>
                    <p className="mb-2.5 text-sm font-bold text-slate-900">
                      {isAr ? "التفاصيل المالية" : "Financial Details"}
                    </p>
                    <div className="divide-y divide-slate-200 overflow-hidden rounded-xs border border-slate-200 bg-white">
                      {/* Opening Balance */}
                      <div className="flex items-start gap-4 px-5 py-4">
                        <div className="mt-1">
                          {renderToggleSwitch(form.clientOpeningBalance, () =>
                            setForm((prev) => ({
                              ...prev,
                              clientOpeningBalance: !prev.clientOpeningBalance,
                            }))
                          )}
                        </div>
                        <div>
                          <p className="text-sm font-semibold text-slate-900">
                            {isAr ? "الرصيد الافتتاحي" : "Opening Balance"}
                          </p>
                          <p className="mt-0.5 text-xs leading-relaxed text-slate-500">
                            {isAr
                              ? "تحديد رصيد افتتاحي عند إنشاء حساب العميل لأول مرة."
                              : "Set an opening balance when creating the client’s account for the first time."}
                          </p>
                        </div>
                      </div>

                      {/* Credit Limit */}
                      <div className="flex items-start gap-4 px-5 py-4">
                        <div className="mt-1">
                          {renderToggleSwitch(form.clientCreditLimit, () =>
                            setForm((prev) => ({
                              ...prev,
                              clientCreditLimit: !prev.clientCreditLimit,
                            }))
                          )}
                        </div>
                        <div>
                          <p className="text-sm font-semibold text-slate-900">
                            {isAr ? "الحد الائتماني" : "Credit Limit"}
                          </p>
                          <p className="mt-0.5 text-xs leading-relaxed text-slate-500">
                            {isAr
                              ? "تخصيص حد ائتماني لإيقاف إصدار فواتير جديدة حتى تسوية المدفوعات المعلقة."
                              : "Assign a credit limit to block new invoices until pending payments are settled."}
                          </p>
                        </div>
                      </div>

                      {/* Credit Period Limit */}
                      <div className="flex items-start gap-4 px-5 py-4">
                        <div className="mt-1">
                          {renderToggleSwitch(form.clientCreditPeriodLimit, () =>
                            setForm((prev) => ({
                              ...prev,
                              clientCreditPeriodLimit:
                                !prev.clientCreditPeriodLimit,
                            }))
                          )}
                        </div>
                        <div>
                          <p className="text-sm font-semibold text-slate-900">
                            {isAr ? "حد فترة الائتمان" : "Credit Period Limit"}
                          </p>
                          <p className="mt-0.5 text-xs leading-relaxed text-slate-500">
                            {isAr
                              ? "تحديد أقصى مدة مسموح بها للعميل لسداد الفواتير. لا يمكن إصدار فواتير جديدة حتى سداد الفواتير المتأخرة."
                              : "Set the maximum period allowed for the client to settle invoices. New invoices cannot be issued until overdue ones are paid."}
                          </p>
                        </div>
                      </div>
                    </div>
                    <p className="mt-2.5 text-xs text-slate-500">
                      {isAr
                        ? "فعّل الحقول المالية لتتبع الأرصدة والائتمان للعملاء."
                        : "Enable financial fields to track balances and credit for clients."}
                    </p>
                  </div>

                  {/* Defaults: Payment Terms / Currency / Country */}
                  <div className="grid grid-cols-1 gap-4 border-t border-slate-100 pt-6 sm:grid-cols-3">
                    <div>
                      <label className="mb-1.5 block text-sm font-semibold text-slate-800">
                        {t.clients.paymentTerms}
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={365}
                        value={form.defaultPaymentTerms}
                        onChange={(e) =>
                          setForm((prev) => ({
                            ...prev,
                            defaultPaymentTerms: Number(e.target.value) || 0,
                          }))
                        }
                        className="w-full rounded-xs border border-slate-200 px-3.5 py-2.5 text-sm focus:border-blue-500 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1.5 block text-sm font-semibold text-slate-800">
                        {t.clients.currency}
                      </label>
                      <select
                        value={form.defaultCurrency}
                        onChange={(e) =>
                          setForm((prev) => ({
                            ...prev,
                            defaultCurrency: e.target.value,
                          }))
                        }
                        className="w-full rounded-xs border border-slate-200 bg-white px-3.5 py-2.5 text-sm focus:border-blue-500 focus:outline-none"
                      >
                        {activeCurrencies.map((c) => (
                          <option key={c.code} value={c.code}>
                            {isAr && c.nameAr
                              ? `${c.nameAr} (${c.code})`
                              : `${c.name} (${c.code})`}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="mb-1.5 block text-sm font-semibold text-slate-800">
                        {isAr ? "الدولة الافتراضية" : "Default Country"}
                      </label>
                      <input
                        type="text"
                        value={form.defaultClientCountry}
                        onChange={(e) =>
                          setForm((prev) => ({
                            ...prev,
                            defaultClientCountry: e.target.value,
                          }))
                        }
                        placeholder="SA"
                        className="w-full rounded-xs border border-slate-200 px-3.5 py-2.5 text-sm focus:border-blue-500 focus:outline-none"
                      />
                    </div>
                  </div>

                  {/* Required Fields */}
                  <div className="space-y-3 border-t border-slate-100 pt-6">
                    <p className="text-sm font-bold text-slate-900">
                      {isAr ? "الحقول الإلزامية للعميل الجديد" : "Required Fields"}
                    </p>
                    {(
                      [
                        {
                          key: "requireClientEmail" as const,
                          label: isAr
                            ? "إلزامية البريد الإلكتروني"
                            : "Require Email Address",
                        },
                        {
                          key: "requireClientPhone" as const,
                          label: isAr
                            ? "إلزامية رقم الهاتف / الجوال"
                            : "Require Phone Number",
                        },
                        {
                          key: "requireBusinessVat" as const,
                          label: isAr
                            ? "إلزامية الرقم الضريبي لعملاء الشركات"
                            : "Require VAT Number for Business Clients",
                        },
                      ] as const
                    ).map((item) => (
                      <div
                        key={item.key}
                        className="flex items-center justify-between gap-4 rounded-xs border border-slate-200 px-4 py-3"
                      >
                        <span className="text-sm font-medium text-slate-800">
                          {item.label}
                        </span>
                        {renderToggleSwitch(form[item.key], () =>
                          setForm((prev) => ({
                            ...prev,
                            [item.key]: !prev[item.key],
                          }))
                        )}
                      </div>
                    ))}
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
                  ? "إعدادات الترقيم التلقائي للعملاء"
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
                  placeholder="CLI-"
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
                  {isAr ? "معاينة رقم العميل القادم" : "Next Client Number Preview"}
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
