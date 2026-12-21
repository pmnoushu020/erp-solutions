"use client";

import { useLanguage } from "./LanguageProvider";

export type InvoiceStatusType =
  | "DRAFT"
  | "SENT"
  | "PAID"
  | "PARTIAL"
  | "OVERDUE"
  | "CANCELLED";

const STATUS_STYLES: Record<InvoiceStatusType, string> = {
  DRAFT: "bg-slate-100 text-slate-700 ring-slate-200",
  SENT: "bg-sky-50 text-sky-700 ring-sky-200",
  PAID: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  PARTIAL: "bg-amber-50 text-amber-700 ring-amber-200",
  OVERDUE: "bg-rose-50 text-rose-700 ring-rose-200",
  CANCELLED: "bg-zinc-100 text-zinc-500 ring-zinc-200",
};

export function StatusBadge({ status }: { status: InvoiceStatusType }) {
  const { t } = useLanguage();
  const label = t.statuses[status] ?? status;
  const style = STATUS_STYLES[status] ?? STATUS_STYLES.DRAFT;

  return (
    <span
      className={`inline-flex items-center rounded-full px-3 py-1 text-sm font-semibold ring-1 ring-inset ${style}`}
    >
      {label}
    </span>
  );
}
