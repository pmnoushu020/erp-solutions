import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { cleanOptionalString, handleApiError } from "@/lib/api-utils";
import { requireAuthorizedUser } from "@/lib/auth";

interface RouteContext {
  params: Promise<{ id: string }>;
}

function slugifyKey(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[^a-z0-9_]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 50);
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  try {
    const auth = await requireAuthorizedUser("clients", "edit");
    if (auth.errorResponse) return auth.errorResponse;

    const { id } = await context.params;
    const body = await request.json();

    const existing = await prisma.clientRelatedForm.findUnique({
      where: { id },
    });
    if (!existing) {
      return NextResponse.json(
        { error: "Related form not found." },
        { status: 404 }
      );
    }

    const nextKey =
      body.formKey !== undefined
        ? slugifyKey(cleanOptionalString(body.formKey) ?? existing.formKey) ||
          existing.formKey
        : existing.formKey;

    const form = await prisma.clientRelatedForm.update({
      where: { id },
      data: {
        name: cleanOptionalString(body.name) ?? existing.name,
        formKey: nextKey,
        description:
          body.description !== undefined
            ? cleanOptionalString(body.description)
            : existing.description,
        isActive:
          typeof body.isActive === "boolean"
            ? body.isActive
            : existing.isActive,
        permissions:
          body.permissions !== undefined
            ? body.permissions && typeof body.permissions === "object"
              ? (body.permissions as Prisma.InputJsonValue)
              : Prisma.JsonNull
            : undefined,
      },
    });

    return NextResponse.json({ form });
  } catch (error) {
    return handleApiError(error, "Failed to update related form");
  }
}

export async function DELETE(_request: NextRequest, context: RouteContext) {
  try {
    const auth = await requireAuthorizedUser("clients", "delete");
    if (auth.errorResponse) return auth.errorResponse;

    const { id } = await context.params;
    await prisma.clientRelatedForm.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error, "Failed to delete related form");
  }
}
