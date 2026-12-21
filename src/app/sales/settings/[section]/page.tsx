"use client";

import React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { Clock, ArrowLeft } from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";

export default function SalesSettingsSectionPlaceholderPage() {
  const { t } = useLanguage();
  const params = useParams<{ section: string }>();
  const section = params?.section ?? "";
  const cards = t.salesSettings.cards;

  const map: Record<string, { title: string; desc: string }> = {
    "electronic-invoicing": cards.electronicInvoicing,
    layouts: cards.layouts,
    "custom-fields": cards.customFields,
    "item-notes": cards.itemNotes,
    "price-lists": cards.priceLists,
    "order-sources": cards.orderSources,
    "shipping-delivery": cards.shippingDelivery,
    estimates: cards.estimateSettings,
    "sales-orders": cards.salesOrderSettings,
  };

  const info = map[section] ?? {
    title: t.salesSettings.title,
    desc: t.salesHub.pendingModuleDesc,
  };

  return (
    <div className="mx-auto max-w-xl rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-xs">
      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-amber-50 text-amber-600">
        <Clock className="h-6 w-6" />
      </div>
      <h1 className="mt-4 text-xl font-bold text-slate-900">{info.title}</h1>
      <p className="mt-2 text-sm text-slate-500">{info.desc}</p>
      <p className="mt-2 text-xs font-medium text-slate-400">
        {t.salesHub.pendingModuleDesc}
      </p>
      <Link
        href="/sales/settings"
        className="mt-6 inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"
      >
        <ArrowLeft className="h-4 w-4 rtl:rotate-180" />
        <span>{t.salesSettings.invoicingForm.backToSalesSettings}</span>
      </Link>
    </div>
  );
}
