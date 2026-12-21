export const PRINTABLE_TEMPLATE_KEYS = [
  "invoices-estimates",
  "purchase-invoices",
  "expenses",
  "incomes",
  "client-payments",
  "supplier-payments",
  "requisitions",
  "stocktakings",
  "product-label",
  "clients",
  "journals",
  "credit-notes",
  "debit-notes",
  "treasury-transfer",
  "delivery-note",
  "employee-profile",
  "general-voucher",
] as const;

export type PrintableTemplateKey = (typeof PRINTABLE_TEMPLATE_KEYS)[number];

export type TemplateLayoutStyle = "CLASSIC" | "MODERN" | "MINIMAL";
export type TemplatePaperSize =
  | "A4"
  | "A5"
  | "LETTER"
  | "THERMAL_80"
  | "LABEL_50X30";
export type TemplateOrientation = "PORTRAIT" | "LANDSCAPE";
export type TemplateFontSize = "SMALL" | "MEDIUM" | "LARGE";

export interface PrintableTemplateConfig {
  layout: TemplateLayoutStyle;
  paperSize: TemplatePaperSize;
  orientation: TemplateOrientation;
  fontSize: TemplateFontSize;
  accentColor: string;
  marginsMm: number;
  copies: number;
  headerTitle: string;
  headerTitleAr: string;
  subTitle: string;
  subTitleAr: string;
  footerNote: string;
  footerNoteAr: string;
  showLogo: boolean;
  showQrCode: boolean;
  showVatNumber: boolean;
  showCrNumber: boolean;
  showCompanyAddress: boolean;
  showTimestamps: boolean;
  showSignatures: boolean;
  showNotes: boolean;
  showLineDetails: boolean;
}

export interface PrintableTemplateDefinition {
  key: PrintableTemplateKey;
  title: string;
  titleAr: string;
  desc: string;
  descAr: string;
  defaultConfig: PrintableTemplateConfig;
}

function baseConfig(
  overrides: Partial<PrintableTemplateConfig> &
    Pick<
      PrintableTemplateConfig,
      "headerTitle" | "headerTitleAr" | "subTitle" | "subTitleAr" | "footerNote" | "footerNoteAr"
    >
): PrintableTemplateConfig {
  return {
    layout: "CLASSIC",
    paperSize: "A4",
    orientation: "PORTRAIT",
    fontSize: "MEDIUM",
    accentColor: "#059669",
    marginsMm: 12,
    copies: 1,
    showLogo: true,
    showQrCode: true,
    showVatNumber: true,
    showCrNumber: true,
    showCompanyAddress: true,
    showTimestamps: true,
    showSignatures: true,
    showNotes: true,
    showLineDetails: true,
    ...overrides,
  };
}

