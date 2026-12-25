import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { cleanOptionalString, handleApiError } from "@/lib/api-utils";
import { round2, toNumber } from "@/lib/calculations";
import { requireAuthorizedUser } from "@/lib/auth";
import { syncSupplierDeleted, syncSupplierUpdated } from "@/lib/supplier-ledger-sync";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  try {
    const auth = await requireAuthorizedUser("purchases", "edit");
    if (auth.errorResponse) return auth.errorResponse;

    const { id } = await context.params;
    const body = await request.json();
    const existing = await prisma.supplier.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json(
        { error: "Supplier not found." },
        { status: 404 }
      );
    }

    const supplier = await prisma.supplier.update({
      where: { id },
      data: {
        supplierCode:
          cleanOptionalString(body.supplierCode) ?? existing.supplierCode,
        type:
          body.type === "INDIVIDUAL" || body.type === "BUSINESS"
            ? body.type
            : existing.type,
        name: cleanOptionalString(body.name) ?? existing.name,
        nameAr:
          body.nameAr !== undefined
            ? cleanOptionalString(body.nameAr)
            : existing.nameAr,
        contactPerson:
          body.contactPerson !== undefined
            ? cleanOptionalString(body.contactPerson)
            : existing.contactPerson,
        email:
          body.email !== undefined
            ? cleanOptionalString(body.email)
            : existing.email,
        phone:
          body.phone !== undefined
            ? cleanOptionalString(body.phone)
            : existing.phone,
        vatNumber:
          body.vatNumber !== undefined
            ? cleanOptionalString(body.vatNumber)
            : existing.vatNumber,
        crNumber:
          body.crNumber !== undefined
            ? cleanOptionalString(body.crNumber)
            : existing.crNumber,
        address:
          body.address !== undefined
            ? cleanOptionalString(body.address)
            : existing.address,
        city:
          body.city !== undefined
            ? cleanOptionalString(body.city)
            : existing.city,
        country: cleanOptionalString(body.country) ?? existing.country,
        currency: cleanOptionalString(body.currency) ?? existing.currency,
        paymentTerms:
          body.paymentTerms !== undefined
            ? Math.max(0, Math.round(toNumber(body.paymentTerms, 30)))
            : existing.paymentTerms,
        openingBalance:
          body.openingBalance !== undefined
            ? round2(toNumber(body.openingBalance, 0))
            : existing.openingBalance,
        openingBalanceDate:
          body.openingBalanceDate !== undefined
            ? body.openingBalanceDate
              ? new Date(String(body.openingBalanceDate))
              : null
            : existing.openingBalanceDate,
        bankName:
          body.bankName !== undefined
            ? cleanOptionalString(body.bankName)
            : existing.bankName,
        accountName:
          body.accountName !== undefined
            ? cleanOptionalString(body.accountName)
            : existing.accountName,
        accountNumber:
          body.accountNumber !== undefined
            ? cleanOptionalString(body.accountNumber)
            : existing.accountNumber,
        iban:
          body.iban !== undefined
            ? cleanOptionalString(body.iban)
            : existing.iban,
        swiftCode:
          body.swiftCode !== undefined
            ? cleanOptionalString(body.swiftCode)
            : existing.swiftCode,
        attachments:
          body.attachments !== undefined
            ? Array.isArray(body.attachments)
              ? body.attachments
              : null
            : existing.attachments ?? undefined,
        notes:
          body.notes !== undefined
            ? cleanOptionalString(body.notes)
            : existing.notes,
        isActive:
          typeof body.isActive === "boolean"
            ? body.isActive
            : existing.isActive,
      },
    });

    await syncSupplierUpdated(supplier.workspaceId, {
      id: supplier.id,
      supplierCode: supplier.supplierCode,
      name: supplier.name,
      nameAr: supplier.nameAr,
      isActive: supplier.isActive,
    });

    return NextResponse.json({ supplier });
  } catch (error) {
    return handleApiError(error, "Failed to update supplier");
  }
}

export async function DELETE(_request: NextRequest, context: RouteContext) {
  try {
    const auth = await requireAuthorizedUser("purchases", "delete");
    if (auth.errorResponse) return auth.errorResponse;

    const { id } = await context.params;
    const existing = await prisma.supplier.findUnique({
      where: { id },
      select: { workspaceId: true },
    });
    await prisma.supplier.delete({ where: { id } });
    if (existing) {
      await syncSupplierDeleted(existing.workspaceId, id);
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error, "Failed to delete supplier");
  }
}
