import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { cleanOptionalString, handleApiError } from "@/lib/api-utils";
import { getOrCreateDefaultWorkspace } from "@/lib/workspace";
import { requireAuthorizedUser } from "@/lib/auth";

export async function GET() {
  try {
    const auth = await requireAuthorizedUser("sales", "view");
    if (auth.errorResponse) return auth.errorResponse;

    const workspace = await getOrCreateDefaultWorkspace();
    const [options, taxCodes] = await Promise.all([
      prisma.shippingOption.findMany({
        where: { workspaceId: workspace.id },
        orderBy: [{ isActive: "desc" }, { createdAt: "asc" }],
      }),
      prisma.zatcaTaxCode.findMany({
        where: { workspaceId: workspace.id, isActive: true },
        orderBy: [{ rate: "desc" }, { name: "asc" }],
      }),
    ]);

    return NextResponse.json({
      shippingEnabled: workspace.shippingEnabled,
      codFeeOptionId: workspace.codFeeOptionId ?? "",
      options,
      taxCodes,
    });
  } catch (error) {
    return handleApiError(error, "Failed to load shipping settings");
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const auth = await requireAuthorizedUser("sales", "edit");
    if (auth.errorResponse) return auth.errorResponse;

    const workspace = await getOrCreateDefaultWorkspace();
    const body = await request.json();

    const updated = await prisma.workspace.update({
      where: { id: workspace.id },
      data: {
        shippingEnabled:
          typeof body.shippingEnabled === "boolean"
            ? body.shippingEnabled
            : workspace.shippingEnabled,
        codFeeOptionId:
          body.codFeeOptionId !== undefined
            ? cleanOptionalString(body.codFeeOptionId)
            : workspace.codFeeOptionId,
      },
    });

    return NextResponse.json({
      shippingEnabled: updated.shippingEnabled,
      codFeeOptionId: updated.codFeeOptionId ?? "",
    });
  } catch (error) {
    return handleApiError(error, "Failed to save shipping settings");
  }
}
