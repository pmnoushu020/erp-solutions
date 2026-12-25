import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { cleanOptionalString, handleApiError } from "@/lib/api-utils";
import { round2, toNumber } from "@/lib/calculations";
import { getOrCreateDefaultWorkspace } from "@/lib/workspace";
import { requireAuthorizedUser } from "@/lib/auth";
import { requireAnyAuthorizedUser } from "@/lib/auth-helpers";
import {
  syncAllSuppliersAndPayableAccounts,
  syncSupplierCreated,
} from "@/lib/supplier-ledger-sync";
import {
  createWithAutoCodeRetry,
  pickNextSequentialCode,
} from "@/lib/code-generator";

async function generateNextSupplierCode(workspaceId: string): Promise<string> {
  const existing = await prisma.supplier.findMany({
    where: { workspaceId, supplierCode: { startsWith: "SUP-" } },
    select: { supplierCode: true },
  });
  return pickNextSequentialCode(
    existing.map((s) => s.supplierCode),
    "SUP-",
    4
  );
}

export async function GET() {
  try {
    const auth = await requireAnyAuthorizedUser([
      ["purchases", "view"],
      ["finance", "view"],
    ]);
    if (auth.errorResponse) return auth.errorResponse;

    const workspace = await getOrCreateDefaultWorkspace();
    const accountCodes = await syncAllSuppliersAndPayableAccounts(workspace.id);
    const suppliers = await prisma.supplier.findMany({
      where: { workspaceId: workspace.id },
      orderBy: [{ createdAt: "desc" }],
      include: {
        _count: {
          select: {
            purchaseInvoices: true,
            supplierPayments: true,
            debitNotes: true,
            purchaseRefunds: true,
          },
        },
      },
    });
    return NextResponse.json({
      suppliers: suppliers.map((s) => ({
        ...s,
        accountCode: accountCodes[s.id] ?? null,
      })),
    });
  } catch (error) {
    return handleApiError(error, "Failed to load suppliers");
  }
}

export async function POST(request: NextRequest) {
  try {
    const auth = await requireAuthorizedUser("purchases", "create");
    if (auth.errorResponse) return auth.errorResponse;

    const workspace = await getOrCreateDefaultWorkspace();
    const body = await request.json();
    const name = cleanOptionalString(body.name);
    if (!name) {
      return NextResponse.json(
        { error: "Supplier name is required." },
        { status: 400 }
      );
    }

    const manualCode = cleanOptionalString(body.supplierCode);

    const supplier = await createWithAutoCodeRetry(
      manualCode,
      () => generateNextSupplierCode(workspace.id),
      (supplierCode) =>
        prisma.supplier.create({
          data: {
            workspaceId: workspace.id,
            supplierCode,
            type: body.type === "INDIVIDUAL" ? "INDIVIDUAL" : "BUSINESS",
            name,
            nameAr: cleanOptionalString(body.nameAr),
            contactPerson: cleanOptionalString(body.contactPerson),
            email: cleanOptionalString(body.email),
            phone: cleanOptionalString(body.phone),
            vatNumber: cleanOptionalString(body.vatNumber),
            crNumber: cleanOptionalString(body.crNumber),
            address: cleanOptionalString(body.address),
            city: cleanOptionalString(body.city),
            country: cleanOptionalString(body.country) ?? "SA",
            currency: cleanOptionalString(body.currency) ?? workspace.defaultCurrency,
            paymentTerms: Math.max(0, Math.round(toNumber(body.paymentTerms, 30))),
            openingBalance: round2(toNumber(body.openingBalance, 0)),
            openingBalanceDate: body.openingBalanceDate
              ? new Date(String(body.openingBalanceDate))
              : null,
            bankName: cleanOptionalString(body.bankName),
            accountName: cleanOptionalString(body.accountName),
            accountNumber: cleanOptionalString(body.accountNumber),
            iban: cleanOptionalString(body.iban),
            swiftCode: cleanOptionalString(body.swiftCode),
            attachments: Array.isArray(body.attachments) ? body.attachments : undefined,
            notes: cleanOptionalString(body.notes),
            isActive: body.isActive !== false,
          },
        })
    );

    const linkedAcc = await syncSupplierCreated(workspace.id, {
      id: supplier.id,
      supplierCode: supplier.supplierCode,
      name: supplier.name,
      nameAr: supplier.nameAr,
      isActive: supplier.isActive,
    });

    return NextResponse.json(
      {
        supplier: {
          ...supplier,
          accountCode: linkedAcc?.code ?? null,
        },
      },
      { status: 201 }
    );
  } catch (error) {
    return handleApiError(error, "Failed to create supplier");
  }
}
