import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { cleanOptionalString, handleApiError } from "@/lib/api-utils";
import { getOrCreateDefaultWorkspace } from "@/lib/workspace";
import { requireAuthorizedUser } from "@/lib/auth";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function GET(_request: NextRequest, context: RouteContext) {
  try {
    const auth = await requireAuthorizedUser("accounting", "view");
    if (auth.errorResponse) return auth.errorResponse;

    const { id } = await context.params;
    const workspace = await getOrCreateDefaultWorkspace();
    const entry = await prisma.journalEntry.findFirst({
      where: { id, workspaceId: workspace.id },
      include: {
        lines: {
          include: {
            account: { select: { id: true, code: true, name: true, nameAr: true } },
            costCenter: { select: { id: true, code: true, name: true, nameAr: true } },
          },
        },
      },
    });
    if (!entry) {
      return NextResponse.json({ error: "Journal entry not found." }, { status: 404 });
    }
    return NextResponse.json({ entry });
  } catch (error) {
    return handleApiError(error, "Failed to load journal entry");
  }
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  try {
    const auth = await requireAuthorizedUser("accounting", "edit");
    if (auth.errorResponse) return auth.errorResponse;

    const { id } = await context.params;
    const workspace = await getOrCreateDefaultWorkspace();
    const body = await request.json();

    const existing = await prisma.journalEntry.findFirst({
      where: { id, workspaceId: workspace.id },
    });
    if (!existing) {
      return NextResponse.json({ error: "Journal entry not found." }, { status: 404 });
    }

    const entry = await prisma.journalEntry.update({
      where: { id },
      data: {
        status: cleanOptionalString(body.status) ?? existing.status,
        description:
          body.description !== undefined
            ? cleanOptionalString(body.description)
            : existing.description,
        notes: body.notes !== undefined ? cleanOptionalString(body.notes) : existing.notes,
      },
    });

    return NextResponse.json({ entry });
  } catch (error) {
    return handleApiError(error, "Failed to update journal entry");
  }
}

export async function DELETE(_request: NextRequest, context: RouteContext) {
  try {
    const auth = await requireAuthorizedUser("accounting", "delete");
    if (auth.errorResponse) return auth.errorResponse;

    const { id } = await context.params;
    const workspace = await getOrCreateDefaultWorkspace();
    const existing = await prisma.journalEntry.findFirst({
      where: { id, workspaceId: workspace.id },
    });
    if (!existing) {
      return NextResponse.json({ error: "Journal entry not found." }, { status: 404 });
    }

    await prisma.journalEntry.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error, "Failed to delete journal entry");
  }
}
