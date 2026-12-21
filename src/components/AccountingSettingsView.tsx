"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Save,
  Settings,
  BookOpenCheck,
  SlidersHorizontal,
  CheckCircle2,
  X,
  Loader2,
} from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";
import {
  DEFAULT_ACCOUNTING_SETTINGS,
  formatJournalEntryNumber,
  type AccountingSettingsPayload,
  type AssignmentChoice,
} from "@/lib/accounting";

const ASSIGNMENT_CHOICES: Array<{
  value: AssignmentChoice;
  label: string;
  labelAr: string;
  desc: string;
  descAr: string;
}> = [
  {
    value: "SALES_INVOICES",
    label: "Sales Invoices",
    labelAr: "فواتير المبيعات",
    desc: "Assign from sales invoice accounts and transactions.",
    descAr: "التعيين من حسابات ومعاملات فواتير المبيعات.",
  },
  {
    value: "PURCHASE_INVOICES",
    label: "Purchase Invoices",
    labelAr: "فواتير المشتريات",
    desc: "Assign from purchase invoice accounts and supplier bills.",
    descAr: "التعيين من حسابات فواتير المشتريات ومستحقات الموردين.",
  },
  {
    value: "REQUISITIONS",
    label: "Requisitions",
    labelAr: "طلبات المخزون",
    desc: "Assign from inventory requisitions and stock movements.",
    descAr: "التعيين من طلبات المخزون وحركات المستودعات.",
  },
];

