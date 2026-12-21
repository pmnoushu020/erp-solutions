"use client";

import React from "react";
import Link from "next/link";
import {
  FileText,
  RotateCcw,
  FileMinus2,
  Building2,
  Wallet,
  Settings,
  type LucideIcon,
} from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";

interface HubCard {
  href: string;
  title: string;
  titleAr: string;
  desc: string;
  descAr: string;
  icon: LucideIcon;
}

const CARDS: HubCard[] = [
  {
    href: "/purchases/invoices",
    title: "Purchase Invoices",
    titleAr: "فواتير المشتريات",
    desc: "Record supplier bills, line items, taxes, and payment statuses.",
    descAr: "تسجيل فواتير الموردين والأصناف والضرائب وحالة السداد.",
    icon: FileText,
  },
  {
    href: "/purchases/refunds",
    title: "Purchase Refunds",
    titleAr: "مرتجعات المشتريات",
    desc: "Track refunds received from suppliers against purchase invoices.",
    descAr: "متابعة المبالغ المستردة من الموردين مقابل فواتير المشتريات.",
    icon: RotateCcw,
  },
  {
    href: "/purchases/debit-notes",
    title: "Debit Notes",
    titleAr: "الإشعارات المدينة",
    desc: "Issue debit notes to suppliers for returns or price adjustments.",
    descAr: "إصدار إشعارات مدينة للموردين للمرتجعات أو تعديل الأسعار.",
    icon: FileMinus2,
  },
  {
    href: "/purchases/suppliers",
    title: "Manage Suppliers",
    titleAr: "إدارة الموردين",
    desc: "Maintain supplier profiles, VAT numbers, and payment terms.",
    descAr: "إدارة بيانات الموردين والأرقام الضريبية وشروط الدفع.",
    icon: Building2,
  },
  {
    href: "/purchases/payments",
    title: "Suppliers Payments",
    titleAr: "مدفوعات الموردين",
    desc: "Record outgoing payments and automatically update invoice balances.",
    descAr: "تسجيل المدفوعات للموردين وتحديث أرصدة الفواتير تلقائياً.",
    icon: Wallet,
  },
  {
    href: "/purchases/settings",
    title: "Purchase Settings",
    titleAr: "إعدادات المشتريات",
    desc: "Configure numbering prefixes, default tax rate, and workflows.",
    descAr: "ضبط بادئات الترقيم والضريبة الافتراضية وسير عمل المشتريات.",
    icon: Settings,
  },
];

export default function PurchasesHubPage() {
  const { locale } = useLanguage();
  const isAr = locale === "ar";

  return (
    <div className="space-y-5">
      <h1 className="text-xl font-bold tracking-tight text-slate-900">
        {isAr ? "المشتريات" : "Purchases"}
      </h1>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {CARDS.map((card) => {
          const Icon = card.icon;
          return (
            <Link
              key={card.href}
              href={card.href}
              className="group rounded-md border border-slate-200 bg-white p-6 shadow-xs transition hover:border-slate-300 hover:shadow-md"
            >
              <Icon className="h-7 w-7 text-slate-900" strokeWidth={2} />
              <h2 className="mt-4 text-lg font-bold text-slate-900 group-hover:text-emerald-700">
                {isAr ? card.titleAr : card.title}
              </h2>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                {isAr ? card.descAr : card.desc}
              </p>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
