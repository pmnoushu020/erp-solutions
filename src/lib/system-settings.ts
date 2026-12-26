import {
  getCountryPreset,
  readWorkspaceCountryProfile,
} from "@/lib/country-presets";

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

export const CUSTOMER_TYPES = [
  { value: "TRADING_SERVICES", labelEn: "Trading & Services", labelAr: "تجارة وخدمات" },
  { value: "TRADING", labelEn: "Trading & Distribution", labelAr: "تجارة وتوزيع" },
  { value: "RETAIL", labelEn: "Retail & POS", labelAr: "تجزئة ونقاط بيع" },
  { value: "CONTRACTING", labelEn: "Contracting & Construction", labelAr: "مقاولات وإنشاءات" },
  { value: "SERVICES", labelEn: "Services & Consulting", labelAr: "خدمات واستشارات" },
  { value: "MANUFACTURING", labelEn: "Manufacturing", labelAr: "تصنيع" },
  { value: "HEALTHCARE", labelEn: "Healthcare & Clinic", labelAr: "رعاية صحية وعيادات" },
  { value: "HOSPITALITY", labelEn: "Hospitality & F&B", labelAr: "ضيافة ومطاعم" },
  { value: "ENTERPRISE", labelEn: "Enterprise Group", labelAr: "مجموعة شركات" },
] as const;

export type PlanTierCode =
  | "SINGLE_PREMIUM"
  | "TEAM_GROWTH"
  | "ENTERPRISE"
  | "CUSTOM";

export interface UpgradeRequestItem {
  id: string;
  requestedAt: string;
  requestedBy: string;
  requestedPlan: string;
  requestedUsers: number;
  requestedBranches: number;
  requestedModules?: string[];
  notes?: string;
  status: "PENDING" | "APPROVED" | "DISMISSED";
}

export interface SubscriptionPlanConfig {
  planCode: PlanTierCode;
  planName: string;
  planNameAr: string;
  billingCycle: "MONTHLY" | "YEARLY";
  basePrice: number;
  baseUsers: number;
  additionalUsers: number;
  additionalUserPrice: number;
  baseBranches: number;
  additionalBranches: number;
  additionalBranchPrice: number;
  status: "ACTIVE" | "TRIAL" | "SUSPENDED";
  expiresAt: string;
  notes: string;
  lockedByProvider?: boolean;
  countryCode?: string;
  customerType?: string;
  contactPerson?: string;
  contactEmail?: string;
  contactPhone?: string;
}

export interface SubscriptionPreset {
  code: PlanTierCode;
  name: string;
  nameAr: string;
  tagline: string;
  taglineAr: string;
  monthlyPrice: number;
  baseUsers: number;
  baseBranches: number;
  additionalUserPrice: number;
  additionalBranchPrice: number;
  features: string[];
  featuresAr: string[];
}

export const SUBSCRIPTION_PLAN_PRESETS: SubscriptionPreset[] = [
  {
    code: "SINGLE_PREMIUM",
    name: "Single User Complete Premium",
    nameAr: "باقة المستخدم الواحد الشاملة (بريميوم)",
    tagline: "1 Full Admin/Accountant User + 1 Branch · Complete ERP Suite unlocked",
    taglineAr: "مستخدم واحد بصلاحيات كاملة + فرع واحد · جميع وحدات النظام مفعلة",
    monthlyPrice: 239,
    baseUsers: 1,
    baseBranches: 1,
    additionalUserPrice: 59,
    additionalBranchPrice: 99,
    features: [
      "1 Base User (Full Complete Access)",
      "1 Branch Included (Add more anytime)",
      "All ERP Modules: Sales, ZATCA, Accounting, Finance, Inventory, Purchases, Reports",
      "Expandable with Additional Users (+59/mo) & Extra Branches (+99/mo)",
    ],
    featuresAr: [
      "مستخدم أساسي واحد بصلاحيات شاملة كاملة",
      "فرع واحد مشمول (قابل للزيادة في أي وقت)",
      "كافة الوحدات: المبيعات، الزكاة، المحاسبة، المالية، المخزون، المشتريات، والتقارير",
      "إمكانية إضافة مستخدمين (+59/شهر) وفروع (+99/شهر)",
    ],
  },
  {
    code: "TEAM_GROWTH",
    name: "Business Multi-User Plan",
    nameAr: "باقة الأعمال متعددة المستخدمين",
    tagline: "5 Users + 3 Branches · Role-based finance, sales & store teams",
    taglineAr: "5 مستخدمين + 3 فروع · صلاحيات متعددة لفرق المحاسبة والمبيعات والمستودعات",
    monthlyPrice: 479,
    baseUsers: 5,
    baseBranches: 3,
    additionalUserPrice: 55,
    additionalBranchPrice: 85,
    features: [
      "5 Base Users with Role & Access Control",
      "3 Branches Included",
      "All ERP & Accounting Reports + Multi-Currency",
      "Expandable with Additional Users (+55/mo) & Branches (+85/mo)",
    ],
    featuresAr: [
      "5 مستخدمين أساسيين مع التحكم بالأدوار والصلاحيات",
      "3 فروع مشمولة",
      "جميع التقارير المحاسبية وتعدد العملات",
      "إمكانية التوسع بمستخدمين (+55/شهر) وفروع (+85/شهر)",
    ],
  },
  {
    code: "ENTERPRISE",
    name: "Enterprise Scale Plan",
    nameAr: "باقة المؤسسات الكبرى",
    tagline: "20 Users + 10 Branches · Full multi-branch enterprise operations",
    taglineAr: "20 مستخدماً + 10 فروع · إدارة مؤسسية متعددة الفروع",
    monthlyPrice: 1199,
    baseUsers: 20,
    baseBranches: 10,
    additionalUserPrice: 49,
    additionalBranchPrice: 69,
    features: [
      "20 Base Users & Custom Roles",
      "10 Branches Included",
      "Priority AI Assistant & Custom Dashboards",
      "Unlimited Additional Users (+49/mo) & Branches (+69/mo)",
    ],
    featuresAr: [
      "20 مستخدماً أساسياً وأدواراً مخصصة",
      "10 فروع مشمولة",
      "المساعد الذكي ولوحات التحكم المخصصة",
      "توسع مرن للمستخدمين (+49/شهر) والفروع (+69/شهر)",
    ],
  },
];

