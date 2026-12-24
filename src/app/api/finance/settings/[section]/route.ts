import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { handleApiError } from "@/lib/api-utils";
import { getOrCreateDefaultWorkspace } from "@/lib/workspace";
import { requireAuthorizedUser } from "@/lib/auth";

const VALID_SECTIONS = new Set([
  "expenses-categories",
  "incomes-categories",
  "income-expenses",
  "employees-default-treasuries",
]);

interface CategoryItem {
  id: string;
  name: string;
  nameAr: string;
  description: string;
  isActive: boolean;
}

const DEFAULT_EXPENSE_CATEGORIES: CategoryItem[] = [
  { id: "exp-cat-rent", name: "Rent", nameAr: "الإيجار", description: "Office, store, and warehouse rent expenses.", isActive: true },
  { id: "exp-cat-utilities", name: "Utilities", nameAr: "المرافق والخدمات", description: "Electricity, water, internet, and telecom bills.", isActive: true },
  { id: "exp-cat-salaries", name: "Salaries", nameAr: "الرواتب والأجور", description: "Staff salaries, allowances, and payroll costs.", isActive: true },
  { id: "exp-cat-supplies", name: "Supplies", nameAr: "المستلزمات", description: "Office and operational consumables.", isActive: true },
  { id: "exp-cat-marketing", name: "Marketing", nameAr: "التسويق والإعلان", description: "Advertising campaigns and promotional spend.", isActive: true },
  { id: "exp-cat-travel", name: "Travel", nameAr: "السفر والتنقل", description: "Business travel, fuel, and transportation.", isActive: true },
];

const DEFAULT_INCOME_CATEGORIES: CategoryItem[] = [
  { id: "inc-cat-service", name: "Service Revenue", nameAr: "إيرادات الخدمات", description: "Consulting, maintenance, and service fees.", isActive: true },
  { id: "inc-cat-commission", name: "Commission", nameAr: "العمولات", description: "Referral and partner commissions earned.", isActive: true },
  { id: "inc-cat-refund", name: "Refund Received", nameAr: "مبالغ مستردة", description: "Cashback or vendor refunds credited back.", isActive: true },
  { id: "inc-cat-other", name: "Other Income", nameAr: "إيرادات أخرى", description: "Miscellaneous non-operating income.", isActive: true },
];

const DEFAULT_INCOME_EXPENSES = {
  expensePrefix: "EXP-",
  incomePrefix: "INC-",
  accountPrefix: "ACC-",
  defaultTaxRate: 15,
  defaultAccount: "Main Treasury",
  autoUpdateBalances: true,
  requireApprovalOnExpense: false,
  requireApprovalOnIncome: false,
  requireCategoryOnExpense: false,
  requireCategoryOnIncome: false,
  allowNegativeTreasuryBalance: false,
  autoCreateJournalEntry: true,
  defaultExpenseStatus: "PAID",
  defaultIncomeStatus: "RECEIVED",
};

function readFinanceRoot(raw: unknown): Record<string, unknown> {
  return raw && typeof raw === "object" && !Array.isArray(raw)
    ? (raw as Record<string, unknown>)
    : {};
}

function hydrateCategories(
  root: Record<string, unknown>,
  sectionKey: "expenses-categories" | "incomes-categories",
  legacyArrayKey: "expenseCategories" | "incomeCategories",
  defaults: CategoryItem[]
): CategoryItem[] {
  const saved = root[sectionKey];
  if (Array.isArray(saved)) {
    return saved as CategoryItem[];
  }
  const legacy = root[legacyArrayKey];
  if (Array.isArray(legacy) && legacy.length > 0) {
    return legacy
      .filter((x): x is string => typeof x === "string" && x.trim().length > 0)
      .map((name, idx) => ({
        id: `${sectionKey}-${idx + 1}`,
        name: name.trim(),
        nameAr: "",
        description: "",
        isActive: true,
      }));
  }
  return defaults;
}

interface RouteContext {
  params: Promise<{ section: string }>;
}

