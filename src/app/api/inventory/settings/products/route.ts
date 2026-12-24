import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { handleApiError } from "@/lib/api-utils";
import { getOrCreateDefaultWorkspace } from "@/lib/workspace";
import { requireAuthorizedUser } from "@/lib/auth";

export interface ProductsSettingsData {
  // Configuration
  enableInventoryTracking: boolean;
  allowNegativeStock: boolean;
  autoGenerateSku: boolean;
  skuPrefix: string;
  skuNextNumber: number;
  enableProductImages: boolean;
  enableMultipleUnits: boolean;
  enableItemGroups: boolean;
  costMethod: "WEIGHTED_AVERAGE" | "FIFO" | "LIFO";

  // Product Tracking
  enableSerialNumbers: boolean;
  enableBatchNumbers: boolean;
  enableExpiryDate: boolean;
  expiryAlertDays: number;
  enableLowStockAlert: boolean;

  // Stocktaking
  showSystemQtyInStocktaking: boolean;
  allowModifyCountedQty: boolean;
  autoApproveStocktaking: boolean;
  requireNotesOnVariance: boolean;
  stocktakingPrefix: string;

  // Stock Requisitions
  requireApprovalOutbound: boolean;
  requireApprovalTransfer: boolean;
  allowManualItemsInRequisition: boolean;
  autoUpdateStockOnComplete: boolean;
  requisitionPrefix: string;
  defaultRequisitionSource: string;

  // Default System Values
  defaultProductType: "PRODUCT" | "SERVICE";
  defaultUnit: string;
  defaultTaxRate: number;
  defaultLowStockThreshold: number;
  defaultWarehouse: string;
  defaultProfitMargin: number;
}

const DEFAULT_SETTINGS: ProductsSettingsData = {
  enableInventoryTracking: true,
  allowNegativeStock: false,
  autoGenerateSku: true,
  skuPrefix: "PRD-",
  skuNextNumber: 1,
  enableProductImages: true,
  enableMultipleUnits: false,
  enableItemGroups: true,
  costMethod: "WEIGHTED_AVERAGE",

  enableSerialNumbers: false,
  enableBatchNumbers: false,
  enableExpiryDate: false,
  expiryAlertDays: 30,
  enableLowStockAlert: true,

  showSystemQtyInStocktaking: true,
  allowModifyCountedQty: true,
  autoApproveStocktaking: false,
  requireNotesOnVariance: false,
  stocktakingPrefix: "ST-",

  requireApprovalOutbound: false,
  requireApprovalTransfer: false,
  allowManualItemsInRequisition: true,
  autoUpdateStockOnComplete: true,
  requisitionPrefix: "REQ-",
  defaultRequisitionSource: "MANUAL",

  defaultProductType: "PRODUCT",
  defaultUnit: "Pcs",
  defaultTaxRate: 15,
  defaultLowStockThreshold: 5,
  defaultWarehouse: "Primary Warehouse",
  defaultProfitMargin: 20,
};

function mergeSettings(raw: unknown): ProductsSettingsData {
  const obj =
    raw && typeof raw === "object" && !Array.isArray(raw)
      ? (raw as Record<string, unknown>)
      : {};
  const productsRaw =
    obj.products && typeof obj.products === "object" && !Array.isArray(obj.products)
      ? (obj.products as Record<string, unknown>)
      : {};

  return {
    ...DEFAULT_SETTINGS,
    ...productsRaw,
  } as ProductsSettingsData;
}

export async function GET() {
  try {
    const auth = await requireAuthorizedUser("inventory", "view");
    if (auth.errorResponse) return auth.errorResponse;

    const workspace = await getOrCreateDefaultWorkspace();
    const warehouses = await prisma.warehouse.findMany({
      where: { workspaceId: workspace.id, isActive: true },
      orderBy: [{ isPrimary: "desc" }, { name: "asc" }],
      select: { id: true, name: true, nameAr: true },
    });

    const settings = mergeSettings(workspace.inventorySettings);
    return NextResponse.json({ settings, warehouses });
  } catch (error) {
    return handleApiError(error, "Failed to load products settings");
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const auth = await requireAuthorizedUser("inventory", "edit");
    if (auth.errorResponse) return auth.errorResponse;

    const workspace = await getOrCreateDefaultWorkspace();
    const body = await request.json();

    const currentAll =
      workspace.inventorySettings &&
      typeof workspace.inventorySettings === "object" &&
      !Array.isArray(workspace.inventorySettings)
        ? (workspace.inventorySettings as Record<string, unknown>)
        : {};

    const nextProducts = mergeSettings({ products: body.settings ?? body });

    await prisma.workspace.update({
      where: { id: workspace.id },
      data: {
        inventorySettings: {
          ...currentAll,
          products: nextProducts,
        } as unknown as object,
      },
    });

    return NextResponse.json({ settings: nextProducts });
  } catch (error) {
    return handleApiError(error, "Failed to save products settings");
  }
}
