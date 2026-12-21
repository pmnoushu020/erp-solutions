import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import {
  RefundReceiptDetail,
  type RefundReceiptDetailData,
} from "@/components/RefundReceiptDetail";
import { DatabaseAlert } from "@/components/DatabaseAlert";

export const dynamic = "force-dynamic";

interface PageProps {
  params: Promise<{ id: string }>;
}

export default async function RefundReceiptDetailPage({ params }: PageProps) {
  const { id } = await params;

  if (id.startsWith("temp_")) {
    return <RefundReceiptDetail offlineLookupId={id} />;
  }

  let record = null;
  let dbFailed = false;

  try {
    record = await prisma.refundReceipt.findUnique({
      where: { id },
      include: {
        client: true,
        invoice: { select: { id: true, invoiceNumber: true } },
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

  const serialized: RefundReceiptDetailData = {
    id: record.id,
    refundNumber: record.refundNumber,
    paymentStatus: record.paymentStatus,
    paymentMethod: record.paymentMethod,
    refundDate: record.refundDate.toISOString(),
    currency: record.currency,
    amount: record.amount.toString(),
    referenceNo: record.referenceNo,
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
      email: record.client.email,
      phone: record.client.phone,
    },
  };

  return <RefundReceiptDetail initialRefund={serialized} />;
}
