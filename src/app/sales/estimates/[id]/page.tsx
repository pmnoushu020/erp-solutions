import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import {
  EstimateDetail,
  type EstimateDetailData,
} from "@/components/EstimateDetail";
import { DatabaseAlert } from "@/components/DatabaseAlert";

export const dynamic = "force-dynamic";

interface PageProps {
  params: Promise<{ id: string }>;
}

export default async function EstimateDetailPage({ params }: PageProps) {
  const { id } = await params;

  if (id.startsWith("temp_")) {
    return <EstimateDetail offlineLookupId={id} />;
  }

  let estimateRecord = null;
  let dbFailed = false;

  try {
    estimateRecord = await prisma.estimate.findUnique({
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

  if (!estimateRecord) {
    notFound();
  }

  const serialized: EstimateDetailData = {
    id: estimateRecord.id,
    estimateNumber: estimateRecord.estimateNumber,
    status: estimateRecord.status,
    issueDate: estimateRecord.issueDate.toISOString(),
    expiryDate: estimateRecord.expiryDate.toISOString(),
    currency: estimateRecord.currency,
    taxRate: estimateRecord.taxRate.toString(),
    discountType: estimateRecord.discountType,
    discountValue: estimateRecord.discountValue.toString(),
    subtotal: estimateRecord.subtotal.toString(),
    discountAmount: estimateRecord.discountAmount.toString(),
    taxAmount: estimateRecord.taxAmount.toString(),
    total: estimateRecord.total.toString(),
    notes: estimateRecord.notes,
    terms: estimateRecord.terms,
    convertedInvoiceId: estimateRecord.convertedInvoiceId,
    client: {
      id: estimateRecord.client.id,
      clientCode: estimateRecord.client.clientCode,
      type: estimateRecord.client.type,
      name: estimateRecord.client.name,
      nameAr: estimateRecord.client.nameAr,
      contactPerson: estimateRecord.client.contactPerson,
      nationalId: estimateRecord.client.nationalId,
      vatNumber: estimateRecord.client.vatNumber,
      crNumber: estimateRecord.client.crNumber,
      address: estimateRecord.client.address,
      city: estimateRecord.client.city,
      country: estimateRecord.client.country,
      postalCode: estimateRecord.client.postalCode,
      email: estimateRecord.client.email,
      phone: estimateRecord.client.phone,
    },
    items: estimateRecord.items.map((item) => ({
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

  return <EstimateDetail initialEstimate={serialized} />;
}
