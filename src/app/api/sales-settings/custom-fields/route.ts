import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { cleanOptionalString, handleApiError } from "@/lib/api-utils";
import { getOrCreateDefaultWorkspace } from "@/lib/workspace";
import {
  VALID_CUSTOM_FIELD_TYPES,
  normalizeCustomFieldOptions,
  slugifyFieldKey,
  type CustomFieldType,
  type InvoiceCustomFieldConfig,
} from "@/lib/custom-fields";
import { requireAuthorizedUser } from "@/lib/auth";

function serializeField(record: {
  id: string;
  fieldKey: string;
  fieldType: string;
  label: string;
  labelAr: string | null;
  placeholder: string | null;
  defaultValue: string | null;
  options: Prisma.JsonValue | null;
  required: boolean;
  showOnPrint: boolean;
  sortOrder: number;
}): InvoiceCustomFieldConfig {
  return {
    id: record.id,
    fieldKey: record.fieldKey,
    fieldType: VALID_CUSTOM_FIELD_TYPES.has(record.fieldType)
      ? (record.fieldType as CustomFieldType)
      : "TEXT",
    label: record.label,
    labelAr: record.labelAr,
    placeholder: record.placeholder,
    defaultValue: record.defaultValue,
    options: normalizeCustomFieldOptions(record.options),
    required: record.required,
    showOnPrint: record.showOnPrint,
    sortOrder: record.sortOrder,
  };
}

export async function GET() {
  try {
    const auth = await requireAuthorizedUser("sales", "view");
    if (auth.errorResponse) return auth.errorResponse;

    const workspace = await getOrCreateDefaultWorkspace();
    const fields = await prisma.invoiceCustomField.findMany({
      where: { workspaceId: workspace.id },
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    });

    return NextResponse.json({
      title: workspace.customFieldsTitle || "Invoice More Information",
      titleAr: workspace.customFieldsTitleAr || "معلومات إضافية للفاتورة",
      fields: fields.map(serializeField),
    });
  } catch (error) {
    return handleApiError(error, "Failed to load invoice custom fields");
  }
}

export async function PUT(request: NextRequest) {
  try {
    const auth = await requireAuthorizedUser("sales", "edit");
    if (auth.errorResponse) return auth.errorResponse;

    const workspace = await getOrCreateDefaultWorkspace();
    const body = await request.json();

    const title =
      cleanOptionalString(body.title) ?? "Invoice More Information";
    const titleAr =
      body.titleAr !== undefined
        ? cleanOptionalString(body.titleAr)
        : workspace.customFieldsTitleAr;

    const rawFields: unknown[] = Array.isArray(body.fields) ? body.fields : [];

    const usedKeys = new Set<string>();
    const normalized = rawFields.map((raw, index) => {
      const rec = (raw ?? {}) as Record<string, unknown>;
      const rawType = typeof rec.fieldType === "string" ? rec.fieldType : "TEXT";
      const fieldType = VALID_CUSTOM_FIELD_TYPES.has(rawType)
        ? rawType
        : "TEXT";
      const label =
        cleanOptionalString(rec.label) ?? `Custom Field ${index + 1}`;

      let candidateKey =
        cleanOptionalString(rec.fieldKey) ?? slugifyFieldKey(label, index);
      candidateKey = candidateKey
        .toLowerCase()
        .replace(/[^a-z0-9_]+/g, "_")
        .replace(/^_+|_+$/g, "");
      if (!candidateKey) candidateKey = `field_${index + 1}`;

      let finalKey = candidateKey;
      let suffix = 2;
      while (usedKeys.has(finalKey)) {
        finalKey = `${candidateKey}_${suffix}`;
        suffix += 1;
      }
      usedKeys.add(finalKey);

      const options = normalizeCustomFieldOptions(rec.options);

      return {
        fieldKey: finalKey,
        fieldType,
        label,
        labelAr: cleanOptionalString(rec.labelAr),
        placeholder: cleanOptionalString(rec.placeholder),
        defaultValue: cleanOptionalString(rec.defaultValue),
        options: options.length > 0 ? options : Prisma.JsonNull,
        required: Boolean(rec.required),
        showOnPrint: rec.showOnPrint !== false,
        sortOrder: index,
      };
    });

    const saved = await prisma.$transaction(async (tx) => {
      await tx.workspace.update({
        where: { id: workspace.id },
        data: {
          customFieldsTitle: title,
          customFieldsTitleAr: titleAr,
        },
      });

      await tx.invoiceCustomField.deleteMany({
        where: { workspaceId: workspace.id },
      });

      if (normalized.length > 0) {
        await tx.invoiceCustomField.createMany({
          data: normalized.map((f) => ({
            ...f,
            workspaceId: workspace.id,
          })),
        });
      }

      return tx.invoiceCustomField.findMany({
        where: { workspaceId: workspace.id },
        orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
      });
    });

    return NextResponse.json({
      title,
      titleAr,
      fields: saved.map(serializeField),
    });
  } catch (error) {
    return handleApiError(error, "Failed to save invoice custom fields");
  }
}
