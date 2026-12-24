import { NextRequest, NextResponse } from "next/server";
import { EstimateStatus, Prisma } from "@prisma/client";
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

const VALID_STATUSES: EstimateStatus[] = [
  "DRAFT",
  "SENT",
  "ACCEPTED",
  "REJECTED",
  "EXPIRED",
  "CONVERTED",
];

async function generateNextEstimateNumber(
  workspaceId: string,
  prefix = "",
  nextNumber = 1,
  padding = 6
): Promise<{ number: string; nextSeq: number }> {
  const safePad = Math.max(1, Math.min(12, Math.floor(padding)));
  let candidate = Math.max(1, Math.floor(nextNumber));

  // Ensure uniqueness if an estimate with that number already exists
  while (candidate < nextNumber + 1000) {
    const formatted = `${prefix}${String(candidate).padStart(safePad, "0")}`;
    const exists = await prisma.estimate.findFirst({
      where: { workspaceId, estimateNumber: formatted },
      select: { id: true },
    });
    if (!exists) {
      return { number: formatted, nextSeq: candidate + 1 };
    }
    candidate += 1;
  }

  return {
    number: `${prefix}${String(candidate).padStart(safePad, "0")}`,
    nextSeq: candidate + 1,
  };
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

    const where: Prisma.EstimateWhereInput = { workspaceId: workspace.id };

    if (VALID_STATUSES.includes(statusParam as EstimateStatus)) {
      where.status = statusParam as EstimateStatus;
    }

    if (clientTypeParam === "INDIVIDUAL" || clientTypeParam === "BUSINESS") {
      where.client = { type: clientTypeParam };
    }

    if (search) {
      where.OR = [
        { estimateNumber: { contains: search, mode: "insensitive" } },
        { client: { name: { contains: search, mode: "insensitive" } } },
        { client: { nameAr: { contains: search, mode: "insensitive" } } },
        { client: { clientCode: { contains: search, mode: "insensitive" } } },
        { client: { email: { contains: search, mode: "insensitive" } } },
        { client: { phone: { contains: search, mode: "insensitive" } } },
        { client: { nationalId: { contains: search, mode: "insensitive" } } },
        { client: { vatNumber: { contains: search, mode: "insensitive" } } },
      ];
    }

    const estimates = await prisma.estimate.findMany({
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
        _count: { select: { items: true } },
      },
    });

    return NextResponse.json({ estimates });
  } catch (error) {
    return handleApiError(error, "Failed to fetch estimates");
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
      const existing = await prisma.estimate.findUnique({
        where: { clientMutationId },
        include: {
          client: true,
          items: { orderBy: { sortOrder: "asc" } },
        },
      });
      if (existing) {
        return NextResponse.json({ estimate: existing, deduplicated: true });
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

    const status: EstimateStatus =
      body.status === "SENT" || body.status === "ACCEPTED"
        ? body.status
        : "DRAFT";

    const issueDate = body.issueDate ? new Date(body.issueDate) : new Date();
    const expiryDate = body.expiryDate
      ? new Date(body.expiryDate)
      : new Date(issueDate.getTime() + 15 * 24 * 60 * 60 * 1000);

    const customNumber = cleanOptionalString(body.estimateNumber);
    const generated = customNumber
      ? null
      : await generateNextEstimateNumber(
          workspace.id,
          workspace.estimatePrefix,
          workspace.estimateNextNumber,
          workspace.estimateNumberPadding
        );
    const estimateNumber = customNumber ?? generated!.number;

    const estimate = await prisma.estimate.create({
      data: {
        workspaceId: workspace.id,
        clientMutationId,
        estimateNumber,
        clientId,
        status,
        issueDate,
        expiryDate,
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
        notes: cleanOptionalString(body.notes),
        terms: cleanOptionalString(body.terms),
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
        items: { orderBy: { sortOrder: "asc" } },
      },
    });

    if (generated) {
      await prisma.workspace.update({
        where: { id: workspace.id },
        data: { estimateNextNumber: generated.nextSeq },
      });
    }

    return NextResponse.json({ estimate }, { status: 201 });
  } catch (error) {
    return handleApiError(error, "Failed to create estimate");
  }
}
