import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { cleanOptionalString, handleApiError } from "@/lib/api-utils";
import { round2, toNumber } from "@/lib/calculations";
import { getOrCreateDefaultWorkspace } from "@/lib/workspace";
import { recalcAccountBalance } from "@/lib/finance";
import { requireAuthorizedUser } from "@/lib/auth";
import { syncExpenseJournal } from "@/lib/erp-journal-sync";

function readObj(raw: unknown): Record<string, unknown> {
  return raw && typeof raw === "object" && !Array.isArray(raw)
    ? (raw as Record<string, unknown>)
    : {};
}

export function computeExpenseTax(
  amount: number,
  taxRate: number,
  taxType: string
): { effectiveRate: number; taxAmount: number; total: number } {
  const normalizedType = taxType.toUpperCase();
  if (
    normalizedType === "NO_TAX" ||
    normalizedType === "EXEMPT" ||
    normalizedType === "ZERO_RATED"
  ) {
    return { effectiveRate: 0, taxAmount: 0, total: round2(amount) };
  }
  if (normalizedType === "INCLUSIVE") {
    const net = taxRate > 0 ? round2(amount / (1 + taxRate / 100)) : round2(amount);
    const taxAmount = round2(amount - net);
    return { effectiveRate: taxRate, taxAmount, total: round2(amount) };
  }
  // EXCLUSIVE
  const taxAmount = round2((amount * taxRate) / 100);
  return { effectiveRate: taxRate, taxAmount, total: round2(amount + taxAmount) };
}

async function generateNextExpenseNumber(
  workspaceId: string,
  prefix: string
): Promise<string> {
  const safePrefix = prefix || "EXP-";
  const latest = await prisma.expense.findFirst({
    where: { workspaceId, expenseNumber: { startsWith: safePrefix } },
    orderBy: { expenseNumber: "desc" },
    select: { expenseNumber: true },
  });
  if (!latest) return `${safePrefix}0001`;
  const m = latest.expenseNumber.match(/(\d+)$/);
  const next = m ? Number.parseInt(m[1], 10) + 1 : 1;
  return `${safePrefix}${String(next).padStart(4, "0")}`;
}

export async function GET() {
  try {
    const auth = await requireAuthorizedUser("finance", "view");
    if (auth.errorResponse) return auth.errorResponse;

    const workspace = await getOrCreateDefaultWorkspace();
    const financeRoot = readObj(workspace.financeSettings);
    const incomeExpSettings = readObj(financeRoot["income-expenses"]);
    const expensePrefix =
      typeof incomeExpSettings.expensePrefix === "string"
        ? incomeExpSettings.expensePrefix
        : typeof financeRoot.expensePrefix === "string"
          ? financeRoot.expensePrefix
          : "EXP-";

    const [expenses, accounts, suppliers, costCenters, taxCodes, nextExpenseNumber] =
      await Promise.all([
        prisma.expense.findMany({
          where: { workspaceId: workspace.id },
          orderBy: [{ expenseDate: "desc" }, { createdAt: "desc" }],
          include: {
            treasuryAccount: {
              select: { id: true, name: true, nameAr: true, type: true },
            },
            supplier: {
              select: {
                id: true,
                supplierCode: true,
                name: true,
                nameAr: true,
                vatNumber: true,
              },
            },
            costCenter: {
              select: { id: true, code: true, name: true, nameAr: true },
            },
          },
        }),
        prisma.treasuryAccount.findMany({
          where: { workspaceId: workspace.id, isActive: true },
          orderBy: [{ isDefault: "desc" }, { name: "asc" }],
          select: {
            id: true,
            name: true,
            nameAr: true,
            type: true,
            currentBalance: true,
          },
        }),
        prisma.supplier.findMany({
          where: { workspaceId: workspace.id, isActive: true },
          orderBy: [{ name: "asc" }],
          select: {
            id: true,
            supplierCode: true,
            name: true,
            nameAr: true,
            vatNumber: true,
            phone: true,
            email: true,
          },
        }),
        prisma.costCenter.findMany({
          where: { workspaceId: workspace.id, isActive: true },
          orderBy: [{ code: "asc" }],
          select: { id: true, code: true, name: true, nameAr: true },
        }),
        prisma.zatcaTaxCode.findMany({
          where: { workspaceId: workspace.id, isActive: true },
          orderBy: [{ rate: "desc" }],
          select: { id: true, name: true, nameAr: true, rate: true, taxCategory: true },
        }),
        generateNextExpenseNumber(workspace.id, expensePrefix),
      ]);

    const rawCats = Array.isArray(financeRoot["expenses-categories"])
      ? (financeRoot["expenses-categories"] as Array<{
          id: string;
          name: string;
          nameAr?: string;
          isActive?: boolean;
        }>)
      : Array.isArray(financeRoot.expenseCategories)
        ? (financeRoot.expenseCategories as string[]).map((name, idx) => ({
            id: `cat-${idx}`,
            name,
            nameAr: "",
            isActive: true,
          }))
        : [
            { id: "cat-rent", name: "Rent", nameAr: "الإيجار", isActive: true },
            { id: "cat-util", name: "Utilities", nameAr: "المرافق والخدمات", isActive: true },
            { id: "cat-sal", name: "Salaries", nameAr: "الرواتب والأجور", isActive: true },
            { id: "cat-sup", name: "Supplies", nameAr: "المستلزمات", isActive: true },
            { id: "cat-mkt", name: "Marketing", nameAr: "التسويق والإعلان", isActive: true },
            { id: "cat-trv", name: "Travel", nameAr: "السفر والتنقل", isActive: true },
          ];

    const categories = rawCats.filter((c) => c && c.isActive !== false && c.name);

    return NextResponse.json({
      expenses,
      accounts,
      suppliers,
      costCenters,
      taxCodes,
      categories,
      nextExpenseNumber,
      settings: {
        expensePrefix,
        defaultTaxRate: Number(
          incomeExpSettings.defaultTaxRate ??
            financeRoot.defaultTaxRate ??
            workspace.defaultTaxRate ??
            15
        ),
        defaultExpenseStatus:
          typeof incomeExpSettings.defaultExpenseStatus === "string"
            ? incomeExpSettings.defaultExpenseStatus
            : "PAID",
        requireCategoryOnExpense: Boolean(
          incomeExpSettings.requireCategoryOnExpense
        ),
      },
    });
  } catch (error) {
    return handleApiError(error, "Failed to load expenses");
  }
}

