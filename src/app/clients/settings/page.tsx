"use client";

import React from "react";
import Link from "next/link";
import {
  UserCog,
  Shapes,
  WandSparkles,
  PencilRuler,
  ShieldCheck,
  type LucideIcon,
} from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";

interface ClientSettingsCard {
  href: string;
  title: string;
  desc: string;
  icon: LucideIcon;
}

export default function ClientSettingsHubPage() {
  const { locale } = useLanguage();
  const isAr = locale === "ar";

  const cards: ClientSettingsCard[] = [
    {
      href: "/clients/settings/general",
      title: isAr ? "إعدادات العملاء" : "Clients Settings",
      desc: isAr
        ? "إعداد أنواع العملاء، تهيئة الترقيم التلقائي، وإدارة الحقول الإضافية للعميل."
        : "Set up client types, configure auto numbering, and manage the client additional fields.",
      icon: UserCog,
    },
    {
      href: "/clients/settings/categories",
      title: isAr ? "التصنيفات" : "Categories",
      desc: isAr
        ? "إنشاء وتنظيم تصنيفات العملاء لإدارة أسهل وأفضل."
        : "Create and organize categories for better and easier clients management.",
      icon: Shapes,
    },
    {
      href: "/clients/settings/custom-fields",
      title: isAr ? "الحقول المخصصة" : "Custom Fields",
      desc: isAr
        ? "إضافة حقول مخصصة لتنظيم البيانات الإضافية وعرضها في ملف العميل والقوائم والتقارير."
        : "Add custom fields to structure extra data and reflect it in client profile, listings, and reports.",
      icon: WandSparkles,
    },
    {
      href: "/clients/settings/related-forms",
      title: isAr ? "النماذج المرتبطة" : "Related Forms",
      desc: isAr
        ? "تصميم نماذج قابلة لإعادة الاستخدام لجمع أنواع بيانات متنوعة عبر مراحل العميل."
        : "Design different reusable forms to collect various data types across client pipelines.",
      icon: PencilRuler,
    },
    {
      href: "/clients/settings/portal",
      title: isAr ? "بوابة العميل" : "Client Portal",
      desc: isAr
        ? "التحكم في تجربة العميل من خلال تحديد الإجراءات المسموح بها والمقيدة."
        : "Control the client’s experience by specifying allowed and restricted actions.",
      icon: ShieldCheck,
    },
  ];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <Link
              key={card.href}
              href={card.href}
              className="group rounded-md border border-slate-200 bg-white p-6 shadow-xs transition hover:border-slate-300 hover:shadow-md"
            >
              <Icon className="h-8 w-8 text-slate-900" strokeWidth={2} />
              <h2 className="mt-4 text-lg font-bold text-slate-900 group-hover:text-emerald-700">
                {card.title}
              </h2>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                {card.desc}
              </p>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
