import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { handleApiError } from "@/lib/api-utils";
import { getOrCreateDefaultWorkspace } from "@/lib/workspace";
import { requireAuthorizedUser } from "@/lib/auth";

const VALID_SECTIONS = new Set([
  "invoicing",
  "invoice-custom-fields",
  "layouts",
  "supplier-custom-fields",
  "supplier-related-forms",
  "purchase-cycle",
  "printable-templates",
]);

const DEFAULT_DATA: Record<string, unknown> = {
  invoicing: {
    invoicePrefix: "PI-",
    invoiceNextNumber: 1,
    refundPrefix: "PR-",
    refundNextNumber: 1,
    debitNotePrefix: "DN-",
    debitNoteNextNumber: 1,
    paymentPrefix: "SP-",
    paymentNextNumber: 1,
    supplierPrefix: "SUP-",
    defaultTaxRate: 15,
    defaultPaymentTerms: 30,
    defaultWarehouse: "Primary Warehouse",
    autoReceiveStock: true,
    allowPartialPayments: true,
    requireApprovalOnInvoice: false,
    requireApprovalOnDebitNote: false,
    allowManualRefundNumber: true,
    showSupplierVatOnPrint: true,
    defaultNotes: "",
  },
  "invoice-custom-fields": {
    title: "Purchase Invoice More Information",
    titleAr: "معلومات إضافية لفاتورة المشتريات",
    fields: [],
  },
  layouts: {
    defaultLayout: "CLASSIC",
    accentColor: "#10b981",
    showLogo: true,
    showQrCode: true,
    showSupplierVat: true,
    showPaymentTerms: true,
    showNotes: true,
    headerTitle: "Purchase Invoice",
    headerTitleAr: "فاتورة مشتريات",
    footerNote: "Thank you for your business.",
  },
  "supplier-custom-fields": {
    title: "Supplier More Information",
    titleAr: "معلومات إضافية للمورد",
    fields: [],
  },
  "supplier-related-forms": [
    {
      id: "srf-contract",
      name: "Supplier Contract",
      formKey: "supplier_contract",
      description: "Attach and track supplier agreements and renewal dates.",
      isActive: true,
      permissions: {
        add: { scope: "EVERYONE", employees: [] },
        update: { scope: "EVERYONE", employees: [] },
        view: { scope: "EVERYONE", employees: [] },
        delete: { scope: "EVERYONE", employees: [] },
      },
    },
    {
      id: "srf-bank",
      name: "Bank Details",
      formKey: "bank_details",
      description: "Store IBAN, SWIFT, and beneficiary bank information.",
      isActive: true,
      permissions: {
        add: { scope: "EVERYONE", employees: [] },
        update: { scope: "EVERYONE", employees: [] },
        view: { scope: "EVERYONE", employees: [] },
        delete: { scope: "EVERYONE", employees: [] },
      },
    },
  ],
  "purchase-cycle": {
    enablePurchaseOrders: true,
    enableRfqs: true,
    enablePurchaseRequests: false,
    autoConvertPoToInvoice: true,
    requireApprovalBeforePo: false,
    poPrefix: "PO-",
    rfqPrefix: "RFQ-",
    prPrefix: "PRQ-",
    defaultValidityDays: 14,
  },
  "printable-templates": {
    purchaseInvoice: {
      title: "Purchase Invoice",
      titleAr: "فاتورة مشتريات",
      paperSize: "A4",
      showLogo: true,
      showSignatures: true,
      footerNote: "Authorized procurement document.",
    },
    purchaseRefund: {
      title: "Purchase Refund",
      titleAr: "مرتجع مشتريات",
      paperSize: "A4",
      showLogo: true,
      showSignatures: true,
      footerNote: "Refund confirmation document.",
    },
    debitNote: {
      title: "Debit Note",
      titleAr: "إشعار مدين",
      paperSize: "A4",
      showLogo: true,
      showSignatures: true,
      footerNote: "Adjusted against supplier balance.",
    },
  },
};

function readPurchaseSettings(raw: unknown): Record<string, unknown> {
  return raw && typeof raw === "object" && !Array.isArray(raw)
    ? (raw as Record<string, unknown>)
    : {};
}

interface RouteContext {
  params: Promise<{ section: string }>;
}

