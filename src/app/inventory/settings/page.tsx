"use client";

import React from "react";
import Link from "next/link";
import {
  Package,
  Shapes,
  Tag,
  Scale,
  Building2,
  ScanBarcode,
  WandSparkles,
  Printer,
  type LucideIcon,
} from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";

interface InventorySettingCard {
  href: string;
  title: string;
  titleAr: string;
  desc: string;
  descAr: string;
  icon: LucideIcon;
}

const SETTINGS_CARDS: InventorySettingCard[] = [
  {
    href: "/inventory/settings/products",
    title: "Products Settings",
    titleAr: "إعدادات المنتجات",
    desc: "Configure products settings to match your workflow and optimize inventory.",
    descAr: "ضبط إعدادات المنتجات بما يتناسب مع سير العمل وتحسين إدارة المخزون.",
    icon: Package,
  },
  {
    href: "/inventory/settings/categories",
    title: "Categories",
    titleAr: "التصنيفات",
    desc: "Create and organize categories for better inventory and easier product management.",
    descAr: "إنشاء وتنظيم التصنيفات لتسهيل إدارة المنتجات والمخزون.",
    icon: Shapes,
  },
  {
    href: "/inventory/settings/brands",
    title: "Brands",
    titleAr: "العلامات التجارية",
    desc: "Set up brands to streamline product categorization.",
    descAr: "إعداد العلامات التجارية لتسهيل تصنيف المنتجات.",
    icon: Tag,
  },
  {
    href: "/inventory/settings/unit-templates",
    title: "Unit Templates",
    titleAr: "قوالب الوحدات",
    desc: "Set up unit templates for consistent inventory tracking.",
    descAr: "إعداد قوالب وحدات القياس لمتابعة المخزون بدقة وتناسق.",
    icon: Scale,
  },
  {
    href: "/inventory/settings/employee-warehouses",
    title: "Employee Default Warehouses",
    titleAr: "المستودعات الافتراضية للموظفين",
    desc: "Set default warehouse access for each employee to streamline inventory operations.",
    descAr: "تحديد المستودع الافتراضي لكل موظف لتسهيل عمليات المخزون.",
    icon: Building2,
  },
  {
    href: "/inventory/settings/barcode",
    title: "Barcode Settings",
    titleAr: "إعدادات الباركود",
    desc: "Configure barcode settings to simplify product tracking and inventory control.",
    descAr: "ضبط إعدادات الباركود لتبسيط تتبع المنتجات ومراقبة المخزون.",
    icon: ScanBarcode,
  },
  {
    href: "/inventory/settings/custom-fields",
    title: "Custom Fields",
    titleAr: "الحقول المخصصة",
    desc: "Manage custom fields to add, edit, and organize data fields across the inventory.",
    descAr: "إدارة الحقول المخصصة لإضافة وتعديل وتنظيم البيانات في المخزون.",
    icon: WandSparkles,
  },
  {
    href: "/inventory/settings/printable-templates",
    title: "Printable Templates",
    titleAr: "قوالب الطباعة",
    desc: "Customize printable templates that will be automatically generated.",
    descAr: "تخصيص قوالب الطباعة التي يتم إنشاؤها تلقائياً.",
    icon: Printer,
  },
];

export default function InventorySettingsPage() {
  const { locale } = useLanguage();
  const isAr = locale === "ar";

  return (
    <div className="space-y-5">
      <h1 className="text-xl font-bold tracking-tight text-slate-900">
        {isAr ? "إعدادات المخزون والمنتجات" : "Inventory & Products Settings"}
      </h1>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {SETTINGS_CARDS.map((card) => {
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
