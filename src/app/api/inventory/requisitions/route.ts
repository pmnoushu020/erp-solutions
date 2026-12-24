import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { cleanOptionalString, handleApiError } from "@/lib/api-utils";
import { round2, toNumber } from "@/lib/calculations";
import { getOrCreateDefaultWorkspace } from "@/lib/workspace";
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
const DEFAULT_WAREHOUSES = ["Main Warehouse", "Branch Warehouse"];

async function generateNextRequisitionNumber(workspaceId: string): Promise<string> {
  const latest = await prisma.requisition.findFirst({
    where: { workspaceId, requisitionNumber: { startsWith: "REQ-" } },
    orderBy: { requisitionNumber: "desc" },
    select: { requisitionNumber: true },
  });
  if (!latest) return "REQ-0001";
  const match = latest.requisitionNumber.match(/REQ-(\d+)/);
  const nextNum = match ? Number.parseInt(match[1], 10) + 1 : 1;
  return `REQ-${String(nextNum).padStart(4, "0")}`;
}

export async function GET() {
  try {
    const auth = await requireAuthorizedUser("inventory", "view");
    if (auth.errorResponse) return auth.errorResponse;

    const workspace = await getOrCreateDefaultWorkspace();
    const [requisitions, products, dbWarehouses] = await Promise.all([
      prisma.requisition.findMany({
        where: { workspaceId: workspace.id },
        orderBy: [{ createdAt: "desc" }],
        include: { items: true },
      }),
      prisma.product.findMany({
        where: { workspaceId: workspace.id, isActive: true },
        orderBy: [{ name: "asc" }],
        select: {
          id: true,
          code: true,
          name: true,
          nameAr: true,
          unit: true,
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
        : DEFAULT_WAREHOUSES
    );
    for (const r of requisitions) {
      if (r.warehouse) warehouseSet.add(r.warehouse);
      if (r.targetWarehouse) warehouseSet.add(r.targetWarehouse);
    }

    return NextResponse.json({
      requisitions,
      products,
      warehouses: Array.from(warehouseSet),
    });
  } catch (error) {
    return handleApiError(error, "Failed to load requisitions");
  }
}

export async function POST(request: NextRequest) {
  try {
    const auth = await requireAuthorizedUser("inventory", "create");
    if (auth.errorResponse) return auth.errorResponse;

    const workspace = await getOrCreateDefaultWorkspace();
    const body = await request.json();

    const type =
      typeof body.type === "string" && VALID_TYPES.has(body.type)
        ? body.type
        : "INBOUND";
    const source =
      typeof body.source === "string" && VALID_SOURCES.has(body.source)
        ? body.source
        : "MANUAL";
    const status =
      typeof body.status === "string" && VALID_STATUSES.has(body.status)
        ? body.status
        : "DRAFT";
    const warehouse = cleanOptionalString(body.warehouse) ?? "Main Warehouse";
    const targetWarehouse =
      type === "TRANSFER" ? cleanOptionalString(body.targetWarehouse) : null;

    if (type === "TRANSFER" && !targetWarehouse) {
      return NextResponse.json(
        { error: "Target warehouse is required for transfer requisitions." },
        { status: 400 }
      );
    }

    const requisitionNumber =
      cleanOptionalString(body.requisitionNumber) ??
      (await generateNextRequisitionNumber(workspace.id));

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
          quantity: round2(Math.max(0.01, toNumber(rec.quantity, 1))),
          unitCost: round2(Math.max(0, toNumber(rec.unitCost, 0))),
          notes: cleanOptionalString(rec.notes),
        };
      })
      .filter((item: unknown): item is NonNullable<typeof item> => item !== null);

    const parsedDate = body.requisitionDate
      ? new Date(String(body.requisitionDate))
      : new Date();
    const requisitionDate = Number.isNaN(parsedDate.getTime())
      ? new Date()
      : parsedDate;

    const requisition = await prisma.requisition.create({
      data: {
        workspaceId: workspace.id,
        requisitionNumber,
        type,
        source,
        warehouse,
        targetWarehouse,
        status,
        requisitionDate,
        referenceNo: cleanOptionalString(body.referenceNo),
        notes: cleanOptionalString(body.notes),
        items: items.length > 0 ? { create: items } : undefined,
      },
      include: { items: true },
    });

    return NextResponse.json({ requisition }, { status: 201 });
  } catch (error) {
    return handleApiError(error, "Failed to create requisition");
  }
}
