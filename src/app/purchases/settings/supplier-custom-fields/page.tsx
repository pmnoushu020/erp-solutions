"use client";

import React from "react";
import { CustomFieldsBuilder } from "@/components/CustomFieldsBuilder";
import { useLanguage } from "@/components/LanguageProvider";

export default function SupplierCustomFieldsPage() {
  const { locale } = useLanguage();
  const isAr = locale === "ar";

  return (
    <CustomFieldsBuilder
      apiUrl="/api/purchases/settings/supplier-custom-fields"
      backHref="/purchases/settings"
      backLabel={
        isAr ? "العودة إلى إعدادات المشتريات" : "Back to Purchase Settings"
      }
      defaultTitle="Supplier More Information"
      defaultTitleAr="معلومات إضافية للمورد"
      savedMessage="Supplier custom fields saved."
      savedMessageAr="تم حفظ الحقول المخصصة للمورد بنجاح."
    />
  );
}