export const PRINTABLE_TEMPLATES: PrintableTemplateDefinition[] = [
  {
    key: "invoices-estimates",
    title: "Invoices & Estimates",
    titleAr: "الفواتير وعروض الأسعار",
    desc: "Customize print templates for client invoices and estimates.",
    descAr: "تخصيص قوالب الطباعة لفواتير العملاء وعروض الأسعار.",
    defaultConfig: baseConfig({
      headerTitle: "Tax Invoice",
      headerTitleAr: "فاتورة ضريبية",
      subTitle: "Sales Invoice & Estimate Document",
      subTitleAr: "مستند فاتورة المبيعات وعرض السعر",
      footerNote: "Thank you for your business.",
      footerNoteAr: "شكراً لتعاملكم معنا.",
    }),
  },
  {
    key: "purchase-invoices",
    title: "Purchase Invoices",
    titleAr: "فواتير المشتريات",
    desc: "Configure print templates for purchase invoices.",
    descAr: "تهيئة قوالب الطباعة لفواتير المشتريات.",
    defaultConfig: baseConfig({
      headerTitle: "Purchase Invoice",
      headerTitleAr: "فاتورة مشتريات",
      subTitle: "Supplier Bill & Procurement Record",
      subTitleAr: "فاتورة المورد وسجل المشتريات",
      footerNote: "Authorized procurement record.",
      footerNoteAr: "مستند مشتريات معتمد.",
    }),
  },
  {
    key: "expenses",
    title: "Expenses",
    titleAr: "المصروفات",
    desc: "Manage print templates for expense vouchers and transaction records.",
    descAr: "إدارة قوالب الطباعة لسندات الصرف وسجلات المصروفات.",
    defaultConfig: baseConfig({
      headerTitle: "Expense Voucher",
      headerTitleAr: "سند صرف مصروفات",
      subTitle: "Operating Expense & Payment Record",
      subTitleAr: "سجل المصروفات التشغيلية وسند الصرف",
      footerNote: "Approved by Finance Department.",
      footerNoteAr: "معتمد من الإدارة المالية.",
      showQrCode: false,
    }),
  },
  {
    key: "incomes",
    title: "Incomes",
    titleAr: "الإيرادات",
    desc: "Manage print templates for income receipts and transaction records.",
    descAr: "إدارة قوالب الطباعة لإيصالات الإيرادات وسجلات المعاملات.",
    defaultConfig: baseConfig({
      headerTitle: "Income Receipt",
      headerTitleAr: "إيصال إيرادات",
      subTitle: "Treasury Deposit & Revenue Voucher",
      subTitleAr: "إيصال استلام وإيداع إيرادات",
      footerNote: "Received with thanks.",
      footerNoteAr: "تم الاستلام مع الشكر.",
      showQrCode: false,
    }),
  },
  {
    key: "client-payments",
    title: "Client Payments",
    titleAr: "مدفوعات العملاء",
    desc: "Configure print templates for client payment receipts and records.",
    descAr: "تهيئة قوالب الطباعة لإيصالات وسجلات مدفوعات العملاء.",
    defaultConfig: baseConfig({
      headerTitle: "Client Payment Receipt",
      headerTitleAr: "سند قبض عميل",
      subTitle: "Payment Allocation & Balance Receipt",
      subTitleAr: "إيصال تحصيل دفعة عميل",
      footerNote: "Official payment receipt.",
      footerNoteAr: "إيصال سداد رسمي.",
    }),
  },
  {
    key: "supplier-payments",
    title: "Supplier Payments",
    titleAr: "مدفوعات الموردين",
    desc: "Configure print templates for supplier payment vouchers and records.",
    descAr: "تهيئة قوالب الطباعة لسندات وسجلات مدفوعات الموردين.",
    defaultConfig: baseConfig({
      headerTitle: "Supplier Payment Voucher",
      headerTitleAr: "سند صرف مورد",
      subTitle: "Outgoing Vendor Settlement Voucher",
      subTitleAr: "سند سداد مستحقات المورد",
      footerNote: "Settled against supplier ledger.",
      footerNoteAr: "تمت التسوية مع حساب المورد.",
      showQrCode: false,
    }),
  },
  {
    key: "requisitions",
    title: "Requisitions",
    titleAr: "طلبات المخزون",
    desc: "Configure print templates for requisition requests and approvals.",
    descAr: "تهيئة قوالب الطباعة لطلبات المخزون والموافقات.",
    defaultConfig: baseConfig({
      headerTitle: "Stock Requisition",
      headerTitleAr: "إذن صرف / طلب مخزون",
      subTitle: "Warehouse Transfer & Approval Sheet",
      subTitleAr: "نموذج طلب واعتماد حركة المخزون",
      footerNote: "Requires warehouse supervisor sign-off.",
      footerNoteAr: "يتطلب اعتماد مشرف المستودع.",
      showQrCode: false,
    }),
  },
  {
    key: "stocktakings",
    title: "Stocktakings",
    titleAr: "الجرد المخزني",
    desc: "Manage print templates for inventory count sheets.",
    descAr: "إدارة قوالب الطباعة لكشوف جرد المخزون.",
    defaultConfig: baseConfig({
      headerTitle: "Stocktaking Count Sheet",
      headerTitleAr: "كشف الجرد المخزني",
      subTitle: "Physical Inventory Audit & Variance Sheet",
      subTitleAr: "ورقة مطابقة الجرد الفعلي والكميات",
      footerNote: "Verify physical counts before posting.",
      footerNoteAr: "يرجى مراجعة الكميات الفعلية قبل الترحيل.",
      showQrCode: false,
    }),
  },
  {
    key: "product-label",
    title: "Product Label",
    titleAr: "ملصق المنتج",
    desc: "Design and print product labels and barcodes.",
    descAr: "تصميم وطباعة ملصقات المنتجات والباركود.",
    defaultConfig: baseConfig({
      layout: "MINIMAL",
      paperSize: "LABEL_50X30",
      orientation: "LANDSCAPE",
      fontSize: "SMALL",
      marginsMm: 3,
      headerTitle: "Product Label",
      headerTitleAr: "ملصق المنتج",
      subTitle: "SKU & Retail Barcode Tag",
      subTitleAr: "بطاقة الصنف والباركود",
      footerNote: "VAT Inclusive",
      footerNoteAr: "شامل الضريبة",
      showQrCode: false,
      showVatNumber: false,
      showCrNumber: false,
      showCompanyAddress: false,
      showTimestamps: false,
      showSignatures: false,
      showNotes: false,
    }),
  },
  {
    key: "clients",
    title: "Clients",
    titleAr: "العملاء",
    desc: "Customize print templates for client data and account information.",
    descAr: "تخصيص قوالب الطباعة لبيانات العملاء ومعلومات الحساب.",
    defaultConfig: baseConfig({
      headerTitle: "Client Statement & Profile",
      headerTitleAr: "كشف حساب وبيانات العميل",
      subTitle: "Account Summary & Contact Details",
      subTitleAr: "ملخص الحساب والبيانات الأساسية",
      footerNote: "Confidential client account statement.",
      footerNoteAr: "كشف حساب سري خاص بالعميل.",
      showQrCode: false,
      showSignatures: false,
    }),
  },
  {
    key: "journals",
    title: "Journals",
    titleAr: "القيود اليومية",
    desc: "Customize print templates for journal entries and accounting records.",
    descAr: "تخصيص قوالب الطباعة للقيود اليومية والسجلات المحاسبية.",
    defaultConfig: baseConfig({
      headerTitle: "Journal Entry Voucher",
      headerTitleAr: "سند قيد يومية",
      subTitle: "General Ledger Debit & Credit Posting",
      subTitleAr: "قيد محاسبي في دفتر الأستاذ العام",
      footerNote: "Balanced double-entry accounting record.",
      footerNoteAr: "قيد محاسبي متوازن ومعتمد.",
      showQrCode: false,
    }),
  },
  {
    key: "credit-notes",
    title: "Credit Notes",
    titleAr: "الإشعارات الدائنة",
    desc: "Customize print templates for sales credit notes and tax adjustments.",
    descAr: "تخصيص قوالب الطباعة للإشعارات الدائنة وتعديلات الضريبة.",
    defaultConfig: baseConfig({
      headerTitle: "Credit Note",
      headerTitleAr: "إشعار دائن",
      subTitle: "Sales Return & Credit Adjustment",
      subTitleAr: "مستند إشعار دائن وتعديل مبيعات",
      footerNote: "Issued against original tax invoice.",
      footerNoteAr: "صادر مقابل الفاتورة الضريبية الأصلية.",
    }),
  },
  {
    key: "debit-notes",
    title: "Debit Notes",
    titleAr: "الإشعارات المدينة",
    desc: "Configure print templates for supplier debit notes.",
    descAr: "تهيئة قوالب الطباعة للإشعارات المدينة للموردين.",
    defaultConfig: baseConfig({
      headerTitle: "Debit Note",
      headerTitleAr: "إشعار مدين",
      subTitle: "Supplier Debit Adjustment & Return",
      subTitleAr: "مستند إشعار مدين للمورد",
      footerNote: "Deducted from supplier balance.",
      footerNoteAr: "مخصوم من رصيد المورد.",
      showQrCode: false,
    }),
  },
  {
    key: "treasury-transfer",
    title: "Treasury Transfers",
    titleAr: "تحويلات الخزائن",
    desc: "Configure voucher templates for internal treasury and bank transfers.",
    descAr: "تهيئة قوالب سندات التحويل بين الخزائن والحسابات البنكية.",
    defaultConfig: baseConfig({
      headerTitle: "Treasury Transfer Voucher",
      headerTitleAr: "سند تحويل خزينة",
      subTitle: "Internal Cash & Bank Account Transfer",
      subTitleAr: "مستند تحويل بين الخزائن والحسابات البنكية",
      footerNote: "Verified by Treasury Supervisor.",
      footerNoteAr: "معتمد من مسؤول الخزينة.",
      showQrCode: false,
    }),
  },
  {
    key: "delivery-note",
    title: "Delivery Notes",
    titleAr: "سندات التسليم",
    desc: "Dispatch slips and delivery receipts for fulfilled orders.",
    descAr: "نماذج وسندات تسليم البضائع والطلبات للعملاء.",
    defaultConfig: baseConfig({
      headerTitle: "Delivery Note",
      headerTitleAr: "سند تسليم بضاعة",
      subTitle: "Goods Dispatch & Customer Receipt",
      subTitleAr: "إثبات تسليم البضائع للعميل",
      footerNote: "Received in good order and condition.",
      footerNoteAr: "تم الاستلام بحالة سليمة وكاملة.",
      showQrCode: false,
    }),
  },
  {
    key: "employee-profile",
    title: "Employee & Payroll",
    titleAr: "الموظفين والرواتب",
    desc: "Employee dossier, assignment slip, and monthly salary statement.",
    descAr: "بطاقة الموظف وكشف الراتب الشهري وتعيينات العهدة.",
    defaultConfig: baseConfig({
      headerTitle: "Employee & Payroll Statement",
      headerTitleAr: "بيان موظف / مسير راتب",
      subTitle: "Staff Profile & Salary Summary",
      subTitleAr: "ملخص بيانات الموظف والراتب",
      footerNote: "HR & Payroll Confidential Record.",
      footerNoteAr: "مستند سري خاص بالموارد البشرية والرواتب.",
      showQrCode: false,
    }),
  },
  {
    key: "general-voucher",
    title: "General Document Template",
    titleAr: "قالب مستند عام",
    desc: "All-purpose general business template for memos, official letters, and custom vouchers.",
    descAr: "قالب عام متعدد الاستخدامات للمذكرات والخطابات الرسمية والسندات المخصصة.",
    defaultConfig: baseConfig({
      headerTitle: "Official Business Document",
      headerTitleAr: "مستند رسمي عام",
      subTitle: "General ERP Print Template",
      subTitleAr: "قالب طباعة عام قابل للتخصيص",
      footerNote: "Generated by ERP Solutions.",
      footerNoteAr: "صادر عن نظام حلول ERP.",
      showQrCode: false,
    }),
  },
];

