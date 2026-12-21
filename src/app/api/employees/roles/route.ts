import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  cleanOptionalString,
  handleApiError,
} from "@/lib/api-utils";
import { getOrCreateDefaultWorkspace } from "@/lib/workspace";
import {
  buildEmptyPermissions,
  ensureDefaultRoles,
  logActivity,
  normalizePermissions,
} from "@/lib/employees";
import { requireAuthorizedUser } from "@/lib/auth";

export async function GET() {
  try {
    const auth = await requireAuthorizedUser("employees", "view");
    if (auth.errorResponse) return auth.errorResponse;

    const workspace = await getOrCreateDefaultWorkspace();
    await ensureDefaultRoles(workspace.id);

    const roles = await prisma.employeeRole.findMany({
      where: { workspaceId: workspace.id },
      include: {
        _count: { select: { employees: true, users: true } },
      },
      orderBy: [{ isSystem: "desc" }, { createdAt: "asc" }],
    });

    return NextResponse.json({
      roles: roles.map((r) => ({
        ...r,
        permissions:
          r.name === "Administrator"
            ? buildEmptyPermissions(true)
            : normalizePermissions(r.permissions),
        employeeCount: r._count.employees,
        userCount: r._count.users,
      })),
    });
  } catch (error) {
    return handleApiError(error, "Failed to load employee roles");
  }
}

export async function POST(request: NextRequest) {
  try {
    const auth = await requireAuthorizedUser("employees", "create");
    if (auth.errorResponse) return auth.errorResponse;

    const workspace = await getOrCreateDefaultWorkspace();
    const body = await request.json();
    const name = cleanOptionalString(body.name);

    if (!name) {
      return NextResponse.json(
        { error: "Role name is required." },
        { status: 400 }
      );
    }

    const permissions = normalizePermissions(body.permissions);

    const role = await prisma.employeeRole.create({
      data: {
        workspaceId: workspace.id,
        name,
        nameAr: cleanOptionalString(body.nameAr),
        description: cleanOptionalString(body.description),
        isSystem: false,
        isActive: typeof body.isActive === "boolean" ? body.isActive : true,
        permissions: permissions as never,
      },
    });

    await logActivity({
      workspaceId: workspace.id,
      module: "EMPLOYEES",
      action: "CREATE",
      entityType: "EmployeeRole",
      entityId: role.id,
      entityLabel: role.name,
    });

    return NextResponse.json(
      { role: { ...role, permissions, employeeCount: 0 } },
      { status: 201 }
    );
  } catch (error) {
    return handleApiError(error, "Failed to create employee role");
  }
}
