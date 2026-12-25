export interface ModuleDefinition {
  id: string;
  area: "sales" | "ai" | "hr";
  nameEn: string;
  nameAr: string;
  descriptionEn: string;
  descriptionAr: string;
  implemented: boolean;
  optionalToggle?: boolean;
}

export const SAAS_MODULE_REGISTRY: ModuleDefinition[] = [
  {
    id: "sales.invoicing",
    area: "sales",
    nameEn: "Invoicing & Clients",
    nameAr: "الفوترة والعملاء",
    descriptionEn: "Create invoices, manage invoices, clients directory, and new client onboarding.",
    descriptionAr: "إنشاء الفواتير، إدارة الفواتير، دليل العملاء، وإضافة عميل جديد.",
    implemented: true,
  },
  {
    id: "ai.assistant",
    area: "ai",
    nameEn: "AI Assistant (Claude · Gemini · GPT)",
    nameAr: "المساعد الذكي (Claude · Gemini · GPT)",
    descriptionEn: "Optional SaaS add-on: grant customers/users AI model access to purchase credits and query account & app data.",
    descriptionAr: "إضافة اختيارية للنظام: منح العملاء والمستخدمين صلاحية شراء نقاط AI والاستعلام عن الحسابات والتطبيق.",
    implemented: true,
    optionalToggle: true,
  },
  {
    id: "hr.payroll",
    area: "hr",
    nameEn: "HR & Payroll (Premium)",
    nameAr: "الموارد البشرية والرواتب (بريميوم)",
    descriptionEn: "Optional Premium SaaS add-on: salary structures & payslips, monthly pay runs, employee payments, expense claims, and beneficiaries.",
    descriptionAr: "إضافة بريميوم اختيارية: هياكل الرواتب وكشوف المرتبات، مسيرات الرواتب الشهرية، مدفوعات الموظفين، المطالبات، والمستفيدون.",
    implemented: true,
    optionalToggle: true,
  },
  {
    id: "sales.pos",
    area: "sales",
    nameEn: "POS (Point of Sale)",
    nameAr: "نقاط البيع (POS)",
    descriptionEn: "Fast retail checkout and receipt printing (next in roadmap).",
    descriptionAr: "نقطة البيع السريعة وطباعة الإيصالات (المرحلة القادمة).",
    implemented: false,
  },
  {
    id: "sales.offers",
    area: "sales",
    nameEn: "Offers & Quotations",
    nameAr: "العروض والتسعيرات",
    descriptionEn: "Customer quotations and promotional offers.",
    descriptionAr: "عروض الأسعار والعروض الترويجية للعملاء.",
    implemented: false,
  },
  {
    id: "sales.installment",
    area: "sales",
    nameEn: "Installments",
    nameAr: "الأقساط",
    descriptionEn: "Scheduled installment payment plans.",
    descriptionAr: "خطط وجدولة الدفعات والأقساط.",
    implemented: false,
  },
  {
    id: "sales.commission",
    area: "sales",
    nameEn: "Sales Commission",
    nameAr: "عمولات المبيعات",
    descriptionEn: "Salesperson commission rules and payouts.",
    descriptionAr: "قواعد واحتساب عمولات مندوبي المبيعات.",
    implemented: false,
  },
  {
    id: "sales.ksa_invoicing",
    area: "sales",
    nameEn: "KSA ZATCA E-Invoicing",
    nameAr: "الفوترة الإلكترونية السعودية (زاتكا)",
    descriptionEn: "ZATCA Phase 1 & 2 QR / XML compliance app.",
    descriptionAr: "التكامل مع متطلبات هيئة الزكاة والضريبة والجمارك.",
    implemented: false,
  },
];
