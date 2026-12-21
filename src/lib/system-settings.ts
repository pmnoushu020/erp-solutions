export interface BusinessDetailsConfig {
  name: string;
  nameAr: string;
  vatNumber: string;
  crNumber: string;
  industry: string;
  email: string;
  phone: string;
  website: string;
  address: string;
  city: string;
  country: string;
  postalCode: string;
  logoDataUrl: string;
}

export interface SystemConfigPayload {
  defaultCurrency: string;
  defaultLanguage: string;
  timezone: string;
  dateFormat: "DD/MM/YYYY" | "YYYY-MM-DD" | "MM/DD/YYYY";
  fiscalYearStartMonth: number;
  defaultPaymentTerms: number;
  decimalPlaces: number;
  invoicePreviewBeforeSave: boolean;
  enableMultiCurrency: boolean;
}

export interface AdminProfileConfig {
  fullName: string;
  email: string;
  phone: string;
  jobTitle: string;
  preferredLanguage: string;
  emailNotifications: boolean;
  twoFactorEnabled: boolean;
}

export interface SmtpConfig {
  enabled: boolean;
  driver: "SMTP" | "SENDGRID" | "MAILGUN" | "SES";
  host: string;
  port: number;
  encryption: "TLS" | "SSL" | "NONE";
  username: string;
  password: string;
  fromName: string;
  fromEmail: string;
}

export interface PaymentMethodItem {
  id: string;
  code: string;
  name: string;
  nameAr: string;
  treasuryAccountId: string;
  feePercent: number;
  isOnline: boolean;
  isDefault: boolean;
  isActive: boolean;
}

export interface AutoNumberRow {
  key: string;
  module: string;
  moduleAr: string;
  prefix: string;
  nextNumber: number;
  padding: number;
  sample: string;
}

export interface BrandingConfig {
  logoDataUrl: string;
  primaryColor: string;
  accentColor: string;
  sidebarTheme: "SLATE_DARK" | "NAVY_DARK" | "CARBON";
  compactMode: boolean;
  showLogoInSidebar: boolean;
}

export interface ApiKeyItem {
  id: string;
  name: string;
  prefix: string;
  tokenPreview: string;
  scopes: string[];
  isActive: boolean;
  createdAt: string;
}

export interface ApiConfigPayload {
  apiEnabled: boolean;
  webhookUrl: string;
  webhookEvents: string[];
  keys: ApiKeyItem[];
}

export interface SystemSettingsRoot {
  businessDetails: BusinessDetailsConfig;
  systemConfig: SystemConfigPayload;
  adminProfile: AdminProfileConfig;
  smtp: SmtpConfig;
  paymentMethods: PaymentMethodItem[];
  branding: BrandingConfig;
  api: ApiConfigPayload;
}

export const DEFAULT_PAYMENT_METHODS: PaymentMethodItem[] = [
  {
    id: "pm-cash",
    code: "CASH",
    name: "Cash",
    nameAr: "نقدي",
    treasuryAccountId: "",
    feePercent: 0,
    isOnline: false,
    isDefault: true,
    isActive: true,
  },
  {
    id: "pm-bank",
    code: "BANK_TRANSFER",
    name: "Bank Transfer",
    nameAr: "تحويل بنكي",
    treasuryAccountId: "",
    feePercent: 0,
    isOnline: false,
    isDefault: false,
    isActive: true,
  },
  {
    id: "pm-card",
    code: "CARD",
    name: "Card / Mada / POS",
    nameAr: "بطاقة / مدى / نقطة بيع",
    treasuryAccountId: "",
    feePercent: 1.75,
    isOnline: false,
    isDefault: false,
    isActive: true,
  },
  {
    id: "pm-cheque",
    code: "CHEQUE",
    name: "Cheque",
    nameAr: "شيك",
    treasuryAccountId: "",
    feePercent: 0,
    isOnline: false,
    isDefault: false,
    isActive: true,
  },
];

export const DEFAULT_BRANDING: BrandingConfig = {
  logoDataUrl: "",
  primaryColor: "#059669",
  accentColor: "#2b58c8",
  sidebarTheme: "SLATE_DARK",
  compactMode: false,
  showLogoInSidebar: true,
};

