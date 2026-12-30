import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { cleanOptionalString, handleApiError } from "@/lib/api-utils";
import { round2, toNumber } from "@/lib/calculations";
import { recalcAccountBalance } from "@/lib/finance";
import { requireAuthorizedUser } from "@/lib/auth";
import {
  deleteErpJournalLink,
  syncIncomeJournal,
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
    const existing = await prisma.income.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "Income not found." }, { status: 404 });
    }

    const amount =
      body.amount !== undefined
        ? round2(Math.max(0, toNumber(body.amount, 0)))
        : Number(existing.amount);
    const taxRate =
      body.taxRate !== undefined
        ? round2(Math.max(0, Math.min(100, toNumber(body.taxRate, 0))))
        : Number(existing.taxRate);
    const taxAmount = round2((amount * taxRate) / 100);
    const total = round2(amount + taxAmount);
    const nextAccId =
      body.treasuryAccountId !== undefined
        ? cleanOptionalString(body.treasuryAccountId)
        : existing.treasuryAccountId;

    const income = await prisma.income.update({
      where: { id },
      data: {
        incomeNumber: cleanOptionalString(body.incomeNumber) ?? existing.incomeNumber,
        treasuryAccountId: nextAccId,
        category: body.category !== undefined ? cleanOptionalString(body.category) : existing.category,
        payer: body.payer !== undefined ? cleanOptionalString(body.payer) : existing.payer,
        description: cleanOptionalString(body.description) ?? existing.description,
        amount,
        taxRate,
        taxAmount,
        total,
        incomeDate: body.incomeDate ? new Date(String(body.incomeDate)) : existing.incomeDate,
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
    });

    if (existing.treasuryAccountId) await recalcAccountBalance(existing.treasuryAccountId);
    if (nextAccId && nextAccId !== existing.treasuryAccountId) await recalcAccountBalance(nextAccId);
    await syncIncomeJournal(income.workspaceId, income.id);

    return NextResponse.json({ income });
  } catch (error) {
    return handleApiError(error, "Failed to update income");
  }
}

export async function DELETE(_request: NextRequest, context: RouteContext) {
  try {
    const auth = await requireAuthorizedUser("finance", "delete");
    if (auth.errorResponse) return auth.errorResponse;

    const { id } = await context.params;
    const deleted = await prisma.income.delete({ where: { id } });
    if (deleted.treasuryAccountId) await recalcAccountBalance(deleted.treasuryAccountId);
    await deleteErpJournalLink(deleted.workspaceId, "incomes", deleted.id);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error, "Failed to delete income");
  }
}