export const DEFAULT_SUBSCRIPTION: SubscriptionPlanConfig = {
  planCode: "SINGLE_PREMIUM",
  planName: "Single User Complete Premium",
  planNameAr: "باقة المستخدم الواحد الشاملة (بريميوم)",
  billingCycle: "MONTHLY",
  basePrice: 239,
  baseUsers: 1,
  additionalUsers: 0,
  additionalUserPrice: 59,
  baseBranches: 1,
  additionalBranches: 0,
  additionalBranchPrice: 99,
  status: "ACTIVE",
  expiresAt: "",
  notes: "",
  lockedByProvider: true,
  countryCode: "SA",
  customerType: "TRADING",
  contactPerson: "",
  contactEmail: "",
  contactPhone: "",
};

export interface SystemSettingsRoot {
  businessDetails: BusinessDetailsConfig;
  systemConfig: SystemConfigPayload;
  adminProfile: AdminProfileConfig;
  smtp: SmtpConfig;
  paymentMethods: PaymentMethodItem[];
  branding: BrandingConfig;
  api: ApiConfigPayload;
  subscription: SubscriptionPlanConfig;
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
  const sub =
    obj.subscription && typeof obj.subscription === "object"
      ? (obj.subscription as Partial<SubscriptionPlanConfig>)
      : {};

  const countryPreset = bd.country
    ? getCountryPreset(bd.country)
    : sub.countryCode
    ? getCountryPreset(sub.countryCode)
    : readWorkspaceCountryProfile({
        ...obj,
        systemConfig: {
          ...sc,
          defaultCurrency: sc.defaultCurrency ?? ws.defaultCurrency,
        },
      });

  const defaultCountryPaymentMethods: PaymentMethodItem[] =
    countryPreset.paymentMethods.map((pm) => ({
      ...pm,
      treasuryAccountId: "",
      isOnline: false,
      isActive: true,
    }));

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
      city: bd.city ?? "",
      country: bd.country ?? countryPreset.code,
      postalCode: bd.postalCode ?? "",
      logoDataUrl: logo,
    },
    systemConfig: {
      defaultCurrency: sc.defaultCurrency ?? ws.defaultCurrency,
      defaultLanguage: sc.defaultLanguage ?? ws.defaultLanguage,
      timezone: sc.timezone ?? countryPreset.timezone,
      dateFormat: sc.dateFormat ?? countryPreset.dateFormat,
      fiscalYearStartMonth:
        sc.fiscalYearStartMonth ?? countryPreset.fiscalYearStartMonth,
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
      : defaultCountryPaymentMethods,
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
    subscription: readSubscriptionConfig(sub),
  };
}

