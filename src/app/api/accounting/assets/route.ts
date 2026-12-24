import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { cleanOptionalString, handleApiError } from "@/lib/api-utils";
import { round2, toNumber } from "@/lib/calculations";
import { getOrCreateDefaultWorkspace } from "@/lib/workspace";
import {
  DEFAULT_PHYSICAL_LOCATIONS,
  DEFAULT_STORAGES,
  ensureStarterChartOfAccounts,
} from "@/lib/accounting";
import { requireAuthorizedUser } from "@/lib/auth";

function readObj(raw: unknown): Record<string, unknown> {
  return raw && typeof raw === "object" && !Array.isArray(raw)
    ? (raw as Record<string, unknown>)
    : {};
}

export async function GET() {
  try {
    const auth = await requireAuthorizedUser("accounting", "view");
    if (auth.errorResponse) return auth.errorResponse;

    const workspace = await getOrCreateDefaultWorkspace();
    await ensureStarterChartOfAccounts(workspace.id);

    const [assets, costCenters, accounts, accountGroups, taxCodes] = await Promise.all([
      prisma.fixedAsset.findMany({
        where: { workspaceId: workspace.id },
        orderBy: [{ assetCode: "asc" }],
        include: {
          costCenter: { select: { id: true, code: true, name: true, nameAr: true } },
        },
      }),
      prisma.costCenter.findMany({
        where: { workspaceId: workspace.id, isActive: true },
        orderBy: [{ code: "asc" }],
        select: { id: true, code: true, name: true, nameAr: true },
      }),
      prisma.chartAccount.findMany({
        where: { workspaceId: workspace.id, isActive: true, isGroup: false },
        orderBy: [{ code: "asc" }],
        select: { id: true, code: true, name: true, nameAr: true, accountType: true, parentCode: true },
      }),
      prisma.chartAccount.findMany({
        where: { workspaceId: workspace.id, isActive: true, isGroup: true },
        orderBy: [{ code: "asc" }],
        select: { id: true, code: true, name: true, nameAr: true, accountType: true, parentCode: true },
      }),
      prisma.zatcaTaxCode.findMany({
        where: { workspaceId: workspace.id, isActive: true },
        orderBy: [{ rate: "desc" }],
        select: { id: true, name: true, nameAr: true, rate: true },
      }),
    ]);

    const root = readObj(workspace.accountingSettings);
    const locations = Array.isArray(root.physicalLocations)
      ? root.physicalLocations
      : DEFAULT_PHYSICAL_LOCATIONS;
    const storages = Array.isArray(root.storages)
      ? root.storages
      : DEFAULT_STORAGES;
    const customFieldsConfig =
      root["assets-custom-fields"] &&
      typeof root["assets-custom-fields"] === "object" &&
      !Array.isArray(root["assets-custom-fields"])
        ? root["assets-custom-fields"]
        : {
            title: "Asset More Information",
            titleAr: "معلومات إضافية للأصل",
            fields: [],
          };

    const financeRoot = readObj(workspace.financeSettings);
    const empTreasuries = Array.isArray(financeRoot["employees-default-treasuries"])
      ? (financeRoot["employees-default-treasuries"] as Array<{ employeeName?: string }>)
      : [];
    const empRecords = await prisma.employee.findMany({
      where: { workspaceId: workspace.id, status: "ACTIVE" },
      orderBy: [{ fullName: "asc" }],
      select: { fullName: true },
    });
    const users = Array.from(
      new Set([
        ...empRecords.map((e) => e.fullName.trim()).filter(Boolean),
        ...empTreasuries
          .map((e) => (typeof e?.employeeName === "string" ? e.employeeName.trim() : ""))
          .filter(Boolean),
      ])
    );

    const nextNumeric = assets.reduce((max, a) => {
      const m = a.assetCode.match(/(\d+)$/);
      return m ? Math.max(max, Number.parseInt(m[1], 10)) : max;
    }, 0) + 1;
    const nextAssetCode = String(nextNumeric).padStart(6, "0");

    return NextResponse.json({
      assets,
      costCenters,
      accounts,
      accountGroups,
      taxCodes,
      locations,
      storages,
      users,
      customFieldsConfig,
      nextAssetCode,
    });
  } catch (error) {
    return handleApiError(error, "Failed to load assets");
  }
}

export async function POST(request: NextRequest) {
  try {
    const auth = await requireAuthorizedUser("accounting", "create");
    if (auth.errorResponse) return auth.errorResponse;

    const workspace = await getOrCreateDefaultWorkspace();
    const body = await request.json();

    const name = cleanOptionalString(body.name);
    if (!name) {
      return NextResponse.json({ error: "Asset name is required." }, { status: 400 });
    }

    const count = await prisma.fixedAsset.count({ where: { workspaceId: workspace.id } });
    const assetCode =
      cleanOptionalString(body.assetCode) ?? String(count + 1).padStart(6, "0");

    const asset = await prisma.fixedAsset.create({
      data: {
        workspaceId: workspace.id,
        assetCode,
        name,
        nameAr: cleanOptionalString(body.nameAr),
        category: cleanOptionalString(body.category),
        categoryAccountId: cleanOptionalString(body.categoryAccountId),
        inServiceDate: body.inServiceDate ? new Date(String(body.inServiceDate)) : null,
        purchaseDate: body.purchaseDate ? new Date(String(body.purchaseDate)) : new Date(),
        purchaseCost: round2(Math.max(0, toNumber(body.purchaseCost, 0))),
        currency: cleanOptionalString(body.currency) ?? workspace.defaultCurrency ?? "SAR",
        salvageValue: round2(Math.max(0, toNumber(body.salvageValue, 0))),
        usefulLifeYears: Math.max(1, Math.floor(toNumber(body.usefulLifeYears, 5))),
        usefulLifeUnit: cleanOptionalString(body.usefulLifeUnit) ?? "YEARS",
        barcode: cleanOptionalString(body.barcode),
        quantity: Math.max(1, Math.floor(toNumber(body.quantity, 1))),
        defineUnitDetails: Boolean(body.defineUnitDetails),
        unitDetails: Array.isArray(body.unitDetails) ? (body.unitDetails as object) : undefined,
        usedBy: cleanOptionalString(body.usedBy),
        cashAccountId: cleanOptionalString(body.cashAccountId),
        tax1: cleanOptionalString(body.tax1),
        tax2: cleanOptionalString(body.tax2),
        depreciationMethod: cleanOptionalString(body.depreciationMethod) ?? "STRAIGHT_LINE",
        accumulatedDepreciation: round2(Math.max(0, toNumber(body.accumulatedDepreciation, 0))),
        accumulatedDepAccountId: cleanOptionalString(body.accumulatedDepAccountId),
        depreciationExpAccountId: cleanOptionalString(body.depreciationExpAccountId),
        costCenterId: cleanOptionalString(body.costCenterId),
        locationName: cleanOptionalString(body.locationName),
        storageName: cleanOptionalString(body.storageName),
        customFields:
          body.customFields && typeof body.customFields === "object"
            ? (body.customFields as object)
            : undefined,
        attachments: Array.isArray(body.attachments) ? (body.attachments as object) : undefined,
        status: cleanOptionalString(body.status) ?? "ACTIVE",
        notes: cleanOptionalString(body.notes),
      },
      include: {
        costCenter: { select: { id: true, code: true, name: true, nameAr: true } },
      },
    });

    return NextResponse.json({ asset }, { status: 201 });
  } catch (error) {
    return handleApiError(error, "Failed to create asset");
  }
}
