import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { cleanOptionalString, handleApiError } from "@/lib/api-utils";
import { getOrCreateDefaultWorkspace } from "@/lib/workspace";
import { requireAuthorizedUser } from "@/lib/auth";

const VALID_PERMISSIONS = new Set([
  "EVERYONE",
  "ONLY_ME",
  "SPECIFIC_USERS",
  "ROLES",
]);

function normalizePermission(value: unknown, fallback = "EVERYONE"): string {
  return typeof value === "string" && VALID_PERMISSIONS.has(value)
    ? value
    : fallback;
}

function normalizeUsers(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of value) {
    if (typeof item !== "string") continue;
    const trimmed = item.trim();
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(trimmed);
  }
  return out;
}

async function generateNextWarehouseCode(workspaceId: string): Promise<string> {
  const existing = await prisma.warehouse.findMany({
    where: { workspaceId },
    select: { code: true },
  });
  let maxNum = 0;
  for (const w of existing) {
    const parsed = Number.parseInt(w.code, 10);
    if (Number.isFinite(parsed) && parsed > maxNum) {
      maxNum = parsed;
    }
  }
  return String(maxNum + 1);
}

export async function GET() {
  try {
    const auth = await requireAuthorizedUser("inventory", "view");
    if (auth.errorResponse) return auth.errorResponse;

    const workspace = await getOrCreateDefaultWorkspace();

    // Auto-seed Primary Warehouse if none exist yet
    const count = await prisma.warehouse.count({
      where: { workspaceId: workspace.id },
    });
    if (count === 0) {
      await prisma.warehouse.create({
        data: {
          workspaceId: workspace.id,
          code: "1",
          name: "Primary Warehouse",
          nameAr: "المستودع الرئيسي",
          isPrimary: true,
          isActive: true,
        },
      });
    }

    const [warehouses, products, requisitions] = await Promise.all([
      prisma.warehouse.findMany({
        where: { workspaceId: workspace.id },
        orderBy: [{ isPrimary: "desc" }, { createdAt: "asc" }],
      }),
      prisma.product.findMany({
        where: { workspaceId: workspace.id, type: "PRODUCT" },
        select: {
          id: true,
          code: true,
          name: true,
          nameAr: true,
          unit: true,
          stockQty: true,
          costPrice: true,
          sellingPrice: true,
          isActive: true,
        },
        orderBy: [{ code: "asc" }],
      }),
      prisma.requisition.findMany({
        where: { workspaceId: workspace.id },
        orderBy: [{ requisitionDate: "desc" }],
        select: {
          id: true,
          requisitionNumber: true,
          type: true,
          source: true,
          warehouse: true,
          targetWarehouse: true,
          status: true,
          requisitionDate: true,
          _count: { select: { items: true } },
        },
      }),
    ]);

    const totalStockQty = products.reduce(
      (sum, p) => sum + Number(p.stockQty),
      0
    );
    const totalCostValue = products.reduce(
      (sum, p) => sum + Number(p.stockQty) * Number(p.costPrice),
      0
    );
    const totalSellingValue = products.reduce(
      (sum, p) => sum + Number(p.stockQty) * Number(p.sellingPrice),
      0
    );

    return NextResponse.json({
      warehouses,
      products,
      requisitions,
      summary: {
        totalProducts: products.length,
        totalStockQty,
        totalCostValue,
        totalSellingValue,
      },
    });
  } catch (error) {
    return handleApiError(error, "Failed to load warehouses");
  }
}

export async function POST(request: NextRequest) {
  try {
    const auth = await requireAuthorizedUser("inventory", "create");
    if (auth.errorResponse) return auth.errorResponse;

    const workspace = await getOrCreateDefaultWorkspace();
    const body = await request.json();

    const name = cleanOptionalString(body.name);
    if (!name) {
      return NextResponse.json(
        { error: "Warehouse name is required." },
        { status: 400 }
      );
    }

    const code =
      cleanOptionalString(body.code) ??
      (await generateNextWarehouseCode(workspace.id));
    const isPrimary = Boolean(body.isPrimary);

    const warehouse = await prisma.$transaction(async (tx) => {
      if (isPrimary) {
        await tx.warehouse.updateMany({
          where: { workspaceId: workspace.id, isPrimary: true },
          data: { isPrimary: false },
        });
      }

      return tx.warehouse.create({
        data: {
          workspaceId: workspace.id,
          code,
          name,
          nameAr: cleanOptionalString(body.nameAr),
          location: cleanOptionalString(body.location),
          shippingAddress: cleanOptionalString(body.shippingAddress),
          manager: cleanOptionalString(body.manager),
          phone: cleanOptionalString(body.phone),
          description: cleanOptionalString(body.description),
          viewPermission: normalizePermission(body.viewPermission),
          viewUsers:
            normalizePermission(body.viewPermission) === "SPECIFIC_USERS"
              ? normalizeUsers(body.viewUsers)
              : [],
          createInvoicesPermission: normalizePermission(
            body.createInvoicesPermission
          ),
          createInvoicesUsers:
            normalizePermission(body.createInvoicesPermission) === "SPECIFIC_USERS"
              ? normalizeUsers(body.createInvoicesUsers)
              : [],
          updateStockPermission: normalizePermission(body.updateStockPermission),
          updateStockUsers:
            normalizePermission(body.updateStockPermission) === "SPECIFIC_USERS"
              ? normalizeUsers(body.updateStockUsers)
              : [],
          isPrimary,
          isActive: body.isActive !== false,
        },
      });
    });

    return NextResponse.json({ warehouse }, { status: 201 });
  } catch (error) {
    return handleApiError(error, "Failed to create warehouse");
  }
}
