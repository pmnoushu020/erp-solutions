"use client";

import React from "react";
import { CustomFieldsBuilder } from "@/components/CustomFieldsBuilder";
import { useLanguage } from "@/components/LanguageProvider";

export default function ClientCustomFieldsPage() {
  const { locale } = useLanguage();
  const isAr = locale === "ar";

  return (
    <CustomFieldsBuilder
      apiUrl="/api/client-settings/custom-fields"
      backHref="/clients/settings"
      backLabel={
        isAr ? "العودة لإعدادات العملاء" : "Back to Client Settings"
      }
      defaultTitle="Client More Information"
      defaultTitleAr="معلومات إضافية للعميل"
      savedMessage="Client custom fields saved."
      savedMessageAr="تم حفظ الحقول المخصصة للعميل بنجاح."
    />
  );
}
