"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  Plus,
  Pencil,
  Trash2,
  X,
  Loader2,
  Lock,
  Unlock,
} from "lucide-react";
import { useWorkspace } from "@/components/WorkspaceProvider";
import type {
  ClosedPeriodType,
  FinancialPeriodDuration,
  FinancialPeriodItem,
  PhysicalLocationItem,
  StorageItem,
} from "@/lib/accounting";

const DURATION_OPTIONS: Array<{
  value: FinancialPeriodDuration;
  months: number | null;
  label: string;
  labelAr: string;
}> = [
    { value: "1_YEAR", months: 12, label: "1 Year", labelAr: "سنة واحدة" },
    { value: "6_MONTHS", months: 6, label: "6 Months", labelAr: "6 أشهر" },
    { value: "3_MONTHS", months: 3, label: "3 Months", labelAr: "3 أشهر" },
    { value: "1_MONTH", months: 1, label: "1 Month", labelAr: "شهر واحد" },
    { value: "CUSTOM", months: null, label: "Custom", labelAr: "مخصص" },
  ];

function computeEndDateForDuration(
  startDate: string,
  duration: FinancialPeriodDuration
): string | null {
  const opt = DURATION_OPTIONS.find((o) => o.value === duration);
  if (!opt || opt.months === null) return null;
  const parts = startDate.split("-").map(Number);
  if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) return null;
  const [y, m, d] = parts;
  const targetMonthZero = m - 1 + opt.months;
  const maxDay = new Date(Date.UTC(y, targetMonthZero + 1, 0)).getUTCDate();
  const clampedDay = Math.min(d, maxDay);
  const end = new Date(Date.UTC(y, targetMonthZero, clampedDay - 1));
  return end.toISOString().slice(0, 10);
}

function durationLabel(
  duration: FinancialPeriodDuration | undefined,
  isAr: boolean
): string {
  const found = DURATION_OPTIONS.find((o) => o.value === (duration ?? "1_YEAR"));
  if (!found) return isAr ? "مخصص" : "Custom";
  return isAr ? found.labelAr : found.label;
}

export interface ChartAccountOption {
  id: string;
  code: string;
  name: string;
  nameAr: string | null;
  accountType: string;
}

export interface CostCenterOption {
  id: string;
  code: string;
  name: string;
  nameAr: string | null;
}

function makeId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
}

