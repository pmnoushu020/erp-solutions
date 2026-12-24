import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { handleApiError } from "@/lib/api-utils";
import { getOrCreateDefaultWorkspace } from "@/lib/workspace";
import { requireAuthorizedUser } from "@/lib/auth";

const DEFAULT_SETTINGS = {
  expensePrefix: "EXP-",
  incomePrefix: "INC-",
  accountPrefix: "ACC-",
  defaultTaxRate: 15,
  defaultAccount: "Main Treasury",
  requireApprovalOnExpense: false,
  autoUpdateBalances: true,
  expenseCategories: ["Rent", "Utilities", "Salaries", "Supplies", "Marketing", "Travel"],
  incomeCategories: ["Service Revenue", "Commission", "Refund Received", "Other Income"],
};

export async function GET() {
  try {
    const auth = await requireAuthorizedUser("finance", "view");
    if (auth.errorResponse) return auth.errorResponse;

    const workspace = await getOrCreateDefaultWorkspace();
    const accounts = await prisma.treasuryAccount.findMany({
      where: { workspaceId: workspace.id, isActive: true },
      orderBy: [{ isDefault: "desc" }, { name: "asc" }],
      select: { id: true, name: true, nameAr: true },
    });
    const saved =
      workspace.financeSettings &&
      typeof workspace.financeSettings === "object" &&
      !Array.isArray(workspace.financeSettings)
        ? (workspace.financeSettings as Record<string, unknown>)
        : {};
    return NextResponse.json({
      settings: { ...DEFAULT_SETTINGS, ...saved },
      accounts,
    });
  } catch (error) {
    return handleApiError(error, "Failed to load finance settings");
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const auth = await requireAuthorizedUser("finance", "edit");
    if (auth.errorResponse) return auth.errorResponse;

    const workspace = await getOrCreateDefaultWorkspace();
    const body = await request.json();
    const existing =
      workspace.financeSettings &&
      typeof workspace.financeSettings === "object" &&
      !Array.isArray(workspace.financeSettings)
        ? (workspace.financeSettings as Record<string, unknown>)
        : {};
    const next = { ...DEFAULT_SETTINGS, ...existing, ...(body.settings ?? body) };
    await prisma.workspace.update({
      where: { id: workspace.id },
      data: { financeSettings: next as unknown as object },
    });
    return NextResponse.json({ settings: next });
  } catch (error) {
    return handleApiError(error, "Failed to save finance settings");
  }
}
