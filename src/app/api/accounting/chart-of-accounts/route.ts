import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { cleanOptionalString, handleApiError } from "@/lib/api-utils";
import { getOrCreateDefaultWorkspace } from "@/lib/workspace";
import { ensureStarterChartOfAccounts } from "@/lib/accounting";
import { suggestNextChartAccountCode } from "@/lib/chart-account-utils";

export async function GET() {
  try {
    const workspace = await getOrCreateDefaultWorkspace();
    await ensureStarterChartOfAccounts(workspace.id);

    const accounts = await prisma.chartAccount.findMany({
      where: { workspaceId: workspace.id },
      orderBy: [{ code: "asc" }],
    });

    return NextResponse.json({ accounts });
  } catch (error) {
    return handleApiError(error, "Failed to load chart of accounts");
  }
}

export async function POST(request: NextRequest) {
  try {
    const workspace = await getOrCreateDefaultWorkspace();
    const body = await request.json();

    const name = cleanOptionalString(body.name);
    if (!name) {
      return NextResponse.json(
        { error: "Ledger name is required." },
        { status: 400 }
      );
    }

    const accountType = cleanOptionalString(body.accountType) ?? "ASSET";
    const parentCode = cleanOptionalString(body.parentCode);

    const duplicateName = await prisma.chartAccount.findFirst({
      where: {
        workspaceId: workspace.id,
        name: { equals: name, mode: "insensitive" },
      },
      select: { id: true, code: true, name: true },
    });
    if (duplicateName) {
      return NextResponse.json(
        {
          error: `A ledger named "${duplicateName.name}" (${duplicateName.code}) already exists. Ledger names must be unique.`,
        },
        { status: 409 }
      );
    }

    let code = cleanOptionalString(body.code);
    if (!code || body.autoGenerateCode === true) {
      const existingAccounts = await prisma.chartAccount.findMany({
        where: { workspaceId: workspace.id },
        select: { code: true, parentCode: true, accountType: true },
      });
      code = suggestNextChartAccountCode(parentCode, accountType, existingAccounts);
    } else {
      const duplicateCode = await prisma.chartAccount.findFirst({
        where: {
          workspaceId: workspace.id,
          code: { equals: code, mode: "insensitive" },
        },
        select: { id: true, code: true },
      });
      if (duplicateCode) {
        return NextResponse.json(
          {
            error: `Account code "${duplicateCode.code}" already exists. Codes must be unique.`,
          },
          { status: 409 }
        );
      }
    }

    const isGroup =
      typeof body.accountLevel === "string"
        ? body.accountLevel.toUpperCase() === "MAIN"
        : Boolean(body.isGroup);

    const account = await prisma.chartAccount.create({
      data: {
        workspaceId: workspace.id,
        code,
        name,
        nameAr: cleanOptionalString(body.nameAr),
        accountType,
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

    return NextResponse.json({ account }, { status: 201 });
  } catch (error) {
    return handleApiError(error, "Failed to create chart account");
  }
}
