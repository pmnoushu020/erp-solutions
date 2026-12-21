"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Save,
  Loader2,
  CheckCircle2,
  ReceiptText,
  Truck,
  Package,
  Briefcase,
  FileDiff,
  Calendar,
  type LucideIcon,
} from "lucide-react";
import type {
  AccountRoutingRule,
  AccountRoutingType,
  RoutingSectionKey,
} from "@/lib/accounting";

export interface ChartAccountOption {
  id: string;
  code: string;
  name: string;
  nameAr: string | null;
  accountType: string;
}

const SECTIONS: Array<{
  key: RoutingSectionKey;
  title: string;
  titleAr: string;
  icon: LucideIcon;
}> = [
  { key: "SALES", title: "Sales", titleAr: "المبيعات", icon: ReceiptText },
  { key: "PURCHASES", title: "Purchases", titleAr: "المشتريات", icon: Truck },
  { key: "INVENTORY", title: "Inventory", titleAr: "المخزون", icon: Package },
  { key: "TREASURY", title: "Treasury", titleAr: "الخزينة", icon: Briefcase },
  { key: "REQUISITIONS", title: "Requisitions", titleAr: "أذون المخزون", icon: FileDiff },
  { key: "FISCAL_YEAR", title: "Fiscal Year", titleAr: "السنة المالية", icon: Calendar },
];

const ROUTING_TYPE_OPTIONS: Array<{
  value: AccountRoutingType;
  label: string;
  labelAr: string;
}> = [
  { value: "AUTOMATIC", label: "Automatic Account Routing", labelAr: "توجيه تلقائي للحساب" },
  { value: "MANUAL", label: "Manual Account Routing", labelAr: "توجيه يدوي للحساب" },
  { value: "CANCEL", label: "Cancel Account Routing", labelAr: "إلغاء توجيه الحساب" },
  { value: "WITHOUT", label: "Without Routing", labelAr: "بدون توجيه" },
];

