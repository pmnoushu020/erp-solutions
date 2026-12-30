import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { cleanOptionalString, handleApiError } from "@/lib/api-utils";
import { round2, toNumber } from "@/lib/calculations";
import { getOrCreateDefaultWorkspace } from "@/lib/workspace";
import { requireAuthorizedUser } from "@/lib/auth";
import { syncDebitNoteJournal } from "@/lib/erp-journal-sync";

async function generateNextDebitNoteNumber(workspaceId: string): Promise<string> {
  const latest = await prisma.debitNote.findFirst({
    where: { workspaceId, debitNoteNumber: { startsWith: "DN-" } },
    orderBy: { debitNoteNumber: "desc" },
    select: { debitNoteNumber: true },
  });
  if (!latest) return "DN-0001";
  const m = latest.debitNoteNumber.match(/DN-(\d+)/);
  const next = m ? Number.parseInt(m[1], 10) + 1 : 1;
  return `DN-${String(next).padStart(4, "0")}`;
}

export async function GET() {
  try {
    const auth = await requireAuthorizedUser("purchases", "view");
    if (auth.errorResponse) return auth.errorResponse;

    const workspace = await getOrCreateDefaultWorkspace();
    const [debitNotes, suppliers, invoices, products] = await Promise.all([
      prisma.debitNote.findMany({
        where: { workspaceId: workspace.id },
        orderBy: [{ createdAt: "desc" }],
        include: {
          supplier: { select: { id: true, name: true, nameAr: true } },
          purchaseInvoice: { select: { id: true, invoiceNumber: true } },
          items: true,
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
        select: { id: true, invoiceNumber: true, supplierId: true },
      }),
      prisma.product.findMany({
        where: { workspaceId: workspace.id, isActive: true },
        orderBy: [{ name: "asc" }],
        select: { id: true, code: true, name: true, nameAr: true, unit: true, costPrice: true, taxRate: true },
      }),
    ]);

    return NextResponse.json({ debitNotes, suppliers, invoices, products });
  } catch (error) {
    return handleApiError(error, "Failed to load debit notes");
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

    const debitNoteNumber =
      cleanOptionalString(body.debitNoteNumber) ??
      (await generateNextDebitNoteNumber(workspace.id));
    const defaultTaxRate = round2(
      Math.max(0, Math.min(100, toNumber(body.taxRate, Number(workspace.defaultTaxRate))))
    );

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

    const total = round2(subtotal + taxAmount);
    const issueDate = body.issueDate ? new Date(String(body.issueDate)) : new Date();

    const debitNote = await prisma.debitNote.create({
      data: {
        workspaceId: workspace.id,
        debitNoteNumber,
        supplierId,
        purchaseInvoiceId: cleanOptionalString(body.purchaseInvoiceId),
        status: cleanOptionalString(body.status) ?? "DRAFT",
        issueDate: Number.isNaN(issueDate.getTime()) ? new Date() : issueDate,
        currency: cleanOptionalString(body.currency) ?? workspace.defaultCurrency,
        taxRate: defaultTaxRate,
        subtotal,
        taxAmount,
        total,
        reason: cleanOptionalString(body.reason),
        notes: cleanOptionalString(body.notes),
        items: items.length > 0 ? { create: items } : undefined,
      },
      include: {
        supplier: { select: { id: true, name: true, nameAr: true } },
        purchaseInvoice: { select: { id: true, invoiceNumber: true } },
        items: true,
      },
    });

    await syncDebitNoteJournal(workspace.id, debitNote.id);

    return NextResponse.json({ debitNote }, { status: 201 });
  } catch (error) {
    return handleApiError(error, "Failed to create debit note");
  }
}
