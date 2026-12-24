import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { cleanOptionalString, handleApiError } from "@/lib/api-utils";
import { round2, toNumber } from "@/lib/calculations";
import { getOrCreateDefaultWorkspace } from "@/lib/workspace";
import { requireAnyAuthorizedUser } from "@/lib/auth-helpers";

export async function POST(request: NextRequest) {
  try {
    const auth = await requireAnyAuthorizedUser([
      ["sales", "edit"],
      ["sales", "create"],
    ]);
    if (auth.errorResponse) return auth.errorResponse;

    const workspace = await getOrCreateDefaultWorkspace();
    const body = await request.json();
    const action = typeof body.action === "string" ? body.action : "";

    const targetIds: string[] = Array.isArray(body.priceListIds)
      ? body.priceListIds.filter((id: unknown) => typeof id === "string")
      : [];

    if (action === "BULK_CREATE") {
      const rawLists = Array.isArray(body.priceLists) ? body.priceLists : [];
      const toCreate = rawLists
        .map((entry: unknown) => {
          const rec = (entry ?? {}) as Record<string, unknown>;
          const name = typeof rec.name === "string" ? rec.name.trim() : "";
          const isActive = rec.isActive !== false;
          return {
            workspaceId: workspace.id,
            name,
            currency: workspace.defaultCurrency,
            pricingType: "CUSTOM",
            isActive,
          };
        })
        .filter((l: { name: string }) => l.name.length > 0);

      if (toCreate.length === 0) {
        return NextResponse.json(
          { error: "No valid price lists found to add." },
          { status: 400 }
        );
      }

      const created = await prisma.priceList.createMany({ data: toCreate });
      return NextResponse.json({ ok: true, count: created.count });
    }

    if (action === "IMPORT_ITEMS") {
      const priceListId =
        typeof body.priceListId === "string" ? body.priceListId : "";
      if (!priceListId) {
        return NextResponse.json(
          { error: "Please select a target price list." },
          { status: 400 }
        );
      }

      const list = await prisma.priceList.findFirst({
        where: { id: priceListId, workspaceId: workspace.id },
      });
      if (!list) {
        return NextResponse.json(
          { error: "Target price list not found." },
          { status: 404 }
        );
      }

      const rawItems = Array.isArray(body.items) ? body.items : [];
      const items: Array<{
        itemName: string;
        sku: string | null;
        unitPrice: number;
        minQty: number;
      }> = rawItems
        .map((entry: unknown) => {
          const rec = (entry ?? {}) as Record<string, unknown>;
          return {
            itemName:
              typeof rec.itemName === "string" ? rec.itemName.trim() : "",
            sku: cleanOptionalString(rec.sku),
            unitPrice: round2(Math.max(0, toNumber(rec.unitPrice, 0))),
            minQty: round2(Math.max(0.01, toNumber(rec.minQty, 1))),
          };
        })
        .filter((i: { itemName: string }) => i.itemName.length > 0);

      if (items.length === 0) {
        return NextResponse.json(
          { error: "No valid items found to import." },
          { status: 400 }
        );
      }

      const replaceExisting = body.replaceExisting === true;

      await prisma.$transaction(async (tx) => {
        if (replaceExisting) {
          await tx.priceListItem.deleteMany({ where: { priceListId } });
          await tx.priceListItem.createMany({
            data: items.map((i) => ({ ...i, priceListId })),
          });
        } else {
          const existingItems = await tx.priceListItem.findMany({
            where: { priceListId },
          });
          for (const item of items) {
            const match = existingItems.find(
              (ex) =>
                (item.sku && ex.sku && ex.sku.toLowerCase() === item.sku.toLowerCase()) ||
                ex.itemName.toLowerCase() === item.itemName.toLowerCase()
            );
            if (match) {
              await tx.priceListItem.update({
                where: { id: match.id },
                data: {
                  itemName: item.itemName,
                  sku: item.sku ?? match.sku,
                  unitPrice: item.unitPrice,
                  minQty: item.minQty,
                },
              });
            } else {
              await tx.priceListItem.create({
                data: { ...item, priceListId },
              });
            }
          }
        }
      });

      return NextResponse.json({ ok: true, count: items.length });
    }

    if (action === "ADJUST_PRICES") {
      if (targetIds.length === 0) {
        return NextResponse.json(
          { error: "Please select at least one price list." },
          { status: 400 }
        );
      }

      const mode = body.mode === "FIXED" ? "FIXED" : "PERCENT";
      const direction = body.direction === "DECREASE" ? -1 : 1;
      const value = Math.max(0, toNumber(body.value, 0));

      const items = await prisma.priceListItem.findMany({
        where: {
          priceListId: { in: targetIds },
          priceList: { workspaceId: workspace.id },
        },
      });

      await prisma.$transaction(
        items.map((item) => {
          const current = Number(item.unitPrice);
          const next =
            mode === "PERCENT"
              ? round2(Math.max(0, current * (1 + (direction * value) / 100)))
              : round2(Math.max(0, current + direction * value));
          return prisma.priceListItem.update({
            where: { id: item.id },
            data: { unitPrice: next },
          });
        })
      );

      return NextResponse.json({ ok: true, updatedItems: items.length });
    }

    if (action === "SET_STATUS") {
      if (targetIds.length === 0) {
        return NextResponse.json(
          { error: "Please select at least one price list." },
          { status: 400 }
        );
      }
      const isActive = Boolean(body.isActive);
      const updated = await prisma.priceList.updateMany({
        where: {
          id: { in: targetIds },
          workspaceId: workspace.id,
        },
        data: { isActive },
      });
      return NextResponse.json({ ok: true, updatedLists: updated.count });
    }

    return NextResponse.json(
      { error: "Unsupported bulk update action." },
      { status: 400 }
    );
  } catch (error) {
    return handleApiError(error, "Failed to perform bulk price list update");
  }
}