export async function GET(_request: NextRequest, context: RouteContext) {
  try {
    const auth = await requireAuthorizedUser("purchases", "view");
    if (auth.errorResponse) return auth.errorResponse;

    const { section } = await context.params;
    if (!VALID_SECTIONS.has(section)) {
      return NextResponse.json(
        { error: "Unknown purchase settings section." },
        { status: 404 }
      );
    }

    const workspace = await getOrCreateDefaultWorkspace();
    const all = readPurchaseSettings(workspace.purchaseSettings);
    const saved = all[section];
    const data = saved !== undefined ? saved : DEFAULT_DATA[section];

    // CustomFieldsBuilder expects top-level { title, titleAr, fields }
    if (
      section === "invoice-custom-fields" ||
      section === "supplier-custom-fields"
    ) {
      return NextResponse.json(data);
    }

    if (section === "invoicing") {
      const warehouses = await prisma.warehouse.findMany({
        where: { workspaceId: workspace.id, isActive: true },
        orderBy: [{ isPrimary: "desc" }, { name: "asc" }],
        select: { id: true, name: true, nameAr: true },
      });
      return NextResponse.json({
        data: {
          ...(DEFAULT_DATA.invoicing as Record<string, unknown>),
          ...(typeof data === "object" && data ? (data as Record<string, unknown>) : {}),
        },
        warehouses,
      });
    }

    return NextResponse.json({ data });
  } catch (error) {
    return handleApiError(error, "Failed to load purchase settings");
  }
}

async function saveSection(request: NextRequest, context: RouteContext) {
  try {
    const { section } = await context.params;
    if (!VALID_SECTIONS.has(section)) {
      return NextResponse.json(
        { error: "Unknown purchase settings section." },
        { status: 404 }
      );
    }

    const body = await request.json();
    const workspace = await getOrCreateDefaultWorkspace();
    const currentAll = readPurchaseSettings(workspace.purchaseSettings);

    if (
      section === "invoice-custom-fields" ||
      section === "supplier-custom-fields"
    ) {
      const def = DEFAULT_DATA[section] as { title: string; titleAr: string };
      const title =
        typeof body.title === "string" && body.title.trim()
          ? body.title.trim()
          : def.title;
      const titleAr =
        typeof body.titleAr === "string" && body.titleAr.trim()
          ? body.titleAr.trim()
          : null;
      const rawFields = Array.isArray(body.fields) ? body.fields : [];
      const fields = rawFields.map((f: Record<string, unknown>, idx: number) => ({
        id:
          typeof f.id === "string" && f.id.trim()
            ? f.id.trim()
            : `pur_cf_${Date.now().toString(36)}_${idx}`,
        fieldKey:
          typeof f.fieldKey === "string" && f.fieldKey.trim()
            ? f.fieldKey.trim()
            : `field_${idx + 1}`,
        fieldType:
          typeof f.fieldType === "string" && f.fieldType.trim()
            ? f.fieldType.trim()
            : "TEXT",
        label:
          typeof f.label === "string" && f.label.trim()
            ? f.label.trim()
            : `Custom Field ${idx + 1}`,
        labelAr:
          typeof f.labelAr === "string" && f.labelAr.trim()
            ? f.labelAr.trim()
            : null,
        placeholder:
          typeof f.placeholder === "string" && f.placeholder.trim()
            ? f.placeholder.trim()
            : null,
        defaultValue:
          typeof f.defaultValue === "string" && f.defaultValue.trim()
            ? f.defaultValue.trim()
            : null,
        options: Array.isArray(f.options) ? f.options : [],
        required: Boolean(f.required),
        showOnPrint: f.showOnPrint !== false,
        sortOrder: idx,
      }));
      const nextPayload = { title, titleAr, fields };
      await prisma.workspace.update({
        where: { id: workspace.id },
        data: {
          purchaseSettings: {
            ...currentAll,
            [section]: nextPayload,
          } as unknown as object,
        },
      });
      return NextResponse.json(nextPayload);
    }

    const nextValue = body.data !== undefined ? body.data : body;
    await prisma.workspace.update({
      where: { id: workspace.id },
      data: {
        purchaseSettings: {
          ...currentAll,
          [section]: nextValue,
        } as unknown as object,
      },
    });

    return NextResponse.json({ data: nextValue });
  } catch (error) {
    return handleApiError(error, "Failed to save purchase settings");
  }
}

export const PATCH = saveSection;
export const PUT = saveSection;
