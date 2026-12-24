import { NextRequest, NextResponse } from "next/server";
import { EstimateStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { handleApiError } from "@/lib/api-utils";
import { getOrCreateDefaultWorkspace } from "@/lib/workspace";
import { requireAuthorizedUser } from "@/lib/auth";

interface RouteContext {
  params: Promise<{ id: string }>;
}

const VALID_STATUSES: EstimateStatus[] = [
  "DRAFT",
  "SENT",
  "ACCEPTED",
  "REJECTED",
  "EXPIRED",
  "CONVERTED",
];

export async function GET(_request: NextRequest, context: RouteContext) {
  try {
    const auth = await requireAuthorizedUser("sales", "view");
    if (auth.errorResponse) return auth.errorResponse;

    const { id } = await context.params;
    const estimate = await prisma.estimate.findUnique({
      where: { id },
      include: {
        client: true,
        items: { orderBy: { sortOrder: "asc" } },
      },
    });

    if (!estimate) {
      return NextResponse.json(
        { error: "Estimate not found." },
        { status: 404 }
      );
    }

    return NextResponse.json({ estimate });
  } catch (error) {
    return handleApiError(error, "Failed to fetch estimate");
  }
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  try {
    const auth = await requireAuthorizedUser("sales", "edit");
    if (auth.errorResponse) return auth.errorResponse;

    const { id } = await context.params;
    const body = await request.json();

    const existing = await prisma.estimate.findUnique({
      where: { id },
      include: {
        items: { orderBy: { sortOrder: "asc" } },
      },
    });

    if (!existing) {
      return NextResponse.json(
        { error: "Estimate not found." },
        { status: 404 }
      );
    }

    if (body.action === "convert_to_invoice") {
      if (existing.convertedInvoiceId) {
        const existingInvoice = await prisma.invoice.findUnique({
          where: { id: existing.convertedInvoiceId },
        });
        if (existingInvoice) {
          return NextResponse.json({
            estimate: existing,
            invoice: existingInvoice,
          });
        }
      }

      const workspace = await getOrCreateDefaultWorkspace();
      const year = new Date().getFullYear();
      const cleanPrefix =
        workspace.invoicePrefix.trim().replace(/-+$/, "") || "INV";
      const prefix = `${cleanPrefix}-${year}-`;

      const result = await prisma.$transaction(async (tx) => {
        const latest = await tx.invoice.findFirst({
          where: { workspaceId: workspace.id, invoiceNumber: { startsWith: prefix } },
          orderBy: { invoiceNumber: "desc" },
          select: { invoiceNumber: true },
        });
        const suffix = latest ? latest.invoiceNumber.slice(prefix.length) : "0";
        const nextNum = Number.parseInt(suffix, 10);
        const seq = Number.isFinite(nextNum) ? nextNum + 1 : 1;
        const invoiceNumber = `${prefix}${String(seq).padStart(4, "0")}`;

        const issueDate = new Date();
        const dueDate = new Date(
          issueDate.getTime() +
            (workspace.defaultPaymentTerms || 30) * 24 * 60 * 60 * 1000
        );

        const invoice = await tx.invoice.create({
          data: {
            workspaceId: workspace.id,
            invoiceNumber,
            clientId: existing.clientId,
            status: "DRAFT",
            issueDate,
            dueDate,
            currency: existing.currency,
            taxRate: existing.taxRate,
            discountType: existing.discountType,
            discountValue: existing.discountValue,
            subtotal: existing.subtotal,
            discountAmount: existing.discountAmount,
            taxAmount: existing.taxAmount,
            total: existing.total,
            paidAmount: 0,
            notes: existing.notes,
            terms: existing.terms,
            items: {
              create: existing.items.map((item, idx) => ({
                description: item.description,
                descriptionAr: item.descriptionAr,
                quantity: item.quantity,
                unitPrice: item.unitPrice,
                discount: item.discount,
                taxRate: item.taxRate,
                taxAmount: item.taxAmount,
                lineTotal: item.lineTotal,
                sortOrder: idx,
              })),
            },
          },
        });

        const estimate = await tx.estimate.update({
          where: { id: existing.id },
          data: {
            status: "CONVERTED",
            convertedInvoiceId: invoice.id,
          },
          include: {
            client: true,
            items: { orderBy: { sortOrder: "asc" } },
          },
        });

        return { estimate, invoice };
      });

      return NextResponse.json(result);
    }

    const nextStatus = VALID_STATUSES.includes(body.status)
      ? (body.status as EstimateStatus)
      : existing.status;

    const estimate = await prisma.estimate.update({
      where: { id },
      data: { status: nextStatus },
      include: {
        client: true,
        items: { orderBy: { sortOrder: "asc" } },
      },
    });

    return NextResponse.json({ estimate });
  } catch (error) {
    return handleApiError(error, "Failed to update estimate");
  }
}

export async function DELETE(_request: NextRequest, context: RouteContext) {
  try {
    const auth = await requireAuthorizedUser("sales", "delete");
    if (auth.errorResponse) return auth.errorResponse;

    const { id } = await context.params;
    await prisma.estimate.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error, "Failed to delete estimate");
  }
}
