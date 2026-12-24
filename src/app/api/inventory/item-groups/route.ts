import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { cleanOptionalString, handleApiError } from "@/lib/api-utils";
import { round2, toNumber } from "@/lib/calculations";
import { getOrCreateDefaultWorkspace } from "@/lib/workspace";
import { requireAuthorizedUser } from "@/lib/auth";

export async function GET() {
  try {
    const auth = await requireAuthorizedUser("inventory", "view");
    if (auth.errorResponse) return auth.errorResponse;

    const workspace = await getOrCreateDefaultWorkspace();
    const itemGroups = await prisma.itemGroup.findMany({
      where: { workspaceId: workspace.id },
      orderBy: [{ createdAt: "desc" }],
      include: { _count: { select: { products: true } } },
    });
    return NextResponse.json({ itemGroups });
  } catch (error) {
    return handleApiError(error, "Failed to load item groups");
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
        { error: "Item group name is required." },
        { status: 400 }
      );
    }

    const category = cleanOptionalString(body.category);
    const brand = cleanOptionalString(body.brand);
    const description = cleanOptionalString(body.description);
    const attributes =
      Array.isArray(body.attributes) && body.attributes.length > 0
        ? (body.attributes as Prisma.InputJsonValue)
        : Prisma.JsonNull;

    const rawItems: unknown[] = Array.isArray(body.items) ? body.items : [];
    const cleanedItems = rawItems
      .map((entry, idx) => {
        const rec = (entry ?? {}) as Record<string, unknown>;
        const itemName =
          typeof rec.name === "string" && rec.name.trim().length > 0
            ? rec.name.trim()
            : "";
        if (!itemName) return null;
        const sku =
          cleanOptionalString(rec.sku) ??
          `${name
            .toUpperCase()
            .replace(/[^A-Z0-9]+/g, "")
            .slice(0, 5) || "GRP"}-${String(idx + 1).padStart(3, "0")}`;
        return {
          code: sku,
          barcode: cleanOptionalString(rec.barcode),
          type: "PRODUCT",
          name: itemName,
          category,
          brand,
          description,
          costPrice: round2(Math.max(0, toNumber(rec.purchasePrice, 0))),
          sellingPrice: round2(Math.max(0, toNumber(rec.sellingPrice, 0))),
          taxRate: Number(workspace.defaultTaxRate),
          isActive: true,
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);

    const itemGroup = await prisma.$transaction(async (tx) => {
      const group = await tx.itemGroup.create({
        data: {
          workspaceId: workspace.id,
          name,
          nameAr: cleanOptionalString(body.nameAr),
          category,
          brand,
          description,
          attributes,
          isActive: body.isActive !== false,
        },
      });

      if (cleanedItems.length > 0) {
        const usedCodes = new Set<string>();
        for (let i = 0; i < cleanedItems.length; i += 1) {
          const item = cleanedItems[i];
          let code = item.code;
          let suffix = 2;
          while (usedCodes.has(code)) {
            code = `${item.code}-${suffix}`;
            suffix += 1;
          }
          // Check DB uniqueness too
          const exists = await tx.product.findFirst({
            where: { workspaceId: workspace.id, code },
            select: { id: true },
          });
          if (exists) {
            code = `${item.code}-${Date.now().toString().slice(-4)}`;
          }
          usedCodes.add(code);

          await tx.product.create({
            data: {
              ...item,
              code,
              workspaceId: workspace.id,
              itemGroupId: group.id,
            },
          });
        }
      }

      return tx.itemGroup.findUnique({
        where: { id: group.id },
        include: {
          _count: { select: { products: true } },
          products: { orderBy: { createdAt: "asc" } },
        },
      });
    });

    return NextResponse.json({ itemGroup }, { status: 201 });
  } catch (error) {
    return handleApiError(error, "Failed to create item group");
  }
}
