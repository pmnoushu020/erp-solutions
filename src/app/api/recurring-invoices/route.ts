import { NextRequest, NextResponse } from "next/server";
import {
  Prisma,
  RecurringFrequency,
  RecurringStatus,
} from "@prisma/client";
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

const VALID_STATUSES: RecurringStatus[] = [
  "ACTIVE",
  "PAUSED",
  "COMPLETED",
  "CANCELLED",
];

const VALID_FREQUENCIES: RecurringFrequency[] = [
  "WEEKLY",
  "MONTHLY",
  "QUARTERLY",
  "YEARLY",
];

async function generateNextRecurringNumber(
  workspaceId: string
): Promise<string> {
  const year = new Date().getFullYear();
  const prefix = `REC-${year}-`;
  const latest = await prisma.recurringInvoice.findFirst({
    where: { workspaceId, recurringNumber: { startsWith: prefix } },
    orderBy: { recurringNumber: "desc" },
    select: { recurringNumber: true },
  });

  if (!latest) return `${prefix}0001`;
  const suffix = latest.recurringNumber.slice(prefix.length);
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

    const where: Prisma.RecurringInvoiceWhereInput = {
      workspaceId: workspace.id,
    };

    if (VALID_STATUSES.includes(statusParam as RecurringStatus)) {
      where.status = statusParam as RecurringStatus;
    }

    if (clientTypeParam === "INDIVIDUAL" || clientTypeParam === "BUSINESS") {
      where.client = { type: clientTypeParam };
    }

    if (search) {
      where.OR = [
        { recurringNumber: { contains: search, mode: "insensitive" } },
        { subscriptionName: { contains: search, mode: "insensitive" } },
        { client: { name: { contains: search, mode: "insensitive" } } },
        { client: { nameAr: { contains: search, mode: "insensitive" } } },
        { client: { clientCode: { contains: search, mode: "insensitive" } } },
        { client: { email: { contains: search, mode: "insensitive" } } },
        { client: { phone: { contains: search, mode: "insensitive" } } },
      ];
    }

    const recurringInvoices = await prisma.recurringInvoice.findMany({
      where,
      orderBy: [{ nextRunDate: "asc" }, { createdAt: "desc" }],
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
        _count: { select: { items: true } },
      },
    });

    return NextResponse.json({ recurringInvoices });
  } catch (error) {
    return handleApiError(error, "Failed to fetch recurring invoices");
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
      const existing = await prisma.recurringInvoice.findUnique({
        where: { clientMutationId },
        include: {
          client: true,
          items: { orderBy: { sortOrder: "asc" } },
        },
      });
      if (existing) {
        return NextResponse.json({
          recurringInvoice: existing,
          deduplicated: true,
        });
      }
    }

    const subscriptionName =
      typeof body.subscriptionName === "string"
        ? body.subscriptionName.trim()
        : "";
    if (!subscriptionName) {
      return NextResponse.json(
        { error: "Subscription name is required." },
        { status: 400 }
      );
    }

    const clientId =
      typeof body.clientId === "string" ? body.clientId.trim() : "";
    if (!clientId) {
      return NextResponse.json(
        { error: "Please select a client." },
        { status: 400 }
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
    const totals = calculateInvoiceTotals(parsedItems, discountType, discountValue);

    const frequency: RecurringFrequency = VALID_FREQUENCIES.includes(
      body.frequency as RecurringFrequency
    )
      ? (body.frequency as RecurringFrequency)
      : "MONTHLY";

    const status: RecurringStatus = VALID_STATUSES.includes(
      body.status as RecurringStatus
    )
      ? (body.status as RecurringStatus)
      : "ACTIVE";

    const startDate = body.startDate ? new Date(body.startDate) : new Date();
    const nextRunDate = body.nextRunDate
      ? new Date(body.nextRunDate)
      : startDate;
    const endDate = body.endDate ? new Date(body.endDate) : null;

    const recurringNumber =
      cleanOptionalString(body.recurringNumber) ??
      (await generateNextRecurringNumber(workspace.id));

    const recurringInvoice = await prisma.recurringInvoice.create({
      data: {
        workspaceId: workspace.id,
        clientMutationId,
        recurringNumber,
        subscriptionName,
        clientId,
        frequency,
        status,
        startDate,
        nextRunDate,
        endDate,
        currency:
          cleanOptionalString(body.currency) ?? workspace.defaultCurrency,
        taxRate: defaultTaxRate,
        discountType,
        discountValue,
        subtotal: totals.subtotal,
        discountAmount: totals.discountAmount,
        taxAmount: totals.taxAmount,
        total: totals.total,
        notes: cleanOptionalString(body.notes),
        terms: cleanOptionalString(body.terms),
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
        items: { orderBy: { sortOrder: "asc" } },
      },
    });

    return NextResponse.json({ recurringInvoice }, { status: 201 });
  } catch (error) {
    return handleApiError(error, "Failed to create recurring invoice");
  }
}
