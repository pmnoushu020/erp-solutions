import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { cleanOptionalString, handleApiError } from "@/lib/api-utils";
import {
  getActiveSupportWorkspaceId,
  getOrCreateDefaultWorkspace,
} from "@/lib/workspace";
import { requireAuthorizedUser } from "@/lib/auth";

export async function GET() {
  try {
    const auth = await requireAuthorizedUser();
    if (auth.errorResponse) return auth.errorResponse;

    const [workspace, supportWorkspaceId, taxCodes] = await Promise.all([
      getOrCreateDefaultWorkspace(),
      auth.user.isPlatformOwner ? getActiveSupportWorkspaceId() : Promise.resolve(null),
      (async () => {
        const ws = await getOrCreateDefaultWorkspace();
        return prisma.zatcaTaxCode.findMany({
          where: { workspaceId: ws.id, isActive: true },
          orderBy: [{ rate: "desc" }, { name: "asc" }],
          select: {
            id: true,
            taxCategory: true,
            name: true,
            nameAr: true,
            rate: true,
            description: true,
          },
        });
      })(),
    ]);
    return NextResponse.json({
      workspace: { ...workspace, taxCodes },
      supportWorkspaceId,
    });
  } catch (error) {
    return handleApiError(error, "Failed to load workspace settings");
  }
}

export async function PATCH(request: NextRequest) {
  try {
    let auth = await requireAuthorizedUser("settings", "edit");
    if (auth.errorResponse) {
      const salesAuth = await requireAuthorizedUser("sales", "edit");
      if (!salesAuth.errorResponse) {
        auth = salesAuth;
      } else {
        const dashAuth = await requireAuthorizedUser("dashboard", "edit");
        if (!dashAuth.errorResponse) {
          auth = dashAuth;
        } else {
          return auth.errorResponse;
        }
      }
    }

    const body = await request.json();
    const current = await getOrCreateDefaultWorkspace();

    const defaultTaxRateNum = Number(body.defaultTaxRate);
    const defaultTaxRate = Number.isFinite(defaultTaxRateNum)
      ? Math.max(0, Math.min(100, defaultTaxRateNum))
      : Number(current.defaultTaxRate);

    const paymentTermsNum = Number(body.defaultPaymentTerms);
    const defaultPaymentTerms =
      Number.isFinite(paymentTermsNum) && paymentTermsNum >= 0
        ? Math.floor(paymentTermsNum)
        : current.defaultPaymentTerms;

    const isPlatformOwner = auth.user.isPlatformOwner;
    const enabledModules =
      isPlatformOwner && Array.isArray(body.enabledModules)
        ? body.enabledModules.filter((m: unknown) => typeof m === "string")
        : current.enabledModules;

    const validMethods = ["BOTH", "PRINT", "EMAIL_PDF"] as const;
    const invoicingMethod = validMethods.includes(body.invoicingMethod)
      ? body.invoicingMethod
      : current.invoicingMethod;

    const validLayouts = ["CLASSIC", "MODERN", "MINIMAL"] as const;
    const invoiceLayout = validLayouts.includes(body.invoiceLayout)
      ? body.invoiceLayout
      : current.invoiceLayout;

    const workspace = await prisma.workspace.update({
      where: { id: current.id },
      data: {
        name: cleanOptionalString(body.name) ?? current.name,
        nameAr:
          body.nameAr !== undefined
            ? cleanOptionalString(body.nameAr)
            : current.nameAr,
        vatNumber:
          body.vatNumber !== undefined
            ? cleanOptionalString(body.vatNumber)
            : current.vatNumber,
        crNumber:
          body.crNumber !== undefined
            ? cleanOptionalString(body.crNumber)
            : current.crNumber,
        address:
          body.address !== undefined
            ? cleanOptionalString(body.address)
            : current.address,
        defaultCurrency:
          cleanOptionalString(body.defaultCurrency) ?? current.defaultCurrency,
        defaultLanguage:
          cleanOptionalString(body.defaultLanguage) ?? current.defaultLanguage,
        defaultTaxRate,
        invoicePrefix:
          cleanOptionalString(body.invoicePrefix) ?? current.invoicePrefix,
        defaultPaymentTerms,
        defaultInvoiceNotes:
          body.defaultInvoiceNotes !== undefined
            ? cleanOptionalString(body.defaultInvoiceNotes)
            : current.defaultInvoiceNotes,
        defaultInvoiceTerms:
          body.defaultInvoiceTerms !== undefined
            ? cleanOptionalString(body.defaultInvoiceTerms)
            : current.defaultInvoiceTerms,
        invoicePreviewBeforeSave:
          typeof body.invoicePreviewBeforeSave === "boolean"
            ? body.invoicePreviewBeforeSave
            : current.invoicePreviewBeforeSave,
        showInvoiceProfitTab:
          typeof body.showInvoiceProfitTab === "boolean"
            ? body.showInvoiceProfitTab
            : current.showInvoiceProfitTab,
        invoicingMethod,
        invoiceLayout,
        enableItemNotes:
          typeof body.enableItemNotes === "boolean"
            ? body.enableItemNotes
            : current.enableItemNotes,
        salesOrdersEnabled:
          typeof body.salesOrdersEnabled === "boolean"
            ? body.salesOrdersEnabled
            : current.salesOrdersEnabled,
        enabledModules,
      },
      include: {
        currencies: { orderBy: [{ isDefault: "desc" }, { code: "asc" }] },
        languages: { orderBy: [{ isDefault: "desc" }, { code: "asc" }] },
      },
    });

    return NextResponse.json({ workspace });
  } catch (error) {
    return handleApiError(error, "Failed to update workspace settings");
  }
}
