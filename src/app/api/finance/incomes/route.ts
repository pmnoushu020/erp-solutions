import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { cleanOptionalString, handleApiError } from "@/lib/api-utils";
import { round2, toNumber } from "@/lib/calculations";
import { getOrCreateDefaultWorkspace } from "@/lib/workspace";
import { recalcAccountBalance } from "@/lib/finance";
import { requireAuthorizedUser } from "@/lib/auth";
import { syncIncomeJournal } from "@/lib/erp-journal-sync";

async function generateNextIncomeNumber(workspaceId: string): Promise<string> {
  const latest = await prisma.income.findFirst({
    where: { workspaceId, incomeNumber: { startsWith: "INC-" } },
    orderBy: { incomeNumber: "desc" },
    select: { incomeNumber: true },
  });
  if (!latest) return "INC-0001";
  const m = latest.incomeNumber.match(/INC-(\d+)/);
  const next = m ? Number.parseInt(m[1], 10) + 1 : 1;
  return `INC-${String(next).padStart(4, "0")}`;
}

export async function GET() {
  try {
    const auth = await requireAuthorizedUser("finance", "view");
    if (auth.errorResponse) return auth.errorResponse;

    const workspace = await getOrCreateDefaultWorkspace();
    const [incomes, accounts] = await Promise.all([
      prisma.income.findMany({
        where: { workspaceId: workspace.id },
        orderBy: [{ incomeDate: "desc" }, { createdAt: "desc" }],
        include: {
          treasuryAccount: { select: { id: true, name: true, nameAr: true, type: true } },
        },
      }),
      prisma.treasuryAccount.findMany({
        where: { workspaceId: workspace.id, isActive: true },
        orderBy: [{ isDefault: "desc" }, { name: "asc" }],
        select: { id: true, name: true, nameAr: true, type: true, currentBalance: true },
      }),
    ]);

    return NextResponse.json({ incomes, accounts });
  } catch (error) {
    return handleApiError(error, "Failed to load incomes");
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
      return NextResponse.json({ error: "Income description is required." }, { status: 400 });
    }

    const incomeNumber =
      cleanOptionalString(body.incomeNumber) ?? (await generateNextIncomeNumber(workspace.id));
    const amount = round2(Math.max(0, toNumber(body.amount, 0)));
    const taxRate = round2(Math.max(0, Math.min(100, toNumber(body.taxRate, 0))));
    const taxAmount = round2((amount * taxRate) / 100);
    const total = round2(amount + taxAmount);
    const treasuryAccountId = cleanOptionalString(body.treasuryAccountId);
    const incomeDate = body.incomeDate ? new Date(String(body.incomeDate)) : new Date();

    const income = await prisma.income.create({
      data: {
        workspaceId: workspace.id,
        incomeNumber,
        treasuryAccountId,
        category: cleanOptionalString(body.category),
        payer: cleanOptionalString(body.payer),
        description,
        amount,
        taxRate,
        taxAmount,
        total,
        currency: cleanOptionalString(body.currency) ?? workspace.defaultCurrency,
        incomeDate: Number.isNaN(incomeDate.getTime()) ? new Date() : incomeDate,
        paymentMethod: cleanOptionalString(body.paymentMethod) ?? "BANK_TRANSFER",
        status: cleanOptionalString(body.status) ?? "RECEIVED",
        referenceNo: cleanOptionalString(body.referenceNo),
        notes: cleanOptionalString(body.notes),
        attachments: Array.isArray(body.attachments) ? body.attachments : undefined,
      },
      include: {
        treasuryAccount: { select: { id: true, name: true, nameAr: true, type: true } },
      },
    });

    if (treasuryAccountId) {
      await recalcAccountBalance(treasuryAccountId);
    }
    await syncIncomeJournal(workspace.id, income.id);

    return NextResponse.json({ income }, { status: 201 });
  } catch (error) {
    return handleApiError(error, "Failed to create income");
  }
}
