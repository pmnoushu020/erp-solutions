"use client";

import React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { Clock, ArrowLeft } from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";

export default function InventorySectionPlaceholderPage() {
  const { t, locale } = useLanguage();
  const isAr = locale === "ar";
  const params = useParams<{ section: string }>();
  const section = params?.section ?? "";

  const titles: Record<string, string> = {
    products: t.nav.productsServices,
    requisitions: t.nav.manageRequisitions,
    warehouses: t.nav.warehouses,
    stocktakings: t.nav.manageStocktakings,
    settings: t.nav.inventorySettings,
  };

  const title = titles[section] ?? t.inventorySection;

  return (
    <div className="mx-auto max-w-xl rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-xs">
      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-amber-50 text-amber-600">
        <Clock className="h-6 w-6" />
      </div>
      <h1 className="mt-4 text-xl font-bold text-slate-900">{title}</h1>
      <p className="mt-2 text-sm text-slate-500">
        {t.salesHub.pendingModuleDesc}
      </p>
      <Link
        href="/inventory"
        className="mt-6 inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"
      >
        <ArrowLeft className="h-4 w-4 rtl:rotate-180" />
        <span>{isAr ? "العودة إلى المخزون" : "Back to Inventory"}</span>
      </Link>
    </div>
  );
}
