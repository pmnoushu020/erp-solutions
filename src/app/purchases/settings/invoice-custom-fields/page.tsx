"use client";

import React from "react";
import { CustomFieldsBuilder } from "@/components/CustomFieldsBuilder";
import { useLanguage } from "@/components/LanguageProvider";

export default function PurchaseInvoiceCustomFieldsPage() {
  const { locale } = useLanguage();
  const isAr = locale === "ar";

  return (
    <CustomFieldsBuilder
      apiUrl="/api/purchases/settings/invoice-custom-fields"
      backHref="/purchases/settings"
      backLabel={
        isAr ? "العودة إلى إعدادات المشتريات" : "Back to Purchase Settings"
      }
      defaultTitle="Purchase Invoice More Information"
      defaultTitleAr="معلومات إضافية لفاتورة المشتريات"
      savedMessage="Purchase invoice custom fields saved."
      savedMessageAr="تم حفظ الحقول المخصصة لفاتورة المشتريات بنجاح."
    />
  );
}
