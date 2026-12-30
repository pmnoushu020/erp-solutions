import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { cleanOptionalString, handleApiError } from "@/lib/api-utils";
import { round2, toNumber } from "@/lib/calculations";
import { recalcAccountBalance } from "@/lib/finance";
import { computeExpenseTax } from "../route";
import { requireAuthorizedUser } from "@/lib/auth";
import {
  deleteErpJournalLink,
  syncExpenseJournal,
} from "@/lib/erp-journal-sync";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  try {
    const auth = await requireAuthorizedUser("finance", "edit");
    if (auth.errorResponse) return auth.errorResponse;

    const { id } = await context.params;
    const body = await request.json();
    const existing = await prisma.expense.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "Expense not found." }, { status: 404 });
    }

    const amount =
      body.amount !== undefined
        ? round2(Math.max(0, toNumber(body.amount, 0)))
        : Number(existing.amount);
    const rawTaxRate =
      body.taxRate !== undefined
        ? round2(Math.max(0, Math.min(100, toNumber(body.taxRate, 0))))
        : Number(existing.taxRate);
    const taxType = cleanOptionalString(body.taxType) ?? existing.taxType ?? "EXCLUSIVE";
    const taxCode =
      body.taxCode !== undefined ? cleanOptionalString(body.taxCode) : existing.taxCode;

    const { effectiveRate, taxAmount, total } = computeExpenseTax(
      amount,
      rawTaxRate,
      taxType
    );

    const nextAccId =
      body.treasuryAccountId !== undefined
        ? cleanOptionalString(body.treasuryAccountId)
        : existing.treasuryAccountId;
    const nextSupplierId =
      body.supplierId !== undefined
        ? cleanOptionalString(body.supplierId)
        : existing.supplierId;
    const nextCostCenterId =
      body.costCenterId !== undefined
        ? cleanOptionalString(body.costCenterId)
        : existing.costCenterId;

    let vendorName =
      body.vendor !== undefined ? cleanOptionalString(body.vendor) : existing.vendor;
    if (nextSupplierId && body.vendor === undefined) {
      const sup = await prisma.supplier.findFirst({
        where: { id: nextSupplierId },
        select: { name: true },
      });
      if (sup) vendorName = sup.name;
    }

    const expense = await prisma.expense.update({
      where: { id },
      data: {
        expenseNumber: cleanOptionalString(body.expenseNumber) ?? existing.expenseNumber,
        treasuryAccountId: nextAccId,
        supplierId: nextSupplierId,
        costCenterId: nextCostCenterId,
        category: body.category !== undefined ? cleanOptionalString(body.category) : existing.category,
        vendor: vendorName,
        description: cleanOptionalString(body.description) ?? existing.description,
        amount,
        taxType,
        taxCode,
        taxRate: effectiveRate,
        taxAmount,
        total,
        currency: cleanOptionalString(body.currency) ?? existing.currency,
        expenseDate: body.expenseDate ? new Date(String(body.expenseDate)) : existing.expenseDate,
        paymentMethod: cleanOptionalString(body.paymentMethod) ?? existing.paymentMethod,
        status: cleanOptionalString(body.status) ?? existing.status,
        referenceNo: body.referenceNo !== undefined ? cleanOptionalString(body.referenceNo) : existing.referenceNo,
        notes: body.notes !== undefined ? cleanOptionalString(body.notes) : existing.notes,
        attachments:
          body.attachments !== undefined
            ? Array.isArray(body.attachments)
              ? body.attachments
              : null
            : existing.attachments ?? undefined,
      },
      include: {
        treasuryAccount: { select: { id: true, name: true, nameAr: true, type: true } },
        supplier: {
          select: { id: true, supplierCode: true, name: true, nameAr: true, vatNumber: true },
        },
        costCenter: { select: { id: true, code: true, name: true, nameAr: true } },
      },
    });

    if (existing.treasuryAccountId) await recalcAccountBalance(existing.treasuryAccountId);
    if (nextAccId && nextAccId !== existing.treasuryAccountId) await recalcAccountBalance(nextAccId);
    await syncExpenseJournal(expense.workspaceId, expense.id);

    return NextResponse.json({ expense });
  } catch (error) {
    return handleApiError(error, "Failed to update expense");
  }
}

export async function DELETE(_request: NextRequest, context: RouteContext) {
  try {
    const auth = await requireAuthorizedUser("finance", "delete");
    if (auth.errorResponse) return auth.errorResponse;

    const { id } = await context.params;
    const deleted = await prisma.expense.delete({ where: { id } });
    if (deleted.treasuryAccountId) await recalcAccountBalance(deleted.treasuryAccountId);
    await deleteErpJournalLink(deleted.workspaceId, "expenses", deleted.id);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error, "Failed to delete expense");
  }
}
