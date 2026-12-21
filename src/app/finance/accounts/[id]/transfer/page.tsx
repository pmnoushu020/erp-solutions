import TreasuryTransferView from "@/components/TreasuryTransferView";

export default async function AccountTransferPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <TreasuryTransferView
      defaultFromId={id}
      backHref={`/finance/accounts/${id}`}
    />
  );
}
