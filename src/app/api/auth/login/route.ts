import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { cleanOptionalString, handleApiError } from "@/lib/api-utils";
import { getOrCreateDefaultWorkspace } from "@/lib/workspace";
import { logActivity } from "@/lib/employees";
import { attachSessionCookie, verifyPassword } from "@/lib/auth";
import {
  checkLoginRateLimit,
  clearLoginFailures,
  recordLoginFailure,
} from "@/lib/rate-limit";

function getClientIp(request: NextRequest): string {
  const fwd = request.headers.get("x-forwarded-for");
  if (fwd) return fwd.split(",")[0].trim() || "unknown";
  return request.headers.get("x-real-ip")?.trim() || "unknown";
}

export async function POST(request: NextRequest) {
  try {
    const ws = await getOrCreateDefaultWorkspace();
    const body = await request.json();
    const identifier = (cleanOptionalString(body.identifier) || "").toLowerCase();
    const password = typeof body.password === "string" ? body.password : "";

    if (!identifier || !password) {
      return NextResponse.json(
        { error: "Username/email and password are required." },
        { status: 400 }
      );
    }

    const rateKey = `${getClientIp(request)}:${identifier}`;
    const limit = checkLoginRateLimit(rateKey);
    if (!limit.allowed) {
      const mins = Math.ceil(limit.retryAfterSeconds / 60);
      return NextResponse.json(
        {
          error: `Too many failed login attempts. Try again in ${mins} minute(s).`,
        },
        {
          status: 429,
          headers: { "Retry-After": String(limit.retryAfterSeconds) },
        }
      );
    }

    const user = await prisma.user.findFirst({
      where: {
        workspaceId: ws.id,
        OR: [
          { username: { equals: identifier, mode: "insensitive" } },
          { email: { equals: identifier, mode: "insensitive" } },
        ],
      },
      include: { role: { select: { id: true, name: true, isActive: true } } },
    });

    if (!user || !verifyPassword(password, user.passwordHash)) {
      const fail = recordLoginFailure(rateKey);
      if (fail.locked) {
        return NextResponse.json(
          {
            error: "Too many failed login attempts. Account sign-in temporarily locked for 15 minutes.",
          },
          {
            status: 429,
            headers: { "Retry-After": String(fail.retryAfterSeconds) },
          }
        );
      }
      return NextResponse.json(
        { error: "Invalid username or password." },
        { status: 401 }
      );
    }

    clearLoginFailures(rateKey);

    if (!user.isActive) {
      return NextResponse.json(
        { error: "This user account has been suspended. Contact your administrator." },
        { status: 403 }
      );
    }

    if (user.role && !user.role.isActive && !user.isSuperAdmin) {
      return NextResponse.json(
        { error: "Assigned role is currently disabled." },
        { status: 403 }
      );
    }

    await prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    });

    await logActivity({
      workspaceId: ws.id,
      module: "AUTH",
      action: "LOGIN",
      entityType: "User",
      entityId: user.id,
      entityLabel: `${user.fullName} (@${user.username})`,
      actorName: user.fullName,
    });

    const response = NextResponse.json({
      ok: true,
      user: {
        id: user.id,
        fullName: user.fullName,
        username: user.username,
        email: user.email,
        isSuperAdmin: user.isSuperAdmin,
        roleName: user.role?.name ?? null,
      },
    });
    await attachSessionCookie(response, user);
    return response;
  } catch (error) {
    return handleApiError(error, "Failed to sign in");
  }
}
