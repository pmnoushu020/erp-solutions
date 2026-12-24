import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { cleanOptionalString, handleApiError } from "@/lib/api-utils";
import { round2, toNumber } from "@/lib/calculations";
import { getOrCreateDefaultWorkspace } from "@/lib/workspace";
import { requireAuthorizedUser } from "@/lib/auth";

interface RawItemInput {
  itemName?: unknown;
  sku?: unknown;
  unitPrice?: unknown;
  minQty?: unknown;
}

function sanitizeItems(rawItems: unknown) {
  if (!Array.isArray(rawItems)) return [];
  return rawItems
    .map((entry) => {
      const rec = (entry ?? {}) as RawItemInput;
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

export async function GET() {
  try {
    const auth = await requireAuthorizedUser("sales", "view");
    if (auth.errorResponse) return auth.errorResponse;

    const workspace = await getOrCreateDefaultWorkspace();
    const priceLists = await prisma.priceList.findMany({
      where: { workspaceId: workspace.id },
      orderBy: [{ isDefault: "desc" }, { createdAt: "desc" }],
      include: {
        items: { orderBy: { createdAt: "asc" } },
      },
    });
    return NextResponse.json({ priceLists });
  } catch (error) {
    return handleApiError(error, "Failed to load price lists");
  }
}

export async function POST(request: NextRequest) {
  try {
    const auth = await requireAuthorizedUser("sales", "create");
    if (auth.errorResponse) return auth.errorResponse;

    const workspace = await getOrCreateDefaultWorkspace();
    const body = await request.json();

    const name = cleanOptionalString(body.name);
    if (!name) {
      return NextResponse.json(
        { error: "Price list name is required." },
        { status: 400 }
      );
    }

    const pricingType =
      body.pricingType === "PERCENTAGE" ? "PERCENTAGE" : "CUSTOM";
    const adjustmentType =
      pricingType === "PERCENTAGE"
        ? body.adjustmentType === "DISCOUNT"
          ? "DISCOUNT"
          : "MARKUP"
        : null;
    const adjustmentValue =
      pricingType === "PERCENTAGE"
        ? round2(Math.max(0, Math.min(1000, toNumber(body.adjustmentValue, 0))))
        : null;

    const isDefault = Boolean(body.isDefault);
    const items = sanitizeItems(body.items);

    const priceList = await prisma.$transaction(async (tx) => {
      if (isDefault) {
        await tx.priceList.updateMany({
          where: { workspaceId: workspace.id },
          data: { isDefault: false },
        });
      }

      return tx.priceList.create({
        data: {
          workspaceId: workspace.id,
          name,
          nameAr: cleanOptionalString(body.nameAr),
          description: cleanOptionalString(body.description),
          currency:
            cleanOptionalString(body.currency) ?? workspace.defaultCurrency,
          pricingType,
          adjustmentType,
          adjustmentValue,
          isDefault,
          isActive: body.isActive !== false,
          items:
            items.length > 0
              ? {
                  create: items,
                }
              : undefined,
        },
        include: {
          items: { orderBy: { createdAt: "asc" } },
        },
      });
    });

    return NextResponse.json({ priceList }, { status: 201 });
  } catch (error) {
    return handleApiError(error, "Failed to create price list");
  }
}