const TEMPLATE_MAP = new Map<PrintableTemplateKey, PrintableTemplateDefinition>(
  PRINTABLE_TEMPLATES.map((item) => [item.key, item])
);

export function isPrintableTemplateKey(value: string): value is PrintableTemplateKey {
  return TEMPLATE_MAP.has(value as PrintableTemplateKey);
}

export function getPrintableTemplateDefinition(
  key: string
): PrintableTemplateDefinition | null {
  return TEMPLATE_MAP.get(key as PrintableTemplateKey) ?? null;
}

export function mergeTemplateConfig(
  key: PrintableTemplateKey,
  raw?: unknown
): PrintableTemplateConfig {
  const def = TEMPLATE_MAP.get(key)!;
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return { ...def.defaultConfig };
  }
  const obj = raw as Partial<PrintableTemplateConfig>;
  return {
    ...def.defaultConfig,
    ...obj,
    marginsMm:
      typeof obj.marginsMm === "number" && Number.isFinite(obj.marginsMm)
        ? Math.max(0, Math.min(40, obj.marginsMm))
        : def.defaultConfig.marginsMm,
    copies:
      typeof obj.copies === "number" && Number.isFinite(obj.copies)
        ? Math.max(1, Math.min(20, Math.round(obj.copies)))
        : def.defaultConfig.copies,
  };
}

export function readFinancePrintableTemplates(
  financeSettings: unknown
): Record<PrintableTemplateKey, PrintableTemplateConfig> {
  const root =
    financeSettings &&
    typeof financeSettings === "object" &&
    !Array.isArray(financeSettings)
      ? (financeSettings as Record<string, unknown>)
      : {};
  const savedMap =
    root.printableTemplates &&
    typeof root.printableTemplates === "object" &&
    !Array.isArray(root.printableTemplates)
      ? (root.printableTemplates as Record<string, unknown>)
      : {};

  const result = {} as Record<PrintableTemplateKey, PrintableTemplateConfig>;
  for (const item of PRINTABLE_TEMPLATES) {
    result[item.key] = mergeTemplateConfig(item.key, savedMap[item.key]);
  }
  return result;
}
