import type { PrintableTemplateConfig } from "@/lib/printable-templates";

export type TemplateModuleTag =
  | "SALES_INVOICE"
  | "PURCHASE_INVOICE"
  | "EXPENSE"
  | "INCOME"
  | "JOURNAL"
  | "REQUISITION"
  | "GENERAL";

export interface CustomPrintableTemplate {
  id: string;
  key: string;
  title: string;
  titleAr: string;
  desc: string;
  descAr: string;
  module: TemplateModuleTag;
  config: PrintableTemplateConfig;
  createdAt: string;
}

export interface PrefilledLineItem {
  description: string;
  qty: number;
  unitPrice: number;
}

export interface PrefilledTemplateItem {
  id: string;
  name: string;
  nameAr: string;
  module: TemplateModuleTag;
  description: string;
  defaultCategory: string;
  defaultTaxType: "EXCLUSIVE" | "INCLUSIVE" | "NO_TAX";
  defaultTaxRate: number;
  defaultPaymentMethod: string;
  defaultCurrency: string;
  defaultNotes: string;
  items: PrefilledLineItem[];
  isDefault: boolean;
  isActive: boolean;
}

export interface EmailTemplateItem {
  id: string;
  name: string;
  nameAr: string;
  eventKey: string;
  subject: string;
  subjectAr: string;
  body: string;
  bodyAr: string;
  isDefault: boolean;
  isActive: boolean;
}

export interface TermsTemplateItem {
  id: string;
  title: string;
  titleAr: string;
  module: "SALES_INVOICE" | "ESTIMATE" | "PURCHASE_INVOICE" | "REFUND" | "GENERAL";
  content: string;
  contentAr: string;
  isDefault: boolean;
  isActive: boolean;
}

export interface ManagedFileItem {
  id: string;
  title: string;
  category: "GENERAL" | "SALES" | "PURCHASES" | "FINANCE" | "ACCOUNTING" | "EMPLOYEES";
  fileName: string;
  mimeType: string;
  size: number;
  dataUrl: string;
  notes: string;
  uploadedAt: string;
}

export interface AutoReminderRuleItem {
  id: string;
  name: string;
  nameAr: string;
  triggerEvent:
    | "INVOICE_DUE_SOON"
    | "INVOICE_OVERDUE"
    | "ESTIMATE_EXPIRING"
    | "BILL_DUE_SOON"
    | "LOW_STOCK"
    | "RECURRING_UPCOMING";
  daysOffset: number;
  channel: "EMAIL" | "IN_APP" | "BOTH";
  emailTemplateId: string;
  recipients: string;
  isActive: boolean;
}

