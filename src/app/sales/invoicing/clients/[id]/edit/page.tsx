import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { ClientForm, type ClientRecord } from "@/components/ClientForm";
import { OfflineClientEdit } from "@/components/OfflineClientEdit";
import { DatabaseAlert } from "@/components/DatabaseAlert";

export const dynamic = "force-dynamic";

interface PageProps {
  params: Promise<{ id: string }>;
}

export default async function EditClientPage({ params }: PageProps) {
  const { id } = await params;

  if (id.startsWith("temp_")) {
    return <OfflineClientEdit clientId={id} />;
  }

  let client = null;
  let dbFailed = false;

  try {
    client = await prisma.client.findUnique({
      where: { id },
    });
  } catch {
    dbFailed = true;
  }

  if (dbFailed) {
    return <DatabaseAlert />;
  }

  if (!client) {
    notFound();
  }

  const serialized: ClientRecord = {
    id: client.id,
    clientCode: client.clientCode,
    type: client.type === "INDIVIDUAL" ? "INDIVIDUAL" : "BUSINESS",
    name: client.name,
    nameAr: client.nameAr,
    contactPerson: client.contactPerson,
    nationalId: client.nationalId,
    email: client.email,
    phone: client.phone,
    vatNumber: client.vatNumber,
    crNumber: client.crNumber,
    address: client.address,
    city: client.city,
    country: client.country,
    postalCode: client.postalCode,
    currency: client.currency,
    paymentTerms: client.paymentTerms,
    notes: client.notes,
  };

  return <ClientForm mode="edit" initialData={serialized} />;
}
