"use client";

import React, { useEffect, useState } from "react";
import {
  Building2,
  Coins,
  Languages,
  Boxes,
  Plus,
  Save,
  CheckCircle2,
} from "lucide-react";
import { useLanguage } from "./LanguageProvider";
import { useWorkspace } from "./WorkspaceProvider";
import { useAuth } from "./AuthProvider";
import { SAAS_MODULE_REGISTRY } from "@/lib/modules";
import { getCountryFormMeta } from "@/lib/countries";
import { AmountInput } from "./AmountInput";

export function WorkspaceSettings() {
  const { t, locale } = useLanguage();
  const { workspace, countryProfile, refreshWorkspace, arabicEnabled } = useWorkspace();
  const orgMeta = getCountryFormMeta(countryProfile.code);
  const { user } = useAuth();
  const isPlatformOwner = Boolean(user?.isPlatformOwner);

  const [orgName, setOrgName] = useState(workspace.name);
  const [orgNameAr, setOrgNameAr] = useState(workspace.nameAr ?? "");
  const [vatNumber, setVatNumber] = useState(workspace.vatNumber ?? "");
  const [crNumber, setCrNumber] = useState(workspace.crNumber ?? "");
  const [address, setAddress] = useState(workspace.address ?? "");
  const [defaultTaxRate, setDefaultTaxRate] = useState(
    String(workspace.defaultTaxRate ?? 15)
  );
  const [savingOrg, setSavingOrg] = useState(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Add Currency form
  const [currCode, setCurrCode] = useState("");
  const [currName, setCurrName] = useState("");
  const [currSymbol, setCurrSymbol] = useState("");
  const [currRate, setCurrRate] = useState("1");
  const [addingCurr, setAddingCurr] = useState(false);

  // Add Language form
  const [langCode, setLangCode] = useState("");
  const [langName, setLangName] = useState("");
  const [langNative, setLangNative] = useState("");
  const [langDir, setLangDir] = useState<"ltr" | "rtl">("ltr");
  const [addingLang, setAddingLang] = useState(false);
  const [togglingModuleId, setTogglingModuleId] = useState<string | null>(null);

  useEffect(() => {
    setOrgName(workspace.name);
    setOrgNameAr(workspace.nameAr ?? "");
    setVatNumber(workspace.vatNumber ?? "");
    setCrNumber(workspace.crNumber ?? "");
    setAddress(workspace.address ?? "");
    setDefaultTaxRate(String(workspace.defaultTaxRate ?? 15));
  }, [workspace]);

  const showSuccess = (msg: string) => {
    setSavedNotice(msg);
    setTimeout(() => setSavedNotice(null), 3000);
  };

  const handleSaveOrg = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSavingOrg(true);
    try {
      const res = await fetch("/api/workspace", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: orgName,
          nameAr: orgNameAr,
          vatNumber,
          crNumber,
          address,
          defaultTaxRate: Number(defaultTaxRate) || 0,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to update organization.");
        return;
      }
      await refreshWorkspace();
      showSuccess(t.settings.saveOrg);
    } catch {
      setError("Network error while saving workspace settings.");
    } finally {
      setSavingOrg(false);
    }
  };

  const handleAddCurrency = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!currCode.trim() || !currName.trim()) return;
    setAddingCurr(true);
    try {
      const res = await fetch("/api/workspace/currencies", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code: currCode.trim().toUpperCase(),
          name: currName.trim(),
          symbol: currSymbol.trim() || currCode.trim().toUpperCase(),
          exchangeRate: Number(currRate) || 1,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to add currency.");
        return;
      }
      setCurrCode("");
      setCurrName("");
      setCurrSymbol("");
      setCurrRate("1");
      await refreshWorkspace();
    } catch {
      setError("Network error while adding currency.");
    } finally {
      setAddingCurr(false);
    }
  };

  const handleCurrencyPatch = async (
    code: string,
    patch: { isActive?: boolean; isDefault?: boolean }
  ) => {
    await fetch("/api/workspace/currencies", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code, ...patch }),
    });
    await refreshWorkspace();
  };

  const handleAddLanguage = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!langCode.trim() || !langName.trim()) return;
    setAddingLang(true);
    try {
      const res = await fetch("/api/workspace/languages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code: langCode.trim().toLowerCase(),
          name: langName.trim(),
          nativeName: langNative.trim() || langName.trim(),
          direction: langDir,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to add language.");
        return;
      }
      setLangCode("");
      setLangName("");
      setLangNative("");
      setLangDir("ltr");
      await refreshWorkspace();
    } catch {
      setError("Network error while adding language.");
    } finally {
      setAddingLang(false);
    }
  };

  const handleLanguagePatch = async (
    code: string,
    patch: { isActive?: boolean; isDefault?: boolean }
  ) => {
    await fetch("/api/workspace/languages", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code, ...patch }),
    });
    await refreshWorkspace();
  };

  const handleToggleOptionalModule = async (modId: string) => {
    setTogglingModuleId(modId);
    setError(null);
    try {
      const current = workspace.enabledModules || ["sales.invoicing"];
      const exists = current.includes(modId);
      const nextModules = exists
        ? current.filter((m) => m !== modId)
        : [...current, modId];
      const res = await fetch("/api/workspace", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ enabledModules: nextModules }),
      });
      if (res.ok) {
        await refreshWorkspace();
        setSavedNotice(
          exists
            ? locale === "ar"
              ? "تم إيقاف الوحدة الاختيارية."
              : "Optional SaaS module disabled."
            : locale === "ar"
              ? "تم تفعيل ومنح صلاحية الوحدة بنجاح."
              : "Optional SaaS module enabled & granted."
        );
        setTimeout(() => setSavedNotice(null), 3000);
      }
    } finally {
      setTogglingModuleId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          {t.settings.title}
        </h1>
        <p className="mt-1 text-sm text-slate-500">{t.settings.subtitle}</p>
      </div>

      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}
      {savedNotice && (
        <div className="inline-flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm font-medium text-emerald-800">
          <CheckCircle2 className="h-4 w-4" />
          <span>{savedNotice}</span>
        </div>
      )}

      {/* Organization Profile */}
      <form
        onSubmit={handleSaveOrg}
        className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6"
      >
        <div className="mb-4 flex items-center gap-2 text-base font-semibold text-slate-900">
          <Building2 className="h-5 w-5 text-emerald-600" />
          <h2>{t.settings.orgTitle}</h2>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">
              {arabicEnabled ? t.settings.orgNameEn : "Organization Name"}
            </label>
            <input
              type="text"
              value={orgName}
              onChange={(e) => setOrgName(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          {arabicEnabled && (
            <div>
              <label className="mb-1.5 block text-sm font-medium text-slate-700">
                {t.settings.orgNameAr}
              </label>
              <input
                type="text"
                dir="rtl"
                value={orgNameAr}
                onChange={(e) => setOrgNameAr(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          )}
          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">
              {t.settings.defaultTaxRate}
            </label>
            <AmountInput
              value={defaultTaxRate}
              onChange={(e) => setDefaultTaxRate(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-end text-sm"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">
              {locale === "ar" ? orgMeta.taxIdLabelAr : orgMeta.taxIdLabel} ({locale === "ar" ? "اختياري" : "Optional"})
            </label>
            <input
              type="text"
              value={vatNumber}
              onChange={(e) => setVatNumber(e.target.value)}
              placeholder={`${orgMeta.taxIdPlaceholder} (${locale === "ar" ? "اختياري" : "Optional"})`}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">
              {locale === "ar" ? orgMeta.regLabelAr : orgMeta.regLabel} ({locale === "ar" ? "اختياري" : "Optional"})
            </label>
            <input
              type="text"
              value={crNumber}
              onChange={(e) => setCrNumber(e.target.value)}
              placeholder={`${orgMeta.regPlaceholder} (${locale === "ar" ? "اختياري" : "Optional"})`}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">
              {t.settings.address}
            </label>
            <input
              type="text"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
        </div>

        <div className="mt-4 flex justify-end">
          <button
            type="submit"
            disabled={savingOrg}
            className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
          >
            <Save className="h-4 w-4" />
            <span>{savingOrg ? t.common.saving : t.settings.saveOrg}</span>
          </button>
        </div>
      </form>

      {/* Currencies & Languages */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Currencies */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
          <div className="mb-4 flex items-center gap-2 text-base font-semibold text-slate-900">
            <Coins className="h-5 w-5 text-emerald-600" />
            <h2>{t.settings.currenciesTitle}</h2>
          </div>

          <div className="space-y-2">
            {workspace.currencies.map((c) => (
              <div
                key={c.code}
                className="flex items-center justify-between rounded-lg border border-slate-100 bg-slate-50 px-3 py-2 text-sm"
              >
                <div>
                  <span className="font-mono font-bold text-slate-900">
                    {c.code}
                  </span>{" "}
                  <span className="text-slate-600">
                    — {locale === "ar" && c.nameAr ? c.nameAr : c.name} (
                    {c.symbol})
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  {c.isDefault ? (
                    <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-semibold text-emerald-700">
                      {t.settings.defaultLabel}
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() =>
                        handleCurrencyPatch(c.code, { isDefault: true })
                      }
                      className="text-xs font-medium text-emerald-700 hover:underline"
                    >
                      {t.settings.setDefault}
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={c.isDefault}
                    onClick={() =>
                      handleCurrencyPatch(c.code, { isActive: !c.isActive })
                    }
                    className={`rounded-md px-2 py-0.5 text-xs font-semibold ${
                      c.isActive
                        ? "bg-slate-900 text-white"
                        : "bg-slate-200 text-slate-600"
                    } disabled:opacity-60`}
                  >
                    {c.isActive ? t.common.active : t.common.inactive}
                  </button>
                </div>
              </div>
            ))}
          </div>

          <form
            onSubmit={handleAddCurrency}
            className="mt-4 grid grid-cols-2 gap-2 border-t border-slate-100 pt-4 sm:grid-cols-4"
          >
            <input
              type="text"
              required
              maxLength={6}
              placeholder={t.settings.code}
              value={currCode}
              onChange={(e) => setCurrCode(e.target.value)}
              className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs uppercase"
            />
            <input
              type="text"
              required
              placeholder={t.settings.name}
              value={currName}
              onChange={(e) => setCurrName(e.target.value)}
              className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
            />
            <input
              type="text"
              placeholder={t.settings.symbol}
              value={currSymbol}
              onChange={(e) => setCurrSymbol(e.target.value)}
              className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
            />
            <button
              type="submit"
              disabled={addingCurr}
              className="inline-flex items-center justify-center gap-1 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>{t.settings.addCurrency}</span>
            </button>
          </form>
        </div>

        {/* Languages */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
          <div className="mb-4 flex items-center gap-2 text-base font-semibold text-slate-900">
            <Languages className="h-5 w-5 text-emerald-600" />
            <h2>{t.settings.languagesTitle}</h2>
          </div>

          <div className="space-y-2">
            {workspace.languages.map((lang) => (
              <div
                key={lang.code}
                className="flex items-center justify-between rounded-lg border border-slate-100 bg-slate-50 px-3 py-2 text-sm"
              >
                <div>
                  <span className="font-mono font-bold uppercase text-slate-900">
                    {lang.code}
                  </span>{" "}
                  <span className="text-slate-600">
                    — {lang.nativeName} ({lang.direction.toUpperCase()})
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  {lang.isDefault ? (
                    <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-semibold text-emerald-700">
                      {t.settings.defaultLabel}
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() =>
                        handleLanguagePatch(lang.code, { isDefault: true })
                      }
                      className="text-xs font-medium text-emerald-700 hover:underline"
                    >
                      {t.settings.setDefault}
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={lang.isDefault}
                    onClick={() =>
                      handleLanguagePatch(lang.code, {
                        isActive: !lang.isActive,
                      })
                    }
                    className={`rounded-md px-2 py-0.5 text-xs font-semibold ${
                      lang.isActive
                        ? "bg-slate-900 text-white"
                        : "bg-slate-200 text-slate-600"
                    } disabled:opacity-60`}
                  >
                    {lang.isActive ? t.common.active : t.common.inactive}
                  </button>
                </div>
              </div>
            ))}
          </div>

          <form
            onSubmit={handleAddLanguage}
            className="mt-4 grid grid-cols-2 gap-2 border-t border-slate-100 pt-4 sm:grid-cols-5"
          >
            <input
              type="text"
              required
              maxLength={10}
              placeholder={t.settings.code}
              value={langCode}
              onChange={(e) => setLangCode(e.target.value)}
              className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs lowercase"
            />
            <input
              type="text"
              required
              placeholder={t.settings.name}
              value={langName}
              onChange={(e) => setLangName(e.target.value)}
              className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
            />
            <input
              type="text"
              placeholder={t.settings.nativeName}
              value={langNative}
              onChange={(e) => setLangNative(e.target.value)}
              className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
            />
            <select
              value={langDir}
              onChange={(e) =>
                setLangDir(e.target.value === "rtl" ? "rtl" : "ltr")
              }
              className="rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs"
            >
              <option value="ltr">LTR</option>
              <option value="rtl">RTL</option>
            </select>
            <button
              type="submit"
              disabled={addingLang}
              className="inline-flex items-center justify-center gap-1 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>{t.settings.addLanguage}</span>
            </button>
          </form>
        </div>
      </div>

      {/* SaaS Modules Registry */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
        <div className="mb-1 flex items-center gap-2 text-base font-semibold text-slate-900">
          <Boxes className="h-5 w-5 text-emerald-600" />
          <h2>{t.settings.modulesTitle}</h2>
        </div>
        <p className="mb-4 text-sm text-slate-600">
          {t.settings.modulesSubtitle}
        </p>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {SAAS_MODULE_REGISTRY.map((mod) => {
            const enabled = workspace.enabledModules.includes(mod.id);
            return (
              <div
                key={mod.id}
                className={`flex flex-col justify-between rounded-xl border p-4 ${
                  mod.implemented && enabled
                    ? "border-emerald-200 bg-emerald-50/40"
                    : "border-slate-200 bg-slate-50/60"
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-base font-bold text-slate-900">
                      {locale === "ar" ? mod.nameAr : mod.nameEn}
                    </p>
                    <span
                      className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                        mod.implemented && enabled
                          ? "bg-emerald-600 text-white"
                          : mod.optionalToggle
                            ? "bg-amber-100 text-amber-800"
                            : "bg-slate-200 text-slate-700"
                      }`}
                    >
                      {mod.implemented
                        ? enabled
                          ? t.settings.activeBadge
                          : locale === "ar"
                            ? "اختياري (مغلق)"
                            : "Optional (Off)"
                        : t.settings.plannedBadge}
                    </span>
                  </div>
                  <p className="mt-1.5 text-sm text-slate-600">
                    {locale === "ar" ? mod.descriptionAr : mod.descriptionEn}
                  </p>
                </div>

                {mod.optionalToggle && (
                  <div className="mt-3 flex items-center justify-between border-t border-slate-200/70 pt-3">
                    <span className="text-xs font-medium text-slate-500">
                      {locale === "ar" ? "تحكم SaaS للعميل" : "Customer Add-on Access"}
                    </span>
                    {isPlatformOwner ? (
                      <button
                        type="button"
                        disabled={togglingModuleId === mod.id}
                        onClick={() => void handleToggleOptionalModule(mod.id)}
                        className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                          enabled
                            ? "bg-rose-50 text-rose-700 hover:bg-rose-100"
                            : "bg-emerald-600 text-white hover:bg-emerald-700"
                        }`}
                      >
                        {togglingModuleId === mod.id
                          ? "..."
                          : enabled
                            ? locale === "ar"
                              ? "إيقاف الوصول"
                              : "Revoke / Disable"
                            : locale === "ar"
                              ? "منح وتفعيل الوصول"
                              : "Grant / Enable"}
                      </button>
                    ) : (
                      <span className="rounded bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-600">
                        {locale === "ar" ? "بإدارة مزود الخدمة" : "Managed by Provider"}
                      </span>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
