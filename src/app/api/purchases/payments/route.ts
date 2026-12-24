import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { cleanOptionalString, handleApiError } from "@/lib/api-utils";
import { round2, toNumber } from "@/lib/calculations";
import { getOrCreateDefaultWorkspace } from "@/lib/workspace";
import { requireAuthorizedUser } from "@/lib/auth";

async function generateNextPaymentNumber(workspaceId: string): Promise<string> {
  const latest = await prisma.supplierPayment.findFirst({
    where: { workspaceId, paymentNumber: { startsWith: "SP-" } },
    orderBy: { paymentNumber: "desc" },
    select: { paymentNumber: true },
  });
  if (!latest) return "SP-0001";
  const m = latest.paymentNumber.match(/SP-(\d+)/);
  const next = m ? Number.parseInt(m[1], 10) + 1 : 1;
  return `SP-${String(next).padStart(4, "0")}`;
}

async function recalcInvoicePaidAmount(purchaseInvoiceId: string) {
  const agg = await prisma.supplierPayment.aggregate({
    where: { purchaseInvoiceId, status: "COMPLETED" },
    _sum: { amount: true },
  });
  const paid = round2(Number(agg._sum.amount ?? 0));
  const inv = await prisma.purchaseInvoice.findUnique({
    where: { id: purchaseInvoiceId },
    select: { total: true, status: true },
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
}

export async function GET() {
  try {
    const auth = await requireAuthorizedUser("purchases", "view");
    if (auth.errorResponse) return auth.errorResponse;

    const workspace = await getOrCreateDefaultWorkspace();
    const [payments, suppliers, invoices] = await Promise.all([
      prisma.supplierPayment.findMany({
        where: { workspaceId: workspace.id },
        orderBy: [{ createdAt: "desc" }],
        include: {
          supplier: { select: { id: true, name: true, nameAr: true } },
          purchaseInvoice: { select: { id: true, invoiceNumber: true, total: true } },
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
    ]);

    return NextResponse.json({ payments, suppliers, invoices });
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

    const paymentNumber =
      cleanOptionalString(body.paymentNumber) ??
      (await generateNextPaymentNumber(workspace.id));
    const purchaseInvoiceId = cleanOptionalString(body.purchaseInvoiceId);
    const paymentDate = body.paymentDate ? new Date(String(body.paymentDate)) : new Date();

    const payment = await prisma.supplierPayment.create({
      data: {
        workspaceId: workspace.id,
        paymentNumber,
        supplierId,
        purchaseInvoiceId,
        status: cleanOptionalString(body.status) ?? "COMPLETED",
        paymentMethod: cleanOptionalString(body.paymentMethod) ?? "BANK_TRANSFER",
        paymentDate: Number.isNaN(paymentDate.getTime()) ? new Date() : paymentDate,
        currency: cleanOptionalString(body.currency) ?? workspace.defaultCurrency,
        amount: round2(Math.max(0, toNumber(body.amount, 0))),
        referenceNo: cleanOptionalString(body.referenceNo),
        notes: cleanOptionalString(body.notes),
      },
      include: {
        supplier: { select: { id: true, name: true, nameAr: true } },
        purchaseInvoice: { select: { id: true, invoiceNumber: true, total: true } },
      },
    });

    if (purchaseInvoiceId) {
      await recalcInvoicePaidAmount(purchaseInvoiceId);
    }

    return NextResponse.json({ payment }, { status: 201 });
  } catch (error) {
    return handleApiError(error, "Failed to create supplier payment");
  }
}
