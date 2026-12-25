import { prisma } from "@/lib/prisma";

export type AssignmentChoice =
  | "SALES_INVOICES"
  | "PURCHASE_INVOICES"
  | "REQUISITIONS";

export type CostCenterType =
  | "DEPARTMENT"
  | "BRANCH"
  | "PROJECT"
  | "WAREHOUSE"
  | "VEHICLE_FLEET"
  | "GENERAL";

export type BudgetPeriod = "MONTHLY" | "QUARTERLY" | "ANNUAL";

export interface CostCenterProfileMeta {
  centerType: CostCenterType;
  allowDirectPosting: boolean;
  branchId: string | null;
  managerEmployeeId: string | null;
  location: string;
  phone: string;
  budgetLimit: number | null;
  budgetPeriod: BudgetPeriod;
  startDate: string;
  endDate: string;
  defaultExpenseAccountId: string | null;
  defaultRevenueAccountId: string | null;
  linkedAccountIds: string[];
  notes: string;
}

export const DEFAULT_COST_CENTER_PROFILE: CostCenterProfileMeta = {
  centerType: "DEPARTMENT",
  allowDirectPosting: true,
  branchId: null,
  managerEmployeeId: null,
  location: "",
  phone: "",
  budgetLimit: null,
  budgetPeriod: "MONTHLY",
  startDate: "",
  endDate: "",
  defaultExpenseAccountId: null,
  defaultRevenueAccountId: null,
  linkedAccountIds: [],
  notes: "",
};

export interface JournalEntryConfig {
  enabled: boolean;
  prefix: string;
  nextNumber: number;
  numberPadding: number;
  showCurrencyConversionRate: boolean;
  journalAccountsAssignment: AssignmentChoice[];
  costCenterAssignment: AssignmentChoice[];
  requireBalancedEntry: boolean;
  allowManualEditing: boolean;
  defaultStatus: "POSTED" | "DRAFT";
}

export interface GeneralAccountingConfig {
  fiscalYearStartMonth: number;
  accountingMethod: "ACCRUAL" | "CASH";
  autoPostFromSales: boolean;
  autoPostFromPurchases: boolean;
  autoPostFromExpenses: boolean;
  allowBackdatedEntries: boolean;
}

export interface AccountingSettingsPayload {
  journalConfig: JournalEntryConfig;
  generalConfig: GeneralAccountingConfig;
}

export const DEFAULT_JOURNAL_CONFIG: JournalEntryConfig = {
  enabled: true,
  prefix: "JRN-",
  nextNumber: 1,
  numberPadding: 6,
  showCurrencyConversionRate: true,
  journalAccountsAssignment: [],
  costCenterAssignment: [],
  requireBalancedEntry: true,
  allowManualEditing: true,
  defaultStatus: "POSTED",
};

export const DEFAULT_GENERAL_ACCOUNTING_CONFIG: GeneralAccountingConfig = {
  fiscalYearStartMonth: 1,
  accountingMethod: "ACCRUAL",
  autoPostFromSales: true,
  autoPostFromPurchases: true,
  autoPostFromExpenses: true,
  allowBackdatedEntries: true,
};

export type FinancialPeriodDuration =
  | "1_YEAR"
  | "6_MONTHS"
  | "3_MONTHS"
  | "1_MONTH"
  | "CUSTOM";

export type ClosedPeriodType = "LAST_MONTH" | "LAST_YEAR" | "CUSTOM";

export interface FinancialPeriodItem {
  id: string;
  name: string;
  nameAr: string;
  durationType?: FinancialPeriodDuration;
  closedPeriodType?: ClosedPeriodType;
  startDate: string;
  endDate: string;
  status: "OPEN" | "CLOSED";
  isCurrent: boolean;
  lockedAt: string | null;
  lockReason: string;
  preventNewTransactions: boolean;
  preventEdits: boolean;
}

export type RoutingSectionKey =
  | "SALES"
  | "PURCHASES"
  | "INVENTORY"
  | "TREASURY"
  | "REQUISITIONS"
  | "FISCAL_YEAR";

export type AccountRoutingType =
  | "AUTOMATIC"
  | "MANUAL"
  | "CANCEL"
  | "WITHOUT";

