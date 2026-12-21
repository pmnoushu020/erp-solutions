import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { cleanOptionalString, handleApiError } from "@/lib/api-utils";
import { logActivity, normalizePermissions } from "@/lib/employees";
import { requireAuthorizedUser } from "@/lib/auth";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  try {
    const auth = await requireAuthorizedUser("employees", "edit");
    if (auth.errorResponse) return auth.errorResponse;

    const { id } = await context.params;
    const existing = await prisma.employeeRole.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "Role not found." }, { status: 404 });
    }

    const body = await request.json();
    const permissions =
      body.permissions !== undefined
        ? normalizePermissions(body.permissions)
        : normalizePermissions(existing.permissions);

    const updated = await prisma.employeeRole.update({
      where: { id },
      data: {
        name: cleanOptionalString(body.name) ?? existing.name,
        nameAr:
          body.nameAr !== undefined ? cleanOptionalString(body.nameAr) : existing.nameAr,
        description:
          body.description !== undefined
            ? cleanOptionalString(body.description)
            : existing.description,
        isActive: typeof body.isActive === "boolean" ? body.isActive : existing.isActive,
        permissions: permissions as never,
      },
      include: { _count: { select: { employees: true } } },
    });

    await logActivity({
      workspaceId: existing.workspaceId,
      module: "EMPLOYEES",
      action: "UPDATE",
      entityType: "EmployeeRole",
      entityId: updated.id,
      entityLabel: updated.name,
    });

    return NextResponse.json({
      role: {
        ...updated,
        permissions,
        employeeCount: updated._count.employees,
      },
    });
  } catch (error) {
    return handleApiError(error, "Failed to update employee role");
  }
}

export async function DELETE(_request: NextRequest, context: RouteContext) {
  try {
    const auth = await requireAuthorizedUser("employees", "delete");
    if (auth.errorResponse) return auth.errorResponse;

    const { id } = await context.params;
    const existing = await prisma.employeeRole.findUnique({
      where: { id },
      include: { _count: { select: { employees: true, users: true } } },
    });
    if (!existing) {
      return NextResponse.json({ error: "Role not found." }, { status: 404 });
    }
    if (existing.isSystem) {
      return NextResponse.json(
        { error: "Built-in system roles cannot be deleted." },
        { status: 400 }
      );
    }
    if (existing._count.employees > 0 || existing._count.users > 0) {
      return NextResponse.json(
        { error: "Reassign employees and users before deleting this role." },
        { status: 400 }
      );
    }

    await prisma.employeeRole.delete({ where: { id } });

    await logActivity({
      workspaceId: existing.workspaceId,
      module: "EMPLOYEES",
      action: "DELETE",
      entityType: "EmployeeRole",
      entityId: existing.id,
      entityLabel: existing.name,
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error, "Failed to delete employee role");
  }
}
