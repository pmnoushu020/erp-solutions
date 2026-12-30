import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { cleanOptionalString, handleApiError } from "@/lib/api-utils";
import { round2, toNumber } from "@/lib/calculations";
import { requireAuthorizedUser } from "@/lib/auth";
import {
  deleteErpJournalLink,
  syncPurchaseRefundJournal,
} from "@/lib/erp-journal-sync";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  try {
    const auth = await requireAuthorizedUser("purchases", "edit");
    if (auth.errorResponse) return auth.errorResponse;

    const { id } = await context.params;
    const body = await request.json();
    const existing = await prisma.purchaseRefund.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "Purchase refund not found." }, { status: 404 });
    }

    const refund = await prisma.purchaseRefund.update({
      where: { id },
      data: {
        refundNumber: cleanOptionalString(body.refundNumber) ?? existing.refundNumber,
        supplierId: cleanOptionalString(body.supplierId) ?? existing.supplierId,
        purchaseInvoiceId:
          body.purchaseInvoiceId !== undefined
            ? cleanOptionalString(body.purchaseInvoiceId)
            : existing.purchaseInvoiceId,
        paymentStatus: cleanOptionalString(body.paymentStatus) ?? existing.paymentStatus,
        paymentMethod: cleanOptionalString(body.paymentMethod) ?? existing.paymentMethod,
        refundDate: body.refundDate ? new Date(String(body.refundDate)) : existing.refundDate,
        amount:
          body.amount !== undefined
            ? round2(Math.max(0, toNumber(body.amount, 0)))
            : existing.amount,
        referenceNo:
          body.referenceNo !== undefined
            ? cleanOptionalString(body.referenceNo)
            : existing.referenceNo,
        reason: body.reason !== undefined ? cleanOptionalString(body.reason) : existing.reason,
        notes: body.notes !== undefined ? cleanOptionalString(body.notes) : existing.notes,
      },
    });
    await syncPurchaseRefundJournal(refund.workspaceId, refund.id);
    return NextResponse.json({ refund });
  } catch (error) {
    return handleApiError(error, "Failed to update purchase refund");
  }
}

export async function DELETE(_request: NextRequest, context: RouteContext) {
  try {
    const auth = await requireAuthorizedUser("purchases", "delete");
    if (auth.errorResponse) return auth.errorResponse;

    const { id } = await context.params;
    const deleted = await prisma.purchaseRefund.delete({ where: { id } });
    await deleteErpJournalLink(deleted.workspaceId, "purchaseRefunds", id);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error, "Failed to delete purchase refund");
  }
}
