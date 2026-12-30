import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { cleanOptionalString, handleApiError } from "@/lib/api-utils";
import { round2, toNumber } from "@/lib/calculations";
import { getOrCreateDefaultWorkspace } from "@/lib/workspace";
import { requireAuthorizedUser } from "@/lib/auth";
import { syncPurchaseRefundJournal } from "@/lib/erp-journal-sync";

async function generateNextRefundNumber(workspaceId: string): Promise<string> {
  const latest = await prisma.purchaseRefund.findFirst({
    where: { workspaceId, refundNumber: { startsWith: "PR-" } },
    orderBy: { refundNumber: "desc" },
    select: { refundNumber: true },
  });
  if (!latest) return "PR-0001";
  const m = latest.refundNumber.match(/PR-(\d+)/);
  const next = m ? Number.parseInt(m[1], 10) + 1 : 1;
  return `PR-${String(next).padStart(4, "0")}`;
}

export async function GET() {
  try {
    const auth = await requireAuthorizedUser("purchases", "view");
    if (auth.errorResponse) return auth.errorResponse;

    const workspace = await getOrCreateDefaultWorkspace();
    const [refunds, suppliers, invoices, products] = await Promise.all([
      prisma.purchaseRefund.findMany({
        where: { workspaceId: workspace.id },
        orderBy: [{ createdAt: "desc" }],
        include: {
          supplier: { select: { id: true, name: true, nameAr: true } },
          purchaseInvoice: { select: { id: true, invoiceNumber: true } },
        },
      }),
      prisma.supplier.findMany({
        where: { workspaceId: workspace.id, isActive: true },
        orderBy: [{ name: "asc" }],
        select: { id: true, name: true, nameAr: true },
      }),
      prisma.purchaseInvoice.findMany({
        where: { workspaceId: workspace.id },
        orderBy: [{ createdAt: "desc" }],
        select: { id: true, invoiceNumber: true, supplierId: true, total: true },
      }),
      prisma.product.findMany({
        where: { workspaceId: workspace.id, isActive: true },
        orderBy: [{ name: "asc" }],
        select: { id: true, code: true, name: true, nameAr: true, unit: true, costPrice: true, taxRate: true },
      }),
    ]);

    return NextResponse.json({ refunds, suppliers, invoices, products });
  } catch (error) {
    return handleApiError(error, "Failed to load purchase refunds");
  }
}

export async function POST(request: NextRequest) {
  try {
    const auth = await requireAuthorizedUser("purchases", "create");
    if (auth.errorResponse) return auth.errorResponse;

    const workspace = await getOrCreateDefaultWorkspace();
    const body = await request.json();
    const supplierId = cleanOptionalString(body.supplierId);
    if (!supplierId) {
      return NextResponse.json(
        { error: "Supplier is required." },
        { status: 400 }
      );
    }

    const refundNumber =
      cleanOptionalString(body.refundNumber) ??
      (await generateNextRefundNumber(workspace.id));
    const refundDate = body.refundDate ? new Date(String(body.refundDate)) : new Date();

    const refund = await prisma.purchaseRefund.create({
      data: {
        workspaceId: workspace.id,
        refundNumber,
        supplierId,
        purchaseInvoiceId: cleanOptionalString(body.purchaseInvoiceId),
        paymentStatus: cleanOptionalString(body.paymentStatus) ?? "COMPLETED",
        paymentMethod: cleanOptionalString(body.paymentMethod) ?? "BANK_TRANSFER",
        refundDate: Number.isNaN(refundDate.getTime()) ? new Date() : refundDate,
        currency: cleanOptionalString(body.currency) ?? workspace.defaultCurrency,
        amount: round2(Math.max(0, toNumber(body.amount, 0))),
        referenceNo: cleanOptionalString(body.referenceNo),
        reason: cleanOptionalString(body.reason),
        notes: cleanOptionalString(body.notes),
      },
      include: {
        supplier: { select: { id: true, name: true, nameAr: true } },
        purchaseInvoice: { select: { id: true, invoiceNumber: true } },
      },
    });

    await syncPurchaseRefundJournal(workspace.id, refund.id);

    return NextResponse.json({ refund }, { status: 201 });
  } catch (error) {
    return handleApiError(error, "Failed to create purchase refund");
  }
}
