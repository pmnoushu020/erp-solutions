import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { cleanOptionalString, handleApiError } from "@/lib/api-utils";
import { requireAuthorizedUser } from "@/lib/auth";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  try {
    const auth = await requireAuthorizedUser("sales", "edit");
    if (auth.errorResponse) return auth.errorResponse;

    const { id } = await context.params;
    const body = await request.json();

    const existing = await prisma.itemNote.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json(
        { error: "Item note not found." },
        { status: 404 }
      );
    }

    const note = await prisma.itemNote.update({
      where: { id },
      data: {
        title: cleanOptionalString(body.title) ?? existing.title,
        content: cleanOptionalString(body.content) ?? existing.content,
        contentAr:
          body.contentAr !== undefined
            ? cleanOptionalString(body.contentAr)
            : existing.contentAr,
        isActive:
          typeof body.isActive === "boolean"
            ? body.isActive
            : existing.isActive,
      },
    });

    return NextResponse.json({ note });
  } catch (error) {
    return handleApiError(error, "Failed to update item note");
  }
}

export async function DELETE(_request: NextRequest, context: RouteContext) {
  try {
    const auth = await requireAuthorizedUser("sales", "delete");
    if (auth.errorResponse) return auth.errorResponse;

    const { id } = await context.params;
    await prisma.itemNote.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error, "Failed to delete item note");
  }
}
