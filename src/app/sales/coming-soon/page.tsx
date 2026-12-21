"use client";

import React, { Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Clock, ArrowLeft } from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";

function ComingSoonContent() {
  const { t } = useLanguage();
  const params = useSearchParams();
  const tab = params.get("tab") ?? "";

  const labelMap: Record<string, string> = {
    estimate: t.nav.manageEstimate,
    "credit-notes": t.nav.creditNotes,
    "refund-receipts": t.nav.refundReceipts,
    "recurring-invoices": t.nav.recurringInvoices,
    "client-payments": t.nav.clientPayments,
  };

  const title = labelMap[tab] ?? t.salesSection;

  return (
    <div className="mx-auto max-w-xl rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-xs">
      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-amber-50 text-amber-600">
        <Clock className="h-6 w-6" />
      </div>
      <h1 className="mt-4 text-xl font-bold text-slate-900">{title}</h1>
      <p className="mt-2 text-sm font-medium text-slate-700">
        {t.salesHub.pendingModuleTitle}
      </p>
      <p className="mt-1 text-sm text-slate-500">
        {t.salesHub.pendingModuleDesc}
      </p>
      <Link
        href="/sales"
        className="mt-6 inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"
      >
        <ArrowLeft className="h-4 w-4 rtl:rotate-180" />
        <span>{t.salesHub.backToSales}</span>
      </Link>
    </div>
  );
}

export default function ComingSoonPage() {
  return (
    <Suspense fallback={null}>
      <ComingSoonContent />
    </Suspense>
  );
}