export async function GET(_request: NextRequest, context: RouteContext) {
  try {
    const auth = await requireAuthorizedUser("finance", "view");
    if (auth.errorResponse) return auth.errorResponse;

    const { section } = await context.params;
    if (!VALID_SECTIONS.has(section)) {
      return NextResponse.json(
        { error: "Unknown finance settings section." },
        { status: 404 }
      );
    }

    const workspace = await getOrCreateDefaultWorkspace();
    const root = readFinanceRoot(workspace.financeSettings);

    if (section === "expenses-categories") {
      return NextResponse.json({
        data: hydrateCategories(
          root,
          "expenses-categories",
          "expenseCategories",
          DEFAULT_EXPENSE_CATEGORIES
        ),
      });
    }

    if (section === "incomes-categories") {
      return NextResponse.json({
        data: hydrateCategories(
          root,
          "incomes-categories",
          "incomeCategories",
          DEFAULT_INCOME_CATEGORIES
        ),
      });
    }

    const accounts = await prisma.treasuryAccount.findMany({
      where: { workspaceId: workspace.id, isActive: true },
      orderBy: [{ isDefault: "desc" }, { name: "asc" }],
      select: { id: true, name: true, nameAr: true, type: true, accountCode: true },
    });

    if (section === "income-expenses") {
      const savedSection = readFinanceRoot(root["income-expenses"]);
      const legacyMerged: Record<string, unknown> = {};
      for (const key of [
        "expensePrefix",
        "incomePrefix",
        "accountPrefix",
        "defaultTaxRate",
        "defaultAccount",
        "autoUpdateBalances",
        "requireApprovalOnExpense",
      ]) {
        if (root[key] !== undefined) legacyMerged[key] = root[key];
      }
      return NextResponse.json({
        data: {
          ...DEFAULT_INCOME_EXPENSES,
          ...legacyMerged,
          ...savedSection,
        },
        accounts,
      });
    }

    // employees-default-treasuries
    const savedEmployees = Array.isArray(root["employees-default-treasuries"])
      ? root["employees-default-treasuries"]
      : [];
    return NextResponse.json({
      data: savedEmployees,
      accounts,
    });
  } catch (error) {
    return handleApiError(error, "Failed to load finance settings");
  }
}

async function saveSection(request: NextRequest, context: RouteContext) {
  try {
    const { section } = await context.params;
    if (!VALID_SECTIONS.has(section)) {
      return NextResponse.json(
        { error: "Unknown finance settings section." },
        { status: 404 }
      );
    }

    const body = await request.json();
    const nextValue = body?.data !== undefined ? body.data : body;
    const workspace = await getOrCreateDefaultWorkspace();
    const root = readFinanceRoot(workspace.financeSettings);

    const nextRoot: Record<string, unknown> = {
      ...root,
      [section]: nextValue,
    };

    if (section === "expenses-categories" && Array.isArray(nextValue)) {
      nextRoot.expenseCategories = nextValue
        .filter((x) => x && x.isActive !== false && typeof x.name === "string")
        .map((x) => x.name.trim())
        .filter(Boolean);
    }

    if (section === "incomes-categories" && Array.isArray(nextValue)) {
      nextRoot.incomeCategories = nextValue
        .filter((x) => x && x.isActive !== false && typeof x.name === "string")
        .map((x) => x.name.trim())
        .filter(Boolean);
    }

    if (section === "income-expenses" && nextValue && typeof nextValue === "object") {
      const obj = nextValue as Record<string, unknown>;
      for (const key of [
        "expensePrefix",
        "incomePrefix",
        "accountPrefix",
        "defaultTaxRate",
        "defaultAccount",
        "autoUpdateBalances",
        "requireApprovalOnExpense",
      ]) {
        if (obj[key] !== undefined) nextRoot[key] = obj[key];
      }
    }

    await prisma.workspace.update({
      where: { id: workspace.id },
      data: { financeSettings: nextRoot as unknown as object },
    });

    return NextResponse.json({ data: nextValue });
  } catch (error) {
    return handleApiError(error, "Failed to save finance settings");
  }
}

export const PATCH = saveSection;
export const PUT = saveSection;