export interface AccountRoutingRule {
  key: string;
  section: RoutingSectionKey;
  routingLabel: string;
  routingLabelAr: string;
  accountLabel: string;
  accountLabelAr: string;
  routingType: AccountRoutingType;
  accountId: string;
  defaultCode: string;
}

export interface PhysicalLocationItem {
  id: string;
  code: string;
  name: string;
  nameAr: string;
  city: string;
  address: string;
  manager: string;
  isActive: boolean;
}

export interface StorageItem {
  id: string;
  code: string;
  name: string;
  nameAr: string;
  locationId: string;
  locationName: string;
  capacity: string;
  notes: string;
  isActive: boolean;
}

export const DEFAULT_PHYSICAL_LOCATIONS: PhysicalLocationItem[] = [
  {
    id: "loc-hq",
    code: "LOC-01",
    name: "Head Office",
    nameAr: "المقر الرئيسي",
    city: "Riyadh",
    address: "Olaya District",
    manager: "",
    isActive: true,
  },
];

export const DEFAULT_STORAGES: StorageItem[] = [
  {
    id: "stg-main",
    code: "STG-01",
    name: "Main Asset Room",
    nameAr: "مستودع الأصول الرئيسي",
    locationId: "loc-hq",
    locationName: "Head Office",
    capacity: "100 units",
    notes: "",
    isActive: true,
  },
];

