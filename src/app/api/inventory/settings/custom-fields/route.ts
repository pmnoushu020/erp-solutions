import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { handleApiError } from "@/lib/api-utils";
import { getOrCreateDefaultWorkspace } from "@/lib/workspace";
import { requireAuthorizedUser } from "@/lib/auth";

const DEFAULT_TITLE = "Inventory More Information";
const DEFAULT_TITLE_AR = "معلومات إضافية للمخزون";

function readBuilderConfig(inventorySettings: unknown) {
  const all =
    inventorySettings &&
    typeof inventorySettings === "object" &&
    !Array.isArray(inventorySettings)
      ? (inventorySettings as Record<string, unknown>)
      : {};
  const raw =
    all.customFieldsBuilder &&
    typeof all.customFieldsBuilder === "object" &&
    !Array.isArray(all.customFieldsBuilder)
      ? (all.customFieldsBuilder as Record<string, unknown>)
      : {};

  return {
    title:
      typeof raw.title === "string" && raw.title.trim()
        ? raw.title
        : DEFAULT_TITLE,
    titleAr:
      typeof raw.titleAr === "string" && raw.titleAr.trim()
        ? raw.titleAr
        : DEFAULT_TITLE_AR,
    fields: Array.isArray(raw.fields) ? raw.fields : [],
  };
}

export async function GET() {
  try {
    const auth = await requireAuthorizedUser("inventory", "view");
    if (auth.errorResponse) return auth.errorResponse;

    const workspace = await getOrCreateDefaultWorkspace();
    const config = readBuilderConfig(workspace.inventorySettings);
    return NextResponse.json(config);
  } catch (error) {
    return handleApiError(error, "Failed to load inventory custom fields");
  }
}

export async function PUT(request: NextRequest) {
  try {
    const auth = await requireAuthorizedUser("inventory", "edit");
    if (auth.errorResponse) return auth.errorResponse;

    const body = await request.json();
    const workspace = await getOrCreateDefaultWorkspace();

    const currentAll =
      workspace.inventorySettings &&
      typeof workspace.inventorySettings === "object" &&
      !Array.isArray(workspace.inventorySettings)
        ? (workspace.inventorySettings as Record<string, unknown>)
        : {};

    const title =
      typeof body.title === "string" && body.title.trim()
        ? body.title.trim()
        : DEFAULT_TITLE;
    const titleAr =
      typeof body.titleAr === "string" && body.titleAr.trim()
        ? body.titleAr.trim()
        : null;
    const rawFields = Array.isArray(body.fields) ? body.fields : [];

    const fields = rawFields.map((f: Record<string, unknown>, idx: number) => ({
      id:
        typeof f.id === "string" && f.id.trim()
          ? f.id.trim()
          : `inv_cf_${Date.now().toString(36)}_${idx}`,
      fieldKey:
        typeof f.fieldKey === "string" && f.fieldKey.trim()
          ? f.fieldKey.trim()
          : `field_${idx + 1}`,
      fieldType:
        typeof f.fieldType === "string" && f.fieldType.trim()
          ? f.fieldType.trim()
          : "TEXT",
      label:
        typeof f.label === "string" && f.label.trim()
          ? f.label.trim()
          : `Custom Field ${idx + 1}`,
      labelAr:
        typeof f.labelAr === "string" && f.labelAr.trim()
          ? f.labelAr.trim()
          : null,
      placeholder:
        typeof f.placeholder === "string" && f.placeholder.trim()
          ? f.placeholder.trim()
          : null,
      defaultValue:
        typeof f.defaultValue === "string" && f.defaultValue.trim()
          ? f.defaultValue.trim()
          : null,
      options: Array.isArray(f.options) ? f.options : [],
      required: Boolean(f.required),
      showOnPrint: f.showOnPrint !== false,
      sortOrder: idx,
    }));

    const nextConfig = { title, titleAr, fields };

    await prisma.workspace.update({
      where: { id: workspace.id },
      data: {
        inventorySettings: {
          ...currentAll,
          customFieldsBuilder: nextConfig,
        } as unknown as object,
      },
    });

    return NextResponse.json(nextConfig);
  } catch (error) {
    return handleApiError(error, "Failed to save inventory custom fields");
  }
}
