"use client";

import React from "react";
import Link from "next/link";
import {
  Package,
  ClipboardList,
  Tag,
  Warehouse,
  ClipboardCheck,
  Settings,
  type LucideIcon,
} from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";

interface HubCard {
  href: string;
  title: string;
  icon: LucideIcon;
}

export default function InventoryHubPage() {
  const { t, locale } = useLanguage();
  const isAr = locale === "ar";

  const cards: HubCard[] = [
    { href: "/inventory/products", title: t.nav.productsServices, icon: Package },
    {
      href: "/inventory/requisitions",
      title: t.nav.manageRequisitions,
      icon: ClipboardList,
    },
    { href: "/inventory/price-list", title: t.nav.priceList, icon: Tag },
    { href: "/inventory/warehouses", title: t.nav.warehouses, icon: Warehouse },
    {
      href: "/inventory/stocktakings",
      title: t.nav.manageStocktakings,
      icon: ClipboardCheck,
    },
    {
      href: "/inventory/settings",
      title: t.nav.inventorySettings,
      icon: Settings,
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          {t.inventorySection}
        </h1>
        <p className="mt-1 text-base text-slate-600">
          {isAr
            ? "إدارة المنتجات والخدمات وطلبات الصرف وقوائم الأسعار والمستودعات والجرد."
            : "Manage products, services, requisitions, price lists, warehouses, and stocktakings."}
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <Link
              key={card.href}
              href={card.href}
              className="group rounded-md border border-slate-200 bg-white p-6 shadow-xs transition hover:border-slate-300 hover:shadow-md"
            >
              <Icon className="h-7 w-7 text-slate-900" strokeWidth={2} />
              <h2 className="mt-4 text-lg font-bold text-slate-900 group-hover:text-emerald-700">
                {card.title}
              </h2>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