export const DEFAULT_ACCOUNT_ROUTING_RULES: AccountRoutingRule[] = [
  // Sales
  { key: "sales.clients", section: "SALES", routingLabel: "Clients Routing Type", routingLabelAr: "نوع توجيه العملاء", accountLabel: "Clients Main Account", accountLabelAr: "الحساب الرئيسي للعملاء", routingType: "AUTOMATIC", accountId: "", defaultCode: "1200" },
  { key: "sales.sales", section: "SALES", routingLabel: "Sales Routing Type", routingLabelAr: "نوع توجيه المبيعات", accountLabel: "Sales Main Account", accountLabelAr: "الحساب الرئيسي للمبيعات", routingType: "AUTOMATIC", accountId: "", defaultCode: "4100" },
  { key: "sales.returns", section: "SALES", routingLabel: "Returns Routing Type", routingLabelAr: "نوع توجيه المرتجعات", accountLabel: "Returns Main Account", accountLabelAr: "الحساب الرئيسي للمرتجعات", routingType: "AUTOMATIC", accountId: "", defaultCode: "4100" },
  { key: "sales.discountAllowed", section: "SALES", routingLabel: "Discount Allowed Routing Type", routingLabelAr: "نوع توجيه الخصم المسموح به", accountLabel: "Discount Allowed Main Account", accountLabelAr: "الحساب الرئيسي للخصم المسموح به", routingType: "CANCEL", accountId: "", defaultCode: "5200" },
  { key: "sales.productSales", section: "SALES", routingLabel: "Product Sales Account Routing Type", routingLabelAr: "نوع توجيه حساب مبيعات المنتج", accountLabel: "Product Sales Main Account", accountLabelAr: "الحساب الرئيسي لمبيعات المنتج", routingType: "WITHOUT", accountId: "", defaultCode: "4100" },
  { key: "sales.adjustment", section: "SALES", routingLabel: "Adjustment Routing Type", routingLabelAr: "نوع توجيه التسويات", accountLabel: "Adjustment Main Account", accountLabelAr: "الحساب الرئيسي للتسويات", routingType: "CANCEL", accountId: "", defaultCode: "5200" },
  { key: "sales.shipping", section: "SALES", routingLabel: "Shipping & Delivery Routing Type", routingLabelAr: "نوع توجيه الشحن والتوصيل", accountLabel: "Shipping & Delivery Main Account", accountLabelAr: "الحساب الرئيسي للشحن والتوصيل", routingType: "AUTOMATIC", accountId: "", defaultCode: "4200" },
  { key: "sales.vatOutput", section: "SALES", routingLabel: "VAT Output Routing Type", routingLabelAr: "نوع توجيه ضريبة المخرجات", accountLabel: "VAT Output Main Account", accountLabelAr: "الحساب الرئيسي لضريبة المخرجات", routingType: "AUTOMATIC", accountId: "", defaultCode: "2200" },

  // Purchases
  { key: "purchases.suppliers", section: "PURCHASES", routingLabel: "Suppliers Routing Type", routingLabelAr: "نوع توجيه الموردين", accountLabel: "Suppliers Main Account", accountLabelAr: "الحساب الرئيسي للموردين", routingType: "AUTOMATIC", accountId: "", defaultCode: "2100" },
  { key: "purchases.purchases", section: "PURCHASES", routingLabel: "Purchases Routing Type", routingLabelAr: "نوع توجيه المشتريات", accountLabel: "Purchases Main Account", accountLabelAr: "الحساب الرئيسي للمشتريات", routingType: "AUTOMATIC", accountId: "", defaultCode: "5100" },
  { key: "purchases.returns", section: "PURCHASES", routingLabel: "Purchase Returns Routing Type", routingLabelAr: "نوع توجيه مرتجعات المشتريات", accountLabel: "Purchase Returns Main Account", accountLabelAr: "الحساب الرئيسي لمرتجعات المشتريات", routingType: "AUTOMATIC", accountId: "", defaultCode: "5100" },
  { key: "purchases.discountEarned", section: "PURCHASES", routingLabel: "Discount Earned Routing Type", routingLabelAr: "نوع توجيه الخصم المكتسب", accountLabel: "Discount Earned Main Account", accountLabelAr: "الحساب الرئيسي للخصم المكتسب", routingType: "CANCEL", accountId: "", defaultCode: "4200" },
  { key: "purchases.productPurchase", section: "PURCHASES", routingLabel: "Product Purchase Account Routing Type", routingLabelAr: "نوع توجيه حساب مشتريات المنتج", accountLabel: "Product Purchase Main Account", accountLabelAr: "الحساب الرئيسي لمشتريات المنتج", routingType: "WITHOUT", accountId: "", defaultCode: "5100" },
  { key: "purchases.vatInput", section: "PURCHASES", routingLabel: "VAT Input Routing Type", routingLabelAr: "نوع توجيه ضريبة المدخلات", accountLabel: "VAT Input Main Account", accountLabelAr: "الحساب الرئيسي لضريبة المدخلات", routingType: "AUTOMATIC", accountId: "", defaultCode: "2200" },

  // Inventory
  { key: "inventory.asset", section: "INVENTORY", routingLabel: "Inventory Asset Routing Type", routingLabelAr: "نوع توجيه أصول المخزون", accountLabel: "Inventory Asset Main Account", accountLabelAr: "الحساب الرئيسي لأصول المخزون", routingType: "AUTOMATIC", accountId: "", defaultCode: "1300" },
  { key: "inventory.cogs", section: "INVENTORY", routingLabel: "Cost of Goods Sold Routing Type", routingLabelAr: "نوع توجيه تكلفة البضاعة المباعة", accountLabel: "COGS Main Account", accountLabelAr: "الحساب الرئيسي لتكلفة البضاعة", routingType: "AUTOMATIC", accountId: "", defaultCode: "5100" },
  { key: "inventory.adjustment", section: "INVENTORY", routingLabel: "Stock Adjustment Routing Type", routingLabelAr: "نوع توجيه تسوية المخزون", accountLabel: "Stock Adjustment Main Account", accountLabelAr: "الحساب الرئيسي لتسوية المخزون", routingType: "AUTOMATIC", accountId: "", defaultCode: "5200" },
  { key: "inventory.variance", section: "INVENTORY", routingLabel: "Stocktaking Variance Routing Type", routingLabelAr: "نوع توجيه فروقات الجرد", accountLabel: "Stocktaking Variance Main Account", accountLabelAr: "الحساب الرئيسي لفروقات الجرد", routingType: "WITHOUT", accountId: "", defaultCode: "5200" },

  // Treasury
  { key: "treasury.cash", section: "TREASURY", routingLabel: "Cash Treasuries Routing Type", routingLabelAr: "نوع توجيه الخزائن النقدية", accountLabel: "Cash Treasuries Main Account", accountLabelAr: "الحساب الرئيسي للخزائن النقدية", routingType: "AUTOMATIC", accountId: "", defaultCode: "1101" },
  { key: "treasury.bank", section: "TREASURY", routingLabel: "Bank Accounts Routing Type", routingLabelAr: "نوع توجيه الحسابات البنكية", accountLabel: "Bank Accounts Main Account", accountLabelAr: "الحساب الرئيسي للحسابات البنكية", routingType: "AUTOMATIC", accountId: "", defaultCode: "1102" },
  { key: "treasury.expenses", section: "TREASURY", routingLabel: "Expenses Routing Type", routingLabelAr: "نوع توجيه المصروفات", accountLabel: "Expenses Main Account", accountLabelAr: "الحساب الرئيسي للمصروفات", routingType: "AUTOMATIC", accountId: "", defaultCode: "5200" },
  { key: "treasury.incomes", section: "TREASURY", routingLabel: "Incomes Routing Type", routingLabelAr: "نوع توجيه الإيرادات", accountLabel: "Incomes Main Account", accountLabelAr: "الحساب الرئيسي للإيرادات", routingType: "AUTOMATIC", accountId: "", defaultCode: "4200" },
  { key: "treasury.transfers", section: "TREASURY", routingLabel: "Treasury Transfers Routing Type", routingLabelAr: "نوع توجيه التحويلات بين الخزائن", accountLabel: "Treasury Transfers Main Account", accountLabelAr: "الحساب الرئيسي للتحويلات", routingType: "AUTOMATIC", accountId: "", defaultCode: "1101" },

  // Requisitions
  { key: "requisitions.inbound", section: "REQUISITIONS", routingLabel: "Inbound Requisitions Routing Type", routingLabelAr: "نوع توجيه أذون الإضافة", accountLabel: "Inbound Requisitions Main Account", accountLabelAr: "الحساب الرئيسي لأذون الإضافة", routingType: "AUTOMATIC", accountId: "", defaultCode: "1300" },
  { key: "requisitions.outbound", section: "REQUISITIONS", routingLabel: "Outbound Requisitions Routing Type", routingLabelAr: "نوع توجيه أذون الصرف", accountLabel: "Outbound Requisitions Main Account", accountLabelAr: "الحساب الرئيسي لأذون الصرف", routingType: "AUTOMATIC", accountId: "", defaultCode: "5100" },
  { key: "requisitions.transfer", section: "REQUISITIONS", routingLabel: "Warehouse Transfers Routing Type", routingLabelAr: "نوع توجيه التحويلات المخزنية", accountLabel: "Warehouse Transfers Main Account", accountLabelAr: "الحساب الرئيسي للتحويلات المخزنية", routingType: "WITHOUT", accountId: "", defaultCode: "1300" },

  // Fiscal Year
  { key: "fiscal.retainedEarnings", section: "FISCAL_YEAR", routingLabel: "Retained Earnings Routing Type", routingLabelAr: "نوع توجيه الأرباح المبقاة", accountLabel: "Retained Earnings Main Account", accountLabelAr: "الحساب الرئيسي للأرباح المبقاة", routingType: "AUTOMATIC", accountId: "", defaultCode: "3100" },
  { key: "fiscal.openingBalances", section: "FISCAL_YEAR", routingLabel: "Opening Balances Routing Type", routingLabelAr: "نوع توجيه الأرصدة الافتتاحية", accountLabel: "Opening Balances Main Account", accountLabelAr: "الحساب الرئيسي للأرصدة الافتتاحية", routingType: "AUTOMATIC", accountId: "", defaultCode: "3100" },
  { key: "fiscal.closingPnl", section: "FISCAL_YEAR", routingLabel: "Closing Profit & Loss Routing Type", routingLabelAr: "نوع توجيه إقفال الأرباح والخسائر", accountLabel: "Closing P&L Main Account", accountLabelAr: "الحساب الرئيسي لإقفال الأرباح والخسائر", routingType: "AUTOMATIC", accountId: "", defaultCode: "3100" },
];

