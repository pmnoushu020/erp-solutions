import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { handleApiError } from "@/lib/api-utils";
import { getOrCreateDefaultWorkspace } from "@/lib/workspace";
import { requireAuthorizedUser } from "@/lib/auth";
import { userCan } from "@/lib/auth-shared";
import {
  AI_MODELS,
  AI_PACKAGES,
  readAiWorkspaceState,
} from "@/lib/ai-assistant";
import { encryptSecret } from "@/lib/secrets";

export async function GET() {
  try {
    const auth = await requireAuthorizedUser("ai_assistant", "view");
    if (auth.errorResponse) return auth.errorResponse;

    const ws = await getOrCreateDefaultWorkspace();
    if (!auth.user.isPlatformOwner && !ws.enabledModules.includes("ai.assistant")) {
      return NextResponse.json(
        {
          error: "AI Assistant add-on is not enabled for this workspace. Grant access in Settings → Apps Manager.",
          code: "MODULE_DISABLED",
        },
        { status: 403 }
      );
    }
    const state = readAiWorkspaceState(ws.systemSettings);
    const treasuries = await prisma.treasuryAccount.findMany({
      where: { workspaceId: ws.id, isActive: true },
      orderBy: [{ isDefault: "desc" }, { name: "asc" }],
      select: { id: true, name: true, nameAr: true, type: true, currency: true, currentBalance: true },
    });

    return NextResponse.json({
      currency: ws.defaultCurrency || "SAR",
      creditsBalance: state.creditsBalance,
      totalPurchased: state.totalPurchased,
      totalUsed: state.totalUsed,
      unlockedTier: state.unlockedTier,
      defaultModel: state.defaultModel,
      models: AI_MODELS,
      packages: AI_PACKAGES,
      purchases: state.purchases.slice(0, 20),
      recentUsage: state.usageLogs.slice(0, 25),
      treasuries: treasuries.map((t) => ({
        ...t,
        currentBalance: Number(t.currentBalance),
      })),
      hasKeys: {
        claude: Boolean(state.anthropicApiKey || process.env.ANTHROPIC_API_KEY),
        gemini: Boolean(state.geminiApiKey || process.env.GEMINI_API_KEY),
        gpt: Boolean(state.openaiApiKey || process.env.OPENAI_API_KEY),
      },
      canManageKeys:
        auth.user.isSuperAdmin || userCan(auth.user, "settings", "edit"),
    });
  } catch (error) {
    return handleApiError(error, "Failed to load AI assistant status");
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const auth = await requireAuthorizedUser("ai_assistant", "view");
    if (auth.errorResponse) return auth.errorResponse;

    const ws = await getOrCreateDefaultWorkspace();
    if (!auth.user.isPlatformOwner && !ws.enabledModules.includes("ai.assistant")) {
      return NextResponse.json(
        { error: "AI Assistant add-on is not enabled for this workspace.", code: "MODULE_DISABLED" },
        { status: 403 }
      );
    }
    const body = await request.json();
    const state = readAiWorkspaceState(ws.systemSettings);

    const canManageKeys =
      auth.user.isSuperAdmin || userCan(auth.user, "settings", "edit");

    const nextState = {
      ...state,
      anthropicApiKey: state.anthropicApiKey
        ? encryptSecret(state.anthropicApiKey)
        : "",
      geminiApiKey: state.geminiApiKey
        ? encryptSecret(state.geminiApiKey)
        : "",
      openaiApiKey: state.openaiApiKey
        ? encryptSecret(state.openaiApiKey)
        : "",
    };
    if (
      typeof body.defaultModel === "string" &&
      AI_MODELS.some((m) => m.id === body.defaultModel)
    ) {
      nextState.defaultModel = body.defaultModel;
    }

    if (
      body.anthropicApiKey !== undefined ||
      body.geminiApiKey !== undefined ||
      body.openaiApiKey !== undefined
    ) {
      if (!canManageKeys) {
        return NextResponse.json(
          { error: "Only administrators can update provider API keys." },
          { status: 403 }
        );
      }
      if (typeof body.anthropicApiKey === "string") {
        nextState.anthropicApiKey = encryptSecret(body.anthropicApiKey);
      }
      if (typeof body.geminiApiKey === "string") {
        nextState.geminiApiKey = encryptSecret(body.geminiApiKey);
      }
      if (typeof body.openaiApiKey === "string") {
        nextState.openaiApiKey = encryptSecret(body.openaiApiKey);
      }
    }

    const sysRoot =
      ws.systemSettings &&
      typeof ws.systemSettings === "object" &&
      !Array.isArray(ws.systemSettings)
        ? (ws.systemSettings as Record<string, unknown>)
        : {};

    await prisma.workspace.update({
      where: { id: ws.id },
      data: {
        systemSettings: { ...sysRoot, ai: nextState } as never,
      },
    });

    return NextResponse.json({
      ok: true,
      defaultModel: nextState.defaultModel,
      hasKeys: {
        claude: Boolean(nextState.anthropicApiKey || process.env.ANTHROPIC_API_KEY),
        gemini: Boolean(nextState.geminiApiKey || process.env.GEMINI_API_KEY),
        gpt: Boolean(nextState.openaiApiKey || process.env.OPENAI_API_KEY),
      },
    });
  } catch (error) {
    return handleApiError(error, "Failed to update AI settings");
  }
}
