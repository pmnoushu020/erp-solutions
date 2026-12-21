"use client";

import React from "react";
import Link from "next/link";
import {
  BookOpen,
  FilePlus2,
  Network,
  Target,
  Box,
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
    href: "/accounting/journal-entries",
    title: "Journal Entries",
    titleAr: "القيود اليومية",
    desc: "View, search, post, and audit double-entry accounting journal records.",
    descAr: "عرض والبحث وترحيل ومراجعة القيود المحاسبية اليومية.",
    icon: BookOpen,
  },
  {
    href: "/accounting/journal-entries/new",
    title: "Add Entry",
    titleAr: "إضافة قيد",
    desc: "Create a manual journal entry with debit/credit lines and cost centers.",
    descAr: "إنشاء قيد يومية يدوي مع بنود المدين والدائن ومراكز التكلفة.",
    icon: FilePlus2,
  },
  {
    href: "/accounting/chart-of-accounts",
    title: "Chart of Accounts",
    titleAr: "دليل الحسابات",
    desc: "Manage assets, liabilities, equity, revenue, and expense accounts.",
    descAr: "إدارة حسابات الأصول والالتزامات وحقوق الملكية والإيرادات والمصروفات.",
    icon: Network,
  },
  {
    href: "/accounting/cost-centers",
    title: "Cost Centers",
    titleAr: "مراكز التكلفة",
    desc: "Organize departments, branches, and projects for cost allocation.",
    descAr: "تنظيم الأقسام والفروع والمشاريع لتوزيع التكاليف والإيرادات.",
    icon: Target,
  },
  {
    href: "/accounting/assets",
    title: "Assets",
    titleAr: "الأصول",
    desc: "Track fixed assets, useful life, depreciation, and net book value.",
    descAr: "متابعة الأصول الثابتة والعمر الإنتاجي والإهلاك وصافي القيمة الدفترية.",
    icon: Box,
  },
  {
    href: "/accounting/settings",
    title: "Accounting Settings",
    titleAr: "إعدادات المحاسبة",
    desc: "Configure journal entry numbering, currency conversion visibility, and assignments.",
    descAr: "ضبط ترقيم القيود اليومية وإظهار سعر الصرف وتعيين الحسابات ومراكز التكلفة.",
    icon: Settings,
  },
];

export default function AccountingHubPage() {
  const { locale } = useLanguage();
  const isAr = locale === "ar";

  return (
    <div className="space-y-5">
      <h1 className="text-xl font-bold tracking-tight text-slate-900">
        {isAr ? "المحاسبة" : "Accounting"}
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