export const DEFAULT_ACCOUNTING_SETTINGS: AccountingSettingsPayload = {
  journalConfig: DEFAULT_JOURNAL_CONFIG,
  generalConfig: DEFAULT_GENERAL_ACCOUNTING_CONFIG,
};

const VALID_ASSIGNMENTS = new Set<AssignmentChoice>([
  "SALES_INVOICES",
  "PURCHASE_INVOICES",
  "REQUISITIONS",
]);

export function normalizeAssignmentArray(raw: unknown): AssignmentChoice[] {
  if (Array.isArray(raw)) {
    return raw.filter((v): v is AssignmentChoice =>
      VALID_ASSIGNMENTS.has(v as AssignmentChoice)
    );
  }
  if (typeof raw === "string" && VALID_ASSIGNMENTS.has(raw as AssignmentChoice)) {
    return [raw as AssignmentChoice];
  }
  return [];
}

export function readAccountingSettings(raw: unknown): AccountingSettingsPayload {
  const root =
    raw && typeof raw === "object" && !Array.isArray(raw)
      ? (raw as Record<string, unknown>)
      : {};

  const rawJournal =
    root.journalConfig &&
      typeof root.journalConfig === "object" &&
      !Array.isArray(root.journalConfig)
      ? (root.journalConfig as Record<string, unknown>)
      : {};

  const rawGeneral =
    root.generalConfig &&
      typeof root.generalConfig === "object" &&
      !Array.isArray(root.generalConfig)
      ? (root.generalConfig as Record<string, unknown>)
      : {};

  const nextNum = Math.max(1, Math.floor(Number(rawJournal.nextNumber) || 1));
  const padding = Math.max(
    1,
    Math.min(12, Math.floor(Number(rawJournal.numberPadding) || 6))
  );

  return {
    journalConfig: {
      ...DEFAULT_JOURNAL_CONFIG,
      ...(rawJournal as Partial<JournalEntryConfig>),
      nextNumber: nextNum,
      numberPadding: padding,
      journalAccountsAssignment: normalizeAssignmentArray(
        rawJournal.journalAccountsAssignment
      ),
      costCenterAssignment: normalizeAssignmentArray(
        rawJournal.costCenterAssignment
      ),
    },
    generalConfig: {
      ...DEFAULT_GENERAL_ACCOUNTING_CONFIG,
      ...(rawGeneral as Partial<GeneralAccountingConfig>),
    },
  };
}

