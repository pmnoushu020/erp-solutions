import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { cleanOptionalString, handleApiError } from "@/lib/api-utils";
import { round2, toNumber } from "@/lib/calculations";
import { requireAuthorizedUser } from "@/lib/auth";

interface RouteContext {
  params: Promise<{ id: string }>;
}

function sanitizeItems(rawItems: unknown) {
  if (!Array.isArray(rawItems)) return [];
  return rawItems
    .map((entry) => {
      const rec = (entry ?? {}) as Record<string, unknown>;
      const itemName =
        typeof rec.itemName === "string" ? rec.itemName.trim() : "";
      const unitPrice = round2(Math.max(0, toNumber(rec.unitPrice, 0)));
      const minQty = round2(Math.max(0.01, toNumber(rec.minQty, 1)));
      return {
        itemName,
        sku: cleanOptionalString(rec.sku),
        unitPrice,
        minQty,
      };
    })
    .filter((i) => i.itemName.length > 0);
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  try {
    const auth = await requireAuthorizedUser("sales", "edit");
    if (auth.errorResponse) return auth.errorResponse;

    const { id } = await context.params;
    const body = await request.json();

    const existing = await prisma.priceList.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json(
        { error: "Price list not found." },
        { status: 404 }
      );
    }

    const nextPricingType =
      body.pricingType === "PERCENTAGE" || body.pricingType === "CUSTOM"
        ? body.pricingType
        : existing.pricingType;

    const nextAdjustmentType =
      nextPricingType === "PERCENTAGE"
        ? body.adjustmentType === "DISCOUNT" ||
          body.adjustmentType === "MARKUP"
          ? body.adjustmentType
          : existing.adjustmentType ?? "MARKUP"
        : null;

    const nextAdjustmentValue =
      nextPricingType === "PERCENTAGE"
        ? body.adjustmentValue !== undefined
          ? round2(Math.max(0, Math.min(1000, toNumber(body.adjustmentValue, 0))))
          : existing.adjustmentValue !== null
            ? Number(existing.adjustmentValue)
            : 0
        : null;

    const priceList = await prisma.$transaction(async (tx) => {
      if (body.isDefault === true) {
        await tx.priceList.updateMany({
          where: { workspaceId: existing.workspaceId },
          data: { isDefault: false },
        });
      }

      if (Array.isArray(body.items)) {
        const items = sanitizeItems(body.items);
        if (body.appendItems === true) {
          if (items.length > 0) {
            await tx.priceListItem.createMany({
              data: items.map((i) => ({ ...i, priceListId: id })),
            });
          }
        } else {
          await tx.priceListItem.deleteMany({ where: { priceListId: id } });
          if (items.length > 0) {
            await tx.priceListItem.createMany({
              data: items.map((i) => ({ ...i, priceListId: id })),
            });
          }
        }
      }

      return tx.priceList.update({
        where: { id },
        data: {
          name: cleanOptionalString(body.name) ?? existing.name,
          nameAr:
            body.nameAr !== undefined
              ? cleanOptionalString(body.nameAr)
              : existing.nameAr,
          description:
            body.description !== undefined
              ? cleanOptionalString(body.description)
              : existing.description,
          currency: cleanOptionalString(body.currency) ?? existing.currency,
          pricingType: nextPricingType,
          adjustmentType: nextAdjustmentType,
          adjustmentValue: nextAdjustmentValue,
          isDefault:
            typeof body.isDefault === "boolean"
              ? body.isDefault
              : existing.isDefault,
          isActive:
            typeof body.isActive === "boolean"
              ? body.isActive
              : existing.isActive,
        },
        include: {
          items: { orderBy: { createdAt: "asc" } },
        },
      });
    });

    return NextResponse.json({ priceList });
  } catch (error) {
    return handleApiError(error, "Failed to update price list");
  }
}

export async function DELETE(_request: NextRequest, context: RouteContext) {
  try {
    const auth = await requireAuthorizedUser("sales", "delete");
    if (auth.errorResponse) return auth.errorResponse;

    const { id } = await context.params;
    await prisma.priceList.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error, "Failed to delete price list");
  }
}
