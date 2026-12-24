import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { handleApiError } from "@/lib/api-utils";
import { getOrCreateDefaultWorkspace } from "@/lib/workspace";
import { requireAuthorizedUser } from "@/lib/auth";

const VALID_SECTIONS = new Set([
  "categories",
  "brands",
  "unit-templates",
  "employee-warehouses",
  "barcode",
  "custom-fields",
  "printable-templates",
]);

const DEFAULT_DATA: Record<string, unknown> = {
  categories: [],
  brands: [],
  "unit-templates": [
    {
      id: "unit-pcs",
      name: "Piece",
      nameAr: "قطعة",
      symbol: "Pcs",
      baseUnit: "Pcs",
      conversionFactor: 1,
      isActive: true,
    },
    {
      id: "unit-box",
      name: "Box",
      nameAr: "صندوق",
      symbol: "Box",
      baseUnit: "Pcs",
      conversionFactor: 12,
      isActive: true,
    },
    {
      id: "unit-kg",
      name: "Kilogram",
      nameAr: "كيلوجرام",
      symbol: "Kg",
      baseUnit: "Kg",
      conversionFactor: 1,
      isActive: true,
    },
    {
      id: "unit-liter",
      name: "Liter",
      nameAr: "لتر",
      symbol: "L",
      baseUnit: "L",
      conversionFactor: 1,
      isActive: true,
    },
  ],
  "employee-warehouses": [],
  barcode: {
    autoGenerate: true,
    format: "CODE128",
    prefix: "PRD",
    labelWidthMm: 50,
    labelHeightMm: 30,
    showProductName: true,
    showPrice: true,
    showSku: true,
    includeVatInPrice: true,
  },
  "custom-fields": [],
  "printable-templates": {
    stocktaking: {
      title: "Stocktaking Sheet",
      titleAr: "كشف الجرد المخزني",
      paperSize: "A4",
      showLogo: true,
      showSystemQty: true,
      showNotesColumn: true,
      footerNote: "Verified by warehouse supervisor.",
    },
    requisition: {
      title: "Stock Requisition",
      titleAr: "إذن صرف / إضافة مخزنية",
      paperSize: "A4",
      showLogo: true,
      showCost: true,
      showSignatures: true,
      footerNote: "Authorized signature required upon receipt.",
    },
    barcodeLabel: {
      title: "Barcode Label",
      titleAr: "ملصق الباركود",
      paperSize: "LABEL_50X30",
      showLogo: false,
      showProductName: true,
      showPrice: true,
      footerNote: "",
    },
  },
};

interface RouteContext {
  params: Promise<{ section: string }>;
}

export async function GET(_request: NextRequest, context: RouteContext) {
  try {
    const auth = await requireAuthorizedUser("inventory", "view");
    if (auth.errorResponse) return auth.errorResponse;

    const { section } = await context.params;
    if (!VALID_SECTIONS.has(section)) {
      return NextResponse.json(
        { error: "Unknown inventory settings section." },
        { status: 404 }
      );
    }

    const workspace = await getOrCreateDefaultWorkspace();
    const all =
      workspace.inventorySettings &&
      typeof workspace.inventorySettings === "object" &&
      !Array.isArray(workspace.inventorySettings)
        ? (workspace.inventorySettings as Record<string, unknown>)
        : {};

    const saved = all[section];
    const data = saved !== undefined ? saved : DEFAULT_DATA[section];

    if (section === "employee-warehouses") {
      const warehouses = await prisma.warehouse.findMany({
        where: { workspaceId: workspace.id, isActive: true },
        orderBy: [{ isPrimary: "desc" }, { name: "asc" }],
        select: { id: true, name: true, nameAr: true, code: true },
      });
      return NextResponse.json({ data, warehouses });
    }

    return NextResponse.json({ data });
  } catch (error) {
    return handleApiError(error, "Failed to load inventory setting section");
  }
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  try {
    const auth = await requireAuthorizedUser("inventory", "edit");
    if (auth.errorResponse) return auth.errorResponse;

    const { section } = await context.params;
    if (!VALID_SECTIONS.has(section)) {
      return NextResponse.json(
        { error: "Unknown inventory settings section." },
        { status: 404 }
      );
    }

    const body = await request.json();
    const workspace = await getOrCreateDefaultWorkspace();
    const currentAll =
      workspace.inventorySettings &&
      typeof workspace.inventorySettings === "object" &&
      !Array.isArray(workspace.inventorySettings)
        ? (workspace.inventorySettings as Record<string, unknown>)
        : {};

    const nextValue = body.data !== undefined ? body.data : body;

    await prisma.workspace.update({
      where: { id: workspace.id },
      data: {
        inventorySettings: {
          ...currentAll,
          [section]: nextValue,
        } as unknown as object,
      },
    });

    return NextResponse.json({ data: nextValue });
  } catch (error) {
    return handleApiError(error, "Failed to save inventory setting section");
  }
}
