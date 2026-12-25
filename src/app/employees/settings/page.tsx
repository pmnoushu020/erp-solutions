"use client";

import React, { useEffect, useState } from "react";
import { Check, Loader2, Plus, X } from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";
import { useWorkspace } from "@/components/WorkspaceProvider";
import {
  DEFAULT_EMPLOYEE_SETTINGS,
  type EmployeeSettingsConfig,
} from "@/lib/employees";

interface RoleOption {
  id: string;
  name: string;
  nameAr: string | null;
}

const WEEKDAYS = [
  { key: "SUN", en: "Sun", ar: "الأحد" },
  { key: "MON", en: "Mon", ar: "الإثنين" },
  { key: "TUE", en: "Tue", ar: "الثلاثاء" },
  { key: "WED", en: "Wed", ar: "الأربعاء" },
  { key: "THU", en: "Thu", ar: "الخميس" },
  { key: "FRI", en: "Fri", ar: "الجمعة" },
  { key: "SAT", en: "Sat", ar: "السبت" },
];

export default function EmployeeSettingsPage() {
  const { locale } = useLanguage();
  const { activeCurrencies } = useWorkspace();
  const isAr = locale === "ar";

  const [settings, setSettings] = useState<EmployeeSettingsConfig>(
    DEFAULT_EMPLOYEE_SETTINGS
  );
  const [roles, setRoles] = useState<RoleOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [newDept, setNewDept] = useState("");
  const [newDeptCode, setNewDeptCode] = useState("");
  const [newJobTitle, setNewJobTitle] = useState("");

  useEffect(() => {
    fetch("/api/employees/settings", { cache: "no-store" })
      .then((r) => r.json())
      .then((data) => {
        if (data.settings) setSettings(data.settings);
        if (Array.isArray(data.roles)) setRoles(data.roles);
      })
      .finally(() => setLoading(false));
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setNotice(null);
    try {
      const res = await fetch("/api/employees/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(settings),
      });
      if (res.ok) {
        setNotice(
          isAr ? "تم حفظ إعدادات الموظفين بنجاح." : "Employee settings saved successfully."
        );
        setTimeout(() => setNotice(null), 3000);
      }
    } finally {
      setSaving(false);
    }
  };

  const toggleDay = (day: string) => {
    setSettings((prev) => ({
      ...prev,
      workingDays: prev.workingDays.includes(day)
        ? prev.workingDays.filter((d) => d !== day)
        : [...prev.workingDays, day],
    }));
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
            {isAr ? "إعدادات الموظفين" : "Employee Settings"}
          </h1>
          <p className="mt-0.5 text-xs text-slate-500">
            {isAr
              ? "إعدادات الترقيم والأقسام والمسميات الوظيفية وساعات العمل الافتراضية."
              : "Configure employee numbering, departments, job titles, defaults, and work schedule."}
          </p>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-1.5 rounded-xs bg-[#5cb071] px-4 py-2 text-xs font-semibold text-white hover:bg-[#4ea062] disabled:opacity-60"
        >
          {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
          <span>{isAr ? "حفظ الإعدادات" : "Save Settings"}</span>
        </button>
      </div>

      {notice && (
        <div className="rounded-xs border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-800">
          {notice}
        </div>
      )}

      {/* Card 1: General & Numbering */}
      <div className="rounded-xs border border-slate-200 bg-white p-5 shadow-2xs space-y-4">
        <h2 className="border-b border-slate-100 pb-2.5 text-sm font-bold text-slate-800">
          {isAr ? "الإعدادات العامة والترقيم" : "General & Numbering Defaults"}
        </h2>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">
              {isAr ? "بادئة الرقم الوظيفي" : "Employee Code Prefix"}
            </label>
            <input
              type="text"
              value={settings.codePrefix}
              onChange={(e) => setSettings({ ...settings, codePrefix: e.target.value })}
              className="w-full rounded-xs border border-slate-300 px-3 py-2 text-xs font-mono"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">
              {isAr ? "الرقم التالي" : "Next Number"}
            </label>
            <input
              type="number"
              min="1"
              value={settings.nextNumber}
              onChange={(e) =>
                setSettings({ ...settings, nextNumber: Number(e.target.value) || 1 })
              }
              className="w-full rounded-xs border border-slate-300 px-3 py-2 text-xs"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">
              {isAr ? "عدد الخانات" : "Number Padding"}
            </label>
            <input
              type="number"
              min="1"
              max="8"
              value={settings.numberPadding}
              onChange={(e) =>
                setSettings({ ...settings, numberPadding: Number(e.target.value) || 4 })
              }
              className="w-full rounded-xs border border-slate-300 px-3 py-2 text-xs"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">
              {isAr ? "الدور الافتراضي للموظف الجديد" : "Default Role"}
            </label>
            <select
              value={settings.defaultRoleId}
              onChange={(e) => setSettings({ ...settings, defaultRoleId: e.target.value })}
              className="w-full rounded-xs border border-slate-300 bg-white px-3 py-2 text-xs"
            >
              <option value="">{isAr ? "— غير محدد —" : "— None —"}</option>
              {roles.map((r) => (
                <option key={r.id} value={r.id}>
                  {isAr && r.nameAr ? r.nameAr : r.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">
              {isAr ? "نوع التوظيف الافتراضي" : "Default Employment Type"}
            </label>
            <select
              value={settings.defaultEmploymentType}
              onChange={(e) =>
                setSettings({
                  ...settings,
                  defaultEmploymentType: e.target.value as EmployeeSettingsConfig["defaultEmploymentType"],
                })
              }
              className="w-full rounded-xs border border-slate-300 bg-white px-3 py-2 text-xs"
            >
              <option value="FULL_TIME">{isAr ? "دوام كامل" : "Full Time"}</option>
              <option value="PART_TIME">{isAr ? "دوام جزئي" : "Part Time"}</option>
              <option value="CONTRACT">{isAr ? "عقد" : "Contract"}</option>
              <option value="INTERN">{isAr ? "متدرب" : "Intern"}</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">
              {isAr ? "العملة الافتراضية للرواتب" : "Default Salary Currency"}
            </label>
            <select
              value={settings.defaultCurrency}
              onChange={(e) => setSettings({ ...settings, defaultCurrency: e.target.value })}
              className="w-full rounded-xs border border-slate-300 bg-white px-3 py-2 text-xs"
            >
              {activeCurrencies.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.code}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex flex-wrap gap-6 pt-2">
          <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700">
            <input
              type="checkbox"
              checked={settings.allowSystemAccessByDefault}
              onChange={(e) =>
                setSettings({ ...settings, allowSystemAccessByDefault: e.target.checked })
              }
              className="h-4 w-4 rounded border-slate-300 text-[#2b58c8]"
            />
            <span>
              {isAr
                ? "منح صلاحية دخول النظام افتراضياً"
                : "Enable system access by default for new employees"}
            </span>
          </label>

          <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700">
            <input
              type="checkbox"
              checked={settings.requireEmail}
              onChange={(e) => setSettings({ ...settings, requireEmail: e.target.checked })}
              className="h-4 w-4 rounded border-slate-300 text-[#2b58c8]"
            />
            <span>{isAr ? "إلزامية البريد الإلكتروني" : "Require email address"}</span>
          </label>
        </div>
      </div>

      {/* Card 2: Departments & Job Titles */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="rounded-xs border border-slate-200 bg-white p-5 shadow-2xs space-y-3">
          <div className="flex items-center justify-between border-b border-slate-100 pb-2">
            <h2 className="text-sm font-bold text-slate-800">
              {isAr ? "الأقسام" : "Departments"}
            </h2>
            <span className="text-[11px] text-slate-400">
              {isAr ? "الرمز اختياري" : "Department code is optional"}
            </span>
          </div>
          <div className="flex flex-wrap gap-2">
            <input
              type="text"
              value={newDeptCode}
              onChange={(e) => setNewDeptCode(e.target.value)}
              placeholder={isAr ? "الرمز (اختياري) DEPT-01" : "Code (opt.) e.g. DEPT-01"}
              className="w-36 rounded-xs border border-slate-300 px-2.5 py-1.5 font-mono text-xs"
            />
            <input
              type="text"
              value={newDept}
              onChange={(e) => setNewDept(e.target.value)}
              placeholder={isAr ? "أضف قسماً..." : "Add department name..."}
              className="min-w-[160px] flex-1 rounded-xs border border-slate-300 px-3 py-1.5 text-xs"
            />
            <button
              type="button"
              onClick={() => {
                const v = newDept.trim();
                const c = newDeptCode.trim();
                if (!v) return;
                const nextDepts = settings.departments.includes(v)
                  ? settings.departments
                  : [...settings.departments, v];
                const nextCodes = { ...(settings.departmentCodes || {}) };
                if (c) {
                  nextCodes[v] = c;
                }
                setSettings({
                  ...settings,
                  departments: nextDepts,
                  departmentCodes: nextCodes,
                });
                setNewDept("");
                setNewDeptCode("");
              }}
              className="inline-flex items-center gap-1 rounded-xs bg-[#2b58c8] px-3 py-1.5 text-xs font-semibold text-white"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>{isAr ? "إضافة" : "Add"}</span>
            </button>
          </div>
          <div className="space-y-1.5 pt-1">
            {settings.departments.map((d) => {
              const codeVal = settings.departmentCodes?.[d] ?? "";
              return (
                <div
                  key={d}
                  className="flex items-center justify-between gap-2 rounded-xs border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs"
                >
                  <div className="flex min-w-0 flex-1 items-center gap-2">
                    <input
                      type="text"
                      value={codeVal}
                      onChange={(e) => {
                        const nextCodes = { ...(settings.departmentCodes || {}) };
                        const val = e.target.value;
                        if (val.trim()) {
                          nextCodes[d] = val;
                        } else {
                          delete nextCodes[d];
                        }
                        setSettings({ ...settings, departmentCodes: nextCodes });
                      }}
                      placeholder={isAr ? "رمز" : "Code"}
                      className="w-24 shrink-0 rounded-xs border border-slate-200 bg-white px-2 py-0.5 font-mono text-[11px] text-slate-700"
                    />
                    <span className="truncate font-medium text-slate-800">{d}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const nextCodes = { ...(settings.departmentCodes || {}) };
                      delete nextCodes[d];
                      setSettings({
                        ...settings,
                        departments: settings.departments.filter((x) => x !== d),
                        departmentCodes: nextCodes,
                      });
                    }}
                    className="text-slate-400 hover:text-rose-600"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        <div className="rounded-xs border border-slate-200 bg-white p-5 shadow-2xs space-y-3">
          <h2 className="border-b border-slate-100 pb-2 text-sm font-bold text-slate-800">
            {isAr ? "المسميات الوظيفية" : "Job Titles"}
          </h2>
          <div className="flex gap-2">
            <input
              type="text"
              value={newJobTitle}
              onChange={(e) => setNewJobTitle(e.target.value)}
              placeholder={isAr ? "أضف مسمى وظيفياً..." : "Add job title..."}
              className="flex-1 rounded-xs border border-slate-300 px-3 py-1.5 text-xs"
            />
            <button
              type="button"
              onClick={() => {
                const v = newJobTitle.trim();
                if (v && !settings.jobTitles.includes(v)) {
                  setSettings({ ...settings, jobTitles: [...settings.jobTitles, v] });
                  setNewJobTitle("");
                }
              }}
              className="inline-flex items-center gap-1 rounded-xs bg-[#2b58c8] px-3 py-1.5 text-xs font-semibold text-white"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>{isAr ? "إضافة" : "Add"}</span>
            </button>
          </div>
          <div className="flex flex-wrap gap-2 pt-1">
            {settings.jobTitles.map((jt) => (
              <span
                key={jt}
                className="inline-flex items-center gap-1.5 rounded-xs border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700"
              >
                <span>{jt}</span>
                <button
                  type="button"
                  onClick={() =>
                    setSettings({
                      ...settings,
                      jobTitles: settings.jobTitles.filter((x) => x !== jt),
                    })
                  }
                  className="text-slate-400 hover:text-rose-600"
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* Card 3: Work Schedule */}
      <div className="rounded-xs border border-slate-200 bg-white p-5 shadow-2xs space-y-4">
        <h2 className="border-b border-slate-100 pb-2.5 text-sm font-bold text-slate-800">
          {isAr ? "جدول العمل الافتراضي" : "Default Work Schedule"}
        </h2>

        <div className="flex flex-wrap gap-2">
          {WEEKDAYS.map((wd) => {
            const active = settings.workingDays.includes(wd.key);
            return (
              <button
                key={wd.key}
                type="button"
                onClick={() => toggleDay(wd.key)}
                className={`rounded-xs px-3 py-1.5 text-xs font-semibold transition ${
                  active
                    ? "bg-[#2b58c8] text-white"
                    : "border border-slate-300 bg-white text-slate-600 hover:bg-slate-50"
                }`}
              >
                {isAr ? wd.ar : wd.en}
              </button>
            );
          })}
        </div>

        <div className="grid max-w-md grid-cols-2 gap-4">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">
              {isAr ? "بداية الدوام" : "Shift Start"}
            </label>
            <input
              type="time"
              value={settings.shiftStart}
              onChange={(e) => setSettings({ ...settings, shiftStart: e.target.value })}
              className="w-full rounded-xs border border-slate-300 px-3 py-2 text-xs"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">
              {isAr ? "نهاية الدوام" : "Shift End"}
            </label>
            <input
              type="time"
              value={settings.shiftEnd}
              onChange={(e) => setSettings({ ...settings, shiftEnd: e.target.value })}
              className="w-full rounded-xs border border-slate-300 px-3 py-2 text-xs"
            />
          </div>
        </div>
      </div>
    </form>
  );
}
