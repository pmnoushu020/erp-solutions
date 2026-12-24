import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { cleanOptionalString, handleApiError } from "@/lib/api-utils";
import { round2, toNumber } from "@/lib/calculations";
import { recalcAccountBalance } from "@/lib/finance";
import { requireAuthorizedUser } from "@/lib/auth";

interface RouteContext {
  params: Promise<{ id: string }>;
}

const VALID_PERMISSIONS = new Set(["EVERYONE", "SPECIFIC_USERS", "ONLY_ME"]);

export async function GET(_request: NextRequest, context: RouteContext) {
  try {
    const auth = await requireAuthorizedUser("finance", "view");
    if (auth.errorResponse) return auth.errorResponse;

    const { id } = await context.params;
    const account = await prisma.treasuryAccount.findUnique({ where: { id } });
    if (!account) {
      return NextResponse.json({ error: "Account not found." }, { status: 404 });
    }

    const [allAccounts, chartAccounts, incomes, expenses, suppliers] = await Promise.all([
      prisma.treasuryAccount.findMany({
        where: { workspaceId: account.workspaceId },
        orderBy: [{ isDefault: "desc" }, { createdAt: "asc" }],
        select: { id: true, name: true, nameAr: true, type: true, currency: true, isActive: true },
      }),
      prisma.chartAccount.findMany({
        where: { workspaceId: account.workspaceId, isActive: true, isGroup: false },
        orderBy: [{ code: "asc" }],
        select: { id: true, code: true, name: true, nameAr: true, accountType: true },
      }),
      prisma.income.findMany({
        where: { workspaceId: account.workspaceId, treasuryAccountId: id },
        orderBy: [{ incomeDate: "desc" }, { createdAt: "desc" }],
      }),
      prisma.expense.findMany({
        where: { workspaceId: account.workspaceId, treasuryAccountId: id },
        orderBy: [{ expenseDate: "desc" }, { createdAt: "desc" }],
      }),
      prisma.supplier.findMany({
        where: { workspaceId: account.workspaceId, isActive: true },
        orderBy: [{ name: "asc" }],
        select: { id: true, name: true, nameAr: true },
      }),
    ]);

    const journalLines = account.chartAccountId
      ? await prisma.journalEntryLine.findMany({
          where: {
            accountId: account.chartAccountId,
            journalEntry: { workspaceId: account.workspaceId },
          },
          include: {
            journalEntry: {
              select: {
                id: true,
                entryNumber: true,
                entryDate: true,
                currency: true,
                referenceNo: true,
                sourceType: true,
                description: true,
                status: true,
                notes: true,
              },
            },
          },
          orderBy: [{ journalEntry: { entryDate: "desc" } }, { createdAt: "desc" }],
          take: 200,
        })
      : [];

    const chartAccount = account.chartAccountId
      ? chartAccounts.find((c) => c.id === account.chartAccountId) ?? null
      : null;

    const findAccountByName = (name: string | null | undefined) => {
      if (!name) return null;
      return allAccounts.find((a) => a.name === name || a.nameAr === name) ?? null;
    };

    const transfers = [
      ...incomes
        .filter((i) => i.category === "Transfer In" || i.incomeNumber.startsWith("TRF-"))
        .map((i) => {
          const matched = findAccountByName(i.payer);
          return {
            id: i.id,
            number: i.incomeNumber,
            direction: "IN" as const,
            counterparty: i.payer || "Transfer",
            counterpartyId: matched?.id ?? null,
            date: i.incomeDate,
            createdAt: i.createdAt,
            amount: Number(i.total),
            currency: i.currency,
            status: i.status,
            paymentMethod: i.paymentMethod,
            referenceNo: i.referenceNo,
            notes: i.notes || i.description,
            attachments: Array.isArray(i.attachments) ? i.attachments : [],
          };
        }),
      ...expenses
        .filter((e) => e.category === "Transfer Out" || e.expenseNumber.startsWith("TRF-"))
        .map((e) => {
          const matched = findAccountByName(e.vendor);
          return {
            id: e.id,
            number: e.expenseNumber,
            direction: "OUT" as const,
            counterparty: e.vendor || "Transfer",
            counterpartyId: matched?.id ?? null,
            date: e.expenseDate,
            createdAt: e.createdAt,
            amount: Number(e.total),
            currency: e.currency,
            status: e.status,
            paymentMethod: e.paymentMethod,
            referenceNo: e.referenceNo,
            notes: e.notes || e.description,
            attachments: Array.isArray(e.attachments) ? e.attachments : [],
          };
        }),
    ].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

    return NextResponse.json({
      account,
      chartAccount,
      chartAccounts,
      otherAccounts: allAccounts.filter((a) => a.id !== id && a.isActive),
      siblingIds: allAccounts.map((a) => a.id),
      suppliers,
      incomes,
      expenses,
      transfers,
      journalLines: journalLines.map((line) => ({
        id: line.id,
        journalEntryId: line.journalEntryId,
        entryNumber: line.journalEntry.entryNumber,
        entryDate: line.journalEntry.entryDate,
        currency: line.journalEntry.currency,
        referenceNo: line.journalEntry.referenceNo,
        sourceType: line.journalEntry.sourceType,
        description: line.description || line.journalEntry.description || "",
        status: line.journalEntry.status,
        debit: Number(line.debit),
        credit: Number(line.credit),
        notes: line.journalEntry.notes,
      })),
    });
  } catch (error) {
    return handleApiError(error, "Failed to load account details");
  }
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  try {
    const auth = await requireAuthorizedUser("finance", "edit");
    if (auth.errorResponse) return auth.errorResponse;

    const { id } = await context.params;
    const body = await request.json();
    const existing = await prisma.treasuryAccount.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "Account not found." }, { status: 404 });
    }

    const makeDefault = typeof body.isDefault === "boolean" ? body.isDefault : existing.isDefault;
    const viewPermission = VALID_PERMISSIONS.has(body.viewPermission)
      ? body.viewPermission
      : existing.viewPermission;
    const depositPermission = VALID_PERMISSIONS.has(body.depositPermission)
      ? body.depositPermission
      : existing.depositPermission;
    const withdrawPermission = VALID_PERMISSIONS.has(body.withdrawPermission)
      ? body.withdrawPermission
      : existing.withdrawPermission;

    await prisma.$transaction(async (tx) => {
      if (makeDefault && !existing.isDefault) {
        await tx.treasuryAccount.updateMany({
          where: { workspaceId: existing.workspaceId, isDefault: true },
          data: { isDefault: false },
        });
      }
      await tx.treasuryAccount.update({
        where: { id },
        data: {
          accountCode: cleanOptionalString(body.accountCode) ?? existing.accountCode,
          type:
            body.type === "BANK_ACCOUNT" || body.type === "TREASURY"
              ? body.type
              : existing.type,
          name: cleanOptionalString(body.name) ?? existing.name,
          nameAr: body.nameAr !== undefined ? cleanOptionalString(body.nameAr) : existing.nameAr,
          bankName: body.bankName !== undefined ? cleanOptionalString(body.bankName) : existing.bankName,
          accountNumber:
            body.accountNumber !== undefined ? cleanOptionalString(body.accountNumber) : existing.accountNumber,
          iban: body.iban !== undefined ? cleanOptionalString(body.iban) : existing.iban,
          swiftCode: body.swiftCode !== undefined ? cleanOptionalString(body.swiftCode) : existing.swiftCode,
          currency: cleanOptionalString(body.currency) ?? existing.currency,
          openingBalance:
            body.openingBalance !== undefined
              ? round2(toNumber(body.openingBalance, 0))
              : existing.openingBalance,
          isDefault: makeDefault,
          isActive: typeof body.isActive === "boolean" ? body.isActive : existing.isActive,
          allowOverdraft:
            typeof body.allowOverdraft === "boolean"
              ? body.allowOverdraft
              : existing.allowOverdraft,
          viewPermission,
          depositPermission,
          withdrawPermission,
          viewUsers:
            viewPermission === "SPECIFIC_USERS"
              ? Array.isArray(body.viewUsers)
                ? body.viewUsers.filter((u: unknown): u is string => typeof u === "string" && u.trim() !== "")
                : existing.viewUsers
              : [],
          chartAccountId:
            body.chartAccountId !== undefined
              ? cleanOptionalString(body.chartAccountId)
              : existing.chartAccountId,
          notes: body.notes !== undefined ? cleanOptionalString(body.notes) : existing.notes,
        },
      });
    });

    await recalcAccountBalance(id);
    const updated = await prisma.treasuryAccount.findUnique({ where: { id } });
    return NextResponse.json({ account: updated });
  } catch (error) {
    return handleApiError(error, "Failed to update account");
  }
}

export async function DELETE(_request: NextRequest, context: RouteContext) {
  try {
    const auth = await requireAuthorizedUser("finance", "delete");
    if (auth.errorResponse) return auth.errorResponse;

    const { id } = await context.params;
    const existing = await prisma.treasuryAccount.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "Account not found." }, { status: 404 });
    }
    if (existing.isDefault) {
      return NextResponse.json(
        { error: "Cannot delete the default treasury account." },
        { status: 400 }
      );
    }
    await prisma.treasuryAccount.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error, "Failed to delete account");
  }
}
