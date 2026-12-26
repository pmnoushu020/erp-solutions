"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Save,
  Settings,
  ExternalLink,
  ReceiptText,
  Truck,
  Plus,
  Pencil,
  Trash2,
  X,
  CheckCircle2,
  Loader2,
} from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";
import { useWorkspace } from "@/components/WorkspaceProvider";
import { formatCurrency } from "@/lib/format";

interface ShippingOptionRecord {
  id: string;
  name: string;
  nameAr: string | null;
  optionType: "SHIPPING" | "COD_FEE";
  fee: string | number;
  taxRate: string | number;
  taxLabel: string | null;
  account: string;
  description: string | null;
  isActive: boolean;
}

interface TaxCodeOption {
  id: string;
  name: string;
  nameAr: string | null;
  rate: string | number;
  taxCategory: string;
}

const DEFAULT_ACCOUNTS = [
  "Shipping Income",
  "Delivery Revenue",
  "Freight & Handling Revenue",
  "COD Fees Income",
  "Sales Revenue",
  "Other Operating Income",
];

const BUILTIN_TAX_PRESETS = [
  { label: "Standard VAT (15%)", rate: "15" },
  { label: "Zero-Rated (0%)", rate: "0" },
  { label: "VAT Exempt (0%)", rate: "0" },
  { label: "Reduced Rate (5%)", rate: "5" },
];

