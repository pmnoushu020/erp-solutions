"use client";

import React, { useEffect, useState } from "react";
import { Building2, Check, Loader2, Settings2, UserCog } from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";
import { useWorkspace } from "@/components/WorkspaceProvider";
import { LogoDropzone } from "@/components/LogoDropzone";
import type {
  AdminProfileConfig,
  BusinessDetailsConfig,
  SystemConfigPayload,
} from "@/lib/system-settings";
import { COUNTRY_ZONE_PRESETS, getCountryPreset } from "@/lib/country-presets";

export default function AccountSettingsPage() {
  const { locale } = useLanguage();
  const { activeCurrencies, activeLanguages, refreshWorkspace } = useWorkspace();
  const isAr = locale === "ar";

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [syncCountryRules, setSyncCountryRules] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [business, setBusiness] = useState<BusinessDetailsConfig>({
    name: "",
    nameAr: "",
    vatNumber: "",
    crNumber: "",
    industry: "",
    email: "",
    phone: "",
    website: "",
    address: "",
    city: "",
    country: "SA",
    postalCode: "",
    logoDataUrl: "",
  });

  const [sysConfig, setSysConfig] = useState<SystemConfigPayload>({
    defaultCurrency: "SAR",
    defaultLanguage: "en",
    timezone: "Asia/Riyadh",
    dateFormat: "DD/MM/YYYY",
    fiscalYearStartMonth: 1,
    defaultPaymentTerms: 30,
    decimalPlaces: 2,
    invoicePreviewBeforeSave: true,
    enableMultiCurrency: true,
  });

  const [admin, setAdmin] = useState<AdminProfileConfig>({
    fullName: "",
    email: "",
    phone: "",
    jobTitle: "",
    preferredLanguage: "en",
    emailNotifications: true,
    twoFactorEnabled: false,
  });

  useEffect(() => {
    fetch("/api/settings/account", { cache: "no-store" })
      .then((r) => r.json())
      .then((data) => {
        if (data.businessDetails) setBusiness(data.businessDetails);
        if (data.systemConfig) setSysConfig(data.systemConfig);
        if (data.adminProfile) setAdmin(data.adminProfile);
      })
      .finally(() => setLoading(false));
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch("/api/settings/account", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          businessDetails: business,
          systemConfig: sysConfig,
          adminProfile: admin,
          syncCountryRules,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Failed to save Account Settings.");
        return;
      }
      setSyncCountryRules(false);
      await refreshWorkspace();
      setNotice(
        isAr
          ? "تم حفظ إعدادات الحساب (بيانات العمل، تهيئة النظام، وملف المسؤول)."
          : "Account settings saved (Business Details, System Configuration & Admin Profile)."
      );
      setTimeout(() => setNotice(null), 3500);
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Loader2 className="h-5 w-5 animate-spin text-slate-400" />
      </div>
    );
  }

  return (
    <form onSubmit={handleSave} className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            {isAr ? "إعدادات الحساب" : "Account Settings"}
          </h1>
          <p className="mt-0.5 text-xs text-slate-500">
            {isAr
              ? "إدارة تفاصيل النشاط التجاري والشعار وتهيئة النظام وملف المسؤول."
              : "Configure business details, company logo, system configuration, and admin profile."}
          </p>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-1.5 rounded-xs bg-[#5cb071] px-4 py-2 text-xs font-semibold text-white hover:bg-[#4ea062] disabled:opacity-60"
        >
          {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
          <span>{isAr ? "حفظ الإعدادات" : "Save Account Settings"}</span>
        </button>
      </div>

      {error && (
        <div className="rounded-xs border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-700">
          {error}
        </div>
      )}
      {notice && (
        <div className="rounded-xs border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-800">
          {notice}
        </div>
      )}

      {/* 1. Business Details & Logo */}
      <section className="rounded-xs border border-slate-200 bg-white p-5 shadow-2xs space-y-4">
        <div className="flex items-center gap-2 border-b border-slate-100 pb-2.5">
          <Building2 className="h-4 w-4 text-[#2b58c8]" />
          <h2 className="text-sm font-bold text-slate-800">
            {isAr ? "بيانات النشاط التجاري والشعار" : "Business Details"}
          </h2>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-semibold text-slate-700">
            {isAr ? "شعار المنشأة (Logo)" : "Business Logo"}
          </label>
          <LogoDropzone
            value={business.logoDataUrl}
            onChange={(next) => setBusiness((prev) => ({ ...prev, logoDataUrl: next }))}
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className={getCountryPreset(business.country).arabicEnabled ? "" : "sm:col-span-2"}>
            <label className="mb-1 block text-xs font-semibold text-slate-600">
              {getCountryPreset(business.country).arabicEnabled
                ? isAr
                  ? "اسم النشاط (EN)"
                  : "Business Name (EN)"
                : "Business Name"}{" "}
              *
            </label>
            <input
              type="text"
              required
              value={business.name}
              onChange={(e) => setBusiness({ ...business, name: e.target.value })}
              className="w-full rounded-xs border border-slate-300 px-3 py-2 text-xs"
            />
          </div>
          {getCountryPreset(business.country).arabicEnabled && (
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">
                {isAr ? "اسم النشاط (AR)" : "Business Name (AR)"}
              </label>
              <input
                type="text"
                dir="rtl"
                value={business.nameAr}
                onChange={(e) => setBusiness({ ...business, nameAr: e.target.value })}
                className="w-full rounded-xs border border-slate-300 px-3 py-2 text-xs"
              />
            </div>
          )}
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">
              {isAr ? "النشاط / القطاع" : "Industry"}
            </label>
            <input
              type="text"
              value={business.industry}
              onChange={(e) => setBusiness({ ...business, industry: e.target.value })}
              className="w-full rounded-xs border border-slate-300 px-3 py-2 text-xs"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">
              {isAr ? "الدولة / المنطقة" : "Country / Region Zone"}
            </label>
            <select
              value={business.country}
              onChange={(e) => {
                const code = e.target.value;
                const cp = getCountryPreset(code);
                setBusiness({ ...business, country: code });
                setSysConfig((prev) => ({
                  ...prev,
                  defaultCurrency: cp.currency,
                  timezone: cp.timezone,
                  dateFormat: cp.dateFormat,
                  fiscalYearStartMonth: cp.fiscalYearStartMonth,
                }));
                setSyncCountryRules(true);
              }}
              className="w-full rounded-xs border border-slate-300 bg-white px-3 py-2 text-xs"
            >
              {COUNTRY_ZONE_PRESETS.map((cp) => (
                <option key={cp.code} value={cp.code}>
                  {cp.name} ({cp.currency} · {cp.taxSystemName})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">
              {isAr
                ? `الرقم الضريبي (${getCountryPreset(business.country).taxIdLabel}) (اختياري)`
                : `${getCountryPreset(business.country).taxIdLabel} (Optional)`}
            </label>
            <input
              type="text"
              value={business.vatNumber}
              onChange={(e) => setBusiness({ ...business, vatNumber: e.target.value })}
              placeholder={isAr ? "اختياري" : getCountryPreset(business.country).taxIdLabel}
              className="w-full rounded-xs border border-slate-300 px-3 py-2 text-xs font-mono"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">
              {isAr
                ? `السجل التجاري (${getCountryPreset(business.country).crNumberLabel}) (اختياري)`
                : `${getCountryPreset(business.country).crNumberLabel} (Optional)`}
            </label>
            <input
              type="text"
              value={business.crNumber}
              onChange={(e) => setBusiness({ ...business, crNumber: e.target.value })}
              placeholder={isAr ? "اختياري" : getCountryPreset(business.country).crNumberLabel}
              className="w-full rounded-xs border border-slate-300 px-3 py-2 text-xs font-mono"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">
              {isAr ? "البريد الإلكتروني" : "Business Email"}
            </label>
            <input
              type="email"
              value={business.email}
              onChange={(e) => setBusiness({ ...business, email: e.target.value })}
              className="w-full rounded-xs border border-slate-300 px-3 py-2 text-xs"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">
              {isAr ? "الهاتف" : "Phone"}
            </label>
            <input
              type="text"
              value={business.phone}
              onChange={(e) => setBusiness({ ...business, phone: e.target.value })}
              className="w-full rounded-xs border border-slate-300 px-3 py-2 text-xs"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">
              {isAr ? "الموقع الإلكتروني" : "Website"}
            </label>
            <input
              type="text"
              value={business.website}
              onChange={(e) => setBusiness({ ...business, website: e.target.value })}
              className="w-full rounded-xs border border-slate-300 px-3 py-2 text-xs"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">
              {isAr ? "المدينة" : "City"}
            </label>
            <input
              type="text"
              value={business.city}
              onChange={(e) => setBusiness({ ...business, city: e.target.value })}
              className="w-full rounded-xs border border-slate-300 px-3 py-2 text-xs"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-semibold text-slate-600">
              {isAr ? "العنوان التفصيلي" : "Address"}
            </label>
            <input
              type="text"
              value={business.address}
              onChange={(e) => setBusiness({ ...business, address: e.target.value })}
              className="w-full rounded-xs border border-slate-300 px-3 py-2 text-xs"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">
              {isAr ? "الرمز البريدي" : "Postal Code"}
            </label>
            <input
              type="text"
              value={business.postalCode}
              onChange={(e) => setBusiness({ ...business, postalCode: e.target.value })}
              className="w-full rounded-xs border border-slate-300 px-3 py-2 text-xs"
            />
          </div>
          <div className="sm:col-span-3">
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-xs border border-blue-200 bg-blue-50/70 px-3 py-2 text-xs font-medium text-blue-900">
              <input
                type="checkbox"
                checked={syncCountryRules}
                onChange={(e) => setSyncCountryRules(e.target.checked)}
                className="h-3.5 w-3.5 accent-[#2b58c8]"
              />
              <span>
                {(() => {
                  const cp = getCountryPreset(business.country);
                  return isAr
                    ? `تطبيق قواعد دولة ${cp.name} عند الحفظ (تحديث شرائح ${cp.taxSystemName} وطرق الدفع والإعدادات البنكية)`
                    : `Apply ${cp.name} country rules on Save (loads ${cp.taxSystemName} slabs, regional payment methods & default staff bank country)`;
                })()}
              </span>
            </label>
          </div>
        </div>
      </section>

      {/* 2. System Configuration */}
      <section className="rounded-xs border border-slate-200 bg-white p-5 shadow-2xs space-y-4">
        <div className="flex items-center gap-2 border-b border-slate-100 pb-2.5">
          <Settings2 className="h-4 w-4 text-[#2b58c8]" />
          <h2 className="text-sm font-bold text-slate-800">
            {isAr ? "تهيئة النظام" : "System Configuration"}
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">
              {isAr ? "العملة الافتراضية" : "Default Currency"}
            </label>
            <select
              value={sysConfig.defaultCurrency}
              onChange={(e) =>
                setSysConfig({ ...sysConfig, defaultCurrency: e.target.value })
              }
              className="w-full rounded-xs border border-slate-300 bg-white px-3 py-2 text-xs"
            >
              {activeCurrencies.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.code} — {c.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">
              {isAr ? "لغة النظام" : "System Language"}
            </label>
            <select
              value={sysConfig.defaultLanguage}
              onChange={(e) =>
                setSysConfig({ ...sysConfig, defaultLanguage: e.target.value })
              }
              className="w-full rounded-xs border border-slate-300 bg-white px-3 py-2 text-xs"
            >
              {activeLanguages.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.nativeName} ({l.code})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">
              {isAr ? "المنطقة الزمنية" : "Timezone"}
            </label>
            <select
              value={sysConfig.timezone}
              onChange={(e) =>
                setSysConfig({ ...sysConfig, timezone: e.target.value })
              }
              className="w-full rounded-xs border border-slate-300 bg-white px-3 py-2 text-xs"
            >
              <option value="Asia/Riyadh">Asia/Riyadh (GMT+3)</option>
              <option value="Asia/Kolkata">Asia/Kolkata — IST (GMT+5:30)</option>
              <option value="Asia/Dubai">Asia/Dubai (GMT+4)</option>
              <option value="Asia/Bahrain">Asia/Bahrain (GMT+3)</option>
              <option value="Asia/Qatar">Asia/Qatar (GMT+3)</option>
              <option value="Asia/Kuwait">Asia/Kuwait (GMT+3)</option>
              <option value="Asia/Muscat">Asia/Muscat (GMT+4)</option>
              <option value="Africa/Cairo">Africa/Cairo (GMT+2)</option>
              <option value="Europe/London">Europe/London (GMT+0)</option>
              <option value="Europe/Berlin">Europe/Berlin (GMT+1)</option>
              <option value="America/New_York">America/New_York (EST)</option>
              <option value="UTC">UTC</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">
              {isAr ? "تنسيق التاريخ" : "Date Format"}
            </label>
            <select
              value={sysConfig.dateFormat}
              onChange={(e) =>
                setSysConfig({
                  ...sysConfig,
                  dateFormat: e.target.value as SystemConfigPayload["dateFormat"],
                })
              }
              className="w-full rounded-xs border border-slate-300 bg-white px-3 py-2 text-xs"
            >
              <option value="DD/MM/YYYY">DD/MM/YYYY</option>
              <option value="YYYY-MM-DD">YYYY-MM-DD</option>
              <option value="MM/DD/YYYY">MM/DD/YYYY</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">
              {isAr ? "بداية السنة المالية (الشهر)" : "Fiscal Year Start Month"}
            </label>
            <select
              value={sysConfig.fiscalYearStartMonth}
              onChange={(e) =>
                setSysConfig({
                  ...sysConfig,
                  fiscalYearStartMonth: Number(e.target.value) || 1,
                })
              }
              className="w-full rounded-xs border border-slate-300 bg-white px-3 py-2 text-xs"
            >
              {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((m) => (
                <option key={m} value={m}>
                  Month {m}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">
              {isAr ? "مهلة السداد الافتراضية (أيام)" : "Default Payment Terms (Days)"}
            </label>
            <input
              type="number"
              min="0"
              value={sysConfig.defaultPaymentTerms}
              onChange={(e) =>
                setSysConfig({
                  ...sysConfig,
                  defaultPaymentTerms: Number(e.target.value) || 0,
                })
              }
              className="w-full rounded-xs border border-slate-300 px-3 py-2 text-xs"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">
              {isAr ? "الخانات العشرية" : "Decimal Places"}
            </label>
            <select
              value={sysConfig.decimalPlaces}
              onChange={(e) =>
                setSysConfig({
                  ...sysConfig,
                  decimalPlaces: Number(e.target.value) || 2,
                })
              }
              className="w-full rounded-xs border border-slate-300 bg-white px-3 py-2 text-xs"
            >
              <option value={2}>2 (0.00)</option>
              <option value={3}>3 (0.000)</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap gap-6 pt-1">
          <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700">
            <input
              type="checkbox"
              checked={sysConfig.invoicePreviewBeforeSave}
              onChange={(e) =>
                setSysConfig({
                  ...sysConfig,
                  invoicePreviewBeforeSave: e.target.checked,
                })
              }
              className="h-4 w-4 rounded border-slate-300 text-[#2b58c8]"
            />
            <span>{isAr ? "معاينة الفاتورة قبل الحفظ" : "Preview invoices before saving"}</span>
          </label>
          <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700">
            <input
              type="checkbox"
              checked={sysConfig.enableMultiCurrency}
              onChange={(e) =>
                setSysConfig({
                  ...sysConfig,
                  enableMultiCurrency: e.target.checked,
                })
              }
              className="h-4 w-4 rounded border-slate-300 text-[#2b58c8]"
            />
            <span>{isAr ? "تفعيل تعدد العملات" : "Enable multi-currency transactions"}</span>
          </label>
        </div>
      </section>

      {/* 3. Admin Profile */}
      <section className="rounded-xs border border-slate-200 bg-white p-5 shadow-2xs space-y-4">
        <div className="flex items-center gap-2 border-b border-slate-100 pb-2.5">
          <UserCog className="h-4 w-4 text-[#5cb071]" />
          <h2 className="text-sm font-bold text-slate-800">
            {isAr ? "ملف المسؤول (Admin Profile)" : "Admin Profile"}
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">
              {isAr ? "اسم المسؤول" : "Admin Full Name"} *
            </label>
            <input
              type="text"
              required
              value={admin.fullName}
              onChange={(e) => setAdmin({ ...admin, fullName: e.target.value })}
              className="w-full rounded-xs border border-slate-300 px-3 py-2 text-xs"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">
              {isAr ? "البريد الإلكتروني للمسؤول" : "Admin Email"} *
            </label>
            <input
              type="email"
              required
              value={admin.email}
              onChange={(e) => setAdmin({ ...admin, email: e.target.value })}
              className="w-full rounded-xs border border-slate-300 px-3 py-2 text-xs"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">
              {isAr ? "الجوال / الهاتف" : "Phone / Mobile"}
            </label>
            <input
              type="text"
              value={admin.phone}
              onChange={(e) => setAdmin({ ...admin, phone: e.target.value })}
              className="w-full rounded-xs border border-slate-300 px-3 py-2 text-xs"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">
              {isAr ? "المسمى الوظيفي" : "Job Title"}
            </label>
            <input
              type="text"
              value={admin.jobTitle}
              onChange={(e) => setAdmin({ ...admin, jobTitle: e.target.value })}
              className="w-full rounded-xs border border-slate-300 px-3 py-2 text-xs"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">
              {isAr ? "اللغة المفضلة" : "Preferred Language"}
            </label>
            <select
              value={admin.preferredLanguage}
              onChange={(e) =>
                setAdmin({ ...admin, preferredLanguage: e.target.value })
              }
              className="w-full rounded-xs border border-slate-300 bg-white px-3 py-2 text-xs"
            >
              {activeLanguages.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.nativeName}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex flex-wrap gap-6 pt-1">
          <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700">
            <input
              type="checkbox"
              checked={admin.emailNotifications}
              onChange={(e) =>
                setAdmin({ ...admin, emailNotifications: e.target.checked })
              }
              className="h-4 w-4 rounded border-slate-300 text-[#2b58c8]"
            />
            <span>{isAr ? "استلام إشعارات البريد الإلكتروني" : "Receive system email alerts"}</span>
          </label>
          <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700">
            <input
              type="checkbox"
              checked={admin.twoFactorEnabled}
              onChange={(e) =>
                setAdmin({ ...admin, twoFactorEnabled: e.target.checked })
              }
              className="h-4 w-4 rounded border-slate-300 text-[#2b58c8]"
            />
            <span>{isAr ? "تفعيل التحقق بخطوتين (2FA)" : "Enable Two-Factor Authentication (2FA)"}</span>
          </label>
        </div>
      </section>
    </form>
  );
}
