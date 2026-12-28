"use client";

import React, { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Eye,
  EyeOff,
  KeyRound,
  Languages,
  Loader2,
  Lock,
  Receipt,
  ShieldCheck,
  UserCheck,
} from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { useLanguage } from "@/components/LanguageProvider";
import { useWorkspace } from "@/components/WorkspaceProvider";

export default function LoginPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, authenticated, setupRequired, loading: authLoading, refreshAuth } = useAuth();
  const { locale, setLocale } = useLanguage();
  const { workspace, refreshWorkspace, arabicEnabled: wsArabicEnabled } = useWorkspace();
  const isAr = locale === "ar";

  const rawNext = searchParams.get("next");
  const urlCompany = (
    searchParams.get("company") ||
    searchParams.get("c") ||
    searchParams.get("code") ||
    ""
  )
    .trim()
    .toLowerCase();

  // Sign In state
  const [companyCode, setCompanyCode] = useState(urlCompany);
  const [portalMeta, setPortalMeta] = useState<{
    found: boolean;
    slug: string;
    name?: string;
    nameAr?: string | null;
    arabicEnabled?: boolean;
  } | null>(null);
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  // First-Time Setup state
  const [fullName, setFullName] = useState("Administrator");
  const [username, setUsername] = useState("admin");
  const [email, setEmail] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!urlCompany) return;
    setCompanyCode(urlCompany);
    let active = true;
    fetch(`/api/auth/login?company=${encodeURIComponent(urlCompany)}`, {
      cache: "no-store",
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!active || !data) return;
        setPortalMeta(data);
        if (data.found && data.arabicEnabled === false && locale === "ar") {
          setLocale("en");
        }
      })
      .catch(() => {
        // ignore lookup failure
      });
    return () => {
      active = false;
    };
  }, [urlCompany, locale, setLocale]);

  useEffect(() => {
    if (!authLoading && authenticated && user) {
      // When visiting a company-specific login link (?company=...) while signed in
      // as Cloud Super Admin or a different tenant, stay on the login form so the
      // user can test/sign in to that company portal in the same browser.
      if (urlCompany) {
        const sameTenantUser =
          !user.isPlatformOwner &&
          (user.workspaceSlug || "").toLowerCase() === urlCompany;
        if (!sameTenantUser) {
          return;
        }
      }

      const target =
        rawNext && rawNext.startsWith("/")
          ? rawNext
          : user.isPlatformOwner
            ? "/platform-admin"
            : "/dashboard";
      router.replace(target);
    }
  }, [authLoading, authenticated, user, urlCompany, rawNext, router]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          companyCode: companyCode.trim() || undefined,
          identifier: identifier.trim(),
          password,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Sign in failed.");
        return;
      }
      await refreshAuth();
      await refreshWorkspace();
      const target =
        rawNext && rawNext.startsWith("/")
          ? rawNext
          : data.user?.isPlatformOwner
            ? "/platform-admin"
            : "/dashboard";
      router.replace(target);
      router.refresh();
    } catch {
      setError("Network error while signing in.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleSetup = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (password.length < 6) {
      setError(
        isAr
          ? "يجب أن تتكون كلمة المرور من 6 أحرف على الأقل."
          : "Password must be at least 6 characters."
      );
      return;
    }
    if (password !== confirmPassword) {
      setError(
        isAr ? "كلمتا المرور غير متطابقتين." : "Passwords do not match."
      );
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch("/api/auth/setup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: fullName.trim(),
          username: username.trim(),
          email: email.trim() || null,
          password,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to initialize administrator account.");
        return;
      }
      await refreshAuth();
      await refreshWorkspace();
      router.replace("/dashboard");
      router.refresh();
    } catch {
      setError("Network error during setup.");
    } finally {
      setSubmitting(false);
    }
  };

  const portalArabicEnabled = portalMeta?.found
    ? portalMeta.arabicEnabled !== false
    : wsArabicEnabled;

  const orgName = portalMeta?.found
    ? isAr && portalMeta.nameAr
      ? portalMeta.nameAr
      : portalMeta.name || workspace.name
    : isAr && workspace.nameAr
      ? workspace.nameAr
      : workspace.name;

  if (authLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-950 text-slate-200">
        <Loader2 className="h-6 w-6 animate-spin text-emerald-400" />
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#eef2f6]">
      <header className="flex h-13 items-center justify-between border-b border-black/20 bg-[#0D212A] px-5 text-white">
        <div className="flex items-center gap-2.5">
          <div className="flex h-7 w-7 items-center justify-center rounded-xs bg-emerald-600 text-white">
            <Receipt className="h-4 w-4" />
          </div>
          <span className="text-sm font-semibold tracking-tight">{orgName}</span>
        </div>
        {portalArabicEnabled && (
          <button
            type="button"
            onClick={() => setLocale(isAr ? "en" : "ar")}
            className="inline-flex items-center gap-1.5 rounded-xs border border-white/15 bg-white/10 px-3 py-1 text-xs font-medium text-slate-100 hover:bg-white/15"
          >
            <Languages className="h-3.5 w-3.5 text-emerald-400" />
            <span>{isAr ? "English" : "العربية"}</span>
          </button>
        )}
      </header>

      <div className="flex flex-1 flex-col items-center justify-center px-4 py-10">
        <div className="w-full max-w-md space-y-5">
          <div className="text-center">
            <h1 className="text-xl font-bold tracking-tight text-slate-900">
              {orgName}
            </h1>
            <p className="mt-1 text-xs text-slate-600">
              {setupRequired
                ? isAr
                  ? "إعداد حساب المدير الرئيسي لتفعيل حماية النظام"
                  : "Create your Primary Administrator account to initialize the ERP workspace"
                : isAr
                  ? "تسجيل الدخول للوصول إلى نظام إدارة الموارد"
                  : "Sign in to access your ERP workspace"}
            </p>
          </div>

          <div className="overflow-hidden rounded-sm border border-slate-300 bg-white p-6 shadow-sm">
          {error && (
            <div className="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
              {error}
            </div>
          )}

          {setupRequired ? (
            <form onSubmit={handleSetup} className="space-y-4">
              <div className="flex items-center gap-2 rounded-lg border border-blue-200 bg-blue-50 px-3 py-2.5 text-xs text-blue-900">
                <ShieldCheck className="h-4 w-4 shrink-0 text-[#2b58c8]" />
                <span>
                  {isAr
                    ? "هذا الحساب يملك صلاحية المدير العام الكاملة، ويمكنك من خلاله لاحقاً إنشاء مستخدمين وأدوار من تبويب الموظفون ← المستخدمون والصلاحيات."
                    : "This Super Admin account has full access. Once signed in, open Employees → Users & Access to create users and control module permissions."}
                </span>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  {isAr ? "الاسم الكامل" : "Full Name"} *
                </label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    {isAr ? "اسم المستخدم" : "Username"} *
                  </label>
                  <input
                    type="text"
                    required
                    minLength={3}
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm text-slate-900 focus:border-emerald-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    {isAr ? "البريد (اختياري)" : "Email (Optional)"}
                  </label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="admin@company.com"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  {isAr ? "كلمة المرور (6 أحرف فأكثر)" : "Password (min 6 characters)"} *
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? "text" : "password"}
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 pe-10 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute inset-y-0 end-0 flex items-center px-3 text-slate-400 hover:text-slate-600"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  {isAr ? "تأكيد كلمة المرور" : "Confirm Password"} *
                </label>
                <input
                  type={showPassword ? "text" : "password"}
                  required
                  minLength={6}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-emerald-700 disabled:opacity-60"
              >
                {submitting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <UserCheck className="h-4 w-4" />
                )}
                <span>
                  {isAr ? "إنشاء حساب المدير والدخول" : "Create Admin & Enter Application"}
                </span>
              </button>
            </form>
          ) : (
            <form onSubmit={handleLogin} className="space-y-4">
              <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
                <div className="flex items-center gap-2">
                  <Lock className="h-4 w-4 text-emerald-600" />
                  <h2 className="text-sm font-bold text-slate-900">
                    {isAr ? "تسجيل الدخول" : "Account Sign In"}
                  </h2>
                </div>
                {portalMeta?.found && (
                  <span className="rounded bg-blue-50 px-2 py-0.5 font-mono text-[11px] font-semibold text-[#2b58c8]">
                    {portalMeta.slug}
                  </span>
                )}
              </div>

              {portalMeta?.found && (
                <div className="rounded-md border border-blue-200 bg-blue-50/70 px-3 py-2 text-xs text-blue-900">
                  Portal: <strong>{orgName}</strong>{" "}
                  <span className="font-mono text-[11px]">({portalMeta.slug})</span>
                </div>
              )}
              {authenticated && user && urlCompany && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] text-amber-900">
                  <span>
                    Active session in this browser: <strong>@{user.username}</strong>
                    {user.isPlatformOwner
                      ? " (Cloud Super Admin)"
                      : user.workspaceSlug
                        ? ` (${user.workspaceSlug})`
                        : ""}
                    . Enter company credentials below to switch to{" "}
                    <strong className="font-mono">{urlCompany}</strong>.
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      router.push(
                        user.isPlatformOwner ? "/platform-admin" : "/dashboard"
                      )
                    }
                    className="rounded border border-amber-300 bg-white px-2 py-0.5 font-semibold text-amber-900 hover:bg-amber-100"
                  >
                    {user.isPlatformOwner ? "Back to Cloud Admin" : "Go to Dashboard"}
                  </button>
                </div>
              )}
              {urlCompany && portalMeta && !portalMeta.found && (
                <div className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
                  Company code <strong className="font-mono">{urlCompany}</strong> was not found. Clear Company Code or check the link.
                </div>
              )}

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  {isAr ? "رمز الشركة (اختياري)" : "Company Code (Optional)"}
                </label>
                <input
                  type="text"
                  value={companyCode}
                  onChange={(e) => setCompanyCode(e.target.value)}
                  placeholder={isAr ? "اتركه فارغاً للدخول التلقائي" : "Leave blank or e.g. al-noor"}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm lowercase text-slate-900 focus:border-emerald-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  {isAr ? "اسم المستخدم أو البريد الإلكتروني" : "Username or Email"} *
                </label>
                <input
                  type="text"
                  required
                  autoFocus
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="admin"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  {isAr ? "كلمة المرور" : "Password"} *
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? "text" : "password"}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 pe-10 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute inset-y-0 end-0 flex items-center px-3 text-slate-400 hover:text-slate-600"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#2b58c8] px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-[#2349a8] disabled:opacity-60"
              >
                {submitting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <KeyRound className="h-4 w-4" />
                )}
                <span>{isAr ? "تسجيل الدخول" : "Sign In"}</span>
              </button>
            </form>
          )}
        </div>

        <p className="text-center text-xs text-slate-500">
          Powered by{" "}
          <span className="font-semibold text-slate-700">Aamys &amp; PM Group</span>
        </p>
        </div>
      </div>
    </div>
  );
}
