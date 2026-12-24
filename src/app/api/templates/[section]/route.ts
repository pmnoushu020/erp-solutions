import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { handleApiError } from "@/lib/api-utils";
import { getOrCreateDefaultWorkspace } from "@/lib/workspace";
import { logActivity } from "@/lib/employees";
import {
  readTemplateSettings,
  type TemplateSettingsPayload,
} from "@/lib/templates";
import { requireAuthorizedUser } from "@/lib/auth";
import { requireAnyAuthorizedUser } from "@/lib/auth-helpers";

interface RouteContext {
  params: Promise<{ section: string }>;
}

const VALID_SECTIONS = new Set<keyof TemplateSettingsPayload>([
  "customPrintable",
  "prefilled",
  "email",
  "terms",
  "files",
  "reminders",
]);

function mapSection(raw: string): keyof TemplateSettingsPayload | null {
  if (raw === "printable-custom") return "customPrintable";
  if (VALID_SECTIONS.has(raw as keyof TemplateSettingsPayload)) {
    return raw as keyof TemplateSettingsPayload;
  }
  return null;
}

export async function GET(_request: NextRequest, context: RouteContext) {
  try {
    const auth = await requireAnyAuthorizedUser([
      ["templates", "view"],
      ["sales", "view"],
      ["purchases", "view"],
      ["finance", "view"],
    ]);
    if (auth.errorResponse) return auth.errorResponse;

    const { section } = await context.params;
    const key = mapSection(section);
    if (!key) {
      return NextResponse.json({ error: "Unknown template section." }, { status: 404 });
    }
    const workspace = await getOrCreateDefaultWorkspace();
    const settings = readTemplateSettings(workspace.templateSettings);
    return NextResponse.json({
      items: settings[key],
      allSections: {
        email: settings.email,
      },
    });
  } catch (error) {
    return handleApiError(error, "Failed to load templates");
  }
}

export async function POST(request: NextRequest, context: RouteContext) {
  try {
    const auth = await requireAuthorizedUser("templates", "create");
    if (auth.errorResponse) return auth.errorResponse;

    const { section } = await context.params;
    const key = mapSection(section);
    if (!key) {
      return NextResponse.json({ error: "Unknown template section." }, { status: 404 });
    }

    const body = await request.json();
    const workspace = await getOrCreateDefaultWorkspace();
    const settings = readTemplateSettings(workspace.templateSettings);
    const id =
      typeof body.id === "string" && body.id.trim()
        ? body.id.trim()
        : `${key}-${Date.now().toString(36)}`;

    const newItem = {
      ...body,
      id,
      createdAt: body.createdAt || new Date().toISOString(),
      uploadedAt: body.uploadedAt || new Date().toISOString(),
    };

    const currentList = settings[key] as unknown as Array<Record<string, unknown>>;
    const nextList = [newItem, ...currentList];
    const nextSettings: TemplateSettingsPayload = {
      ...settings,
      [key]: nextList,
    };

    let nextInvoiceTerms = workspace.defaultInvoiceTerms;
    if (key === "terms" && body.module === "SALES_INVOICE" && body.isDefault) {
      nextInvoiceTerms = String(body.content || "");
    }

    await prisma.workspace.update({
      where: { id: workspace.id },
      data: {
        templateSettings: nextSettings as never,
        ...(key === "terms" && body.module === "SALES_INVOICE" && body.isDefault
          ? { defaultInvoiceTerms: nextInvoiceTerms }
          : {}),
      },
    });

    await logActivity({
      workspaceId: workspace.id,
      module: "TEMPLATES",
      action: "CREATE",
      entityType: key,
      entityId: id,
      entityLabel: String(body.title || body.name || body.fileName || id),
    });

    return NextResponse.json({ item: newItem, items: nextList }, { status: 201 });
  } catch (error) {
    return handleApiError(error, "Failed to create template");
  }
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  try {
    const auth = await requireAuthorizedUser("templates", "edit");
    if (auth.errorResponse) return auth.errorResponse;

    const { section } = await context.params;
    const key = mapSection(section);
    if (!key) {
      return NextResponse.json({ error: "Unknown template section." }, { status: 404 });
    }

    const body = await request.json();
    const id = String(body.id || "").trim();
    if (!id) {
      return NextResponse.json({ error: "Template id is required." }, { status: 400 });
    }

    const workspace = await getOrCreateDefaultWorkspace();
    const settings = readTemplateSettings(workspace.templateSettings);
    const currentList = settings[key] as unknown as Array<Record<string, unknown>>;

    const idx = currentList.findIndex((item) => item.id === id);
    if (idx < 0) {
      return NextResponse.json({ error: "Template not found." }, { status: 404 });
    }

    const updatedItem = { ...currentList[idx], ...body, id };
    const nextList = [...currentList];
    nextList[idx] = updatedItem;

    // If setting a default term/template, unset other defaults for same module when requested
    if (key === "terms" && body.isDefault) {
      const mod = updatedItem.module;
      for (let i = 0; i < nextList.length; i++) {
        if (i !== idx && nextList[i].module === mod) {
          nextList[i] = { ...nextList[i], isDefault: false };
        }
      }
    }

    const nextSettings: TemplateSettingsPayload = {
      ...settings,
      [key]: nextList,
    };

    await prisma.workspace.update({
      where: { id: workspace.id },
      data: {
        templateSettings: nextSettings as never,
        ...(key === "terms" &&
        updatedItem.module === "SALES_INVOICE" &&
        updatedItem.isDefault
          ? { defaultInvoiceTerms: String(updatedItem.content || "") }
          : {}),
      },
    });

    await logActivity({
      workspaceId: workspace.id,
      module: "TEMPLATES",
      action: "UPDATE",
      entityType: key,
      entityId: id,
      entityLabel: String(
        updatedItem.title || updatedItem.name || updatedItem.fileName || id
      ),
    });

    return NextResponse.json({ item: updatedItem, items: nextList });
  } catch (error) {
    return handleApiError(error, "Failed to update template");
  }
}

export async function DELETE(request: NextRequest, context: RouteContext) {
  try {
    const auth = await requireAuthorizedUser("templates", "delete");
    if (auth.errorResponse) return auth.errorResponse;

    const { section } = await context.params;
    const key = mapSection(section);
    if (!key) {
      return NextResponse.json({ error: "Unknown template section." }, { status: 404 });
    }

    const { searchParams } = new URL(request.url);
    const id = (searchParams.get("id") || "").trim();
    if (!id) {
      return NextResponse.json({ error: "Template id is required." }, { status: 400 });
    }

    const workspace = await getOrCreateDefaultWorkspace();
    const settings = readTemplateSettings(workspace.templateSettings);
    const currentList = settings[key] as unknown as Array<Record<string, unknown>>;
    const nextList = currentList.filter((item) => item.id !== id);

    await prisma.workspace.update({
      where: { id: workspace.id },
      data: {
        templateSettings: { ...settings, [key]: nextList } as never,
      },
    });

    return NextResponse.json({ ok: true, items: nextList });
  } catch (error) {
    return handleApiError(error, "Failed to delete template");
  }
}
