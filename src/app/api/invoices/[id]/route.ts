import { NextRequest, NextResponse } from "next/server";
import { InvoiceStatus, Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { handleApiError } from "@/lib/api-utils";
import { sanitizeCustomFieldValues } from "@/lib/custom-fields";
import { requireAuthorizedUser } from "@/lib/auth";
import {
  deleteErpJournalLink,
  syncSalesInvoiceJournal,
} from "@/lib/erp-journal-sync";

interface RouteContext {
  params: Promise<{ id: string }>;
}

const VALID_STATUSES: InvoiceStatus[] = [
  "DRAFT",
  "SENT",
  "PAID",
  "PARTIAL",
  "OVERDUE",
  "CANCELLED",
];

export async function GET(_request: NextRequest, context: RouteContext) {
  try {
    const auth = await requireAuthorizedUser("sales", "view");
    if (auth.errorResponse) return auth.errorResponse;

    const { id } = await context.params;
    const invoice = await prisma.invoice.findUnique({
      where: { id },
      include: {
        client: true,
        items: { orderBy: { sortOrder: "asc" } },
      },
    });

    if (!invoice) {
      return NextResponse.json({ error: "Invoice not found." }, { status: 404 });
    }

    return NextResponse.json({ invoice });
  } catch (error) {
    return handleApiError(error, "Failed to fetch invoice");
  }
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  try {
    const auth = await requireAuthorizedUser("sales", "edit");
    if (auth.errorResponse) return auth.errorResponse;

    const { id } = await context.params;
    const body = await request.json();

    const existing = await prisma.invoice.findUnique({
      where: { id },
      select: { id: true, total: true, paidAmount: true, status: true },
    });

    if (!existing) {
      return NextResponse.json({ error: "Invoice not found." }, { status: 404 });
    }

    const nextStatus = VALID_STATUSES.includes(body.status)
      ? (body.status as InvoiceStatus)
      : existing.status;

    let nextPaidAmount = Number(existing.paidAmount);
    if (body.paidAmount !== undefined) {
      const parsed = Number(body.paidAmount);
      if (Number.isFinite(parsed) && parsed >= 0) {
        nextPaidAmount = Math.min(Number(existing.total), parsed);
      }
    } else if (nextStatus === "PAID") {
      nextPaidAmount = Number(existing.total);
    } else if (nextStatus === "DRAFT" || nextStatus === "CANCELLED") {
      nextPaidAmount = 0;
    }

    const data: Prisma.InvoiceUpdateInput = {
      status: nextStatus,
      paidAmount: nextPaidAmount,
    };

    if (body.customFields !== undefined) {
      const sanitized = sanitizeCustomFieldValues(body.customFields);
      data.customFields = sanitized
        ? (sanitized as Prisma.InputJsonValue)
        : Prisma.JsonNull;
    }

    const invoice = await prisma.invoice.update({
      where: { id },
      data,
      include: {
        client: true,
        items: { orderBy: { sortOrder: "asc" } },
      },
    });

    await syncSalesInvoiceJournal(invoice.workspaceId, invoice.id);

    return NextResponse.json({ invoice });
  } catch (error) {
    return handleApiError(error, "Failed to update invoice");
  }
}

export async function DELETE(_request: NextRequest, context: RouteContext) {
  try {
    const auth = await requireAuthorizedUser("sales", "delete");
    if (auth.errorResponse) return auth.errorResponse;

    const { id } = await context.params;
    const deleted = await prisma.invoice.delete({ where: { id } });
    await deleteErpJournalLink(deleted.workspaceId, "salesInvoices", id);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error, "Failed to delete invoice");
  }
}
