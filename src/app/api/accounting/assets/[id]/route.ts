import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { cleanOptionalString, handleApiError } from "@/lib/api-utils";
import { round2, toNumber } from "@/lib/calculations";
import { getOrCreateDefaultWorkspace } from "@/lib/workspace";
import { requireAuthorizedUser } from "@/lib/auth";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function GET(_request: NextRequest, context: RouteContext) {
  try {
    const auth = await requireAuthorizedUser("accounting", "view");
    if (auth.errorResponse) return auth.errorResponse;

    const { id } = await context.params;
    const workspace = await getOrCreateDefaultWorkspace();
    const asset = await prisma.fixedAsset.findFirst({
      where: { id, workspaceId: workspace.id },
      include: {
        costCenter: { select: { id: true, code: true, name: true, nameAr: true } },
      },
    });
    if (!asset) {
      return NextResponse.json({ error: "Asset not found." }, { status: 404 });
    }
    return NextResponse.json({ asset });
  } catch (error) {
    return handleApiError(error, "Failed to load asset");
  }
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  try {
    const auth = await requireAuthorizedUser("accounting", "edit");
    if (auth.errorResponse) return auth.errorResponse;

    const { id } = await context.params;
    const workspace = await getOrCreateDefaultWorkspace();
    const body = await request.json();

    const existing = await prisma.fixedAsset.findFirst({
      where: { id, workspaceId: workspace.id },
    });
    if (!existing) {
      return NextResponse.json({ error: "Asset not found." }, { status: 404 });
    }

    const asset = await prisma.fixedAsset.update({
      where: { id },
      data: {
        assetCode: cleanOptionalString(body.assetCode) ?? existing.assetCode,
        name: cleanOptionalString(body.name) ?? existing.name,
        nameAr: body.nameAr !== undefined ? cleanOptionalString(body.nameAr) : existing.nameAr,
        category: body.category !== undefined ? cleanOptionalString(body.category) : existing.category,
        categoryAccountId:
          body.categoryAccountId !== undefined
            ? cleanOptionalString(body.categoryAccountId)
            : existing.categoryAccountId,
        inServiceDate:
          body.inServiceDate !== undefined
            ? body.inServiceDate
              ? new Date(String(body.inServiceDate))
              : null
            : existing.inServiceDate,
        purchaseDate: body.purchaseDate ? new Date(String(body.purchaseDate)) : existing.purchaseDate,
        purchaseCost:
          body.purchaseCost !== undefined
            ? round2(Math.max(0, toNumber(body.purchaseCost, 0)))
            : existing.purchaseCost,
        currency: cleanOptionalString(body.currency) ?? existing.currency,
        salvageValue:
          body.salvageValue !== undefined
            ? round2(Math.max(0, toNumber(body.salvageValue, 0)))
            : existing.salvageValue,
        usefulLifeYears:
          body.usefulLifeYears !== undefined
            ? Math.max(1, Math.floor(toNumber(body.usefulLifeYears, 5)))
            : existing.usefulLifeYears,
        usefulLifeUnit:
          cleanOptionalString(body.usefulLifeUnit) ?? existing.usefulLifeUnit,
        barcode:
          body.barcode !== undefined ? cleanOptionalString(body.barcode) : existing.barcode,
        quantity:
          body.quantity !== undefined
            ? Math.max(1, Math.floor(toNumber(body.quantity, 1)))
            : existing.quantity,
        defineUnitDetails:
          body.defineUnitDetails !== undefined
            ? Boolean(body.defineUnitDetails)
            : existing.defineUnitDetails,
        unitDetails:
          body.unitDetails !== undefined && Array.isArray(body.unitDetails)
            ? (body.unitDetails as object)
            : undefined,
        usedBy: body.usedBy !== undefined ? cleanOptionalString(body.usedBy) : existing.usedBy,
        cashAccountId:
          body.cashAccountId !== undefined
            ? cleanOptionalString(body.cashAccountId)
            : existing.cashAccountId,
        tax1: body.tax1 !== undefined ? cleanOptionalString(body.tax1) : existing.tax1,
        tax2: body.tax2 !== undefined ? cleanOptionalString(body.tax2) : existing.tax2,
        depreciationMethod:
          cleanOptionalString(body.depreciationMethod) ?? existing.depreciationMethod,
        accumulatedDepreciation:
          body.accumulatedDepreciation !== undefined
            ? round2(Math.max(0, toNumber(body.accumulatedDepreciation, 0)))
            : existing.accumulatedDepreciation,
        accumulatedDepAccountId:
          body.accumulatedDepAccountId !== undefined
            ? cleanOptionalString(body.accumulatedDepAccountId)
            : existing.accumulatedDepAccountId,
        depreciationExpAccountId:
          body.depreciationExpAccountId !== undefined
            ? cleanOptionalString(body.depreciationExpAccountId)
            : existing.depreciationExpAccountId,
        costCenterId:
          body.costCenterId !== undefined
            ? cleanOptionalString(body.costCenterId)
            : existing.costCenterId,
        locationName:
          body.locationName !== undefined
            ? cleanOptionalString(body.locationName)
            : existing.locationName,
        storageName:
          body.storageName !== undefined
            ? cleanOptionalString(body.storageName)
            : existing.storageName,
        customFields:
          body.customFields !== undefined && typeof body.customFields === "object"
            ? (body.customFields as object)
            : undefined,
        attachments:
          body.attachments !== undefined && Array.isArray(body.attachments)
            ? (body.attachments as object)
            : undefined,
        status: cleanOptionalString(body.status) ?? existing.status,
        notes: body.notes !== undefined ? cleanOptionalString(body.notes) : existing.notes,
      },
      include: {
        costCenter: { select: { id: true, code: true, name: true, nameAr: true } },
      },
    });

    return NextResponse.json({ asset });
  } catch (error) {
    return handleApiError(error, "Failed to update asset");
  }
}

export async function DELETE(_request: NextRequest, context: RouteContext) {
  try {
    const auth = await requireAuthorizedUser("accounting", "delete");
    if (auth.errorResponse) return auth.errorResponse;

    const { id } = await context.params;
    const workspace = await getOrCreateDefaultWorkspace();
    const existing = await prisma.fixedAsset.findFirst({
      where: { id, workspaceId: workspace.id },
    });
    if (!existing) {
      return NextResponse.json({ error: "Asset not found." }, { status: 404 });
    }

    await prisma.fixedAsset.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error, "Failed to delete asset");
  }
}
