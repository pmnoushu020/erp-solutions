import { NextRequest, NextResponse } from "next/server";
import { CreditNoteStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { handleApiError } from "@/lib/api-utils";
import { requireAuthorizedUser } from "@/lib/auth";
import {
  deleteErpJournalLink,
  syncCreditNoteJournal,
} from "@/lib/erp-journal-sync";

interface RouteContext {
  params: Promise<{ id: string }>;
}

const VALID_STATUSES: CreditNoteStatus[] = [
  "DRAFT",
  "ISSUED",
  "APPLIED",
  "REFUNDED",
  "CANCELLED",
];

export async function GET(_request: NextRequest, context: RouteContext) {
  try {
    const auth = await requireAuthorizedUser("sales", "view");
    if (auth.errorResponse) return auth.errorResponse;

    const { id } = await context.params;
    const creditNote = await prisma.creditNote.findUnique({
      where: { id },
      include: {
        client: true,
        invoice: { select: { id: true, invoiceNumber: true } },
        items: { orderBy: { sortOrder: "asc" } },
      },
    });

    if (!creditNote) {
      return NextResponse.json(
        { error: "Credit note not found." },
        { status: 404 }
      );
    }

    return NextResponse.json({ creditNote });
  } catch (error) {
    return handleApiError(error, "Failed to fetch credit note");
  }
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  try {
    const auth = await requireAuthorizedUser("sales", "edit");
    if (auth.errorResponse) return auth.errorResponse;

    const { id } = await context.params;
    const body = await request.json();

    const existing = await prisma.creditNote.findUnique({
      where: { id },
      select: { id: true, status: true },
    });

    if (!existing) {
      return NextResponse.json(
        { error: "Credit note not found." },
        { status: 404 }
      );
    }

    const nextStatus = VALID_STATUSES.includes(body.status)
      ? (body.status as CreditNoteStatus)
      : existing.status;

    const creditNote = await prisma.creditNote.update({
      where: { id },
      data: { status: nextStatus },
      include: {
        client: true,
        invoice: { select: { id: true, invoiceNumber: true } },
        items: { orderBy: { sortOrder: "asc" } },
      },
    });

    await syncCreditNoteJournal(creditNote.workspaceId, creditNote.id);

    return NextResponse.json({ creditNote });
  } catch (error) {
    return handleApiError(error, "Failed to update credit note");
  }
}

export async function DELETE(_request: NextRequest, context: RouteContext) {
  try {
    const auth = await requireAuthorizedUser("sales", "delete");
    if (auth.errorResponse) return auth.errorResponse;

    const { id } = await context.params;
    const deleted = await prisma.creditNote.delete({ where: { id } });
    await deleteErpJournalLink(deleted.workspaceId, "creditNotes", id);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error, "Failed to delete credit note");
  }
}
