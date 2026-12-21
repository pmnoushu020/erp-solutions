import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { cleanOptionalString, handleApiError } from "@/lib/api-utils";
import { getOrCreateDefaultWorkspace } from "@/lib/workspace";
import { ensureDefaultRoles, logActivity } from "@/lib/employees";
import { attachSessionCookie, hashPassword } from "@/lib/auth";

export async function POST(request: NextRequest) {
  try {
    const ws = await getOrCreateDefaultWorkspace();
    const existingCount = await prisma.user.count({
      where: { workspaceId: ws.id },
    });
    if (existingCount > 0) {
      return NextResponse.json(
        { error: "Primary administrator already exists. Please sign in." },
        { status: 403 }
      );
    }

    const body = await request.json();
    const fullName = cleanOptionalString(body.fullName) || "Administrator";
    const username = (cleanOptionalString(body.username) || "").toLowerCase();
    const email = cleanOptionalString(body.email);
    const password = typeof body.password === "string" ? body.password : "";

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

    const roles = await ensureDefaultRoles(ws.id);
    const adminRole =
      roles.find((r) => r.name === "Administrator") ?? roles[0] ?? null;

    const user = await prisma.user.create({
      data: {
        workspaceId: ws.id,
        fullName,
        username,
        email,
        passwordHash: hashPassword(password),
        isSuperAdmin: true,
        isActive: true,
        roleId: adminRole?.id ?? null,
        language: ws.defaultLanguage || "en",
        lastLoginAt: new Date(),
      },
    });

    await logActivity({
      workspaceId: ws.id,
      module: "AUTH",
      action: "SETUP",
      entityType: "User",
      entityId: user.id,
      entityLabel: `${user.fullName} (@${user.username})`,
      actorName: user.fullName,
    });

    const response = NextResponse.json(
      {
        ok: true,
        user: {
          id: user.id,
          fullName: user.fullName,
          username: user.username,
          email: user.email,
          isSuperAdmin: user.isSuperAdmin,
        },
      },
      { status: 201 }
    );
    await attachSessionCookie(response, user);
    return response;
  } catch (error) {
    return handleApiError(error, "Failed to initialize administrator account");
  }
}
