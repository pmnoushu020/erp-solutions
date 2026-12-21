import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import {
  ClientPaymentDetail,
  type ClientPaymentDetailData,
} from "@/components/ClientPaymentDetail";
import { DatabaseAlert } from "@/components/DatabaseAlert";

export const dynamic = "force-dynamic";

interface PageProps {
  params: Promise<{ id: string }>;
}

export default async function ClientPaymentDetailPage({ params }: PageProps) {
  const { id } = await params;

  if (id.startsWith("temp_")) {
    return <ClientPaymentDetail offlineLookupId={id} />;
  }

  let record = null;
  let dbFailed = false;

  try {
    record = await prisma.clientPayment.findUnique({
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

  const serialized: ClientPaymentDetailData = {
    id: record.id,
    paymentNumber: record.paymentNumber,
    status: record.status,
    paymentMethod: record.paymentMethod,
    paymentDate: record.paymentDate.toISOString(),
    currency: record.currency,
    amount: record.amount.toString(),
    referenceNo: record.referenceNo,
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
    },
  };

  return <ClientPaymentDetail initialPayment={serialized} />;
}
