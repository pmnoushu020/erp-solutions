import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { cleanOptionalString, handleApiError } from "@/lib/api-utils";
import { round2, toNumber } from "@/lib/calculations";
import { recalcAccountBalance } from "@/lib/finance";
import { requireAnyAuthorizedUser } from "@/lib/auth-helpers";
import { syncTreasuryTransferJournal } from "@/lib/erp-journal-sync";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function POST(request: NextRequest, context: RouteContext) {
  try {
    const auth = await requireAnyAuthorizedUser([
      ["finance", "create"],
      ["finance", "edit"],
    ]);
    if (auth.errorResponse) return auth.errorResponse;

    const { id: fromId } = await context.params;
    const body = await request.json();
    const toId = cleanOptionalString(body.toAccountId);
    const amount = round2(toNumber(body.amount, 0));

    if (!toId || toId === fromId) {
      return NextResponse.json(
        { error: "Please select a different destination treasury." },
        { status: 400 }
      );
    }
    if (amount <= 0) {
      return NextResponse.json(
        { error: "Transfer amount must be greater than zero." },
        { status: 400 }
      );
    }

    const [fromAcc, toAcc] = await Promise.all([
      prisma.treasuryAccount.findUnique({ where: { id: fromId } }),
      prisma.treasuryAccount.findUnique({ where: { id: toId } }),
    ]);

    if (!fromAcc || !toAcc || fromAcc.workspaceId !== toAcc.workspaceId) {
      return NextResponse.json(
        { error: "Source or destination treasury not found." },
        { status: 404 }
      );
    }

    if (!fromAcc.allowOverdraft && Number(fromAcc.currentBalance) < amount) {
      return NextResponse.json(
        { error: "Insufficient balance and overdraft is not allowed on this treasury." },
        { status: 400 }
      );
    }

    const fromCurrency =
      cleanOptionalString(body.fromCurrency) ?? fromAcc.currency ?? "SAR";
    const toCurrency =
      cleanOptionalString(body.toCurrency) ?? toAcc.currency ?? "SAR";

    let depositAmount = amount;
    if (fromCurrency !== toCurrency) {
      const currencies = await prisma.currencyConfig.findMany({
        where: {
          workspaceId: fromAcc.workspaceId,
          code: { in: [fromCurrency, toCurrency] },
        },
        select: { code: true, exchangeRate: true },
      });
      const rateMap = new Map(
        currencies.map((c) => [c.code, Number(c.exchangeRate) || 1])
      );
      const fromRate = rateMap.get(fromCurrency) ?? 1;
      const toRate = rateMap.get(toCurrency) ?? 1;
      depositAmount = round2((amount / fromRate) * toRate);
    }

    const transferDate = body.date ? new Date(String(body.date)) : new Date();
    const validDate = Number.isNaN(transferDate.getTime())
      ? new Date()
      : transferDate;
    const notes = cleanOptionalString(body.notes);
    const attachments = Array.isArray(body.attachments)
      ? body.attachments
      : undefined;
    const stamp = Date.now().toString().slice(-6);
    const outNumber = `TRF-OUT-${stamp}`;
    const inNumber = `TRF-IN-${stamp}`;

    await prisma.$transaction([
      prisma.expense.create({
        data: {
          workspaceId: fromAcc.workspaceId,
          expenseNumber: outNumber,
          treasuryAccountId: fromAcc.id,
          category: "Transfer Out",
          vendor: toAcc.name,
          description: `Transfer to ${toAcc.name}`,
          amount,
          taxType: "NO_TAX",
          taxRate: 0,
          taxAmount: 0,
          total: amount,
          currency: fromCurrency,
          expenseDate: validDate,
          paymentMethod: "BANK_TRANSFER",
          status: "PAID",
          referenceNo: outNumber,
          notes,
          attachments,
        },
      }),
      prisma.income.create({
        data: {
          workspaceId: toAcc.workspaceId,
          incomeNumber: inNumber,
          treasuryAccountId: toAcc.id,
          category: "Transfer In",
          payer: fromAcc.name,
          description: `Transfer from ${fromAcc.name}`,
          amount: depositAmount,
          taxRate: 0,
          taxAmount: 0,
          total: depositAmount,
          currency: toCurrency,
          incomeDate: validDate,
          paymentMethod: "BANK_TRANSFER",
          status: "RECEIVED",
          referenceNo: inNumber,
          notes,
          attachments,
        },
      }),
    ]);

    await Promise.all([
      recalcAccountBalance(fromAcc.id),
      recalcAccountBalance(toAcc.id),
    ]);

    await syncTreasuryTransferJournal({
      workspaceId: fromAcc.workspaceId,
      transferKey: `${outNumber}-${inNumber}`,
      fromTreasuryId: fromAcc.id,
      toTreasuryId: toAcc.id,
      fromName: fromAcc.name,
      toName: toAcc.name,
      amount,
      currency: fromCurrency,
      transferDate: validDate,
      referenceNo: outNumber,
    });

    return NextResponse.json(
      { ok: true, outNumber, inNumber, depositAmount },
      { status: 201 }
    );
  } catch (error) {
    return handleApiError(error, "Failed to transfer funds");
  }
}
