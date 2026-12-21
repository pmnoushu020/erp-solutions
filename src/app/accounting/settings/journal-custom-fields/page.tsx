"use client";

import React from "react";
import { CustomFieldsBuilder } from "@/components/CustomFieldsBuilder";
import { useLanguage } from "@/components/LanguageProvider";

export default function JournalCustomFieldsPage() {
  const { locale } = useLanguage();
  const isAr = locale === "ar";

  return (
    <CustomFieldsBuilder
      apiUrl="/api/accounting/settings/journal-custom-fields"
      backHref="/accounting/settings"
      backLabel={
        isAr ? "العودة إلى إعدادات المحاسبة" : "Back to Accounting Settings"
      }
      defaultTitle="Journal Entry More Information"
      defaultTitleAr="معلومات إضافية لقيد اليومية"
      savedMessage="Journal custom fields saved."
      savedMessageAr="تم حفظ الحقول المخصصة للقيود بنجاح."
    />
  );
}