export function readSubscriptionConfig(rawSub: unknown): SubscriptionPlanConfig {
  const s =
    rawSub && typeof rawSub === "object" && !Array.isArray(rawSub)
      ? (rawSub as Partial<SubscriptionPlanConfig>)
      : {};
  return {
    planCode: s.planCode ?? DEFAULT_SUBSCRIPTION.planCode,
    planName: s.planName ?? DEFAULT_SUBSCRIPTION.planName,
    planNameAr: s.planNameAr ?? DEFAULT_SUBSCRIPTION.planNameAr,
    billingCycle: s.billingCycle === "YEARLY" ? "YEARLY" : "MONTHLY",
    basePrice:
      typeof s.basePrice === "number" && s.basePrice >= 0
        ? s.basePrice
        : DEFAULT_SUBSCRIPTION.basePrice,
    baseUsers:
      typeof s.baseUsers === "number" && s.baseUsers >= 1
        ? Math.floor(s.baseUsers)
        : DEFAULT_SUBSCRIPTION.baseUsers,
    additionalUsers:
      typeof s.additionalUsers === "number" && s.additionalUsers >= 0
        ? Math.floor(s.additionalUsers)
        : DEFAULT_SUBSCRIPTION.additionalUsers,
    additionalUserPrice:
      typeof s.additionalUserPrice === "number" && s.additionalUserPrice >= 0
        ? s.additionalUserPrice
        : DEFAULT_SUBSCRIPTION.additionalUserPrice,
    baseBranches:
      typeof s.baseBranches === "number" && s.baseBranches >= 1
        ? Math.floor(s.baseBranches)
        : DEFAULT_SUBSCRIPTION.baseBranches,
    additionalBranches:
      typeof s.additionalBranches === "number" && s.additionalBranches >= 0
        ? Math.floor(s.additionalBranches)
        : DEFAULT_SUBSCRIPTION.additionalBranches,
    additionalBranchPrice:
      typeof s.additionalBranchPrice === "number" && s.additionalBranchPrice >= 0
        ? s.additionalBranchPrice
        : DEFAULT_SUBSCRIPTION.additionalBranchPrice,
    status:
      s.status === "TRIAL" || s.status === "SUSPENDED" ? s.status : "ACTIVE",
    expiresAt: typeof s.expiresAt === "string" ? s.expiresAt : "",
    notes: typeof s.notes === "string" ? s.notes : "",
    lockedByProvider:
      typeof s.lockedByProvider === "boolean" ? s.lockedByProvider : true,
    countryCode:
      typeof s.countryCode === "string" && s.countryCode.trim()
        ? s.countryCode.trim().toUpperCase()
        : "SA",
    customerType:
      typeof s.customerType === "string" && s.customerType.trim()
        ? s.customerType.trim()
        : "TRADING",
    contactPerson: typeof s.contactPerson === "string" ? s.contactPerson : "",
    contactEmail: typeof s.contactEmail === "string" ? s.contactEmail : "",
    contactPhone: typeof s.contactPhone === "string" ? s.contactPhone : "",
  };
}

export function readUpgradeRequests(rawSystem: unknown): UpgradeRequestItem[] {
  const obj =
    rawSystem && typeof rawSystem === "object" && !Array.isArray(rawSystem)
      ? (rawSystem as Record<string, unknown>)
      : {};
  if (!Array.isArray(obj.upgradeRequests)) return [];
  return obj.upgradeRequests
    .filter((r): r is Record<string, unknown> => Boolean(r && typeof r === "object"))
    .map((r) => ({
      id: typeof r.id === "string" ? r.id : `req-${Date.now()}`,
      requestedAt:
        typeof r.requestedAt === "string"
          ? r.requestedAt
          : new Date().toISOString(),
      requestedBy: typeof r.requestedBy === "string" ? r.requestedBy : "Admin",
      requestedPlan: typeof r.requestedPlan === "string" ? r.requestedPlan : "",
      requestedUsers: Math.max(0, Math.floor(Number(r.requestedUsers) || 0)),
      requestedBranches: Math.max(0, Math.floor(Number(r.requestedBranches) || 0)),
      requestedModules: Array.isArray(r.requestedModules)
        ? r.requestedModules.filter((m): m is string => typeof m === "string")
        : [],
      notes: typeof r.notes === "string" ? r.notes : "",
      status:
        r.status === "APPROVED" || r.status === "DISMISSED"
          ? r.status
          : "PENDING",
    }));
}

export function getSubscriptionQuotas(rawSystem: unknown) {
  const obj =
    rawSystem && typeof rawSystem === "object" && !Array.isArray(rawSystem)
      ? (rawSystem as Record<string, unknown>)
      : {};
  const subscription = readSubscriptionConfig(obj.subscription);
  return {
    subscription,
    maxUsers: Math.max(1, subscription.baseUsers + subscription.additionalUsers),
    maxBranches: Math.max(
      1,
      subscription.baseBranches + subscription.additionalBranches
    ),
  };
}
