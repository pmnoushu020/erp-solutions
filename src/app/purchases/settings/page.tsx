"use client";

import React from "react";
import Link from "next/link";
import {
  ReceiptText,
  WandSparkles,
  PaintRoller,
  FilePenLine,
  FileCog,
  Printer,
  type LucideIcon,
} from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";

interface SettingsCardItem {
  href: string;
  title: string;
  titleAr: string;
  desc: string;
  descAr: string;
  icon: LucideIcon;
}

interface SettingsSection {
  heading: string;
  headingAr: string;
  cards: SettingsCardItem[];
}

const SECTIONS: SettingsSection[] = [
  {
    heading: "Purchase Invoicing",
    headingAr: "فواتير المشتريات",
    cards: [
      {
        href: "/purchases/settings/invoicing",
        title: "Invoicing Settings",
        titleAr: "إعدادات الفوترة",
        desc: "Manage the invoice creation form, and pricing, payments, and stock behavior.",
        descAr: "إدارة نموذج إنشاء الفاتورة، والتسعير، والمدفوعات، وسلوك المخزون.",
        icon: ReceiptText,
      },
      {
        href: "/purchases/settings/invoice-custom-fields",
        title: "Invoice Custom Fields",
        titleAr: "الحقول المخصصة للفاتورة",
        desc: "Tailor invoice fields to suit your workflow and use them in prints, listings, and reports.",
        descAr: "تخصيص حقول الفاتورة لتناسب سير العمل واستخدامها في الطباعة والتقارير.",
        icon: WandSparkles,
      },
      {
        href: "/purchases/settings/layouts",
        title: "Purchase Invoice Layouts",
        titleAr: "تصاميم فواتير المشتريات",
        desc: "Manage and customize printable layouts for different purchase documents.",
        descAr: "إدارة وتخصيص تصاميم الطباعة لمستندات المشتريات المختلفة.",
        icon: PaintRoller,
      },
    ],
  },
  {
    heading: "Suppliers",
    headingAr: "الموردون",
    cards: [
      {
        href: "/purchases/settings/supplier-custom-fields",
        title: "Supplier Custom Fields",
        titleAr: "الحقول المخصصة للمورد",
        desc: "Tailor fields to suit different suppliers types and use them in different suppliers profiles.",
        descAr: "تخصيص حقول ملف المورد بما يتناسب مع أنواع الموردين المختلفة.",
        icon: WandSparkles,
      },
      {
        href: "/purchases/settings/supplier-related-forms",
        title: "Supplier Related Forms",
        titleAr: "النماذج المرتبطة بالمورد",
        desc: "Display a custom form builder to add specific fields on the supplier page.",
        descAr: "عرض منشئ نماذج مخصص لإضافة حقول محددة في صفحة المورد.",
        icon: FilePenLine,
      },
    ],
  },
  {
    heading: "Purchase Order & Cycle Section",
    headingAr: "أوامر الشراء ودورة المشتريات",
    cards: [
      {
        href: "/purchases/settings/purchase-cycle",
        title: "Purchase Cycle",
        titleAr: "دورة المشتريات",
        desc: "Configure how purchase cycle are created, managed, and converted into invoices.",
        descAr: "ضبط كيفية إنشاء وإدارة وتحويل مستندات دورة المشتريات إلى فواتير.",
        icon: FileCog,
      },
      {
        href: "/purchases/settings/printable-templates",
        title: "Printable Templates",
        titleAr: "قوالب الطباعة",
        desc: "Manage and customize printable layouts for different purchase cycle documents.",
        descAr: "إدارة وتخصيص قوالب الطباعة لمستندات دورة المشتريات المختلفة.",
        icon: Printer,
      },
    ],
  },
];

export default function PurchaseSettingsHubPage() {
  const { locale } = useLanguage();
  const isAr = locale === "ar";

  return (
    <div className="space-y-10">
      {SECTIONS.map((section) => (
        <section key={section.heading} className="space-y-4">
          <h2 className="text-2xl font-bold tracking-tight text-slate-500">
            {isAr ? section.headingAr : section.heading}
          </h2>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {section.cards.map((card) => {
              const Icon = card.icon;
              return (
                <Link
                  key={card.href}
                  href={card.href}
                  className="group rounded-md border border-slate-200 bg-white p-6 shadow-xs transition hover:border-slate-300 hover:shadow-md"
                >
                  <Icon className="h-7 w-7 text-slate-900" strokeWidth={2} />
                  <h3 className="mt-4 text-lg font-bold text-slate-900 group-hover:text-emerald-700">
                    {isAr ? card.titleAr : card.title}
                  </h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                    {isAr ? card.descAr : card.desc}
                  </p>
                </Link>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}
