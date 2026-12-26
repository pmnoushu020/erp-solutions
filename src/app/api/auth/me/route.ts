import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { handleApiError } from "@/lib/api-utils";
import { getPlatformRootWorkspace } from "@/lib/workspace";
import { ensurePlatformOwnerSeeded } from "@/lib/platform-admin";
import { getCurrentUser } from "@/lib/auth";

export async function GET() {
  try {
    await ensurePlatformOwnerSeeded();
    const ws = await getPlatformRootWorkspace();
    const [userCount, user] = await Promise.all([
      prisma.user.count({ where: { workspaceId: ws.id } }),
      getCurrentUser(),
    ]);

    return NextResponse.json({
      authenticated: Boolean(user),
      setupRequired: userCount === 0,
      user,
    });
  } catch (error) {
    return handleApiError(error, "Failed to check authentication status");
  }
}