export function formatJournalEntryNumber(
  prefix: string,
  nextNum: number,
  padding: number
): string {
  const safeNext = Math.max(1, Math.floor(Number(nextNum) || 1));
  const safePad = Math.max(1, Math.min(12, Math.floor(Number(padding) || 6)));
  return `${prefix}${String(safeNext).padStart(safePad, "0")}`;
}

const STARTER_ACCOUNTS: Array<{
  code: string;
  name: string;
  nameAr: string;
  accountType: string;
  parentCode?: string;
  isGroup?: boolean;
}> = [
    { code: "1000", name: "Assets", nameAr: "الأصول", accountType: "ASSET", isGroup: true },
    // Current Assets
    { code: "1100", name: "Current Asset", nameAr: "الأصول المتداولة", accountType: "ASSET", parentCode: "1000", isGroup: true },
    { code: "1101", name: "Cash", nameAr: "النقدية", accountType: "ASSET", parentCode: "1100" },
    { code: "1102", name: "Bank", nameAr: "البنك", accountType: "ASSET", parentCode: "1100" },
    { code: "1200", name: "Account Receivables / Customer", nameAr: "الذمم المدينة / العملاء", accountType: "ASSET", parentCode: "1100" },
    { code: "1300", name: "Inventory", nameAr: "المخزون", accountType: "ASSET", parentCode: "1100" },
    { code: "1400", name: "Other Current Assets", nameAr: "أصول متداولة أخرى", accountType: "ASSET", parentCode: "1100" },
    // Non-Current Assets
    { code: "1500", name: "Non Current Asset", nameAr: "الأصول غير المتداولة", accountType: "ASSET", parentCode: "1000", isGroup: true },
    { code: "1510", name: "Property, Plant & Equipment", nameAr: "الممتلكات والآلات والمعدات", accountType: "ASSET", parentCode: "1500", isGroup: true },
    { code: "111001", name: "Furniture and Fixtures", nameAr: "الأثاث والتجهيزات", accountType: "ASSET", parentCode: "1510" },
    { code: "111002", name: "Equipment", nameAr: "المعدات والأجهزة", accountType: "ASSET", parentCode: "1510" },
    { code: "111003", name: "Vehicles", nameAr: "السيارات والمركبات", accountType: "ASSET", parentCode: "1510" },
    { code: "111004", name: "Buildings", nameAr: "المباني والمنشآت", accountType: "ASSET", parentCode: "1510" },
    { code: "1590", name: "Accumulated Depreciation", nameAr: "مجمع الإهلاك", accountType: "ASSET", parentCode: "1510" },
    { code: "1520", name: "Investments", nameAr: "الاستثمارات", accountType: "ASSET", parentCode: "1500" },
    { code: "1530", name: "Intangible Assets", nameAr: "الأصول غير الملموسة", accountType: "ASSET", parentCode: "1500" },
    { code: "1540", name: "Other Non-Current Assets", nameAr: "أصول غير متداولة أخرى", accountType: "ASSET", parentCode: "1500" },
    // Liabilities, Equity, Income, Expense, Branch
    { code: "2000", name: "Liabilities", nameAr: "الالتزامات", accountType: "LIABILITY", isGroup: true },
    { code: "2100", name: "Accounts payable / Supplier", nameAr: "الذمم الدائنة / الموردون", accountType: "LIABILITY", parentCode: "2000" },
    { code: "2110", name: "Employee payable", nameAr: "مستحقات الموظفين", accountType: "LIABILITY", parentCode: "2000" },
    { code: "2120", name: "Loan", nameAr: "القروض", accountType: "LIABILITY", parentCode: "2000" },
    { code: "2130", name: "Other payables", nameAr: "ذمم دائنة أخرى", accountType: "LIABILITY", parentCode: "2000" },
    { code: "2200", name: "VAT Payable", nameAr: "ضريبة القيمة المضافة المستحقة", accountType: "LIABILITY", parentCode: "2000" },
    { code: "3000", name: "Equity", nameAr: "حقوق الملكية", accountType: "EQUITY", isGroup: true },
    { code: "3100", name: "Share Capital", nameAr: "رأس المال", accountType: "EQUITY", parentCode: "3000" },
    { code: "3200", name: "Current Account", nameAr: "الحساب الجاري", accountType: "EQUITY", parentCode: "3000" },
    { code: "3300", name: "Other", nameAr: "أخرى", accountType: "EQUITY", parentCode: "3000" },
    { code: "4000", name: "Income", nameAr: "الإيرادات", accountType: "INCOME", isGroup: true },
    { code: "4100", name: "Operating Income", nameAr: "الدخل التشغيلي", accountType: "INCOME", parentCode: "4000" },
    { code: "4200", name: "Other Income", nameAr: "إيرادات أخرى", accountType: "INCOME", parentCode: "4000" },
    { code: "5000", name: "Expense", nameAr: "المصروفات", accountType: "EXPENSE", isGroup: true },
    { code: "5010", name: "Direct Expense", nameAr: "المصروفات المباشرة", accountType: "EXPENSE", parentCode: "5000", isGroup: true },
    { code: "5100", name: "Cost of Goods Sold", nameAr: "تكلفة البضاعة المباعة", accountType: "EXPENSE", parentCode: "5010" },
    { code: "5020", name: "Indirect Expense", nameAr: "المصروفات غير المباشرة", accountType: "EXPENSE", parentCode: "5000", isGroup: true },
    { code: "5200", name: "Operating Expenses", nameAr: "المصروفات التشغيلية", accountType: "EXPENSE", parentCode: "5020" },
    { code: "5300", name: "Salaries & Wages", nameAr: "الرواتب والأجور", accountType: "EXPENSE", parentCode: "5020" },
    { code: "5400", name: "Depreciation Expense", nameAr: "مصروف الإهلاك", accountType: "EXPENSE", parentCode: "5020" },
    { code: "6000", name: "Branch", nameAr: "الفروع", accountType: "BRANCH", isGroup: true },
  ];

