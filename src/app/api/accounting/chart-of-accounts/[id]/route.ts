import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { cleanOptionalString, handleApiError } from "@/lib/api-utils";
import { getOrCreateDefaultWorkspace } from "@/lib/workspace";
import { requireAuthorizedUser } from "@/lib/auth";
import {
  syncReceivableAccountDeleted,
  syncReceivableAccountUpdated,
} from "@/lib/client-ledger-sync";
import {
  syncPayableAccountDeleted,
  syncPayableAccountUpdated,
} from "@/lib/supplier-ledger-sync";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  try {
    const auth = await requireAuthorizedUser("accounting", "edit");
    if (auth.errorResponse) return auth.errorResponse;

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

    const nextCode = cleanOptionalString(body.code) ?? existing.code;
    const nextParentCode =
      body.parentCode !== undefined
        ? cleanOptionalString(body.parentCode)
        : existing.parentCode;

    if (nextParentCode && nextParentCode === nextCode) {
      return NextResponse.json(
        { error: "An account cannot be its own parent group." },
        { status: 400 }
      );
    }

    if (nextParentCode) {
      const allAccounts = await prisma.chartAccount.findMany({
        where: { workspaceId: workspace.id },
        select: { code: true, parentCode: true },
      });
      const parentMap = new Map(allAccounts.map((a) => [a.code, a.parentCode]));
      parentMap.set(nextCode, nextParentCode);
      const visited = new Set<string>([existing.code, nextCode]);
      let cursor: string | null | undefined = nextParentCode;
      while (cursor) {
        if (visited.has(cursor)) {
          return NextResponse.json(
            { error: "Circular parent group hierarchy is not allowed." },
            { status: 400 }
          );
        }
        visited.add(cursor);
        cursor = parentMap.get(cursor);
      }
    }

    const account = await prisma.chartAccount.update({
      where: { id },
      data: {
        code: nextCode,
        name: cleanOptionalString(body.name) ?? existing.name,
        nameAr: body.nameAr !== undefined ? cleanOptionalString(body.nameAr) : existing.nameAr,
        accountType: cleanOptionalString(body.accountType) ?? existing.accountType,
        parentCode: nextParentCode,
        isGroup: nextIsGroup,
        isActive: body.isActive !== undefined ? Boolean(body.isActive) : existing.isActive,
        description: body.description !== undefined ? cleanOptionalString(body.description) : existing.description,
      },
    });

    if (nextCode !== existing.code) {
      await prisma.chartAccount.updateMany({
        where: { workspaceId: workspace.id, parentCode: existing.code },
        data: { parentCode: nextCode },
      });
    }

    if (nextParentCode) {
      await prisma.chartAccount.updateMany({
        where: { workspaceId: workspace.id, code: nextParentCode, isGroup: false },
        data: { isGroup: true },
      });
    }

    await syncReceivableAccountUpdated(workspace.id, {
      id: account.id,
      code: account.code,
      name: account.name,
      nameAr: account.nameAr,
      parentCode: account.parentCode,
      isGroup: account.isGroup,
      isActive: account.isActive,
    });
    await syncPayableAccountUpdated(workspace.id, {
      id: account.id,
      code: account.code,
      name: account.name,
      nameAr: account.nameAr,
      parentCode: account.parentCode,
      isGroup: account.isGroup,
      isActive: account.isActive,
    });

    return NextResponse.json({ account });
  } catch (error) {
    return handleApiError(error, "Failed to update chart account");
  }
}

export async function DELETE(_request: NextRequest, context: RouteContext) {
  try {
    const auth = await requireAuthorizedUser("accounting", "delete");
    if (auth.errorResponse) return auth.errorResponse;

    const { id } = await context.params;
    const workspace = await getOrCreateDefaultWorkspace();
    const existing = await prisma.chartAccount.findFirst({
      where: { id, workspaceId: workspace.id },
    });
    if (!existing) {
      return NextResponse.json({ error: "Account not found." }, { status: 404 });
    }

    const childCount = await prisma.chartAccount.count({
      where: { workspaceId: workspace.id, parentCode: existing.code },
    });
    if (childCount > 0) {
      return NextResponse.json(
        { error: "Cannot delete a group that still contains sub-groups or sub-accounts." },
        { status: 400 }
      );
    }

    const syncDel = await syncReceivableAccountDeleted(workspace.id, id);
    if (syncDel.blockedError) {
      return NextResponse.json({ error: syncDel.blockedError }, { status: 409 });
    }
    const syncSupDel = await syncPayableAccountDeleted(workspace.id, id);
    if (syncSupDel.blockedError) {
      return NextResponse.json({ error: syncSupDel.blockedError }, { status: 409 });
    }

    await prisma.chartAccount.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error, "Failed to delete chart account (may have journal lines)");
  }
}
