"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Loader2,
  Plus,
} from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";
import { useWorkspace } from "@/components/WorkspaceProvider";

interface ZatcaBranchRow {
  id: string;
  branchName: string;
  branchCode: string;
  city: string | null;
  egsSerial: string | null;
  otp: string | null;
  certificateStatus: string;
}

const STEPS = [
  { num: 1, key: "phase", en: "Phase", ar: "المرحلة" },
  { num: 2, key: "company", en: "Company", ar: "الشركة" },
  { num: 3, key: "branches", en: "Branches", ar: "الفروع" },
  { num: 4, key: "template", en: "Template", ar: "القالب" },
  { num: 5, key: "review", en: "Review", ar: "المراجعة" },
];

export default function ZatcaSetupWizardPage() {
  const router = useRouter();
  const { locale } = useLanguage();
  const { workspace, refreshWorkspace } = useWorkspace();
  const isAr = locale === "ar";

  const [step, setStep] = useState(2); // Opens cleanly with Step 2 visible or Step 1 clickable
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Step 1: Phase
  const [phase, setPhase] = useState<"PHASE_1" | "PHASE_2">("PHASE_2");
  const [environment, setEnvironment] = useState<"SANDBOX" | "SIMULATION" | "PRODUCTION">("SANDBOX");
  const [sendingMode, setSendingMode] = useState<"MANUAL" | "AUTO_ON_ISSUE" | "SCHEDULED">("AUTO_ON_ISSUE");
  const [autoClearB2B, setAutoClearB2B] = useState(true);
  const [autoReportB2C, setAutoReportB2C] = useState(true);

  // Step 2: Company (matches Screenshot 2)
  const [organizationName, setOrganizationName] = useState(workspace.name);
  const [vatNumber, setVatNumber] = useState(workspace.vatNumber ?? "");
  const [industryCategory, setIndustryCategory] = useState("General");
  const [commonName, setCommonName] = useState(workspace.name);
  const [crNumber, setCrNumber] = useState(workspace.crNumber ?? "");
  const [city, setCity] = useState("Riyadh");
  const [address, setAddress] = useState(workspace.address ?? "");

  // Step 3: Branches
  const [branches, setBranches] = useState<ZatcaBranchRow[]>([]);
  const [branchQuota, setBranchQuota] = useState<{ branchesCount: number; maxBranches: number } | null>(null);
  const [newBranchName, setNewBranchName] = useState("");
  const [newBranchCode, setNewBranchCode] = useState("");
  const [newBranchCity, setNewBranchCity] = useState("Riyadh");
  const [newBranchOtp, setNewBranchOtp] = useState("");

  // Step 4: Template
  const [invoiceLayout, setInvoiceLayout] = useState<"CLASSIC" | "MODERN" | "MINIMAL">(
    workspace.invoiceLayout || "CLASSIC"
  );
  const [invoicingMethod, setInvoicingMethod] = useState<"BOTH" | "PRINT" | "EMAIL_PDF">(
    workspace.invoicingMethod || "BOTH"
  );

  const loadZatca = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/e-invoicing", { cache: "no-store" });
      const data = await res.json();
      if (data.settings) {
        const s = data.settings;
        setPhase(s.phase || "PHASE_1");
        setEnvironment(s.environment || "SANDBOX");
        setSendingMode(s.sendingMode || "MANUAL");
        setAutoClearB2B(Boolean(s.autoClearB2B));
        setAutoReportB2C(Boolean(s.autoReportB2C));
        setOrganizationName(s.organizationName || workspace.name);
        setVatNumber(s.vatNumber || workspace.vatNumber || "");
        setIndustryCategory(s.industryCategory || "General");
        setCommonName(s.commonName || workspace.name);
        setCrNumber(s.crNumber || workspace.crNumber || "");
        setCity(s.city || "Riyadh");
        setAddress(s.address || workspace.address || "");
      }
      setBranches(Array.isArray(data.branches) ? data.branches : []);
      if (data.branchQuota) setBranchQuota(data.branchQuota);
    } finally {
      setLoading(false);
    }
  }, [workspace]);

  useEffect(() => {
    void loadZatca();
  }, [loadZatca]);

  const saveStepAndContinue = async (nextStep?: number, redirectOnDone = false) => {
    if (step === 2 && (!organizationName.trim() || !commonName.trim())) {
      setError(
        isAr
          ? "يرجى إدخال اسم المنشأة والاسم الشائع."
          : "Organization Name and Common Name are required."
      );
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/e-invoicing", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          phase,
          environment,
          sendingMode,
          autoClearB2B,
          autoReportB2C,
          organizationName: organizationName.trim(),
          vatNumber: vatNumber.trim() || null,
          industryCategory: industryCategory.trim() || "General",
          commonName: commonName.trim(),
          crNumber: crNumber.trim() || null,
          city: city.trim() || null,
          address: address.trim() || null,
        }),
      });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        setError(d.error || "Failed saving ZATCA settings.");
        return;
      }

      // Also keep Workspace company VAT/CR & template settings synced
      await fetch("/api/workspace", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: organizationName.trim(),
          vatNumber: vatNumber.trim() || null,
          crNumber: crNumber.trim() || null,
          address: address.trim() || null,
          invoiceLayout,
          invoicingMethod,
        }),
      });
      await refreshWorkspace();

      if (redirectOnDone) {
        setNotice(
          isAr ? "تم إكمال وحفظ إعداد الزكاة والدخل بنجاح." : "ZATCA setup completed and saved."
        );
        router.push("/dashboard");
        router.refresh();
      } else if (nextStep) {
        setStep(nextStep);
      }
    } finally {
      setSaving(false);
    }
  };

  const handleAddBranch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newBranchName.trim()) return;
    setSaving(true);
    try {
      const res = await fetch("/api/e-invoicing/branches", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          branchName: newBranchName.trim(),
          branchCode: newBranchCode.trim() || undefined,
          city: newBranchCity.trim() || undefined,
          otp: newBranchOtp.trim() || undefined,
          egsSerial: `1-ERP|2-POS|3-${Date.now().toString().slice(-3)}`,
        }),
      });
      if (res.ok) {
        setNewBranchName("");
        setNewBranchCode("");
        setNewBranchOtp("");
        setError(null);
        await loadZatca();
      } else {
        const d = await res.json().catch(() => ({}));
        setError(d.error || "Failed to add branch.");
      }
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
    <div className="mx-auto max-w-[880px] space-y-6 py-2">
      {/* Top 5-Step Progress Stepper matching Screenshot 2 */}
      <div className="flex flex-wrap items-center justify-center gap-3 border-b border-slate-200 bg-white px-4 py-4 shadow-2xs rounded-xs">
        {STEPS.map((s, idx) => {
          const isDone = s.num < step;
          const isActive = s.num === step;
          return (
            <React.Fragment key={s.key}>
              <button
                type="button"
                onClick={() => setStep(s.num)}
                className="flex items-center gap-2 text-xs font-semibold transition"
              >
                <span
                  className={`flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-bold ${
                    isDone
                      ? "bg-[#5cb071] text-white"
                      : isActive
                        ? "bg-[#2b58c8] text-white"
                        : "border border-slate-300 bg-white text-slate-400"
                  }`}
                >
                  {isDone ? <Check className="h-3.5 w-3.5" /> : s.num}
                </span>
                <span
                  className={
                    isActive
                      ? "text-slate-900 font-bold"
                      : isDone
                        ? "text-slate-700"
                        : "text-slate-400"
                  }
                >
                  {isAr ? s.ar : s.en}
                </span>
              </button>
              {idx < STEPS.length - 1 && (
                <div
                  className={`hidden h-0.5 w-10 sm:block ${
                    isDone ? "bg-[#5cb071]" : "bg-slate-200"
                  }`}
                />
              )}
            </React.Fragment>
          );
        })}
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

      {/* STEP 1: PHASE */}
      {step === 1 && (
        <div className="space-y-5">
          <div>
            <p className="text-xs font-semibold text-[#2b58c8]">
              {isAr ? "الخطوة 1 من 5" : "Step 1 of 5"}
            </p>
            <h1 className="mt-1 text-2xl font-bold text-slate-900">
              {isAr ? "اختر مرحلة الربط مع الزكاة والدخل" : "Select ZATCA E-Invoicing Phase"}
            </h1>
            <p className="mt-1 text-xs text-slate-500">
              {isAr
                ? "اختر المرحلة الأولى (الإصدار والرمز QR) أو المرحلة الثانية (الربط والتكامل)."
                : "Configure Phase 1 (QR Generation) or Phase 2 (Integration & Clearance/Reporting)."}
            </p>
          </div>

          <div className="rounded-xs border border-slate-200 bg-white p-5 shadow-2xs space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                  {isAr ? "المرحلة" : "ZATCA Phase"} *
                </label>
                <select
                  value={phase}
                  onChange={(e) => setPhase(e.target.value as "PHASE_1" | "PHASE_2")}
                  className="w-full rounded-xs border border-slate-300 bg-white px-3 py-2 text-xs"
                >
                  <option value="PHASE_1">Phase 1 — Generation</option>
                  <option value="PHASE_2">Phase 2 — Integration</option>
                </select>
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                  {isAr ? "البيئة" : "Environment"}
                </label>
                <select
                  value={environment}
                  onChange={(e) => setEnvironment(e.target.value as typeof environment)}
                  className="w-full rounded-xs border border-slate-300 bg-white px-3 py-2 text-xs"
                >
                  <option value="SANDBOX">Sandbox (Testing)</option>
                  <option value="SIMULATION">Simulation (Fatoora)</option>
                  <option value="PRODUCTION">Production (Live Fatoora)</option>
                </select>
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                  {isAr ? "وضع الإرسال" : "Sending Mode"}
                </label>
                <select
                  value={sendingMode}
                  onChange={(e) => setSendingMode(e.target.value as typeof sendingMode)}
                  className="w-full rounded-xs border border-slate-300 bg-white px-3 py-2 text-xs"
                >
                  <option value="AUTO_ON_ISSUE">Auto on Issue</option>
                  <option value="MANUAL">Manual Submission</option>
                  <option value="SCHEDULED">Scheduled Batch</option>
                </select>
              </div>
            </div>

            <div className="flex flex-wrap gap-6 pt-2">
              <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700">
                <input
                  type="checkbox"
                  checked={autoClearB2B}
                  onChange={(e) => setAutoClearB2B(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-[#2b58c8]"
                />
                <span>{isAr ? "اعتماد فوري لفواتير الشركات B2B" : "Auto-Clear B2B Standard Invoices"}</span>
              </label>
              <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700">
                <input
                  type="checkbox"
                  checked={autoReportB2C}
                  onChange={(e) => setAutoReportB2C(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-[#2b58c8]"
                />
                <span>{isAr ? "تبليغ فوري للفواتير المبسطة B2C" : "Auto-Report B2C Simplified Invoices"}</span>
              </label>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-1.5 rounded-xs bg-slate-200 px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-300"
            >
              <ArrowLeft className="h-3.5 w-3.5 rtl:rotate-180" />
              <span>{isAr ? "رجوع" : "Back"}</span>
            </Link>
            <button
              type="button"
              disabled={saving}
              onClick={() => void saveStepAndContinue(2)}
              className="inline-flex items-center gap-1.5 rounded-xs bg-[#2b58c8] px-6 py-2.5 text-xs font-semibold text-white hover:bg-[#2349a8] disabled:opacity-60"
            >
              <span>{isAr ? "متابعة" : "Continue"}</span>
              <ArrowRight className="h-3.5 w-3.5 rtl:rotate-180" />
            </button>
          </div>
        </div>
      )}

      {/* STEP 2: COMPANY (Matches Screenshot 2 directly) */}
      {step === 2 && (
        <div className="space-y-5">
          <div>
            <p className="text-xs font-semibold text-[#2b58c8]">
              {isAr ? "الخطوة 2 من 5" : "Step 2 of 5"}
            </p>
            <h1 className="mt-1 text-2xl font-bold text-slate-900">
              {isAr ? "تحقق من بيانات شركتك" : "Check Your Company Details"}
            </h1>
            <p className="mt-1 text-xs text-slate-500">
              {isAr
                ? "يجب أن تطابق هذه البيانات حسابك في بوابة فاتورة (Fatoora)."
                : "They must match your Fatoora account."}
            </p>
          </div>

          <div className="overflow-hidden rounded-xs border border-slate-200 bg-white shadow-2xs">
            <div className="flex items-center justify-between border-b border-slate-200 bg-[#f4f6f9] px-5 py-3">
              <span className="text-xs font-bold text-slate-800">
                {isAr ? "معلومات الشركة" : "Company Information"}
              </span>
              <span className="text-[11px] text-slate-500">
                {isAr ? "مُعبأة تلقائياً من حسابك" : "Prefilled from Your Account"}
              </span>
            </div>

            <div className="grid grid-cols-1 gap-4 p-5 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                  {isAr ? "اسم المنشأة" : "Organization Name"} <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={organizationName}
                  onChange={(e) => setOrganizationName(e.target.value)}
                  className="w-full rounded-xs border border-slate-300 px-3 py-2 text-xs text-slate-900"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                  {isAr ? "الرقم الضريبي (اختياري)" : "VAT Number (Optional)"}
                </label>
                <input
                  type="text"
                  value={vatNumber}
                  onChange={(e) => setVatNumber(e.target.value)}
                  placeholder={isAr ? "300xxxxxxxxx003 (اختياري)" : "300xxxxxxxxx003 (Optional)"}
                  className="w-full rounded-xs border border-slate-300 px-3 py-2 font-mono text-xs text-slate-900"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                  {isAr ? "فئة النشاط التجاري" : "Industry Business Category"} <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={industryCategory}
                  onChange={(e) => setIndustryCategory(e.target.value)}
                  className="w-full rounded-xs border border-slate-300 px-3 py-2 text-xs text-slate-900"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                  {isAr ? "الاسم الشائع (Common Name)" : "Common Name"} <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={commonName}
                  onChange={(e) => setCommonName(e.target.value)}
                  className="w-full rounded-xs border border-slate-300 px-3 py-2 text-xs text-slate-900"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                  {isAr ? "السجل التجاري (اختياري)" : "CR Number (Optional)"}
                </label>
                <input
                  type="text"
                  value={crNumber}
                  onChange={(e) => setCrNumber(e.target.value)}
                  placeholder={isAr ? "1010xxxxxx (اختياري)" : "1010xxxxxx (Optional)"}
                  className="w-full rounded-xs border border-slate-300 px-3 py-2 font-mono text-xs text-slate-900"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                  {isAr ? "المدينة" : "City"}
                </label>
                <input
                  type="text"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="w-full rounded-xs border border-slate-300 px-3 py-2 text-xs text-slate-900"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                  {isAr ? "العنوان" : "Address"}
                </label>
                <input
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  className="w-full rounded-xs border border-slate-300 px-3 py-2 text-xs text-slate-900"
                />
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setStep(1)}
              className="inline-flex items-center gap-1.5 rounded-xs bg-slate-200 px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-300"
            >
              <ArrowLeft className="h-3.5 w-3.5 rtl:rotate-180" />
              <span>{isAr ? "رجوع" : "Back"}</span>
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => void saveStepAndContinue(3)}
              className="inline-flex items-center gap-1.5 rounded-xs bg-[#2b58c8] px-6 py-2.5 text-xs font-semibold text-white hover:bg-[#2349a8] disabled:opacity-60"
            >
              <span>{isAr ? "متابعة" : "Continue"}</span>
              <ArrowRight className="h-3.5 w-3.5 rtl:rotate-180" />
            </button>
          </div>
        </div>
      )}

      {/* STEP 3: BRANCHES */}
      {step === 3 && (
        <div className="space-y-5">
          <div>
            <p className="text-xs font-semibold text-[#2b58c8]">
              {isAr ? "الخطوة 3 من 5" : "Step 3 of 5"}
            </p>
            <h1 className="mt-1 text-2xl font-bold text-slate-900">
              {isAr ? "فروع المنشأة وأجهزة EGS" : "Branches & EGS Devices"}
            </h1>
            <p className="mt-1 text-xs text-slate-500">
              {isAr
                ? "أضف الفروع وأدخل رمز التحقق OTP من بوابة فاتورة لربط الشهادة."
                : "Register branches and optional Fatoora OTP to generate compliance certificates."}
            </p>
          </div>

          <div className="rounded-xs border border-slate-200 bg-white p-5 shadow-2xs space-y-4">
            {branchQuota && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xs border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs">
                <span className="font-semibold text-slate-700">
                  {isAr ? "الفروع المسموح بها:" : "Branches Quota:"}{" "}
                  <strong className="text-[#2b58c8]">
                    {branchQuota.branchesCount} / {branchQuota.maxBranches}
                  </strong>
                </span>
                <Link
                  href="/settings/subscription"
                  className="font-semibold text-[#2b58c8] hover:underline"
                >
                  {isAr ? "زيادة عدد الفروع ←" : "Add More Branches →"}
                </Link>
              </div>
            )}
            <form onSubmit={handleAddBranch} className="grid grid-cols-1 gap-3 sm:grid-cols-5">
              <input
                type="text"
                required
                value={newBranchName}
                onChange={(e) => setNewBranchName(e.target.value)}
                placeholder={isAr ? "اسم الفرع" : "Branch Name *"}
                className="rounded-xs border border-slate-300 px-3 py-2 text-xs sm:col-span-2"
              />
              <input
                type="text"
                value={newBranchCode}
                onChange={(e) => setNewBranchCode(e.target.value)}
                placeholder="BR-002"
                className="rounded-xs border border-slate-300 px-3 py-2 font-mono text-xs"
              />
              <input
                type="text"
                value={newBranchOtp}
                onChange={(e) => setNewBranchOtp(e.target.value)}
                placeholder="Fatoora OTP"
                className="rounded-xs border border-slate-300 px-3 py-2 font-mono text-xs"
              />
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center justify-center gap-1 rounded-xs bg-[#5cb071] px-3 py-2 text-xs font-semibold text-white hover:bg-[#4ea062]"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>{isAr ? "إضافة فرع" : "Add Branch"}</span>
              </button>
            </form>

            <table className="w-full border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-[#f4f6f9] text-[11px] font-bold uppercase text-slate-600">
                  <th className="px-3 py-2 text-start">Code</th>
                  <th className="px-3 py-2 text-start">Branch Name</th>
                  <th className="px-3 py-2 text-start">City</th>
                  <th className="px-3 py-2 text-start">EGS Serial</th>
                  <th className="px-3 py-2 text-center">Certificate Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {branches.map((b) => (
                  <tr key={b.id}>
                    <td className="px-3 py-2 font-mono font-semibold">{b.branchCode}</td>
                    <td className="px-3 py-2 font-semibold text-slate-900">{b.branchName}</td>
                    <td className="px-3 py-2 text-slate-600">{b.city || "—"}</td>
                    <td className="px-3 py-2 font-mono text-slate-500">{b.egsSerial || "—"}</td>
                    <td className="px-3 py-2 text-center">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          b.certificateStatus === "NOT_CONNECTED"
                            ? "bg-amber-50 text-amber-700"
                            : "bg-emerald-50 text-emerald-700"
                        }`}
                      >
                        {b.certificateStatus}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setStep(2)}
              className="inline-flex items-center gap-1.5 rounded-xs bg-slate-200 px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-300"
            >
              <ArrowLeft className="h-3.5 w-3.5 rtl:rotate-180" />
              <span>{isAr ? "رجوع" : "Back"}</span>
            </button>
            <button
              type="button"
              onClick={() => setStep(4)}
              className="inline-flex items-center gap-1.5 rounded-xs bg-[#2b58c8] px-6 py-2.5 text-xs font-semibold text-white hover:bg-[#2349a8]"
            >
              <span>{isAr ? "متابعة" : "Continue"}</span>
              <ArrowRight className="h-3.5 w-3.5 rtl:rotate-180" />
            </button>
          </div>
        </div>
      )}

      {/* STEP 4: TEMPLATE */}
      {step === 4 && (
        <div className="space-y-5">
          <div>
            <p className="text-xs font-semibold text-[#2b58c8]">
              {isAr ? "الخطوة 4 من 5" : "Step 4 of 5"}
            </p>
            <h1 className="mt-1 text-2xl font-bold text-slate-900">
              {isAr ? "قالب الفاتورة الإلكترونية وطريقة الإصدار" : "E-Invoice Print Template & Method"}
            </h1>
            <p className="mt-1 text-xs text-slate-500">
              {isAr
                ? "اختر تصميم الفاتورة المتوافق مع متطلبات الزكاة والدخل ورمز QR."
                : "Select your default ZATCA QR tax invoice layout and delivery method."}
            </p>
          </div>

          <div className="rounded-xs border border-slate-200 bg-white p-5 shadow-2xs grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                {isAr ? "تصميم الفاتورة" : "Invoice Layout Style"}
              </label>
              <select
                value={invoiceLayout}
                onChange={(e) => setInvoiceLayout(e.target.value as typeof invoiceLayout)}
                className="w-full rounded-xs border border-slate-300 bg-white px-3 py-2 text-xs"
              >
                <option value="CLASSIC">Classic Tax Invoice (TLV QR)</option>
                <option value="MODERN">Modern Bilingual Layout</option>
                <option value="MINIMAL">Minimal Clean Invoice</option>
              </select>
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                {isAr ? "طريقة الفوترة الافتراضية" : "Invoicing Method"}
              </label>
              <select
                value={invoicingMethod}
                onChange={(e) => setInvoicingMethod(e.target.value as typeof invoicingMethod)}
                className="w-full rounded-xs border border-slate-300 bg-white px-3 py-2 text-xs"
              >
                <option value="BOTH">Print & Email PDF</option>
                <option value="PRINT">Print Only</option>
                <option value="EMAIL_PDF">Email PDF Only</option>
              </select>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setStep(3)}
              className="inline-flex items-center gap-1.5 rounded-xs bg-slate-200 px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-300"
            >
              <ArrowLeft className="h-3.5 w-3.5 rtl:rotate-180" />
              <span>{isAr ? "رجوع" : "Back"}</span>
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => void saveStepAndContinue(5)}
              className="inline-flex items-center gap-1.5 rounded-xs bg-[#2b58c8] px-6 py-2.5 text-xs font-semibold text-white hover:bg-[#2349a8] disabled:opacity-60"
            >
              <span>{isAr ? "متابعة" : "Continue"}</span>
              <ArrowRight className="h-3.5 w-3.5 rtl:rotate-180" />
            </button>
          </div>
        </div>
      )}

      {/* STEP 5: REVIEW */}
      {step === 5 && (
        <div className="space-y-5">
          <div>
            <p className="text-xs font-semibold text-[#2b58c8]">
              {isAr ? "الخطوة 5 من 5" : "Step 5 of 5"}
            </p>
            <h1 className="mt-1 text-2xl font-bold text-slate-900">
              {isAr ? "مراجعة وتفعيل الربط مع ZATCA" : "Review & Activate ZATCA Setup"}
            </h1>
            <p className="mt-1 text-xs text-slate-500">
              {isAr
                ? "تحقق من كافة الإعدادات قبل الحفظ النهائي."
                : "Verify your phase, company details, branches, and template configuration."}
            </p>
          </div>

          <div className="rounded-xs border border-slate-200 bg-white p-5 shadow-2xs space-y-3 text-xs">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
              <span className="text-slate-500">Phase & Environment</span>
              <span className="font-bold text-slate-900">
                {phase} · {environment} ({sendingMode})
              </span>
            </div>
            <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
              <span className="text-slate-500">Organization & VAT # (Optional)</span>
              <span className="font-bold text-slate-900">
                {organizationName} · {vatNumber || (isAr ? "اختياري — غير مضاف" : "Optional — Not provided")}
              </span>
            </div>
            <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
              <span className="text-slate-500">CR Number (Optional)</span>
              <span className="font-semibold text-slate-800">
                {crNumber || (isAr ? "اختياري — غير مضاف" : "Optional — Not provided")}
              </span>
            </div>
            <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
              <span className="text-slate-500">Industry & Common Name</span>
              <span className="font-semibold text-slate-800">
                {industryCategory} · {commonName}
              </span>
            </div>
            <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
              <span className="text-slate-500">Registered Branches</span>
              <span className="font-bold text-[#2b58c8]">{branches.length} branch(es)</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-500">Invoice Template & Method</span>
              <span className="font-semibold text-slate-800">
                {invoiceLayout} · {invoicingMethod}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setStep(4)}
              className="inline-flex items-center gap-1.5 rounded-xs bg-slate-200 px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-300"
            >
              <ArrowLeft className="h-3.5 w-3.5 rtl:rotate-180" />
              <span>{isAr ? "رجوع" : "Back"}</span>
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => void saveStepAndContinue(undefined, true)}
              className="inline-flex items-center gap-1.5 rounded-xs bg-[#5cb071] px-6 py-2.5 text-xs font-semibold text-white hover:bg-[#4ea062] disabled:opacity-60"
            >
              <CheckCircle2 className="h-4 w-4" />
              <span>{isAr ? "حفظ وتفعيل ZATCA" : "Complete & Activate ZATCA Setup"}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