export default function ShippingDeliverySettingsPage() {
  const { t, locale } = useLanguage();
  const { workspace, arabicEnabled } = useWorkspace();
  const isAr = locale === "ar";
  const currency = workspace.defaultCurrency || "SAR";

  const [activeTab, setActiveTab] = useState<"config" | "options">("config");

  // Saved snapshot for Discard
  const [savedEnabled, setSavedEnabled] = useState(true);
  const [savedCodOptionId, setSavedCodOptionId] = useState("");

  // Editable config state
  const [shippingEnabled, setShippingEnabled] = useState(true);
  const [codFeeOptionId, setCodFeeOptionId] = useState("");

  const [options, setOptions] = useState<ShippingOptionRecord[]>([]);
  const [taxCodes, setTaxCodes] = useState<TaxCodeOption[]>([]);

  const [loading, setLoading] = useState(true);
  const [savingConfig, setSavingConfig] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Add / Edit Shipping Option Modal
  const [showOptionModal, setShowOptionModal] = useState(false);
  const [editingOptionId, setEditingOptionId] = useState<string | null>(null);
  const [optName, setOptName] = useState("");
  const [optNameAr, setOptNameAr] = useState("");
  const [optType, setOptType] = useState<"SHIPPING" | "COD_FEE">("SHIPPING");
  const [optFee, setOptFee] = useState("0");
  const [optTaxRate, setOptTaxRate] = useState(
    String(Number(workspace.defaultTaxRate ?? 15))
  );
  const [optTaxLabel, setOptTaxLabel] = useState("Standard VAT (15%)");
  const [optAccount, setOptAccount] = useState(DEFAULT_ACCOUNTS[0]);
  const [customAccount, setCustomAccount] = useState("");
  const [optDescription, setOptDescription] = useState("");
  const [optActive, setOptActive] = useState(true);
  const [savingOption, setSavingOption] = useState(false);

  const loadShipping = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/sales-settings/shipping", {
        cache: "no-store",
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to load shipping settings.");
        return;
      }
      const enabled = Boolean(data.shippingEnabled);
      const codId = data.codFeeOptionId ?? "";
      setSavedEnabled(enabled);
      setShippingEnabled(enabled);
      setSavedCodOptionId(codId);
      setCodFeeOptionId(codId);
      setOptions(Array.isArray(data.options) ? data.options : []);
      setTaxCodes(Array.isArray(data.taxCodes) ? data.taxCodes : []);
    } catch {
      setError("Network error while loading shipping settings.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadShipping();
  }, [loadShipping]);

  const showNotice = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice(null), 3000);
  };

  const isConfigDirty =
    shippingEnabled !== savedEnabled || codFeeOptionId !== savedCodOptionId;

  const handleDiscard = () => {
    setShippingEnabled(savedEnabled);
    setCodFeeOptionId(savedCodOptionId);
    setError(null);
  };

  const handleSaveConfig = async () => {
    setSavingConfig(true);
    setError(null);
    try {
      const res = await fetch("/api/sales-settings/shipping", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          shippingEnabled,
          codFeeOptionId: codFeeOptionId || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to save shipping configuration.");
        return;
      }
      setSavedEnabled(Boolean(data.shippingEnabled));
      setSavedCodOptionId(data.codFeeOptionId ?? "");
      showNotice(
        isAr
          ? "تم حفظ إعدادات الشحن والتوصيل."
          : "Shipping & delivery settings saved."
      );
    } catch {
      setError("Network error while saving shipping configuration.");
    } finally {
      setSavingConfig(false);
    }
  };

  const openAddOptionModal = (defaultType: "SHIPPING" | "COD_FEE" = "SHIPPING") => {
    setEditingOptionId(null);
    setOptName("");
    setOptNameAr("");
    setOptType(defaultType);
    setOptFee("0");
    const defaultRate = String(Number(workspace.defaultTaxRate ?? 15));
    setOptTaxRate(defaultRate);
    setOptTaxLabel(`Standard VAT (${defaultRate}%)`);
    setOptAccount(
      defaultType === "COD_FEE" ? "COD Fees Income" : DEFAULT_ACCOUNTS[0]
    );
    setCustomAccount("");
    setOptDescription("");
    setOptActive(true);
    setError(null);
    setShowOptionModal(true);
  };

  const openEditOptionModal = (opt: ShippingOptionRecord) => {
    setEditingOptionId(opt.id);
    setOptName(opt.name);
    setOptNameAr(opt.nameAr ?? "");
    setOptType(opt.optionType);
    setOptFee(String(Number(opt.fee)));
    setOptTaxRate(String(Number(opt.taxRate)));
    setOptTaxLabel(opt.taxLabel ?? `Tax (${Number(opt.taxRate)}%)`);
    if (DEFAULT_ACCOUNTS.includes(opt.account)) {
      setOptAccount(opt.account);
      setCustomAccount("");
    } else {
      setOptAccount("__CUSTOM__");
      setCustomAccount(opt.account);
    }
    setOptDescription(opt.description ?? "");
    setOptActive(Boolean(opt.isActive));
    setError(null);
    setShowOptionModal(true);
  };

  const handleSaveOption = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!optName.trim()) {
      setError(
        isAr
          ? "يرجى إدخال اسم خيار الشحن."
          : "Please enter a shipping option name."
      );
      return;
    }

    const resolvedAccount =
      optAccount === "__CUSTOM__"
        ? customAccount.trim() || DEFAULT_ACCOUNTS[0]
        : optAccount;

    setSavingOption(true);
    setError(null);
    try {
      const url = editingOptionId
        ? `/api/sales-settings/shipping/options/${editingOptionId}`
        : "/api/sales-settings/shipping/options";
      const method = editingOptionId ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: optName.trim(),
          nameAr: optNameAr.trim() || null,
          optionType: optType,
          fee: Number(optFee) || 0,
          taxRate: Number(optTaxRate) || 0,
          taxLabel: optTaxLabel.trim() || null,
          account: resolvedAccount,
          description: optDescription.trim() || null,
          isActive: optActive,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to save shipping option.");
        return;
      }

      setShowOptionModal(false);
      await loadShipping();
      showNotice(
        editingOptionId
          ? isAr
            ? "تم تحديث خيار الشحن."
            : "Shipping option updated."
          : isAr
            ? "تمت إضافة خيار الشحن."
            : "Shipping option added."
      );
    } catch {
      setError("Network error while saving shipping option.");
    } finally {
      setSavingOption(false);
    }
  };

  const handleDeleteOption = async (id: string) => {
    if (
      !window.confirm(
        isAr
          ? "هل تريد حذف خيار الشحن هذا؟"
          : "Delete this shipping option?"
      )
    ) {
      return;
    }
    setError(null);
    try {
      const res = await fetch(`/api/sales-settings/shipping/options/${id}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(data.error || "Failed to delete shipping option.");
        return;
      }
      await loadShipping();
      showNotice(isAr ? "تم حذف خيار الشحن." : "Shipping option deleted.");
    } catch {
      setError("Network error while deleting shipping option.");
    }
  };

  const selectedCodOption = options.find((o) => o.id === codFeeOptionId) ?? null;

  const taxChoices =
    taxCodes.length > 0
      ? taxCodes.map((tc) => ({
          label: `${isAr && tc.nameAr ? tc.nameAr : tc.name} (${Number(tc.rate)}%)`,
          rate: String(Number(tc.rate)),
        }))
      : BUILTIN_TAX_PRESETS;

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
            {isAr
              ? "إعدادات الشحن والتوصيل"
              : "Shipping & Delivery Settings"}
          </h1>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            disabled={!isConfigDirty || savingConfig}
            onClick={handleDiscard}
            className="px-4 py-2 text-sm font-semibold text-slate-700 transition hover:text-slate-900 disabled:opacity-40"
          >
            {isAr ? "تجاهل" : "Discard"}
          </button>
          <button
            type="button"
            disabled={savingConfig || loading}
            onClick={handleSaveConfig}
            className="inline-flex items-center gap-2 rounded-xs bg-[#5cb071] px-5 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-[#4ea063] disabled:opacity-60"
          >
            {savingConfig ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Save className="h-4 w-4" />
            )}
            <span>{savingConfig ? t.common.saving : t.common.save}</span>
          </button>
        </div>
      </div>

      {/* Main Two-Column Body matching screenshot */}
      <div className="flex flex-1 flex-col lg:flex-row">
        {/* Left Navigation Sidebar */}
        <aside className="w-full shrink-0 border-b border-slate-200 bg-white lg:w-64 lg:border-b-0 lg:border-e">
          <button
            type="button"
            onClick={() => setActiveTab("config")}
            className={`flex w-full items-start gap-3 border-e-4 px-5 py-4 text-start transition ${
              activeTab === "config"
                ? "border-[#2b58c8] bg-slate-50/70"
                : "border-transparent hover:bg-slate-50"
            }`}
          >
            <ReceiptText
              className={`mt-0.5 h-5 w-5 shrink-0 ${
                activeTab === "config" ? "text-[#2b58c8]" : "text-slate-400"
              }`}
            />
            <div>
              <p
                className={`text-sm font-bold ${
                  activeTab === "config" ? "text-[#2b58c8]" : "text-slate-800"
                }`}
              >
                {isAr ? "إعدادات الشحن" : "Shipping Configuration"}
              </p>
              <p className="mt-0.5 text-xs leading-relaxed text-slate-500">
                {isAr
                  ? "تحديد خيارات الشحن والرسوم وقواعد المناولة والدفع عند الاستلام."
                  : "Define shipping options, fees, handling rules, and COD payment option."}
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("options")}
            className={`flex w-full items-start gap-3 border-e-4 border-t border-slate-100 px-5 py-4 text-start transition ${
              activeTab === "options"
                ? "border-e-[#2b58c8] bg-slate-50/70"
                : "border-e-transparent hover:bg-slate-50"
            }`}
          >
            <Truck
              className={`mt-0.5 h-5 w-5 shrink-0 ${
                activeTab === "options" ? "text-[#2b58c8]" : "text-slate-400"
              }`}
            />
            <div>
              <p
                className={`text-sm font-bold ${
                  activeTab === "options" ? "text-[#2b58c8]" : "text-slate-800"
                }`}
              >
                {isAr ? "خيارات الشحن" : "Shipping Options"}
              </p>
              <p className="mt-0.5 text-xs leading-relaxed text-slate-500">
                {isAr
                  ? "إضافة وإدارة طرق الشحن والرسوم والضريبة والحساب المحاسبي."
                  : "Add shipping methods with fees, tax, account, and description."}
              </p>
            </div>
          </button>
        </aside>

        {/* Right Panel */}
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

            {activeTab === "config" ? (
              <div className="rounded-sm border border-slate-200 bg-white p-6 shadow-xs sm:p-10">
                <h2 className="text-2xl font-bold tracking-tight text-slate-900">
                  {isAr ? "إعدادات الشحن" : "Shipping Configuration"}
                </h2>
                <p className="mt-1 text-sm text-slate-600">
                  {isAr
                    ? "تحديد خيارات الشحن والرسوم وقواعد المناولة وخيار الدفع عند الاستلام."
                    : "Define shipping options, fees, handling rules, and COD payment option."}
                </p>

                <div className="mt-8 space-y-8">
                  {/* Shipping & Delivery Options Enable/Disable Row */}
                  <div>
                    <p className="mb-2.5 text-sm font-bold text-slate-900">
                      {isAr
                        ? "خيارات الشحن والتوصيل"
                        : "Shipping & Delivery Options"}
                    </p>
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-stretch">
                      <div className="flex flex-1 items-center gap-3 rounded-xs border border-slate-200 bg-white px-4 py-3">
                        <button
                          type="button"
                          role="switch"
                          aria-checked={shippingEnabled}
                          onClick={() => setShippingEnabled((prev) => !prev)}
                          className={`relative inline-flex h-6 w-12 shrink-0 cursor-pointer rounded-full transition-colors ${
                            shippingEnabled ? "bg-[#8eb858]" : "bg-slate-300"
                          }`}
                        >
                          <span
                            className={`pointer-events-none mt-0.5 inline-block h-5 w-5 transform rounded-full bg-white shadow-xs transition ${
                              shippingEnabled
                                ? "translate-x-6 rtl:-translate-x-6"
                                : "translate-x-0.5 rtl:-translate-x-0.5"
                            }`}
                          />
                        </button>
                        <span className="text-sm font-medium text-slate-800">
                          {shippingEnabled
                            ? t.salesSettings.invoicingForm.enabled
                            : t.salesSettings.invoicingForm.disabled}
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={() => setActiveTab("options")}
                        className="inline-flex items-center justify-center gap-2 rounded-xs bg-[#e9edf5] px-5 py-3 text-sm font-bold text-slate-900 transition hover:bg-[#dce3f0]"
                      >
                        <Settings className="h-4 w-4" />
                        <span>
                          {isAr ? "إدارة الخيارات" : "Manage Options"}
                        </span>
                        <ExternalLink className="h-3.5 w-3.5 text-slate-600" />
                      </button>
                    </div>
                    <p className="mt-2.5 text-xs leading-relaxed text-slate-500">
                      {isAr
                        ? "فعّل خيارات الشحن والتوصيل لتحديد كيفية شحن البضائع بما في ذلك أسماء الطرق والرسوم والضريبة والحسابات المحاسبية."
                        : "Enable shipping and delivery options to define how goods are shipped, including method names, fees, and handling rules. Use this to customize order fulfillment based on your sales workflow."}
                    </p>
                  </div>

                  {/* Cash on Delivery Fees Row */}
                  <div>
                    <p className="mb-2.5 text-sm font-bold text-slate-900">
                      {isAr
                        ? "رسوم الدفع عند الاستلام"
                        : "Cash on Delivery Fees"}
                    </p>
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-stretch">
                      <select
                        value={codFeeOptionId}
                        onChange={(e) => setCodFeeOptionId(e.target.value)}
                        className="flex-1 rounded-xs border border-slate-200 bg-white px-4 py-3 text-sm text-slate-800 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                      >
                        <option value="">
                          {isAr ? "اختر بنداً" : "Select Item"}
                        </option>
                        {options.map((opt) => (
                          <option key={opt.id} value={opt.id}>
                            {isAr && opt.nameAr ? opt.nameAr : opt.name} —{" "}
                            {formatCurrency(opt.fee, currency, locale)} (
                            {Number(opt.taxRate)}% VAT)
                          </option>
                        ))}
                      </select>

                      <button
                        type="button"
                        onClick={() => {
                          if (selectedCodOption) {
                            openEditOptionModal(selectedCodOption);
                          } else {
                            openAddOptionModal("COD_FEE");
                          }
                        }}
                        className={`inline-flex items-center justify-center gap-2 rounded-xs px-5 py-3 text-sm font-bold transition ${
                          selectedCodOption
                            ? "bg-[#e9edf5] text-slate-900 hover:bg-[#dce3f0]"
                            : "bg-slate-100 text-slate-500 hover:bg-slate-200 hover:text-slate-800"
                        }`}
                      >
                        <Settings className="h-4 w-4" />
                        <span>
                          {selectedCodOption
                            ? isAr
                              ? "إدارة البند"
                              : "Manage Item"
                            : isAr
                              ? "+ إضافة بند"
                              : "Add COD Fee"}
                        </span>
                        <ExternalLink className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <p className="mt-2.5 text-xs leading-relaxed text-slate-500">
                      {isAr
                        ? "لتهيئة رسوم الدفع عند الاستلام، أضف أولاً بند خدمة (مثل «رسوم الدفع عند الاستلام») ثم اختره من القائمة المنسدلة أعلاه."
                        : "To configure Cash on Delivery fees, first define a service item (e.g., “COD Fees”), then select it here from the dropdown list. To apply it, add it in your invoice form like any regular product or service. Once the invoice is saved, it will appear as “COD Fees” below the subtotal on the invoice preview or printed receipt."}
                    </p>
                  </div>
                </div>
              </div>
            ) : (
              /* Shipping Options Tab: Add / Edit / Delete with Fees, Tax, Account, Description */
              <div className="rounded-sm border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
                  <div>
                    <h2 className="text-xl font-bold text-slate-900">
                      {isAr ? "خيارات الشحن والتوصيل" : "Shipping Options"}
                    </h2>
                    <p className="mt-0.5 text-sm text-slate-500">
                      {isAr
                        ? "أضف خيارات الشحن مع الرسوم والضريبة والحساب المحاسبي والوصف."
                        : "Add shipping methods and COD fee items with fees, tax, account, and description."}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => openAddOptionModal("SHIPPING")}
                    className="inline-flex items-center gap-1.5 rounded-sm bg-[#5cb071] px-4 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-[#4ea063]"
                  >
                    <Plus className="h-4 w-4" strokeWidth={2.5} />
                    <span>
                      {isAr ? "إضافة خيار شحن" : "Add Shipping Option"}
                    </span>
                  </button>
                </div>

                {loading ? (
                  <div className="py-10 text-center text-sm text-slate-500">
                    {t.common.loading}
                  </div>
                ) : options.length === 0 ? (
                  <div className="py-12 text-center">
                    <Truck className="mx-auto h-10 w-10 text-slate-300" />
                    <p className="mt-3 text-base font-bold text-slate-900">
                      {isAr
                        ? "لم يتم إضافة خيارات شحن بعد"
                        : "No Shipping Options Added Yet"}
                    </p>
                    <p className="mt-1 text-sm text-slate-500">
                      {isAr
                        ? "انقر على «إضافة خيار شحن» لإضافة طريقة شحن مع الرسوم والضريبة والحساب."
                        : "Click “Add Shipping Option” to configure fees, tax, account, and description."}
                    </p>
                  </div>
                ) : (
                  <div className="mt-5 overflow-x-auto rounded-lg border border-slate-200">
                    <table className="w-full min-w-[740px] border-collapse text-sm">
                      <thead>
                        <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-600">
                          <th className="px-4 py-3 text-start">
                            {isAr ? "الاسم" : "Name"}
                          </th>
                          <th className="px-4 py-3 text-start">
                            {isAr ? "النوع" : "Type"}
                          </th>
                          <th className="px-4 py-3 text-end">
                            {isAr ? "الرسوم" : "Fees"}
                          </th>
                          <th className="px-4 py-3 text-end">
                            {isAr ? "الضريبة" : "Tax"}
                          </th>
                          <th className="px-4 py-3 text-start">
                            {isAr ? "الحساب" : "Account"}
                          </th>
                          <th className="px-4 py-3 text-center">
                            {isAr ? "الحالة" : "Status"}
                          </th>
                          <th className="px-4 py-3 text-end">
                            {t.common.actions}
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {options.map((opt) => (
                          <tr key={opt.id} className="hover:bg-slate-50/70">
                            <td className="px-4 py-3">
                              <p className="font-bold text-slate-900">
                                {isAr && opt.nameAr ? opt.nameAr : opt.name}
                              </p>
                              {opt.description && (
                                <p className="mt-0.5 text-xs text-slate-500">
                                  {opt.description}
                                </p>
                              )}
                            </td>
                            <td className="px-4 py-3">
                              <span
                                className={`rounded-md px-2 py-0.5 text-xs font-semibold ${
                                  opt.optionType === "COD_FEE"
                                    ? "bg-amber-50 text-amber-800"
                                    : "bg-blue-50 text-blue-700"
                                }`}
                              >
                                {opt.optionType === "COD_FEE"
                                  ? isAr
                                    ? "رسوم COD"
                                    : "COD Fee"
                                  : isAr
                                    ? "شحن"
                                    : "Shipping"}
                              </span>
                            </td>
                            <td className="whitespace-nowrap px-4 py-3 text-end font-semibold text-slate-900">
                              {formatCurrency(opt.fee, currency, locale)}
                            </td>
                            <td className="whitespace-nowrap px-4 py-3 text-end text-slate-700">
                              {Number(opt.taxRate)}%
                            </td>
                            <td className="px-4 py-3 text-slate-700">
                              {opt.account}
                            </td>
                            <td className="px-4 py-3 text-center">
                              <span
                                className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                                  opt.isActive
                                    ? "bg-emerald-100 text-emerald-800"
                                    : "bg-slate-100 text-slate-600"
                                }`}
                              >
                                {opt.isActive
                                  ? t.common.active
                                  : t.common.inactive}
                              </span>
                            </td>
                            <td className="px-4 py-3">
                              <div className="flex items-center justify-end gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => openEditOptionModal(opt)}
                                  className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                                  title={t.common.edit}
                                >
                                  <Pencil className="h-4 w-4" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteOption(opt.id)}
                                  className="rounded-lg border border-rose-200 bg-rose-50 p-1.5 text-rose-600 hover:bg-rose-100"
                                  title={t.common.delete}
                                >
                                  <Trash2 className="h-4 w-4" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Add / Edit Shipping Option Modal */}
      {showOptionModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <form
            onSubmit={handleSaveOption}
            className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-lg font-bold text-slate-900">
                {editingOptionId
                  ? isAr
                    ? "تعديل خيار الشحن"
                    : "Edit Shipping Option"
                  : isAr
                    ? "إضافة خيار شحن"
                    : "Add Shipping Option"}
              </h3>
              <button
                type="button"
                onClick={() => setShowOptionModal(false)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 space-y-4">
              <div className={`grid grid-cols-1 gap-3 ${arabicEnabled ? "sm:grid-cols-2" : ""}`}>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    {arabicEnabled ? (isAr ? "الاسم (إنجليزي)" : "Name (EN)") : "Option Name"}{" "}
                    <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={optName}
                    onChange={(e) => setOptName(e.target.value)}
                    placeholder="e.g. Express Delivery"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
                    autoFocus
                  />
                </div>
                {arabicEnabled && (
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      {isAr ? "الاسم (عربي)" : "Name (AR)"}
                    </label>
                    <input
                      type="text"
                      dir="rtl"
                      value={optNameAr}
                      onChange={(e) => setOptNameAr(e.target.value)}
                      placeholder="مثال: توصيل سريع"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
                    />
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    {isAr ? "النوع" : "Option Type"}
                  </label>
                  <select
                    value={optType}
                    onChange={(e) =>
                      setOptType(e.target.value as "SHIPPING" | "COD_FEE")
                    }
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                  >
                    <option value="SHIPPING">
                      {isAr ? "طريقة شحن" : "Shipping Method"}
                    </option>
                    <option value="COD_FEE">
                      {isAr ? "رسوم دفع عند الاستلام" : "COD Fee"}
                    </option>
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    {isAr ? `الرسوم (${currency})` : `Fees (${currency})`}
                  </label>
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    value={optFee}
                    onChange={(e) => setOptFee(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-end text-sm focus:border-emerald-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    {isAr ? "الحالة" : "Status"}
                  </label>
                  <select
                    value={optActive ? "ACTIVE" : "INACTIVE"}
                    onChange={(e) => setOptActive(e.target.value === "ACTIVE")}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                  >
                    <option value="ACTIVE">{t.common.active}</option>
                    <option value="INACTIVE">{t.common.inactive}</option>
                  </select>
                </div>
              </div>

              {/* Tax Rate & Preset */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    {isAr ? "الضريبة" : "Tax"}
                  </label>
                  <select
                    value={optTaxLabel}
                    onChange={(e) => {
                      const picked = taxChoices.find(
                        (c) => c.label === e.target.value
                      );
                      setOptTaxLabel(e.target.value);
                      if (picked) setOptTaxRate(picked.rate);
                    }}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                  >
                    {taxChoices.map((c) => (
                      <option key={c.label} value={c.label}>
                        {c.label}
                      </option>
                    ))}
                    <option value="Custom Tax">
                      {isAr ? "نسبة مخصصة" : "Custom Rate"}
                    </option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    {isAr ? "نسبة الضريبة %" : "Tax Rate %"}
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    step="0.01"
                    value={optTaxRate}
                    onChange={(e) => setOptTaxRate(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-end text-sm focus:border-emerald-500 focus:outline-none"
                  />
                </div>
              </div>

              {/* Account Choice */}
              <div className="space-y-2">
                <label className="block text-xs font-semibold text-slate-700">
                  {isAr ? "الحساب المحاسبي" : "Account"}
                </label>
                <select
                  value={optAccount}
                  onChange={(e) => setOptAccount(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  {DEFAULT_ACCOUNTS.map((acc) => (
                    <option key={acc} value={acc}>
                      {acc}
                    </option>
                  ))}
                  <option value="__CUSTOM__">
                    {isAr ? "حساب مخصص..." : "Custom Account..."}
                  </option>
                </select>
                {optAccount === "__CUSTOM__" && (
                  <input
                    type="text"
                    value={customAccount}
                    onChange={(e) => setCustomAccount(e.target.value)}
                    placeholder={
                      isAr ? "أدخل اسم الحساب المحاسبي" : "Enter account name"
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
                  />
                )}
              </div>

              {/* Description */}
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  {isAr ? "الوصف" : "Description"}
                </label>
                <textarea
                  rows={3}
                  value={optDescription}
                  onChange={(e) => setOptDescription(e.target.value)}
                  placeholder={
                    isAr
                      ? "تفاصيل طريقة الشحن، مدة التوصيل، أو قواعد المناولة..."
                      : "Details about delivery time, coverage, or handling rules..."
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
                />
              </div>
            </div>

            <div className="mt-6 flex justify-end gap-2.5 border-t border-slate-200 pt-4">
              <button
                type="button"
                onClick={() => setShowOptionModal(false)}
                className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                {t.common.cancel}
              </button>
              <button
                type="submit"
                disabled={savingOption}
                className="inline-flex items-center gap-2 rounded-lg bg-[#5cb071] px-5 py-2 text-sm font-semibold text-white hover:bg-[#4ea063] disabled:opacity-60"
              >
                {savingOption && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>{savingOption ? t.common.saving : t.common.save}</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
