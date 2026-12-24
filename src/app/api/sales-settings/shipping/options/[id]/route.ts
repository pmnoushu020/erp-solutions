import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { cleanOptionalString, handleApiError } from "@/lib/api-utils";
import { round2, toNumber } from "@/lib/calculations";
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

    const existing = await prisma.shippingOption.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json(
        { error: "Shipping option not found." },
        { status: 404 }
      );
    }

    const option = await prisma.shippingOption.update({
      where: { id },
      data: {
        name: cleanOptionalString(body.name) ?? existing.name,
        nameAr:
          body.nameAr !== undefined
            ? cleanOptionalString(body.nameAr)
            : existing.nameAr,
        optionType:
          body.optionType === "COD_FEE" || body.optionType === "SHIPPING"
            ? body.optionType
            : existing.optionType,
        fee:
          body.fee !== undefined
            ? round2(Math.max(0, toNumber(body.fee, 0)))
            : existing.fee,
        taxRate:
          body.taxRate !== undefined
            ? round2(Math.max(0, Math.min(100, toNumber(body.taxRate, 0))))
            : existing.taxRate,
        taxLabel:
          body.taxLabel !== undefined
            ? cleanOptionalString(body.taxLabel)
            : existing.taxLabel,
        account:
          cleanOptionalString(body.account) ?? existing.account,
        description:
          body.description !== undefined
            ? cleanOptionalString(body.description)
            : existing.description,
        isActive:
          typeof body.isActive === "boolean"
            ? body.isActive
            : existing.isActive,
      },
    });

    return NextResponse.json({ option });
  } catch (error) {
    return handleApiError(error, "Failed to update shipping option");
  }
}

export async function DELETE(_request: NextRequest, context: RouteContext) {
  try {
    const auth = await requireAuthorizedUser("sales", "delete");
    if (auth.errorResponse) return auth.errorResponse;

    const { id } = await context.params;
    await prisma.$transaction(async (tx) => {
      await tx.workspace.updateMany({
        where: { codFeeOptionId: id },
        data: { codFeeOptionId: null },
      });
      await tx.shippingOption.delete({ where: { id } });
    });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error, "Failed to delete shipping option");
  }
}
