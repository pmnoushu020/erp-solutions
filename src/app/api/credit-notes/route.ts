import { NextRequest, NextResponse } from "next/server";
import { CreditNoteStatus, Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { cleanOptionalString, handleApiError } from "@/lib/api-utils";
import {
  calculateInvoiceTotals,
  DiscountType,
  InvoiceItemInput,
  toNumber,
} from "@/lib/calculations";
import { getOrCreateDefaultWorkspace } from "@/lib/workspace";
import { requireAuthorizedUser } from "@/lib/auth";
import { syncCreditNoteJournal } from "@/lib/erp-journal-sync";

const VALID_STATUSES: CreditNoteStatus[] = [
  "DRAFT",
  "ISSUED",
  "APPLIED",
  "REFUNDED",
  "CANCELLED",
];

async function generateNextCreditNoteNumber(
  workspaceId: string
): Promise<string> {
  const year = new Date().getFullYear();
  const prefix = `CN-${year}-`;
  const latest = await prisma.creditNote.findFirst({
    where: { workspaceId, creditNoteNumber: { startsWith: prefix } },
    orderBy: { creditNoteNumber: "desc" },
    select: { creditNoteNumber: true },
  });

  if (!latest) return `${prefix}0001`;
  const suffix = latest.creditNoteNumber.slice(prefix.length);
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
    const statusParam = searchParams.get("status")?.trim() ?? "";
    const clientTypeParam = searchParams.get("clientType")?.trim() ?? "";

    const where: Prisma.CreditNoteWhereInput = { workspaceId: workspace.id };

    if (VALID_STATUSES.includes(statusParam as CreditNoteStatus)) {
      where.status = statusParam as CreditNoteStatus;
    }

    if (clientTypeParam === "INDIVIDUAL" || clientTypeParam === "BUSINESS") {
      where.client = { type: clientTypeParam };
    }

    if (search) {
      where.OR = [
        { creditNoteNumber: { contains: search, mode: "insensitive" } },
        { reason: { contains: search, mode: "insensitive" } },
        { invoice: { invoiceNumber: { contains: search, mode: "insensitive" } } },
        { client: { name: { contains: search, mode: "insensitive" } } },
        { client: { nameAr: { contains: search, mode: "insensitive" } } },
        { client: { clientCode: { contains: search, mode: "insensitive" } } },
        { client: { email: { contains: search, mode: "insensitive" } } },
        { client: { phone: { contains: search, mode: "insensitive" } } },
        { client: { nationalId: { contains: search, mode: "insensitive" } } },
        { client: { vatNumber: { contains: search, mode: "insensitive" } } },
      ];
    }

    const creditNotes = await prisma.creditNote.findMany({
      where,
      orderBy: [{ issueDate: "desc" }, { createdAt: "desc" }],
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
        _count: { select: { items: true } },
      },
    });

    return NextResponse.json({ creditNotes });
  } catch (error) {
    return handleApiError(error, "Failed to fetch credit notes");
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
      const existing = await prisma.creditNote.findUnique({
        where: { clientMutationId },
        include: {
          client: true,
          invoice: { select: { id: true, invoiceNumber: true } },
          items: { orderBy: { sortOrder: "asc" } },
        },
      });
      if (existing) {
        return NextResponse.json({ creditNote: existing, deduplicated: true });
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

    const clientExists = await prisma.client.findUnique({
      where: { id: clientId },
      select: { id: true },
    });
    if (!clientExists) {
      return NextResponse.json(
        { error: "Selected client was not found." },
        { status: 404 }
      );
    }

    const invoiceId = cleanOptionalString(body.invoiceId);
    if (invoiceId) {
      const invoiceExists = await prisma.invoice.findUnique({
        where: { id: invoiceId },
        select: { id: true },
      });
      if (!invoiceExists) {
        return NextResponse.json(
          { error: "Linked invoice was not found." },
          { status: 404 }
        );
      }
    }

    const rawItems: unknown[] = Array.isArray(body.items) ? body.items : [];
    const defaultTaxRate = Math.max(
      0,
      Math.min(100, toNumber(body.taxRate, Number(workspace.defaultTaxRate)))
    );

    const parsedItems: InvoiceItemInput[] = rawItems
      .map((item) => {
        const record = item as Record<string, unknown>;
        return {
          description:
            typeof record.description === "string"
              ? record.description.trim()
              : "",
          descriptionAr: cleanOptionalString(record.descriptionAr),
          quantity: toNumber(record.quantity, 0),
          unitPrice: toNumber(record.unitPrice, 0),
          discount: toNumber(record.discount, 0),
          taxRate: toNumber(record.taxRate, defaultTaxRate),
        };
      })
      .filter((item) => item.description.length > 0 && item.quantity > 0);

    if (parsedItems.length === 0) {
      return NextResponse.json(
        {
          error:
            "Add at least one valid line item with description and quantity > 0.",
        },
        { status: 400 }
      );
    }

    const discountType: DiscountType =
      body.discountType === "PERCENT" ? "PERCENT" : "FIXED";
    const discountValue = Math.max(0, toNumber(body.discountValue, 0));
    const shippingFee = Math.max(0, toNumber(body.shippingFee, 0));
    const adjustmentLabel = cleanOptionalString(body.adjustmentLabel);
    const adjustmentAmount = toNumber(body.adjustmentAmount, 0);
    const depositAmount = Math.max(0, toNumber(body.depositAmount, 0));

    const totals = calculateInvoiceTotals(parsedItems, discountType, discountValue);
    const grandTotal = Math.max(0, totals.total + shippingFee + adjustmentAmount);

    const status: CreditNoteStatus =
      body.status === "ISSUED" ||
      body.status === "APPLIED" ||
      body.status === "REFUNDED"
        ? body.status
        : "DRAFT";

    const issueDate = body.issueDate ? new Date(body.issueDate) : new Date();

    const creditNoteNumber =
      cleanOptionalString(body.creditNoteNumber) ??
      (await generateNextCreditNoteNumber(workspace.id));

    const creditNote = await prisma.creditNote.create({
      data: {
        workspaceId: workspace.id,
        clientMutationId,
        creditNoteNumber,
        clientId,
        invoiceId,
        status,
        issueDate,
        currency:
          cleanOptionalString(body.currency) ?? workspace.defaultCurrency,
        taxRate: defaultTaxRate,
        discountType,
        discountValue,
        subtotal: totals.subtotal,
        discountAmount: totals.discountAmount,
        taxAmount: totals.taxAmount,
        shippingFee,
        adjustmentLabel,
        adjustmentAmount,
        depositAmount,
        total: grandTotal,
        reason: cleanOptionalString(body.reason),
        notes: cleanOptionalString(body.notes),
        attachments: Array.isArray(body.attachments) ? body.attachments : undefined,
        items: {
          create: totals.items.map((item, idx) => ({
            description: item.description,
            descriptionAr: item.descriptionAr ?? null,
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
      include: {
        client: true,
        invoice: { select: { id: true, invoiceNumber: true } },
        items: { orderBy: { sortOrder: "asc" } },
      },
    });

    await syncCreditNoteJournal(workspace.id, creditNote.id);

    return NextResponse.json({ creditNote }, { status: 201 });
  } catch (error) {
    return handleApiError(error, "Failed to create credit note");
  }
}
