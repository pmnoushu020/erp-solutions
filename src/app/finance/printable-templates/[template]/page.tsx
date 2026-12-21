import { PrintableTemplateEditor } from "@/components/PrintableTemplateEditor";

export default async function FinancePrintableTemplateDetailPage({
  params,
}: {
  params: Promise<{ template: string }>;
}) {
  const { template } = await params;
  return (
    <PrintableTemplateEditor
      templateKey={template}
      backHref="/finance/printable-templates"
    />
  );
}
