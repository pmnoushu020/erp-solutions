import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { cleanOptionalString, handleApiError } from "@/lib/api-utils";
import { getOrCreateDefaultWorkspace } from "@/lib/workspace";
import { requireAuthorizedUser } from "@/lib/auth";

export async function POST(request: NextRequest) {
  try {
    const auth = await requireAuthorizedUser("dashboard", "create");
    if (auth.errorResponse) return auth.errorResponse;

    const workspace = await getOrCreateDefaultWorkspace();
    const body = await request.json();

    const name = typeof body.name === "string" ? body.name.trim() : "";
    const taxCategory =
      typeof body.taxCategory === "string"
        ? body.taxCategory.trim().toUpperCase()
        : "Z";

    if (!name) {
      return NextResponse.json(
        { error: "Tax code name is required." },
        { status: 400 }
      );
    }

    const taxCode = await prisma.zatcaTaxCode.create({
      data: {
        workspaceId: workspace.id,
        taxCategory,
        name,
        nameAr: cleanOptionalString(body.nameAr),
        rate: Number(body.rate) || 0,
        zatcaReasonCode: cleanOptionalString(body.zatcaReasonCode),
        description: cleanOptionalString(body.description),
        isActive: true,
      },
    });

    return NextResponse.json({ taxCode }, { status: 201 });
  } catch (error) {
    return handleApiError(error, "Failed to create tax code");
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const auth = await requireAuthorizedUser("dashboard", "edit");
    if (auth.errorResponse) return auth.errorResponse;

    const body = await request.json();
    const id = typeof body.id === "string" ? body.id : "";
    if (!id) {
      return NextResponse.json(
        { error: "Tax code id is required." },
        { status: 400 }
      );
    }

    const taxCode = await prisma.zatcaTaxCode.update({
      where: { id },
      data: {
        ...(body.zatcaReasonCode !== undefined
          ? { zatcaReasonCode: cleanOptionalString(body.zatcaReasonCode) }
          : {}),
        ...(typeof body.isActive === "boolean"
          ? { isActive: body.isActive }
          : {}),
      },
    });

    return NextResponse.json({ taxCode });
  } catch (error) {
    return handleApiError(error, "Failed to update tax code");
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const auth = await requireAuthorizedUser("dashboard", "delete");
    if (auth.errorResponse) return auth.errorResponse;

    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id") ?? "";
    if (!id) {
      return NextResponse.json(
        { error: "Tax code id is required." },
        { status: 400 }
      );
    }

    await prisma.zatcaTaxCode.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error, "Failed to delete tax code");
  }
}
