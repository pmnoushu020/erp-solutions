import { NextRequest, NextResponse } from "next/server";
import { Prisma, RefundPaymentStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { cleanOptionalString, handleApiError } from "@/lib/api-utils";
import { round2, toNumber } from "@/lib/calculations";
import { getOrCreateDefaultWorkspace } from "@/lib/workspace";
import { requireAuthorizedUser } from "@/lib/auth";
import { syncRefundReceiptJournal } from "@/lib/erp-journal-sync";

const VALID_STATUSES: RefundPaymentStatus[] = [
  "PENDING",
  "COMPLETED",
  "FAILED",
  "CANCELLED",
];

async function generateNextRefundNumber(workspaceId: string): Promise<string> {
  const year = new Date().getFullYear();
  const prefix = `REF-${year}-`;
  const latest = await prisma.refundReceipt.findFirst({
    where: { workspaceId, refundNumber: { startsWith: prefix } },
    orderBy: { refundNumber: "desc" },
    select: { refundNumber: true },
  });

  if (!latest) return `${prefix}0001`;
  const suffix = latest.refundNumber.slice(prefix.length);
  const nextNum = Number.parseInt(suffix, 10);
  const seq = Number.isFinite(nextNum) ? nextNum + 1 : 1;
  return `${prefix}${String(seq).padStart(4, "0")}`;
}

export async function GET(request: NextRequest) {
  try {
    const auth = await requireAuthorizedUser("sales", "view");
    if (auth.errorResponse) return auth.errorResponse;

    const workspace = await getOrCreateDefaultWorkspace();
    const { searchParams } = new URL(request.url);
    const search = searchParams.get("search")?.trim() ?? "";
    const paymentStatusParam = searchParams.get("paymentStatus")?.trim() ?? "";
    const clientTypeParam = searchParams.get("clientType")?.trim() ?? "";

    const where: Prisma.RefundReceiptWhereInput = { workspaceId: workspace.id };

    if (VALID_STATUSES.includes(paymentStatusParam as RefundPaymentStatus)) {
      where.paymentStatus = paymentStatusParam as RefundPaymentStatus;
    }

    if (clientTypeParam === "INDIVIDUAL" || clientTypeParam === "BUSINESS") {
      where.client = { type: clientTypeParam };
    }

    if (search) {
      where.OR = [
        { refundNumber: { contains: search, mode: "insensitive" } },
        { referenceNo: { contains: search, mode: "insensitive" } },
        { reason: { contains: search, mode: "insensitive" } },
        { invoice: { invoiceNumber: { contains: search, mode: "insensitive" } } },
        { client: { name: { contains: search, mode: "insensitive" } } },
        { client: { nameAr: { contains: search, mode: "insensitive" } } },
        { client: { clientCode: { contains: search, mode: "insensitive" } } },
        { client: { email: { contains: search, mode: "insensitive" } } },
        { client: { phone: { contains: search, mode: "insensitive" } } },
      ];
    }

    const refundReceipts = await prisma.refundReceipt.findMany({
      where,
      orderBy: [{ refundDate: "desc" }, { createdAt: "desc" }],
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

    return NextResponse.json({ refundReceipts });
  } catch (error) {
    return handleApiError(error, "Failed to fetch refund receipts");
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
      const existing = await prisma.refundReceipt.findUnique({
        where: { clientMutationId },
        include: {
          client: true,
          invoice: { select: { id: true, invoiceNumber: true } },
        },
      });
      if (existing) {
        return NextResponse.json({ refundReceipt: existing, deduplicated: true });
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
        { error: "Refund amount must be greater than zero." },
        { status: 400 }
      );
    }

    const invoiceId = cleanOptionalString(body.invoiceId);
    const paymentStatus: RefundPaymentStatus = VALID_STATUSES.includes(
      body.paymentStatus as RefundPaymentStatus
    )
      ? (body.paymentStatus as RefundPaymentStatus)
      : "COMPLETED";

    const refundDate = body.refundDate ? new Date(body.refundDate) : new Date();
    const refundNumber =
      cleanOptionalString(body.refundNumber) ??
      (await generateNextRefundNumber(workspace.id));

    const refundReceipt = await prisma.refundReceipt.create({
      data: {
        workspaceId: workspace.id,
        clientMutationId,
        refundNumber,
        clientId,
        invoiceId,
        paymentStatus,
        paymentMethod:
          cleanOptionalString(body.paymentMethod) ?? "BANK_TRANSFER",
        refundDate,
        currency:
          cleanOptionalString(body.currency) ?? workspace.defaultCurrency,
        amount,
        referenceNo: cleanOptionalString(body.referenceNo),
        reason: cleanOptionalString(body.reason),
        notes: cleanOptionalString(body.notes),
      },
      include: {
        client: true,
        invoice: { select: { id: true, invoiceNumber: true } },
      },
    });

    await syncRefundReceiptJournal(workspace.id, refundReceipt.id);

    return NextResponse.json({ refundReceipt }, { status: 201 });
  } catch (error) {
    return handleApiError(error, "Failed to create refund receipt");
  }
}
