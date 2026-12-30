import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { cleanOptionalString, handleApiError } from "@/lib/api-utils";
import { round2, toNumber } from "@/lib/calculations";
import { requireAuthorizedUser } from "@/lib/auth";
import {
  deleteErpJournalLink,
  syncDebitNoteJournal,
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
    const existing = await prisma.debitNote.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "Debit note not found." }, { status: 404 });
    }

    const hasItems = Array.isArray(body.items);
    let subtotal = Number(existing.subtotal);
    let taxAmount = Number(existing.taxAmount);
    const defaultTaxRate =
      body.taxRate !== undefined
        ? round2(Math.max(0, Math.min(100, toNumber(body.taxRate, 15))))
        : Number(existing.taxRate);

    const items = hasItems
      ? (() => {
          subtotal = 0;
          taxAmount = 0;
          return body.items
            .map((raw: unknown) => {
              const rec = (raw ?? {}) as Record<string, unknown>;
              const description = cleanOptionalString(rec.description);
              if (!description) return null;
              const quantity = round2(Math.max(0.01, toNumber(rec.quantity, 1)));
              const unitCost = round2(Math.max(0, toNumber(rec.unitCost, 0)));
              const taxRate = round2(Math.max(0, Math.min(100, toNumber(rec.taxRate, defaultTaxRate))));
              const base = round2(quantity * unitCost);
              const lineTax = round2((base * taxRate) / 100);
              subtotal = round2(subtotal + base);
              taxAmount = round2(taxAmount + lineTax);
              return {
                productId: cleanOptionalString(rec.productId),
                description,
                unit: cleanOptionalString(rec.unit) ?? "Pcs",
                quantity,
                unitCost,
                taxRate,
                taxAmount: lineTax,
                lineTotal: round2(base + lineTax),
              };
            })
            .filter((x: unknown): x is NonNullable<typeof x> => x !== null);
        })()
      : [];

    const total = round2(subtotal + taxAmount);

    const debitNote = await prisma.debitNote.update({
      where: { id },
      data: {
        debitNoteNumber:
          cleanOptionalString(body.debitNoteNumber) ?? existing.debitNoteNumber,
        supplierId: cleanOptionalString(body.supplierId) ?? existing.supplierId,
        purchaseInvoiceId:
          body.purchaseInvoiceId !== undefined
            ? cleanOptionalString(body.purchaseInvoiceId)
            : existing.purchaseInvoiceId,
        status: cleanOptionalString(body.status) ?? existing.status,
        issueDate: body.issueDate ? new Date(String(body.issueDate)) : existing.issueDate,
        taxRate: defaultTaxRate,
        subtotal,
        taxAmount,
        total,
        reason: body.reason !== undefined ? cleanOptionalString(body.reason) : existing.reason,
        notes: body.notes !== undefined ? cleanOptionalString(body.notes) : existing.notes,
        ...(hasItems
          ? {
              items: {
                deleteMany: {},
                ...(items.length > 0 ? { create: items } : {}),
              },
            }
          : {}),
      },
      include: {
        supplier: { select: { id: true, name: true, nameAr: true } },
        purchaseInvoice: { select: { id: true, invoiceNumber: true } },
        items: true,
      },
    });
    await syncDebitNoteJournal(debitNote.workspaceId, debitNote.id);
    return NextResponse.json({ debitNote });
  } catch (error) {
    return handleApiError(error, "Failed to update debit note");
  }
}

export async function DELETE(_request: NextRequest, context: RouteContext) {
  try {
    const auth = await requireAuthorizedUser("purchases", "delete");
    if (auth.errorResponse) return auth.errorResponse;

    const { id } = await context.params;
    const deleted = await prisma.debitNote.delete({ where: { id } });
    await deleteErpJournalLink(deleted.workspaceId, "debitNotes", id);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error, "Failed to delete debit note");
  }
}
