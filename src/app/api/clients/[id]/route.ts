import { NextRequest, NextResponse } from "next/server";
import { ClientType } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { cleanOptionalString, handleApiError } from "@/lib/api-utils";
import { requireAuthorizedUser } from "@/lib/auth";
import { requireAnyAuthorizedUser } from "@/lib/auth-helpers";
import { syncClientDeleted, syncClientUpdated } from "@/lib/client-ledger-sync";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function GET(_request: NextRequest, context: RouteContext) {
  try {
    const auth = await requireAnyAuthorizedUser([
      ["clients", "view"],
      ["sales", "view"],
    ]);
    if (auth.errorResponse) return auth.errorResponse;

    const { id } = await context.params;
    const client = await prisma.client.findUnique({
      where: { id },
      include: {
        _count: { select: { invoices: true } },
      },
    });

    if (!client) {
      return NextResponse.json({ error: "Client not found." }, { status: 404 });
    }

    return NextResponse.json({ client });
  } catch (error) {
    return handleApiError(error, "Failed to fetch client");
  }
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  try {
    const auth = await requireAuthorizedUser("clients", "edit");
    if (auth.errorResponse) return auth.errorResponse;

    const { id } = await context.params;
    const body = await request.json();
    const name = typeof body.name === "string" ? body.name.trim() : "";

    if (!name) {
      return NextResponse.json(
        { error: "Client name is required." },
        { status: 400 }
      );
    }

    const type: ClientType =
      body.type === "INDIVIDUAL" ? "INDIVIDUAL" : "BUSINESS";
    const isIndividual = type === "INDIVIDUAL";

    const paymentTermsRaw = Number(body.paymentTerms);
    const paymentTerms =
      Number.isFinite(paymentTermsRaw) && paymentTermsRaw >= 0
        ? Math.floor(paymentTermsRaw)
        : 30;

    const client = await prisma.client.update({
      where: { id },
      data: {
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
        currency: cleanOptionalString(body.currency) ?? "SAR",
        paymentTerms,
        notes: cleanOptionalString(body.notes),
      },
      include: {
        _count: { select: { invoices: true } },
      },
    });

    await syncClientUpdated(client.workspaceId, {
      id: client.id,
      clientCode: client.clientCode,
      name: client.name,
      nameAr: client.nameAr,
      isActive: client.isActive,
    });

    return NextResponse.json({ client });
  } catch (error) {
    return handleApiError(error, "Failed to update client");
  }
}

export async function DELETE(_request: NextRequest, context: RouteContext) {
  try {
    const auth = await requireAuthorizedUser("clients", "delete");
    if (auth.errorResponse) return auth.errorResponse;

    const { id } = await context.params;

    const [
      invoiceCount,
      estimateCount,
      creditNoteCount,
      refundCount,
      recurringCount,
      paymentCount,
    ] = await Promise.all([
      prisma.invoice.count({ where: { clientId: id } }),
      prisma.estimate.count({ where: { clientId: id } }),
      prisma.creditNote.count({ where: { clientId: id } }),
      prisma.refundReceipt.count({ where: { clientId: id } }),
      prisma.recurringInvoice.count({ where: { clientId: id } }),
      prisma.clientPayment.count({ where: { clientId: id } }),
    ]);

    if (
      invoiceCount > 0 ||
      estimateCount > 0 ||
      creditNoteCount > 0 ||
      refundCount > 0 ||
      recurringCount > 0 ||
      paymentCount > 0
    ) {
      return NextResponse.json(
        {
          error:
            "Cannot delete client with existing sales documents. Remove related documents first.",
        },
        { status: 409 }
      );
    }

    const existing = await prisma.client.findUnique({
      where: { id },
      select: { workspaceId: true },
    });
    await prisma.client.delete({ where: { id } });
    if (existing) {
      await syncClientDeleted(existing.workspaceId, id);
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error, "Failed to delete client");
  }
}
