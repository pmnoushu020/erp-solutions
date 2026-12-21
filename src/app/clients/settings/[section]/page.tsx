"use client";

import React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { Clock, ArrowLeft } from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";

export default function ClientSettingsSectionPlaceholderPage() {
  const { locale, t } = useLanguage();
  const isAr = locale === "ar";
  const params = useParams<{ section: string }>();
  const section = params?.section ?? "";

  const map: Record<string, { title: string; desc: string }> = {
    categories: {
      title: isAr ? "التصنيفات" : "Categories",
      desc: isAr
        ? "إنشاء وتنظيم تصنيفات العملاء لإدارة أسهل وأفضل."
        : "Create and organize categories for better and easier clients management.",
    },
    "custom-fields": {
      title: isAr ? "الحقول المخصصة" : "Custom Fields",
      desc: isAr
        ? "إضافة حقول مخصصة لتنظيم البيانات الإضافية وعرضها في ملف العميل والقوائم والتقارير."
        : "Add custom fields to structure extra data and reflect it in client profile, listings, and reports.",
    },
    "related-forms": {
      title: isAr ? "النماذج المرتبطة" : "Related Forms",
      desc: isAr
        ? "تصميم نماذج قابلة لإعادة الاستخدام لجمع أنواع بيانات متنوعة عبر مراحل العميل."
        : "Design different reusable forms to collect various data types across client pipelines.",
    },
    portal: {
      title: isAr ? "بوابة العميل" : "Client Portal",
      desc: isAr
        ? "التحكم في تجربة العميل من خلال تحديد الإجراءات المسموح بها والمقيدة."
        : "Control the client’s experience by specifying allowed and restricted actions.",
    },
  };

  const info = map[section] ?? {
    title: t.nav.clientSettings,
    desc: t.salesHub.pendingModuleDesc,
  };

  return (
    <div className="mx-auto max-w-xl rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-xs">
      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-amber-50 text-amber-600">
        <Clock className="h-6 w-6" />
      </div>
      <h1 className="mt-4 text-xl font-bold text-slate-900">{info.title}</h1>
      <p className="mt-2 text-sm text-slate-500">{info.desc}</p>
      <p className="mt-2 text-xs font-medium text-slate-400">
        {t.salesHub.pendingModuleDesc}
      </p>
      <Link
        href="/clients/settings"
        className="mt-6 inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"
      >
        <ArrowLeft className="h-4 w-4 rtl:rotate-180" />
        <span>
          {isAr ? "العودة لإعدادات العملاء" : "Back to Client Settings"}
        </span>
      </Link>
    </div>
  );
}
