import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import {
  CreditNoteDetail,
  type CreditNoteDetailData,
} from "@/components/CreditNoteDetail";
import { DatabaseAlert } from "@/components/DatabaseAlert";

export const dynamic = "force-dynamic";

interface PageProps {
  params: Promise<{ id: string }>;
}

export default async function CreditNoteDetailPage({ params }: PageProps) {
  const { id } = await params;

  if (id.startsWith("temp_")) {
    return <CreditNoteDetail offlineLookupId={id} />;
  }

  let record = null;
  let dbFailed = false;

  try {
    record = await prisma.creditNote.findUnique({
      where: { id },
      include: {
        client: true,
        invoice: { select: { id: true, invoiceNumber: true } },
        items: { orderBy: { sortOrder: "asc" } },
      },
    });
  } catch {
    dbFailed = true;
  }

  if (dbFailed) {
    return <DatabaseAlert />;
  }

  if (!record) {
    notFound();
  }

  const serialized: CreditNoteDetailData = {
    id: record.id,
    creditNoteNumber: record.creditNoteNumber,
    status: record.status,
    issueDate: record.issueDate.toISOString(),
    currency: record.currency,
    taxRate: record.taxRate.toString(),
    discountType: record.discountType,
    discountValue: record.discountValue.toString(),
    subtotal: record.subtotal.toString(),
    discountAmount: record.discountAmount.toString(),
    taxAmount: record.taxAmount.toString(),
    total: record.total.toString(),
    reason: record.reason,
    notes: record.notes,
    invoice: record.invoice
      ? { id: record.invoice.id, invoiceNumber: record.invoice.invoiceNumber }
      : null,
    client: {
      id: record.client.id,
      clientCode: record.client.clientCode,
      type: record.client.type,
      name: record.client.name,
      nameAr: record.client.nameAr,
      contactPerson: record.client.contactPerson,
      nationalId: record.client.nationalId,
      vatNumber: record.client.vatNumber,
      crNumber: record.client.crNumber,
      address: record.client.address,
      city: record.client.city,
      country: record.client.country,
      postalCode: record.client.postalCode,
      email: record.client.email,
      phone: record.client.phone,
    },
    items: record.items.map((item) => ({
      id: item.id,
      description: item.description,
      descriptionAr: item.descriptionAr,
      quantity: item.quantity.toString(),
      unitPrice: item.unitPrice.toString(),
      discount: item.discount.toString(),
      taxRate: item.taxRate.toString(),
      taxAmount: item.taxAmount.toString(),
      lineTotal: item.lineTotal.toString(),
    })),
  };

  return <CreditNoteDetail initialCreditNote={serialized} />;
}