export async function ensureStarterChartOfAccounts(workspaceId: string) {
  const [existingRevisionMarkers, incomeRoot, legacySalesRev, legacyAssetsRoot] = await Promise.all([
    prisma.chartAccount.findMany({
      where: {
        workspaceId,
        code: {
          in: [
            "1100",
            "1510",
            "1540",
            "2110",
            "2120",
            "2130",
            "3200",
            "3300",
            "5010",
            "5020",
            "6000",
          ],
        },
      },
      select: { code: true },
    }),
    prisma.chartAccount.findFirst({
      where: { workspaceId, code: "4000", accountType: "INCOME" },
      select: { id: true },
    }),
    prisma.chartAccount.findFirst({
      where: { workspaceId, code: "4100", name: "Sales Revenue" },
      select: { id: true },
    }),
    prisma.chartAccount.findFirst({
      where: { workspaceId, code: "1000", name: "Current Assets" },
      select: { id: true },
    }),
  ]);
  if (existingRevisionMarkers.length === 11 && incomeRoot && !legacySalesRev && !legacyAssetsRoot) return;

  await prisma.chartAccount.createMany({
    data: STARTER_ACCOUNTS.map((a) => ({
      workspaceId,
      code: a.code,
      name: a.name,
      nameAr: a.nameAr,
      accountType: a.accountType,
      parentCode: a.parentCode ?? null,
      isGroup: Boolean(a.isGroup),
      isActive: true,
    })),
    skipDuplicates: true,
  });

  // Migrate legacy flat starter accounts into revised main heads & Current/Non-Current Asset groups
  await Promise.all([
    prisma.chartAccount.updateMany({
      where: { workspaceId, code: "1000", name: "Current Assets" },
      data: { name: "Assets", nameAr: "الأصول" },
    }),
    prisma.chartAccount.updateMany({
      where: { workspaceId, code: "1500", name: "Fixed Assets" },
      data: {
        name: "Non Current Asset",
        nameAr: "الأصول غير المتداولة",
        isGroup: true,
        parentCode: "1000",
      },
    }),
    prisma.chartAccount.updateMany({
      where: { workspaceId, code: "1101", parentCode: "1000" },
      data: { name: "Cash", nameAr: "النقدية", parentCode: "1100" },
    }),
    prisma.chartAccount.updateMany({
      where: { workspaceId, code: "1102", parentCode: "1000" },
      data: { name: "Bank", nameAr: "البنك", parentCode: "1100" },
    }),
    prisma.chartAccount.updateMany({
      where: { workspaceId, code: "1200", parentCode: "1000" },
      data: {
        name: "Account Receivables / Customer",
        nameAr: "الذمم المدينة / العملاء",
        parentCode: "1100",
      },
    }),
    prisma.chartAccount.updateMany({
      where: { workspaceId, code: "1300", parentCode: "1000" },
      data: { name: "Inventory", nameAr: "المخزون", parentCode: "1100" },
    }),
    prisma.chartAccount.updateMany({
      where: {
        workspaceId,
        code: { in: ["111001", "111002", "111003", "111004", "1590"] },
        parentCode: "1500",
      },
      data: { parentCode: "1510" },
    }),
    prisma.chartAccount.updateMany({
      where: { workspaceId, code: "2100", name: "Accounts Payable" },
      data: {
        name: "Accounts payable / Supplier",
        nameAr: "الذمم الدائنة / الموردون",
      },
    }),
    prisma.chartAccount.updateMany({
      where: { workspaceId, code: "3000", name: "Owner's Equity" },
      data: { name: "Equity" },
    }),
    prisma.chartAccount.updateMany({
      where: { workspaceId, code: "3100", name: "Capital" },
      data: { name: "Share Capital" },
    }),
    prisma.chartAccount.updateMany({
      where: { workspaceId, code: "4000", name: "Revenues" },
      data: { name: "Income", accountType: "INCOME" },
    }),
    prisma.chartAccount.updateMany({
      where: { workspaceId, code: "4100", name: "Sales Revenue" },
      data: { name: "Operating Income", nameAr: "الدخل التشغيلي" },
    }),
    prisma.chartAccount.updateMany({
      where: { workspaceId, accountType: "REVENUE" },
      data: { accountType: "INCOME" },
    }),
    prisma.chartAccount.updateMany({
      where: { workspaceId, code: "5000", name: "Expenses" },
      data: { name: "Expense" },
    }),
    prisma.chartAccount.updateMany({
      where: { workspaceId, code: "5100", parentCode: "5000" },
      data: { parentCode: "5010" },
    }),
    prisma.chartAccount.updateMany({
      where: {
        workspaceId,
        code: { in: ["5200", "5300", "5400"] },
        parentCode: "5000",
      },
      data: { parentCode: "5020" },
    }),
  ]);
}

