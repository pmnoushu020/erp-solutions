import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { cleanOptionalString, handleApiError } from "@/lib/api-utils";
import { round2, toNumber } from "@/lib/calculations";
import { getOrCreateDefaultWorkspace } from "@/lib/workspace";
import { requireAuthorizedUser } from "@/lib/auth";
import { syncAllSuppliersAndPayableAccounts } from "@/lib/supplier-ledger-sync";
import {
  createWithAutoCodeRetry,
  pickNextSequentialCode,
} from "@/lib/code-generator";

async function generateNextInvoiceNumber(workspaceId: string): Promise<string> {
  const existing = await prisma.purchaseInvoice.findMany({
    where: { workspaceId, invoiceNumber: { startsWith: "PI-" } },
    select: { invoiceNumber: true },
  });
  return pickNextSequentialCode(
    existing.map((i) => i.invoiceNumber),
    "PI-",
    4
  );
}

export async function GET() {
  try {
    const auth = await requireAuthorizedUser("purchases", "view");
    if (auth.errorResponse) return auth.errorResponse;

    const workspace = await getOrCreateDefaultWorkspace();
    const [accountCodes, invoices, suppliers, products, warehouses] = await Promise.all([
      syncAllSuppliersAndPayableAccounts(workspace.id),
      prisma.purchaseInvoice.findMany({
        where: { workspaceId: workspace.id },
        orderBy: [{ createdAt: "desc" }],
        include: {
          supplier: { select: { id: true, name: true, nameAr: true, supplierCode: true } },
          items: true,
        },
      }),
      prisma.supplier.findMany({
        where: { workspaceId: workspace.id, isActive: true },
        orderBy: [{ name: "asc" }],
        select: { id: true, name: true, nameAr: true, supplierCode: true, paymentTerms: true },
      }),
      prisma.product.findMany({
        where: { workspaceId: workspace.id, isActive: true },
        orderBy: [{ name: "asc" }],
        select: { id: true, code: true, name: true, nameAr: true, unit: true, costPrice: true, taxRate: true },
      }),
      prisma.warehouse.findMany({
        where: { workspaceId: workspace.id, isActive: true },
        orderBy: [{ isPrimary: "desc" }, { name: "asc" }],
        select: { id: true, name: true, nameAr: true },
      }),
    ]);

    return NextResponse.json({
      invoices,
      suppliers: suppliers.map((s) => ({
        ...s,
        accountCode: accountCodes[s.id] ?? null,
      })),
      products,
      warehouses,
    });
  } catch (error) {
    return handleApiError(error, "Failed to load purchase invoices");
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
      return NextResponse.json(
        { error: "Supplier is required." },
        { status: 400 }
      );
    }

    const manualInvoiceNumber = cleanOptionalString(body.invoiceNumber);
    const defaultTaxRate = round2(
      Math.max(0, Math.min(100, toNumber(body.taxRate, Number(workspace.defaultTaxRate))))
    );
    const discountType = body.discountType === "PERCENT" ? "PERCENT" : "FIXED";
    const discountValue = round2(Math.max(0, toNumber(body.discountValue ?? body.discountAmount, 0)));
    const shippingFee = round2(Math.max(0, toNumber(body.shippingFee, 0)));
    const adjustmentLabel = cleanOptionalString(body.adjustmentLabel);
    const adjustmentAmount = round2(toNumber(body.adjustmentAmount, 0));
    const depositAmount = round2(Math.max(0, toNumber(body.depositAmount, 0)));

    const rawItems = Array.isArray(body.items) ? body.items : [];
    let subtotal = 0;
    let taxAmount = 0;
    const items = rawItems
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

    const discountAmount =
      discountType === "PERCENT"
        ? round2((subtotal * Math.min(100, discountValue)) / 100)
        : round2(Math.min(subtotal, discountValue));

    const total = round2(
      Math.max(0, subtotal - discountAmount + taxAmount + shippingFee + adjustmentAmount)
    );
    const paymentTerms = Math.max(0, Math.round(toNumber(body.paymentTerms, 30)));
    const issueDate = body.issueDate ? new Date(String(body.issueDate)) : new Date();
    const dueDate = body.dueDate
      ? new Date(String(body.dueDate))
      : new Date(issueDate.getTime() + paymentTerms * 86400000);

    const invoice = await createWithAutoCodeRetry(
      manualInvoiceNumber,
      () => generateNextInvoiceNumber(workspace.id),
      (invoiceNumber) =>
        prisma.purchaseInvoice.create({
          data: {
            workspaceId: workspace.id,
            invoiceNumber,
            supplierId,
            warehouse: cleanOptionalString(body.warehouse),
            status: cleanOptionalString(body.status) ?? "DRAFT",
            issueDate: Number.isNaN(issueDate.getTime()) ? new Date() : issueDate,
            paymentTerms,
            dueDate: Number.isNaN(dueDate.getTime()) ? new Date() : dueDate,
            currency: cleanOptionalString(body.currency) ?? workspace.defaultCurrency,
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
            referenceNo: cleanOptionalString(body.referenceNo),
            notes: cleanOptionalString(body.notes),
            terms: cleanOptionalString(body.terms),
            attachments: Array.isArray(body.attachments) ? body.attachments : undefined,
            items: items.length > 0 ? { create: items } : undefined,
          },
          include: {
            supplier: { select: { id: true, name: true, nameAr: true, supplierCode: true } },
            items: true,
          },
        })
    );

    return NextResponse.json({ invoice }, { status: 201 });
  } catch (error) {
    return handleApiError(error, "Failed to create purchase invoice");
  }
}