export function readSystemSettings(
  raw: unknown,
  ws: {
    name: string;
    nameAr: string | null;
    vatNumber: string | null;
    crNumber: string | null;
    address: string | null;
    defaultCurrency: string;
    defaultLanguage: string;
    defaultPaymentTerms: number;
    invoicePreviewBeforeSave: boolean;
  }
): SystemSettingsRoot {
  const obj =
    raw && typeof raw === "object" && !Array.isArray(raw)
      ? (raw as Record<string, unknown>)
      : {};

  const bd =
    obj.businessDetails && typeof obj.businessDetails === "object"
      ? (obj.businessDetails as Partial<BusinessDetailsConfig>)
      : {};
  const sc =
    obj.systemConfig && typeof obj.systemConfig === "object"
      ? (obj.systemConfig as Partial<SystemConfigPayload>)
      : {};
  const ap =
    obj.adminProfile && typeof obj.adminProfile === "object"
      ? (obj.adminProfile as Partial<AdminProfileConfig>)
      : {};
  const smtp =
    obj.smtp && typeof obj.smtp === "object"
      ? (obj.smtp as Partial<SmtpConfig>)
      : {};
  const br =
    obj.branding && typeof obj.branding === "object"
      ? (obj.branding as Partial<BrandingConfig>)
      : {};
  const api =
    obj.api && typeof obj.api === "object"
      ? (obj.api as Partial<ApiConfigPayload>)
      : {};

  const logo = bd.logoDataUrl || br.logoDataUrl || "";

  return {
    businessDetails: {
      name: bd.name ?? ws.name,
      nameAr: bd.nameAr ?? ws.nameAr ?? "",
      vatNumber: bd.vatNumber ?? ws.vatNumber ?? "",
      crNumber: bd.crNumber ?? ws.crNumber ?? "",
      industry: bd.industry ?? "Trading & Services",
      email: bd.email ?? "",
      phone: bd.phone ?? "",
      website: bd.website ?? "",
      address: bd.address ?? ws.address ?? "",
      city: bd.city ?? "Riyadh",
      country: bd.country ?? "SA",
      postalCode: bd.postalCode ?? "",
      logoDataUrl: logo,
    },
    systemConfig: {
      defaultCurrency: sc.defaultCurrency ?? ws.defaultCurrency,
      defaultLanguage: sc.defaultLanguage ?? ws.defaultLanguage,
      timezone: sc.timezone ?? "Asia/Riyadh",
      dateFormat: sc.dateFormat ?? "DD/MM/YYYY",
      fiscalYearStartMonth: sc.fiscalYearStartMonth ?? 1,
      defaultPaymentTerms: sc.defaultPaymentTerms ?? ws.defaultPaymentTerms,
      decimalPlaces: sc.decimalPlaces ?? 2,
      invoicePreviewBeforeSave:
        sc.invoicePreviewBeforeSave ?? ws.invoicePreviewBeforeSave,
      enableMultiCurrency: sc.enableMultiCurrency ?? true,
    },
    adminProfile: {
      fullName: ap.fullName ?? "Workspace Administrator",
      email: ap.email ?? "admin@erpsolutions.local",
      phone: ap.phone ?? "",
      jobTitle: ap.jobTitle ?? "System Administrator",
      preferredLanguage: ap.preferredLanguage ?? ws.defaultLanguage,
      emailNotifications: ap.emailNotifications ?? true,
      twoFactorEnabled: ap.twoFactorEnabled ?? false,
    },
    smtp: {
      enabled: smtp.enabled ?? false,
      driver: smtp.driver ?? "SMTP",
      host: smtp.host ?? "",
      port: smtp.port ?? 587,
      encryption: smtp.encryption ?? "TLS",
      username: smtp.username ?? "",
      password: smtp.password ?? "",
      fromName: smtp.fromName ?? ws.name,
      fromEmail: smtp.fromEmail ?? "",
    },
    paymentMethods: Array.isArray(obj.paymentMethods)
      ? (obj.paymentMethods as PaymentMethodItem[])
      : [...DEFAULT_PAYMENT_METHODS],
    branding: {
      logoDataUrl: logo,
      primaryColor: br.primaryColor ?? DEFAULT_BRANDING.primaryColor,
      accentColor: br.accentColor ?? DEFAULT_BRANDING.accentColor,
      sidebarTheme: br.sidebarTheme ?? DEFAULT_BRANDING.sidebarTheme,
      compactMode: br.compactMode ?? DEFAULT_BRANDING.compactMode,
      showLogoInSidebar:
        br.showLogoInSidebar ?? DEFAULT_BRANDING.showLogoInSidebar,
    },
    api: {
      apiEnabled: api.apiEnabled ?? true,
      webhookUrl: api.webhookUrl ?? "",
      webhookEvents: Array.isArray(api.webhookEvents)
        ? api.webhookEvents
        : ["invoice.created", "payment.received"],
      keys: Array.isArray(api.keys) ? api.keys : [],
    },
  };
}
