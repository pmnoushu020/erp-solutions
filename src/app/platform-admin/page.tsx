"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Ban,
  Building2,
  Calendar,
  CheckCircle2,
  Copy,
  Crown,
  ExternalLink,
  KeyRound,
  Link2,
  Loader2,
  Plus,
  Search,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { useLanguage } from "@/components/LanguageProvider";
import { useWorkspace } from "@/components/WorkspaceProvider";
import { AmountInput } from "@/components/AmountInput";
import { SearchableSelect } from "@/components/SearchableSelect";
import { ALL_COUNTRIES } from "@/lib/countries";
import type {
  SubscriptionPlanConfig,
  SubscriptionPreset,
  UpgradeRequestItem,
} from "@/lib/system-settings";
import type { ModuleDefinition } from "@/lib/modules";
import {
  COUNTRY_ZONE_PRESETS,
  getCountryPreset,
  type CountryZonePreset,
} from "@/lib/country-presets";

interface CustomerTypeOption {
  value: string;
  labelEn: string;
  labelAr: string;
}

interface CompanyUserSummary {
  id: string;
  fullName: string;
  username: string;
  email: string | null;
  phone: string | null;
  isSuperAdmin: boolean;
  isActive: boolean;
  lastLoginAt: string | null;
  roleName: string | null;
}

interface CompanyBranchSummary {
  id: string;
  branchCode: string;
  branchName: string;
  city: string | null;
  isActive: boolean;
}

interface PlatformCompanyRecord {
  id: string;
  slug: string;
  isRootPlatform: boolean;
  name: string;
  nameAr: string | null;
  vatNumber: string | null;
  crNumber: string | null;
  address: string | null;
  defaultCurrency: string;
  defaultLanguage: string;
  defaultTaxRate: number;
  enabledModules: string[];
  countryProfile?: {
    code?: string;
    countryCode?: string;
    name?: string;
    countryName?: string;
    taxSystemName: string;
    taxIdLabel: string;
    crNumberLabel: string;
    defaultBankCountry: string;
    timezone: string;
  };
  subscription: SubscriptionPlanConfig;
  maxUsers: number;
  maxBranches: number;
  usersCount: number;
  branchesCount: number;
  users: CompanyUserSummary[];
  branches: CompanyBranchSummary[];
  stats: {
    employees: number;
    clients: number;
    suppliers: number;
    invoices: number;
    purchaseInvoices: number;
  };
  upgradeRequests: UpgradeRequestItem[];
  pendingRequestsCount: number;
  createdAt: string;
}

const CURRENCIES = ["SAR", "INR", "AED", "BHD", "OMR", "QAR", "KWD", "GBP", "USD", "EUR"];

function getExpiryMeta(expiresAt: string, status: string) {
  if (status === "SUSPENDED") {
    return {
      label: "Suspended",
      cls: "bg-rose-100 text-rose-800",
      isExpired: false,
      isSoon: false,
    };
  }
  if (!expiresAt) {
    return {
      label: "No Expiry",
      cls: "bg-slate-100 text-slate-700",
      isExpired: false,
      isSoon: false,
    };
  }
  const today = new Date().toISOString().slice(0, 10);
  const diffDays = Math.ceil(
    (new Date(`${expiresAt}T00:00:00Z`).getTime() -
      new Date(`${today}T00:00:00Z`).getTime()) /
      86400000
  );
  if (diffDays < 0) {
    return {
      label: `Expired (${expiresAt})`,
      cls: "bg-rose-100 text-rose-800",
      isExpired: true,
      isSoon: false,
    };
  }
  if (diffDays <= 30) {
    return {
      label: `${diffDays}d left (${expiresAt})`,
      cls: "bg-amber-100 text-amber-800",
      isExpired: false,
      isSoon: true,
    };
  }
  return {
    label: expiresAt,
    cls: "bg-emerald-100 text-emerald-800",
    isExpired: false,
    isSoon: false,
  };
}

