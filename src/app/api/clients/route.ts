import { NextRequest, NextResponse } from "next/server";
import { ClientType, Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { cleanOptionalString, handleApiError } from "@/lib/api-utils";
import { getOrCreateDefaultWorkspace } from "@/lib/workspace";
import { requireAuthorizedUser } from "@/lib/auth";
import { requireAnyAuthorizedUser } from "@/lib/auth-helpers";
import {
  syncAllClientsAndReceivableAccounts,
  syncClientCreated,
} from "@/lib/client-ledger-sync";

function normalizeClientType(value: unknown): ClientType {
  return value === "INDIVIDUAL" ? "INDIVIDUAL" : "BUSINESS";
}

async function generateNextClientCode(
  workspaceId: string,
  prefix = "CLI-",
  nextNumber = 1,
  padding = 6
): Promise<{ code: string; nextSeq: number }> {
  const safePad = Math.max(1, Math.min(12, Math.floor(padding)));
  let candidate = Math.max(1, Math.floor(nextNumber));

  while (candidate < nextNumber + 1000) {
    const formatted = `${prefix}${String(candidate).padStart(safePad, "0")}`;
    const exists = await prisma.client.findFirst({
      where: { workspaceId, clientCode: formatted },
      select: { id: true },
    });
    if (!exists) {
      return { code: formatted, nextSeq: candidate + 1 };
    }
    candidate += 1;
  }

  return {
    code: `${prefix}${String(candidate).padStart(safePad, "0")}`,
    nextSeq: candidate + 1,
  };
}

export async function GET(request: NextRequest) {
  try {
    const auth = await requireAnyAuthorizedUser([
      ["clients", "view"],
      ["sales", "view"],
    ]);
    if (auth.errorResponse) return auth.errorResponse;

    const workspace = await getOrCreateDefaultWorkspace();
    const accountCodes = await syncAllClientsAndReceivableAccounts(workspace.id);
    const { searchParams } = new URL(request.url);
    const search = searchParams.get("search")?.trim() ?? "";
    const typeParam = searchParams.get("type")?.trim() ?? "";

    const where: Prisma.ClientWhereInput = { workspaceId: workspace.id };

    if (typeParam === "INDIVIDUAL") {
      where.type = "INDIVIDUAL";
    } else if (typeParam === "BUSINESS" || typeParam === "COMPANY") {
      where.type = "BUSINESS";
    }

    if (search) {
      where.OR = [
        { name: { contains: search, mode: "insensitive" } },
        { nameAr: { contains: search, mode: "insensitive" } },
        { clientCode: { contains: search, mode: "insensitive" } },
        { email: { contains: search, mode: "insensitive" } },
        { phone: { contains: search, mode: "insensitive" } },
        { nationalId: { contains: search, mode: "insensitive" } },
        { vatNumber: { contains: search, mode: "insensitive" } },
        { crNumber: { contains: search, mode: "insensitive" } },
      ];
    }

    const clients = await prisma.client.findMany({
      where,
      orderBy: { createdAt: "desc" },
      include: {
        _count: { select: { invoices: true } },
      },
    });

    return NextResponse.json({
      clients: clients.map((c) => ({
        ...c,
        accountCode: accountCodes[c.id] ?? null,
      })),
    });
  } catch (error) {
    return handleApiError(error, "Failed to fetch clients");
  }
}

export async function POST(request: NextRequest) {
  try {
    const auth = await requireAuthorizedUser("clients", "create");
    if (auth.errorResponse) return auth.errorResponse;

    const workspace = await getOrCreateDefaultWorkspace();
    const body = await request.json();

    const clientMutationId = cleanOptionalString(body.clientMutationId);
    if (clientMutationId) {
      const existing = await prisma.client.findUnique({
        where: { clientMutationId },
        include: { _count: { select: { invoices: true } } },
      });
      if (existing) {
        return NextResponse.json({ client: existing, deduplicated: true });
      }
    }

    const name = typeof body.name === "string" ? body.name.trim() : "";
    if (!name) {
      return NextResponse.json(
        { error: "Client name is required." },
        { status: 400 }
      );
    }

    const type = normalizeClientType(body.type);
    const isIndividual = type === "INDIVIDUAL";

    const customCode = cleanOptionalString(body.clientCode);
    const generatedCode = customCode
      ? null
      : await generateNextClientCode(
          workspace.id,
          workspace.clientCodePrefix,
          workspace.clientNextNumber,
          workspace.clientNumberPadding
        );
    const clientCode = customCode ?? generatedCode!.code;

    const paymentTermsRaw = Number(body.paymentTerms);
    const paymentTerms =
      Number.isFinite(paymentTermsRaw) && paymentTermsRaw >= 0
        ? Math.floor(paymentTermsRaw)
        : 30;

    const client = await prisma.client.create({
      data: {
        workspaceId: workspace.id,
        clientMutationId,
        clientCode,
        type,
        name,
        nameAr: cleanOptionalString(body.nameAr),
        contactPerson: isIndividual
          ? null
          : cleanOptionalString(body.contactPerson),
        nationalId: isIndividual
          ? cleanOptionalString(body.nationalId)
          : null,
        email: cleanOptionalString(body.email),
        phone: cleanOptionalString(body.phone),
        vatNumber: isIndividual ? null : cleanOptionalString(body.vatNumber),
        crNumber: isIndividual ? null : cleanOptionalString(body.crNumber),
        address: cleanOptionalString(body.address),
        city: cleanOptionalString(body.city),
        country: cleanOptionalString(body.country) ?? "SA",
        postalCode: cleanOptionalString(body.postalCode),
        currency:
          cleanOptionalString(body.currency) ?? workspace.defaultCurrency,
        paymentTerms,
        notes: cleanOptionalString(body.notes),
      },
      include: {
        _count: { select: { invoices: true } },
      },
    });

    if (generatedCode) {
      await prisma.workspace.update({
        where: { id: workspace.id },
        data: { clientNextNumber: generatedCode.nextSeq },
      });
    }

    const linkedAcc = await syncClientCreated(workspace.id, {
      id: client.id,
      clientCode: client.clientCode,
      name: client.name,
      nameAr: client.nameAr,
      isActive: client.isActive,
    });

    return NextResponse.json(
      {
        client: {
          ...client,
          accountCode: linkedAcc?.code ?? null,
        },
      },
      { status: 201 }
    );
  } catch (error) {
    return handleApiError(error, "Failed to create client");
  }
}
