import { JournalEntryForm } from "@/components/JournalEntryForm";

export default async function EditJournalEntryPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <JournalEntryForm entryId={id} />;
}
