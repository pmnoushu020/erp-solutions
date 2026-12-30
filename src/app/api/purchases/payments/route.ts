import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { cleanOptionalString, handleApiError } from "@/lib/api-utils";
import { round2, toNumber } from "@/lib/calculations";
import { getOrCreateDefaultWorkspace } from "@/lib/workspace";
import { requireAuthorizedUser } from "@/lib/auth";
import {
  createWithAutoCodeRetry,
  pickNextSequentialCode,
} from "@/lib/code-generator";
import {
  getPurchaseJournalSummaryMaps,
  syncPurchaseInvoiceJournal,
  syncSupplierPaymentJournal,
} from "@/lib/purchase-journal";
import { recalcAccountBalance } from "@/lib/finance";
import { findBlockingClosedPeriod } from "@/lib/accounting";

async function generateNextPaymentNumber(workspaceId: string): Promise<string> {
  const existing = await prisma.supplierPayment.findMany({
    where: { workspaceId, paymentNumber: { startsWith: "SP-" } },
    select: { paymentNumber: true },
  });
  return pickNextSequentialCode(
    existing.map((p) => p.paymentNumber),
    "SP-",
    4
  );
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
  let nextStatus = inv.status;
  if (paid >= total && total > 0) nextStatus = "PAID";
  else if (paid > 0) nextStatus = "PARTIAL";
  await prisma.purchaseInvoice.update({
    where: { id: purchaseInvoiceId },
    data: { paidAmount: paid, status: nextStatus },
  });
  await syncPurchaseInvoiceJournal(inv.workspaceId, purchaseInvoiceId);
}

export async function GET() {
  try {
    const auth = await requireAuthorizedUser("purchases", "view");
    if (auth.errorResponse) return auth.errorResponse;

    const workspace = await getOrCreateDefaultWorkspace();
    const [journalMaps, payments, ledgerPayments, suppliers, invoices, treasuryAccounts] = await Promise.all([
      getPurchaseJournalSummaryMaps(workspace.id),
      prisma.supplierPayment.findMany({
        where: { workspaceId: workspace.id },
        orderBy: [{ createdAt: "desc" }],
        include: {
          supplier: {
            select: {
              id: true,
              name: true,
              nameAr: true,
              supplierCode: true,
              phone: true,
              vatNumber: true,
              address: true,
              city: true,
            },
          },
          purchaseInvoice: { select: { id: true, invoiceNumber: true, total: true } },
        },
      }),
      prisma.journalEntry.findMany({
        where: { workspaceId: workspace.id, sourceType: "PAYMENT" },
        orderBy: [{ entryDate: "desc" }, { createdAt: "desc" }],
        include: {
          lines: {
            include: {
              account: { select: { id: true, code: true, name: true, nameAr: true } },
            },
          },
        },
      }),
      prisma.supplier.findMany({
        where: { workspaceId: workspace.id, isActive: true },
        orderBy: [{ name: "asc" }],
        select: { id: true, name: true, nameAr: true },
      }),
      prisma.purchaseInvoice.findMany({
        where: { workspaceId: workspace.id },
        orderBy: [{ createdAt: "desc" }],
        select: { id: true, invoiceNumber: true, supplierId: true, total: true, paidAmount: true },
      }),
      prisma.treasuryAccount.findMany({
        where: { workspaceId: workspace.id, isActive: true },
        orderBy: [{ isDefault: "desc" }, { name: "asc" }],
        select: {
          id: true,
          accountCode: true,
          name: true,
          nameAr: true,
          type: true,
          bankName: true,
          accountNumber: true,
          isDefault: true,
          isActive: true,
          chartAccountId: true,
          currentBalance: true,
        },
      }),
    ]);

    return NextResponse.json({
      payments: payments.map((p) => ({
        ...p,
        treasuryAccountId: journalMaps.paymentTreasuries[p.id] ?? null,
        journalEntry: journalMaps.paymentJournals[p.id] ?? null,
      })),
      ledgerPayments,
      suppliers,
      invoices,
      treasuryAccounts,
    });
  } catch (error) {
    return handleApiError(error, "Failed to load supplier payments");
  }
}

export async function POST(request: NextRequest) {
  try {
    const auth = await requireAuthorizedUser("purchases", "create");
    if (auth.errorResponse) return auth.errorResponse;

    const workspace = await getOrCreateDefaultWorkspace();
    const body = await request.json();
    const supplierId = cleanOptionalString(body.supplierId);
    if (!supplierId) {
      return NextResponse.json({ error: "Supplier is required." }, { status: 400 });
    }

    const manualPaymentNumber = cleanOptionalString(body.paymentNumber);
    const purchaseInvoiceId = cleanOptionalString(body.purchaseInvoiceId);
    const treasuryAccountId = cleanOptionalString(body.treasuryAccountId);
    const paidFromAccountId = cleanOptionalString(body.paidFromAccountId);
    const status = cleanOptionalString(body.status) ?? "COMPLETED";
    const paymentDateRaw = body.paymentDate ? new Date(String(body.paymentDate)) : new Date();
    const safePaymentDate = Number.isNaN(paymentDateRaw.getTime()) ? new Date() : paymentDateRaw;

    if (status === "COMPLETED") {
      const closedPeriod = findBlockingClosedPeriod(
        workspace.accountingSettings,
        safePaymentDate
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

    const payment = await createWithAutoCodeRetry(
      manualPaymentNumber,
      () => generateNextPaymentNumber(workspace.id),
      (paymentNumber) =>
        prisma.supplierPayment.create({
          data: {
            workspaceId: workspace.id,
            paymentNumber,
            supplierId,
            purchaseInvoiceId,
            status,
            paymentMethod: cleanOptionalString(body.paymentMethod) ?? "BANK_TRANSFER",
            paymentDate: safePaymentDate,
            currency: cleanOptionalString(body.currency) ?? workspace.defaultCurrency,
            amount: round2(Math.max(0, toNumber(body.amount, 0))),
            referenceNo: cleanOptionalString(body.referenceNo),
            notes: cleanOptionalString(body.notes),
          },
          include: {
            supplier: { select: { id: true, name: true, nameAr: true } },
            purchaseInvoice: { select: { id: true, invoiceNumber: true, total: true } },
          },
        })
    );

    if (purchaseInvoiceId) {
      await recalcInvoicePaidAmount(purchaseInvoiceId);
    }

    const { journal, treasuryAccountId: resolvedTreasuryId } =
      await syncSupplierPaymentJournal(
        workspace.id,
        payment.id,
        treasuryAccountId,
        paidFromAccountId
      );

    if (resolvedTreasuryId) {
      await recalcAccountBalance(resolvedTreasuryId);
    }

    return NextResponse.json(
      {
        payment: {
          ...payment,
          treasuryAccountId: resolvedTreasuryId,
          journalEntry: journal,
        },
      },
      { status: 201 }
    );
  } catch (error) {
    return handleApiError(error, "Failed to create supplier payment");
  }
}
