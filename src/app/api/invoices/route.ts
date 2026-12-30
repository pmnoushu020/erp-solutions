import { NextRequest, NextResponse } from "next/server";
import { InvoiceStatus, Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { cleanOptionalString, handleApiError } from "@/lib/api-utils";
import {
  calculateInvoiceTotals,
  DiscountType,
  InvoiceItemInput,
  toNumber,
} from "@/lib/calculations";
import { getOrCreateDefaultWorkspace } from "@/lib/workspace";
import { sanitizeCustomFieldValues } from "@/lib/custom-fields";
import { requireAuthorizedUser } from "@/lib/auth";
import { syncSalesInvoiceJournal } from "@/lib/erp-journal-sync";

const VALID_STATUSES: InvoiceStatus[] = [
  "DRAFT",
  "SENT",
  "PAID",
  "PARTIAL",
  "OVERDUE",
  "CANCELLED",
];

async function generateNextInvoiceNumber(
  workspaceId: string,
  invoicePrefix = "INV"
): Promise<string> {
  const year = new Date().getFullYear();
  const cleanPrefix = invoicePrefix.trim().replace(/-+$/, "") || "INV";
  const prefix = `${cleanPrefix}-${year}-`;
  const latest = await prisma.invoice.findFirst({
    where: { workspaceId, invoiceNumber: { startsWith: prefix } },
    orderBy: { invoiceNumber: "desc" },
    select: { invoiceNumber: true },
  });

  if (!latest) return `${prefix}0001`;
  const suffix = latest.invoiceNumber.slice(prefix.length);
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

    const where: Prisma.InvoiceWhereInput = { workspaceId: workspace.id };

    if (VALID_STATUSES.includes(statusParam as InvoiceStatus)) {
      where.status = statusParam as InvoiceStatus;
    }

    if (clientTypeParam === "INDIVIDUAL" || clientTypeParam === "BUSINESS") {
      where.client = { type: clientTypeParam };
    }

    if (search) {
      where.OR = [
        { invoiceNumber: { contains: search, mode: "insensitive" } },
        { client: { name: { contains: search, mode: "insensitive" } } },
        { client: { nameAr: { contains: search, mode: "insensitive" } } },
        { client: { clientCode: { contains: search, mode: "insensitive" } } },
      ];
    }

    const invoices = await prisma.invoice.findMany({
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
          },
        },
        _count: { select: { items: true } },
      },
    });

    return NextResponse.json({ invoices });
  } catch (error) {
    return handleApiError(error, "Failed to fetch invoices");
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
      const existing = await prisma.invoice.findUnique({
        where: { clientMutationId },
        include: {
          client: true,
          items: { orderBy: { sortOrder: "asc" } },
        },
      });
      if (existing) {
        return NextResponse.json({ invoice: existing, deduplicated: true });
      }
    }

    const clientId = typeof body.clientId === "string" ? body.clientId.trim() : "";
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
          itemNote: cleanOptionalString(record.itemNote),
          quantity: toNumber(record.quantity, 0),
          unitPrice: toNumber(record.unitPrice, 0),
          costPrice: toNumber(record.costPrice, 0),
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

    const totals = calculateInvoiceTotals(parsedItems, discountType, discountValue);

    const status: InvoiceStatus =
      body.status === "SENT" || body.status === "PAID"
        ? body.status
        : "DRAFT";

    const paidAmount = status === "PAID" ? totals.total : 0;

    const issueDate = body.issueDate ? new Date(body.issueDate) : new Date();
    const dueDate = body.dueDate
      ? new Date(body.dueDate)
      : new Date(issueDate.getTime() + 30 * 24 * 60 * 60 * 1000);

    const invoiceNumber =
      cleanOptionalString(body.invoiceNumber) ??
      (await generateNextInvoiceNumber(
        workspace.id,
        workspace.invoicePrefix
      ));

    const sanitizedCustomFields = sanitizeCustomFieldValues(body.customFields);

    const invoice = await prisma.invoice.create({
      data: {
        workspaceId: workspace.id,
        clientMutationId,
        invoiceNumber,
        clientId,
        status,
        issueDate,
        dueDate,
        currency:
          cleanOptionalString(body.currency) ?? workspace.defaultCurrency,
        taxRate: defaultTaxRate,
        discountType,
        discountValue,
        subtotal: totals.subtotal,
        discountAmount: totals.discountAmount,
        taxAmount: totals.taxAmount,
        total: totals.total,
        paidAmount,
        notes: cleanOptionalString(body.notes),
        terms: cleanOptionalString(body.terms),
        customFields: sanitizedCustomFields
          ? (sanitizedCustomFields as Prisma.InputJsonValue)
          : Prisma.JsonNull,
        items: {
          create: totals.items.map((item, idx) => ({
            description: item.description,
            descriptionAr: item.descriptionAr ?? null,
            itemNote: item.itemNote ?? null,
            quantity: item.quantity,
            unitPrice: item.unitPrice,
            costPrice: item.costPrice,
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
        items: { orderBy: { sortOrder: "asc" } },
      },
    });

    await syncSalesInvoiceJournal(workspace.id, invoice.id);

    return NextResponse.json({ invoice }, { status: 201 });
  } catch (error) {
    return handleApiError(error, "Failed to create invoice");
  }
}
