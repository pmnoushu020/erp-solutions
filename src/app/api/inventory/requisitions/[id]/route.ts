import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { cleanOptionalString, handleApiError } from "@/lib/api-utils";
import { round2, toNumber } from "@/lib/calculations";
import { requireAuthorizedUser } from "@/lib/auth";

const VALID_TYPES = new Set(["INBOUND", "OUTBOUND", "TRANSFER"]);
const VALID_SOURCES = new Set([
  "MANUAL",
  "SALES_INVOICE",
  "PURCHASE_ORDER",
  "STOCK_TRANSFER",
  "ADJUSTMENT",
  "RETURN",
]);
const VALID_STATUSES = new Set(["DRAFT", "APPROVED", "COMPLETED", "CANCELLED"]);

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  try {
    const auth = await requireAuthorizedUser("inventory", "edit");
    if (auth.errorResponse) return auth.errorResponse;

    const { id } = await context.params;
    const body = await request.json();

    const existing = await prisma.requisition.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json(
        { error: "Requisition not found." },
        { status: 404 }
      );
    }

    const type =
      typeof body.type === "string" && VALID_TYPES.has(body.type)
        ? body.type
        : existing.type;
    const source =
      typeof body.source === "string" && VALID_SOURCES.has(body.source)
        ? body.source
        : existing.source;
    const status =
      typeof body.status === "string" && VALID_STATUSES.has(body.status)
        ? body.status
        : existing.status;

    const parsedDate = body.requisitionDate
      ? new Date(String(body.requisitionDate))
      : existing.requisitionDate;
    const requisitionDate = Number.isNaN(parsedDate.getTime())
      ? existing.requisitionDate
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
              quantity: round2(Math.max(0.01, toNumber(rec.quantity, 1))),
              unitCost: round2(Math.max(0, toNumber(rec.unitCost, 0))),
              notes: cleanOptionalString(rec.notes),
            };
          })
          .filter((item: unknown): item is NonNullable<typeof item> => item !== null)
      : [];

    const requisition = await prisma.requisition.update({
      where: { id },
      data: {
        requisitionNumber:
          cleanOptionalString(body.requisitionNumber) ?? existing.requisitionNumber,
        type,
        source,
        warehouse:
          body.warehouse !== undefined
            ? cleanOptionalString(body.warehouse) ?? existing.warehouse
            : existing.warehouse,
        targetWarehouse:
          type === "TRANSFER"
            ? body.targetWarehouse !== undefined
              ? cleanOptionalString(body.targetWarehouse)
              : existing.targetWarehouse
            : null,
        status,
        requisitionDate,
        referenceNo:
          body.referenceNo !== undefined
            ? cleanOptionalString(body.referenceNo)
            : existing.referenceNo,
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

    return NextResponse.json({ requisition });
  } catch (error) {
    return handleApiError(error, "Failed to update requisition");
  }
}

export async function DELETE(_request: NextRequest, context: RouteContext) {
  try {
    const auth = await requireAuthorizedUser("inventory", "delete");
    if (auth.errorResponse) return auth.errorResponse;

    const { id } = await context.params;
    await prisma.requisition.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error, "Failed to delete requisition");
  }
}
