import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { cleanOptionalString, handleApiError } from "@/lib/api-utils";
import { getOrCreateDefaultWorkspace } from "@/lib/workspace";
import { requireAuthorizedUser } from "@/lib/auth";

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

    const existing = await prisma.costCenter.findFirst({
      where: { id, workspaceId: workspace.id },
    });
    if (!existing) {
      return NextResponse.json({ error: "Cost center not found." }, { status: 404 });
    }

    let nextParentId = existing.parentId;
    if (body.parentId !== undefined) {
      const requestedParent = cleanOptionalString(body.parentId);
      if (requestedParent === id) {
        return NextResponse.json(
          { error: "A cost center cannot be its own parent." },
          { status: 400 }
        );
      }
      nextParentId = requestedParent;
    }

    const nextIsActive =
      typeof body.status === "string"
        ? body.status.toUpperCase() !== "INACTIVE"
        : body.isActive !== undefined
          ? Boolean(body.isActive)
          : existing.isActive;

    const costCenter = await prisma.costCenter.update({
      where: { id },
      data: {
        code: cleanOptionalString(body.code) ?? existing.code,
        name: cleanOptionalString(body.name) ?? existing.name,
        nameAr: body.nameAr !== undefined ? cleanOptionalString(body.nameAr) : existing.nameAr,
        parentId: nextParentId,
        description: body.description !== undefined ? cleanOptionalString(body.description) : existing.description,
        isActive: nextIsActive,
      },
      include: {
        parent: { select: { id: true, code: true, name: true, nameAr: true } },
      },
    });

    return NextResponse.json({ costCenter });
  } catch (error) {
    return handleApiError(error, "Failed to update cost center");
  }
}

export async function DELETE(_request: NextRequest, context: RouteContext) {
  try {
    const auth = await requireAuthorizedUser("accounting", "delete");
    if (auth.errorResponse) return auth.errorResponse;

    const { id } = await context.params;
    const workspace = await getOrCreateDefaultWorkspace();
    const existing = await prisma.costCenter.findFirst({
      where: { id, workspaceId: workspace.id },
    });
    if (!existing) {
      return NextResponse.json({ error: "Cost center not found." }, { status: 404 });
    }

    await prisma.costCenter.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error, "Failed to delete cost center");
  }
}
