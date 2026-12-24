import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { cleanOptionalString, handleApiError } from "@/lib/api-utils";
import { round2, toNumber } from "@/lib/calculations";
import { getOrCreateDefaultWorkspace } from "@/lib/workspace";
import { ensureStarterChartOfAccounts } from "@/lib/accounting";
import { requireAuthorizedUser } from "@/lib/auth";

async function generateNextAccountCode(workspaceId: string): Promise<string> {
  const latest = await prisma.treasuryAccount.findFirst({
    where: { workspaceId, accountCode: { startsWith: "ACC-" } },
    orderBy: { accountCode: "desc" },
    select: { accountCode: true },
  });
  if (!latest) return "ACC-0001";
  const m = latest.accountCode.match(/ACC-(\d+)/);
  const next = m ? Number.parseInt(m[1], 10) + 1 : 1;
  return `ACC-${String(next).padStart(4, "0")}`;
}

export async function GET() {
  try {
    const auth = await requireAuthorizedUser("finance", "view");
    if (auth.errorResponse) return auth.errorResponse;

    const workspace = await getOrCreateDefaultWorkspace();
    await ensureStarterChartOfAccounts(workspace.id);

    const [count, chartAccounts] = await Promise.all([
      prisma.treasuryAccount.count({
        where: { workspaceId: workspace.id },
      }),
      prisma.chartAccount.findMany({
        where: { workspaceId: workspace.id, isActive: true, isGroup: false },
        orderBy: [{ code: "asc" }],
        select: { id: true, code: true, name: true, nameAr: true, accountType: true },
      }),
    ]);

    if (count === 0) {
      const cashAcc = chartAccounts.find((a) => a.code === "1101");
      await prisma.treasuryAccount.create({
        data: {
          workspaceId: workspace.id,
          accountCode: "ACC-0001",
          type: "TREASURY",
          name: "Main Treasury",
          nameAr: "الخزينة الرئيسية",
          currency: workspace.defaultCurrency,
          openingBalance: 0,
          currentBalance: 0,
          isDefault: true,
          isActive: true,
          chartAccountId: cashAcc?.id ?? null,
        },
      });
    }

    const accounts = await prisma.treasuryAccount.findMany({
      where: { workspaceId: workspace.id },
      orderBy: [{ isDefault: "desc" }, { createdAt: "asc" }],
      include: { _count: { select: { expenses: true, incomes: true } } },
    });
    return NextResponse.json({ accounts, chartAccounts });
  } catch (error) {
    return handleApiError(error, "Failed to load treasury & bank accounts");
  }
}

export async function POST(request: NextRequest) {
  try {
    const auth = await requireAuthorizedUser("finance", "create");
    if (auth.errorResponse) return auth.errorResponse;

    const workspace = await getOrCreateDefaultWorkspace();
    const body = await request.json();
    const name = cleanOptionalString(body.name);
    if (!name) {
      return NextResponse.json({ error: "Account name is required." }, { status: 400 });
    }

    const accountCode =
      cleanOptionalString(body.accountCode) ?? (await generateNextAccountCode(workspace.id));
    const openingBalance = round2(toNumber(body.openingBalance, 0));
    const isDefault = Boolean(body.isDefault);
    const viewPermission =
      body.viewPermission === "SPECIFIC_USERS" || body.viewPermission === "ONLY_ME"
        ? body.viewPermission
        : "EVERYONE";
    const viewUsers =
      viewPermission === "SPECIFIC_USERS" && Array.isArray(body.viewUsers)
        ? body.viewUsers.filter((u: unknown): u is string => typeof u === "string" && u.trim() !== "")
        : [];

    const account = await prisma.$transaction(async (tx) => {
      if (isDefault) {
        await tx.treasuryAccount.updateMany({
          where: { workspaceId: workspace.id, isDefault: true },
          data: { isDefault: false },
        });
      }
      return tx.treasuryAccount.create({
        data: {
          workspaceId: workspace.id,
          accountCode,
          type: body.type === "BANK_ACCOUNT" ? "BANK_ACCOUNT" : "TREASURY",
          name,
          nameAr: cleanOptionalString(body.nameAr),
          bankName: cleanOptionalString(body.bankName),
          accountNumber: cleanOptionalString(body.accountNumber),
          iban: cleanOptionalString(body.iban),
          swiftCode: cleanOptionalString(body.swiftCode),
          currency: cleanOptionalString(body.currency) ?? workspace.defaultCurrency,
          openingBalance,
          currentBalance: openingBalance,
          isDefault,
          isActive: body.isActive !== false,
          viewPermission,
          viewUsers,
          chartAccountId: cleanOptionalString(body.chartAccountId),
          notes: cleanOptionalString(body.notes),
        },
      });
    });

    return NextResponse.json({ account }, { status: 201 });
  } catch (error) {
    return handleApiError(error, "Failed to create account");
  }
}
