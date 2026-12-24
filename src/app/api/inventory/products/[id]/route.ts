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
    const auth = await requireAuthorizedUser("inventory", "edit");
    if (auth.errorResponse) return auth.errorResponse;

    const { id } = await context.params;
    const body = await request.json();

    const existing = await prisma.product.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json(
        { error: "Product/service not found." },
        { status: 404 }
      );
    }

    const product = await prisma.product.update({
      where: { id },
      data: {
        code: cleanOptionalString(body.code) ?? existing.code,
        barcode:
          body.barcode !== undefined
            ? cleanOptionalString(body.barcode)
            : existing.barcode,
        type:
          body.type === "SERVICE" || body.type === "PRODUCT"
            ? body.type
            : existing.type,
        name: cleanOptionalString(body.name) ?? existing.name,
        nameAr:
          body.nameAr !== undefined
            ? cleanOptionalString(body.nameAr)
            : existing.nameAr,
        description:
          body.description !== undefined
            ? cleanOptionalString(body.description)
            : existing.description,
        category:
          body.category !== undefined
            ? cleanOptionalString(body.category)
            : existing.category,
        brand:
          body.brand !== undefined
            ? cleanOptionalString(body.brand)
            : existing.brand,
        itemGroupId:
          body.itemGroupId !== undefined
            ? cleanOptionalString(body.itemGroupId)
            : existing.itemGroupId,
        unit: cleanOptionalString(body.unit) ?? existing.unit,
        costPrice:
          body.costPrice !== undefined
            ? round2(Math.max(0, toNumber(body.costPrice, 0)))
            : existing.costPrice,
        sellingPrice:
          body.sellingPrice !== undefined
            ? round2(Math.max(0, toNumber(body.sellingPrice, 0)))
            : existing.sellingPrice,
        taxRate:
          body.taxRate !== undefined
            ? round2(Math.max(0, Math.min(100, toNumber(body.taxRate, 0))))
            : existing.taxRate,
        stockQty:
          body.stockQty !== undefined
            ? round2(Math.max(0, toNumber(body.stockQty, 0)))
            : existing.stockQty,
        lowStockAlert:
          body.lowStockAlert !== undefined
            ? round2(Math.max(0, toNumber(body.lowStockAlert, 0)))
            : existing.lowStockAlert,
        imageUrl:
          body.imageUrl !== undefined
            ? cleanOptionalString(body.imageUrl)
            : existing.imageUrl,
        isActive:
          typeof body.isActive === "boolean"
            ? body.isActive
            : existing.isActive,
      },
      include: {
        itemGroup: { select: { id: true, name: true, nameAr: true } },
      },
    });

    return NextResponse.json({ product });
  } catch (error) {
    return handleApiError(error, "Failed to update product/service");
  }
}

export async function DELETE(_request: NextRequest, context: RouteContext) {
  try {
    const auth = await requireAuthorizedUser("inventory", "delete");
    if (auth.errorResponse) return auth.errorResponse;

    const { id } = await context.params;
    await prisma.product.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error, "Failed to delete product/service");
  }
}
