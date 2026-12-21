"use client";

import React from "react";
import Link from "next/link";
import {
  Banknote,
  Coins,
  Vault,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";

interface FinanceSettingCard {
  href: string;
  title: string;
  titleAr: string;
  desc: string;
  descAr: string;
  icon: LucideIcon;
}

const CARDS: FinanceSettingCard[] = [
  {
    href: "/finance/settings/expenses-categories",
    title: "Expenses Categories",
    titleAr: "تصنيفات المصروفات",
    desc: "Create unlimited categories to group expenses for easier filtration and reporting.",
    descAr: "إنشاء تصنيفات غير محدودة لتجميع المصروفات وتسهيل التصفية والتقارير.",
    icon: Banknote,
  },
  {
    href: "/finance/settings/incomes-categories",
    title: "Incomes Categories",
    titleAr: "تصنيفات الإيرادات",
    desc: "Create unlimited categories to group Incomes for easier filtration and reporting.",
    descAr: "إنشاء تصنيفات غير محدودة لتجميع الإيرادات وتسهيل التصفية والتقارير.",
    icon: Coins,
  },
  {
    href: "/finance/settings/income-expenses",
    title: "Income & Expenses Settings",
    titleAr: "إعدادات الإيرادات والمصروفات",
    desc: "Define the account entry behavior for expense and income transactions.",
    descAr: "تحديد سلوك القيد والحسابات لمعاملات المصروفات والإيرادات.",
    icon: Vault,
  },
  {
    href: "/finance/settings/employees-default-treasuries",
    title: "Employees Default Treasuries",
    titleAr: "الخزائن الافتراضية للموظفين",
    desc: "Set the default treasury for each employee for financial transactions and reporting.",
    descAr: "تحديد الخزينة الافتراضية لكل موظف للمعاملات المالية والتقارير.",
    icon: Wallet,
  },
];

export default function FinanceSettingsHubPage() {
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
