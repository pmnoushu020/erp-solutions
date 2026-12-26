import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { handleApiError } from "@/lib/api-utils";
import { requirePlatformOwner } from "@/lib/platform-admin";
import {
  ACTIVE_WORKSPACE_COOKIE_NAME,
  SESSION_TTL_SECONDS,
} from "@/lib/auth-shared";

export async function POST(request: NextRequest) {
  try {
    const auth = await requirePlatformOwner();
    if (auth.errorResponse) return auth.errorResponse;

    const body = await request.json();
    const workspaceId =
      typeof body.workspaceId === "string" && body.workspaceId.trim()
        ? body.workspaceId.trim()
        : null;

    if (!workspaceId) {
      const response = NextResponse.json({ ok: true, workspaceId: null });
      response.cookies.set(ACTIVE_WORKSPACE_COOKIE_NAME, "", {
        httpOnly: true,
        sameSite: "lax",
        path: "/",
        maxAge: 0,
      });
      return response;
    }

    const target = await prisma.workspace.findUnique({
      where: { id: workspaceId },
      select: { id: true, name: true, slug: true },
    });
    if (!target) {
      return NextResponse.json(
        { error: "Target company workspace not found." },
        { status: 404 }
      );
    }

    const response = NextResponse.json({
      ok: true,
      workspaceId: target.id,
      workspace: target,
    });
    response.cookies.set(ACTIVE_WORKSPACE_COOKIE_NAME, target.id, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: SESSION_TTL_SECONDS,
      secure: process.env.NODE_ENV === "production",
    });
    return response;
  } catch (error) {
    return handleApiError(error, "Failed to switch company workspace");
  }
}
