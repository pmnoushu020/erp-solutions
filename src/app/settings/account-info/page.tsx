"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Building2,
  CheckCircle2,
  Globe,
  Landmark,
  Loader2,
  Pencil,
  Shield,
  Users,
  Warehouse,
} from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";
import { useWorkspace } from "@/components/WorkspaceProvider";
import type { SystemSettingsRoot } from "@/lib/system-settings";

interface AccountInfoPayload {
  workspace: {
    id: string;
    slug: string;
    name: string;
    nameAr: string | null;
    vatNumber: string | null;
    crNumber: string | null;
    address: string | null;
    defaultCurrency: string;
    defaultLanguage: string;
    defaultTaxRate: string | number;
    createdAt: string;
  };
  system: SystemSettingsRoot;
  stats: {
    employeesCount: number;
    treasuriesCount: number;
    warehousesCount: number;
    taxCodesCount: number;
    clientsCount: number;
    suppliersCount: number;
    enabledModulesCount: number;
    usersCount?: number;
    branchesCount?: number;
    maxUsers?: number;
    maxBranches?: number;
  };
}

export default function AccountInformationPage() {
  const { locale } = useLanguage();
  const { arabicEnabled } = useWorkspace();
  const isAr = locale === "ar";

  const [data, setData] = useState<AccountInfoPayload | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/settings/account-info", { cache: "no-store" })
      .then((r) => r.json())
      .then((json) => {
        if (json.workspace) setData(json);
      })
      .finally(() => setLoading(false));
  }, []);

  if (loading || !data) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Loader2 className="h-5 w-5 animate-spin text-slate-400" />
      </div>
    );
  }

  const { workspace, system, stats } = data;
  const bd = system.businessDetails;
  const sc = system.systemConfig;
  const ap = system.adminProfile;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            {isAr ? "معلومات الحساب" : "Account Information"}
          </h1>
          <p className="mt-0.5 text-xs text-slate-500">
            {isAr
              ? "ملخص بيانات المنشأة والاشتراك والإحصائيات المتصلة بالنظام."
              : "Live overview of your business profile, system configuration, admin contact, and workspace capacity."}
          </p>
        </div>

        <Link
          href="/settings/account"
          className="inline-flex items-center gap-1.5 rounded-xs bg-[#2b58c8] px-4 py-2 text-xs font-semibold text-white hover:bg-[#2349a8]"
        >
          <Pencil className="h-3.5 w-3.5" />
          <span>{isAr ? "تعديل إعدادات الحساب" : "Edit Account Settings"}</span>
        </Link>
      </div>

      {/* Subscription Summary Banner */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xs border border-blue-200 bg-blue-50/40 px-5 py-3.5 text-xs">
        <div className="flex flex-wrap items-center gap-4">
          <div>
            <span className="text-slate-500">{isAr ? "الباقة:" : "Subscription Plan:"}</span>{" "}
            <span className="font-bold text-slate-900">
              {isAr ? system.subscription.planNameAr : system.subscription.planName}
            </span>
          </div>
          <div>
            <span className="text-slate-500">{isAr ? "المستخدمون:" : "Users:"}</span>{" "}
            <span className="font-bold text-[#2b58c8]">
              {stats.usersCount ?? 0} / {stats.maxUsers ?? 1}
            </span>
          </div>
          <div>
            <span className="text-slate-500">{isAr ? "الفروع:" : "Branches:"}</span>{" "}
            <span className="font-bold text-emerald-700">
              {stats.branchesCount ?? 0} / {stats.maxBranches ?? 1}
            </span>
          </div>
        </div>
        <Link
          href="/settings/subscription"
          className="rounded-xs bg-[#2b58c8] px-3 py-1.5 font-semibold text-white hover:bg-[#2349a8]"
        >
          {isAr ? "تعديل الاشتراك والمقاعد" : "Manage Plan & Seats"}
        </Link>
      </div>

      {/* Live Connected Stats */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {[
          { label: isAr ? "العملاء" : "Clients", val: stats.clientsCount, icon: Users },
          { label: isAr ? "الموردون" : "Suppliers", val: stats.suppliersCount, icon: Building2 },
          { label: isAr ? "الموظفون" : "Employees", val: stats.employeesCount, icon: Shield },
          { label: isAr ? "الخزائن والبنوك" : "Treasuries", val: stats.treasuriesCount, icon: Landmark },
          { label: isAr ? "المستودعات" : "Warehouses", val: stats.warehousesCount, icon: Warehouse },
          { label: isAr ? "الوحدات المفعلة" : "Active Apps", val: stats.enabledModulesCount, icon: CheckCircle2 },
        ].map((card, i) => {
          const Icon = card.icon;
          return (
            <div key={i} className="rounded-xs border border-slate-200 bg-white p-3.5 shadow-2xs">
              <div className="flex items-center justify-between text-[11px] text-slate-500">
                <span>{card.label}</span>
                <Icon className="h-3.5 w-3.5 text-[#2b58c8]" />
              </div>
              <p className="mt-1 text-lg font-bold text-slate-900">{card.val}</p>
            </div>
          );
        })}
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Business Details Summary */}
        <div className="rounded-xs border border-slate-200 bg-white p-5 shadow-2xs space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h2 className="text-sm font-bold text-slate-800">
              {isAr ? "بيانات النشاط التجاري" : "Business Profile"}
            </h2>
            {bd.logoDataUrl && (
              <img
                src={bd.logoDataUrl}
                alt="Logo"
                className="h-10 w-auto rounded-xs border border-slate-200 object-contain p-0.5"
              />
            )}
          </div>

          <div className="grid grid-cols-2 gap-3 text-xs">
            <div className={arabicEnabled ? "" : "col-span-2"}>
              <p className="text-slate-400">
                {arabicEnabled ? (isAr ? "الاسم التجاري (EN)" : "Business Name (EN)") : "Business Name"}
              </p>
              <p className="mt-0.5 font-semibold text-slate-900">{bd.name || workspace.name}</p>
            </div>
            {arabicEnabled && (
              <div>
                <p className="text-slate-400">{isAr ? "الاسم التجاري (AR)" : "Business Name (AR)"}</p>
                <p className="mt-0.5 font-semibold text-slate-900">{bd.nameAr || workspace.nameAr || "—"}</p>
              </div>
            )}
            <div>
              <p className="text-slate-400">{isAr ? "الرقم الضريبي" : "VAT Number"}</p>
              <p className="mt-0.5 font-mono text-slate-800">{bd.vatNumber || "—"}</p>
            </div>
            <div>
              <p className="text-slate-400">{isAr ? "السجل التجاري" : "CR Number"}</p>
              <p className="mt-0.5 font-mono text-slate-800">{bd.crNumber || "—"}</p>
            </div>
            <div>
              <p className="text-slate-400">{isAr ? "البريد الإلكتروني" : "Email"}</p>
              <p className="mt-0.5 text-slate-800">{bd.email || "—"}</p>
            </div>
            <div>
              <p className="text-slate-400">{isAr ? "الهاتف" : "Phone"}</p>
              <p className="mt-0.5 text-slate-800">{bd.phone || "—"}</p>
            </div>
            <div className="col-span-2">
              <p className="text-slate-400">{isAr ? "العنوان" : "Address"}</p>
              <p className="mt-0.5 text-slate-800">
                {[bd.address, bd.city, bd.country].filter(Boolean).join(", ") || "—"}
              </p>
            </div>
          </div>
        </div>

        {/* System Configuration & Admin Contact */}
        <div className="space-y-4">
          <div className="rounded-xs border border-slate-200 bg-white p-5 shadow-2xs space-y-3">
            <h2 className="flex items-center gap-2 border-b border-slate-100 pb-2.5 text-sm font-bold text-slate-800">
              <Globe className="h-4 w-4 text-[#2b58c8]" />
              <span>{isAr ? "تهيئة النظام" : "System Configuration"}</span>
            </h2>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <p className="text-slate-400">{isAr ? "العملة الافتراضية" : "Default Currency"}</p>
                <p className="mt-0.5 font-bold text-slate-900">{sc.defaultCurrency}</p>
              </div>
              <div>
                <p className="text-slate-400">{isAr ? "اللغة الافتراضية" : "Language"}</p>
                <p className="mt-0.5 font-bold text-slate-900">{sc.defaultLanguage.toUpperCase()}</p>
              </div>
              <div>
                <p className="text-slate-400">{isAr ? "المنطقة الزمنية" : "Timezone"}</p>
                <p className="mt-0.5 text-slate-800">{sc.timezone}</p>
              </div>
              <div>
                <p className="text-slate-400">{isAr ? "تنسيق التاريخ" : "Date Format"}</p>
                <p className="mt-0.5 font-mono text-slate-800">{sc.dateFormat}</p>
              </div>
            </div>
          </div>

          <div className="rounded-xs border border-slate-200 bg-white p-5 shadow-2xs space-y-3">
            <h2 className="flex items-center gap-2 border-b border-slate-100 pb-2.5 text-sm font-bold text-slate-800">
              <Shield className="h-4 w-4 text-[#5cb071]" />
              <span>{isAr ? "ملف المسؤول (Admin Profile)" : "Admin Profile"}</span>
            </h2>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <p className="text-slate-400">{isAr ? "الاسم" : "Admin Name"}</p>
                <p className="mt-0.5 font-semibold text-slate-900">{ap.fullName}</p>
              </div>
              <div>
                <p className="text-slate-400">{isAr ? "المسمى" : "Role / Title"}</p>
                <p className="mt-0.5 text-slate-800">{ap.jobTitle}</p>
              </div>
              <div>
                <p className="text-slate-400">{isAr ? "البريد الإلكتروني" : "Email"}</p>
                <p className="mt-0.5 text-slate-800">{ap.email}</p>
              </div>
              <div>
                <p className="text-slate-400">{isAr ? "المصادقة الثنائية" : "2FA Security"}</p>
                <p className="mt-0.5 font-semibold text-slate-800">
                  {ap.twoFactorEnabled ? (isAr ? "مفعلة" : "Enabled") : (isAr ? "معطلة" : "Disabled")}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
