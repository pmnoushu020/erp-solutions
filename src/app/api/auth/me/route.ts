import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { handleApiError } from "@/lib/api-utils";
import { getOrCreateDefaultWorkspace } from "@/lib/workspace";
import { getCurrentUser } from "@/lib/auth";

export async function GET() {
  try {
    const ws = await getOrCreateDefaultWorkspace();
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
