import { NextRequest, NextResponse } from "next/server";
import { PaymentStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { handleApiError } from "@/lib/api-utils";
import { syncInvoicePaidTotal } from "../route";
import { requireAuthorizedUser } from "@/lib/auth";
import {
  deleteErpJournalLink,
  syncClientPaymentJournal,
  syncSalesInvoiceJournal,
} from "@/lib/erp-journal-sync";

interface RouteContext {
  params: Promise<{ id: string }>;
}

const VALID_STATUSES: PaymentStatus[] = [
  "PENDING",
  "COMPLETED",
  "FAILED",
  "REVERSED",
];

export async function GET(_request: NextRequest, context: RouteContext) {
  try {
    const auth = await requireAuthorizedUser("sales", "view");
    if (auth.errorResponse) return auth.errorResponse;

    const { id } = await context.params;
    const clientPayment = await prisma.clientPayment.findUnique({
      where: { id },
      include: {
        client: true,
        invoice: { select: { id: true, invoiceNumber: true } },
      },
    });

    if (!clientPayment) {
      return NextResponse.json(
        { error: "Payment record not found." },
        { status: 404 }
      );
    }

    return NextResponse.json({ clientPayment });
  } catch (error) {
    return handleApiError(error, "Failed to fetch client payment");
  }
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  try {
    const auth = await requireAuthorizedUser("sales", "edit");
    if (auth.errorResponse) return auth.errorResponse;

    const { id } = await context.params;
    const body = await request.json();

    const existing = await prisma.clientPayment.findUnique({
      where: { id },
      select: { id: true, workspaceId: true, status: true, invoiceId: true },
    });

    if (!existing) {
      return NextResponse.json(
        { error: "Payment record not found." },
        { status: 404 }
      );
    }

    const nextStatus = VALID_STATUSES.includes(body.status)
      ? (body.status as PaymentStatus)
      : existing.status;

    const clientPayment = await prisma.$transaction(async (tx) => {
      const updated = await tx.clientPayment.update({
        where: { id },
        data: { status: nextStatus },
        include: {
          client: true,
          invoice: { select: { id: true, invoiceNumber: true } },
        },
      });

      if (existing.invoiceId) {
        await syncInvoicePaidTotal(tx, existing.invoiceId);
      }

      return updated;
    });

    await syncClientPaymentJournal(existing.workspaceId, clientPayment.id);
    if (existing.invoiceId) {
      await syncSalesInvoiceJournal(existing.workspaceId, existing.invoiceId);
    }

    return NextResponse.json({ clientPayment });
  } catch (error) {
    return handleApiError(error, "Failed to update client payment");
  }
}

export async function DELETE(_request: NextRequest, context: RouteContext) {
  try {
    const auth = await requireAuthorizedUser("sales", "delete");
    if (auth.errorResponse) return auth.errorResponse;

    const { id } = await context.params;
    const existing = await prisma.clientPayment.findUnique({
      where: { id },
      select: { id: true, workspaceId: true, invoiceId: true },
    });

    if (!existing) {
      return NextResponse.json(
        { error: "Payment record not found." },
        { status: 404 }
      );
    }

    await prisma.$transaction(async (tx) => {
      await tx.clientPayment.delete({ where: { id } });
      if (existing.invoiceId) {
        await syncInvoicePaidTotal(tx, existing.invoiceId);
      }
    });

    await deleteErpJournalLink(existing.workspaceId, "clientPayments", id);
    if (existing.invoiceId) {
      await syncSalesInvoiceJournal(existing.workspaceId, existing.invoiceId);
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error, "Failed to delete client payment");
  }
}
