import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { cleanOptionalString, handleApiError } from "@/lib/api-utils";
import { getOrCreateDefaultWorkspace } from "@/lib/workspace";
import {
  buildEmptyPermissions,
  ensureDefaultRoles,
  logActivity,
  mergePermissions,
  normalizePermissions,
} from "@/lib/employees";
import { hashPassword, requireAuthorizedUser } from "@/lib/auth";
import { getSubscriptionQuotas } from "@/lib/system-settings";

function formatSafeUser(u: {
  id: string;
  fullName: string;
  fullNameAr: string | null;
  username: string;
  email: string | null;
  phone: string | null;
  isSuperAdmin: boolean;
  isActive: boolean;
  roleId: string | null;
  role: { id: string; name: string; nameAr: string | null; permissions: unknown } | null;
  employeeId: string | null;
  employee: { id: string; employeeCode: string; fullName: string } | null;
  permissionsOverride: unknown;
  language: string;
  lastLoginAt: Date | null;
  createdAt: Date;
}) {
  const basePerms = u.isSuperAdmin
    ? buildEmptyPermissions(true)
    : u.role
      ? u.role.name === "Administrator"
        ? buildEmptyPermissions(true)
        : normalizePermissions(u.role.permissions)
      : buildEmptyPermissions(false);

  return {
    id: u.id,
    fullName: u.fullName,
    fullNameAr: u.fullNameAr,
    username: u.username,
    email: u.email,
    phone: u.phone,
    isSuperAdmin: u.isSuperAdmin,
    isActive: u.isActive,
    roleId: u.roleId,
    role: u.role ? { id: u.role.id, name: u.role.name, nameAr: u.role.nameAr } : null,
    employeeId: u.employeeId,
    employee: u.employee,
    permissionsOverride: u.permissionsOverride,
    effectivePermissions: u.isSuperAdmin
      ? buildEmptyPermissions(true)
      : mergePermissions(basePerms, u.permissionsOverride),
    language: u.language,
    lastLoginAt: u.lastLoginAt,
    createdAt: u.createdAt,
  };
}

export async function GET() {
  try {
    const auth = await requireAuthorizedUser("employees", "view");
    if (auth.errorResponse) return auth.errorResponse;

    const ws = await getOrCreateDefaultWorkspace();
    const [roles, users, employees] = await Promise.all([
      ensureDefaultRoles(ws.id),
      prisma.user.findMany({
        where: { workspaceId: ws.id },
        include: {
          role: { select: { id: true, name: true, nameAr: true, permissions: true } },
          employee: { select: { id: true, employeeCode: true, fullName: true } },
        },
        orderBy: [{ isSuperAdmin: "desc" }, { createdAt: "desc" }],
      }),
      prisma.employee.findMany({
        where: { workspaceId: ws.id },
        select: {
          id: true,
          employeeCode: true,
          fullName: true,
          fullNameAr: true,
          email: true,
          phone: true,
          roleId: true,
          username: true,
        },
        orderBy: { fullName: "asc" },
      }),
    ]);

    const { subscription, maxUsers } = getSubscriptionQuotas(ws.systemSettings);
    return NextResponse.json({
      users: users.map(formatSafeUser),
      roles: roles.map((r) => ({
        ...r,
        permissions:
          r.name === "Administrator"
            ? buildEmptyPermissions(true)
            : normalizePermissions(r.permissions),
      })),
      employees,
      subscriptionQuota: {
        usersCount: users.length,
        maxUsers,
        planName: subscription.planName,
        planNameAr: subscription.planNameAr,
        additionalUsers: subscription.additionalUsers,
      },
    });
  } catch (error) {
    return handleApiError(error, "Failed to load users");
  }
}

export async function POST(request: NextRequest) {
  try {
    const auth = await requireAuthorizedUser("employees", "create");
    if (auth.errorResponse) return auth.errorResponse;

    const ws = await getOrCreateDefaultWorkspace();
    const { maxUsers, subscription } = getSubscriptionQuotas(ws.systemSettings);
    const currentUsersCount = await prisma.user.count({
      where: { workspaceId: ws.id },
    });
    if (currentUsersCount >= maxUsers) {
      return NextResponse.json(
        {
          error: `User seat limit reached (${currentUsersCount}/${maxUsers} on ${subscription.planName}). Add Additional Users in Settings → Subscription & Plan.`,
          code: "USER_LIMIT_REACHED",
        },
        { status: 403 }
      );
    }

    const body = await request.json();

    const fullName = cleanOptionalString(body.fullName);
    const username = (cleanOptionalString(body.username) || "").toLowerCase();
    const password = typeof body.password === "string" ? body.password : "";

    if (!fullName) {
      return NextResponse.json({ error: "Full name is required." }, { status: 400 });
    }
    if (!username || username.length < 3) {
      return NextResponse.json(
        { error: "Username must be at least 3 characters." },
        { status: 400 }
      );
    }
    if (password.length < 6) {
      return NextResponse.json(
        { error: "Password must be at least 6 characters." },
        { status: 400 }
      );
    }

    const wantSuperAdmin = Boolean(body.isSuperAdmin);
    if (wantSuperAdmin && !auth.user.isSuperAdmin) {
      return NextResponse.json(
        { error: "Only a Super Admin can grant Super Admin privileges." },
        { status: 403 }
      );
    }

    const existing = await prisma.user.findUnique({
      where: { workspaceId_username: { workspaceId: ws.id, username } },
      select: { id: true },
    });
    if (existing) {
      return NextResponse.json(
        { error: "Username is already taken." },
        { status: 409 }
      );
    }

    const employeeId = cleanOptionalString(body.employeeId);
    if (employeeId) {
      const takenEmp = await prisma.user.findUnique({
        where: { employeeId },
        select: { id: true },
      });
      if (takenEmp) {
        return NextResponse.json(
          { error: "This employee is already linked to another user account." },
          { status: 409 }
        );
      }
    }

    const created = await prisma.user.create({
      data: {
        workspaceId: ws.id,
        fullName,
        fullNameAr: cleanOptionalString(body.fullNameAr),
        username,
        email: cleanOptionalString(body.email),
        phone: cleanOptionalString(body.phone),
        passwordHash: hashPassword(password),
        isSuperAdmin: wantSuperAdmin,
        isActive: body.isActive !== false,
        roleId: wantSuperAdmin ? cleanOptionalString(body.roleId) : cleanOptionalString(body.roleId),
        employeeId,
        permissionsOverride:
          body.permissionsOverride && typeof body.permissionsOverride === "object"
            ? (body.permissionsOverride as never)
            : undefined,
        language: cleanOptionalString(body.language) || ws.defaultLanguage || "en",
      },
      include: {
        role: { select: { id: true, name: true, nameAr: true, permissions: true } },
        employee: { select: { id: true, employeeCode: true, fullName: true } },
      },
    });

    if (employeeId) {
      await prisma.employee.update({
        where: { id: employeeId },
        data: {
          username,
          allowSystemAccess: created.isActive,
          roleId: created.roleId,
        },
      });
    }

    await logActivity({
      workspaceId: ws.id,
      module: "EMPLOYEES",
      action: "CREATE",
      entityType: "User",
      entityId: created.id,
      entityLabel: `${created.fullName} (@${created.username})`,
      actorName: auth.user.fullName,
    });

    return NextResponse.json({ user: formatSafeUser(created) }, { status: 201 });
  } catch (error) {
    return handleApiError(error, "Failed to create user");
  }
}