export function AccountingSettingsView() {
  const { locale, t } = useLanguage();
  const isAr = locale === "ar";

  const [activeTab, setActiveTab] = useState<"journal" | "general">("journal");
  const [saved, setSaved] = useState<AccountingSettingsPayload>(
    DEFAULT_ACCOUNTING_SETTINGS
  );
  const [form, setForm] = useState<AccountingSettingsPayload>(
    DEFAULT_ACCOUNTING_SETTINGS
  );

  const [showAutoNumberModal, setShowAutoNumberModal] = useState(false);
  const [draftPrefix, setDraftPrefix] = useState("JRN-");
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
      const res = await fetch("/api/accounting/settings", { cache: "no-store" });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Failed to load accounting settings.");
        return;
      }
      const next = json.settings ?? DEFAULT_ACCOUNTING_SETTINGS;
      setSaved(next);
      setForm(next);
    } catch {
      setError("Network error while loading accounting settings.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadSettings();
  }, [loadSettings]);

  const jc = form.journalConfig;
  const gc = form.generalConfig;

  const isDirty = useMemo(
    () => JSON.stringify(saved) !== JSON.stringify(form),
    [saved, form]
  );

  const formattedNextNumber = useMemo(
    () => formatJournalEntryNumber(jc.prefix, jc.nextNumber, jc.numberPadding),
    [jc.prefix, jc.nextNumber, jc.numberPadding]
  );

  const draftPreview = useMemo(
    () =>
      formatJournalEntryNumber(
        draftPrefix,
        Number(draftNextNumber) || 1,
        Number(draftPadding) || 6
      ),
    [draftPrefix, draftNextNumber, draftPadding]
  );

  const openAutoNumberModal = () => {
    setDraftPrefix(jc.prefix);
    setDraftNextNumber(String(jc.nextNumber));
    setDraftPadding(String(jc.numberPadding));
    setShowAutoNumberModal(true);
  };

  const applyAutoNumberModal = (e: React.FormEvent) => {
    e.preventDefault();
    setForm((prev) => ({
      ...prev,
      journalConfig: {
        ...prev.journalConfig,
        prefix: draftPrefix,
        nextNumber: Math.max(1, Math.floor(Number(draftNextNumber) || 1)),
        numberPadding: Math.max(
          1,
          Math.min(12, Math.floor(Number(draftPadding) || 6))
        ),
      },
    }));
    setShowAutoNumberModal(false);
  };

  const handleSave = async () => {
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/accounting/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ settings: form }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Failed to save accounting settings.");
        return;
      }
      setSaved(json.settings);
      setForm(json.settings);
      setNotice(
        isAr ? "تم حفظ إعدادات المحاسبة بنجاح." : "Accounting settings saved."
      );
      setTimeout(() => setNotice(null), 3000);
    } catch {
      setError("Network error while saving accounting settings.");
    } finally {
      setSaving(false);
    }
  };

  const toggleAssignment = (
    field: "journalAccountsAssignment" | "costCenterAssignment",
    choice: AssignmentChoice
  ) => {
    setForm((prev) => {
      const current = prev.journalConfig[field];
      const exists = current.includes(choice);
      return {
        ...prev,
        journalConfig: {
          ...prev.journalConfig,
          [field]: exists
            ? current.filter((x) => x !== choice)
            : [...current, choice],
        },
      };
    });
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

  const renderCheckboxGroup = (
    field: "journalAccountsAssignment" | "costCenterAssignment",
    values: AssignmentChoice[]
  ) => (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
      {ASSIGNMENT_CHOICES.map((choice) => {
        const selected = values.includes(choice.value);
        return (
          <label
            key={`${field}-${choice.value}`}
            className={`flex cursor-pointer items-start gap-3 rounded-xl border-2 p-4 transition ${
              selected
                ? "border-emerald-600 bg-emerald-50/50"
                : "border-slate-200 bg-white hover:border-slate-300"
            }`}
          >
            <input
              type="checkbox"
              checked={selected}
              onChange={() => toggleAssignment(field, choice.value)}
              className="mt-0.5 h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
            />
            <div>
              <p className="text-sm font-bold text-slate-900">
                {isAr ? choice.labelAr : choice.label}
              </p>
              <p className="mt-0.5 text-xs text-slate-600">
                {isAr ? choice.descAr : choice.desc}
              </p>
            </div>
          </label>
        );
      })}
    </div>
  );

  return (
    <div className="-m-4 flex min-h-[calc(100vh-4rem)] flex-col bg-[#eef2f6] sm:-m-6">
      {/* Top Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-white px-5 py-3 shadow-2xs">
        <div className="flex flex-wrap items-center gap-3">
          <Link
            href="/accounting/settings"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <ArrowLeft className="h-3.5 w-3.5 rtl:rotate-180" />
            <span>
              {isAr ? "العودة إلى إعدادات المحاسبة" : "Back to Accounting Settings"}
            </span>
          </Link>
          <h1 className="text-lg font-bold text-slate-900">
            {isAr ? "إعدادات المحاسبة العامة" : "General Accounting Settings"}
          </h1>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            disabled={!isDirty || saving}
            onClick={() => setForm(saved)}
            className="px-4 py-2 text-sm font-semibold text-slate-700 transition hover:text-slate-900 disabled:opacity-40"
          >
            {isAr ? "تجاهل" : "Discard"}
          </button>
          <button
            type="button"
            disabled={saving || loading}
            onClick={() => void handleSave()}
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

      {/* Main Two-Column Body */}
      <div className="flex flex-1 flex-col lg:flex-row">
        {/* Left Navigation Sidebar */}
        <aside className="w-full shrink-0 border-b border-slate-200 bg-white lg:w-64 lg:border-b-0 lg:border-e">
          <button
            type="button"
            onClick={() => setActiveTab("journal")}
            className={`flex w-full items-start gap-3 px-5 py-4 text-start transition ${
              activeTab === "journal"
                ? "border-e-4 border-[#2b58c8] bg-slate-50/70"
                : "border-b border-slate-100 hover:bg-slate-50/50"
            }`}
          >
            <BookOpenCheck
              className={`mt-0.5 h-5 w-5 shrink-0 ${
                activeTab === "journal" ? "text-[#2b58c8]" : "text-slate-500"
              }`}
            />
            <div>
              <p
                className={`text-sm font-bold ${
                  activeTab === "journal" ? "text-[#2b58c8]" : "text-slate-800"
                }`}
              >
                {isAr ? "تهيئة القيود اليومية" : "Journal Entry Configuration"}
              </p>
              <p className="mt-0.5 text-xs leading-relaxed text-slate-500">
                {isAr
                  ? "ضبط الترقيم التلقائي وسعر الصرف وتعيين الحسابات ومراكز التكلفة."
                  : "Configure numbering, currency conversion rate, journal accounts, and cost centers."}
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("general")}
            className={`flex w-full items-start gap-3 px-5 py-4 text-start transition ${
              activeTab === "general"
                ? "border-e-4 border-[#2b58c8] bg-slate-50/70"
                : "hover:bg-slate-50/50"
            }`}
          >
            <SlidersHorizontal
              className={`mt-0.5 h-5 w-5 shrink-0 ${
                activeTab === "general" ? "text-[#2b58c8]" : "text-slate-500"
              }`}
            />
            <div>
              <p
                className={`text-sm font-bold ${
                  activeTab === "general" ? "text-[#2b58c8]" : "text-slate-800"
                }`}
              >
                {isAr ? "الإعدادات المحاسبية العامة" : "General Accounting"}
              </p>
              <p className="mt-0.5 text-xs leading-relaxed text-slate-500">
                {isAr
                  ? "السنة المالية وأساس المحاسبة والترحيل التلقائي."
                  : "Fiscal year start, accounting basis, and automatic posting."}
              </p>
            </div>
          </button>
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
              {loading ? (
                <div className="flex items-center gap-2 py-12 text-sm text-slate-500">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>{t.common.loading}</span>
                </div>
              ) : activeTab === "journal" ? (
                <>
                  <h2 className="text-2xl font-bold tracking-tight text-slate-900">
                    {isAr ? "تهيئة القيود اليومية" : "Journal Entry Configuration"}
                  </h2>
                  <p className="mt-1 text-sm text-slate-600">
                    {isAr
                      ? "ضبط حالة القيود، الترقيم التلقائي، إظهار سعر تحويل العملة، وتعيين حسابات القيود ومراكز التكلفة."
                      : "Configure journal entry status, auto numbering, currency conversion rate visibility, journal accounts, and cost center assignment."}
                  </p>

                  <div className="mt-8 space-y-8">
                    {/* Enable / Disable */}
                    <div>
                      <p className="mb-2.5 text-sm font-bold text-slate-900">
                        {isAr ? "حالة القيود اليومية" : "Journal Entry Status"}
                      </p>
                      {renderSwitch(
                        jc.enabled,
                        () =>
                          setForm((prev) => ({
                            ...prev,
                            journalConfig: {
                              ...prev.journalConfig,
                              enabled: !prev.journalConfig.enabled,
                            },
                          })),
                        isAr ? "مفعّل" : "Enabled",
                        isAr ? "معطّل" : "Disabled"
                      )}
                      <p className="mt-2 text-xs leading-relaxed text-slate-500">
                        {isAr
                          ? "تفعيل أو تعطيل إنشاء وإدارة القيود اليومية."
                          : "Enable or disable creating and managing journal entries."}
                      </p>
                    </div>

                    {/* Number (Auto Number Settings) */}
                    <div>
                      <p className="mb-2.5 text-sm font-bold text-slate-900">
                        {isAr
                          ? "رقم القيد التلقائي القادم"
                          : "Next Auto-Generated Journal Number"}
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
                      <p className="mt-2 text-xs leading-relaxed text-slate-500">
                        {isAr
                          ? "الرقم الذي سيخصصه النظام تلقائياً لقيد اليومية القادم."
                          : "The number the system will assign to the next journal entry."}
                      </p>
                    </div>

                    {/* Currency Conversion Rate Show / Hide */}
                    <div>
                      <p className="mb-2.5 text-sm font-bold text-slate-900">
                        {isAr ? "سعر تحويل العملة" : "Currency Conversion Rate"}
                      </p>
                      {renderSwitch(
                        jc.showCurrencyConversionRate,
                        () =>
                          setForm((prev) => ({
                            ...prev,
                            journalConfig: {
                              ...prev.journalConfig,
                              showCurrencyConversionRate:
                                !prev.journalConfig.showCurrencyConversionRate,
                            },
                          })),
                        isAr ? "إظهار" : "Show",
                        isAr ? "إخفاء" : "Hide"
                      )}
                      <p className="mt-2 text-xs leading-relaxed text-slate-500">
                        {isAr
                          ? "إظهار أو إخفاء حقل سعر تحويل العملة داخل شاشة القيد اليومي."
                          : "Show or hide the currency conversion rate field in journal entries."}
                      </p>
                    </div>

                    {/* Journal Accounts Assignment (Multi-Select) */}
                    <fieldset className="space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <legend className="text-sm font-bold text-slate-900">
                            {isAr
                              ? "تعيين حسابات القيود"
                              : "Journal Accounts Assignment"}
                          </legend>
                          <p className="mt-0.5 text-xs text-slate-500">
                            {isAr
                              ? "يمكنك تفعيل خيار واحد أو الكل أو إيقاف الكل:"
                              : "Select one, all, or leave all off:"}
                          </p>
                        </div>
                        <div className="flex items-center gap-2 text-xs font-semibold">
                          <button
                            type="button"
                            onClick={() =>
                              setForm((prev) => ({
                                ...prev,
                                journalConfig: {
                                  ...prev.journalConfig,
                                  journalAccountsAssignment: ASSIGNMENT_CHOICES.map(
                                    (c) => c.value
                                  ),
                                },
                              }))
                            }
                            className="text-emerald-700 hover:underline"
                          >
                            {isAr ? "تحديد الكل" : "Select All"}
                          </button>
                          <span className="text-slate-300">|</span>
                          <button
                            type="button"
                            onClick={() =>
                              setForm((prev) => ({
                                ...prev,
                                journalConfig: {
                                  ...prev.journalConfig,
                                  journalAccountsAssignment: [],
                                },
                              }))
                            }
                            className="text-slate-500 hover:underline"
                          >
                            {isAr ? "إلغاء الكل" : "Clear All"}
                          </button>
                        </div>
                      </div>
                      {renderCheckboxGroup(
                        "journalAccountsAssignment",
                        jc.journalAccountsAssignment
                      )}
                    </fieldset>

                    {/* Cost Center Assignment (Multi-Select) */}
                    <fieldset className="space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <legend className="text-sm font-bold text-slate-900">
                            {isAr ? "تعيين مراكز التكلفة" : "Cost Center Assignment"}
                          </legend>
                          <p className="mt-0.5 text-xs text-slate-500">
                            {isAr
                              ? "يمكنك تفعيل خيار واحد أو الكل أو إيقاف الكل:"
                              : "Select one, all, or leave all off:"}
                          </p>
                        </div>
                        <div className="flex items-center gap-2 text-xs font-semibold">
                          <button
                            type="button"
                            onClick={() =>
                              setForm((prev) => ({
                                ...prev,
                                journalConfig: {
                                  ...prev.journalConfig,
                                  costCenterAssignment: ASSIGNMENT_CHOICES.map(
                                    (c) => c.value
                                  ),
                                },
                              }))
                            }
                            className="text-emerald-700 hover:underline"
                          >
                            {isAr ? "تحديد الكل" : "Select All"}
                          </button>
                          <span className="text-slate-300">|</span>
                          <button
                            type="button"
                            onClick={() =>
                              setForm((prev) => ({
                                ...prev,
                                journalConfig: {
                                  ...prev.journalConfig,
                                  costCenterAssignment: [],
                                },
                              }))
                            }
                            className="text-slate-500 hover:underline"
                          >
                            {isAr ? "إلغاء الكل" : "Clear All"}
                          </button>
                        </div>
                      </div>
                      {renderCheckboxGroup(
                        "costCenterAssignment",
                        jc.costCenterAssignment
                      )}
                    </fieldset>

                    {/* Additional Journal Rules */}
                    <div className="grid grid-cols-1 gap-6 border-t border-slate-100 pt-6 sm:grid-cols-2">
                      <div>
                        <p className="mb-2.5 text-sm font-bold text-slate-900">
                          {isAr ? "التحقق من توازن القيد" : "Require Balanced Entry"}
                        </p>
                        {renderSwitch(
                          jc.requireBalancedEntry,
                          () =>
                            setForm((prev) => ({
                              ...prev,
                              journalConfig: {
                                ...prev.journalConfig,
                                requireBalancedEntry:
                                  !prev.journalConfig.requireBalancedEntry,
                              },
                            })),
                          isAr ? "مفعّل" : "Enabled",
                          isAr ? "معطّل" : "Disabled"
                        )}
                      </div>

                      <div>
                        <p className="mb-2.5 text-sm font-bold text-slate-900">
                          {isAr ? "التعديل اليدوي للقيود" : "Allow Manual Editing"}
                        </p>
                        {renderSwitch(
                          jc.allowManualEditing,
                          () =>
                            setForm((prev) => ({
                              ...prev,
                              journalConfig: {
                                ...prev.journalConfig,
                                allowManualEditing:
                                  !prev.journalConfig.allowManualEditing,
                              },
                            })),
                          isAr ? "مسموح" : "Allowed",
                          isAr ? "معطّل" : "Disabled"
                        )}
                      </div>
                    </div>

                    <div>
                      <label className="mb-2 block text-sm font-bold text-slate-900">
                        {isAr ? "الحالة الافتراضية للقيد" : "Default Journal Status"}
                      </label>
                      <select
                        value={jc.defaultStatus}
                        onChange={(e) =>
                          setForm((prev) => ({
                            ...prev,
                            journalConfig: {
                              ...prev.journalConfig,
                              defaultStatus: e.target.value as "POSTED" | "DRAFT",
                            },
                          }))
                        }
                        className="w-full max-w-xs rounded-xs border border-slate-200 bg-white px-3 py-2.5 text-sm"
                      >
                        <option value="POSTED">{isAr ? "مرحل" : "Posted"}</option>
                        <option value="DRAFT">{isAr ? "مسودة" : "Draft"}</option>
                      </select>
                    </div>
                  </div>
                </>
              ) : (
                <>
                  <h2 className="text-2xl font-bold tracking-tight text-slate-900">
                    {isAr ? "الإعدادات المحاسبية العامة" : "General Accounting"}
                  </h2>
                  <p className="mt-1 text-sm text-slate-600">
                    {isAr
                      ? "ضبط بداية السنة المالية وأساس المحاسبة وخيارات الترحيل التلقائي."
                      : "Configure fiscal year start, accounting basis, and automatic posting preferences."}
                  </p>

                  <div className="mt-8 space-y-6">
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <div>
                        <label className="mb-2 block text-sm font-bold text-slate-900">
                          {isAr ? "شهر بداية السنة المالية" : "Fiscal Year Start Month"}
                        </label>
                        <select
                          value={gc.fiscalYearStartMonth}
                          onChange={(e) =>
                            setForm((prev) => ({
                              ...prev,
                              generalConfig: {
                                ...prev.generalConfig,
                                fiscalYearStartMonth: Number(e.target.value) || 1,
                              },
                            }))
                          }
                          className="w-full rounded-xs border border-slate-200 bg-white px-3 py-2.5 text-sm"
                        >
                          {Array.from({ length: 12 }, (_, idx) => idx + 1).map(
                            (m) => (
                              <option key={m} value={m}>
                                {new Date(2026, m - 1, 1).toLocaleString(
                                  isAr ? "ar" : "en",
                                  { month: "long" }
                                )}
                              </option>
                            )
                          )}
                        </select>
                      </div>

                      <div>
                        <label className="mb-2 block text-sm font-bold text-slate-900">
                          {isAr ? "أساس المحاسبة" : "Accounting Method"}
                        </label>
                        <select
                          value={gc.accountingMethod}
                          onChange={(e) =>
                            setForm((prev) => ({
                              ...prev,
                              generalConfig: {
                                ...prev.generalConfig,
                                accountingMethod: e.target.value as
                                  | "ACCRUAL"
                                  | "CASH",
                              },
                            }))
                          }
                          className="w-full rounded-xs border border-slate-200 bg-white px-3 py-2.5 text-sm"
                        >
                          <option value="ACCRUAL">
                            {isAr ? "أساس الاستحقاق" : "Accrual Basis"}
                          </option>
                          <option value="CASH">
                            {isAr ? "الأساس النقدي" : "Cash Basis"}
                          </option>
                        </select>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <div>
                        <p className="mb-2 text-sm font-bold text-slate-900">
                          {isAr ? "الترحيل التلقائي للمبيعات" : "Auto-Post Sales"}
                        </p>
                        {renderSwitch(
                          gc.autoPostFromSales,
                          () =>
                            setForm((prev) => ({
                              ...prev,
                              generalConfig: {
                                ...prev.generalConfig,
                                autoPostFromSales:
                                  !prev.generalConfig.autoPostFromSales,
                              },
                            })),
                          isAr ? "مفعّل" : "Enabled",
                          isAr ? "معطّل" : "Disabled"
                        )}
                      </div>

                      <div>
                        <p className="mb-2 text-sm font-bold text-slate-900">
                          {isAr ? "الترحيل التلقائي للمشتريات" : "Auto-Post Purchases"}
                        </p>
                        {renderSwitch(
                          gc.autoPostFromPurchases,
                          () =>
                            setForm((prev) => ({
                              ...prev,
                              generalConfig: {
                                ...prev.generalConfig,
                                autoPostFromPurchases:
                                  !prev.generalConfig.autoPostFromPurchases,
                              },
                            })),
                          isAr ? "مفعّل" : "Enabled",
                          isAr ? "معطّل" : "Disabled"
                        )}
                      </div>

                      <div>
                        <p className="mb-2 text-sm font-bold text-slate-900">
                          {isAr ? "الترحيل التلقائي للمصروفات" : "Auto-Post Expenses"}
                        </p>
                        {renderSwitch(
                          gc.autoPostFromExpenses,
                          () =>
                            setForm((prev) => ({
                              ...prev,
                              generalConfig: {
                                ...prev.generalConfig,
                                autoPostFromExpenses:
                                  !prev.generalConfig.autoPostFromExpenses,
                              },
                            })),
                          isAr ? "مفعّل" : "Enabled",
                          isAr ? "معطّل" : "Disabled"
                        )}
                      </div>

                      <div>
                        <p className="mb-2 text-sm font-bold text-slate-900">
                          {isAr ? "السماح بقيود بتاريخ سابق" : "Allow Backdated Entries"}
                        </p>
                        {renderSwitch(
                          gc.allowBackdatedEntries,
                          () =>
                            setForm((prev) => ({
                              ...prev,
                              generalConfig: {
                                ...prev.generalConfig,
                                allowBackdatedEntries:
                                  !prev.generalConfig.allowBackdatedEntries,
                              },
                            })),
                          isAr ? "مسموح" : "Allowed",
                          isAr ? "معطّل" : "Disabled"
                        )}
                      </div>
                    </div>
                  </div>
                </>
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
                {isAr ? "إعدادات الترقيم التلقائي للقيود" : "Auto Number Settings"}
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
                  placeholder={isAr ? "مثال: JRN-" : "e.g. JRN- (or leave blank)"}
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
                  {isAr ? "معاينة الرقم القادم" : "Next Journal Number Preview"}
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
