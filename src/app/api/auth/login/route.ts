import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { cleanOptionalString, handleApiError } from "@/lib/api-utils";
import { evaluateWorkspaceLicense, isPlatformOwnerRecord } from "@/lib/workspace";
import { ensurePlatformOwnerSeeded } from "@/lib/platform-admin";
import { logActivity } from "@/lib/employees";
import { attachSessionCookie, verifyPassword } from "@/lib/auth";
import { ACTIVE_WORKSPACE_COOKIE_NAME } from "@/lib/auth-shared";
import { readWorkspaceCountryProfile } from "@/lib/country-presets";
import {
  checkLoginRateLimit,
  clearLoginFailures,
  recordLoginFailure,
} from "@/lib/rate-limit";

export async function GET(request: NextRequest) {
  try {
    const company = cleanOptionalString(
      request.nextUrl.searchParams.get("company") ||
        request.nextUrl.searchParams.get("code")
    )?.toLowerCase();

    if (!company) {
      return NextResponse.json({ found: false });
    }

    const ws = await prisma.workspace.findUnique({
      where: { slug: company },
      select: {
        slug: true,
        name: true,
        nameAr: true,
        defaultCurrency: true,
        systemSettings: true,
      },
    });

    if (!ws) {
      return NextResponse.json({ found: false, slug: company });
    }

    const country = readWorkspaceCountryProfile(
      ws.systemSettings,
      ws.defaultCurrency
    );

    return NextResponse.json({
      found: true,
      slug: ws.slug,
      name: ws.name,
      nameAr: ws.nameAr,
      countryCode: country.code,
      arabicEnabled: country.arabicEnabled,
    });
  } catch (error) {
    return handleApiError(error, "Failed to look up company portal");
  }
}

function getClientIp(request: NextRequest): string {
  const fwd = request.headers.get("x-forwarded-for");
  if (fwd) return fwd.split(",")[0].trim() || "unknown";
  return request.headers.get("x-real-ip")?.trim() || "unknown";
}

export async function POST(request: NextRequest) {
  try {
    await ensurePlatformOwnerSeeded();

    const body = await request.json();
    const identifier = (cleanOptionalString(body.identifier) || "").toLowerCase();
    const companyCode = (cleanOptionalString(body.companyCode) || "").toLowerCase();
    const password = typeof body.password === "string" ? body.password : "";

    if (!identifier || !password) {
      return NextResponse.json(
        { error: "Username/email and password are required." },
        { status: 400 }
      );
    }

    const rateKey = `${getClientIp(request)}:${companyCode}:${identifier}`;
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

    const candidates = await prisma.user.findMany({
      where: {
        ...(companyCode ? { workspace: { slug: companyCode } } : {}),
        OR: [
          { username: { equals: identifier, mode: "insensitive" } },
          { email: { equals: identifier, mode: "insensitive" } },
        ],
      },
      include: {
        role: { select: { id: true, name: true, isActive: true } },
        workspace: {
          select: { id: true, slug: true, name: true, systemSettings: true },
        },
      },
    });

    const user = candidates.find((c) => verifyPassword(password, c.passwordHash)) ?? null;

    if (!user) {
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
        { error: "Invalid username, company code, or password." },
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

    const isPlatformOwner = isPlatformOwnerRecord({
      username: user.username,
      isSuperAdmin: user.isSuperAdmin,
      workspace: user.workspace,
    });

    if (!isPlatformOwner) {
      const license = evaluateWorkspaceLicense(user.workspace.systemSettings);
      if (!license.allowed) {
        return NextResponse.json(
          { error: license.reason || "Company license is inactive." },
          { status: 403 }
        );
      }
    }

    await prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    });

    await logActivity({
      workspaceId: user.workspaceId,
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
        workspaceId: user.workspaceId,
        workspaceSlug: user.workspace.slug,
        workspaceName: user.workspace.name,
        fullName: user.fullName,
        username: user.username,
        email: user.email,
        isSuperAdmin: user.isSuperAdmin,
        isPlatformOwner,
        roleName: user.role?.name ?? null,
      },
    });
    await attachSessionCookie(response, user);
    response.cookies.set(ACTIVE_WORKSPACE_COOKIE_NAME, "", {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 0,
    });
    return response;
  } catch (error) {
    return handleApiError(error, "Failed to sign in");
  }
}
