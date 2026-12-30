import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { cleanOptionalString, handleApiError } from "@/lib/api-utils";
import { round2, toNumber } from "@/lib/calculations";
import { requireAuthorizedUser } from "@/lib/auth";
import {
  deleteSupplierPaymentJournal,
  readPurchaseJournalLinks,
  syncPurchaseInvoiceJournal,
  syncSupplierPaymentJournal,
} from "@/lib/purchase-journal";
import { recalcAccountBalance } from "@/lib/finance";
import { findBlockingClosedPeriod } from "@/lib/accounting";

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
    select: { workspaceId: true, total: true, status: true },
  });
  if (!inv) return;
  const total = Number(inv.total);
  const nextStatus = paid >= total && total > 0 ? "PAID" : paid > 0 ? "PARTIAL" : "RECEIVED";
  await prisma.purchaseInvoice.update({
    where: { id: purchaseInvoiceId },
    data: { paidAmount: paid, status: nextStatus },
  });
  await syncPurchaseInvoiceJournal(inv.workspaceId, purchaseInvoiceId);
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
    const nextStatus = cleanOptionalString(body.status) ?? existing.status;
    const nextPaymentDate = body.paymentDate
      ? new Date(String(body.paymentDate))
      : existing.paymentDate;

    const ws = await prisma.workspace.findUnique({
      where: { id: existing.workspaceId },
      select: { accountingSettings: true },
    });
    if (nextStatus === "COMPLETED") {
      const closedPeriod = findBlockingClosedPeriod(
        ws?.accountingSettings,
        nextPaymentDate
      );
      if (closedPeriod) {
        return NextResponse.json(
          {
            error: `Payment date falls inside locked period "${closedPeriod.name}" (${closedPeriod.startDate} to ${closedPeriod.endDate}).`,
          },
          { status: 400 }
        );
      }
    }
    const prevLinks = readPurchaseJournalLinks(ws?.accountingSettings);
    const prevTreasuryId = prevLinks.paymentTreasuries[id] ?? null;

    const payment = await prisma.supplierPayment.update({
      where: { id },
      data: {
        paymentNumber: cleanOptionalString(body.paymentNumber) ?? existing.paymentNumber,
        supplierId: cleanOptionalString(body.supplierId) ?? existing.supplierId,
        purchaseInvoiceId: nextInvoiceId,
        status: nextStatus,
        paymentMethod: cleanOptionalString(body.paymentMethod) ?? existing.paymentMethod,
        paymentDate: nextPaymentDate,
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

    const nextTreasuryArg =
      body.treasuryAccountId !== undefined
        ? cleanOptionalString(body.treasuryAccountId)
        : undefined;
    const nextPaidFromArg =
      body.paidFromAccountId !== undefined
        ? cleanOptionalString(body.paidFromAccountId)
        : undefined;
    const { journal, treasuryAccountId: resolvedTreasuryId } =
      await syncSupplierPaymentJournal(
        existing.workspaceId,
        payment.id,
        nextTreasuryArg,
        nextPaidFromArg
      );

    if (prevTreasuryId) {
      await recalcAccountBalance(prevTreasuryId);
    }
    if (resolvedTreasuryId && resolvedTreasuryId !== prevTreasuryId) {
      await recalcAccountBalance(resolvedTreasuryId);
    }

    return NextResponse.json({
      payment: {
        ...payment,
        treasuryAccountId: resolvedTreasuryId,
        journalEntry: journal,
      },
    });
  } catch (error) {
    return handleApiError(error, "Failed to update supplier payment");
  }
}

export async function DELETE(_request: NextRequest, context: RouteContext) {
  try {
    const auth = await requireAuthorizedUser("purchases", "delete");
    if (auth.errorResponse) return auth.errorResponse;

    const { id } = await context.params;
    const existing = await prisma.supplierPayment.findUnique({
      where: { id },
      select: { id: true, workspaceId: true, purchaseInvoiceId: true },
    });
    if (!existing) {
      return NextResponse.json({ error: "Supplier payment not found." }, { status: 404 });
    }

    const prevTreasuryId = await deleteSupplierPaymentJournal(
      existing.workspaceId,
      id
    );
    await prisma.supplierPayment.delete({ where: { id } });

    if (existing.purchaseInvoiceId) {
      await recalcInvoicePaidAmount(existing.purchaseInvoiceId);
    }
    if (prevTreasuryId) {
      await recalcAccountBalance(prevTreasuryId);
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error, "Failed to delete supplier payment");
  }
}
