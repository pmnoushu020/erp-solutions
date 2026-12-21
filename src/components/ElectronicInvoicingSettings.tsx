"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  BarChart3,
  Building2,
  MapPin,
  SlidersHorizontal,
  BadgePercent,
  FileUp,
  ArrowLeft,
  CheckCircle2,
  AlertTriangle,
  Pencil,
  Save,
  Plus,
  Trash2,
} from "lucide-react";
import { useLanguage } from "./LanguageProvider";

type EInvoiceTab =
  | "overview"
  | "company"
  | "branches"
  | "phase"
  | "taxCodes"
  | "sending";

interface ZatcaSettingsData {
  id: string;
  organizationName: string;
  vatNumber: string | null;
  crNumber: string | null;
  industryCategory: string;
  commonName: string;
  city: string | null;
  address: string | null;
  phase: "PHASE_1" | "PHASE_2";
  environment: "SANDBOX" | "SIMULATION" | "PRODUCTION";
  sendingMode: "MANUAL" | "AUTO_ON_ISSUE" | "SCHEDULED";
  autoClearB2B: boolean;
  autoReportB2C: boolean;
}

interface ZatcaBranchItem {
  id: string;
  branchName: string;
  branchCode: string;
  city: string | null;
  egsSerial: string | null;
  otp: string | null;
  certificateStatus: "NOT_CONNECTED" | "COMPLIANCE" | "PRODUCTION";
  isActive: boolean;
}

interface ZatcaTaxCodeItem {
  id: string;
  taxCategory: string;
  name: string;
  nameAr: string | null;
  rate: string | number;
  zatcaReasonCode: string | null;
  description: string | null;
  isActive: boolean;
}

const INDUSTRY_CATEGORIES = [
  "General",
  "Retail & E-Commerce",
  "Wholesale & Trading",
  "Food & Beverage",
  "Professional Services",
  "IT & Software",
  "Construction & Real Estate",
  "Healthcare",
  "Manufacturing",
];

