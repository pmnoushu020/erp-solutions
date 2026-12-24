import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { cleanOptionalString, handleApiError } from "@/lib/api-utils";
import { getOrCreateDefaultWorkspace } from "@/lib/workspace";
import { requireAuthorizedUser } from "@/lib/auth";

export async function GET() {
  try {
    const auth = await requireAuthorizedUser("accounting", "view");
    if (auth.errorResponse) return auth.errorResponse;

    const workspace = await getOrCreateDefaultWorkspace();
    const costCenters = await prisma.costCenter.findMany({
      where: { workspaceId: workspace.id },
      orderBy: [{ code: "asc" }],
      include: {
        parent: { select: { id: true, code: true, name: true, nameAr: true } },
      },
    });
    return NextResponse.json({ costCenters });
  } catch (error) {
    return handleApiError(error, "Failed to load cost centers");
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
        { error: "Cost center code and name are required." },
        { status: 400 }
      );
    }

    const parentId = cleanOptionalString(body.parentId);
    const isActive =
      typeof body.status === "string"
        ? body.status.toUpperCase() !== "INACTIVE"
        : body.isActive !== false;

    const costCenter = await prisma.costCenter.create({
      data: {
        workspaceId: workspace.id,
        code,
        name,
        nameAr: cleanOptionalString(body.nameAr),
        parentId,
        description: cleanOptionalString(body.description),
        isActive,
      },
      include: {
        parent: { select: { id: true, code: true, name: true, nameAr: true } },
      },
    });

    return NextResponse.json({ costCenter }, { status: 201 });
  } catch (error) {
    return handleApiError(error, "Failed to create cost center");
  }
}
