import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { cleanOptionalString, handleApiError } from "@/lib/api-utils";
import { round2, toNumber } from "@/lib/calculations";
import { getOrCreateDefaultWorkspace } from "@/lib/workspace";
import { requireAuthorizedUser } from "@/lib/auth";

const VALID_STATUSES = new Set(["DRAFT", "IN_PROGRESS", "SETTLED"]);

async function generateNextStocktakingNumber(
  workspaceId: string
): Promise<string> {
  const latest = await prisma.stocktaking.findFirst({
    where: { workspaceId, stocktakingNumber: { startsWith: "ST-" } },
    orderBy: { stocktakingNumber: "desc" },
    select: { stocktakingNumber: true },
  });
  if (!latest) return "ST-0001";
  const match = latest.stocktakingNumber.match(/ST-(\d+)/);
  const nextNum = match ? Number.parseInt(match[1], 10) + 1 : 1;
  return `ST-${String(nextNum).padStart(4, "0")}`;
}

export async function GET() {
  try {
    const auth = await requireAuthorizedUser("inventory", "view");
    if (auth.errorResponse) return auth.errorResponse;

    const workspace = await getOrCreateDefaultWorkspace();
    const [stocktakings, products, dbWarehouses] = await Promise.all([
      prisma.stocktaking.findMany({
        where: { workspaceId: workspace.id },
        orderBy: [{ createdAt: "desc" }],
        include: { items: true },
      }),
      prisma.product.findMany({
        where: { workspaceId: workspace.id, isActive: true, type: "PRODUCT" },
        orderBy: [{ name: "asc" }],
        select: {
          id: true,
          code: true,
          name: true,
          nameAr: true,
          unit: true,
          stockQty: true,
          costPrice: true,
        },
      }),
      prisma.warehouse.findMany({
        where: { workspaceId: workspace.id, isActive: true },
        orderBy: [{ isPrimary: "desc" }, { name: "asc" }],
        select: { name: true },
      }),
    ]);

    const warehouseSet = new Set<string>(
      dbWarehouses.length > 0
        ? dbWarehouses.map((w) => w.name)
        : ["Primary Warehouse"]
    );
    for (const s of stocktakings) {
      if (s.warehouse) warehouseSet.add(s.warehouse);
    }

    return NextResponse.json({
      stocktakings,
      products,
      warehouses: Array.from(warehouseSet),
    });
  } catch (error) {
    return handleApiError(error, "Failed to load stocktakings");
  }
}

export async function POST(request: NextRequest) {
  try {
    const auth = await requireAuthorizedUser("inventory", "create");
    if (auth.errorResponse) return auth.errorResponse;

    const workspace = await getOrCreateDefaultWorkspace();
    const body = await request.json();

    const status =
      typeof body.status === "string" && VALID_STATUSES.has(body.status)
        ? body.status
        : "DRAFT";
    const warehouse =
      cleanOptionalString(body.warehouse) ?? "Primary Warehouse";
    const stocktakingNumber =
      cleanOptionalString(body.stocktakingNumber) ??
      (await generateNextStocktakingNumber(workspace.id));

    const rawItems = Array.isArray(body.items) ? body.items : [];
    const items = rawItems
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
      .filter((item: unknown): item is NonNullable<typeof item> => item !== null);

    const parsedDate = body.stocktakingDate
      ? new Date(String(body.stocktakingDate))
      : new Date();
    const stocktakingDate = Number.isNaN(parsedDate.getTime())
      ? new Date()
      : parsedDate;

    const stocktaking = await prisma.stocktaking.create({
      data: {
        workspaceId: workspace.id,
        stocktakingNumber,
        warehouse,
        status,
        stocktakingDate,
        notes: cleanOptionalString(body.notes),
        items: items.length > 0 ? { create: items } : undefined,
      },
      include: { items: true },
    });

    return NextResponse.json({ stocktaking }, { status: 201 });
  } catch (error) {
    return handleApiError(error, "Failed to create stocktaking");
  }
}
