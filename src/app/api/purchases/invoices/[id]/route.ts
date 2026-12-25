import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { cleanOptionalString, handleApiError } from "@/lib/api-utils";
import { round2, toNumber } from "@/lib/calculations";
import { requireAuthorizedUser } from "@/lib/auth";
import {
  deletePurchaseInvoiceJournal,
  syncPurchaseInvoiceJournal,
} from "@/lib/purchase-journal";
import { findBlockingClosedPeriod } from "@/lib/accounting";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  try {
    const auth = await requireAuthorizedUser("purchases", "edit");
    if (auth.errorResponse) return auth.errorResponse;

    const { id } = await context.params;
    const body = await request.json();
    const existing = await prisma.purchaseInvoice.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json(
        { error: "Purchase invoice not found." },
        { status: 404 }
      );
    }

    const nextStatus = cleanOptionalString(body.status) ?? existing.status;
    const nextIssueDate = body.issueDate
      ? new Date(String(body.issueDate))
      : existing.issueDate;

    if (nextStatus !== "DRAFT" && nextStatus !== "CANCELLED") {
      const ws = await prisma.workspace.findUnique({
        where: { id: existing.workspaceId },
        select: { accountingSettings: true },
      });
      const closedPeriod = findBlockingClosedPeriod(
        ws?.accountingSettings,
        nextIssueDate
      );
      if (closedPeriod) {
        return NextResponse.json(
          {
            error: `Issue date falls inside locked period "${closedPeriod.name}" (${closedPeriod.startDate} to ${closedPeriod.endDate}).`,
          },
          { status: 400 }
        );
      }
    }

    const hasItems = Array.isArray(body.items);
    let subtotal = Number(existing.subtotal);
    let taxAmount = Number(existing.taxAmount);
    const defaultTaxRate =
      body.taxRate !== undefined
        ? round2(Math.max(0, Math.min(100, toNumber(body.taxRate, 15))))
        : Number(existing.taxRate);
    const discountType =
      body.discountType === "PERCENT" || body.discountType === "FIXED"
        ? body.discountType
        : existing.discountType;
    const discountValue =
      body.discountValue !== undefined
        ? round2(Math.max(0, toNumber(body.discountValue, 0)))
        : body.discountAmount !== undefined
          ? round2(Math.max(0, toNumber(body.discountAmount, 0)))
          : Number(existing.discountValue);
    const shippingFee =
      body.shippingFee !== undefined
        ? round2(Math.max(0, toNumber(body.shippingFee, 0)))
        : Number(existing.shippingFee);
    const adjustmentLabel =
      body.adjustmentLabel !== undefined
        ? cleanOptionalString(body.adjustmentLabel)
        : existing.adjustmentLabel;
    const adjustmentAmount =
      body.adjustmentAmount !== undefined
        ? round2(toNumber(body.adjustmentAmount, 0))
        : Number(existing.adjustmentAmount);
    const depositAmount =
      body.depositAmount !== undefined
        ? round2(Math.max(0, toNumber(body.depositAmount, 0)))
        : Number(existing.depositAmount);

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

    const discountAmount =
      discountType === "PERCENT"
        ? round2((subtotal * Math.min(100, discountValue)) / 100)
        : round2(Math.min(subtotal, discountValue));

    const total = round2(
      Math.max(0, subtotal - discountAmount + taxAmount + shippingFee + adjustmentAmount)
    );

    const invoice = await prisma.purchaseInvoice.update({
      where: { id },
      data: {
        invoiceNumber:
          cleanOptionalString(body.invoiceNumber) ?? existing.invoiceNumber,
        supplierId: cleanOptionalString(body.supplierId) ?? existing.supplierId,
        warehouse:
          body.warehouse !== undefined
            ? cleanOptionalString(body.warehouse)
            : existing.warehouse,
        status: cleanOptionalString(body.status) ?? existing.status,
        issueDate: body.issueDate
          ? new Date(String(body.issueDate))
          : existing.issueDate,
        paymentTerms:
          body.paymentTerms !== undefined
            ? Math.max(0, Math.round(toNumber(body.paymentTerms, 30)))
            : existing.paymentTerms,
        dueDate: body.dueDate
          ? new Date(String(body.dueDate))
          : existing.dueDate,
        taxRate: defaultTaxRate,
        subtotal,
        discountType,
        discountValue,
        discountAmount,
        taxAmount,
        shippingFee,
        adjustmentLabel,
        adjustmentAmount,
        depositAmount,
        total,
        referenceNo:
          body.referenceNo !== undefined
            ? cleanOptionalString(body.referenceNo)
            : existing.referenceNo,
        notes:
          body.notes !== undefined
            ? cleanOptionalString(body.notes)
            : existing.notes,
        terms:
          body.terms !== undefined
            ? cleanOptionalString(body.terms)
            : existing.terms,
        attachments:
          body.attachments !== undefined
            ? Array.isArray(body.attachments)
              ? body.attachments
              : null
            : existing.attachments ?? undefined,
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
        supplier: { select: { id: true, name: true, nameAr: true, supplierCode: true } },
        items: true,
      },
    });

    const journalEntry = await syncPurchaseInvoiceJournal(
      existing.workspaceId,
      invoice.id
    );

    return NextResponse.json({ invoice: { ...invoice, journalEntry } });
  } catch (error) {
    return handleApiError(error, "Failed to update purchase invoice");
  }
}

export async function DELETE(_request: NextRequest, context: RouteContext) {
  try {
    const auth = await requireAuthorizedUser("purchases", "delete");
    if (auth.errorResponse) return auth.errorResponse;

    const { id } = await context.params;
    const existing = await prisma.purchaseInvoice.findUnique({
      where: { id },
      select: { id: true, workspaceId: true },
    });
    if (existing) {
      await deletePurchaseInvoiceJournal(existing.workspaceId, id);
      await prisma.purchaseInvoice.delete({ where: { id } });
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error, "Failed to delete purchase invoice");
  }
}
