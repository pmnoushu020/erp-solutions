"use client";

import React from "react";
import Link from "next/link";
import {
  ReceiptText,
  FileCog,
  PaintRoller,
  WandSparkles,
  FileText,
  Tag,
  Filter,
  Truck,
  FileSignature,
  ClipboardList,
  type LucideIcon,
} from "lucide-react";
import { useLanguage } from "./LanguageProvider";

interface SettingsCardItem {
  href: string;
  title: string;
  desc: string;
  icon: LucideIcon;
}

export function SalesSettingsHub() {
  const { t } = useLanguage();
  const s = t.salesSettings;

  const billingCards: SettingsCardItem[] = [
    {
      href: "/sales/settings/invoicing",
      title: s.cards.invoicingSettings.title,
      desc: s.cards.invoicingSettings.desc,
      icon: ReceiptText,
    },
    {
      href: "/sales/settings/electronic-invoicing",
      title: s.cards.electronicInvoicing.title,
      desc: s.cards.electronicInvoicing.desc,
      icon: FileCog,
    },
    {
      href: "/sales/settings/layouts",
      title: s.cards.layouts.title,
      desc: s.cards.layouts.desc,
      icon: PaintRoller,
    },
    {
      href: "/sales/settings/custom-fields",
      title: s.cards.customFields.title,
      desc: s.cards.customFields.desc,
      icon: WandSparkles,
    },
    {
      href: "/sales/settings/item-notes",
      title: s.cards.itemNotes.title,
      desc: s.cards.itemNotes.desc,
      icon: FileText,
    },
    {
      href: "/sales/settings/price-lists",
      title: s.cards.priceLists.title,
      desc: s.cards.priceLists.desc,
      icon: Tag,
    },
    {
      href: "/sales/settings/order-sources",
      title: s.cards.orderSources.title,
      desc: s.cards.orderSources.desc,
      icon: Filter,
    },
    {
      href: "/sales/settings/shipping-delivery",
      title: s.cards.shippingDelivery.title,
      desc: s.cards.shippingDelivery.desc,
      icon: Truck,
    },
  ];

  const estimateCards: SettingsCardItem[] = [
    {
      href: "/sales/settings/estimates",
      title: s.cards.estimateSettings.title,
      desc: s.cards.estimateSettings.desc,
      icon: FileSignature,
    },
  ];

  const salesOrderCards: SettingsCardItem[] = [
    {
      href: "/sales/settings/sales-orders",
      title: s.cards.salesOrderSettings.title,
      desc: s.cards.salesOrderSettings.desc,
      icon: ClipboardList,
    },
  ];

  const renderSection = (
    heading: string,
    cards: SettingsCardItem[]
  ) => (
    <section className="space-y-4">
      <h2 className="text-2xl font-bold tracking-tight text-slate-700">
        {heading}
      </h2>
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
              <h3 className="mt-4 text-lg font-bold text-slate-900 group-hover:text-emerald-700">
                {card.title}
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                {card.desc}
              </p>
            </Link>
          );
        })}
      </div>
    </section>
  );

  return (
    <div className="space-y-10">
      {renderSection(s.billingSection, billingCards)}
      {renderSection(s.estimatesSection, estimateCards)}
      {renderSection(s.salesOrdersSection, salesOrderCards)}
    </div>
  );
}
