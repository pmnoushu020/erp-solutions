import { PrintableTemplateEditor } from "@/components/PrintableTemplateEditor";

export default async function TemplatesPrintableDetailPage({
  params,
}: {
  params: Promise<{ template: string }>;
}) {
  const { template } = await params;
  return (
    <PrintableTemplateEditor
      templateKey={template}
      backHref="/templates/printable"
    />
  );
}
