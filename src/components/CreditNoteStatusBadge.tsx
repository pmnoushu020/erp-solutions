"use client";

import { useLanguage } from "./LanguageProvider";

export type CreditNoteStatusType =
  | "DRAFT"
  | "ISSUED"
  | "APPLIED"
  | "REFUNDED"
  | "CANCELLED";

const STATUS_STYLES: Record<CreditNoteStatusType, string> = {
  DRAFT: "bg-slate-100 text-slate-700 ring-slate-200",
  ISSUED: "bg-sky-50 text-sky-700 ring-sky-200",
  APPLIED: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  REFUNDED: "bg-indigo-50 text-indigo-700 ring-indigo-200",
  CANCELLED: "bg-zinc-100 text-zinc-500 ring-zinc-200",
};

export function CreditNoteStatusBadge({
  status,
}: {
  status: CreditNoteStatusType;
}) {
  const { t } = useLanguage();
  const label = t.creditNoteStatuses[status] ?? status;
  const style = STATUS_STYLES[status] ?? STATUS_STYLES.DRAFT;

  return (
    <span
      className={`inline-flex items-center rounded-full px-3 py-1 text-sm font-semibold ring-1 ring-inset ${style}`}
    >
      {label}
    </span>
  );
}