export function findBlockingClosedPeriod(
  accountingSettings: unknown,
  entryDate: Date
): FinancialPeriodItem | null {
  const root =
    accountingSettings &&
      typeof accountingSettings === "object" &&
      !Array.isArray(accountingSettings)
      ? (accountingSettings as Record<string, unknown>)
      : {};
  const periods = Array.isArray(root.financialPeriods)
    ? (root.financialPeriods as FinancialPeriodItem[])
    : [];
  const isoDay = entryDate.toISOString().slice(0, 10);
  for (const p of periods) {
    if (
      p.status === "CLOSED" &&
      p.preventNewTransactions &&
      p.startDate &&
      p.endDate &&
      isoDay >= p.startDate.slice(0, 10) &&
      isoDay <= p.endDate.slice(0, 10)
    ) {
      return p;
    }
  }
  return null;
}

const VALID_CENTER_TYPES = new Set<CostCenterType>([
  "DEPARTMENT",
  "BRANCH",
  "PROJECT",
  "WAREHOUSE",
  "VEHICLE_FLEET",
  "GENERAL",
]);

const VALID_BUDGET_PERIODS = new Set<BudgetPeriod>([
  "MONTHLY",
  "QUARTERLY",
  "ANNUAL",
]);

function readAccountingRoot(raw: unknown): Record<string, unknown> {
  return raw && typeof raw === "object" && !Array.isArray(raw)
    ? { ...(raw as Record<string, unknown>) }
    : {};
}

