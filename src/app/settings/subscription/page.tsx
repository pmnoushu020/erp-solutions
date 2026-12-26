"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Building2,
  Check,
  CheckCircle2,
  CreditCard,
  Crown,
  Loader2,
  Lock,
  Plus,
  Save,
  Send,
  Unlock,
  Users,
} from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";
import { useAuth } from "@/components/AuthProvider";
import type {
  SubscriptionPlanConfig,
  SubscriptionPreset,
} from "@/lib/system-settings";

interface SubscriptionUsage {
  usersCount: number;
  branchesCount: number;
  maxUsers: number;
  maxBranches: number;
}

export default function SubscriptionPlanPage() {
  const { locale } = useLanguage();
  const { user } = useAuth();
  const isPlatformOwner = Boolean(user?.isPlatformOwner);
  const isAr = locale === "ar";

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [currency, setCurrency] = useState("SAR");
  const [presets, setPresets] = useState<SubscriptionPreset[]>([]);
  const [sub, setSub] = useState<SubscriptionPlanConfig | null>(null);
  const [usage, setUsage] = useState<SubscriptionUsage>({
    usersCount: 0,
    branchesCount: 0,
    maxUsers: 1,
    maxBranches: 1,
  });
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [reqUsers, setReqUsers] = useState("1");
  const [reqBranches, setReqBranches] = useState("0");

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/settings/subscription", { cache: "no-store" });
      const data = await res.json();
      if (res.ok) {
        setCurrency(data.currency || "SAR");
        setPresets(Array.isArray(data.presets) ? data.presets : []);
        setSub(data.subscription);
        if (data.usage) setUsage(data.usage);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const isLocked = !isPlatformOwner || Boolean(sub?.lockedByProvider);

  const toggleProviderLock = async (lock: boolean) => {
    if (!sub) return;
    setSaving(true);
    setError(null);
    try {
      const nextSub = { ...sub, lockedByProvider: lock };
      const res = await fetch("/api/settings/subscription", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          subscription: nextSub,
          providerUnlock: !lock,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setSub(data.subscription);
        setNotice(
          lock
            ? isAr
              ? "تم قفل الباقة بوضع العميل المشترك (للعرض وطلب الترقية فقط)."
              : "Plan locked for subscribed customer (read-only + Request Upgrade)."
            : isAr
              ? "تم فتح وضع العرض / مزود الخدمة (يمكنك التعديل الآن)."
              : "Demo / SaaS Provider edit mode unlocked."
        );
      }
    } finally {
      setSaving(false);
    }
  };

  const handleRequestUpgrade = async () => {
    if (!sub) return;
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/settings/subscription", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          requestUpgrade: true,
          requestedPlan: sub.planName,
          requestedUsers: Number(reqUsers) || 0,
          requestedBranches: Number(reqBranches) || 0,
        }),
      });
      if (res.ok) {
        setNotice(
          isAr
            ? "تم إرسال طلب الترقية / إضافة المقاعد لمزود الخدمة بنجاح."
            : "Upgrade request submitted to your SaaS Provider."
        );
        setTimeout(() => setNotice(null), 4000);
      }
    } finally {
      setSaving(false);
    }
  };

  const applyPreset = (p: SubscriptionPreset) => {
    if (!sub || isLocked) return;
    setSub({
      ...sub,
      planCode: p.code,
      planName: p.name,
      planNameAr: p.nameAr,
      basePrice: p.monthlyPrice,
      baseUsers: p.baseUsers,
      baseBranches: p.baseBranches,
      additionalUserPrice: p.additionalUserPrice,
      additionalBranchPrice: p.additionalBranchPrice,
    });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sub) return;
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch("/api/settings/subscription", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ subscription: sub }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to update subscription plan.");
        return;
      }
      setSub(data.subscription);
      if (data.usage) setUsage(data.usage);
      setNotice(
        isAr
          ? "تم حفظ خطة الاشتراك وحدود المستخدمين والفروع."
          : "Subscription plan, additional users, and branch limits saved."
      );
      setTimeout(() => setNotice(null), 3500);
    } finally {
      setSaving(false);
    }
  };

  if (loading || !sub) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Loader2 className="h-5 w-5 animate-spin text-slate-400" />
      </div>
    );
  }

  const totalUsersLimit = Math.max(1, sub.baseUsers + sub.additionalUsers);
  const totalBranchesLimit = Math.max(1, sub.baseBranches + sub.additionalBranches);
  const monthlySubtotal =
    sub.basePrice +
    sub.additionalUsers * sub.additionalUserPrice +
    sub.additionalBranches * sub.additionalBranchPrice;
  const totalPrice =
    sub.billingCycle === "YEARLY" ? monthlySubtotal * 10 : monthlySubtotal;

  return (
    <form onSubmit={handleSave} className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            {isAr ? "خطة الاشتراك والمستخدمين والفروع" : "Subscription Plan & Add-ons"}
          </h1>
          <p className="mt-0.5 text-xs text-slate-500">
            {isAr
              ? "إدارة الباقة الرئيسية (مثل باقة المستخدم الواحد الكاملة) مع إضافة مستخدمين وفروع حسب الحاجة."
              : "Configure your plan tier (e.g. Single User Complete Premium), Additional Users, and maximum Branches allowed."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isPlatformOwner && (
            <button
              type="button"
              disabled={saving}
              onClick={() => void toggleProviderLock(!sub?.lockedByProvider)}
              className={`inline-flex items-center gap-1.5 rounded-xs border px-3.5 py-2 text-xs font-semibold ${
                isLocked
                  ? "border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100"
                  : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
              }`}
            >
              {isLocked ? <Unlock className="h-3.5 w-3.5" /> : <Lock className="h-3.5 w-3.5" />}
              <span>
                {isLocked
                  ? isAr ? "فتح وضع المزود / العرض" : "Unlock Provider / Demo Mode"
                  : isAr ? "قفل كوضع العميل المشترك" : "Lock as Subscribed Customer"}
              </span>
            </button>
          )}

          {isPlatformOwner && !isLocked && (
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 rounded-xs bg-[#2b58c8] px-5 py-2 text-xs font-semibold text-white hover:bg-[#2349a8] disabled:opacity-60"
            >
              {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
              <span>{isAr ? "حفظ خطة الاشتراك" : "Save Subscription Plan"}</span>
            </button>
          )}
        </div>
      </div>

      {isLocked && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xs border border-blue-200 bg-blue-50/70 px-4 py-3 text-xs text-blue-900">
          <div className="flex items-center gap-2">
            <Lock className="h-4 w-4 shrink-0 text-[#2b58c8]" />
            <span>
              {isAr
                ? "أنت تشاهد هذه الصفحة كعميل مشترك (للقراءة فقط). لزيادة المستخدمين أو الفروع أرسل طلب ترقية أدناه."
                : "Subscribed Customer View (Read-Only): Limits are managed by your SaaS Provider. Request extra users or branches below."}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <label className="flex items-center gap-1 text-[11px] font-semibold">
              <span>{isAr ? "+مستخدمين:" : "+Users:"}</span>
              <input
                type="number"
                min={0}
                value={reqUsers}
                onChange={(e) => setReqUsers(e.target.value)}
                className="w-14 rounded-xs border border-blue-300 bg-white px-2 py-1 text-xs"
              />
            </label>
            <label className="flex items-center gap-1 text-[11px] font-semibold">
              <span>{isAr ? "+فروع:" : "+Branches:"}</span>
              <input
                type="number"
                min={0}
                value={reqBranches}
                onChange={(e) => setReqBranches(e.target.value)}
                className="w-14 rounded-xs border border-blue-300 bg-white px-2 py-1 text-xs"
              />
            </label>
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleRequestUpgrade()}
              className="inline-flex items-center gap-1 rounded-xs bg-[#2b58c8] px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-[#2349a8]"
            >
              <Send className="h-3 w-3" />
              <span>{isAr ? "طلب ترقية" : "Request Upgrade"}</span>
            </button>
          </div>
        </div>
      )}

      {error && (
        <div className="rounded-xs border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-700">
          {error}
        </div>
      )}
      {notice && (
        <div className="inline-flex items-center gap-2 rounded-xs border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-semibold text-emerald-800">
          <CheckCircle2 className="h-4 w-4" />
          <span>{notice}</span>
        </div>
      )}

      {/* Live Usage Meters */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-xs border border-slate-200 bg-white p-4 shadow-2xs">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>{isAr ? "الباقة الحالية" : "Active Plan"}</span>
            <Crown className="h-4 w-4 text-amber-500" />
          </div>
          <p className="mt-1 text-sm font-bold text-slate-900">
            {isAr ? sub.planNameAr : sub.planName}
          </p>
          <span
            className={`mt-1.5 inline-block rounded-full px-2 py-0.5 text-[10px] font-bold ${
              sub.status === "ACTIVE"
                ? "bg-emerald-50 text-emerald-700"
                : sub.status === "TRIAL"
                  ? "bg-amber-50 text-amber-700"
                  : "bg-rose-50 text-rose-700"
            }`}
          >
            {sub.status}
          </span>
        </div>

        <div className="rounded-xs border border-slate-200 bg-white p-4 shadow-2xs">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>{isAr ? "مقاعد المستخدمين" : "Users Quota"}</span>
            <Users className="h-4 w-4 text-[#2b58c8]" />
          </div>
          <p className="mt-1 text-lg font-bold text-slate-900">
            {usage.usersCount} / {totalUsersLimit}{" "}
            <span className="text-xs font-normal text-slate-500">
              ({sub.baseUsers} base + {sub.additionalUsers} additional)
            </span>
          </p>
          <Link
            href="/employees/users"
            className="mt-1 inline-block text-[11px] font-semibold text-[#2b58c8] hover:underline"
          >
            {isAr ? "إدارة المستخدمين ←" : "Manage Users →"}
          </Link>
        </div>

        <div className="rounded-xs border border-slate-200 bg-white p-4 shadow-2xs">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>{isAr ? "حد الفروع" : "Branches Quota"}</span>
            <Building2 className="h-4 w-4 text-[#5cb071]" />
          </div>
          <p className="mt-1 text-lg font-bold text-slate-900">
            {usage.branchesCount} / {totalBranchesLimit}{" "}
            <span className="text-xs font-normal text-slate-500">
              ({sub.baseBranches} base + {sub.additionalBranches} additional)
            </span>
          </p>
          <Link
            href="/dashboard/zatca-setup"
            className="mt-1 inline-block text-[11px] font-semibold text-[#2b58c8] hover:underline"
          >
            {isAr ? "إدارة الفروع ←" : "Manage Branches →"}
          </Link>
        </div>
      </div>

      {/* Plan Tiers */}
      <div className="space-y-2">
        <h2 className="text-sm font-bold text-slate-900">
          {isAr ? "1. اختر الباقة الأساسية" : "1. Select Base Subscription Plan"}
        </h2>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {presets.map((p) => {
            const active = sub.planCode === p.code;
            return (
              <div
                key={p.code}
                onClick={() => applyPreset(p)}
                className={`cursor-pointer rounded-xs border p-5 transition ${
                  active
                    ? "border-[#2b58c8] bg-blue-50/40 ring-1 ring-[#2b58c8]"
                    : "border-slate-200 bg-white hover:border-slate-300"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">
                      {isAr ? p.nameAr : p.name}
                    </h3>
                    <p className="mt-0.5 text-[11px] text-slate-500">
                      {isAr ? p.taglineAr : p.tagline}
                    </p>
                  </div>
                  {active && (
                    <span className="rounded-full bg-[#2b58c8] p-1 text-white">
                      <Check className="h-3 w-3" />
                    </span>
                  )}
                </div>

                <div className="mt-3 flex items-baseline gap-1">
                  <span className="text-2xl font-extrabold text-slate-900">
                    {p.monthlyPrice}
                  </span>
                  <span className="text-xs font-semibold text-slate-500">
                    {currency} / {isAr ? "شهر" : "mo"}
                  </span>
                </div>

                <ul className="mt-3 space-y-1.5 border-t border-slate-100 pt-3 text-[11px] text-slate-600">
                  {(isAr ? p.featuresAr : p.features).map((f, i) => (
                    <li key={i} className="flex items-start gap-1.5">
                      <Check className="mt-0.5 h-3 w-3 shrink-0 text-emerald-600" />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
      </div>

      {/* Add-ons: Additional Users + Branches Configurator */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="rounded-xs border border-slate-200 bg-white p-5 shadow-2xs space-y-4 lg:col-span-2">
          <h2 className="flex items-center gap-2 border-b border-slate-100 pb-2.5 text-sm font-bold text-slate-900">
            <Plus className="h-4 w-4 text-[#2b58c8]" />
            <span>
              {isAr
                ? "2. تخصيص المستخدمين الإضافيين وعدد الفروع"
                : "2. Additional Users & Number of Branches"}
            </span>
          </h2>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {/* Additional Users */}
            <div className="rounded-xs border border-slate-200 bg-slate-50/50 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-900">
                  {isAr ? "المستخدمون الإضافيون" : "Additional Users"}
                </span>
                <span className="text-[11px] font-semibold text-[#2b58c8]">
                  +{sub.additionalUserPrice} {currency} / {isAr ? "مستخدم" : "user"}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2 text-xs">
                <div>
                  <label className="mb-1 block text-[11px] text-slate-500">
                    {isAr ? "مستخدمو الباقة" : "Base Users"}
                  </label>
                  <input
                    type="number"
                    min={1}
                    disabled={isLocked}
                    value={sub.baseUsers}
                    onChange={(e) =>
                      setSub({
                        ...sub,
                        baseUsers: Math.max(1, Number(e.target.value) || 1),
                      })
                    }
                    className="w-full rounded-xs border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-bold disabled:bg-slate-100"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] text-slate-500">
                    {isAr ? "إضافي (+)" : "Additional (+)"}
                  </label>
                  <input
                    type="number"
                    min={0}
                    disabled={isLocked}
                    value={sub.additionalUsers}
                    onChange={(e) =>
                      setSub({
                        ...sub,
                        additionalUsers: Math.max(0, Number(e.target.value) || 0),
                      })
                    }
                    className="w-full rounded-xs border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-bold text-[#2b58c8] disabled:bg-slate-100"
                  />
                </div>
              </div>
              <p className="text-[11px] font-semibold text-slate-700">
                {isAr
                  ? `إجمالي المستخدمين المسموح بهم: ${totalUsersLimit}`
                  : `Total Allowed Users: ${totalUsersLimit}`}
              </p>
            </div>

            {/* Branches */}
            <div className="rounded-xs border border-slate-200 bg-slate-50/50 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-900">
                  {isAr ? "عدد الفروع (Branches)" : "Branches Allowed"}
                </span>
                <span className="text-[11px] font-semibold text-emerald-700">
                  +{sub.additionalBranchPrice} {currency} / {isAr ? "فرع" : "branch"}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2 text-xs">
                <div>
                  <label className="mb-1 block text-[11px] text-slate-500">
                    {isAr ? "فروع الباقة" : "Base Branches"}
                  </label>
                  <input
                    type="number"
                    min={1}
                    disabled={isLocked}
                    value={sub.baseBranches}
                    onChange={(e) =>
                      setSub({
                        ...sub,
                        baseBranches: Math.max(1, Number(e.target.value) || 1),
                      })
                    }
                    className="w-full rounded-xs border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-bold disabled:bg-slate-100"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] text-slate-500">
                    {isAr ? "فروع إضافية (+)" : "Extra Branches (+)"}
                  </label>
                  <input
                    type="number"
                    min={0}
                    disabled={isLocked}
                    value={sub.additionalBranches}
                    onChange={(e) =>
                      setSub({
                        ...sub,
                        additionalBranches: Math.max(
                          0,
                          Number(e.target.value) || 0
                        ),
                      })
                    }
                    className="w-full rounded-xs border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-bold text-emerald-700 disabled:bg-slate-100"
                  />
                </div>
              </div>
              <p className="text-[11px] font-semibold text-slate-700">
                {isAr
                  ? `إجمالي الفروع المسموح بها: ${totalBranchesLimit}`
                  : `Total Allowed Branches: ${totalBranchesLimit}`}
              </p>
            </div>
          </div>

          {/* Billing Cycle, Status, Renewal */}
          <div className="grid grid-cols-1 gap-3 pt-1 sm:grid-cols-3 text-xs">
            <div>
              <label className="mb-1 block font-semibold text-slate-700">
                {isAr ? "دورة الفوترة" : "Billing Cycle"}
              </label>
              <select
                disabled={isLocked}
                value={sub.billingCycle}
                onChange={(e) =>
                  setSub({
                    ...sub,
                    billingCycle:
                      e.target.value === "YEARLY" ? "YEARLY" : "MONTHLY",
                  })
                }
                className="w-full rounded-xs border border-slate-300 bg-white px-3 py-2 text-xs disabled:bg-slate-100"
              >
                <option value="MONTHLY">{isAr ? "شهري" : "Monthly"}</option>
                <option value="YEARLY">
                  {isAr ? "سنوي (شهران مجاناً)" : "Yearly (2 Months Free)"}
                </option>
              </select>
            </div>

            <div>
              <label className="mb-1 block font-semibold text-slate-700">
                {isAr ? "حالة الاشتراك" : "Plan Status"}
              </label>
              <select
                disabled={isLocked}
                value={sub.status}
                onChange={(e) =>
                  setSub({
                    ...sub,
                    status: e.target.value as SubscriptionPlanConfig["status"],
                  })
                }
                className="w-full rounded-xs border border-slate-300 bg-white px-3 py-2 text-xs disabled:bg-slate-100"
              >
                <option value="ACTIVE">ACTIVE</option>
                <option value="TRIAL">TRIAL</option>
                <option value="SUSPENDED">SUSPENDED</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block font-semibold text-slate-700">
                {isAr ? "تاريخ التجديد / الانتهاء" : "Renewal / Expiry Date"}
              </label>
              <input
                type="date"
                disabled={isLocked}
                value={sub.expiresAt}
                onChange={(e) => setSub({ ...sub, expiresAt: e.target.value })}
                className="w-full rounded-xs border border-slate-300 px-3 py-2 text-xs disabled:bg-slate-100"
              />
            </div>
          </div>
        </div>

        {/* Summary Card */}
        <div className="rounded-xs border border-slate-200 bg-white p-5 shadow-2xs space-y-3 text-xs">
          <h3 className="flex items-center gap-2 border-b border-slate-100 pb-2.5 text-sm font-bold text-slate-900">
            <CreditCard className="h-4 w-4 text-[#2b58c8]" />
            <span>{isAr ? "ملخص التكلفة والحدود" : "Plan Summary"}</span>
          </h3>

          <div className="flex justify-between text-slate-600">
            <span>{isAr ? sub.planNameAr : sub.planName}</span>
            <span className="font-semibold text-slate-900">
              {sub.basePrice} {currency}
            </span>
          </div>
          <div className="flex justify-between text-slate-600">
            <span>
              {isAr ? "مستخدمون إضافيون" : "Additional Users"} ({sub.additionalUsers})
            </span>
            <span className="font-semibold text-slate-900">
              {(sub.additionalUsers * sub.additionalUserPrice).toFixed(2)} {currency}
            </span>
          </div>
          <div className="flex justify-between text-slate-600">
            <span>
              {isAr ? "فروع إضافية" : "Additional Branches"} ({sub.additionalBranches})
            </span>
            <span className="font-semibold text-slate-900">
              {(sub.additionalBranches * sub.additionalBranchPrice).toFixed(2)}{" "}
              {currency}
            </span>
          </div>

          <div className="border-t border-slate-200 pt-3 flex items-baseline justify-between">
            <span className="font-bold text-slate-900">
              {sub.billingCycle === "YEARLY"
                ? isAr ? "الإجمالي السنوي" : "Yearly Total"
                : isAr ? "الإجمالي الشهري" : "Monthly Total"}
            </span>
            <span className="text-xl font-extrabold text-[#2b58c8]">
              {totalPrice.toFixed(2)} {currency}
            </span>
          </div>

          <p className="rounded-xs bg-slate-50 p-2.5 text-[11px] text-slate-500">
            {isAr
              ? "يتم تطبيق حدود المستخدمين والفروع مباشرة عند إنشاء مستخدم جديد أو فرع جديد."
              : "User and Branch limits are enforced automatically whenever creating new users or branches."}
          </p>
        </div>
      </div>
    </form>
  );
}
