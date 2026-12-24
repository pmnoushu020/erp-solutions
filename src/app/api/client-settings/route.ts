import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { cleanOptionalString, handleApiError } from "@/lib/api-utils";
import { getOrCreateDefaultWorkspace } from "@/lib/workspace";
import { requireAuthorizedUser } from "@/lib/auth";

function formatClientNumber(
  prefix: string,
  nextNumber: number,
  padding: number
): string {
  const safeNext = Math.max(1, Math.floor(nextNumber));
  const safePad = Math.max(1, Math.min(12, Math.floor(padding)));
  return `${prefix}${String(safeNext).padStart(safePad, "0")}`;
}

export async function GET() {
  try {
    const auth = await requireAuthorizedUser("clients", "view");
    if (auth.errorResponse) return auth.errorResponse;

    const workspace = await getOrCreateDefaultWorkspace();
    return NextResponse.json({
      clientCodePrefix: workspace.clientCodePrefix,
      clientNextNumber: workspace.clientNextNumber,
      clientNumberPadding: workspace.clientNumberPadding,
      nextClientNumberFormatted: formatClientNumber(
        workspace.clientCodePrefix,
        workspace.clientNextNumber,
        workspace.clientNumberPadding
      ),
      defaultClientType: workspace.defaultClientType,
      defaultPaymentTerms: workspace.defaultPaymentTerms,
      defaultCurrency: workspace.defaultCurrency,
      defaultClientCountry: workspace.defaultClientCountry,
      clientOpeningBalance: workspace.clientOpeningBalance,
      clientCreditLimit: workspace.clientCreditLimit,
      clientCreditPeriodLimit: workspace.clientCreditPeriodLimit,
      requireClientEmail: workspace.requireClientEmail,
      requireClientPhone: workspace.requireClientPhone,
      requireBusinessVat: workspace.requireBusinessVat,
    });
  } catch (error) {
    return handleApiError(error, "Failed to load client settings");
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const auth = await requireAuthorizedUser("clients", "edit");
    if (auth.errorResponse) return auth.errorResponse;

    const workspace = await getOrCreateDefaultWorkspace();
    const body = await request.json();

    const validTypes = ["BOTH", "BUSINESS", "INDIVIDUAL"];
    const defaultClientType = validTypes.includes(body.defaultClientType)
      ? body.defaultClientType
      : workspace.defaultClientType;

    const paymentTermsNum = Number(body.defaultPaymentTerms);
    const defaultPaymentTerms =
      Number.isFinite(paymentTermsNum) && paymentTermsNum >= 0
        ? Math.floor(paymentTermsNum)
        : workspace.defaultPaymentTerms;

    const rawNext = Number(body.clientNextNumber);
    const clientNextNumber =
      Number.isFinite(rawNext) && rawNext >= 1
        ? Math.floor(rawNext)
        : workspace.clientNextNumber;

    const rawPad = Number(body.clientNumberPadding);
    const clientNumberPadding =
      Number.isFinite(rawPad) && rawPad >= 1 && rawPad <= 12
        ? Math.floor(rawPad)
        : workspace.clientNumberPadding;

    const clientCodePrefix =
      typeof body.clientCodePrefix === "string"
        ? body.clientCodePrefix
        : workspace.clientCodePrefix;

    const updated = await prisma.workspace.update({
      where: { id: workspace.id },
      data: {
        clientCodePrefix,
        clientNextNumber,
        clientNumberPadding,
        defaultClientType,
        defaultPaymentTerms,
        defaultCurrency:
          cleanOptionalString(body.defaultCurrency) ??
          workspace.defaultCurrency,
        defaultClientCountry:
          cleanOptionalString(body.defaultClientCountry) ??
          workspace.defaultClientCountry,
        clientOpeningBalance:
          typeof body.clientOpeningBalance === "boolean"
            ? body.clientOpeningBalance
            : workspace.clientOpeningBalance,
        clientCreditLimit:
          typeof body.clientCreditLimit === "boolean"
            ? body.clientCreditLimit
            : workspace.clientCreditLimit,
        clientCreditPeriodLimit:
          typeof body.clientCreditPeriodLimit === "boolean"
            ? body.clientCreditPeriodLimit
            : workspace.clientCreditPeriodLimit,
        requireClientEmail:
          typeof body.requireClientEmail === "boolean"
            ? body.requireClientEmail
            : workspace.requireClientEmail,
        requireClientPhone:
          typeof body.requireClientPhone === "boolean"
            ? body.requireClientPhone
            : workspace.requireClientPhone,
        requireBusinessVat:
          typeof body.requireBusinessVat === "boolean"
            ? body.requireBusinessVat
            : workspace.requireBusinessVat,
      },
    });

    return NextResponse.json({
      clientCodePrefix: updated.clientCodePrefix,
      clientNextNumber: updated.clientNextNumber,
      clientNumberPadding: updated.clientNumberPadding,
      nextClientNumberFormatted: formatClientNumber(
        updated.clientCodePrefix,
        updated.clientNextNumber,
        updated.clientNumberPadding
      ),
      defaultClientType: updated.defaultClientType,
      defaultPaymentTerms: updated.defaultPaymentTerms,
      defaultCurrency: updated.defaultCurrency,
      defaultClientCountry: updated.defaultClientCountry,
      clientOpeningBalance: updated.clientOpeningBalance,
      clientCreditLimit: updated.clientCreditLimit,
      clientCreditPeriodLimit: updated.clientCreditPeriodLimit,
      requireClientEmail: updated.requireClientEmail,
      requireClientPhone: updated.requireClientPhone,
      requireBusinessVat: updated.requireBusinessVat,
    });
  } catch (error) {
    return handleApiError(error, "Failed to save client settings");
  }
}