export function ElectronicInvoicingSettings() {
  const { locale, t } = useLanguage();
  const isAr = locale === "ar";

  const [activeTab, setActiveTab] = useState<EInvoiceTab>("company");
  const [settings, setSettings] = useState<ZatcaSettingsData | null>(null);
  const [branches, setBranches] = useState<ZatcaBranchItem[]>([]);
  const [taxCodes, setTaxCodes] = useState<ZatcaTaxCodeItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Company edit state
  const [editingCompany, setEditingCompany] = useState(false);
  const [orgName, setOrgName] = useState("");
  const [vatNumber, setVatNumber] = useState("");
  const [crNumber, setCrNumber] = useState("");
  const [industryCategory, setIndustryCategory] = useState("General");
  const [commonName, setCommonName] = useState("");
  const [city, setCity] = useState("");
  const [address, setAddress] = useState("");

  // Add branch state
  const [showAddBranch, setShowAddBranch] = useState(false);
  const [branchName, setBranchName] = useState("");
  const [branchCode, setBranchCode] = useState("");
  const [branchCity, setBranchCity] = useState("");
  const [egsSerial, setEgsSerial] = useState("");
  const [branchOtp, setBranchOtp] = useState("");

  // Add tax code state
  const [showAddTax, setShowAddTax] = useState(false);
  const [taxCategory, setTaxCategory] = useState("Z");
  const [taxName, setTaxName] = useState("");
  const [taxReasonCode, setTaxReasonCode] = useState("");
  const [taxDesc, setTaxDesc] = useState("");

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/e-invoicing");
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to load E-Invoicing settings.");
        return;
      }
      setSettings(data.settings);
      setBranches(data.branches ?? []);
      setTaxCodes(data.taxCodes ?? []);

      if (data.settings) {
        setOrgName(data.settings.organizationName ?? "");
        setVatNumber(data.settings.vatNumber ?? "");
        setCrNumber(data.settings.crNumber ?? "");
        setIndustryCategory(data.settings.industryCategory ?? "General");
        setCommonName(data.settings.commonName ?? "");
        setCity(data.settings.city ?? "");
        setAddress(data.settings.address ?? "");
      }
    } catch {
      setError("Network error loading E-Invoicing settings.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const flashNotice = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice(null), 3000);
  };

  const patchSettings = async (patch: Partial<ZatcaSettingsData>) => {
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/e-invoicing", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to save settings.");
        return false;
      }
      setSettings(data.settings);
      flashNotice(isAr ? "تم حفظ الإعدادات." : "Settings saved.");
      return true;
    } catch {
      setError("Network error saving settings.");
      return false;
    } finally {
      setSaving(false);
    }
  };

  const handleSaveCompany = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await patchSettings({
      organizationName: orgName.trim() || "ERP Solutions",
      vatNumber: vatNumber.trim() || null,
      crNumber: crNumber.trim() || null,
      industryCategory,
      commonName: commonName.trim() || orgName.trim() || "ERP Solutions",
      city: city.trim() || null,
      address: address.trim() || null,
    });
    if (ok) setEditingCompany(false);
  };

  const handleAddBranch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!branchName.trim()) return;
    setSaving(true);
    try {
      const res = await fetch("/api/e-invoicing/branches", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          branchName: branchName.trim(),
          branchCode: branchCode.trim() || null,
          city: branchCity.trim() || null,
          egsSerial: egsSerial.trim() || null,
          otp: branchOtp.trim() || null,
        }),
      });
      if (res.ok) {
        setBranchName("");
        setBranchCode("");
        setBranchCity("");
        setEgsSerial("");
        setBranchOtp("");
        setShowAddBranch(false);
        await loadData();
        flashNotice(isAr ? "تمت إضافة الفرع." : "Branch added.");
      }
    } finally {
      setSaving(false);
    }
  };

  const handleBranchCertUpdate = async (
    id: string,
    certificateStatus: ZatcaBranchItem["certificateStatus"]
  ) => {
    await fetch("/api/e-invoicing/branches", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, certificateStatus }),
    });
    await loadData();
  };

  const handleDeleteBranch = async (id: string) => {
    await fetch(`/api/e-invoicing/branches?id=${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    await loadData();
  };

  const handleAddTaxCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!taxName.trim()) return;
    setSaving(true);
    try {
      const res = await fetch("/api/e-invoicing/tax-codes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          taxCategory,
          name: taxName.trim(),
          rate: 0,
          zatcaReasonCode: taxReasonCode.trim() || null,
          description: taxDesc.trim() || null,
        }),
      });
      if (res.ok) {
        setTaxName("");
        setTaxReasonCode("");
        setTaxDesc("");
        setShowAddTax(false);
        await loadData();
        flashNotice(isAr ? "تمت إضافة رمز الضريبة." : "Tax code added.");
      }
    } finally {
      setSaving(false);
    }
  };

  const handleToggleTaxCode = async (tc: ZatcaTaxCodeItem) => {
    await fetch("/api/e-invoicing/tax-codes", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: tc.id, isActive: !tc.isActive }),
    });
    await loadData();
  };

  const navItems: Array<{
    id: EInvoiceTab;
    title: string;
    desc: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: number;
  }> = [
    {
      id: "overview",
      title: isAr ? "نظرة عامة" : "Overview",
      desc: isAr
        ? "عرض حالة الربط مع زاتكا وما يتطلب إجراء."
        : "See your ZATCA status and what needs action.",
      icon: BarChart3,
    },
    {
      id: "company",
      title: isAr ? "بيانات المنشأة" : "Company Details",
      desc: isAr
        ? "إدارة بيانات المنشأة المرسلة إلى هيئة الزكاة."
        : "Manage the company details sent to ZATCA.",
      icon: Building2,
    },
    {
      id: "branches",
      title: isAr ? "الفروع" : "Branches",
      desc: isAr
        ? "ربط كل فرع بهيئة الزكاة وإدارة شهادته."
        : "Connect each branch to ZATCA and manage its certificate.",
      icon: MapPin,
      badge: branches.length,
    },
    {
      id: "phase",
      title: isAr ? "المرحلة والبيئة" : "Phase & Environment",
      desc: isAr
        ? "اختيار المرحلة وبيئة إرسال الفواتير."
        : "Choose your phase and where invoices are sent.",
      icon: SlidersHorizontal,
    },
    {
      id: "taxCodes",
      title: isAr ? "رموز الضرائب" : "Tax Codes",
      desc: isAr
        ? "تعيين رمز زاتكا لكل ضريبة بنسبة 0%."
        : "Give each 0% tax its ZATCA code.",
      icon: BadgePercent,
    },
    {
      id: "sending",
      title: isAr ? "الإرسال" : "Sending",
      desc: isAr
        ? "تحديد كيفية ووقت إرسال الفواتير إلى زاتكا."
        : "Choose how and when invoices are sent to ZATCA.",
      icon: FileUp,
    },
  ];

  const vatValid = Boolean(
    settings?.vatNumber && /^\d{15}$/.test(settings.vatNumber.trim())
  );
  const connectedBranches = branches.filter(
    (b) => b.certificateStatus !== "NOT_CONNECTED"
  ).length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          {isAr ? "إعدادات الفوترة الإلكترونية" : "E-Invoicing Settings"}
        </h1>
        <Link
          href="/sales/settings"
          className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          <ArrowLeft className="h-4 w-4 rtl:rotate-180" />
          <span>{t.salesSettings.invoicingForm.backToSalesSettings}</span>
        </Link>
      </div>

      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}
      {notice && (
        <div className="inline-flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2 text-sm font-medium text-emerald-800">
          <CheckCircle2 className="h-4 w-4" />
          <span>{notice}</span>
        </div>
      )}

      {loading || !settings ? (
        <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
          {t.common.loading}
        </div>
      ) : (
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
          {/* Left Navigation Menu (matches screenshot) */}
          <div className="overflow-hidden rounded-lg border border-slate-200 bg-white shadow-xs lg:col-span-4">
            <ul className="divide-y divide-dashed divide-slate-200">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => setActiveTab(item.id)}
                      className={`relative flex w-full items-start gap-3.5 p-5 text-start transition ${
                        active
                          ? "bg-blue-50/50 text-blue-600"
                          : "bg-white text-slate-800 hover:bg-slate-50"
                      }`}
                    >
                      {active && (
                        <span className="absolute inset-y-0 end-0 w-1 bg-blue-600" />
                      )}
                      <Icon
                        className={`mt-0.5 h-5 w-5 shrink-0 ${
                          active ? "text-blue-600" : "text-slate-600"
                        }`}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <p
                            className={`text-base font-bold ${
                              active ? "text-blue-600" : "text-slate-900"
                            }`}
                          >
                            {item.title}
                          </p>
                          {item.badge !== undefined && (
                            <span className="inline-flex h-6 min-w-6 items-center justify-center rounded-full bg-amber-50 px-2 text-xs font-bold text-amber-800">
                              {item.badge}
                            </span>
                          )}
                        </div>
                        <p className="mt-1 text-sm leading-snug text-slate-500">
                          {item.desc}
                        </p>
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>

          {/* Right Content Card */}
          <div className="rounded-lg border border-slate-200 bg-white p-6 shadow-xs sm:p-8 lg:col-span-8">
            {/* TAB 1: Overview */}
            {activeTab === "overview" && (
              <div className="space-y-6">
                <div>
                  <h2 className="text-2xl font-bold text-slate-900">
                    {isAr ? "نظرة عامة على زاتكا" : "ZATCA Overview"}
                  </h2>
                  <p className="mt-1 text-sm text-slate-600">
                    {isAr
                      ? "ملخص جاهزية حسابك للربط مع منصة فاتورة."
                      : "Summary of your Fatoora / ZATCA readiness and pending setup items."}
                  </p>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-4">
                    <p className="text-sm font-medium text-slate-600">
                      {isAr ? "المرحلة والبيئة" : "Phase & Environment"}
                    </p>
                    <p className="mt-1 text-lg font-bold text-slate-900">
                      {settings.phase === "PHASE_2" ? "Phase 2" : "Phase 1"} ·{" "}
                      {settings.environment}
                    </p>
                  </div>

                  <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-4">
                    <p className="text-sm font-medium text-slate-600">
                      {isAr ? "الفروع المتصلة" : "Connected Branches"}
                    </p>
                    <p className="mt-1 text-lg font-bold text-slate-900">
                      {connectedBranches} / {branches.length}
                    </p>
                  </div>
                </div>

                <div className="space-y-3 border-t border-slate-100 pt-5">
                  <h3 className="text-base font-bold text-slate-900">
                    {isAr ? "قائمة التحقق" : "Action Checklist"}
                  </h3>
                  <div className="flex items-center justify-between rounded-lg border border-slate-200 p-3.5 text-sm">
                    <div className="flex items-center gap-2.5">
                      {vatValid ? (
                        <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                      ) : (
                        <AlertTriangle className="h-5 w-5 text-amber-500" />
                      )}
                      <span className="font-medium text-slate-800">
                        {isAr
                          ? "الرقم الضريبي (15 رقماً)"
                          : "15-Digit Company VAT Number"}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveTab("company")}
                      className="text-sm font-semibold text-blue-600 hover:underline"
                    >
                      {vatValid
                        ? isAr
                          ? "تعديل"
                          : "Review"
                        : isAr
                          ? "إضافة الآن"
                          : "Add Now"}
                    </button>
                  </div>

                  <div className="flex items-center justify-between rounded-lg border border-slate-200 p-3.5 text-sm">
                    <div className="flex items-center gap-2.5">
                      {connectedBranches > 0 ? (
                        <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                      ) : (
                        <AlertTriangle className="h-5 w-5 text-amber-500" />
                      )}
                      <span className="font-medium text-slate-800">
                        {isAr
                          ? "شهادة ربط الفرع (CSID)"
                          : "Branch ZATCA Certificate (CSID)"}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveTab("branches")}
                      className="text-sm font-semibold text-blue-600 hover:underline"
                    >
                      {isAr ? "إدارة الفروع" : "Manage Branches"}
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 2: Company Details (matches screenshot rows) */}
            {activeTab === "company" && (
              <div>
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <h2 className="text-2xl font-bold text-slate-900">
                      {isAr ? "بيانات المنشأة" : "Company Details"}
                    </h2>
                    <p className="mt-1 text-sm text-slate-500">
                      {isAr
                        ? "يجب أن تطابق بيانات حسابك في منصة فاتورة."
                        : "They must match your Fatoora account."}
                    </p>
                  </div>
                  {!editingCompany && (
                    <button
                      type="button"
                      onClick={() => setEditingCompany(true)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      <Pencil className="h-4 w-4" />
                      <span>{t.common.edit}</span>
                    </button>
                  )}
                </div>

                {!editingCompany ? (
                  <dl className="mt-6 divide-y divide-slate-200 border-t border-slate-200">
                    <div className="grid grid-cols-1 gap-2 py-4 sm:grid-cols-3">
                      <dt className="text-sm font-medium text-slate-600">
                        {isAr ? "اسم المنشأة" : "Organization Name"}
                      </dt>
                      <dd className="text-sm font-semibold text-slate-900 sm:col-span-2">
                        {settings.organizationName}
                      </dd>
                    </div>
                    <div className="grid grid-cols-1 gap-2 py-4 sm:grid-cols-3">
                      <dt className="text-sm font-medium text-slate-600">
                        {isAr ? "الرقم الضريبي" : "VAT Number"}
                      </dt>
                      <dd className="font-mono text-sm font-semibold text-slate-900 sm:col-span-2">
                        {settings.vatNumber || "—"}
                      </dd>
                    </div>
                    <div className="grid grid-cols-1 gap-2 py-4 sm:grid-cols-3">
                      <dt className="text-sm font-medium text-slate-600">
                        {isAr ? "تصنيف النشاط التجاري" : "Industry Business Category"}
                      </dt>
                      <dd className="text-sm font-semibold text-slate-900 sm:col-span-2">
                        {settings.industryCategory}
                      </dd>
                    </div>
                    <div className="grid grid-cols-1 gap-2 py-4 sm:grid-cols-3">
                      <dt className="text-sm font-medium text-slate-600">
                        {isAr ? "الاسم الشائع (Common Name)" : "Common Name"}
                      </dt>
                      <dd className="text-sm font-semibold text-slate-900 sm:col-span-2">
                        {settings.commonName}
                      </dd>
                    </div>
                    <div className="grid grid-cols-1 gap-2 py-4 sm:grid-cols-3">
                      <dt className="text-sm font-medium text-slate-600">
                        {isAr ? "رقم السجل التجاري" : "CR Number"}
                      </dt>
                      <dd className="font-mono text-sm font-semibold text-slate-900 sm:col-span-2">
                        {settings.crNumber || "—"}
                      </dd>
                    </div>
                    <div className="grid grid-cols-1 gap-2 py-4 sm:grid-cols-3">
                      <dt className="text-sm font-medium text-slate-600">
                        {isAr ? "المدينة / العنوان" : "City / Address"}
                      </dt>
                      <dd className="text-sm font-semibold text-slate-900 sm:col-span-2">
                        {[settings.city, settings.address]
                          .filter(Boolean)
                          .join(", ") || "—"}
                      </dd>
                    </div>
                  </dl>
                ) : (
                  <form
                    onSubmit={handleSaveCompany}
                    className="mt-6 space-y-4 border-t border-slate-200 pt-6"
                  >
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <div>
                        <label className="mb-1.5 block text-sm font-medium text-slate-700">
                          {isAr ? "اسم المنشأة" : "Organization Name"}
                        </label>
                        <input
                          type="text"
                          required
                          value={orgName}
                          onChange={(e) => setOrgName(e.target.value)}
                          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                        />
                      </div>
                      <div>
                        <label className="mb-1.5 block text-sm font-medium text-slate-700">
                          {isAr ? "الرقم الضريبي (15 رقماً - اختياري)" : "VAT Number (Optional)"}
                        </label>
                        <input
                          type="text"
                          value={vatNumber}
                          onChange={(e) => setVatNumber(e.target.value)}
                          placeholder={isAr ? "300000000000003 (اختياري)" : "300000000000003 (Optional)"}
                          className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm"
                        />
                      </div>
                      <div>
                        <label className="mb-1.5 block text-sm font-medium text-slate-700">
                          {isAr
                            ? "تصنيف النشاط التجاري"
                            : "Industry Business Category"}
                        </label>
                        <select
                          value={industryCategory}
                          onChange={(e) => setIndustryCategory(e.target.value)}
                          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                        >
                          {INDUSTRY_CATEGORIES.map((cat) => (
                            <option key={cat} value={cat}>
                              {cat}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="mb-1.5 block text-sm font-medium text-slate-700">
                          {isAr ? "الاسم الشائع (Common Name)" : "Common Name"}
                        </label>
                        <input
                          type="text"
                          value={commonName}
                          onChange={(e) => setCommonName(e.target.value)}
                          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                        />
                      </div>
                      <div>
                        <label className="mb-1.5 block text-sm font-medium text-slate-700">
                          {isAr ? "رقم السجل التجاري (اختياري)" : "CR Number (Optional)"}
                        </label>
                        <input
                          type="text"
                          value={crNumber}
                          onChange={(e) => setCrNumber(e.target.value)}
                          placeholder={isAr ? "1010XXXXXX (اختياري)" : "1010XXXXXX (Optional)"}
                          className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm"
                        />
                      </div>
                      <div>
                        <label className="mb-1.5 block text-sm font-medium text-slate-700">
                          {isAr ? "المدينة" : "City"}
                        </label>
                        <input
                          type="text"
                          value={city}
                          onChange={(e) => setCity(e.target.value)}
                          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label className="mb-1.5 block text-sm font-medium text-slate-700">
                          {isAr ? "العنوان" : "Address"}
                        </label>
                        <input
                          type="text"
                          value={address}
                          onChange={(e) => setAddress(e.target.value)}
                          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                        />
                      </div>
                    </div>

                    <div className="flex justify-end gap-2 pt-2">
                      <button
                        type="button"
                        onClick={() => setEditingCompany(false)}
                        className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        {t.common.cancel}
                      </button>
                      <button
                        type="submit"
                        disabled={saving}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
                      >
                        <Save className="h-4 w-4" />
                        <span>{t.common.save}</span>
                      </button>
                    </div>
                  </form>
                )}
              </div>
            )}

            {/* TAB 3: Branches */}
            {activeTab === "branches" && (
              <div className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-2xl font-bold text-slate-900">
                      {isAr ? "الفروع والشهادات" : "Branches"}
                    </h2>
                    <p className="mt-1 text-sm text-slate-500">
                      {isAr
                        ? "ربط كل فرع بمنصة فاتورة وإدارة شهادة التشفير."
                        : "Connect each branch to ZATCA and manage its certificate."}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowAddBranch((v) => !v)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-2 text-sm font-semibold text-white hover:bg-blue-700"
                  >
                    <Plus className="h-4 w-4" />
                    <span>{isAr ? "إضافة فرع" : "Add Branch"}</span>
                  </button>
                </div>

                {showAddBranch && (
                  <form
                    onSubmit={handleAddBranch}
                    className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:grid-cols-2"
                  >
                    <input
                      type="text"
                      required
                      placeholder={isAr ? "اسم الفرع" : "Branch Name"}
                      value={branchName}
                      onChange={(e) => setBranchName(e.target.value)}
                      className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                    />
                    <input
                      type="text"
                      placeholder={isAr ? "رمز الفرع (BR-002)" : "Branch Code (BR-002)"}
                      value={branchCode}
                      onChange={(e) => setBranchCode(e.target.value)}
                      className="rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm"
                    />
                    <input
                      type="text"
                      placeholder={isAr ? "المدينة" : "City"}
                      value={branchCity}
                      onChange={(e) => setBranchCity(e.target.value)}
                      className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                    />
                    <input
                      type="text"
                      placeholder={
                        isAr ? "الرقم التسلسلي EGS" : "EGS Serial (1-ERP|2-POS|3-002)"
                      }
                      value={egsSerial}
                      onChange={(e) => setEgsSerial(e.target.value)}
                      className="rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm"
                    />
                    <input
                      type="text"
                      placeholder={isAr ? "رمز OTP من فاتورة" : "Fatoora OTP (6 digits)"}
                      value={branchOtp}
                      onChange={(e) => setBranchOtp(e.target.value)}
                      className="rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm"
                    />
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setShowAddBranch(false)}
                        className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700"
                      >
                        {t.common.cancel}
                      </button>
                      <button
                        type="submit"
                        disabled={saving}
                        className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
                      >
                        {t.common.save}
                      </button>
                    </div>
                  </form>
                )}

                <div className="space-y-3">
                  {branches.map((b) => (
                    <div
                      key={b.id}
                      className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 p-4"
                    >
                      <div>
                        <p className="text-base font-bold text-slate-900">
                          {b.branchName}{" "}
                          <span className="font-mono text-xs text-slate-500">
                            ({b.branchCode})
                          </span>
                        </p>
                        <p className="mt-0.5 text-sm text-slate-600">
                          {b.city || "—"} · EGS: {b.egsSerial || "—"}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <select
                          value={b.certificateStatus}
                          onChange={(e) =>
                            handleBranchCertUpdate(
                              b.id,
                              e.target
                                .value as ZatcaBranchItem["certificateStatus"]
                            )
                          }
                          className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm font-semibold"
                        >
                          <option value="NOT_CONNECTED">
                            {isAr ? "غير متصل" : "Not Connected"}
                          </option>
                          <option value="COMPLIANCE">
                            {isAr ? "شهادة امتثال (CSID)" : "Compliance CSID"}
                          </option>
                          <option value="PRODUCTION">
                            {isAr ? "شهادة إنتاج" : "Production CSID"}
                          </option>
                        </select>
                        {branches.length > 1 && (
                          <button
                            type="button"
                            onClick={() => handleDeleteBranch(b.id)}
                            className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* TAB 4: Phase & Environment */}
            {activeTab === "phase" && (
              <div className="space-y-6">
                <div>
                  <h2 className="text-2xl font-bold text-slate-900">
                    {isAr ? "المرحلة والبيئة" : "Phase & Environment"}
                  </h2>
                  <p className="mt-1 text-sm text-slate-500">
                    {isAr
                      ? "اختر مرحلة الفوترة الإلكترونية وبيئة الإرسال."
                      : "Choose your phase and where invoices are sent."}
                  </p>
                </div>

                <div className="space-y-3">
                  <label className="block text-sm font-semibold text-slate-700">
                    {isAr ? "مرحلة زاتكا" : "ZATCA Phase"}
                  </label>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {[
                      {
                        value: "PHASE_1" as const,
                        title: isAr
                          ? "المرحلة الأولى (توليد وحفظ QR)"
                          : "Phase 1 (Generation & QR)",
                        desc: isAr
                          ? "إصدار فواتير إلكترونية برمز استجابة سريعة QR."
                          : "Local e-invoice generation with TLV QR code.",
                      },
                      {
                        value: "PHASE_2" as const,
                        title: isAr
                          ? "المرحلة الثانية (الربط والتكامل)"
                          : "Phase 2 (Integration / Clearance)",
                        desc: isAr
                          ? "الربط المباشر مع منصة فاتورة لاعتماد وإبلاغ الفواتير."
                          : "Direct Fatoora XML signing, clearance & reporting.",
                      },
                    ].map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => patchSettings({ phase: opt.value })}
                        className={`rounded-xl border p-4 text-start transition ${
                          settings.phase === opt.value
                            ? "border-blue-600 bg-blue-50/50"
                            : "border-slate-200 hover:bg-slate-50"
                        }`}
                      >
                        <p className="font-bold text-slate-900">{opt.title}</p>
                        <p className="mt-1 text-sm text-slate-600">
                          {opt.desc}
                        </p>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-3">
                  <label className="block text-sm font-semibold text-slate-700">
                    {isAr ? "البيئة" : "Environment"}
                  </label>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    {(["SANDBOX", "SIMULATION", "PRODUCTION"] as const).map(
                      (env) => (
                        <button
                          key={env}
                          type="button"
                          onClick={() => patchSettings({ environment: env })}
                          className={`rounded-xl border px-4 py-3 text-sm font-bold transition ${
                            settings.environment === env
                              ? "border-blue-600 bg-blue-600 text-white"
                              : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                          }`}
                        >
                          {env}
                        </button>
                      )
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* TAB 5: Tax Codes */}
            {activeTab === "taxCodes" && (
              <div className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-2xl font-bold text-slate-900">
                      {isAr ? "رموز الضرائب (0%)" : "Tax Codes"}
                    </h2>
                    <p className="mt-1 text-sm text-slate-500">
                      {isAr
                        ? "تعيين رمز زاتكا لكل ضريبة بنسبة 0%."
                        : "Give each 0% tax its ZATCA code."}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowAddTax((v) => !v)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-2 text-sm font-semibold text-white hover:bg-blue-700"
                  >
                    <Plus className="h-4 w-4" />
                    <span>{isAr ? "إضافة رمز" : "Add Tax Code"}</span>
                  </button>
                </div>

                {showAddTax && (
                  <form
                    onSubmit={handleAddTaxCode}
                    className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:grid-cols-2"
                  >
                    <select
                      value={taxCategory}
                      onChange={(e) => setTaxCategory(e.target.value)}
                      className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                    >
                      <option value="Z">Z — Zero Rated (0%)</option>
                      <option value="E">E — Exempt (0%)</option>
                      <option value="O">O — Out of Scope (0%)</option>
                    </select>
                    <input
                      type="text"
                      required
                      placeholder={isAr ? "الاسم" : "Tax Name"}
                      value={taxName}
                      onChange={(e) => setTaxName(e.target.value)}
                      className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                    />
                    <input
                      type="text"
                      placeholder="ZATCA Reason Code (e.g. VATEX-SA-32)"
                      value={taxReasonCode}
                      onChange={(e) => setTaxReasonCode(e.target.value)}
                      className="rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm"
                    />
                    <input
                      type="text"
                      placeholder={isAr ? "الوصف" : "Description"}
                      value={taxDesc}
                      onChange={(e) => setTaxDesc(e.target.value)}
                      className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                    />
                    <div className="flex justify-end gap-2 sm:col-span-2">
                      <button
                        type="button"
                        onClick={() => setShowAddTax(false)}
                        className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700"
                      >
                        {t.common.cancel}
                      </button>
                      <button
                        type="submit"
                        disabled={saving}
                        className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
                      >
                        {t.common.save}
                      </button>
                    </div>
                  </form>
                )}

                <div className="space-y-3">
                  {taxCodes.map((tc) => (
                    <div
                      key={tc.id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 p-4"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="rounded bg-slate-900 px-2 py-0.5 font-mono text-xs font-bold text-white">
                            {tc.taxCategory}
                          </span>
                          <p className="text-base font-bold text-slate-900">
                            {isAr && tc.nameAr ? tc.nameAr : tc.name}
                          </p>
                          {tc.zatcaReasonCode && (
                            <span className="rounded bg-blue-50 px-2 py-0.5 font-mono text-xs font-semibold text-blue-700">
                              {tc.zatcaReasonCode}
                            </span>
                          )}
                        </div>
                        {tc.description && (
                          <p className="mt-1 text-sm text-slate-600">
                            {tc.description}
                          </p>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => handleToggleTaxCode(tc)}
                        className={`rounded-lg px-3 py-1.5 text-sm font-semibold ${
                          tc.isActive
                            ? "bg-emerald-600 text-white"
                            : "bg-slate-200 text-slate-700"
                        }`}
                      >
                        {tc.isActive ? t.common.active : t.common.inactive}
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* TAB 6: Sending */}
            {activeTab === "sending" && (
              <div className="space-y-6">
                <div>
                  <h2 className="text-2xl font-bold text-slate-900">
                    {isAr ? "إعدادات الإرسال" : "Sending"}
                  </h2>
                  <p className="mt-1 text-sm text-slate-500">
                    {isAr
                      ? "تحديد كيفية ووقت إرسال الفواتير إلى زاتكا."
                      : "Choose how and when invoices are sent to ZATCA."}
                  </p>
                </div>

                <div className="space-y-3">
                  <label className="block text-sm font-semibold text-slate-700">
                    {isAr ? "طريقة الإرسال" : "Submission Mode"}
                  </label>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    {[
                      {
                        value: "MANUAL" as const,
                        label: isAr ? "يدوي" : "Manual",
                      },
                      {
                        value: "AUTO_ON_ISSUE" as const,
                        label: isAr
                          ? "تلقائي عند الإصدار"
                          : "Automatic on Issue",
                      },
                      {
                        value: "SCHEDULED" as const,
                        label: isAr ? "مجدول" : "Scheduled Batch",
                      },
                    ].map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() =>
                          patchSettings({ sendingMode: opt.value })
                        }
                        className={`rounded-xl border px-4 py-3 text-sm font-bold transition ${
                          settings.sendingMode === opt.value
                            ? "border-blue-600 bg-blue-600 text-white"
                            : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-3 border-t border-slate-100 pt-5">
                  <div className="flex items-center justify-between rounded-xl border border-slate-200 p-4">
                    <div>
                      <p className="font-semibold text-slate-900">
                        {isAr
                          ? "اعتماد فواتير الأعمال (B2B Clearance)"
                          : "Clear Standard Tax Invoices (B2B)"}
                      </p>
                      <p className="text-sm text-slate-600">
                        {isAr
                          ? "إرسال الفواتير الضريبية للأعمال للاعتماد الفوري."
                          : "Real-time ZATCA clearance for Business client invoices."}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        patchSettings({ autoClearB2B: !settings.autoClearB2B })
                      }
                      className={`rounded-lg px-3.5 py-1.5 text-sm font-semibold ${
                        settings.autoClearB2B
                          ? "bg-emerald-600 text-white"
                          : "bg-slate-200 text-slate-700"
                      }`}
                    >
                      {settings.autoClearB2B
                        ? t.salesSettings.invoicingForm.enabled
                        : t.salesSettings.invoicingForm.disabled}
                    </button>
                  </div>

                  <div className="flex items-center justify-between rounded-xl border border-slate-200 p-4">
                    <div>
                      <p className="font-semibold text-slate-900">
                        {isAr
                          ? "إبلاغ الفواتير المبسطة (B2C Reporting)"
                          : "Report Simplified Tax Invoices (B2C)"}
                      </p>
                      <p className="text-sm text-slate-600">
                        {isAr
                          ? "إبلاغ الفواتير المبسطة للأفراد خلال 24 ساعة."
                          : "Report Individual client simplified invoices within 24 hours."}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        patchSettings({
                          autoReportB2C: !settings.autoReportB2C,
                        })
                      }
                      className={`rounded-lg px-3.5 py-1.5 text-sm font-semibold ${
                        settings.autoReportB2C
                          ? "bg-emerald-600 text-white"
                          : "bg-slate-200 text-slate-700"
                      }`}
                    >
                      {settings.autoReportB2C
                        ? t.salesSettings.invoicingForm.enabled
                        : t.salesSettings.invoicingForm.disabled}
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
