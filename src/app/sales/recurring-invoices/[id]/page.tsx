import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import {
  RecurringInvoiceDetail,
  type RecurringInvoiceDetailData,
} from "@/components/RecurringInvoiceDetail";
import { DatabaseAlert } from "@/components/DatabaseAlert";

export const dynamic = "force-dynamic";

interface PageProps {
  params: Promise<{ id: string }>;
}

export default async function RecurringInvoiceDetailPage({ params }: PageProps) {
  const { id } = await params;

  if (id.startsWith("temp_")) {
    return <RecurringInvoiceDetail offlineLookupId={id} />;
  }

  let record = null;
  let dbFailed = false;

  try {
    record = await prisma.recurringInvoice.findUnique({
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

  if (!record) {
    notFound();
  }

  const serialized: RecurringInvoiceDetailData = {
    id: record.id,
    recurringNumber: record.recurringNumber,
    subscriptionName: record.subscriptionName,
    frequency: record.frequency,
    status: record.status,
    startDate: record.startDate.toISOString(),
    nextRunDate: record.nextRunDate.toISOString(),
    endDate: record.endDate ? record.endDate.toISOString() : null,
    currency: record.currency,
    subtotal: record.subtotal.toString(),
    discountAmount: record.discountAmount.toString(),
    taxAmount: record.taxAmount.toString(),
    total: record.total.toString(),
    notes: record.notes,
    terms: record.terms,
    client: {
      id: record.client.id,
      clientCode: record.client.clientCode,
      type: record.client.type,
      name: record.client.name,
      nameAr: record.client.nameAr,
    },
    items: record.items.map((item) => ({
      id: item.id,
      description: item.description,
      descriptionAr: item.descriptionAr,
      quantity: item.quantity.toString(),
      unitPrice: item.unitPrice.toString(),
      discount: item.discount.toString(),
      taxRate: item.taxRate.toString(),
      lineTotal: item.lineTotal.toString(),
    })),
  };

  return <RecurringInvoiceDetail initialRecurring={serialized} />;
}
