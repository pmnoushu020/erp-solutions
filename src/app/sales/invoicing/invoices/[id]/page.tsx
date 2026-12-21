import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { InvoiceDetail, type InvoiceDetailData } from "@/components/InvoiceDetail";
import { DatabaseAlert } from "@/components/DatabaseAlert";

export const dynamic = "force-dynamic";

interface PageProps {
  params: Promise<{ id: string }>;
}

export default async function InvoiceDetailPage({ params }: PageProps) {
  const { id } = await params;

  if (id.startsWith("temp_")) {
    return <InvoiceDetail offlineLookupId={id} />;
  }

  let invoiceRecord = null;
  let dbFailed = false;

  try {
    invoiceRecord = await prisma.invoice.findUnique({
      where: { id },
      include: {
        client: true,
        items: { orderBy: { sortOrder: "asc" } },
      },
    });
  } catch {
    dbFailed = true;
  }

  if (dbFailed) {
    return <DatabaseAlert />;
  }

  if (!invoiceRecord) {
    notFound();
  }

  const serialized: InvoiceDetailData = {
    id: invoiceRecord.id,
    invoiceNumber: invoiceRecord.invoiceNumber,
    status: invoiceRecord.status,
    issueDate: invoiceRecord.issueDate.toISOString(),
    dueDate: invoiceRecord.dueDate.toISOString(),
    currency: invoiceRecord.currency,
    taxRate: invoiceRecord.taxRate.toString(),
    discountType: invoiceRecord.discountType,
    discountValue: invoiceRecord.discountValue.toString(),
    subtotal: invoiceRecord.subtotal.toString(),
    discountAmount: invoiceRecord.discountAmount.toString(),
    taxAmount: invoiceRecord.taxAmount.toString(),
    total: invoiceRecord.total.toString(),
    paidAmount: invoiceRecord.paidAmount.toString(),
    notes: invoiceRecord.notes,
    terms: invoiceRecord.terms,
    customFields:
      invoiceRecord.customFields &&
      typeof invoiceRecord.customFields === "object" &&
      !Array.isArray(invoiceRecord.customFields)
        ? (invoiceRecord.customFields as Record<string, unknown>)
        : null,
    client: {
      id: invoiceRecord.client.id,
      clientCode: invoiceRecord.client.clientCode,
      type: invoiceRecord.client.type,
      name: invoiceRecord.client.name,
      nameAr: invoiceRecord.client.nameAr,
      contactPerson: invoiceRecord.client.contactPerson,
      nationalId: invoiceRecord.client.nationalId,
      vatNumber: invoiceRecord.client.vatNumber,
      crNumber: invoiceRecord.client.crNumber,
      address: invoiceRecord.client.address,
      city: invoiceRecord.client.city,
      country: invoiceRecord.client.country,
      postalCode: invoiceRecord.client.postalCode,
      email: invoiceRecord.client.email,
      phone: invoiceRecord.client.phone,
    },
    items: invoiceRecord.items.map((item) => ({
      id: item.id,
      description: item.description,
      descriptionAr: item.descriptionAr,
      itemNote: item.itemNote,
      quantity: item.quantity.toString(),
      unitPrice: item.unitPrice.toString(),
      costPrice: item.costPrice.toString(),
      discount: item.discount.toString(),
      taxRate: item.taxRate.toString(),
      taxAmount: item.taxAmount.toString(),
      lineTotal: item.lineTotal.toString(),
    })),
  };

  return <InvoiceDetail initialInvoice={serialized} />;
}