export function normalizeCostCenterProfile(raw: unknown): CostCenterProfileMeta {
  const obj = readAccountingRoot(raw);
  const centerType =
    typeof obj.centerType === "string" &&
    VALID_CENTER_TYPES.has(obj.centerType.toUpperCase() as CostCenterType)
      ? (obj.centerType.toUpperCase() as CostCenterType)
      : "DEPARTMENT";

  const budgetPeriod =
    typeof obj.budgetPeriod === "string" &&
    VALID_BUDGET_PERIODS.has(obj.budgetPeriod.toUpperCase() as BudgetPeriod)
      ? (obj.budgetPeriod.toUpperCase() as BudgetPeriod)
      : "MONTHLY";

  const rawBudget = obj.budgetLimit;
  const parsedBudget =
    rawBudget === null || rawBudget === undefined || rawBudget === ""
      ? null
      : Number(rawBudget);
  const budgetLimit =
    parsedBudget !== null && Number.isFinite(parsedBudget) && parsedBudget >= 0
      ? parsedBudget
      : null;

  const cleanStr = (v: unknown) => (typeof v === "string" ? v.trim() : "");
  const cleanOpt = (v: unknown) => {
    const s = cleanStr(v);
    return s || null;
  };

  const rawLinked = Array.isArray(obj.linkedAccountIds)
    ? Array.from(
        new Set(
          obj.linkedAccountIds
            .filter((v): v is string => typeof v === "string" && v.trim().length > 0)
            .map((v) => v.trim())
        )
      )
    : [];

  return {
    centerType,
    allowDirectPosting: obj.allowDirectPosting !== false,
    branchId: cleanOpt(obj.branchId),
    managerEmployeeId: cleanOpt(obj.managerEmployeeId),
    location: cleanStr(obj.location),
    phone: cleanStr(obj.phone),
    budgetLimit,
    budgetPeriod,
    startDate: cleanStr(obj.startDate),
    endDate: cleanStr(obj.endDate),
    defaultExpenseAccountId: cleanOpt(obj.defaultExpenseAccountId),
    defaultRevenueAccountId: cleanOpt(obj.defaultRevenueAccountId),
    linkedAccountIds: rawLinked,
    notes: cleanStr(obj.notes),
  };
}

export function readCostCenterProfiles(
  accountingSettings: unknown
): Record<string, CostCenterProfileMeta> {
  const root = readAccountingRoot(accountingSettings);
  const rawMap = readAccountingRoot(root.costCenterProfiles);
  const out: Record<string, CostCenterProfileMeta> = {};
  for (const [id, val] of Object.entries(rawMap)) {
    if (id.trim()) {
      out[id] = normalizeCostCenterProfile(val);
    }
  }
  return out;
}

export function writeCostCenterProfile(
  accountingSettings: unknown,
  costCenterId: string,
  meta: CostCenterProfileMeta
): Record<string, unknown> {
  const root = readAccountingRoot(accountingSettings);
  const currentMap = readAccountingRoot(root.costCenterProfiles);
  return {
    ...root,
    costCenterProfiles: {
      ...currentMap,
      [costCenterId]: meta,
    },
  };
}

export function removeCostCenterProfile(
  accountingSettings: unknown,
  costCenterId: string
): Record<string, unknown> {
  const root = readAccountingRoot(accountingSettings);
  const currentMap = readAccountingRoot(root.costCenterProfiles);
  delete currentMap[costCenterId];
  return {
    ...root,
    costCenterProfiles: currentMap,
  };
}
