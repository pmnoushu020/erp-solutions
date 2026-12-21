import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  buildEmptyPermissions,
  mergePermissions,
  normalizePermissions,
  type ActionKey,
  type ModuleKey,
} from "@/lib/employees";
import {
  SESSION_COOKIE_NAME,
  SESSION_TTL_SECONDS,
  signSessionToken,
  verifySessionToken,
  userCan,
  type ClientAuthUser,
} from "@/lib/auth-shared";

export function hashPassword(plain: string): string {
  const salt = randomBytes(16).toString("hex");
  const derived = scryptSync(plain, salt, 64).toString("hex");
  return `scrypt$${salt}$${derived}`;
}

export function verifyPassword(plain: string, stored: string): boolean {
  if (!stored || !stored.startsWith("scrypt$")) return false;
  const [, salt, expectedHex] = stored.split("$");
  if (!salt || !expectedHex) return false;
  try {
    const derived = scryptSync(plain, salt, 64);
    const expected = Buffer.from(expectedHex, "hex");
    if (derived.length !== expected.length) return false;
    return timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

export async function attachSessionCookie(
  response: NextResponse,
  user: { id: string; workspaceId: string; username: string }
) {
  const exp = Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS;
  const token = await signSessionToken({
    userId: user.id,
    workspaceId: user.workspaceId,
    username: user.username,
    exp,
  });

  response.cookies.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
    secure: process.env.NODE_ENV === "production",
  });
}

export function clearSessionCookie(response: NextResponse) {
  response.cookies.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
}

export async function getCurrentUser(): Promise<ClientAuthUser | null> {
  const cookieStore = await cookies();
  const raw = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  const payload = await verifySessionToken(raw);
  if (!payload) return null;

  const user = await prisma.user.findUnique({
    where: { id: payload.userId },
    include: { role: true },
  });
  if (!user || !user.isActive) return null;
  if (user.role && !user.role.isActive && !user.isSuperAdmin) return null;

  const permissions = user.isSuperAdmin
    ? buildEmptyPermissions(true)
    : mergePermissions(
        user.role
          ? user.role.name === "Administrator"
            ? buildEmptyPermissions(true)
            : normalizePermissions(user.role.permissions)
          : buildEmptyPermissions(false),
        user.permissionsOverride
      );

  return {
    id: user.id,
    workspaceId: user.workspaceId,
    fullName: user.fullName,
    fullNameAr: user.fullNameAr,
    username: user.username,
    email: user.email,
    phone: user.phone,
    isSuperAdmin: user.isSuperAdmin,
    isActive: user.isActive,
    roleId: user.roleId,
    roleName: user.role?.name ?? (user.isSuperAdmin ? "Super Admin" : null),
    roleNameAr: user.role?.nameAr ?? (user.isSuperAdmin ? "مدير عام" : null),
    employeeId: user.employeeId,
    language: user.language,
    permissions,
  };
}

export async function requireAuthorizedUser(
  moduleKey?: ModuleKey,
  action: ActionKey = "view"
): Promise<
  | { user: ClientAuthUser; errorResponse: null }
  | { user: null; errorResponse: NextResponse }
> {
  const user = await getCurrentUser();
  if (!user) {
    return {
      user: null,
      errorResponse: NextResponse.json(
        { error: "Authentication required." },
        { status: 401 }
      ),
    };
  }
  if (moduleKey && !userCan(user, moduleKey, action)) {
    return {
      user: null,
      errorResponse: NextResponse.json(
        { error: `Access denied for ${moduleKey}:${action}` },
        { status: 403 }
      ),
    };
  }
  return { user, errorResponse: null };
}
