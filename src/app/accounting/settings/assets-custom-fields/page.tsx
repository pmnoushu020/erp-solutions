"use client";

import React from "react";
import { CustomFieldsBuilder } from "@/components/CustomFieldsBuilder";
import { useLanguage } from "@/components/LanguageProvider";

export default function AssetsCustomFieldsPage() {
  const { locale } = useLanguage();
  const isAr = locale === "ar";

  return (
    <CustomFieldsBuilder
      apiUrl="/api/accounting/settings/assets-custom-fields"
      backHref="/accounting/settings"
      backLabel={
        isAr ? "العودة إلى إعدادات المحاسبة" : "Back to Accounting Settings"
      }
      defaultTitle="Asset More Information"
      defaultTitleAr="معلومات إضافية للأصل"
      savedMessage="Assets custom fields saved."
      savedMessageAr="تم حفظ الحقول المخصصة للأصول بنجاح."
    />
  );
}