export const DEFAULT_PREFILLED_TEMPLATES: PrefilledTemplateItem[] = [
  {
    id: "pref-sales-std",
    name: "Standard Tax Sales Invoice",
    nameAr: "فاتورة مبيعات ضريبية قياسية",
    module: "SALES_INVOICE",
    description: "Pre-configured B2B/B2C 15% VAT sales invoice template with standard service item.",
    defaultCategory: "Sales Revenue",
    defaultTaxType: "EXCLUSIVE",
    defaultTaxRate: 15,
    defaultPaymentMethod: "BANK_TRANSFER",
    defaultCurrency: "SAR",
    defaultNotes: "Please settle within the agreed payment terms.",
    items: [{ description: "Consulting / Standard Product", qty: 1, unitPrice: 1000 }],
    isDefault: true,
    isActive: true,
  },
  {
    id: "pref-purchase-std",
    name: "Standard Supplier Purchase Invoice",
    nameAr: "فاتورة مشتريات مورد قياسية",
    module: "PURCHASE_INVOICE",
    description: "Pre-configured supplier purchase bill template with 15% input VAT.",
    defaultCategory: "Inventory Purchases",
    defaultTaxType: "EXCLUSIVE",
    defaultTaxRate: 15,
    defaultPaymentMethod: "BANK_TRANSFER",
    defaultCurrency: "SAR",
    defaultNotes: "Supplier goods received at main warehouse.",
    items: [{ description: "Purchased Goods Batch", qty: 10, unitPrice: 100 }],
    isDefault: true,
    isActive: true,
  },
  {
    id: "pref-expense-ops",
    name: "Monthly Office & Utilities Expense",
    nameAr: "مصروف تشغيلي ومرافق شهري",
    module: "EXPENSE",
    description: "Recurring rent, electricity, or internet expense voucher with 15% VAT.",
    defaultCategory: "Utilities & Rent",
    defaultTaxType: "INCLUSIVE",
    defaultTaxRate: 15,
    defaultPaymentMethod: "BANK_TRANSFER",
    defaultCurrency: "SAR",
    defaultNotes: "Monthly operating expense payment.",
    items: [{ description: "Monthly Utilities & Office Rent", qty: 1, unitPrice: 2500 }],
    isDefault: true,
    isActive: true,
  },
  {
    id: "pref-income-misc",
    name: "Direct Service Income Receipt",
    nameAr: "سند إيراد خدمات مباشر",
    module: "INCOME",
    description: "Quick template for miscellaneous or service income receipts.",
    defaultCategory: "Service Income",
    defaultTaxType: "EXCLUSIVE",
    defaultTaxRate: 15,
    defaultPaymentMethod: "CASH",
    defaultCurrency: "SAR",
    defaultNotes: "Direct treasury deposit.",
    items: [{ description: "Service / Advisory Fee", qty: 1, unitPrice: 500 }],
    isDefault: true,
    isActive: true,
  },
  {
    id: "pref-journal-accrual",
    name: "Monthly Depreciation / Accrual Entry",
    nameAr: "قيد تسوية / إهلاك شهري",
    module: "JOURNAL",
    description: "Balanced double-entry template for period-end accruals.",
    defaultCategory: "Period Closing",
    defaultTaxType: "NO_TAX",
    defaultTaxRate: 0,
    defaultPaymentMethod: "JOURNAL",
    defaultCurrency: "SAR",
    defaultNotes: "Monthly period-end adjustment journal.",
    items: [{ description: "Depreciation / Accrual Adjustment", qty: 1, unitPrice: 0 }],
    isDefault: false,
    isActive: true,
  },
  {
    id: "pref-general-req",
    name: "General Document / Voucher Template",
    nameAr: "قالب مستند وسند عام",
    module: "GENERAL",
    description: "Universal starter template for general business memos, requisitions, and notes.",
    defaultCategory: "General",
    defaultTaxType: "NO_TAX",
    defaultTaxRate: 0,
    defaultPaymentMethod: "BANK_TRANSFER",
    defaultCurrency: "SAR",
    defaultNotes: "General workspace template.",
    items: [],
    isDefault: false,
    isActive: true,
  },
];