export async function POST(request: NextRequest) {
  try {
    const auth = await requireAuthorizedUser("finance", "create");
    if (auth.errorResponse) return auth.errorResponse;

    const workspace = await getOrCreateDefaultWorkspace();
    const body = await request.json();
    const description = cleanOptionalString(body.description);
    if (!description) {
      return NextResponse.json(
        { error: "Expense description is required." },
        { status: 400 }
      );
    }

    const financeRoot = readObj(workspace.financeSettings);
    const incomeExpSettings = readObj(financeRoot["income-expenses"]);
    const expensePrefix =
      typeof incomeExpSettings.expensePrefix === "string"
        ? incomeExpSettings.expensePrefix
        : "EXP-";

    const expenseNumber =
      cleanOptionalString(body.expenseNumber) ??
      (await generateNextExpenseNumber(workspace.id, expensePrefix));

    const amount = round2(Math.max(0, toNumber(body.amount, 0)));
    const rawTaxRate = round2(Math.max(0, Math.min(100, toNumber(body.taxRate, 0))));
    const taxType = cleanOptionalString(body.taxType) ?? "EXCLUSIVE";
    const taxCode = cleanOptionalString(body.taxCode);
    const { effectiveRate, taxAmount, total } = computeExpenseTax(
      amount,
      rawTaxRate,
      taxType
    );

    const treasuryAccountId = cleanOptionalString(body.treasuryAccountId);
    const supplierId = cleanOptionalString(body.supplierId);
    const costCenterId = cleanOptionalString(body.costCenterId);
    let vendorName = cleanOptionalString(body.vendor);

    if (supplierId && !vendorName) {
      const sup = await prisma.supplier.findFirst({
        where: { id: supplierId, workspaceId: workspace.id },
        select: { name: true },
      });
      if (sup) vendorName = sup.name;
    }

    const expenseDate = body.expenseDate
      ? new Date(String(body.expenseDate))
      : new Date();

    const expense = await prisma.expense.create({
      data: {
        workspaceId: workspace.id,
        expenseNumber,
        treasuryAccountId,
        supplierId,
        costCenterId,
        category: cleanOptionalString(body.category),
        vendor: vendorName,
        description,
        amount,
        taxType,
        taxCode,
        taxRate: effectiveRate,
        taxAmount,
        total,
        currency: cleanOptionalString(body.currency) ?? workspace.defaultCurrency,
        expenseDate: Number.isNaN(expenseDate.getTime()) ? new Date() : expenseDate,
        paymentMethod: cleanOptionalString(body.paymentMethod) ?? "BANK_TRANSFER",
        status: cleanOptionalString(body.status) ?? "PAID",
        referenceNo: cleanOptionalString(body.referenceNo),
        notes: cleanOptionalString(body.notes),
        attachments: Array.isArray(body.attachments) ? body.attachments : undefined,
      },
      include: {
        treasuryAccount: { select: { id: true, name: true, nameAr: true, type: true } },
        supplier: {
          select: { id: true, supplierCode: true, name: true, nameAr: true, vatNumber: true },
        },
        costCenter: { select: { id: true, code: true, name: true, nameAr: true } },
      },
    });

    if (treasuryAccountId) {
      await recalcAccountBalance(treasuryAccountId);
    }
    await syncExpenseJournal(workspace.id, expense.id);

    return NextResponse.json({ expense }, { status: 201 });
  } catch (error) {
    return handleApiError(error, "Failed to create expense");
  }
}