export default function PlatformAdminPage() {
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();
  const { locale } = useLanguage();
  const { refreshWorkspace } = useWorkspace();
  const isAr = locale === "ar";

  const [companies, setCompanies] = useState<PlatformCompanyRecord[]>([]);
  const [presets, setPresets] = useState<SubscriptionPreset[]>([]);
  const [customerTypes, setCustomerTypes] = useState<CustomerTypeOption[]>([]);
  const [modulesRegistry, setModulesRegistry] = useState<ModuleDefinition[]>([]);
  const [countryPresets, setCountryPresets] = useState<CountryZonePreset[]>(
    COUNTRY_ZONE_PRESETS
  );
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Filters
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [typeFilter, setTypeFilter] = useState("ALL");

  // Create Company Modal
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [cName, setCName] = useState("");
  const [cNameAr, setCNameAr] = useState("");
  const [cSlug, setCSlug] = useState("");
  const [cCustomerType, setCCustomerType] = useState("TRADING_SERVICES");
  const [cCountryCode, setCCountryCode] = useState("SA");
  const [cCurrency, setCCurrency] = useState("SAR");
  const [cTaxRate, setCTaxRate] = useState("15");
  const [cVat, setCVat] = useState("");
  const [cCr, setCCr] = useState("");
  const [cContactPerson, setCContactPerson] = useState("");
  const [cContactEmail, setCContactEmail] = useState("");
  const [cContactPhone, setCContactPhone] = useState("");
  const [cPlanCode, setCPlanCode] = useState("SINGLE_PREMIUM");
  const [cStatus, setCStatus] = useState<"ACTIVE" | "TRIAL">("ACTIVE");
  const [cBilling, setCBilling] = useState<"MONTHLY" | "YEARLY">("YEARLY");
  const [cExpiresAt, setCExpiresAt] = useState(
    new Date(Date.now() + 365 * 86400000).toISOString().slice(0, 10)
  );
  const [cBaseUsers, setCBaseUsers] = useState("1");
  const [cAddUsers, setCAddUsers] = useState("0");
  const [cBaseBranches, setCBaseBranches] = useState("1");
  const [cAddBranches, setCAddBranches] = useState("0");
  const [cBasePrice, setCBasePrice] = useState("239");
  const [cModules, setCModules] = useState<string[]>([
    "sales.invoicing",
    "clients.directory",
    "inventory.catalog",
    "purchases.orders",
    "finance.treasuries",
    "accounting.ledger",
    "employees.users",
    "reports.analytics",
  ]);
  const [cAdminFullName, setCAdminFullName] = useState("");
  const [cAdminUsername, setCAdminUsername] = useState("");
  const [cAdminPassword, setCAdminPassword] = useState("");

  // Manage Company Modal
  const [copiedSlug, setCopiedSlug] = useState<string | null>(null);
  const [managingCompany, setManagingCompany] = useState<PlatformCompanyRecord | null>(null);
  const [manageTab, setManageTab] = useState<
    "LICENSE" | "MODULES" | "USERS" | "BRANCHES" | "REQUESTS"
  >("LICENSE");
  const [mName, setMName] = useState("");
  const [mVat, setMVat] = useState("");
  const [mCr, setMCr] = useState("");
  const [mCountryCode, setMCountryCode] = useState("SA");
  const [mCurrency, setMCurrency] = useState("SAR");
  const [mSyncCountryRules, setMSyncCountryRules] = useState(false);
  const [mSub, setMSub] = useState<SubscriptionPlanConfig | null>(null);
  const [mModules, setMModules] = useState<string[]>([]);
  const [resetUserId, setResetUserId] = useState("");
  const [resetPassword, setResetPassword] = useState("");
  const [newUserFullName, setNewUserFullName] = useState("");
  const [newUserUsername, setNewUserUsername] = useState("");
  const [newUserPassword, setNewUserPassword] = useState("");

  const showToast = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice(null), 4000);
  };

  const loadCompanies = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/platform-admin/companies", { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to load SaaS companies.");
        return;
      }
      setCompanies(Array.isArray(data.companies) ? data.companies : []);
      setPresets(Array.isArray(data.presets) ? data.presets : []);
      setCustomerTypes(Array.isArray(data.customerTypes) ? data.customerTypes : []);
      setModulesRegistry(Array.isArray(data.modules) ? data.modules : []);
      if (Array.isArray(data.countryPresets) && data.countryPresets.length > 0) {
        setCountryPresets(data.countryPresets);
      }
    } catch {
      setError("Network error while loading companies.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!authLoading && user?.isPlatformOwner) {
      void loadCompanies();
    } else if (!authLoading) {
      setLoading(false);
    }
  }, [authLoading, user, loadCompanies]);

  const applyCreatePreset = (code: string) => {
    setCPlanCode(code);
    const p = presets.find((item) => item.code === code);
    if (!p) return;
    setCBaseUsers(String(p.baseUsers));
    setCBaseBranches(String(p.baseBranches));
    setCBasePrice(String(p.monthlyPrice));
  };

  const applyCreateCountryZone = (code: string) => {
    setCCountryCode(code);
    const p =
      countryPresets.find((item) => item.code === code) ?? getCountryPreset(code);
    setCCurrency(p.currency);
    setCTaxRate(String(p.defaultTaxRate));
  };

  const openCreateModal = () => {
    setCName("");
    setCNameAr("");
    setCSlug("");
    setCCustomerType("TRADING_SERVICES");
    applyCreateCountryZone("SA");
    setCVat("");
    setCCr("");
    setCContactPerson("");
    setCContactEmail("");
    setCContactPhone("");
    applyCreatePreset("TEAM_GROWTH");
    setCStatus("ACTIVE");
    setCBilling("YEARLY");
    setCExpiresAt(
      new Date(Date.now() + 365 * 86400000).toISOString().slice(0, 10)
    );
    setCAddUsers("0");
    setCAddBranches("0");
    setCModules(
      modulesRegistry.filter((m) => m.implemented && !m.optionalToggle).map((m) => m.id)
    );
    setCAdminFullName("");
    setCAdminUsername("");
    setCAdminPassword("");
    setError(null);
    setShowCreateModal(true);
  };

  const handleCreateCompany = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const preset = presets.find((p) => p.code === cPlanCode);
      const res = await fetch("/api/platform-admin/companies", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: cName.trim(),
          nameAr: cNameAr.trim() || null,
          slug: cSlug.trim() || null,
          countryCode: cCountryCode,
          vatNumber: cVat.trim() || null,
          crNumber: cCr.trim() || null,
          defaultCurrency: cCurrency,
          defaultTaxRate: Number(cTaxRate) || 0,
          enabledModules: cModules,
          adminFullName: cAdminFullName.trim() || `${cName.trim()} Admin`,
          adminUsername: cAdminUsername.trim(),
          adminPassword: cAdminPassword,
          adminEmail: cContactEmail.trim() || null,
          subscription: {
            planCode: cPlanCode,
            planName: preset?.name ?? "Custom SaaS Plan",
            planNameAr: preset?.nameAr ?? "خطة مخصصة",
            billingCycle: cBilling,
            basePrice: Number(cBasePrice) || 0,
            baseUsers: Math.max(1, Number(cBaseUsers) || 1),
            additionalUsers: Math.max(0, Number(cAddUsers) || 0),
            additionalUserPrice: preset?.additionalUserPrice ?? 59,
            baseBranches: Math.max(1, Number(cBaseBranches) || 1),
            additionalBranches: Math.max(0, Number(cAddBranches) || 0),
            additionalBranchPrice: preset?.additionalBranchPrice ?? 99,
            status: cStatus,
            expiresAt: cExpiresAt,
            countryCode: cCountryCode,
            customerType: cCustomerType,
            contactPerson: cContactPerson.trim(),
            contactEmail: cContactEmail.trim(),
            contactPhone: cContactPhone.trim(),
          },
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to onboard company.");
        return;
      }
      setShowCreateModal(false);
      await loadCompanies();
      showToast(
        `Company "${data.company?.name}" onboarded (code: ${data.company?.slug}, admin: @${data.adminUser?.username}).`
      );
    } finally {
      setSaving(false);
    }
  };

  const openManageCompany = (
    comp: PlatformCompanyRecord,
    initialTab: "LICENSE" | "MODULES" | "USERS" | "BRANCHES" | "REQUESTS" = "LICENSE"
  ) => {
    setManagingCompany(comp);
    setManageTab(initialTab);
    setMName(comp.name);
    setMVat(comp.vatNumber ?? "");
    setMCr(comp.crNumber ?? "");
    setMCountryCode(
      comp.countryProfile?.code ||
        comp.countryProfile?.countryCode ||
        comp.subscription.countryCode ||
        "SA"
    );
    setMCurrency(comp.defaultCurrency || "SAR");
    setMSyncCountryRules(false);
    setMSub({ ...comp.subscription });
    setMModules([...comp.enabledModules]);
    setResetUserId("");
    setResetPassword("");
    setError(null);
  };

  const handleSaveCompanyUpdates = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!managingCompany || !mSub) return;
    setSaving(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/platform-admin/companies/${managingCompany.id}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: mName.trim(),
            vatNumber: mVat.trim() || null,
            crNumber: mCr.trim() || null,
            defaultCurrency: mCurrency,
            enabledModules: mModules,
            subscription: {
              ...mSub,
              countryCode: mCountryCode,
              lockedByProvider: true,
            },
            ...(mSyncCountryRules ? { applyCountryCode: mCountryCode } : {}),
          }),
        }
      );
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to save company license updates.");
        return;
      }
      setManagingCompany(null);
      await loadCompanies();
      showToast(`Saved license, quotas & modules for "${mName}".`);
    } finally {
      setSaving(false);
    }
  };

  const handleQuickSuspendToggle = async (comp: PlatformCompanyRecord) => {
    if (comp.isRootPlatform) return;
    const nextStatus =
      comp.subscription.status === "SUSPENDED" ? "ACTIVE" : "SUSPENDED";
    setSaving(true);
    try {
      const res = await fetch(`/api/platform-admin/companies/${comp.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          subscription: { status: nextStatus },
        }),
      });
      if (res.ok) {
        await loadCompanies();
        showToast(
          `${comp.name} ${nextStatus === "SUSPENDED" ? "suspended" : "activated"}.`
        );
      }
    } finally {
      setSaving(false);
    }
  };

  const handleUserAction = async (
    compId: string,
    targetUserId: string,
    payload: { newPassword?: string; userIsActive?: boolean }
  ) => {
    setSaving(true);
    setError(null);
    try {
      const res = await fetch(`/api/platform-admin/companies/${compId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ resetUserId: targetUserId, ...payload }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to update user.");
        return;
      }
      setResetUserId("");
      setResetPassword("");
      await loadCompanies();
      const updatedRes = await fetch("/api/platform-admin/companies", { cache: "no-store" });
      if (updatedRes.ok) {
        const refreshed = await updatedRes.json();
        const found = (refreshed.companies as PlatformCompanyRecord[]).find(
          (c) => c.id === compId
        );
        if (found) setManagingCompany(found);
      }
      showToast(
        payload.newPassword
          ? "Password reset successfully."
          : "User access status updated."
      );
    } finally {
      setSaving(false);
    }
  };

  const getCompanyLoginUrl = (slug: string) => {
    const origin =
      typeof window !== "undefined" ? window.location.origin : "";
    return `${origin}/login?company=${encodeURIComponent(slug)}`;
  };

  const copyCompanyLoginUrl = async (slug: string, name: string) => {
    const url = getCompanyLoginUrl(slug);
    setCopiedSlug(slug);
    setTimeout(() => setCopiedSlug((prev) => (prev === slug ? null : prev)), 2000);
    try {
      await navigator.clipboard.writeText(url);
      showToast(`Copied login link for "${name}": ${url}`);
    } catch {
      showToast(`Login URL for "${name}": ${url}`);
    }
  };

  const handleAddCompanyUser = async (compId: string) => {
    if (!newUserUsername.trim() || newUserPassword.length < 6) return;
    setSaving(true);
    setError(null);
    try {
      const res = await fetch(`/api/platform-admin/companies/${compId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          addUser: {
            fullName: newUserFullName.trim() || newUserUsername.trim(),
            username: newUserUsername.trim(),
            password: newUserPassword,
            isCompanyAdmin: true,
          },
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to add user.");
        return;
      }
      setNewUserFullName("");
      setNewUserUsername("");
      setNewUserPassword("");
      await loadCompanies();
      const updatedRes = await fetch("/api/platform-admin/companies", {
        cache: "no-store",
      });
      if (updatedRes.ok) {
        const refreshed = await updatedRes.json();
        const found = (refreshed.companies as PlatformCompanyRecord[]).find(
          (c) => c.id === compId
        );
        if (found) setManagingCompany(found);
      }
      showToast("Added new company login user.");
    } finally {
      setSaving(false);
    }
  };

  const handleResolveRequest = async (
    compId: string,
    reqId: string,
    status: "APPROVED" | "DISMISSED"
  ) => {
    setSaving(true);
    try {
      const res = await fetch(`/api/platform-admin/companies/${compId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ resolveRequestId: reqId, resolveStatus: status }),
      });
      if (res.ok) {
        await loadCompanies();
        const updatedRes = await fetch("/api/platform-admin/companies", { cache: "no-store" });
        if (updatedRes.ok) {
          const refreshed = await updatedRes.json();
          const found = (refreshed.companies as PlatformCompanyRecord[]).find(
            (c) => c.id === compId
          );
          if (found) setManagingCompany(found);
        }
        showToast(`Request marked ${status.toLowerCase()}.`);
      }
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteCompany = async (comp: PlatformCompanyRecord) => {
    if (comp.isRootPlatform) return;
    if (
      !window.confirm(
        `Delete company workspace "${comp.name}" (${comp.slug}) and all its data permanently?`
      )
    ) {
      return;
    }
    const res = await fetch(`/api/platform-admin/companies/${comp.id}`, {
      method: "DELETE",
    });
    if (res.ok) {
      await loadCompanies();
      showToast(`Deleted company "${comp.name}".`);
    }
  };

  const handleEnterPortal = async (workspaceId: string) => {
    const res = await fetch("/api/platform-admin/impersonate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ workspaceId }),
    });
    if (res.ok) {
      await refreshWorkspace();
      router.push("/dashboard");
      router.refresh();
    }
  };

  const filteredCompanies = useMemo(() => {
    const q = search.trim().toLowerCase();
    return companies.filter((c) => {
      const exp = getExpiryMeta(c.subscription.expiresAt, c.subscription.status);
      if (statusFilter === "EXPIRING_SOON" && !exp.isSoon && !exp.isExpired) {
        return false;
      }
      if (
        statusFilter !== "ALL" &&
        statusFilter !== "EXPIRING_SOON" &&
        c.subscription.status !== statusFilter
      ) {
        return false;
      }
      if (
        typeFilter !== "ALL" &&
        (c.subscription.customerType || "TRADING") !== typeFilter
      ) {
        return false;
      }
      if (!q) return true;
      return [
        c.name,
        c.nameAr ?? "",
        c.slug,
        c.vatNumber ?? "",
        c.subscription.planName,
        c.subscription.customerType ?? "",
        c.subscription.contactPerson ?? "",
        c.subscription.contactEmail ?? "",
      ]
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
  }, [companies, search, statusFilter, typeFilter]);

  const kpis = useMemo(() => {
    const total = companies.length;
    const active = companies.filter((c) => c.subscription.status === "ACTIVE").length;
    const trial = companies.filter((c) => c.subscription.status === "TRIAL").length;
    const suspended = companies.filter(
      (c) => c.subscription.status === "SUSPENDED"
    ).length;
    const expiringOrExpired = companies.filter((c) => {
      const m = getExpiryMeta(c.subscription.expiresAt, c.subscription.status);
      return m.isSoon || m.isExpired;
    }).length;
    const totalUsers = companies.reduce((s, c) => s + c.usersCount, 0);
    const totalBranches = companies.reduce((s, c) => s + c.branchesCount, 0);
    const pendingReqs = companies.reduce((s, c) => s + c.pendingRequestsCount, 0);
    return {
      total,
      active,
      trial,
      suspended,
      expiringOrExpired,
      totalUsers,
      totalBranches,
      pendingReqs,
    };
  }, [companies]);

  if (authLoading || loading) {
    return (
      <div className="flex h-64 items-center justify-center gap-2 text-sm text-slate-500">
        <Loader2 className="h-5 w-5 animate-spin" />
        <span>Loading Platform Super Admin Console...</span>
      </div>
    );
  }

  if (!user?.isPlatformOwner) {
    return (
      <div className="mx-auto max-w-lg rounded-xs border border-rose-200 bg-white p-8 text-center shadow-2xs">
        <ShieldAlert className="mx-auto h-10 w-10 text-rose-600" />
        <h2 className="mt-3 text-lg font-bold text-slate-900">
          Platform Super Admin Access Required
        </h2>
        <p className="mt-1 text-xs text-slate-500">
          This control portal is restricted exclusively to the Developer / SaaS Owner account.
        </p>
        <button
          type="button"
          onClick={() => router.push("/dashboard")}
          className="mt-4 rounded-xs bg-[#2b58c8] px-4 py-2 text-xs font-semibold text-white hover:bg-[#2349a8]"
        >
          Return to Dashboard
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-md bg-amber-100 text-amber-700">
              <Crown className="h-4 w-4" />
            </span>
            <div>
              <h1 className="text-xl font-bold text-slate-900">
                {isAr
                  ? "بوابة المشرف العام (إدارة الشركات والتراخيص)"
                  : "Platform Super Admin — Companies & Licenses"}
              </h1>
              <p className="text-xs text-slate-500">
                {isAr
                  ? "تحكم مركزي في الشركات المشتركة، الباقات، الصلاحية، الوحدات، المستخدمين والفروع"
                  : "Central SaaS control: onboard companies, assign modules, set user/branch limits, view licenses & expiry"}
              </p>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center gap-1.5 rounded-xs bg-[#5cb071] px-4 py-2 text-xs font-semibold text-white hover:bg-[#4ea063]"
        >
          <Plus className="h-4 w-4" strokeWidth={2.5} />
          <span>{isAr ? "إضافة شركة جديدة" : "Onboard New Company"}</span>
        </button>
      </div>

      {error && !showCreateModal && !managingCompany && (
        <div className="rounded-xs border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-700">
          {error}
        </div>
      )}
      {notice && (
        <div className="inline-flex items-center gap-2 rounded-xs border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-800">
          <CheckCircle2 className="h-4 w-4" />
          <span>{notice}</span>
        </div>
      )}

      {/* KPIs */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
        <div className="rounded-xs border border-slate-200 bg-white p-3.5 shadow-2xs">
          <p className="text-[11px] font-semibold uppercase text-slate-500">Companies</p>
          <p className="mt-1 text-2xl font-bold text-slate-900">{kpis.total}</p>
        </div>
        <div className="rounded-xs border border-slate-200 bg-white p-3.5 shadow-2xs">
          <p className="text-[11px] font-semibold uppercase text-emerald-700">Active</p>
          <p className="mt-1 text-2xl font-bold text-emerald-700">{kpis.active}</p>
        </div>
        <div className="rounded-xs border border-slate-200 bg-white p-3.5 shadow-2xs">
          <p className="text-[11px] font-semibold uppercase text-sky-700">Trial</p>
          <p className="mt-1 text-2xl font-bold text-sky-700">{kpis.trial}</p>
        </div>
        <div className="rounded-xs border border-slate-200 bg-white p-3.5 shadow-2xs">
          <p className="text-[11px] font-semibold uppercase text-amber-700">Expiring / Expired</p>
          <p className="mt-1 text-2xl font-bold text-amber-700">{kpis.expiringOrExpired}</p>
        </div>
        <div className="rounded-xs border border-slate-200 bg-white p-3.5 shadow-2xs">
          <p className="text-[11px] font-semibold uppercase text-rose-700">Suspended</p>
          <p className="mt-1 text-2xl font-bold text-rose-700">{kpis.suspended}</p>
        </div>
        <div className="rounded-xs border border-slate-200 bg-white p-3.5 shadow-2xs">
          <p className="text-[11px] font-semibold uppercase text-slate-500">Total Users</p>
          <p className="mt-1 text-2xl font-bold text-slate-900">{kpis.totalUsers}</p>
        </div>
        <div className="rounded-xs border border-slate-200 bg-white p-3.5 shadow-2xs">
          <p className="text-[11px] font-semibold uppercase text-blue-700">Upgrade Reqs</p>
          <p className="mt-1 text-2xl font-bold text-blue-700">{kpis.pendingReqs}</p>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3 rounded-xs border border-slate-200 bg-white p-4 shadow-2xs">
        <div className="relative min-w-[240px] flex-1">
          <Search className="pointer-events-none absolute start-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search company name, code, VAT #, contact, plan..."
            className="w-full rounded-xs border border-slate-200 py-2 ps-9 pe-3 text-xs focus:border-blue-500 focus:outline-none"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-xs border border-slate-200 bg-white px-3 py-2 text-xs"
        >
          <option value="ALL">All Statuses</option>
          <option value="ACTIVE">Active</option>
          <option value="TRIAL">Trial</option>
          <option value="EXPIRING_SOON">Expiring Soon / Expired</option>
          <option value="SUSPENDED">Suspended</option>
        </select>
        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
          className="rounded-xs border border-slate-200 bg-white px-3 py-2 text-xs"
        >
          <option value="ALL">All Customer Types</option>
          {customerTypes.map((ct) => (
            <option key={ct.value} value={ct.value}>
              {ct.labelEn}
            </option>
          ))}
        </select>
      </div>

      {/* Companies Table */}
      <div className="overflow-x-auto rounded-xs border border-slate-200 bg-white shadow-2xs">
        <table className="w-full min-w-[1020px] border-collapse text-xs">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50 font-semibold uppercase tracking-wider text-slate-600">
              <th className="px-4 py-3 text-start">Company &amp; Code</th>
              <th className="px-4 py-3 text-start">Customer Type</th>
              <th className="px-4 py-3 text-start">Subscription Plan</th>
              <th className="px-4 py-3 text-center">License &amp; Expiry</th>
              <th className="px-4 py-3 text-center">Users</th>
              <th className="px-4 py-3 text-center">Branches</th>
              <th className="px-4 py-3 text-center">Modules</th>
              <th className="px-4 py-3 text-end">Controls</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filteredCompanies.map((c) => {
              const exp = getExpiryMeta(
                c.subscription.expiresAt,
                c.subscription.status
              );
              const custTypeLabel =
                customerTypes.find((ct) => ct.value === c.subscription.customerType)
                  ?.labelEn ?? (c.subscription.customerType || "Trading");
              return (
                <tr key={c.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-slate-900">{c.name}</span>
                      {c.isRootPlatform && (
                        <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800">
                          ROOT PLATFORM
                        </span>
                      )}
                      {c.pendingRequestsCount > 0 && (
                        <button
                          type="button"
                          onClick={() => openManageCompany(c, "REQUESTS")}
                          className="rounded bg-blue-100 px-1.5 py-0.5 text-[10px] font-bold text-blue-800 hover:bg-blue-200"
                        >
                          {c.pendingRequestsCount} Upgrade Req
                        </button>
                      )}
                    </div>
                    <div className="mt-0.5 font-mono text-[11px] text-slate-500">
                      code: <strong>{c.slug}</strong>
                      {c.countryProfile
                        ? ` · ${c.countryProfile.code || c.countryProfile.countryCode || "SA"} (${c.countryProfile.taxSystemName})`
                        : ""}
                      {c.vatNumber ? ` · Tax ID: ${c.vatNumber}` : ""}
                      {c.subscription.contactPerson
                        ? ` · ${c.subscription.contactPerson}`
                        : ""}
                    </div>
                    <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                      <a
                        href={`/login?company=${encodeURIComponent(c.slug)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="max-w-[270px] truncate rounded border border-emerald-200 bg-emerald-50/70 px-2 py-0.5 font-mono text-[10px] font-medium text-emerald-800 hover:bg-emerald-100"
                        title={getCompanyLoginUrl(c.slug)}
                      >
                        {getCompanyLoginUrl(c.slug)}
                      </a>
                      <button
                        type="button"
                        onClick={() => void copyCompanyLoginUrl(c.slug, c.name)}
                        className="inline-flex items-center gap-1 rounded border border-slate-200 bg-white px-1.5 py-0.5 text-[10px] font-semibold text-slate-700 hover:bg-slate-100"
                      >
                        <Copy className="h-2.5 w-2.5" />
                        <span>{copiedSlug === c.slug ? "Copied!" : "Copy"}</span>
                      </button>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-slate-700">{custTypeLabel}</td>
                  <td className="px-4 py-3">
                    <div className="font-semibold text-slate-900">
                      {c.subscription.planName}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      {c.defaultCurrency} {c.subscription.basePrice} /{" "}
                      {c.subscription.billingCycle === "YEARLY" ? "yr" : "mo"}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-center">
                    <div>
                      <span
                        className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          c.subscription.status === "ACTIVE"
                            ? "bg-emerald-100 text-emerald-800"
                            : c.subscription.status === "TRIAL"
                              ? "bg-sky-100 text-sky-800"
                              : "bg-rose-100 text-rose-800"
                        }`}
                      >
                        {c.subscription.status}
                      </span>
                    </div>
                    <div className="mt-1">
                      <span
                        className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold ${exp.cls}`}
                      >
                        <Calendar className="h-2.5 w-2.5" />
                        {exp.label}
                      </span>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-center font-mono">
                    <span
                      className={`font-bold ${
                        c.usersCount >= c.maxUsers
                          ? "text-amber-700"
                          : "text-slate-800"
                      }`}
                    >
                      {c.usersCount} / {c.maxUsers}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-center font-mono">
                    <span
                      className={`font-bold ${
                        c.branchesCount >= c.maxBranches
                          ? "text-amber-700"
                          : "text-slate-800"
                      }`}
                    >
                      {c.branchesCount} / {c.maxBranches}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-center">
                    <button
                      type="button"
                      onClick={() => openManageCompany(c, "MODULES")}
                      className="rounded border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
                    >
                      {c.enabledModules.length} enabled
                    </button>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => openManageCompany(c, "LICENSE")}
                        title="Manage License, Modules, Users & Branches"
                        className="inline-flex items-center gap-1 rounded border border-blue-200 bg-blue-50 px-2.5 py-1 text-[11px] font-semibold text-blue-700 hover:bg-blue-100"
                      >
                        <SlidersHorizontal className="h-3.5 w-3.5" />
                        <span>Manage</span>
                      </button>
                      {!c.isRootPlatform && (
                        <button
                          type="button"
                          onClick={() => void handleQuickSuspendToggle(c)}
                          title={
                            c.subscription.status === "SUSPENDED"
                              ? "Activate Portal"
                              : "Suspend Portal"
                          }
                          className={`rounded border p-1.5 ${
                            c.subscription.status === "SUSPENDED"
                              ? "border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                              : "border-amber-200 bg-amber-50 text-amber-700 hover:bg-amber-100"
                          }`}
                        >
                          {c.subscription.status === "SUSPENDED" ? (
                            <CheckCircle2 className="h-3.5 w-3.5" />
                          ) : (
                            <Ban className="h-3.5 w-3.5" />
                          )}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => void copyCompanyLoginUrl(c.slug, c.name)}
                        title={`Copy direct login link (/login?company=${c.slug})`}
                        className="inline-flex items-center gap-1 rounded border border-emerald-200 bg-emerald-50 px-2 py-1 text-[11px] font-semibold text-emerald-700 hover:bg-emerald-100"
                      >
                        <Link2 className="h-3.5 w-3.5" />
                        <span>Login Link</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleEnterPortal(c.id)}
                        title={`Enter ${c.name} Portal with Full Support Access`}
                        className="inline-flex items-center gap-1 rounded border border-indigo-200 bg-indigo-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-indigo-700"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                        <span>Support Access</span>
                      </button>
                      {!c.isRootPlatform && (
                        <button
                          type="button"
                          onClick={() => void handleDeleteCompany(c)}
                          title="Delete Company Workspace"
                          className="rounded border border-rose-200 bg-rose-50 p-1.5 text-rose-600 hover:bg-rose-100"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Onboard New Company Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <form
            onSubmit={handleCreateCompany}
            className="max-h-[92vh] w-full max-w-4xl space-y-5 overflow-y-auto rounded-lg bg-white p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <div className="flex items-center gap-2">
                <Building2 className="h-5 w-5 text-emerald-600" />
                <h2 className="text-base font-bold text-slate-900">
                  Onboard New Company &amp; Provision License
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="rounded p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {error && (
              <div className="rounded border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                {error}
              </div>
            )}

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className={getCountryPreset(cCountryCode).arabicEnabled ? "" : "sm:col-span-2"}>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  {getCountryPreset(cCountryCode).arabicEnabled
                    ? "Company Name (EN) *"
                    : "Company Name *"}
                </label>
                <input
                  type="text"
                  required
                  value={cName}
                  onChange={(e) => setCName(e.target.value)}
                  placeholder="Al Noor Trading Co."
                  className="w-full rounded-xs border border-slate-300 px-3 py-2 text-xs"
                />
              </div>
              {getCountryPreset(cCountryCode).arabicEnabled && (
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Company Name (AR)
                  </label>
                  <input
                    type="text"
                    dir="rtl"
                    value={cNameAr}
                    onChange={(e) => setCNameAr(e.target.value)}
                    className="w-full rounded-xs border border-slate-300 px-3 py-2 text-xs"
                  />
                </div>
              )}
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Company Code / Slug (auto if blank)
                </label>
                <input
                  type="text"
                  value={cSlug}
                  onChange={(e) => setCSlug(e.target.value)}
                  placeholder="al-noor"
                  className="w-full rounded-xs border border-slate-300 px-3 py-2 font-mono text-xs lowercase"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Customer Type
                </label>
                <select
                  value={cCustomerType}
                  onChange={(e) => setCCustomerType(e.target.value)}
                  className="w-full rounded-xs border border-slate-300 bg-white px-3 py-2 text-xs"
                >
                  {customerTypes.map((ct) => (
                    <option key={ct.value} value={ct.value}>
                      {ct.labelEn}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Country / Region Zone
                </label>
                <SearchableSelect
                  value={cCountryCode}
                  onChange={(val) => applyCreateCountryZone(val)}
                  placeholder="Select country..."
                  options={ALL_COUNTRIES.map((c) => {
                    const cp = getCountryPreset(c.code);
                    return {
                      value: c.code,
                      label: `${c.nameEn} (${cp.currency} · ${cp.taxSystemName})`,
                      keywords: `${c.code} ${c.nameEn} ${c.nameAr} ${cp.currency} ${cp.taxSystemName}`,
                    };
                  })}
                  className="rounded-xs py-2 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Currency &amp; Default Tax %
                </label>
                <div className="flex gap-2">
                  <select
                    value={cCurrency}
                    onChange={(e) => setCCurrency(e.target.value)}
                    className="w-1/2 rounded-xs border border-slate-300 bg-white px-2.5 py-2 text-xs"
                  >
                    {CURRENCIES.map((cur) => (
                      <option key={cur} value={cur}>
                        {cur}
                      </option>
                    ))}
                  </select>
                  <AmountInput
                    value={cTaxRate}
                    onChange={(e) => setCTaxRate(e.target.value)}
                    placeholder="Tax %"
                    className="w-1/2 rounded-xs border border-slate-300 px-2.5 py-2 text-end font-mono text-xs"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  {getCountryPreset(cCountryCode).taxIdLabel} /{" "}
                  {getCountryPreset(cCountryCode).crNumberLabel}
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={cVat}
                    onChange={(e) => setCVat(e.target.value)}
                    placeholder={getCountryPreset(cCountryCode).taxIdLabel}
                    className="w-1/2 rounded-xs border border-slate-300 px-2.5 py-2 font-mono text-xs"
                  />
                  <input
                    type="text"
                    value={cCr}
                    onChange={(e) => setCCr(e.target.value)}
                    placeholder={getCountryPreset(cCountryCode).crNumberLabel}
                    className="w-1/2 rounded-xs border border-slate-300 px-2.5 py-2 font-mono text-xs"
                  />
                </div>
              </div>
              <div className="sm:col-span-3 rounded-xs border border-emerald-200 bg-emerald-50/70 px-3 py-2 text-[11px] text-emerald-900">
                {(() => {
                  const cp = getCountryPreset(cCountryCode);
                  const monthName =
                    cp.fiscalYearStartMonth === 4
                      ? "April (Apr–Mar)"
                      : cp.fiscalYearStartMonth === 1
                        ? "January (Jan–Dec)"
                        : `Month ${cp.fiscalYearStartMonth}`;
                  return (
                    <span>
                      <strong>Auto Country Rules ({cp.name}):</strong> Tax:{" "}
                      <strong>{cp.taxSystemName}</strong> ({cp.taxCodes.length}{" "}
                      slabs) · Payments:{" "}
                      <strong>
                        {cp.paymentMethods.map((p) => p.name).join(", ")}
                      </strong>{" "}
                      · Bank Default:{" "}
                      <strong>
                        {cp.defaultBankCountry === "IN"
                          ? "India (IFSC)"
                          : cp.defaultBankCountry === "SA"
                            ? "KSA (IBAN / SAMA)"
                            : cp.defaultBankCountry}
                      </strong>{" "}
                      · Timezone: <strong>{cp.timezone}</strong> · Fiscal Year:{" "}
                      <strong>{monthName}</strong>
                    </span>
                  );
                })()}
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Owner / Contact Person
                </label>
                <input
                  type="text"
                  value={cContactPerson}
                  onChange={(e) => setCContactPerson(e.target.value)}
                  className="w-full rounded-xs border border-slate-300 px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Contact Email
                </label>
                <input
                  type="email"
                  value={cContactEmail}
                  onChange={(e) => setCContactEmail(e.target.value)}
                  className="w-full rounded-xs border border-slate-300 px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Contact Phone
                </label>
                <input
                  type="text"
                  value={cContactPhone}
                  onChange={(e) => setCContactPhone(e.target.value)}
                  className="w-full rounded-xs border border-slate-300 px-3 py-2 text-xs"
                />
              </div>
            </div>

            {/* Company Admin Credentials */}
            <div className="rounded-xs border border-blue-200 bg-blue-50/50 p-4">
              <p className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase text-blue-900">
                <KeyRound className="h-3.5 w-3.5" />
                Initial Company Admin Login Credentials
              </p>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Admin Full Name
                  </label>
                  <input
                    type="text"
                    value={cAdminFullName}
                    onChange={(e) => setCAdminFullName(e.target.value)}
                    placeholder="Company Administrator"
                    className="w-full rounded-xs border border-slate-300 bg-white px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Admin Username *
                  </label>
                  <input
                    type="text"
                    required
                    minLength={3}
                    value={cAdminUsername}
                    onChange={(e) => setCAdminUsername(e.target.value)}
                    placeholder="alnoor_admin"
                    className="w-full rounded-xs border border-slate-300 bg-white px-3 py-2 font-mono text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Admin Password (min 6) *
                  </label>
                  <input
                    type="text"
                    required
                    minLength={6}
                    value={cAdminPassword}
                    onChange={(e) => setCAdminPassword(e.target.value)}
                    placeholder="Initial password"
                    className="w-full rounded-xs border border-slate-300 bg-white px-3 py-2 font-mono text-xs"
                  />
                </div>
              </div>
            </div>

            {/* Subscription & Quotas */}
            <div className="rounded-xs border border-slate-200 bg-slate-50/70 p-4 space-y-3">
              <p className="text-xs font-bold uppercase text-slate-800">
                License Plan, Expiry, Users &amp; Branches Quota
              </p>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Plan Tier
                  </label>
                  <select
                    value={cPlanCode}
                    onChange={(e) => applyCreatePreset(e.target.value)}
                    className="w-full rounded-xs border border-slate-300 bg-white px-3 py-2 text-xs"
                  >
                    {presets.map((p) => (
                      <option key={p.code} value={p.code}>
                        {p.name}
                      </option>
                    ))}
                    <option value="CUSTOM">Custom Plan</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    License Status
                  </label>
                  <select
                    value={cStatus}
                    onChange={(e) =>
                      setCStatus(e.target.value === "TRIAL" ? "TRIAL" : "ACTIVE")
                    }
                    className="w-full rounded-xs border border-slate-300 bg-white px-3 py-2 text-xs"
                  >
                    <option value="ACTIVE">ACTIVE</option>
                    <option value="TRIAL">TRIAL</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Billing Cycle
                  </label>
                  <select
                    value={cBilling}
                    onChange={(e) =>
                      setCBilling(e.target.value === "MONTHLY" ? "MONTHLY" : "YEARLY")
                    }
                    className="w-full rounded-xs border border-slate-300 bg-white px-3 py-2 text-xs"
                  >
                    <option value="MONTHLY">MONTHLY</option>
                    <option value="YEARLY">YEARLY</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Expiry Date
                  </label>
                  <input
                    type="date"
                    value={cExpiresAt}
                    onChange={(e) => setCExpiresAt(e.target.value)}
                    className="w-full rounded-xs border border-slate-300 bg-white px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Base Users
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={cBaseUsers}
                    onChange={(e) => setCBaseUsers(e.target.value)}
                    className="w-full rounded-xs border border-slate-300 bg-white px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Extra Users
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={cAddUsers}
                    onChange={(e) => setCAddUsers(e.target.value)}
                    className="w-full rounded-xs border border-slate-300 bg-white px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Base Branches
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={cBaseBranches}
                    onChange={(e) => setCBaseBranches(e.target.value)}
                    className="w-full rounded-xs border border-slate-300 bg-white px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Extra Branches
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={cAddBranches}
                    onChange={(e) => setCAddBranches(e.target.value)}
                    className="w-full rounded-xs border border-slate-300 bg-white px-3 py-2 text-xs"
                  />
                </div>
              </div>
            </div>

            {/* Enabled Modules Selection */}
            <div className="space-y-2">
              <p className="text-xs font-bold uppercase text-slate-800">
                Enabled Modules &amp; Add-ons for This Company
              </p>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                {modulesRegistry
                  .filter((m) => m.implemented)
                  .map((m) => {
                    const checked = cModules.includes(m.id);
                    return (
                      <label
                        key={m.id}
                        className={`flex cursor-pointer items-center gap-2 rounded-xs border px-3 py-2 text-xs ${
                          checked
                            ? "border-emerald-300 bg-emerald-50/60 font-semibold text-emerald-900"
                            : "border-slate-200 bg-white text-slate-600"
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) => {
                            if (e.target.checked) {
                              setCModules((prev) => Array.from(new Set([...prev, m.id])));
                            } else {
                              setCModules((prev) => prev.filter((id) => id !== m.id));
                            }
                          }}
                          className="h-3.5 w-3.5 rounded text-emerald-600"
                        />
                        <span>{m.nameEn}</span>
                        {m.optionalToggle && (
                          <span className="ms-auto rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800">
                            ADD-ON
                          </span>
                        )}
                      </label>
                    );
                  })}
              </div>
            </div>

            <div className="flex justify-end gap-2 border-t border-slate-200 pt-4">
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="rounded-xs border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 rounded-xs bg-[#5cb071] px-5 py-2 text-xs font-semibold text-white hover:bg-[#4ea063] disabled:opacity-60"
              >
                {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                <span>Create Company &amp; Provision Portal</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Manage Existing Company Modal */}
      {managingCompany && mSub && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <div className="max-h-[92vh] w-full max-w-4xl overflow-y-auto rounded-lg bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Manage Company: {managingCompany.name}
                </h2>
                <p className="font-mono text-[11px] text-slate-500">
                  slug: {managingCompany.slug} · {managingCompany.usersCount}/{managingCompany.maxUsers} Users · {managingCompany.branchesCount}/{managingCompany.maxBranches} Branches
                </p>
              </div>
              <button
                type="button"
                onClick={() => setManagingCompany(null)}
                className="rounded p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-3 flex flex-wrap gap-1.5 border-b border-slate-200 pb-3">
              {(
                [
                  ["LICENSE", "License, Customer & Quotas"],
                  ["MODULES", `Modules (${mModules.length})`],
                  ["USERS", `Users (${managingCompany.users.length})`],
                  ["BRANCHES", `Branches (${managingCompany.branches.length})`],
                  [
                    "REQUESTS",
                    `Upgrade Requests (${managingCompany.pendingRequestsCount})`,
                  ],
                ] as const
              ).map(([tabKey, label]) => (
                <button
                  key={tabKey}
                  type="button"
                  onClick={() => setManageTab(tabKey)}
                  className={`rounded-xs px-3 py-1.5 text-xs font-semibold ${
                    manageTab === tabKey
                      ? "bg-[#2b58c8] text-white"
                      : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {error && (
              <div className="mt-3 rounded border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                {error}
              </div>
            )}

            <form onSubmit={handleSaveCompanyUpdates} className="mt-4 space-y-4">
              {manageTab === "LICENSE" && (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        Company Name
                      </label>
                      <input
                        type="text"
                        required
                        value={mName}
                        onChange={(e) => setMName(e.target.value)}
                        className="w-full rounded-xs border border-slate-300 px-3 py-2 text-xs"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        Customer Type
                      </label>
                      <select
                        value={mSub.customerType || "TRADING"}
                        onChange={(e) =>
                          setMSub({ ...mSub, customerType: e.target.value })
                        }
                        className="w-full rounded-xs border border-slate-300 bg-white px-3 py-2 text-xs"
                      >
                        {customerTypes.map((ct) => (
                          <option key={ct.value} value={ct.value}>
                            {ct.labelEn}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        Country / Region Zone
                      </label>
                      <SearchableSelect
                        value={mCountryCode}
                        onChange={(code) => {
                          setMCountryCode(code);
                          const p = getCountryPreset(code);
                          setMCurrency(p.currency);
                          setMSyncCountryRules(true);
                        }}
                        placeholder="Select country..."
                        options={ALL_COUNTRIES.map((c) => {
                          const cp = getCountryPreset(c.code);
                          return {
                            value: c.code,
                            label: `${c.nameEn} (${cp.currency} · ${cp.taxSystemName})`,
                            keywords: `${c.code} ${c.nameEn} ${c.nameAr} ${cp.currency} ${cp.taxSystemName}`,
                          };
                        })}
                        className="rounded-xs py-2 text-xs"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        Currency
                      </label>
                      <select
                        value={mCurrency}
                        onChange={(e) => setMCurrency(e.target.value)}
                        className="w-full rounded-xs border border-slate-300 bg-white px-3 py-2 text-xs"
                      >
                        {CURRENCIES.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        {getCountryPreset(mCountryCode).taxIdLabel}
                      </label>
                      <input
                        type="text"
                        value={mVat}
                        onChange={(e) => setMVat(e.target.value)}
                        className="w-full rounded-xs border border-slate-300 px-3 py-2 font-mono text-xs"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        {getCountryPreset(mCountryCode).crNumberLabel}
                      </label>
                      <input
                        type="text"
                        value={mCr}
                        onChange={(e) => setMCr(e.target.value)}
                        className="w-full rounded-xs border border-slate-300 px-3 py-2 font-mono text-xs"
                      />
                    </div>
                    <div className="sm:col-span-3">
                      <label className="inline-flex cursor-pointer items-center gap-2 rounded-xs border border-blue-200 bg-blue-50/70 px-3 py-2 text-xs font-medium text-blue-900">
                        <input
                          type="checkbox"
                          checked={mSyncCountryRules}
                          onChange={(e) => setMSyncCountryRules(e.target.checked)}
                          className="h-3.5 w-3.5 accent-[#2b58c8]"
                        />
                        <span>
                          Apply <strong>{getCountryPreset(mCountryCode).name}</strong>{" "}
                          country rules on save (replaces Tax Slabs with{" "}
                          {getCountryPreset(mCountryCode).taxSystemName}, sets{" "}
                          {getCountryPreset(mCountryCode).paymentMethods
                            .map((p) => p.name)
                            .join("/")}
                          , Timezone &amp; Bank Country default)
                        </span>
                      </label>
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        Contact Person
                      </label>
                      <input
                        type="text"
                        value={mSub.contactPerson || ""}
                        onChange={(e) =>
                          setMSub({ ...mSub, contactPerson: e.target.value })
                        }
                        className="w-full rounded-xs border border-slate-300 px-3 py-2 text-xs"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        Contact Email
                      </label>
                      <input
                        type="email"
                        value={mSub.contactEmail || ""}
                        onChange={(e) =>
                          setMSub({ ...mSub, contactEmail: e.target.value })
                        }
                        className="w-full rounded-xs border border-slate-300 px-3 py-2 text-xs"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        Contact Phone
                      </label>
                      <input
                        type="text"
                        value={mSub.contactPhone || ""}
                        onChange={(e) =>
                          setMSub({ ...mSub, contactPhone: e.target.value })
                        }
                        className="w-full rounded-xs border border-slate-300 px-3 py-2 text-xs"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3 rounded-xs border border-slate-200 bg-slate-50 p-4 sm:grid-cols-4">
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        Plan Tier
                      </label>
                      <select
                        value={mSub.planCode}
                        onChange={(e) => {
                          const code = e.target.value as SubscriptionPlanConfig["planCode"];
                          const p = presets.find((item) => item.code === code);
                          setMSub({
                            ...mSub,
                            planCode: code,
                            planName: p?.name ?? mSub.planName,
                            planNameAr: p?.nameAr ?? mSub.planNameAr,
                            baseUsers: p?.baseUsers ?? mSub.baseUsers,
                            baseBranches: p?.baseBranches ?? mSub.baseBranches,
                            basePrice: p?.monthlyPrice ?? mSub.basePrice,
                          });
                        }}
                        className="w-full rounded-xs border border-slate-300 bg-white px-3 py-2 text-xs"
                      >
                        {presets.map((p) => (
                          <option key={p.code} value={p.code}>
                            {p.name}
                          </option>
                        ))}
                        <option value="CUSTOM">Custom Plan</option>
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        License Status
                      </label>
                      <select
                        value={mSub.status}
                        onChange={(e) =>
                          setMSub({
                            ...mSub,
                            status: e.target.value as SubscriptionPlanConfig["status"],
                          })
                        }
                        className="w-full rounded-xs border border-slate-300 bg-white px-3 py-2 text-xs"
                      >
                        <option value="ACTIVE">ACTIVE</option>
                        <option value="TRIAL">TRIAL</option>
                        <option value="SUSPENDED">SUSPENDED</option>
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        Expiry Date
                      </label>
                      <input
                        type="date"
                        value={mSub.expiresAt}
                        onChange={(e) =>
                          setMSub({ ...mSub, expiresAt: e.target.value })
                        }
                        className="w-full rounded-xs border border-slate-300 bg-white px-3 py-2 text-xs"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        Base Price ({mCurrency})
                      </label>
                      <AmountInput
                        value={mSub.basePrice}
                        onChange={(e) =>
                          setMSub({
                            ...mSub,
                            basePrice: Math.max(0, Number(e.target.value) || 0),
                          })
                        }
                        className="w-full rounded-xs border border-slate-300 bg-white px-3 py-2 text-end text-xs"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        Base Users
                      </label>
                      <input
                        type="number"
                        min={1}
                        value={mSub.baseUsers}
                        onChange={(e) =>
                          setMSub({
                            ...mSub,
                            baseUsers: Math.max(1, Number(e.target.value) || 1),
                          })
                        }
                        className="w-full rounded-xs border border-slate-300 bg-white px-3 py-2 text-xs"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        Extra Users
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={mSub.additionalUsers}
                        onChange={(e) =>
                          setMSub({
                            ...mSub,
                            additionalUsers: Math.max(0, Number(e.target.value) || 0),
                          })
                        }
                        className="w-full rounded-xs border border-slate-300 bg-white px-3 py-2 text-xs"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        Base Branches
                      </label>
                      <input
                        type="number"
                        min={1}
                        value={mSub.baseBranches}
                        onChange={(e) =>
                          setMSub({
                            ...mSub,
                            baseBranches: Math.max(1, Number(e.target.value) || 1),
                          })
                        }
                        className="w-full rounded-xs border border-slate-300 bg-white px-3 py-2 text-xs"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        Extra Branches
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={mSub.additionalBranches}
                        onChange={(e) =>
                          setMSub({
                            ...mSub,
                            additionalBranches: Math.max(0, Number(e.target.value) || 0),
                          })
                        }
                        className="w-full rounded-xs border border-slate-300 bg-white px-3 py-2 text-xs"
                      />
                    </div>
                  </div>
                </div>
              )}

              {manageTab === "MODULES" && (
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {modulesRegistry
                    .filter((m) => m.implemented)
                    .map((m) => {
                      const checked = mModules.includes(m.id);
                      return (
                        <label
                          key={m.id}
                          className={`flex cursor-pointer items-center justify-between gap-2 rounded-xs border p-3 text-xs ${
                            checked
                              ? "border-emerald-300 bg-emerald-50/60"
                              : "border-slate-200 bg-slate-50/60"
                          }`}
                        >
                          <div className="flex items-center gap-2.5">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={(e) => {
                                if (e.target.checked) {
                                  setMModules((prev) =>
                                    Array.from(new Set([...prev, m.id]))
                                  );
                                } else {
                                  setMModules((prev) =>
                                    prev.filter((id) => id !== m.id)
                                  );
                                }
                              }}
                              className="h-4 w-4 rounded text-emerald-600"
                            />
                            <div>
                              <p className="font-bold text-slate-900">{m.nameEn}</p>
                              <p className="text-[11px] text-slate-500">
                                {m.descriptionEn}
                              </p>
                            </div>
                          </div>
                          {m.optionalToggle && (
                            <span className="shrink-0 rounded bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                              PREMIUM ADD-ON
                            </span>
                          )}
                        </label>
                      );
                    })}
                </div>
              )}

              {manageTab === "USERS" && (
                <div className="space-y-3">
                  {/* Direct Company Login URL */}
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xs border border-emerald-200 bg-emerald-50/70 px-3 py-2 text-xs">
                    <div className="min-w-0 flex-1">
                      <span className="font-bold text-emerald-900">
                        Direct Login URL (Share with client):
                      </span>
                      <div className="mt-0.5 truncate font-mono text-[11px] text-emerald-800">
                        {getCompanyLoginUrl(managingCompany.slug)}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        void copyCompanyLoginUrl(
                          managingCompany.slug,
                          managingCompany.name
                        )
                      }
                      className="inline-flex items-center gap-1 rounded bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-emerald-700"
                    >
                      <Copy className="h-3 w-3" />
                      <span>Copy Link</span>
                    </button>
                  </div>

                  {/* Quick Add User */}
                  <div className="rounded-xs border border-slate-200 bg-slate-50/70 p-3 space-y-2">
                    <p className="text-[11px] font-bold uppercase text-slate-700">
                      Add Login User to {managingCompany.name}
                    </p>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-4">
                      <input
                        type="text"
                        value={newUserFullName}
                        onChange={(e) => setNewUserFullName(e.target.value)}
                        placeholder="Full Name (optional)"
                        className="rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                      />
                      <input
                        type="text"
                        value={newUserUsername}
                        onChange={(e) => setNewUserUsername(e.target.value)}
                        placeholder="Username * (e.g. admin)"
                        className="rounded border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs"
                      />
                      <input
                        type="text"
                        value={newUserPassword}
                        onChange={(e) => setNewUserPassword(e.target.value)}
                        placeholder="Password * (min 6)"
                        className="rounded border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs"
                      />
                      <button
                        type="button"
                        disabled={
                          saving ||
                          newUserUsername.trim().length < 3 ||
                          newUserPassword.length < 6
                        }
                        onClick={() =>
                          void handleAddCompanyUser(managingCompany.id)
                        }
                        className="rounded bg-[#2b58c8] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#2349a8] disabled:opacity-50"
                      >
                        + Create User
                      </button>
                    </div>
                  </div>

                  {managingCompany.users.length === 0 ? (
                    <p className="rounded border border-slate-200 p-4 text-center text-xs text-slate-500">
                      No users in this workspace yet.
                    </p>
                  ) : (
                    managingCompany.users.map((u) => (
                      <div
                        key={u.id}
                        className="flex flex-wrap items-center justify-between gap-3 rounded-xs border border-slate-200 p-3 text-xs"
                      >
                        <div>
                          <div className="flex items-center gap-2">
                            <Users className="h-3.5 w-3.5 text-slate-400" />
                            <span className="font-bold text-slate-900">
                              {u.fullName}
                            </span>
                            <span className="font-mono text-slate-500">
                              @{u.username}
                            </span>
                            {u.isSuperAdmin && (
                              <span className="rounded bg-blue-100 px-1.5 py-0.5 text-[10px] font-bold text-blue-800">
                                Company Admin
                              </span>
                            )}
                          </div>
                          <p className="mt-0.5 text-[11px] text-slate-500">
                            {u.roleName || "—"} {u.email ? `· ${u.email}` : ""}
                          </p>
                        </div>

                        <div className="flex items-center gap-2">
                          {resetUserId === u.id ? (
                            <div className="flex items-center gap-1.5">
                              <input
                                type="text"
                                minLength={6}
                                value={resetPassword}
                                onChange={(e) => setResetPassword(e.target.value)}
                                placeholder="New password (min 6)"
                                className="rounded border border-slate-300 px-2 py-1 text-xs"
                              />
                              <button
                                type="button"
                                disabled={saving || resetPassword.length < 6}
                                onClick={() =>
                                  void handleUserAction(managingCompany.id, u.id, {
                                    newPassword: resetPassword,
                                  })
                                }
                                className="rounded bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white disabled:opacity-50"
                              >
                                Set
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setResetUserId("");
                                  setResetPassword("");
                                }}
                                className="rounded border border-slate-200 px-2 py-1 text-[11px]"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                setResetUserId(u.id);
                                setResetPassword("");
                              }}
                              className="rounded border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                            >
                              Reset Password
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() =>
                              void handleUserAction(managingCompany.id, u.id, {
                                userIsActive: !u.isActive,
                              })
                            }
                            className={`rounded px-2.5 py-1 text-[11px] font-semibold ${
                              u.isActive
                                ? "bg-emerald-100 text-emerald-800 hover:bg-emerald-200"
                                : "bg-rose-100 text-rose-800 hover:bg-rose-200"
                            }`}
                          >
                            {u.isActive ? "Active" : "Suspended"}
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}

              {manageTab === "BRANCHES" && (
                <div className="space-y-2">
                  {managingCompany.branches.length === 0 ? (
                    <p className="rounded border border-slate-200 p-4 text-center text-xs text-slate-500">
                      No branches created yet (Primary company branch active).
                    </p>
                  ) : (
                    managingCompany.branches.map((b) => (
                      <div
                        key={b.id}
                        className="flex items-center justify-between rounded-xs border border-slate-200 p-3 text-xs"
                      >
                        <div>
                          <span className="font-mono font-bold text-slate-800">
                            {b.branchCode}
                          </span>{" "}
                          — <span className="font-semibold">{b.branchName}</span>
                          {b.city ? ` (${b.city})` : ""}
                        </div>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                            b.isActive
                              ? "bg-emerald-100 text-emerald-800"
                              : "bg-slate-100 text-slate-600"
                          }`}
                        >
                          {b.isActive ? "Active" : "Inactive"}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              )}

              {manageTab === "REQUESTS" && (
                <div className="space-y-2">
                  {managingCompany.upgradeRequests.length === 0 ? (
                    <p className="rounded border border-slate-200 p-4 text-center text-xs text-slate-500">
                      No upgrade requests submitted by this company yet.
                    </p>
                  ) : (
                    managingCompany.upgradeRequests.map((req) => (
                      <div
                        key={req.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-xs border border-slate-200 p-3 text-xs"
                      >
                        <div>
                          <p className="font-bold text-slate-900">
                            {req.requestedPlan} (+{req.requestedUsers} Users, +
                            {req.requestedBranches} Branches)
                          </p>
                          <p className="text-[11px] text-slate-500">
                            By {req.requestedBy} · {req.requestedAt.slice(0, 10)}
                            {req.notes ? ` · ${req.notes}` : ""}
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                              req.status === "APPROVED"
                                ? "bg-emerald-100 text-emerald-800"
                                : req.status === "DISMISSED"
                                  ? "bg-slate-100 text-slate-600"
                                  : "bg-amber-100 text-amber-800"
                            }`}
                          >
                            {req.status}
                          </span>
                          {req.status === "PENDING" && (
                            <>
                              <button
                                type="button"
                                onClick={() =>
                                  void handleResolveRequest(
                                    managingCompany.id,
                                    req.id,
                                    "APPROVED"
                                  )
                                }
                                className="rounded bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-emerald-700"
                              >
                                Mark Approved
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  void handleResolveRequest(
                                    managingCompany.id,
                                    req.id,
                                    "DISMISSED"
                                  )
                                }
                                className="rounded border border-slate-200 px-2.5 py-1 text-[11px] text-slate-600 hover:bg-slate-50"
                              >
                                Dismiss
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}

              <div className="flex justify-end gap-2 border-t border-slate-200 pt-4">
                <button
                  type="button"
                  onClick={() => setManagingCompany(null)}
                  className="rounded-xs border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700"
                >
                  Close
                </button>
                {(manageTab === "LICENSE" || manageTab === "MODULES") && (
                  <button
                    type="submit"
                    disabled={saving}
                    className="inline-flex items-center gap-1.5 rounded-xs bg-[#2b58c8] px-5 py-2 text-xs font-semibold text-white hover:bg-[#2349a8] disabled:opacity-60"
                  >
                    {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                    <ShieldCheck className="h-3.5 w-3.5" />
                    <span>Save Changes</span>
                  </button>
                )}
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