export const DEFAULT_EMAIL_TEMPLATES: EmailTemplateItem[] = [
  {
    id: "eml-invoice-sent",
    name: "Sales Invoice Notification",
    nameAr: "إشعار إصدار فاتورة مبيعات",
    eventKey: "INVOICE_CREATED",
    subject: "Invoice {invoice_number} from {company_name}",
    subjectAr: "فاتورة مبيعات رقم {invoice_number} من {company_name}",
    body: "Dear {client_name},\n\nPlease find attached your invoice {invoice_number} for {total} {currency}, due on {due_date}.\n\nThank you for your business,\n{company_name}",
    bodyAr: "عزيزي {client_name}،\n\nمرفق لكم فاتورة رقم {invoice_number} بمبلغ {total} {currency} وتاريخ استحقاق {due_date}.\n\nمع تحيات {company_name}",
    isDefault: true,
    isActive: true,
  },
  {
    id: "eml-payment-overdue",
    name: "Overdue Payment Reminder",
    nameAr: "تذكير بفاتورة متأخرة السداد",
    eventKey: "INVOICE_OVERDUE",
    subject: "Payment Reminder: Invoice {invoice_number} is Overdue",
    subjectAr: "تذكير سداد: الفاتورة رقم {invoice_number} متأخرة",
    body: "Dear {client_name},\n\nThis is a friendly reminder that invoice {invoice_number} ({total} {currency}) was due on {due_date}. Please let us know if payment has already been sent.\n\nRegards,\n{company_name}",
    bodyAr: "عزيزي {client_name}،\n\nنود تذكيركم بأن الفاتورة رقم {invoice_number} بمبلغ {total} {currency} قد استحق سدادها بتاريخ {due_date}.\n\nشاكرين تعاونكم،\n{company_name}",
    isDefault: true,
    isActive: true,
  },
  {
    id: "eml-purchase-order",
    name: "Purchase Invoice / Order to Supplier",
    nameAr: "إرسال فاتورة / أمر شراء للمورد",
    eventKey: "PURCHASE_CREATED",
    subject: "Purchase Document {document_number} — {company_name}",
    subjectAr: "مستند مشتريات رقم {document_number} — {company_name}",
    body: "Dear {supplier_name},\n\nPlease review our purchase document {document_number} totaling {total} {currency}.\n\nBest regards,\n{company_name}",
    bodyAr: "السادة {supplier_name}،\n\nيرجى مراجعة مستند المشتريات رقم {document_number} بإجمالي {total} {currency}.\n\nمع التحية،\n{company_name}",
    isDefault: false,
    isActive: true,
  },
  {
    id: "eml-payment-receipt",
    name: "Payment Received Confirmation",
    nameAr: "تأكيد استلام دفعة مالية",
    eventKey: "PAYMENT_RECEIVED",
    subject: "Payment Receipt {payment_number} — Thank You",
    subjectAr: "إيصال استلام دفعة رقم {payment_number}",
    body: "Dear {client_name},\n\nWe have received your payment of {amount} {currency} (Ref: {payment_number}).\n\nThank you,\n{company_name}",
    bodyAr: "عزيزي {client_name}،\n\nتم استلام دفعتكم بمبلغ {amount} {currency} (مرجع: {payment_number}).\n\nشكراً لتعاملكم معنا،\n{company_name}",
    isDefault: true,
    isActive: true,
  },
  {
    id: "eml-general-notice",
    name: "General Business Notification",
    nameAr: "إشعار عام",
    eventKey: "GENERAL",
    subject: "Notification from {company_name}",
    subjectAr: "إشعار من {company_name}",
    body: "Hello {recipient_name},\n\n{message}\n\nBest regards,\n{company_name}",
    bodyAr: "مرحباً {recipient_name}،\n\n{message}\n\nمع التحية،\n{company_name}",
    isDefault: false,
    isActive: true,
  },
];

export const DEFAULT_TERMS_TEMPLATES: TermsTemplateItem[] = [
  {
    id: "trm-sales-std",
    title: "Standard Sales Invoice Terms",
    titleAr: "شروط وأحكام فواتير المبيعات القياسية",
    module: "SALES_INVOICE",
    content: "1. Payment is due within 30 days from the invoice issue date.\n2. All prices include applicable VAT unless explicitly noted.\n3. Please quote the invoice number on all bank transfers.",
    contentAr: "1. يستحق السداد خلال 30 يوماً من تاريخ إصدار الفاتورة.\n2. تشمل الأسعار ضريبة القيمة المضافة المطبقة ما لم يُذكر خلاف ذلك.\n3. يرجى كتابة رقم الفاتورة عند التحويل البنكي.",
    isDefault: true,
    isActive: true,
  },
  {
    id: "trm-estimate-std",
    title: "Standard Quotation Validity Terms",
    titleAr: "شروط صلاحية عروض الأسعار",
    module: "ESTIMATE",
    content: "This quotation is valid for 15 days from the date of issue. Delivery schedule begins upon written confirmation and advance deposit.",
    contentAr: "يسري عرض السعر هذا لمدة 15 يوماً من تاريخ الإصدار، ويبدأ التنفيذ بعد التعميد وسداد الدفعة المقدمة.",
    isDefault: true,
    isActive: true,
  },
  {
    id: "trm-purchase-std",
    title: "Standard Purchase & Receiving Terms",
    titleAr: "شروط المشتريات والاستلام",
    module: "PURCHASE_INVOICE",
    content: "All goods are subject to warehouse inspection upon delivery. Damaged or non-conforming items will be returned with a Debit Note.",
    contentAr: "تخضع جميع الأصناف للفحص عند الاستلام في المستودع، ويُصدر إشعار مدين لأي أصناف تالفة أو غير مطابقة.",
    isDefault: true,
    isActive: true,
  },
  {
    id: "trm-general-std",
    title: "General Commercial Terms",
    titleAr: "الشروط التجارية العامة",
    module: "GENERAL",
    content: "All disputes shall be resolved amicably in accordance with applicable commercial regulations.",
    contentAr: "تُحل جميع النزاعات ودياً وفق الأنظمة التجارية المعمول بها.",
    isDefault: false,
    isActive: true,
  },
];

