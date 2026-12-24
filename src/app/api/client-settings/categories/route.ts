import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { cleanOptionalString, handleApiError } from "@/lib/api-utils";
import { getOrCreateDefaultWorkspace } from "@/lib/workspace";
import { requireAuthorizedUser } from "@/lib/auth";

export async function GET() {
  try {
    const auth = await requireAuthorizedUser("clients", "view");
    if (auth.errorResponse) return auth.errorResponse;

    const workspace = await getOrCreateDefaultWorkspace();
    const categories = await prisma.clientCategory.findMany({
      where: { workspaceId: workspace.id },
      orderBy: [{ name: "asc" }],
      include: {
        parent: { select: { id: true, name: true, nameAr: true } },
        _count: { select: { children: true } },
      },
    });
    return NextResponse.json({ categories });
  } catch (error) {
    return handleApiError(error, "Failed to load client categories");
  }
}

export async function POST(request: NextRequest) {
  try {
    const auth = await requireAuthorizedUser("clients", "create");
    if (auth.errorResponse) return auth.errorResponse;

    const workspace = await getOrCreateDefaultWorkspace();
    const body = await request.json();

    const name = cleanOptionalString(body.name);
    if (!name) {
      return NextResponse.json(
        { error: "Category name is required." },
        { status: 400 }
      );
    }

    const parentId = cleanOptionalString(body.parentId);
    if (parentId) {
      const parentExists = await prisma.clientCategory.findFirst({
        where: { id: parentId, workspaceId: workspace.id },
        select: { id: true },
      });
      if (!parentExists) {
        return NextResponse.json(
          { error: "Selected parent category was not found." },
          { status: 404 }
        );
      }
    }

    const category = await prisma.clientCategory.create({
      data: {
        workspaceId: workspace.id,
        name,
        nameAr: cleanOptionalString(body.nameAr),
        parentId,
        description: cleanOptionalString(body.description),
        isActive: body.isActive !== false,
      },
      include: {
        parent: { select: { id: true, name: true, nameAr: true } },
        _count: { select: { children: true } },
      },
    });

    return NextResponse.json({ category }, { status: 201 });
  } catch (error) {
    return handleApiError(error, "Failed to create client category");
  }
}