export function AccountsRoutingView({
  initialRules,
  accounts,
  isAr,
  saving,
  notice,
  error,
  onSave,
}: {
  initialRules: AccountRoutingRule[];
  accounts: ChartAccountOption[];
  isAr: boolean;
  saving: boolean;
  notice: string | null;
  error: string | null;
  onSave: (next: AccountRoutingRule[]) => Promise<void>;
}) {
  const [activeSection, setActiveSection] = useState<RoutingSectionKey>("SALES");
  const [savedRules, setSavedRules] = useState<AccountRoutingRule[]>(initialRules);
  const [rules, setRules] = useState<AccountRoutingRule[]>(initialRules);

  const isDirty = useMemo(
    () => JSON.stringify(savedRules) !== JSON.stringify(rules),
    [savedRules, rules]
  );

  const activeMeta = SECTIONS.find((s) => s.key === activeSection)!;
  const visibleRows = rules.filter((r) => r.section === activeSection);

  const updateRow = (
    key: string,
    patch: Partial<Pick<AccountRoutingRule, "routingType" | "accountId">>
  ) => {
    setRules((prev) =>
      prev.map((row) => (row.key === key ? { ...row, ...patch } : row))
    );
  };

  const handleSaveClick = async () => {
    await onSave(rules);
    setSavedRules(rules);
  };

  return (
    <div className="-m-4 flex min-h-[calc(100vh-4rem)] flex-col bg-[#eef2f6] sm:-m-6">
      {/* Top Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-white px-5 py-3 shadow-2xs">
        <div className="flex flex-wrap items-center gap-3">
          <Link
            href="/accounting/settings"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <ArrowLeft className="h-3.5 w-3.5 rtl:rotate-180" />
            <span>
              {isAr ? "العودة إلى إعدادات المحاسبة" : "Back to Accounting Settings"}
            </span>
          </Link>
          <h1 className="text-lg font-bold text-slate-900">
            {isAr ? "توجيه الحسابات" : "Accounts Routing"}
          </h1>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            disabled={!isDirty || saving}
            onClick={() => setRules(savedRules)}
            className="px-4 py-2 text-sm font-semibold text-slate-700 transition hover:text-slate-900 disabled:opacity-40"
          >
            {isAr ? "تجاهل" : "Discard"}
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSaveClick()}
            className="inline-flex items-center gap-2 rounded-xs bg-[#5cb071] px-5 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-[#4ea063] disabled:opacity-60"
          >
            {saving ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Save className="h-4 w-4" />
            )}
            <span>
              {saving
                ? isAr
                  ? "جاري الحفظ..."
                  : "Saving..."
                : isAr
                  ? "حفظ"
                  : "Save"}
            </span>
          </button>
        </div>
      </div>

      {/* Main Two-Column Body */}
      <div className="flex flex-1 flex-col lg:flex-row">
        {/* Left Navigation Sidebar */}
        <aside className="w-full shrink-0 border-b border-slate-200 bg-white lg:w-60 lg:border-b-0 lg:border-e">
          {SECTIONS.map((sec) => {
            const Icon = sec.icon;
            const active = activeSection === sec.key;
            return (
              <button
                key={sec.key}
                type="button"
                onClick={() => setActiveSection(sec.key)}
                className={`flex w-full items-center gap-3 border-b border-slate-100 px-5 py-4 text-start transition ${
                  active
                    ? "border-e-4 border-e-[#2b58c8] bg-slate-50/80 text-[#2b58c8]"
                    : "text-slate-700 hover:bg-slate-50/50"
                }`}
              >
                <Icon
                  className={`h-4.5 w-4.5 shrink-0 ${
                    active ? "text-[#2b58c8]" : "text-slate-500"
                  }`}
                />
                <span className="text-sm font-bold">
                  {isAr ? sec.titleAr : sec.title}
                </span>
              </button>
            );
          })}
        </aside>

        {/* Right Content Area */}
        <div className="flex-1 p-5 sm:p-8">
          <div className="mx-auto max-w-4xl space-y-4">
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

            <div className="rounded-sm border border-slate-200 bg-white p-6 shadow-xs sm:p-10">
              <div className="mb-6 flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-2xl font-bold tracking-tight text-slate-900">
                  {isAr ? activeMeta.titleAr : activeMeta.title}
                </h2>
                <Link
                  href="/accounting/chart-of-accounts"
                  className="text-xs font-semibold text-blue-600 hover:underline"
                >
                  {isAr ? "إدارة دليل الحسابات ←" : "Manage Chart of Accounts →"}
                </Link>
              </div>

              <div className="divide-y divide-slate-100">
                {visibleRows.map((row) => {
                  const showMainAccount =
                    row.routingType === "AUTOMATIC" ||
                    row.routingType === "MANUAL";
                  return (
                    <div
                      key={row.key}
                      className={`grid grid-cols-1 gap-4 py-5 first:pt-2 last:pb-2 ${
                        showMainAccount ? "md:grid-cols-2" : ""
                      }`}
                    >
                      <div>
                        <label className="mb-1.5 block text-xs font-bold text-slate-800">
                          {isAr ? row.routingLabelAr : row.routingLabel}
                        </label>
                        <select
                          value={row.routingType}
                          onChange={(e) =>
                            updateRow(row.key, {
                              routingType: e.target.value as AccountRoutingType,
                            })
                          }
                          className="w-full rounded-xs border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-800 focus:border-blue-500 focus:outline-none"
                        >
                          {ROUTING_TYPE_OPTIONS.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              {isAr ? opt.labelAr : opt.label}
                            </option>
                          ))}
                        </select>
                      </div>

                      {showMainAccount && (
                        <div>
                          <label className="mb-1.5 block text-xs font-bold text-slate-800">
                            {isAr ? row.accountLabelAr : row.accountLabel}
                          </label>
                          <select
                            value={row.accountId}
                            onChange={(e) =>
                              updateRow(row.key, { accountId: e.target.value })
                            }
                            className="w-full rounded-xs border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-800 focus:border-blue-500 focus:outline-none"
                          >
                            <option value="">
                              {isAr ? "اختر الحساب..." : "Select account..."}
                            </option>
                            {accounts.map((acc) => (
                              <option key={acc.id} value={acc.id}>
                                {acc.code} -{" "}
                                {isAr && acc.nameAr ? acc.nameAr : acc.name}
                              </option>
                            ))}
                          </select>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
