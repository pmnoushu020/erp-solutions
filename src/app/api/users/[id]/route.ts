import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { cleanOptionalString, handleApiError } from "@/lib/api-utils";
import { logActivity } from "@/lib/employees";
import { hashPassword, requireAuthorizedUser } from "@/lib/auth";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  try {
    const auth = await requireAuthorizedUser("employees", "edit");
    if (auth.errorResponse) return auth.errorResponse;

    const { id } = await context.params;
    const existing = await prisma.user.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "User not found." }, { status: 404 });
    }

    const body = await request.json();

    if (
      typeof body.isSuperAdmin === "boolean" &&
      body.isSuperAdmin !== existing.isSuperAdmin &&
      !auth.user.isSuperAdmin
    ) {
      return NextResponse.json(
        { error: "Only a Super Admin can change Super Admin status." },
        { status: 403 }
      );
    }

    if (existing.id === auth.user.id && body.isActive === false) {
      return NextResponse.json(
        { error: "You cannot suspend your own active account." },
        { status: 400 }
      );
    }

    const removingAdmin =
      existing.isSuperAdmin &&
      (body.isSuperAdmin === false || body.isActive === false);
    if (removingAdmin) {
      const otherAdmins = await prisma.user.count({
        where: {
          workspaceId: existing.workspaceId,
          isSuperAdmin: true,
          isActive: true,
          id: { not: existing.id },
        },
      });
      if (otherAdmins === 0) {
        return NextResponse.json(
          { error: "At least one active Super Admin must remain." },
          { status: 400 }
        );
      }
    }

    const newUsername =
      body.username !== undefined
        ? (cleanOptionalString(body.username) || "").toLowerCase()
        : existing.username;
    if (!newUsername || newUsername.length < 3) {
      return NextResponse.json(
        { error: "Username must be at least 3 characters." },
        { status: 400 }
      );
    }

    if (newUsername !== existing.username) {
      const dup = await prisma.user.findUnique({
        where: {
          workspaceId_username: {
            workspaceId: existing.workspaceId,
            username: newUsername,
          },
        },
        select: { id: true },
      });
      if (dup) {
        return NextResponse.json(
          { error: "Username is already taken." },
          { status: 409 }
        );
      }
    }

    const nextEmployeeId =
      body.employeeId !== undefined
        ? cleanOptionalString(body.employeeId)
        : existing.employeeId;
    if (nextEmployeeId && nextEmployeeId !== existing.employeeId) {
      const takenEmp = await prisma.user.findUnique({
        where: { employeeId: nextEmployeeId },
        select: { id: true },
      });
      if (takenEmp) {
        return NextResponse.json(
          { error: "This employee is already linked to another user." },
          { status: 409 }
        );
      }
    }

    let passwordHash = existing.passwordHash;
    if (typeof body.newPassword === "string" && body.newPassword.length > 0) {
      if (body.newPassword.length < 6) {
        return NextResponse.json(
          { error: "New password must be at least 6 characters." },
          { status: 400 }
        );
      }
      passwordHash = hashPassword(body.newPassword);
    }

    const updated = await prisma.user.update({
      where: { id },
      data: {
        fullName: cleanOptionalString(body.fullName) ?? existing.fullName,
        fullNameAr:
          body.fullNameAr !== undefined
            ? cleanOptionalString(body.fullNameAr)
            : existing.fullNameAr,
        username: newUsername,
        email: body.email !== undefined ? cleanOptionalString(body.email) : existing.email,
        phone: body.phone !== undefined ? cleanOptionalString(body.phone) : existing.phone,
        passwordHash,
        isSuperAdmin:
          typeof body.isSuperAdmin === "boolean"
            ? body.isSuperAdmin
            : existing.isSuperAdmin,
        isActive:
          typeof body.isActive === "boolean" ? body.isActive : existing.isActive,
        roleId:
          body.roleId !== undefined ? cleanOptionalString(body.roleId) : existing.roleId,
        employeeId: nextEmployeeId,
        ...(body.permissionsOverride !== undefined
          ? {
              permissionsOverride:
                body.permissionsOverride === null
                  ? Prisma.DbNull
                  : (body.permissionsOverride as Prisma.InputJsonValue),
            }
          : {}),
        language: cleanOptionalString(body.language) ?? existing.language,
      },
      include: {
        role: { select: { id: true, name: true, nameAr: true } },
        employee: { select: { id: true, employeeCode: true, fullName: true } },
      },
    });

    await logActivity({
      workspaceId: existing.workspaceId,
      module: "EMPLOYEES",
      action: "UPDATE",
      entityType: "User",
      entityId: updated.id,
      entityLabel: `${updated.fullName} (@${updated.username})`,
      actorName: auth.user.fullName,
    });

    return NextResponse.json({
      user: {
        id: updated.id,
        fullName: updated.fullName,
        fullNameAr: updated.fullNameAr,
        username: updated.username,
        email: updated.email,
        phone: updated.phone,
        isSuperAdmin: updated.isSuperAdmin,
        isActive: updated.isActive,
        roleId: updated.roleId,
        role: updated.role,
        employeeId: updated.employeeId,
        employee: updated.employee,
        language: updated.language,
      },
    });
  } catch (error) {
    return handleApiError(error, "Failed to update user");
  }
}

export async function DELETE(_request: NextRequest, context: RouteContext) {
  try {
    const auth = await requireAuthorizedUser("employees", "delete");
    if (auth.errorResponse) return auth.errorResponse;

    const { id } = await context.params;
    if (id === auth.user.id) {
      return NextResponse.json(
        { error: "You cannot delete your own currently logged-in account." },
        { status: 400 }
      );
    }

    const existing = await prisma.user.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "User not found." }, { status: 404 });
    }

    if (existing.isSuperAdmin) {
      const otherAdmins = await prisma.user.count({
        where: {
          workspaceId: existing.workspaceId,
          isSuperAdmin: true,
          isActive: true,
          id: { not: existing.id },
        },
      });
      if (otherAdmins === 0) {
        return NextResponse.json(
          { error: "Cannot delete the last Super Admin user." },
          { status: 400 }
        );
      }
    }

    await prisma.user.delete({ where: { id } });

    await logActivity({
      workspaceId: existing.workspaceId,
      module: "EMPLOYEES",
      action: "DELETE",
      entityType: "User",
      entityId: existing.id,
      entityLabel: `${existing.fullName} (@${existing.username})`,
      actorName: auth.user.fullName,
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error, "Failed to delete user");
  }
}