export const DEFAULT_REMINDER_RULES: AutoReminderRuleItem[] = [
  {
    id: "rem-due-soon",
    name: "Upcoming Invoice Due (-3 Days)",
    nameAr: "تذكير قبل استحقاق الفاتورة (3 أيام)",
    triggerEvent: "INVOICE_DUE_SOON",
    daysOffset: -3,
    channel: "BOTH",
    emailTemplateId: "eml-invoice-sent",
    recipients: "Client Email",
    isActive: true,
  },
  {
    id: "rem-overdue-7",
    name: "Overdue Invoice Follow-up (+7 Days)",
    nameAr: "متابعة فاتورة متأخرة (7 أيام)",
    triggerEvent: "INVOICE_OVERDUE",
    daysOffset: 7,
    channel: "EMAIL",
    emailTemplateId: "eml-payment-overdue",
    recipients: "Client Email & Finance",
    isActive: true,
  },
  {
    id: "rem-bill-due",
    name: "Supplier Bill Due Notice (-2 Days)",
    nameAr: "تنبيه استحقاق فاتورة مورد (يومان)",
    triggerEvent: "BILL_DUE_SOON",
    daysOffset: -2,
    channel: "IN_APP",
    emailTemplateId: "eml-purchase-order",
    recipients: "Finance & Purchasing",
    isActive: true,
  },
  {
    id: "rem-low-stock",
    name: "Low Stock Reorder Alert",
    nameAr: "تنبيه انخفاض المخزون لإعادة الطلب",
    triggerEvent: "LOW_STOCK",
    daysOffset: 0,
    channel: "IN_APP",
    emailTemplateId: "eml-general-notice",
    recipients: "Warehouse Manager",
    isActive: true,
  },
];

export interface TemplateSettingsPayload {
  customPrintable: CustomPrintableTemplate[];
  prefilled: PrefilledTemplateItem[];
  email: EmailTemplateItem[];
  terms: TermsTemplateItem[];
  files: ManagedFileItem[];
  reminders: AutoReminderRuleItem[];
}

export function readTemplateSettings(raw: unknown): TemplateSettingsPayload {
  const obj =
    raw && typeof raw === "object" && !Array.isArray(raw)
      ? (raw as Record<string, unknown>)
      : {};

  return {
    customPrintable: Array.isArray(obj.customPrintable)
      ? (obj.customPrintable as CustomPrintableTemplate[])
      : [],
    prefilled: Array.isArray(obj.prefilled)
      ? (obj.prefilled as PrefilledTemplateItem[])
      : [...DEFAULT_PREFILLED_TEMPLATES],
    email: Array.isArray(obj.email)
      ? (obj.email as EmailTemplateItem[])
      : [...DEFAULT_EMAIL_TEMPLATES],
    terms: Array.isArray(obj.terms)
      ? (obj.terms as TermsTemplateItem[])
      : [...DEFAULT_TERMS_TEMPLATES],
    files: Array.isArray(obj.files) ? (obj.files as ManagedFileItem[]) : [],
    reminders: Array.isArray(obj.reminders)
      ? (obj.reminders as AutoReminderRuleItem[])
      : [...DEFAULT_REMINDER_RULES],
  };
}
