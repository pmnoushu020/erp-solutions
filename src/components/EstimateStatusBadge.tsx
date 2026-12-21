"use client";

import { useLanguage } from "./LanguageProvider";

export type EstimateStatusType =
  | "DRAFT"
  | "SENT"
  | "ACCEPTED"
  | "REJECTED"
  | "EXPIRED"
  | "CONVERTED";

const STATUS_STYLES: Record<EstimateStatusType, string> = {
  DRAFT: "bg-slate-100 text-slate-700 ring-slate-200",
  SENT: "bg-sky-50 text-sky-700 ring-sky-200",
  ACCEPTED: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  REJECTED: "bg-rose-50 text-rose-700 ring-rose-200",
  EXPIRED: "bg-amber-50 text-amber-700 ring-amber-200",
  CONVERTED: "bg-indigo-50 text-indigo-700 ring-indigo-200",
};

export function EstimateStatusBadge({ status }: { status: EstimateStatusType }) {
  const { t } = useLanguage();
  const label = t.estimateStatuses[status] ?? status;
  const style = STATUS_STYLES[status] ?? STATUS_STYLES.DRAFT;

  return (
    <span
      className={`inline-flex items-center rounded-full px-3 py-1 text-sm font-semibold ring-1 ring-inset ${style}`}
    >
      {label}
    </span>
  );
}
