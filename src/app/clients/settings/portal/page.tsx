"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Save,
  X,
  Check,
  CheckCircle2,
  Loader2,
} from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";

interface ClientPortalPermissions {
  disableOnlineAccess: boolean;
  enableRegistration: boolean;
  viewProfile: boolean;
  editProfile: boolean;
  viewSharedNotes: boolean;
  viewPayInvoices: boolean;
  viewApproveEstimates: boolean;
  viewWorkOrders: boolean;
  viewAppointments: boolean;
  viewRefundReceipts: boolean;
  viewCreditNotes: boolean;
}

const DEFAULT_SETTINGS: ClientPortalPermissions = {
  disableOnlineAccess: false,
  enableRegistration: false,
  viewProfile: true,
  editProfile: true,
  viewSharedNotes: true,
  viewPayInvoices: true,
  viewApproveEstimates: true,
  viewWorkOrders: false,
  viewAppointments: false,
  viewRefundReceipts: false,
  viewCreditNotes: false,
};

export default function ClientPortalSettingsPage() {
  const { t, locale } = useLanguage();
  const isAr = locale === "ar";

  const [saved, setSaved] = useState<ClientPortalPermissions>(DEFAULT_SETTINGS);
  const [form, setForm] = useState<ClientPortalPermissions>(DEFAULT_SETTINGS);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadSettings = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/client-settings/portal", {
        cache: "no-store",
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to load client portal settings.");
        return;
      }
      const next: ClientPortalPermissions = {
        ...DEFAULT_SETTINGS,
        ...(data.settings ?? {}),
      };
      setSaved(next);
      setForm(next);
    } catch {
      setError("Network error while loading client portal settings.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSettings();
  }, [loadSettings]);

  const isDirty = useMemo(
    () => JSON.stringify(saved) !== JSON.stringify(form),
    [saved, form]
  );

  const toggle = (key: keyof ClientPortalPermissions) => {
    setForm((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleSave = async () => {
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/client-settings/portal", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to save client portal settings.");
        return;
      }
      const next: ClientPortalPermissions = {
        ...DEFAULT_SETTINGS,
        ...(data.settings ?? {}),
      };
      setSaved(next);
      setForm(next);
      setNotice(
        isAr
          ? "تم حفظ إعدادات بوابة العميل بنجاح."
          : "Client portal settings saved."
      );
      setTimeout(() => setNotice(null), 3000);
    } catch {
      setError("Network error while saving client portal settings.");
    } finally {
      setSaving(false);
    }
  };

  const rightPermissions: Array<{
    key: keyof ClientPortalPermissions;
    label: string;
  }> = [
    {
      key: "enableRegistration",
      label: isAr ? "تفعيل تسجيل العملاء" : "Enable Client Registration",
    },
    {
      key: "viewProfile",
      label: isAr ? "عرض ملفه الشخصي" : "View his profile",
    },
    {
      key: "editProfile",
      label: isAr ? "تعديل ملفه الشخصي" : "Edit his profile",
    },
    {
      key: "viewSharedNotes",
      label: isAr
        ? "عرض الملاحظات / المرفقات المشتركة"
        : "View Shared Notes / Attachments",
    },
    {
      key: "viewPayInvoices",
      label: isAr ? "عرض ودفع الفواتير" : "View & Pay Invoices",
    },
    {
      key: "viewApproveEstimates",
      label: isAr ? "عرض والموافقة على عروض الأسعار" : "View & Approve Estimates",
    },
    {
      key: "viewWorkOrders",
      label: isAr ? "عرض أوامر العمل" : "View Work Orders",
    },
    {
      key: "viewAppointments",
      label: isAr ? "عرض المواعيد" : "View Appointments",
    },
    {
      key: "viewRefundReceipts",
      label: isAr ? "عرض إيصالات الاسترداد" : "View Refund Receipts",
    },
    {
      key: "viewCreditNotes",
      label: isAr ? "عرض الإشعارات الدائنة" : "View Credit Notes",
    },
  ];

  const renderPermissionRow = (
    key: keyof ClientPortalPermissions,
    label: string
  ) => {
    const checked = form[key];
    return (
      <label
        key={key}
        className="flex cursor-pointer items-center gap-3.5 rounded-xs bg-[#e9edf2] px-4 py-3 transition hover:bg-[#dfe5ed]"
      >
        <input
          type="checkbox"
          checked={checked}
          onChange={() => toggle(key)}
          className="sr-only"
        />
        <span
          className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-xs border transition ${
            checked
              ? "border-[#5caee3] bg-[#6bb8e8] text-white"
              : "border-slate-300 bg-white text-transparent"
          }`}
        >
          <Check className="h-4 w-4" strokeWidth={3} />
        </span>
        <span className="text-sm font-medium text-slate-800">{label}</span>
      </label>
    );
  };

  return (
    <div className="-m-4 flex min-h-[calc(100vh-4rem)] flex-col bg-[#eef2f6] sm:-m-6">
      {/* Top Action Bar matching screenshot */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-white px-5 py-3 shadow-2xs">
        <div className="flex flex-wrap items-center gap-3">
          <Link
            href="/clients/settings"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <ArrowLeft className="h-3.5 w-3.5 rtl:rotate-180" />
            <span>
              {isAr ? "العودة لإعدادات العملاء" : "Back to Client Settings"}
            </span>
          </Link>
          <h1 className="text-lg font-bold text-slate-900">
            {isAr ? "إعدادات نظام العميل" : "Client System Settings"}
          </h1>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            disabled={!isDirty || saving}
            onClick={() => {
              setForm(saved);
              setError(null);
            }}
            className="inline-flex items-center gap-1.5 rounded-xs bg-[#e9edf3] px-4 py-2 text-sm font-semibold text-slate-800 transition hover:bg-slate-200 disabled:opacity-50"
          >
            <X className="h-4 w-4" />
            <span>{t.common.cancel}</span>
          </button>
          <button
            type="button"
            disabled={saving || loading}
            onClick={handleSave}
            className="inline-flex items-center gap-2 rounded-xs bg-[#5cb071] px-5 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-[#4ea063] disabled:opacity-60"
          >
            {saving ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Save className="h-4 w-4" />
            )}
            <span>{saving ? t.common.saving : t.common.save}</span>
          </button>
        </div>
      </div>

      {/* Content Grid matching screenshot */}
      <div className="flex-1 p-5 sm:p-6">
        <div className="mx-auto max-w-6xl space-y-4">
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

          {loading ? (
            <div className="flex items-center justify-center gap-2 rounded-sm border border-slate-200 bg-white p-12 text-sm text-slate-500">
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>{t.common.loading}</span>
            </div>
          ) : (
            <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-2">
              {/* Left Card: Client Permissions (Disable Client Online Access) */}
              <div className="overflow-hidden rounded-sm border border-slate-200 bg-white shadow-xs">
                <div className="border-b border-slate-100 px-6 py-4">
                  <h2 className="text-base font-bold text-slate-900">
                    {isAr ? "صلاحيات العميل" : "Client Permissions"}
                  </h2>
                </div>
                <div className="p-6">
                  {renderPermissionRow(
                    "disableOnlineAccess",
                    isAr
                      ? "تعطيل وصول العميل عبر الإنترنت"
                      : "Disable Client Online Access"
                  )}
                </div>
              </div>

              {/* Right Card: Client Permissions (10 checkboxes) */}
              <div
                className={`overflow-hidden rounded-sm border border-slate-200 bg-white shadow-xs transition ${
                  form.disableOnlineAccess ? "opacity-55" : "opacity-100"
                }`}
              >
                <div className="border-b border-slate-100 px-6 py-4">
                  <h2 className="text-base font-bold text-slate-900">
                    {isAr ? "صلاحيات العميل" : "Client Permissions"}
                  </h2>
                </div>
                <div className="space-y-4 p-6">
                  {rightPermissions.map((item) =>
                    renderPermissionRow(item.key, item.label)
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
