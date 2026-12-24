import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { handleApiError } from "@/lib/api-utils";
import { getOrCreateDefaultWorkspace } from "@/lib/workspace";
import { requireAuthorizedUser } from "@/lib/auth";
import {
  ensureDefaultRoles,
  logActivity,
  readEmployeeSettings,
} from "@/lib/employees";

export async function GET() {
  try {
    const auth = await requireAuthorizedUser("employees", "view");
    if (auth.errorResponse) return auth.errorResponse;

    const workspace = await getOrCreateDefaultWorkspace();
    const roles = await ensureDefaultRoles(workspace.id);
    const settings = readEmployeeSettings(workspace.employeeSettings);
    return NextResponse.json({ settings, roles });
  } catch (error) {
    return handleApiError(error, "Failed to load employee settings");
  }
}

export async function PUT(request: NextRequest) {
  try {
    const auth = await requireAuthorizedUser("employees", "edit");
    if (auth.errorResponse) return auth.errorResponse;

    const workspace = await getOrCreateDefaultWorkspace();
    const body = await request.json();
    const nextSettings = readEmployeeSettings(body);

    await prisma.workspace.update({
      where: { id: workspace.id },
      data: { employeeSettings: nextSettings as never },
    });

    await logActivity({
      workspaceId: workspace.id,
      module: "EMPLOYEES",
      action: "SETTINGS_UPDATE",
      entityType: "EmployeeSettings",
      entityLabel: "Employee Settings Updated",
    });

    return NextResponse.json({ settings: nextSettings });
  } catch (error) {
    return handleApiError(error, "Failed to save employee settings");
  }
}
