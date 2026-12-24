import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { handleApiError } from "@/lib/api-utils";
import { getOrCreateDefaultWorkspace } from "@/lib/workspace";
import { requireAuthorizedUser } from "@/lib/auth";

const DEFAULT_SETTINGS = {
  invoicePrefix: "PI-",
  refundPrefix: "PR-",
  debitNotePrefix: "DN-",
  paymentPrefix: "SP-",
  supplierPrefix: "SUP-",
  defaultTaxRate: 15,
  defaultPaymentTerms: 30,
  defaultWarehouse: "Primary Warehouse",
  autoReceiveStock: true,
  requireApprovalOnInvoice: false,
  requireApprovalOnDebitNote: false,
  allowPartialPayments: true,
  defaultNotes: "",
};

export async function GET() {
  try {
    const auth = await requireAuthorizedUser("purchases", "view");
    if (auth.errorResponse) return auth.errorResponse;

    const workspace = await getOrCreateDefaultWorkspace();
    const warehouses = await prisma.warehouse.findMany({
      where: { workspaceId: workspace.id, isActive: true },
      orderBy: [{ isPrimary: "desc" }, { name: "asc" }],
      select: { id: true, name: true, nameAr: true },
    });
    const saved =
      workspace.purchaseSettings &&
      typeof workspace.purchaseSettings === "object" &&
      !Array.isArray(workspace.purchaseSettings)
        ? (workspace.purchaseSettings as Record<string, unknown>)
        : {};
    return NextResponse.json({
      settings: { ...DEFAULT_SETTINGS, ...saved },
      warehouses,
    });
  } catch (error) {
    return handleApiError(error, "Failed to load purchase settings");
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const auth = await requireAuthorizedUser("purchases", "edit");
    if (auth.errorResponse) return auth.errorResponse;

    const workspace = await getOrCreateDefaultWorkspace();
    const body = await request.json();
    const next = { ...DEFAULT_SETTINGS, ...(body.settings ?? body) };
    await prisma.workspace.update({
      where: { id: workspace.id },
      data: { purchaseSettings: next as unknown as object },
    });
    return NextResponse.json({ settings: next });
  } catch (error) {
    return handleApiError(error, "Failed to save purchase settings");
  }
}
