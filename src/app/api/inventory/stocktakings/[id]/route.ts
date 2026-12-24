import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { cleanOptionalString, handleApiError } from "@/lib/api-utils";
import { round2, toNumber } from "@/lib/calculations";
import { requireAuthorizedUser } from "@/lib/auth";

const VALID_STATUSES = new Set(["DRAFT", "IN_PROGRESS", "SETTLED"]);

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  try {
    const auth = await requireAuthorizedUser("inventory", "edit");
    if (auth.errorResponse) return auth.errorResponse;

    const { id } = await context.params;
    const body = await request.json();

    const existing = await prisma.stocktaking.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json(
        { error: "Stocktaking record not found." },
        { status: 404 }
      );
    }

    const status =
      typeof body.status === "string" && VALID_STATUSES.has(body.status)
        ? body.status
        : existing.status;

    const parsedDate = body.stocktakingDate
      ? new Date(String(body.stocktakingDate))
      : existing.stocktakingDate;
    const stocktakingDate = Number.isNaN(parsedDate.getTime())
      ? existing.stocktakingDate
      : parsedDate;

    const hasItems = Array.isArray(body.items);
    const items = hasItems
      ? body.items
          .map((raw: unknown) => {
            const rec = (raw ?? {}) as Record<string, unknown>;
            const productName = cleanOptionalString(rec.productName);
            if (!productName) return null;
            return {
              productId: cleanOptionalString(rec.productId),
              productName,
              code: cleanOptionalString(rec.code),
              unit: cleanOptionalString(rec.unit) ?? "Pcs",
              systemQty: round2(Math.max(0, toNumber(rec.systemQty, 0))),
              countedQty: round2(Math.max(0, toNumber(rec.countedQty, 0))),
              unitCost: round2(Math.max(0, toNumber(rec.unitCost, 0))),
              notes: cleanOptionalString(rec.notes),
            };
          })
          .filter((item: unknown): item is NonNullable<typeof item> => item !== null)
      : [];

    const stocktaking = await prisma.stocktaking.update({
      where: { id },
      data: {
        stocktakingNumber:
          cleanOptionalString(body.stocktakingNumber) ??
          existing.stocktakingNumber,
        warehouse:
          body.warehouse !== undefined
            ? cleanOptionalString(body.warehouse) ?? existing.warehouse
            : existing.warehouse,
        status,
        stocktakingDate,
        notes:
          body.notes !== undefined
            ? cleanOptionalString(body.notes)
            : existing.notes,
        ...(hasItems
          ? {
              items: {
                deleteMany: {},
                ...(items.length > 0 ? { create: items } : {}),
              },
            }
          : {}),
      },
      include: { items: true },
    });

    return NextResponse.json({ stocktaking });
  } catch (error) {
    return handleApiError(error, "Failed to update stocktaking");
  }
}

export async function DELETE(_request: NextRequest, context: RouteContext) {
  try {
    const auth = await requireAuthorizedUser("inventory", "delete");
    if (auth.errorResponse) return auth.errorResponse;

    const { id } = await context.params;
    await prisma.stocktaking.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error, "Failed to delete stocktaking");
  }
}
