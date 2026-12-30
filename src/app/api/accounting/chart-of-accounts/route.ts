import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { cleanOptionalString, handleApiError } from "@/lib/api-utils";
import { getOrCreateDefaultWorkspace } from "@/lib/workspace";
import { ensureStarterChartOfAccounts } from "@/lib/accounting";
import { requireAuthorizedUser } from "@/lib/auth";
import {
  readClientLedgerLinks,
  syncAllClientsAndReceivableAccounts,
  syncReceivableAccountCreated,
} from "@/lib/client-ledger-sync";
import {
  readSupplierLedgerLinks,
  syncAllSuppliersAndPayableAccounts,
  syncPayableAccountCreated,
} from "@/lib/supplier-ledger-sync";

export async function GET() {
  try {
    const auth = await requireAuthorizedUser("accounting", "view");
    if (auth.errorResponse) return auth.errorResponse;

    const workspace = await getOrCreateDefaultWorkspace();
    await ensureStarterChartOfAccounts(workspace.id);
    await syncAllClientsAndReceivableAccounts(workspace.id);
    await syncAllSuppliersAndPayableAccounts(workspace.id);

    const [accounts, ws] = await Promise.all([
      prisma.chartAccount.findMany({
        where: { workspaceId: workspace.id },
        orderBy: [{ code: "asc" }],
      }),
      prisma.workspace.findUnique({
        where: { id: workspace.id },
        select: { accountingSettings: true },
      }),
    ]);

    return NextResponse.json({
      accounts,
      clientLedgerLinks: readClientLedgerLinks(ws?.accountingSettings),
      supplierLedgerLinks: readSupplierLedgerLinks(ws?.accountingSettings),
    });
  } catch (error) {
    return handleApiError(error, "Failed to load chart of accounts");
  }
}

export async function POST(request: NextRequest) {
  try {
    const auth = await requireAuthorizedUser("accounting", "create");
    if (auth.errorResponse) return auth.errorResponse;

    const workspace = await getOrCreateDefaultWorkspace();
    const body = await request.json();

    const code = cleanOptionalString(body.code);
    const name = cleanOptionalString(body.name);
    if (!code || !name) {
      return NextResponse.json(
        { error: "Account code and name are required." },
        { status: 400 }
      );
    }

    const isGroup =
      typeof body.accountLevel === "string"
        ? body.accountLevel.toUpperCase() === "MAIN"
        : Boolean(body.isGroup);

    const parentCode = cleanOptionalString(body.parentCode);

    const account = await prisma.chartAccount.create({
      data: {
        workspaceId: workspace.id,
        code,
        name,
        nameAr: cleanOptionalString(body.nameAr),
        accountType: cleanOptionalString(body.accountType) ?? "ASSET",
        parentCode,
        isGroup,
        isActive: body.isActive !== false,
        description: cleanOptionalString(body.description),
      },
    });

    if (parentCode) {
      await prisma.chartAccount.updateMany({
        where: { workspaceId: workspace.id, code: parentCode, isGroup: false },
        data: { isGroup: true },
      });
    }

    await syncReceivableAccountCreated(workspace.id, {
      id: account.id,
      code: account.code,
      name: account.name,
      nameAr: account.nameAr,
      parentCode: account.parentCode,
      isGroup: account.isGroup,
      isActive: account.isActive,
    });
    await syncPayableAccountCreated(workspace.id, {
      id: account.id,
      code: account.code,
      name: account.name,
      nameAr: account.nameAr,
      parentCode: account.parentCode,
      isGroup: account.isGroup,
      isActive: account.isActive,
    });

    return NextResponse.json({ account }, { status: 201 });
  } catch (error) {
    return handleApiError(error, "Failed to create chart account");
  }
}
