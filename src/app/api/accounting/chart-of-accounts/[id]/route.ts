import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { cleanOptionalString, handleApiError } from "@/lib/api-utils";
import { getOrCreateDefaultWorkspace } from "@/lib/workspace";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  try {
    const { id } = await context.params;
    const workspace = await getOrCreateDefaultWorkspace();
    const body = await request.json();

    const existing = await prisma.chartAccount.findFirst({
      where: { id, workspaceId: workspace.id },
    });
    if (!existing) {
      return NextResponse.json({ error: "Account not found." }, { status: 404 });
    }

    const nextIsGroup =
      typeof body.accountLevel === "string"
        ? body.accountLevel.toUpperCase() === "MAIN"
        : body.isGroup !== undefined
          ? Boolean(body.isGroup)
          : existing.isGroup;

    const account = await prisma.chartAccount.update({
      where: { id },
      data: {
        code: cleanOptionalString(body.code) ?? existing.code,
        name: cleanOptionalString(body.name) ?? existing.name,
        nameAr: body.nameAr !== undefined ? cleanOptionalString(body.nameAr) : existing.nameAr,
        accountType: cleanOptionalString(body.accountType) ?? existing.accountType,
        parentCode: body.parentCode !== undefined ? cleanOptionalString(body.parentCode) : existing.parentCode,
        isGroup: nextIsGroup,
        isActive: body.isActive !== undefined ? Boolean(body.isActive) : existing.isActive,
        description: body.description !== undefined ? cleanOptionalString(body.description) : existing.description,
      },
    });

    return NextResponse.json({ account });
  } catch (error) {
    return handleApiError(error, "Failed to update chart account");
  }
}

export async function DELETE(_request: NextRequest, context: RouteContext) {
  try {
    const { id } = await context.params;
    const workspace = await getOrCreateDefaultWorkspace();
    const existing = await prisma.chartAccount.findFirst({
      where: { id, workspaceId: workspace.id },
    });
    if (!existing) {
      return NextResponse.json({ error: "Account not found." }, { status: 404 });
    }

    await prisma.chartAccount.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error, "Failed to delete chart account (may have journal lines)");
  }
}
