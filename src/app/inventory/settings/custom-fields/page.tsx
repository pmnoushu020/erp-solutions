"use client";

import React from "react";
import { CustomFieldsBuilder } from "@/components/CustomFieldsBuilder";
import { useLanguage } from "@/components/LanguageProvider";

export default function InventoryCustomFieldsPage() {
  const { locale } = useLanguage();
  const isAr = locale === "ar";

  return (
    <CustomFieldsBuilder
      apiUrl="/api/inventory/settings/custom-fields"
      backHref="/inventory/settings"
      backLabel={
        isAr
          ? "العودة إلى إعدادات المخزون والمنتجات"
          : "Back to Inventory Settings"
      }
      defaultTitle="Inventory More Information"
      defaultTitleAr="معلومات إضافية للمخزون"
      savedMessage="Inventory custom fields saved."
      savedMessageAr="تم حفظ الحقول المخصصة للمخزون بنجاح."
    />
  );
}
