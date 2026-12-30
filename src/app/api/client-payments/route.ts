import { NextRequest, NextResponse } from "next/server";
import { PaymentStatus, Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { cleanOptionalString, handleApiError } from "@/lib/api-utils";
import { round2, toNumber } from "@/lib/calculations";
import { getOrCreateDefaultWorkspace } from "@/lib/workspace";
import { requireAuthorizedUser } from "@/lib/auth";
import {
  syncClientPaymentJournal,
  syncSalesInvoiceJournal,
} from "@/lib/erp-journal-sync";

const VALID_STATUSES: PaymentStatus[] = [
  "PENDING",
  "COMPLETED",
  "FAILED",
  "REVERSED",
];

async function generateNextPaymentNumber(workspaceId: string): Promise<string> {
  const year = new Date().getFullYear();
  const prefix = `PAY-${year}-`;
  const latest = await prisma.clientPayment.findFirst({
    where: { workspaceId, paymentNumber: { startsWith: prefix } },
    orderBy: { paymentNumber: "desc" },
    select: { paymentNumber: true },
  });

  if (!latest) return `${prefix}0001`;
  const suffix = latest.paymentNumber.slice(prefix.length);
  const nextNum = Number.parseInt(suffix, 10);
  const seq = Number.isFinite(nextNum) ? nextNum + 1 : 1;
  return `${prefix}${String(seq).padStart(4, "0")}`;
}

export async function syncInvoicePaidTotal(
  tx: Prisma.TransactionClient,
  invoiceId: string
) {
  const invoice = await tx.invoice.findUnique({
    where: { id: invoiceId },
    select: { id: true, total: true, status: true },
  });
  if (!invoice) return;

  const agg = await tx.clientPayment.aggregate({
    where: { invoiceId, status: "COMPLETED" },
    _sum: { amount: true },
  });

  const paid = round2(Number(agg._sum.amount ?? 0));
  const invTotal = round2(Number(invoice.total));
  const cappedPaid = Math.min(invTotal, Math.max(0, paid));

  let nextStatus = invoice.status;
  if (invoice.status !== "CANCELLED") {
    if (cappedPaid >= invTotal && invTotal > 0) {
      nextStatus = "PAID";
    } else if (cappedPaid > 0) {
      nextStatus = "PARTIAL";
    } else if (invoice.status === "PAID" || invoice.status === "PARTIAL") {
      nextStatus = "SENT";
    }
  }

  await tx.invoice.update({
    where: { id: invoiceId },
    data: {
      paidAmount: cappedPaid,
      status: nextStatus,
    },
  });
}

export async function GET(request: NextRequest) {
  try {
    const auth = await requireAuthorizedUser("sales", "view");
    if (auth.errorResponse) return auth.errorResponse;

    const workspace = await getOrCreateDefaultWorkspace();
    const { searchParams } = new URL(request.url);
    const search = searchParams.get("search")?.trim() ?? "";
    const statusParam = searchParams.get("status")?.trim() ?? "";
    const clientTypeParam = searchParams.get("clientType")?.trim() ?? "";

    const where: Prisma.ClientPaymentWhereInput = { workspaceId: workspace.id };

    if (VALID_STATUSES.includes(statusParam as PaymentStatus)) {
      where.status = statusParam as PaymentStatus;
    }

    if (clientTypeParam === "INDIVIDUAL" || clientTypeParam === "BUSINESS") {
      where.client = { type: clientTypeParam };
    }

    if (search) {
      where.OR = [
        { paymentNumber: { contains: search, mode: "insensitive" } },
        { referenceNo: { contains: search, mode: "insensitive" } },
        { invoice: { invoiceNumber: { contains: search, mode: "insensitive" } } },
        { client: { name: { contains: search, mode: "insensitive" } } },
        { client: { nameAr: { contains: search, mode: "insensitive" } } },
        { client: { clientCode: { contains: search, mode: "insensitive" } } },
        { client: { email: { contains: search, mode: "insensitive" } } },
        { client: { phone: { contains: search, mode: "insensitive" } } },
      ];
    }

    const clientPayments = await prisma.clientPayment.findMany({
      where,
      orderBy: [{ paymentDate: "desc" }, { createdAt: "desc" }],
      include: {
        client: {
          select: {
            id: true,
            clientCode: true,
            type: true,
            name: true,
            nameAr: true,
            nationalId: true,
            vatNumber: true,
            email: true,
            phone: true,
          },
        },
        invoice: {
          select: {
            id: true,
            invoiceNumber: true,
          },
        },
      },
    });

    return NextResponse.json({ clientPayments });
  } catch (error) {
    return handleApiError(error, "Failed to fetch client payments");
  }
}

export async function POST(request: NextRequest) {
  try {
    const auth = await requireAuthorizedUser("sales", "create");
    if (auth.errorResponse) return auth.errorResponse;

    const workspace = await getOrCreateDefaultWorkspace();
    const body = await request.json();

    const clientMutationId = cleanOptionalString(body.clientMutationId);
    if (clientMutationId) {
      const existing = await prisma.clientPayment.findUnique({
        where: { clientMutationId },
        include: {
          client: true,
          invoice: { select: { id: true, invoiceNumber: true } },
        },
      });
      if (existing) {
        return NextResponse.json({ clientPayment: existing, deduplicated: true });
      }
    }

    const clientId =
      typeof body.clientId === "string" ? body.clientId.trim() : "";
    if (!clientId) {
      return NextResponse.json(
        { error: "Please select a client." },
        { status: 400 }
      );
    }

    const amount = round2(Math.max(0, toNumber(body.amount, 0)));
    if (amount <= 0) {
      return NextResponse.json(
        { error: "Payment amount must be greater than zero." },
        { status: 400 }
      );
    }

    const invoiceId = cleanOptionalString(body.invoiceId);
    const status: PaymentStatus = VALID_STATUSES.includes(
      body.status as PaymentStatus
    )
      ? (body.status as PaymentStatus)
      : "COMPLETED";

    const paymentDate = body.paymentDate
      ? new Date(body.paymentDate)
      : new Date();
    const paymentNumber =
      cleanOptionalString(body.paymentNumber) ??
      (await generateNextPaymentNumber(workspace.id));

    const clientPayment = await prisma.$transaction(async (tx) => {
      const created = await tx.clientPayment.create({
        data: {
          workspaceId: workspace.id,
          clientMutationId,
          paymentNumber,
          clientId,
          invoiceId,
          status,
          paymentMethod:
            cleanOptionalString(body.paymentMethod) ?? "BANK_TRANSFER",
          paymentDate,
          currency:
            cleanOptionalString(body.currency) ?? workspace.defaultCurrency,
          amount,
          referenceNo: cleanOptionalString(body.referenceNo),
          notes: cleanOptionalString(body.notes),
        },
        include: {
          client: true,
          invoice: { select: { id: true, invoiceNumber: true } },
        },
      });

      if (invoiceId) {
        await syncInvoicePaidTotal(tx, invoiceId);
      }

      return created;
    });

    const depositAccountId = cleanOptionalString(body.depositAccountId);
    await syncClientPaymentJournal(workspace.id, clientPayment.id, depositAccountId);
    if (invoiceId) {
      await syncSalesInvoiceJournal(workspace.id, invoiceId);
    }

    return NextResponse.json({ clientPayment }, { status: 201 });
  } catch (error) {
    return handleApiError(error, "Failed to record client payment");
  }
}
