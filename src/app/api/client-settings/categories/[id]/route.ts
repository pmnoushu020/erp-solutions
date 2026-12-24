import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { cleanOptionalString, handleApiError } from "@/lib/api-utils";
import { requireAuthorizedUser } from "@/lib/auth";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  try {
    const auth = await requireAuthorizedUser("clients", "edit");
    if (auth.errorResponse) return auth.errorResponse;

    const { id } = await context.params;
    const body = await request.json();

    const existing = await prisma.clientCategory.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json(
        { error: "Category not found." },
        { status: 404 }
      );
    }

    let nextParentId = existing.parentId;
    if (body.parentId !== undefined) {
      const cleanedParent = cleanOptionalString(body.parentId);
      if (cleanedParent === id) {
        return NextResponse.json(
          { error: "A category cannot be its own parent." },
          { status: 400 }
        );
      }
      nextParentId = cleanedParent;
    }

    const category = await prisma.clientCategory.update({
      where: { id },
      data: {
        name: cleanOptionalString(body.name) ?? existing.name,
        nameAr:
          body.nameAr !== undefined
            ? cleanOptionalString(body.nameAr)
            : existing.nameAr,
        parentId: nextParentId,
        description:
          body.description !== undefined
            ? cleanOptionalString(body.description)
            : existing.description,
        isActive:
          typeof body.isActive === "boolean"
            ? body.isActive
            : existing.isActive,
      },
      include: {
        parent: { select: { id: true, name: true, nameAr: true } },
        _count: { select: { children: true } },
      },
    });

    return NextResponse.json({ category });
  } catch (error) {
    return handleApiError(error, "Failed to update client category");
  }
}

export async function DELETE(_request: NextRequest, context: RouteContext) {
  try {
    const auth = await requireAuthorizedUser("clients", "delete");
    if (auth.errorResponse) return auth.errorResponse;

    const { id } = await context.params;
    await prisma.clientCategory.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error, "Failed to delete client category");
  }
}
