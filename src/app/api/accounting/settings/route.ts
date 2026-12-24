import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { handleApiError } from "@/lib/api-utils";
import { getOrCreateDefaultWorkspace } from "@/lib/workspace";
import { readAccountingSettings } from "@/lib/accounting";
import { requireAuthorizedUser } from "@/lib/auth";

export async function GET() {
  try {
    const auth = await requireAuthorizedUser("accounting", "view");
    if (auth.errorResponse) return auth.errorResponse;

    const workspace = await getOrCreateDefaultWorkspace();
    const settings = readAccountingSettings(workspace.accountingSettings);
    return NextResponse.json({ settings });
  } catch (error) {
    return handleApiError(error, "Failed to load accounting settings");
  }
}

async function saveAccountingSettings(request: NextRequest) {
  try {
    const workspace = await getOrCreateDefaultWorkspace();
    const body = await request.json();
    const existingRoot =
      workspace.accountingSettings &&
      typeof workspace.accountingSettings === "object" &&
      !Array.isArray(workspace.accountingSettings)
        ? (workspace.accountingSettings as Record<string, unknown>)
        : {};
    const current = readAccountingSettings(workspace.accountingSettings);
    const incoming = body?.settings ?? body;

    const merged = readAccountingSettings({
      journalConfig: {
        ...current.journalConfig,
        ...(incoming?.journalConfig ?? {}),
      },
      generalConfig: {
        ...current.generalConfig,
        ...(incoming?.generalConfig ?? {}),
      },
    });

    await prisma.workspace.update({
      where: { id: workspace.id },
      data: {
        accountingSettings: {
          ...existingRoot,
          ...merged,
        } as unknown as object,
      },
    });

    return NextResponse.json({ settings: merged });
  } catch (error) {
    return handleApiError(error, "Failed to save accounting settings");
  }
}

export const PATCH = saveAccountingSettings;
export const PUT = saveAccountingSettings;