export function FinancialPeriodsManager({
  items,
  isAr,
  saving,
  onSaveAll,
}: {
  items: FinancialPeriodItem[];
  isAr: boolean;
  saving: boolean;
  onSaveAll: (next: FinancialPeriodItem[]) => Promise<void>;
}) {
  const { arabicEnabled } = useWorkspace();
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [nameAr, setNameAr] = useState("");
  const [durationType, setDurationType] = useState<FinancialPeriodDuration>("1_YEAR");
  const [startDate, setStartDate] = useState("2026-01-01");
  const [endDate, setEndDate] = useState("2026-12-31");
  const [isCurrent, setIsCurrent] = useState(false);

  const openAdd = () => {
    setEditingId(null);
    setName("");
    setNameAr("");
    setDurationType("1_YEAR");
    setStartDate("2027-01-01");
    setEndDate(computeEndDateForDuration("2027-01-01", "1_YEAR") ?? "2027-12-31");
    setIsCurrent(false);
    setShowModal(true);
  };

  const openEdit = (p: FinancialPeriodItem) => {
    setEditingId(p.id);
    setName(p.name);
    setNameAr(p.nameAr || "");
    setDurationType(p.durationType ?? "CUSTOM");
    setStartDate(p.startDate.slice(0, 10));
    setEndDate(p.endDate.slice(0, 10));
    setIsCurrent(p.isCurrent);
    setShowModal(true);
  };

  const handleDurationChange = (nextDuration: FinancialPeriodDuration) => {
    setDurationType(nextDuration);
    const computed = computeEndDateForDuration(startDate, nextDuration);
    if (computed) setEndDate(computed);
  };

  const handleStartDateChange = (nextStart: string) => {
    setStartDate(nextStart);
    const computed = computeEndDateForDuration(nextStart, durationType);
    if (computed) setEndDate(computed);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const existing = editingId ? items.find((x) => x.id === editingId) : null;
    const record: FinancialPeriodItem = {
      id: editingId ?? makeId("fp"),
      name: name.trim(),
      nameAr: nameAr.trim(),
      durationType,
      startDate,
      endDate,
      status: existing?.status ?? "OPEN",
      isCurrent,
      lockedAt: existing?.lockedAt ?? null,
      lockReason: existing?.lockReason ?? "",
      preventNewTransactions: existing?.preventNewTransactions ?? true,
      preventEdits: existing?.preventEdits ?? true,
    };

    const next = (
      editingId
        ? items.map((x) => (x.id === editingId ? record : x))
        : [record, ...items]
    ).map((x) =>
      isCurrent && x.id !== record.id ? { ...x, isCurrent: false } : x
    );

    await onSaveAll(next);
    setShowModal(false);
  };

  const handleDelete = async (id: string) => {
    if (
      !window.confirm(
        isAr ? "هل تريد حذف هذه الفترة المالية؟" : "Delete this financial period?"
      )
    ) {
      return;
    }
    await onSaveAll(items.filter((x) => x.id !== id));
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/accounting/settings/closed-periods"
          className="text-xs font-semibold text-blue-600 hover:underline"
        >
          {isAr
            ? "الانتقال إلى الفترات المغلقة ←"
            : "Manage locks in Closed Periods →"}
        </Link>
        <button
          type="button"
          onClick={openAdd}
          className="inline-flex items-center gap-1.5 rounded-xs bg-[#5cb071] px-4 py-2 text-sm font-semibold text-white hover:bg-[#4ea063]"
        >
          <Plus className="h-4 w-4" strokeWidth={2.5} />
          <span>{isAr ? "إضافة فترة مالية" : "Add Financial Period"}</span>
        </button>
      </div>

      <div className="overflow-x-auto rounded-xs border border-slate-200 bg-white shadow-2xs">
        <table className="w-full min-w-[660px] border-collapse text-sm">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-600">
              <th className="px-4 py-3 text-start">{isAr ? "الفترة" : "Period Name"}</th>
              <th className="px-4 py-3 text-start">{isAr ? "المدة" : "Duration"}</th>
              <th className="px-4 py-3 text-start">{isAr ? "تاريخ البداية" : "Start Date"}</th>
              <th className="px-4 py-3 text-start">{isAr ? "تاريخ النهاية" : "End Date"}</th>
              <th className="px-4 py-3 text-center">{isAr ? "الحالة" : "Status"}</th>
              <th className="px-4 py-3 text-end">{isAr ? "إجراءات" : "Actions"}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {items.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-10 text-center text-sm text-slate-500">
                  {isAr ? "لا توجد فترات مالية." : "No financial periods defined yet."}
                </td>
              </tr>
            ) : (
              items.map((p) => (
                <tr key={p.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3">
                    <span className="font-semibold text-slate-900">
                      {isAr && p.nameAr ? p.nameAr : p.name}
                    </span>
                    {p.isCurrent && (
                      <span className="ms-2 rounded-full bg-sky-50 px-2 py-0.5 text-[10px] font-bold text-sky-700">
                        {isAr ? "الحالية" : "CURRENT"}
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-700">
                      {durationLabel(p.durationType, isAr)}
                    </span>
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-slate-700">
                    {p.startDate.slice(0, 10)}
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-slate-700">
                    {p.endDate.slice(0, 10)}
                  </td>
                  <td className="px-4 py-3 text-center">
                    <span
                      className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${p.status === "CLOSED"
                        ? "bg-rose-50 text-rose-700"
                        : "bg-emerald-50 text-emerald-700"
                        }`}
                    >
                      {p.status === "CLOSED"
                        ? isAr
                          ? "مغلقة"
                          : "Closed"
                        : isAr
                          ? "مفتوحة"
                          : "Open"}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => openEdit(p)}
                        className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-50"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDelete(p.id)}
                        className="rounded-lg border border-rose-200 bg-rose-50 p-1.5 text-rose-600 hover:bg-rose-100"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <form
            onSubmit={handleSubmit}
            className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-5 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-bold text-slate-900">
                {editingId
                  ? isAr
                    ? "تعديل الفترة المالية"
                    : "Edit Financial Period"
                  : isAr
                    ? "إضافة فترة مالية"
                    : "Add Financial Period"}
              </h3>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                {arabicEnabled ? (isAr ? "اسم الفترة (إنجليزي)" : "Period Name (EN)") : "Period Name"} *
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="FY 2027"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            {arabicEnabled && (
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  {isAr ? "اسم الفترة (عربي)" : "Period Name (AR)"}
                </label>
                <input
                  type="text"
                  dir="rtl"
                  value={nameAr}
                  onChange={(e) => setNameAr(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            )}
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700">
                {isAr ? "مدة الفترة" : "Period Duration"}
              </label>
              <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
                {DURATION_OPTIONS.map((opt) => {
                  const active = durationType === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => handleDurationChange(opt.value)}
                      className={`rounded-lg border px-2.5 py-2 text-xs font-semibold transition ${active
                        ? "border-emerald-600 bg-emerald-50 text-emerald-800"
                        : "border-slate-200 bg-white text-slate-700 hover:border-slate-300"
                        }`}
                    >
                      {isAr ? opt.labelAr : opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  {isAr ? "تاريخ البداية" : "Start Date"}
                </label>
                <input
                  type="date"
                  required
                  value={startDate}
                  onChange={(e) => handleStartDateChange(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  {isAr ? "تاريخ النهاية" : "End Date"}
                </label>
                <input
                  type="date"
                  required
                  value={endDate}
                  readOnly={durationType !== "CUSTOM"}
                  onChange={(e) => {
                    setDurationType("CUSTOM");
                    setEndDate(e.target.value);
                  }}
                  className={`w-full rounded-lg border border-slate-300 px-3 py-2 text-sm ${durationType !== "CUSTOM" ? "bg-slate-50 text-slate-600" : ""
                    }`}
                />
              </div>
            </div>
            <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-700">
              <input
                type="checkbox"
                checked={isCurrent}
                onChange={(e) => setIsCurrent(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-emerald-600"
              />
              <span>{isAr ? "تعيين كفترة مالية حالية" : "Set as current active period"}</span>
            </label>
            <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700"
              >
                {isAr ? "إلغاء" : "Cancel"}
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 rounded-lg bg-[#5cb071] px-5 py-2 text-sm font-semibold text-white hover:bg-[#4ea063] disabled:opacity-60"
              >
                {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>{isAr ? "حفظ" : "Save"}</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

const CLOSED_PERIOD_OPTIONS: Array<{
  value: ClosedPeriodType;
  label: string;
  labelAr: string;
}> = [
    { value: "LAST_MONTH", label: "Last Month", labelAr: "الشهر الماضي" },
    { value: "LAST_YEAR", label: "Last Year", labelAr: "السنة الماضية" },
    { value: "CUSTOM", label: "Custom", labelAr: "مخصص" },
  ];

function computeClosedPeriodPreset(
  preset: ClosedPeriodType,
  isAr: boolean
): { startDate: string; endDate: string; name: string; nameAr: string } | null {
  const now = new Date();
  const y = now.getFullYear();
  const m = now.getMonth();

  if (preset === "LAST_MONTH") {
    const start = new Date(Date.UTC(y, m - 1, 1));
    const end = new Date(Date.UTC(y, m, 0));
    const monthLabelEn = start.toLocaleString("en", { month: "long", year: "numeric", timeZone: "UTC" });
    const monthLabelAr = start.toLocaleString("ar", { month: "long", year: "numeric", timeZone: "UTC" });
    return {
      startDate: start.toISOString().slice(0, 10),
      endDate: end.toISOString().slice(0, 10),
      name: `Last Month (${monthLabelEn})`,
      nameAr: `الشهر الماضي (${monthLabelAr})`,
    };
  }

  if (preset === "LAST_YEAR") {
    const prevYear = y - 1;
    return {
      startDate: `${prevYear}-01-01`,
      endDate: `${prevYear}-12-31`,
      name: `Last Year (FY ${prevYear})`,
      nameAr: `السنة الماضية (${prevYear})`,
    };
  }

  return isAr
    ? { startDate: "", endDate: "", name: "", nameAr: "" }
    : { startDate: "", endDate: "", name: "", nameAr: "" };
}

export function ClosedPeriodsManager({
  items,
  isAr,
  saving,
  onSaveAll,
}: {
  items: FinancialPeriodItem[];
  isAr: boolean;
  saving: boolean;
  onSaveAll: (next: FinancialPeriodItem[]) => Promise<void>;
}) {
  const [lockTarget, setLockTarget] = useState<FinancialPeriodItem | null>(null);
  const [lockReason, setLockReason] = useState("");
  const [preventNewTransactions, setPreventNewTransactions] = useState(true);
  const [preventEdits, setPreventEdits] = useState(true);

  const [showAddClosedModal, setShowAddClosedModal] = useState(false);
  const [closedType, setClosedType] = useState<ClosedPeriodType>("LAST_MONTH");
  const [closedName, setClosedName] = useState("");
  const [closedNameAr, setClosedNameAr] = useState("");
  const [closedStart, setClosedStart] = useState("");
  const [closedEnd, setClosedEnd] = useState("");
  const [closedReason, setClosedReason] = useState("");
  const [closedBlockNew, setClosedBlockNew] = useState(true);
  const [closedBlockEdits, setClosedBlockEdits] = useState(true);

  const openAddClosedModal = () => {
    const preset = computeClosedPeriodPreset("LAST_MONTH", isAr);
    setClosedType("LAST_MONTH");
    setClosedName(preset?.name ?? "Last Month");
    setClosedNameAr(preset?.nameAr ?? "الشهر الماضي");
    setClosedStart(preset?.startDate ?? "");
    setClosedEnd(preset?.endDate ?? "");
    setClosedReason("Period finalized and closed");
    setClosedBlockNew(true);
    setClosedBlockEdits(true);
    setShowAddClosedModal(true);
  };

  const handleClosedTypeChange = (nextType: ClosedPeriodType) => {
    setClosedType(nextType);
    if (nextType === "CUSTOM") {
      const today = new Date().toISOString().slice(0, 10);
      setClosedName("");
      setClosedNameAr("");
      if (!closedStart) setClosedStart(today);
      if (!closedEnd) setClosedEnd(today);
      return;
    }
    const preset = computeClosedPeriodPreset(nextType, isAr);
    if (preset) {
      setClosedName(preset.name);
      setClosedNameAr(preset.nameAr);
      setClosedStart(preset.startDate);
      setClosedEnd(preset.endDate);
    }
  };

  const handleCreateClosedPeriod = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!closedStart || !closedEnd) return;
    const record: FinancialPeriodItem = {
      id: makeId("cp"),
      name:
        closedName.trim() ||
        (closedType === "LAST_MONTH"
          ? "Last Month"
          : closedType === "LAST_YEAR"
            ? "Last Year"
            : `Closed (${closedStart} - ${closedEnd})`),
      nameAr: closedNameAr.trim(),
      durationType:
        closedType === "LAST_MONTH"
          ? "1_MONTH"
          : closedType === "LAST_YEAR"
            ? "1_YEAR"
            : "CUSTOM",
      closedPeriodType: closedType,
      startDate: closedStart,
      endDate: closedEnd,
      status: "CLOSED",
      isCurrent: false,
      lockedAt: new Date().toISOString().slice(0, 10),
      lockReason: closedReason.trim() || "Locked",
      preventNewTransactions: closedBlockNew,
      preventEdits: closedBlockEdits,
    };
    await onSaveAll([record, ...items]);
    setShowAddClosedModal(false);
  };

  const openLockModal = (p: FinancialPeriodItem) => {
    setLockTarget(p);
    setLockReason(p.lockReason || "Period finalized and audited");
    setPreventNewTransactions(p.preventNewTransactions !== false);
    setPreventEdits(p.preventEdits !== false);
  };

  const confirmLock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!lockTarget) return;
    const next = items.map((p) =>
      p.id === lockTarget.id
        ? {
          ...p,
          status: "CLOSED" as const,
          closedPeriodType: p.closedPeriodType ?? "CUSTOM",
          lockedAt: new Date().toISOString().slice(0, 10),
          lockReason: lockReason.trim(),
          preventNewTransactions,
          preventEdits,
        }
        : p
    );
    await onSaveAll(next);
    setLockTarget(null);
  };

  const unlockPeriod = async (p: FinancialPeriodItem) => {
    if (
      !window.confirm(
        isAr
          ? `هل تريد إعادة فتح الفترة "${p.name}"؟`
          : `Reopen period "${p.name}"?`
      )
    ) {
      return;
    }
    const next = items.map((item) =>
      item.id === p.id
        ? { ...item, status: "OPEN" as const, lockedAt: null }
        : item
    );
    await onSaveAll(next);
  };

  const closedTypeLabel = (t?: ClosedPeriodType) => {
    const found = CLOSED_PERIOD_OPTIONS.find((o) => o.value === (t ?? "CUSTOM"));
    return found ? (isAr ? found.labelAr : found.label) : isAr ? "مخصص" : "Custom";
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/accounting/settings/financial-periods"
          className="text-xs font-semibold text-blue-600 hover:underline"
        >
          {isAr
            ? "إدارة تواريخ الفترات في الفترات المالية ←"
            : "Define period dates in Financial Periods →"}
        </Link>

        <button
          type="button"
          onClick={openAddClosedModal}
          className="inline-flex items-center gap-1.5 rounded-xs bg-[#5cb071] px-4 py-2 text-sm font-semibold text-white hover:bg-[#4ea063]"
        >
          <Plus className="h-4 w-4" strokeWidth={2.5} />
          <span>{isAr ? "إضافة فترة مغلقة" : "Add Closed Period"}</span>
        </button>
      </div>

      <div className="overflow-x-auto rounded-xs border border-slate-200 bg-white shadow-2xs">
        <table className="w-full min-w-[740px] border-collapse text-sm">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-600">
              <th className="px-4 py-3 text-start">{isAr ? "الفترة" : "Period"}</th>
              <th className="px-4 py-3 text-start">{isAr ? "النوع" : "Close Type"}</th>
              <th className="px-4 py-3 text-start">{isAr ? "النطاق" : "Date Range"}</th>
              <th className="px-4 py-3 text-start">{isAr ? "سبب الإقفال" : "Lock Reason"}</th>
              <th className="px-4 py-3 text-center">{isAr ? "الحالة" : "Lock Status"}</th>
              <th className="px-4 py-3 text-end">{isAr ? "الإجراء" : "Action"}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {items.map((p) => {
              const isClosed = p.status === "CLOSED";
              return (
                <tr key={p.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3 font-semibold text-slate-900">
                    {isAr && p.nameAr ? p.nameAr : p.name}
                  </td>
                  <td className="px-4 py-3">
                    {isClosed ? (
                      <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-700">
                        {closedTypeLabel(p.closedPeriodType)}
                      </span>
                    ) : (
                      <span className="text-xs text-slate-400">—</span>
                    )}
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-slate-600">
                    {p.startDate.slice(0, 10)} → {p.endDate.slice(0, 10)}
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600">
                    {isClosed ? p.lockReason || "Locked" : "—"}
                    {isClosed && p.lockedAt && (
                      <span className="block text-[11px] text-slate-400">
                        {isAr ? "أُقفلت في:" : "Locked on:"} {p.lockedAt}
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-center">
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${isClosed
                        ? "bg-rose-50 text-rose-700"
                        : "bg-emerald-50 text-emerald-700"
                        }`}
                    >
                      {isClosed ? (
                        <>
                          <Lock className="h-3 w-3" />
                          <span>{isAr ? "مقفلة" : "Locked"}</span>
                        </>
                      ) : (
                        <>
                          <Unlock className="h-3 w-3" />
                          <span>{isAr ? "مفتوحة" : "Open"}</span>
                        </>
                      )}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-end">
                    <div className="flex items-center justify-end gap-1.5">
                      {isClosed ? (
                        <button
                          type="button"
                          disabled={saving}
                          onClick={() => void unlockPeriod(p)}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
                        >
                          <Unlock className="h-3.5 w-3.5" />
                          <span>{isAr ? "إعادة فتح" : "Reopen Period"}</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={saving}
                          onClick={() => openLockModal(p)}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                        >
                          <Lock className="h-3.5 w-3.5" />
                          <span>{isAr ? "إقفال الفترة" : "Lock Period"}</span>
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

      {showAddClosedModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <form
            onSubmit={handleCreateClosedPeriod}
            className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-5 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-bold text-slate-900">
                {isAr ? "إضافة فترة مغلقة" : "Add Closed Period"}
              </h3>
              <button
                type="button"
                onClick={() => setShowAddClosedModal(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700">
                {isAr ? "نوع الإقفال" : "Closed Period Scope"}
              </label>
              <div className="grid grid-cols-3 gap-2">
                {CLOSED_PERIOD_OPTIONS.map((opt) => {
                  const active = closedType === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => handleClosedTypeChange(opt.value)}
                      className={`rounded-lg border px-3 py-2 text-xs font-semibold transition ${active
                        ? "border-rose-600 bg-rose-50 text-rose-800"
                        : "border-slate-200 bg-white text-slate-700 hover:border-slate-300"
                        }`}
                    >
                      {isAr ? opt.labelAr : opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                {isAr ? "اسم الفترة" : "Period Name"} *
              </label>
              <input
                type="text"
                required
                value={closedName}
                onChange={(e) => setClosedName(e.target.value)}
                placeholder={isAr ? "مثال: الشهر الماضي" : "e.g. Last Month / Q1 Lock"}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  {isAr ? "تاريخ البداية" : "Start Date"}
                </label>
                <input
                  type="date"
                  required
                  readOnly={closedType !== "CUSTOM"}
                  value={closedStart}
                  onChange={(e) => {
                    setClosedType("CUSTOM");
                    setClosedStart(e.target.value);
                  }}
                  className={`w-full rounded-lg border border-slate-300 px-3 py-2 text-sm ${closedType !== "CUSTOM" ? "bg-slate-50 text-slate-600" : ""
                    }`}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  {isAr ? "تاريخ النهاية" : "End Date"}
                </label>
                <input
                  type="date"
                  required
                  readOnly={closedType !== "CUSTOM"}
                  value={closedEnd}
                  onChange={(e) => {
                    setClosedType("CUSTOM");
                    setClosedEnd(e.target.value);
                  }}
                  className={`w-full rounded-lg border border-slate-300 px-3 py-2 text-sm ${closedType !== "CUSTOM" ? "bg-slate-50 text-slate-600" : ""
                    }`}
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                {isAr ? "سبب الإقفال" : "Lock Reason"}
              </label>
              <input
                type="text"
                value={closedReason}
                onChange={(e) => setClosedReason(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-700">
              <input
                type="checkbox"
                checked={closedBlockNew}
                onChange={(e) => setClosedBlockNew(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-rose-600"
              />
              <span>
                {isAr
                  ? "منع إنشاء قيود جديدة داخل هذه الفترة"
                  : "Block new journal entries within this period"}
              </span>
            </label>

            <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-700">
              <input
                type="checkbox"
                checked={closedBlockEdits}
                onChange={(e) => setClosedBlockEdits(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-rose-600"
              />
              <span>
                {isAr
                  ? "منع تعديل المعاملات المرحّلة"
                  : "Prevent editing finalized transactions"}
              </span>
            </label>

            <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
              <button
                type="button"
                onClick={() => setShowAddClosedModal(false)}
                className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700"
              >
                {isAr ? "إلغاء" : "Cancel"}
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 rounded-lg bg-rose-600 px-5 py-2 text-sm font-semibold text-white hover:bg-rose-700 disabled:opacity-60"
              >
                {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>{isAr ? "إقفال وحفظ" : "Lock & Save"}</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {lockTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <form
            onSubmit={confirmLock}
            className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-5 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-bold text-slate-900">
                {isAr ? "إقفال الفترة المالية" : "Lock Financial Period"}:{" "}
                {lockTarget.name}
              </h3>
              <button
                type="button"
                onClick={() => setLockTarget(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                {isAr ? "سبب الإقفال" : "Lock Reason"}
              </label>
              <input
                type="text"
                value={lockReason}
                onChange={(e) => setLockReason(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-700">
              <input
                type="checkbox"
                checked={preventNewTransactions}
                onChange={(e) => setPreventNewTransactions(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-rose-600"
              />
              <span>
                {isAr
                  ? "منع إنشاء قيود جديدة داخل هذه الفترة"
                  : "Block new journal entries within this period"}
              </span>
            </label>
            <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-700">
              <input
                type="checkbox"
                checked={preventEdits}
                onChange={(e) => setPreventEdits(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-rose-600"
              />
              <span>
                {isAr
                  ? "منع تعديل المعاملات المرحّلة"
                  : "Prevent editing finalized transactions"}
              </span>
            </label>
            <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
              <button
                type="button"
                onClick={() => setLockTarget(null)}
                className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700"
              >
                {isAr ? "إلغاء" : "Cancel"}
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 rounded-lg bg-rose-600 px-5 py-2 text-sm font-semibold text-white hover:bg-rose-700 disabled:opacity-60"
              >
                {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>{isAr ? "تأكيد الإقفال" : "Confirm Lock"}</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

export function PhysicalLocationsManager({
  items,
  isAr,
  saving,
  onSaveAll,
}: {
  items: PhysicalLocationItem[];
  isAr: boolean;
  saving: boolean;
  onSaveAll: (next: PhysicalLocationItem[]) => Promise<void>;
}) {
  const { arabicEnabled } = useWorkspace();
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [nameAr, setNameAr] = useState("");
  const [city, setCity] = useState("");
  const [address, setAddress] = useState("");
  const [manager, setManager] = useState("");
  const [isActive, setIsActive] = useState(true);

  const openAdd = () => {
    setEditingId(null);
    setCode(`LOC-${String(items.length + 1).padStart(2, "0")}`);
    setName("");
    setNameAr("");
    setCity("");
    setAddress("");
    setManager("");
    setIsActive(true);
    setShowModal(true);
  };

  const openEdit = (loc: PhysicalLocationItem) => {
    setEditingId(loc.id);
    setCode(loc.code);
    setName(loc.name);
    setNameAr(loc.nameAr || "");
    setCity(loc.city || "");
    setAddress(loc.address || "");
    setManager(loc.manager || "");
    setIsActive(loc.isActive !== false);
    setShowModal(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const record: PhysicalLocationItem = {
      id: editingId ?? makeId("loc"),
      code: code.trim() || "LOC",
      name: name.trim(),
      nameAr: nameAr.trim(),
      city: city.trim(),
      address: address.trim(),
      manager: manager.trim(),
      isActive,
    };
    const next = editingId
      ? items.map((x) => (x.id === editingId ? record : x))
      : [record, ...items];
    await onSaveAll(next);
    setShowModal(false);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/accounting/settings/storages"
          className="text-xs font-semibold text-blue-600 hover:underline"
        >
          {isAr ? "ربط بالمخازن ←" : "Link locations in Storages →"}
        </Link>
        <button
          type="button"
          onClick={openAdd}
          className="inline-flex items-center gap-1.5 rounded-xs bg-[#5cb071] px-4 py-2 text-sm font-semibold text-white hover:bg-[#4ea063]"
        >
          <Plus className="h-4 w-4" strokeWidth={2.5} />
          <span>{isAr ? "إضافة موقع فعلي" : "Add Physical Location"}</span>
        </button>
      </div>

      <div className="overflow-x-auto rounded-xs border border-slate-200 bg-white shadow-2xs">
        <table className="w-full min-w-[660px] border-collapse text-sm">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-600">
              <th className="px-4 py-3 text-start">{isAr ? "الرمز" : "Code"}</th>
              <th className="px-4 py-3 text-start">{isAr ? "الموقع" : "Location"}</th>
              <th className="px-4 py-3 text-start">{isAr ? "المدينة / العنوان" : "City / Address"}</th>
              <th className="px-4 py-3 text-start">{isAr ? "المسؤول" : "Manager"}</th>
              <th className="px-4 py-3 text-center">{isAr ? "الحالة" : "Status"}</th>
              <th className="px-4 py-3 text-end">{isAr ? "إجراءات" : "Actions"}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {items.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-10 text-center text-sm text-slate-500">
                  {isAr ? "لا توجد مواقع فعلية بعد." : "No physical locations yet."}
                </td>
              </tr>
            ) : (
              items.map((loc) => (
                <tr key={loc.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3 font-mono font-semibold text-slate-900">
                    {loc.code}
                  </td>
                  <td className="px-4 py-3 font-semibold text-slate-900">
                    {isAr && loc.nameAr ? loc.nameAr : loc.name}
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600">
                    {[loc.city, loc.address].filter(Boolean).join(" · ") || "—"}
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600">
                    {loc.manager || "—"}
                  </td>
                  <td className="px-4 py-3 text-center">
                    <span
                      className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${loc.isActive !== false
                        ? "bg-emerald-50 text-emerald-700"
                        : "bg-slate-100 text-slate-500"
                        }`}
                    >
                      {loc.isActive !== false
                        ? isAr
                          ? "نشط"
                          : "Active"
                        : isAr
                          ? "معطّل"
                          : "Inactive"}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => openEdit(loc)}
                        className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-50"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          void onSaveAll(items.filter((x) => x.id !== loc.id))
                        }
                        className="rounded-lg border border-rose-200 bg-rose-50 p-1.5 text-rose-600 hover:bg-rose-100"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <form
            onSubmit={handleSubmit}
            className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-5 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-bold text-slate-900">
                {editingId
                  ? isAr
                    ? "تعديل الموقع الفعلي"
                    : "Edit Physical Location"
                  : isAr
                    ? "إضافة موقع فعلي"
                    : "Add Physical Location"}
              </h3>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  {isAr ? "الرمز" : "Code"} *
                </label>
                <input
                  type="text"
                  required
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  {isAr ? "المدينة" : "City"}
                </label>
                <input
                  type="text"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>
            <div className={`grid grid-cols-1 gap-3 ${arabicEnabled ? "sm:grid-cols-2" : ""}`}>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  {arabicEnabled ? (isAr ? "الاسم (إنجليزي)" : "Name (EN)") : "Location Name"} *
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              {arabicEnabled && (
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    {isAr ? "الاسم (عربي)" : "Name (AR)"}
                  </label>
                  <input
                    type="text"
                    dir="rtl"
                    value={nameAr}
                    onChange={(e) => setNameAr(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              )}
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  {isAr ? "العنوان" : "Address"}
                </label>
                <input
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  {isAr ? "المسؤول" : "Custodian / Manager"}
                </label>
                <input
                  type="text"
                  value={manager}
                  onChange={(e) => setManager(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>
            <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-700">
              <input
                type="checkbox"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-emerald-600"
              />
              <span>{isAr ? "نشط" : "Active"}</span>
            </label>
            <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700"
              >
                {isAr ? "إلغاء" : "Cancel"}
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 rounded-lg bg-[#5cb071] px-5 py-2 text-sm font-semibold text-white hover:bg-[#4ea063] disabled:opacity-60"
              >
                {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>{isAr ? "حفظ" : "Save"}</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

export function StoragesManager({
  items,
  locations,
  isAr,
  saving,
  onSaveAll,
}: {
  items: StorageItem[];
  locations: PhysicalLocationItem[];
  isAr: boolean;
  saving: boolean;
  onSaveAll: (next: StorageItem[]) => Promise<void>;
}) {
  const { arabicEnabled } = useWorkspace();
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [nameAr, setNameAr] = useState("");
  const [locationId, setLocationId] = useState(locations[0]?.id ?? "");
  const [capacity, setCapacity] = useState("");
  const [notes, setNotes] = useState("");
  const [isActive, setIsActive] = useState(true);

  const openAdd = () => {
    setEditingId(null);
    setCode(`STG-${String(items.length + 1).padStart(2, "0")}`);
    setName("");
    setNameAr("");
    setLocationId(locations[0]?.id ?? "");
    setCapacity("");
    setNotes("");
    setIsActive(true);
    setShowModal(true);
  };

  const openEdit = (s: StorageItem) => {
    setEditingId(s.id);
    setCode(s.code);
    setName(s.name);
    setNameAr(s.nameAr || "");
    setLocationId(s.locationId || locations[0]?.id || "");
    setCapacity(s.capacity || "");
    setNotes(s.notes || "");
    setIsActive(s.isActive !== false);
    setShowModal(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const loc = locations.find((l) => l.id === locationId);
    const record: StorageItem = {
      id: editingId ?? makeId("stg"),
      code: code.trim() || "STG",
      name: name.trim(),
      nameAr: nameAr.trim(),
      locationId: loc?.id ?? locationId,
      locationName: loc?.name ?? "Unassigned",
      capacity: capacity.trim(),
      notes: notes.trim(),
      isActive,
    };
    const next = editingId
      ? items.map((x) => (x.id === editingId ? record : x))
      : [record, ...items];
    await onSaveAll(next);
    setShowModal(false);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/accounting/settings/physical-locations"
          className="text-xs font-semibold text-blue-600 hover:underline"
        >
          {isAr
            ? "إدارة المواقع الفعلية ←"
            : "Manage Physical Locations →"}
        </Link>
        <button
          type="button"
          onClick={openAdd}
          className="inline-flex items-center gap-1.5 rounded-xs bg-[#5cb071] px-4 py-2 text-sm font-semibold text-white hover:bg-[#4ea063]"
        >
          <Plus className="h-4 w-4" strokeWidth={2.5} />
          <span>{isAr ? "إضافة مخزن أصول" : "Add Storage"}</span>
        </button>
      </div>

      <div className="overflow-x-auto rounded-xs border border-slate-200 bg-white shadow-2xs">
        <table className="w-full min-w-[660px] border-collapse text-sm">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-600">
              <th className="px-4 py-3 text-start">{isAr ? "الرمز" : "Code"}</th>
              <th className="px-4 py-3 text-start">{isAr ? "المخزن" : "Storage"}</th>
              <th className="px-4 py-3 text-start">{isAr ? "الموقع الفعلي" : "Physical Location"}</th>
              <th className="px-4 py-3 text-start">{isAr ? "السعة" : "Capacity"}</th>
              <th className="px-4 py-3 text-center">{isAr ? "الحالة" : "Status"}</th>
              <th className="px-4 py-3 text-end">{isAr ? "إجراءات" : "Actions"}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {items.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-10 text-center text-sm text-slate-500">
                  {isAr ? "لا توجد مخازن أصول بعد." : "No storages configured yet."}
                </td>
              </tr>
            ) : (
              items.map((s) => (
                <tr key={s.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3 font-mono font-semibold text-slate-900">
                    {s.code}
                  </td>
                  <td className="px-4 py-3 font-semibold text-slate-900">
                    {isAr && s.nameAr ? s.nameAr : s.name}
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-700">
                    {s.locationName || "—"}
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600">
                    {s.capacity || "—"}
                  </td>
                  <td className="px-4 py-3 text-center">
                    <span
                      className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${s.isActive !== false
                        ? "bg-emerald-50 text-emerald-700"
                        : "bg-slate-100 text-slate-500"
                        }`}
                    >
                      {s.isActive !== false
                        ? isAr
                          ? "نشط"
                          : "Active"
                        : isAr
                          ? "معطّل"
                          : "Inactive"}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => openEdit(s)}
                        className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-50"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          void onSaveAll(items.filter((x) => x.id !== s.id))
                        }
                        className="rounded-lg border border-rose-200 bg-rose-50 p-1.5 text-rose-600 hover:bg-rose-100"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <form
            onSubmit={handleSubmit}
            className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-5 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-bold text-slate-900">
                {editingId
                  ? isAr
                    ? "تعديل المخزن"
                    : "Edit Storage"
                  : isAr
                    ? "إضافة مخزن"
                    : "Add Storage"}
              </h3>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  {isAr ? "الرمز" : "Code"} *
                </label>
                <input
                  type="text"
                  required
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  {isAr ? "السعة" : "Capacity"}
                </label>
                <input
                  type="text"
                  value={capacity}
                  onChange={(e) => setCapacity(e.target.value)}
                  placeholder="e.g. 100 units"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                {arabicEnabled ? (isAr ? "الاسم (إنجليزي)" : "Name (EN)") : "Storage Name"} *
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            {arabicEnabled && (
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  {isAr ? "الاسم (عربي)" : "Name (AR)"}
                </label>
                <input
                  type="text"
                  dir="rtl"
                  value={nameAr}
                  onChange={(e) => setNameAr(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            )}
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                {isAr ? "الموقع الفعلي المرتبط" : "Physical Location"}
              </label>
              <select
                value={locationId}
                onChange={(e) => setLocationId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                {locations.length > 0 ? (
                  locations.map((loc) => (
                    <option key={loc.id} value={loc.id}>
                      {loc.code} — {isAr && loc.nameAr ? loc.nameAr : loc.name}
                    </option>
                  ))
                ) : (
                  <option value="">Head Office</option>
                )}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                {isAr ? "ملاحظات" : "Notes"}
              </label>
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-700">
              <input
                type="checkbox"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-emerald-600"
              />
              <span>{isAr ? "نشط" : "Active"}</span>
            </label>
            <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700"
              >
                {isAr ? "إلغاء" : "Cancel"}
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 rounded-lg bg-[#5cb071] px-5 py-2 text-sm font-semibold text-white hover:bg-[#4ea063] disabled:opacity-60"
              >
                {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>{isAr ? "حفظ" : "Save"}</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
