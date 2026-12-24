import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { cleanOptionalString, handleApiError } from "@/lib/api-utils";
import { round2, toNumber } from "@/lib/calculations";
import { requireAuthorizedUser } from "@/lib/auth";

interface RouteContext {
  params: Promise<{ id: string }>;
}

async function recalcInvoicePaidAmount(purchaseInvoiceId: string) {
  const agg = await prisma.supplierPayment.aggregate({
    where: { purchaseInvoiceId, status: "COMPLETED" },
    _sum: { amount: true },
  });
  const paid = round2(Number(agg._sum.amount ?? 0));
  const inv = await prisma.purchaseInvoice.findUnique({
    where: { id: purchaseInvoiceId },
    select: { total: true, status: true },
  });
  if (!inv) return;
  const total = Number(inv.total);
  const nextStatus = paid >= total && total > 0 ? "PAID" : paid > 0 ? "PARTIAL" : "RECEIVED";
  await prisma.purchaseInvoice.update({
    where: { id: purchaseInvoiceId },
    data: { paidAmount: paid, status: nextStatus },
  });
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  try {
    const auth = await requireAuthorizedUser("purchases", "edit");
    if (auth.errorResponse) return auth.errorResponse;

    const { id } = await context.params;
    const body = await request.json();
    const existing = await prisma.supplierPayment.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "Supplier payment not found." }, { status: 404 });
    }

    const nextInvoiceId =
      body.purchaseInvoiceId !== undefined
        ? cleanOptionalString(body.purchaseInvoiceId)
        : existing.purchaseInvoiceId;

    const payment = await prisma.supplierPayment.update({
      where: { id },
      data: {
        paymentNumber: cleanOptionalString(body.paymentNumber) ?? existing.paymentNumber,
        supplierId: cleanOptionalString(body.supplierId) ?? existing.supplierId,
        purchaseInvoiceId: nextInvoiceId,
        status: cleanOptionalString(body.status) ?? existing.status,
        paymentMethod: cleanOptionalString(body.paymentMethod) ?? existing.paymentMethod,
        paymentDate: body.paymentDate ? new Date(String(body.paymentDate)) : existing.paymentDate,
        amount:
          body.amount !== undefined
            ? round2(Math.max(0, toNumber(body.amount, 0)))
            : existing.amount,
        referenceNo:
          body.referenceNo !== undefined
            ? cleanOptionalString(body.referenceNo)
            : existing.referenceNo,
        notes: body.notes !== undefined ? cleanOptionalString(body.notes) : existing.notes,
      },
    });

    if (existing.purchaseInvoiceId) {
      await recalcInvoicePaidAmount(existing.purchaseInvoiceId);
    }
    if (nextInvoiceId && nextInvoiceId !== existing.purchaseInvoiceId) {
      await recalcInvoicePaidAmount(nextInvoiceId);
    }

    return NextResponse.json({ payment });
  } catch (error) {
    return handleApiError(error, "Failed to update supplier payment");
  }
}

export async function DELETE(_request: NextRequest, context: RouteContext) {
  try {
    const auth = await requireAuthorizedUser("purchases", "delete");
    if (auth.errorResponse) return auth.errorResponse;

    const { id } = await context.params;
    const existing = await prisma.supplierPayment.delete({ where: { id } });
    if (existing.purchaseInvoiceId) {
      await recalcInvoicePaidAmount(existing.purchaseInvoiceId);
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error, "Failed to delete supplier payment");
  }
}
