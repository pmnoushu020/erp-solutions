"use client";

import React from "react";
import Link from "next/link";
import {
  LayoutGrid,
  CalendarSync,
  LockKeyhole,
  Landmark,
  BookPlus,
  Building2,
  MapPin,
  PackageOpen,
  type LucideIcon,
} from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";

interface AccountingSettingCard {
  href: string;
  title: string;
  titleAr: string;
  desc: string;
  descAr: string;
  icon: LucideIcon;
}

const CARDS: AccountingSettingCard[] = [
  {
    href: "/accounting/settings/general",
    title: "General Accounting Settings",
    titleAr: "إعدادات المحاسبة العامة",
    desc: "Set rules for journals, accounts, and cost centers in financial transactions.",
    descAr: "تحديد قواعد القيود اليومية والحسابات ومراكز التكلفة في المعاملات المالية.",
    icon: LayoutGrid,
  },
  {
    href: "/accounting/settings/financial-periods",
    title: "Financial Periods",
    titleAr: "الفترات المالية",
    desc: "Define the start and end dates for each accounting period.",
    descAr: "تحديد تواريخ البداية والنهاية لكل فترة محاسبية.",
    icon: CalendarSync,
  },
  {
    href: "/accounting/settings/closed-periods",
    title: "Closed Periods",
    titleAr: "الفترات المغلقة",
    desc: "Lock finalized periods to prevent further edits or new transactions.",
    descAr: "إقفال الفترات المعتمدة لمنع أي تعديلات أو معاملات جديدة.",
    icon: LockKeyhole,
  },
  {
    href: "/accounting/settings/accounts-routing",
    title: "Accounts Routing",
    titleAr: "توجيه الحسابات",
    desc: "Control how transactions are linked and routed to their corresponding accounts.",
    descAr: "التحكم في ربط وتوجيه المعاملات إلى حساباتها المقابلة.",
    icon: Landmark,
  },
  {
    href: "/accounting/settings/journal-custom-fields",
    title: "Journal Custom Fields",
    titleAr: "الحقول المخصصة للقيود",
    desc: "Tailor journal fields to suit your workflow and reflect them on prints, listings, and reports.",
    descAr: "تخصيص حقول القيود اليومية لتناسب سير العمل وعرضها في الطباعة والتقارير.",
    icon: BookPlus,
  },
  {
    href: "/accounting/settings/assets-custom-fields",
    title: "Assets Custom Fields",
    titleAr: "الحقول المخصصة للأصول",
    desc: "Tailor assets fields to suit your workflow and reflect them on prints, listings, and reports.",
    descAr: "تخصيص حقول الأصول لتناسب سير العمل وعرضها في الطباعة والتقارير.",
    icon: Building2,
  },
  {
    href: "/accounting/settings/physical-locations",
    title: "Physical Locations",
    titleAr: "المواقع الفعلية",
    desc: "Manage physical locations where assets are stored.",
    descAr: "إدارة المواقع الفعلية التي تُحفظ فيها الأصول.",
    icon: MapPin,
  },
  {
    href: "/accounting/settings/storages",
    title: "Storages",
    titleAr: "المخازن / المستودعات",
    desc: "Manage Storages where assets are stored.",
    descAr: "إدارة المخازن وأماكن حفظ الأصول.",
    icon: PackageOpen,
  },
];

export default function AccountingSettingsHubPage() {
  const { locale } = useLanguage();
  const isAr = locale === "ar";

  return (
    <div className="space-y-6">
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
