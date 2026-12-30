import { NextRequest, NextResponse } from "next/server";
import { RefundPaymentStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { handleApiError } from "@/lib/api-utils";
import { requireAuthorizedUser } from "@/lib/auth";
import {
  deleteErpJournalLink,
  syncRefundReceiptJournal,
} from "@/lib/erp-journal-sync";

interface RouteContext {
  params: Promise<{ id: string }>;
}

const VALID_STATUSES: RefundPaymentStatus[] = [
  "PENDING",
  "COMPLETED",
  "FAILED",
  "CANCELLED",
];

export async function GET(_request: NextRequest, context: RouteContext) {
  try {
    const auth = await requireAuthorizedUser("sales", "view");
    if (auth.errorResponse) return auth.errorResponse;

    const { id } = await context.params;
    const refundReceipt = await prisma.refundReceipt.findUnique({
      where: { id },
      include: {
        client: true,
        invoice: { select: { id: true, invoiceNumber: true } },
      },
    });

    if (!refundReceipt) {
      return NextResponse.json(
        { error: "Refund receipt not found." },
        { status: 404 }
      );
    }

    return NextResponse.json({ refundReceipt });
  } catch (error) {
    return handleApiError(error, "Failed to fetch refund receipt");
  }
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  try {
    const auth = await requireAuthorizedUser("sales", "edit");
    if (auth.errorResponse) return auth.errorResponse;

    const { id } = await context.params;
    const body = await request.json();

    const existing = await prisma.refundReceipt.findUnique({
      where: { id },
      select: { id: true, paymentStatus: true },
    });

    if (!existing) {
      return NextResponse.json(
        { error: "Refund receipt not found." },
        { status: 404 }
      );
    }

    const nextStatus = VALID_STATUSES.includes(body.paymentStatus)
      ? (body.paymentStatus as RefundPaymentStatus)
      : existing.paymentStatus;

    const refundReceipt = await prisma.refundReceipt.update({
      where: { id },
      data: { paymentStatus: nextStatus },
      include: {
        client: true,
        invoice: { select: { id: true, invoiceNumber: true } },
      },
    });

    await syncRefundReceiptJournal(refundReceipt.workspaceId, refundReceipt.id);

    return NextResponse.json({ refundReceipt });
  } catch (error) {
    return handleApiError(error, "Failed to update refund receipt");
  }
}

export async function DELETE(_request: NextRequest, context: RouteContext) {
  try {
    const auth = await requireAuthorizedUser("sales", "delete");
    if (auth.errorResponse) return auth.errorResponse;

    const { id } = await context.params;
    const deleted = await prisma.refundReceipt.delete({ where: { id } });
    await deleteErpJournalLink(deleted.workspaceId, "refundReceipts", id);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error, "Failed to delete refund receipt");
  }
}
