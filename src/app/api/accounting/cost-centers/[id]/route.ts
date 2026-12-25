import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { cleanOptionalString, handleApiError } from "@/lib/api-utils";
import { getOrCreateDefaultWorkspace } from "@/lib/workspace";
import { requireAuthorizedUser } from "@/lib/auth";
import {
  normalizeCostCenterProfile,
  readCostCenterProfiles,
  removeCostCenterProfile,
  writeCostCenterProfile,
} from "@/lib/accounting";
import { logActivity } from "@/lib/employees";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  try {
    const auth = await requireAuthorizedUser("accounting", "edit");
    if (auth.errorResponse) return auth.errorResponse;

    const { id } = await context.params;
    const workspace = await getOrCreateDefaultWorkspace();
    const body = await request.json();

    const existing = await prisma.costCenter.findFirst({
      where: { id, workspaceId: workspace.id },
    });
    if (!existing) {
      return NextResponse.json({ error: "Cost center not found." }, { status: 404 });
    }

    let nextParentId = existing.parentId;
    if (body.parentId !== undefined) {
      const requestedParent = cleanOptionalString(body.parentId);
      if (requestedParent === id) {
        return NextResponse.json(
          { error: "A cost center cannot be its own parent." },
          { status: 400 }
        );
      }
      nextParentId = requestedParent;
    }

    const nextIsActive =
      typeof body.status === "string"
        ? body.status.toUpperCase() !== "INACTIVE"
        : body.isActive !== undefined
          ? Boolean(body.isActive)
          : existing.isActive;

    const existingProfiles = readCostCenterProfiles(workspace.accountingSettings);
    const mergedRaw = {
      ...(existingProfiles[id] ?? {}),
      ...((body.profile && typeof body.profile === "object"
        ? body.profile
        : body) as Record<string, unknown>),
    };
    const nextProfile = normalizeCostCenterProfile(mergedRaw);

    const costCenter = await prisma.costCenter.update({
      where: { id },
      data: {
        code: cleanOptionalString(body.code) ?? existing.code,
        name: cleanOptionalString(body.name) ?? existing.name,
        nameAr:
          body.nameAr !== undefined
            ? cleanOptionalString(body.nameAr)
            : existing.nameAr,
        parentId: nextParentId,
        description:
          body.description !== undefined
            ? cleanOptionalString(body.description)
            : existing.description,
        isActive: nextIsActive,
      },
      include: {
        parent: { select: { id: true, code: true, name: true, nameAr: true } },
      },
    });

    const nextSettings = writeCostCenterProfile(
      workspace.accountingSettings,
      id,
      nextProfile
    );
    await prisma.workspace.update({
      where: { id: workspace.id },
      data: { accountingSettings: nextSettings as never },
    });

    await logActivity({
      workspaceId: workspace.id,
      module: "ACCOUNTING",
      action: "UPDATE",
      entityType: "CostCenter",
      entityId: costCenter.id,
      entityLabel: `${costCenter.code} - ${costCenter.name}`,
      actorName: auth.user.fullName,
    });

    return NextResponse.json({ costCenter: { ...costCenter, profile: nextProfile } });
  } catch (error) {
    return handleApiError(error, "Failed to update cost center");
  }
}

export async function DELETE(_request: NextRequest, context: RouteContext) {
  try {
    const auth = await requireAuthorizedUser("accounting", "delete");
    if (auth.errorResponse) return auth.errorResponse;

    const { id } = await context.params;
    const workspace = await getOrCreateDefaultWorkspace();
    const existing = await prisma.costCenter.findFirst({
      where: { id, workspaceId: workspace.id },
    });
    if (!existing) {
      return NextResponse.json({ error: "Cost center not found." }, { status: 404 });
    }

    await prisma.costCenter.delete({ where: { id } });

    const nextSettings = removeCostCenterProfile(workspace.accountingSettings, id);
    await prisma.workspace.update({
      where: { id: workspace.id },
      data: { accountingSettings: nextSettings as never },
    });

    await logActivity({
      workspaceId: workspace.id,
      module: "ACCOUNTING",
      action: "DELETE",
      entityType: "CostCenter",
      entityId: id,
      entityLabel: `${existing.code} - ${existing.name}`,
      actorName: auth.user.fullName,
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error, "Failed to delete cost center");
  }
}
